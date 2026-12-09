import { createRequire } from 'node:module';

// Use the selector parser already installed as a dependency of jsdom.
const requireFromJsdom = createRequire(import.meta.resolve('jsdom'));
const { generate, ident, parse } = requireFromJsdom('css-tree');
const liveStates = new Set(['active', 'focus', 'focus-visible', 'focus-within', 'hover']);
const alternatives = new Set(['is', 'where']);

function subjectSelector(selector, atRest) {
  let result = '';
  let compound = '';
  for (const node of selector.children) {
    if (node.type === 'Combinator') {
      result += compound || (result ? '*' : '');
      result += node.name;
      compound = '';
    } else if (node.type !== 'PseudoElementSelector') {
      if (atRest && node.type === 'PseudoClassSelector' && liveStates.has(node.name)) {
        continue;
      }
      if (atRest && node.type === 'PseudoClassSelector' && (alternatives.has(node.name) || node.name === 'has')) {
        const subjects = [...node.children.first.children].map((branch) => subjectSelector(branch, true));
        compound += `:${node.name}(${subjects.join(',')})`;
      } else {
        compound += generate(node);
      }
    }
  }
  return result + (compound || '*');
}

// Build one matching branch of each :is() / :where(). A branch can itself
// require an ancestor or sibling (e.g. Tailwind's :is(:where(.group) *)).
function compounds(selector) {
  const result = [];
  let current = { relation: ' ', nodes: [] };
  for (const node of selector.children) {
    if (node.type === 'Combinator') {
      if (current.nodes.length) {
        result.push(current);
      }
      current = { relation: node.name, nodes: [] };
    } else if (node.type === 'PseudoClassSelector' && alternatives.has(node.name)) {
      const branch = compounds(node.children.first.children.first);
      const subject = branch.pop();
      if (branch.length) {
        branch[0].relation = current.relation;
        result.push(...branch);
        current.relation = subject.relation;
      }
      current.nodes.push(...subject.nodes);
    } else {
      current.nodes.push(node);
    }
  }
  return [...result, current];
}

function fixtureSteps(selector) {
  return compounds(selector).map(({ relation, nodes }) => {
    const step = { relation, attributes: {}, classes: [], descendants: [], before: 0 };
    function apply(node) {
      switch (node.type) {
        case 'TypeSelector':
          if (node.name !== '*') {
            step.tag = ident.decode(node.name);
          }
          break;
        case 'ClassSelector':
          step.classes.push(ident.decode(node.name));
          break;
        case 'IdSelector':
          step.attributes.id = ident.decode(node.name);
          break;
        case 'AttributeSelector':
          if (node.matcher && node.matcher !== '=') {
            throw new Error(`Unsupported fixture attribute: ${generate(node)}`);
          }
          step.attributes[ident.decode(node.name.name)] =
            node.value?.type === 'String' ? node.value.value : ident.decode(node.value?.name ?? '');
          break;
        case 'PseudoElementSelector':
          step.pseudo = `::${node.name}`;
          break;
        case 'PseudoClassSelector':
          switch (node.name) {
            case 'root':
              step.tag = 'html';
              break;
            case 'has':
              step.descendants.push(fixtureSteps(node.children.first.children.first));
              break;
            case 'not': {
              const negative = generate(node);
              if (negative === ':not(:first-child)') {
                step.before = 1;
              } else if (negative === ':not(:last-child)') {
                step.after = true;
              } else if (negative === ':not(:empty)') {
                step.text = true;
              }
              break;
            }
            case 'nth-child':
            case 'nth-of-type': {
              const nth = node.children.first;
              if (nth.nth.a || !nth.nth.b) {
                throw new Error(`Unsupported fixture position: ${generate(node)}`);
              }
              step.before = Number(nth.nth.b) - 1;
              for (const filter of nth.selector?.children.first.children ?? []) {
                apply(filter);
              }
              break;
            }
            case 'dir':
              step.attributes.dir = node.children.first.name;
              break;
            case 'checked':
              step.attributes.type ??= 'checkbox';
              step.attributes.checked = '';
              break;
            case 'disabled':
              step.attributes.disabled = '';
              break;
            case 'enabled':
              step.control = true;
              break;
            case 'empty':
              step.empty = true;
              break;
            default:
              // First/last-child and interaction states get their natural rest state.
              break;
          }
          break;
        default:
          throw new Error(`Unsupported fixture selector token: ${generate(node)}`);
      }
    }
    for (const node of nodes) {
      apply(node);
    }
    if (step.pseudo === '::-webkit-search-cancel-button') {
      step.attributes.type = 'search';
    }
    step.tag ??= step.attributes.type || step.pseudo === '::placeholder' ? 'input' : undefined;
    step.tag ??= step.control || 'disabled' in step.attributes || step.classes.includes('eg-btn') ? 'button' : 'div';
    return step;
  });
}

export function inventorySelectors(sheet) {
  const fixtures = new Map();
  sheet.walkRules((rule) => {
    if (rule.parent.type === 'atrule' && rule.parent.name.endsWith('keyframes')) {
      return;
    }
    for (const selector of rule.selectors) {
      if (fixtures.has(selector)) {
        continue;
      }
      const ast = parse(selector, { context: 'selector' });
      const steps = fixtureSteps(ast);
      const root = steps.find((step) => step.tag === 'html')?.attributes;
      let register = 'grafito';
      if (root?.['data-eg-register'] === 'pulso') {
        register = root['data-eg-pulso-glass'] === 'bounded' ? 'pulso-bounded' : 'pulso';
      }
      fixtures.set(selector, {
        selector,
        subject: subjectSelector(ast, false),
        rest: subjectSelector(ast, true),
        steps,
        pseudo: steps.at(-1).pseudo,
        fixtureLine: rule.source.start.line,
        register
      });
    }
  });
  if (!fixtures.size) {
    throw new Error('The shipped stylesheet has no selectors to compare');
  }
  return [...fixtures.values()];
}

// This function runs in Playwright's browser realm. Each comparison uses two
// fresh documents to rule out cache, inherited state and stylesheet mutation.
export async function compareFixtures({ baseline, candidate, fixtures, tokenCss, scene, traces }) {
  const frames = [];
  async function render(css) {
    const frame = document.createElement('iframe');
    frames.push(frame);
    frame.width = scene.width;
    frame.height = scene.height;
    frame.style.cssText = 'position:absolute;top:8px;left:8px;border:0';
    frame.srcdoc = '<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body></body></html>';
    const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
    document.body.append(frame);
    await loaded;
    const doc = frame.contentDocument;
    if (scene.register !== 'grafito') {
      doc.documentElement.dataset.egRegister = 'pulso';
    }
    if (scene.register === 'pulso-bounded') {
      doc.documentElement.dataset.egPulsoGlass = 'bounded';
    }
    for (const content of [
      // An earlier layer wins even against other author !important rules.
      '@layer probe-freeze { *,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important} }',
      tokenCss,
      css
    ]) {
      const style = doc.createElement('style');
      style.textContent = content;
      doc.head.append(style);
    }

    const svg = 'http://www.w3.org/2000/svg';
    function mount(steps, parent, text = true) {
      let element = parent;
      for (const [index, step] of steps.entries()) {
        const sibling = step.relation === '+' || step.relation === '~';
        const host = sibling ? element.parentNode : element;
        const create = () =>
          step.tag === 'svg' || step.tag === 'polygon' || host.namespaceURI === svg
            ? doc.createElementNS(svg, step.tag)
            : doc.createElement(step.tag);
        if (step.tag === 'html' || step.tag === 'body') {
          element = step.tag === 'html' ? doc.documentElement : doc.body;
        } else {
          for (let i = 0; i < step.before; i++) {
            host.append(create());
          }
          const node = create();
          if (sibling) {
            element.after(node);
          } else {
            host.append(node);
          }
          element = node;
          if (step.after) {
            element.after(create());
          }
        }
        if (step.classes.length) {
          element.classList.add(...step.classes);
        }
        if (step.tag !== 'html') {
          for (const [key, value] of Object.entries(step.attributes)) {
            element.setAttribute(key, value);
          }
        }
        if (step.text || (text && index === steps.length - 1 && !step.empty && step.tag !== 'html')) {
          element.append(doc.createTextNode('Fixture'));
        }
        if (step.pseudo === '::placeholder') {
          element.setAttribute('placeholder', 'Fixture');
        }
        for (const descendants of step.descendants) {
          mount(descendants, element, false);
        }
      }
      return element;
    }

    const targets = fixtures.map(({ steps }) => {
      const wrapper = doc.createElement('div');
      wrapper.style.cssText = 'display:flow-root;container:eg-topbar/inline-size';
      if (scene.width > 900) {
        wrapper.style.width = '900px';
      }
      doc.body.append(wrapper);
      return mount(steps, wrapper);
    });
    doc.documentElement.getBoundingClientRect();
    await doc.fonts.ready;
    const win = doc.defaultView;
    if (
      win.innerWidth !== scene.width ||
      win.innerHeight !== scene.height ||
      win.devicePixelRatio !== 1 ||
      !win.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      doc.activeElement !== doc.body ||
      doc.querySelector(':hover, :active, :focus-within') ||
      doc.getAnimations().length
    ) {
      throw new Error(`Non-quiescent document in ${scene.name}/${scene.register}`);
    }
    return { targets, win, stylesheet: doc.head.lastElementChild };
  }

  try {
    const reference = await render(baseline);
    const subject = await render(candidate);
    const differences = [];
    const unmatched = [];
    // CSSOM appends custom properties to an otherwise fixed list of longhands.
    // Enumerate the longhands once rather than re-reading each indexed getter.
    const standard = Array.from(reference.win.getComputedStyle(reference.win.document.body)).filter(
      (property) => !property.startsWith('--')
    );
    function standardCount(style) {
      return style.item(standard.length - 1) === standard.at(-1) ? standard.length : 0;
    }
    function addProperties(properties, style, start) {
      const length = style.length;
      for (let i = start; i < length; i++) {
        properties.add(style.item(i));
      }
    }
    let quiesced = 0;
    let samples = 0;
    let values = 0;
    for (const [index, { selector, subject: match, rest, pseudo, fixtureLine }] of fixtures.entries()) {
      const a = reference.targets[index];
      const b = subject.targets[index];
      if (!a.matches(match)) {
        if (a.matches(rest) && rest !== match) {
          quiesced++;
        } else {
          unmatched.push({ selector, rest, fixtureLine });
        }
      }
      for (const part of pseudo ? [null, pseudo] : [null]) {
        const before = reference.win.getComputedStyle(a, part);
        const after = subject.win.getComputedStyle(b, part);
        const beforeCount = standardCount(before);
        const afterCount = standardCount(after);
        const properties = new Set(beforeCount || afterCount ? standard : []);
        addProperties(properties, before, beforeCount);
        addProperties(properties, after, afterCount);
        samples++;
        values += properties.size;
        for (const property of properties) {
          const from = before.getPropertyValue(property);
          const to = after.getPropertyValue(property);
          if (from !== to) {
            differences.push({ index, selector, fixtureLine, pseudo: part, property, from, to });
          }
        }
      }
    }
    if (traces && differences.length) {
      reference.stylesheet.textContent = traces.sourceCss;
      subject.stylesheet.textContent = traces.outputCss;
    }
    const rows = differences.map(({ index, ...row }) => {
      const marker = traces?.markers[row.property];
      if (!marker) {
        return row;
      }
      const sourceStyle = reference.win.getComputedStyle(reference.targets[index], row.pseudo);
      const outputStyle = subject.win.getComputedStyle(subject.targets[index], row.pseudo);
      return {
        ...row,
        sourceId: Number(sourceStyle.getPropertyValue(marker)),
        outputId: Number(outputStyle.getPropertyValue(marker))
      };
    });
    return { differences: rows, unmatched, quiesced, samples, values };
  } finally {
    for (const frame of frames) {
      frame.remove();
    }
  }
}
