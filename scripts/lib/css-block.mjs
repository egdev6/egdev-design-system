import assert from 'node:assert/strict';

// Match a complete selector or at-rule header without requiring a source line break.
export function cssRuleOpening(header, flags) {
  const literal = header.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(String.raw`(?<=^|[{};])\s*${literal}\s*\{`, flags);
}

// Read a complete emitted block, including nested supports/media rules and quoted values.
export function cssBlock(css, opening) {
  const match = opening.exec(css);
  assert.ok(match, `Missing emitted CSS block ${opening}`);
  let depth = 1;
  let quote = '';
  for (let index = match.index + match[0].length; index < css.length; index++) {
    const char = css[index];
    if (char === '\\') {
      index++;
    } else if (quote) {
      if (char === quote) {
        quote = '';
      }
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '{') {
      depth++;
    } else if (char === '}' && --depth === 0) {
      return css.slice(match.index, index + 1);
    }
  }
  assert.fail(`Unclosed emitted CSS block ${opening}`);
}

// Find the current header and its enclosing blocks before a selector position.
export function cssRuleContext(css, position) {
  const parents = [];
  let start = 0;
  let quote = '';
  let groups = 0;
  for (let index = 0; index < position; index++) {
    const char = css[index];
    if (char === '\\') {
      index++;
    } else if (quote) {
      if (char === quote) {
        quote = '';
      }
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '/' && css[index + 1] === '*') {
      const end = css.indexOf('*/', index + 2);
      assert.ok(end >= 0, 'Unclosed CSS comment');
      if (!css.slice(start, index).trim()) {
        start = end + 2;
      }
      index = end + 1;
    } else if (char === '(' || char === '[') {
      groups++;
    } else if (char === ')' || char === ']') {
      groups--;
    } else if (groups === 0) {
      if (char === '{') {
        parents.push(css.slice(start, index).trim());
        start = index + 1;
      } else if (char === '}') {
        parents.pop();
        start = index + 1;
      } else if (char === ';') {
        start = index + 1;
      }
    }
  }
  return { start, parents };
}
