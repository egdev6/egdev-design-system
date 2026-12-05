// DS053 (#703, #708): hand-written values in app CSS where `@egdev/tokens` ships a token family:
// colors, font size and weight, px or rem spacing and radius, and z-index layers. It reads declarations parsed by
// the project's own postcss and classifies each value by property; a text search would count comments, media
// conditions and one-pixel hairlines. The value reader is hand-written because the CLI has no dependencies and
// `postcss-value-parser` is not a dependency of `postcss`, so the consumer is not guaranteed to have it.

/** @typedef {import('./guard.mjs').GuardSource} GuardSource */
/** @typedef {import('./guard.mjs').PostcssDeclaration} PostcssDeclaration */
/** @typedef {{ file: string, line: number, snippet: string, kinds: string[], families: string[] }} ValueViolation */
/** @typedef {'color' | 'size' | 'weight' | 'spacing' | 'radius' | 'layer'} Kind */

/** The kinds in the order a finding lists them, with their label and the token family that resolves them. */
const KINDS = /** @type {const} */ ([
  ['color', 'color', '--color-*'],
  ['size', 'font size', '--text-*'],
  ['weight', 'font weight', '--text-*--font-weight'],
  ['spacing', 'spacing', '--space-*'],
  ['radius', 'radius', '--radius-*'],
  ['layer', 'z-index', '--z-index-*']
]);

/** The 148 CSS Color Level 4 named colors. `transparent`, `currentColor` and the system colors are keywords. */
export const NAMED_COLORS = new Set(
  (
    'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood ' +
    'cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod ' +
    'darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon ' +
    'darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray ' +
    'dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green ' +
    'greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon ' +
    'lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon ' +
    'lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen ' +
    'magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue ' +
    'mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy ' +
    'oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip ' +
    'peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown ' +
    'seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal ' +
    'thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'
  ).split(' ')
);

const COLOR_FUNCTIONS = new Set([
  'rgb',
  'rgba',
  'hsl',
  'hsla',
  'hwb',
  'lab',
  'lch',
  'oklab',
  'oklch',
  'color',
  'device-cmyk'
]);

const BORDER_SIDES = [
  'border',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-block',
  'border-block-start',
  'border-block-end',
  'border-inline',
  'border-inline-start',
  'border-inline-end'
];
/** Properties that take a color: the property itself, or the color inside a shorthand. Custom properties too. */
const COLOR_PROPERTIES = new Set([
  'color',
  'background',
  'background-color',
  'background-image',
  ...BORDER_SIDES.flatMap((side) => [side, `${side}-color`]),
  'outline',
  'outline-color',
  'fill',
  'stroke',
  'stop-color',
  'flood-color',
  'lighting-color',
  'caret-color',
  'accent-color',
  'column-rule',
  'column-rule-color',
  'text-decoration',
  'text-decoration-color',
  'text-emphasis',
  'text-emphasis-color',
  'text-shadow',
  'box-shadow',
  'filter',
  'scrollbar-color',
  '-webkit-text-fill-color',
  '-webkit-text-stroke',
  '-webkit-text-stroke-color',
  '-webkit-tap-highlight-color'
]);

const SIDES = [
  'top',
  'right',
  'bottom',
  'left',
  'block',
  'block-start',
  'block-end',
  'inline',
  'inline-start',
  'inline-end'
];
const SPACING_PROPERTIES = new Set([
  'padding',
  'margin',
  ...SIDES.flatMap((side) => [`padding-${side}`, `margin-${side}`]),
  'gap',
  'row-gap',
  'column-gap',
  'grid-gap'
]);
const RADIUS_PROPERTIES = new Set([
  'border-radius',
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-right-radius',
  'border-bottom-left-radius',
  'border-start-start-radius',
  'border-start-end-radius',
  'border-end-start-radius',
  'border-end-end-radius'
]);

/** Blocks whose declarations are descriptors or the app's own token definitions, not styles. */
const EXEMPT_AT_RULES = new Set(['font-face', 'property', 'counter-style', 'font-feature-values', 'page', 'theme']);
const SIZE_KEYWORDS = new Set([
  'xx-small',
  'x-small',
  'small',
  'medium',
  'large',
  'x-large',
  'xx-large',
  'xxx-large',
  'larger',
  'smaller'
]);

const NUMBER = String.raw`(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?`;
const LENGTH = new RegExp(String.raw`(?<![\w.%-])([+-]?${NUMBER})(px|rem)(?![\w-])`, 'gi');
// Match whole unsigned or +signed integers, not digits inside a negative, a dimension or an exponent.
const Z_INDEX_INTEGER = /(?<![\w.#%+-])\+?\d+(?![\w.%-])/g;
const WEIGHT_NUMBER = new RegExp(`^[+-]?${NUMBER}$`, 'i');
const DIMENSION = new RegExp(`^[+-]?${NUMBER}(?:[a-z]+|%)$`, 'i');

/** @param {string} char */
const isWordCharacter = (char) => /[\w-]/.test(char);

/**
 * The index of the `)` that closes the `(` at `open`, or the end of the text when it never closes.
 * @param {string} text
 * @param {number} open
 */
function closing(text, open) {
  let depth = 0;
  for (let index = open; index < text.length; index++) {
    if (text[index] === '(') {
      depth++;
    } else if (text[index] === ')' && --depth === 0) {
      return index;
    }
  }
  return text.length;
}

/**
 * The index of the `)` of the `url(` whose `(` is at `open`: past a quoted string, or the first `)`.
 * @param {string} text
 * @param {number} open
 */
function urlEnd(text, open) {
  let index = open + 1;
  while (text[index] === ' ') {
    index++;
  }
  const quote = text[index];
  if (quote === '"' || quote === "'") {
    index++;
    while (index < text.length && text[index] !== quote) {
      index += text[index] === '\\' ? 2 : 1;
    }
  }
  const end = text.indexOf(')', index);
  return end === -1 ? text.length : end;
}

/**
 * Replaces every string and `url()` by one placeholder, so nothing inside them is ever read as a value.
 * @param {string} value
 */
function strip(value) {
  let out = '';
  for (let index = 0; index < value.length; ) {
    const char = value[index] ?? '';
    if (char === '"' || char === "'") {
      let end = index + 1;
      while (end < value.length && value[end] !== char) {
        end += value[end] === '\\' ? 2 : 1;
      }
      out += 'S';
      index = end + 1;
    } else if (/^url\(/i.test(value.slice(index, index + 4)) && !isWordCharacter(value[index - 1] ?? '')) {
      out += 'U';
      index = urlEnd(value, index + 3) + 1;
    } else {
      out += char;
      index++;
    }
  }
  return out;
}

/**
 * Replaces every balanced `var(…)`, fallback included, by one placeholder: what a token provides is never a
 * hand-written value.
 * @param {string} text
 */
function maskVars(text) {
  let out = '';
  for (let index = 0; index < text.length; ) {
    if (/^var\(/i.test(text.slice(index, index + 4)) && !isWordCharacter(text[index - 1] ?? '')) {
      out += 'V';
      index = closing(text, index + 3) + 1;
    } else {
      out += text[index] ?? '';
      index++;
    }
  }
  return out;
}

/**
 * The literal colors of a value with strings and `url()` stripped: hex colors of 3, 4, 6 or 8 digits, named colors
 * as whole identifiers, and color functions whose arguments hold no `var()` and no `from` (relative color syntax
 * derives from another color). `var()` is skipped with its fallback; the arguments of any other function, such as
 * `color-mix()` and gradients, are read.
 * @param {string} clean
 * @returns {string[]}
 */
function colorLiterals(clean) {
  /** @type {string[]} */
  const found = [];
  for (let index = 0; index < clean.length; ) {
    if (clean[index] === '#') {
      const hex = /^#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![0-9a-z_-])/i.exec(clean.slice(index));
      found.push(...(hex ? [hex[0]] : []));
      index += hex ? hex[0].length : 1;
      continue;
    }
    const name = /^-{0,2}[a-z_][\w-]*/i.exec(clean.slice(index))?.[0];
    if (name === undefined || isWordCharacter(clean[index - 1] ?? '')) {
      index++;
      continue;
    }
    const next = index + name.length;
    if (clean[next] !== '(') {
      if (NAMED_COLORS.has(name.toLowerCase())) {
        found.push(name);
      }
      index = next;
      continue;
    }
    const lower = name.toLowerCase();
    const end = closing(clean, next);
    if (lower === 'var') {
      index = end + 1;
    } else if (COLOR_FUNCTIONS.has(lower)) {
      const args = clean.slice(next + 1, end);
      if (!/var\(/i.test(args) && !/(?:^|[\s(,/])from(?![\w-])/i.test(args)) {
        found.push(clean.slice(index, end + 1).replace(/\s+/g, ' '));
      }
      index = end + 1;
    } else {
      index = next + 1;
    }
  }
  return found;
}

/**
 * The px and rem lengths of a value other than zero and the one-pixel hairline, as written.
 * @param {string} masked
 * @returns {string[]}
 */
function lengthLiterals(masked) {
  return [...masked.matchAll(LENGTH)].flatMap((match) => {
    const amount = Number(match[1]);
    return amount === 0 || (match[2]?.toLowerCase() === 'px' && Math.abs(amount) === 1) ? [] : [match[0]];
  });
}

/**
 * The numbers and `bold`, `bolder` and `lighter` of a font-weight value.
 * @param {string} masked
 * @returns {string[]}
 */
const weightLiterals = (masked) =>
  masked
    .trim()
    .split(/\s+/)
    .filter((token) => WEIGHT_NUMBER.test(token) || /^(?:bold|bolder|lighter)$/i.test(token));

/**
 * The tokens of a `font` shorthand: whitespace and a `/` outside parentheses separate them.
 * @param {string} masked
 */
function fontTokens(masked) {
  /** @type {string[]} */
  const tokens = [];
  let current = '';
  let depth = 0;
  for (const char of masked) {
    depth += char === '(' ? 1 : char === ')' ? -1 : 0;
    if (depth === 0 && (/\s/.test(char) || char === '/')) {
      tokens.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  tokens.push(current);
  return tokens.filter((token) => token !== '');
}

/**
 * The weight and the size of a `font` shorthand: the weight is a number or bold, bolder or lighter before the size;
 * the size is the first length, percentage, size keyword, math function or `var()`. Style, variant, stretch,
 * line-height and family are not read. A system font has neither.
 * @param {string} masked
 * @returns {{ size: string[], weight: string[] }}
 */
function fontParts(masked) {
  /** @type {string[]} */
  const weight = [];
  for (const token of fontTokens(masked)) {
    if (WEIGHT_NUMBER.test(token) || /^(?:bold|bolder|lighter)$/i.test(token)) {
      weight.push(token);
    } else if (
      DIMENSION.test(token) ||
      SIZE_KEYWORDS.has(token.toLowerCase()) ||
      /^(?:calc|clamp|min|max)\(/i.test(token) ||
      token === 'V'
    ) {
      return { size: lengthLiterals(token), weight };
    }
  }
  return { size: [], weight };
}

/**
 * The literals a declaration hand-writes, by kind.
 * @param {string} property
 * @param {string} value
 * @returns {Record<Kind, string[]>}
 */
function literalsOf(property, value) {
  const name = property.toLowerCase();
  const clean = strip(value);
  const masked = maskVars(clean);
  /** @type {Record<Kind, string[]>} */
  const found = { color: [], size: [], weight: [], spacing: [], radius: [], layer: [] };
  if (name.startsWith('--') || COLOR_PROPERTIES.has(name)) {
    found.color = colorLiterals(clean);
  } else if (name === 'font-size') {
    found.size = lengthLiterals(masked);
  } else if (name === 'font-weight') {
    found.weight = weightLiterals(masked);
  } else if (name === 'font') {
    Object.assign(found, fontParts(masked));
  } else if (SPACING_PROPERTIES.has(name)) {
    found.spacing = lengthLiterals(masked);
  } else if (RADIUS_PROPERTIES.has(name)) {
    found.radius = lengthLiterals(masked);
  } else if (name === 'z-index') {
    found.layer = [...masked.matchAll(Z_INDEX_INTEGER)]
      .map(([literal]) => literal)
      .filter((literal) => Number(literal) >= 10);
  }
  return found;
}

/**
 * Whether a declaration sits inside a descriptor block or a print-only media block: `@font-face`, `@property`,
 * `@counter-style`, `@font-feature-values`, `@page`, `@theme` and `@media print`.
 * @param {PostcssDeclaration} declaration
 */
function isExempt(declaration) {
  for (let parent = declaration.parent; parent; parent = parent.parent) {
    if (parent.type !== 'atrule') {
      continue;
    }
    const name = (parent.name ?? '').toLowerCase();
    if (EXEMPT_AT_RULES.has(name) || (name === 'media' && /^print$/i.test((parent.params ?? '').trim()))) {
      return true;
    }
  }
  return false;
}

/**
 * @param {(sourceDirectory: string) => { css: RegExp }} patterns
 * @param {(text: string) => string} normalize
 * @param {(source: GuardSource) => { walkDecls: (callback: (declaration: PostcssDeclaration) => void) => unknown }} parseCss
 */
export function createValueGuard(patterns, normalize, parseCss) {
  /**
   * One finding per declaration that hand-writes a value where a token family exists, in document order. Only CSS
   * under `sourceDirectory` and outside `themeDirectory` is read.
   * @param {GuardSource} source
   * @param {string} themeDirectory
   * @param {string} sourceDirectory
   * @returns {ValueViolation[]}
   */
  function findValueViolations(source, themeDirectory, sourceDirectory) {
    const { file, content } = source;
    if (!patterns(sourceDirectory).css.test(file) || file.startsWith(themeDirectory)) {
      return [];
    }
    /** @type {ValueViolation[]} */
    const found = [];
    parseCss(source).walkDecls((declaration) => {
      if (isExempt(declaration)) {
        return;
      }
      const literals = literalsOf(declaration.prop, declaration.value);
      const present = KINDS.filter(([key]) => literals[key].length > 0);
      if (present.length > 0) {
        const offset = declaration.source?.start?.offset ?? 0;
        found.push({
          file,
          line: content.slice(0, offset).split('\n').length,
          snippet: normalize(`${declaration.prop}: ${declaration.value}`),
          kinds: present.map(([key, label]) => `${label} ${literals[key].join(' ')}`),
          families: present.map(([, , family]) => family)
        });
      }
    });
    return found;
  }

  return { findValueViolations };
}
