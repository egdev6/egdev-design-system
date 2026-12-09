import { createRequire } from 'node:module';

// Reuse the parser from the locked Vite installation; no extra minifier is needed.
const requireFromVite = createRequire(import.meta.resolve('vite'));
const postcss = requireFromVite('postcss');
const cssWhitespace = /^[\t\n\f\r ]*$/;

export function minifyWhitespace(css) {
  const sheet = postcss.parse(css);
  function compact(node) {
    if (cssWhitespace.test(node.raws.before ?? '')) {
      node.raws.before = '';
    }
    if (node.nodes) {
      if (cssWhitespace.test(node.raws.between ?? '')) {
        node.raws.between = '';
      }
      // Do not touch trailing whitespace that might belong to an unterminated value.
      if ((node.last?.type !== 'decl' || node.raws.semicolon) && cssWhitespace.test(node.raws.after ?? '')) {
        node.raws.after = '';
      }
    }
  }
  // Only edit whitespace between AST nodes, not declarations, strings or comments.
  compact(sheet);
  sheet.walk(compact);
  return sheet.toString();
}
