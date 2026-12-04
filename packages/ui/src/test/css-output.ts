import { join } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { build } from 'vite';

/** Compile the production UI stylesheet from its real entry (the legacy bundle plus every shipped CVA class). */
export async function buildProductionCss(): Promise<string> {
  const result = await build({
    configFile: false,
    envDir: false,
    plugins: [tailwindcss({ optimize: false })],
    logLevel: 'warn',
    build: {
      write: false,
      minify: false,
      cssMinify: false,
      rolldownOptions: { input: join(import.meta.dirname, '..', 'styles', 'compiled.css') }
    }
  });
  const assets = (Array.isArray(result) ? result : [result]).flatMap((output) =>
    'output' in output ? output.output : []
  );
  const stylesheet = assets.find((asset) => asset.type === 'asset' && asset.fileName.endsWith('.css'));
  if (stylesheet?.type !== 'asset') {
    throw new Error('Production UI CSS did not emit a stylesheet');
  }
  return stylesheet.source.toString();
}

function closingBrace(css: string, opening: number): number {
  let depth = 1;
  let cursor = opening + 1;
  for (; depth > 0 && cursor < css.length; cursor++) {
    depth += css[cursor] === '{' ? 1 : css[cursor] === '}' ? -1 : 0;
  }
  return cursor - 1;
}

export type EmittedRule = {
  /** Position in the stylesheet; a later rule wins a specificity tie. */
  offset: number;
  /** Selector with the utility class replaced by `&`. */
  selector: string;
  /** Enclosing `@media`/`@supports` conditions, whitespace removed. */
  conditions: string[];
  declarations: string;
};

/** Find the compiled rule of one Tailwind candidate; undefined when the stylesheet does not emit it. */
export function findEmitted(css: string, candidate: string): EmittedRule | undefined {
  const escaped = `.${candidate.replace(/[^\w-]/g, '\\$&')}`;
  const offset = css.indexOf(escaped);
  if (offset < 0) {
    return undefined;
  }
  const start = css.lastIndexOf('\n', offset) + 1;
  const opening = css.indexOf('{', offset);
  const selector = css
    .slice(start, opening)
    .trim()
    .replace(escaped, '&')
    .replaceAll('="pulso"', '=pulso')
    .replaceAll('="bounded"', '=bounded');
  const conditions = [...css.slice(0, start).matchAll(/^[\t ]*(@(?:media|supports)[^{}]+)\{/gm)]
    .filter((rule) => closingBrace(css, rule.index + rule[0].length - 1) > opening)
    .map((rule) => (rule[1] ?? '').replace(/\s/g, ''));
  return { offset, selector, conditions, declarations: css.slice(opening + 1, closingBrace(css, opening)) };
}

/** Value of one declaration in a compiled block, or undefined. */
export function declared(declarations: string, property: string): string | undefined {
  const match = new RegExp(`(?:^|[;{\\s])${property}:\\s*([^;]+);`).exec(declarations);
  return match?.[1]?.trim();
}

type Specificity = [ids: number, classes: number, types: number];

function maxSpecificity(argument: string): Specificity {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const character of argument) {
    if (character === ',' && depth === 0) {
      parts.push(current);
      current = '';
      continue;
    }
    depth += character === '(' || character === '[' ? 1 : character === ')' || character === ']' ? -1 : 0;
    current += character;
  }
  parts.push(current);
  return parts.map((part) => specificityOf(part)).reduce((best, next) => (compare(next, best) > 0 ? next : best));
}

function compare(left: Specificity, right: Specificity): number {
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
}

/** Selector specificity for the compiled shapes used here: classes, attributes, pseudo-classes and :is/:not/:has/:where. */
export function specificityOf(selector: string): Specificity {
  const total: Specificity = [0, 0, 0];
  const identifier = /^(?:\\.|[\w-])+/;
  let index = 0;
  while (index < selector.length) {
    const character = selector[index] ?? '';
    const rest = selector.slice(index + 1);
    if (character === '[') {
      total[1] += 1;
      index += selector.slice(index).indexOf(']') + 1;
    } else if (character === '.' || character === '#') {
      total[character === '#' ? 0 : 1] += 1;
      index += 1 + (identifier.exec(rest)?.[0].length ?? 0);
    } else if (character === '&') {
      total[1] += 1;
      index += 1;
    } else if (character === ':') {
      const element = rest.startsWith(':');
      const name = identifier.exec(element ? rest.slice(1) : rest)?.[0] ?? '';
      index += (element ? 2 : 1) + name.length;
      let argument = '';
      if (selector[index] === '(') {
        let depth = 0;
        const begin = index;
        do {
          depth += selector[index] === '(' ? 1 : selector[index] === ')' ? -1 : 0;
          index += 1;
        } while (depth > 0 && index < selector.length);
        argument = selector.slice(begin + 1, index - 1);
      }
      if (element) {
        total[2] += 1;
      } else if (name === 'where') {
        // Contributes nothing.
      } else if (name === 'not' || name === 'is' || name === 'has') {
        const inner = maxSpecificity(argument);
        total[0] += inner[0];
        total[1] += inner[1];
        total[2] += inner[2];
      } else {
        total[1] += 1;
      }
    } else if (/[a-z]/i.test(character)) {
      total[2] += 1;
      index += identifier.exec(selector.slice(index))?.[0].length ?? 1;
    } else {
      index += 1;
    }
  }
  return total;
}

/** True when `winner` out-ranks `loser` for the same element and state: higher specificity, or a later tie. */
export function beats(css: string, winner: string, loser: string): boolean {
  const first = findEmitted(css, winner);
  const second = findEmitted(css, loser);
  if (!first || !second) {
    throw new Error(`Missing compiled rule: ${first ? loser : winner}`);
  }
  const order = compare(specificityOf(first.selector), specificityOf(second.selector));
  return order > 0 || (order === 0 && first.offset > second.offset);
}
