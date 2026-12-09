const markers = {
  'background-position': '--probe-origin-position',
  '--tw-content': '--probe-origin-content',
  '--tw-shadow': '--probe-origin-shadow'
};

// Read a non-inherited marker through the browser's real selector/layer cascade.
// This stylesheet is installed only after sampling, and never enters a candidate.
export function traceDeclarations(sheet) {
  const copy = sheet.clone();
  const declarations = [null];
  copy.walkDecls((decl) => {
    const property = ['background', 'background-position-x', 'background-position-y'].includes(decl.prop)
      ? 'background-position'
      : decl.prop;
    if (!Object.hasOwn(markers, property)) {
      return;
    }
    let rule = decl.parent;
    while (rule && rule.type !== 'rule') {
      rule = rule.parent;
    }
    if (!rule || (rule.parent.type === 'atrule' && rule.parent.name.endsWith('keyframes'))) {
      return;
    }
    decl.cloneAfter({ prop: markers[property], value: String(declarations.length) });
    declarations.push({
      selector: rule.selector,
      line: decl.source.start.line,
      property: decl.prop,
      value: decl.value
    });
  });
  const registrations = Object.values(markers).map(
    (marker) => `@property ${marker}{syntax:"<integer>";inherits:false;initial-value:0}`
  );
  return { css: registrations.join('') + copy.toString(), declarations };
}

export function traceStyles(source, output) {
  return { markers, sourceCss: source.css, outputCss: output.css };
}

function expandAlphaHex(css) {
  return css.replace(/#([\da-f]{4})\b/gi, (_, channels) => `#${[...channels].map((c) => c.repeat(2)).join('')}`);
}

function shadowShortening(from, to) {
  const changedAlphas = [];
  const expanded = from.replace(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/g, (_, r, g, b, alpha) => {
    const byte = Math.round(Number(alpha) * 255);
    if (Number(alpha) !== byte / 255) {
      changedAlphas.push(`${alpha} → ${byte}/255`);
    }
    const hex = [r, g, b, byte].map((channel) => Number(channel).toString(16).padStart(2, '0')).join('');
    return `#${hex}`;
  });
  return expanded === expandAlphaHex(to) ? changedAlphas : null;
}

export function explainDifference(row, trace) {
  const { sourceId, outputId, ...difference } = row;
  const source = trace.source.declarations[sourceId] ?? null;
  const output = trace.output.declarations[outputId] ?? null;
  const evidence = { ...difference, source, output };
  const { property, from, to } = difference;
  if (
    property === 'background-position' &&
    from === '0% 0%' &&
    to === '0px 0px' &&
    source?.property === 'background' &&
    /^(none|transparent)$/.test(source.value) &&
    output?.property === 'background' &&
    output.value === '0 0'
  ) {
    return {
      ...evidence,
      classification: 'a',
      transform: 'Background shorthand shortening: the initial percentages become explicit zero lengths.'
    };
  }
  if (property === '--tw-content' && from === "''" && to === '""' && source?.value === from && output?.value === to) {
    return { ...evidence, classification: 'a', transform: 'String quote normalization: the same empty CSS string.' };
  }
  if (property === '--tw-shadow' && source?.value.includes('rgba(') && output?.value.includes('#')) {
    const changedAlphas = shadowShortening(from, to);
    if (changedAlphas) {
      return {
        ...evidence,
        classification: changedAlphas.length ? 'b' : 'a',
        transform: 'RGBA shadow fallback shortening to hex: an alpha byte represents byte/255.',
        changedAlphas
      };
    }
  }
  return { ...evidence, classification: 'unclassified' };
}
