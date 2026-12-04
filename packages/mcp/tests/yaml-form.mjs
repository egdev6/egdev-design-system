// A deliberately small reader for the subset of YAML that .github/ISSUE_TEMPLATE/consumer_request.yml uses:
// nested mappings, sequences, plain and double-quoted scalars, JSON-style flow lists and the `>-` / `|` block
// scalars. It reads no other YAML and has no dependency: anything outside the subset throws, so a form edit that
// the draft_consumer_request mirror cannot represent fails the drift test instead of being skipped.
export function parseYaml(text) {
  const lines = text.split('\n');
  let position = 0;
  const fail = (message) => {
    throw new Error(`YAML subset: ${message} (line ${position + 1})`);
  };
  const indentOf = (line) => line.length - line.trimStart().length;
  const isBlank = (line) => line.trim() === '' || line.trim().startsWith('#');
  const skipBlank = () => {
    while (position < lines.length && isBlank(lines[position])) {
      position += 1;
    }
  };

  function blockScalar(style, indent) {
    const folded = style.startsWith('>');
    const strip = style.endsWith('-');
    const rows = [];
    while (position < lines.length && (lines[position].trim() === '' || indentOf(lines[position]) > indent)) {
      rows.push(lines[position]);
      position += 1;
    }
    const base = Math.min(...rows.filter((row) => row.trim() !== '').map(indentOf));
    const content = rows.map((row) => (row.trim() === '' ? '' : row.slice(base)));
    while (content.length > 0 && content.at(-1) === '') {
      content.pop();
    }
    let value;
    if (folded) {
      value = content
        .join('\n')
        .split('\n\n')
        .map((paragraph) => paragraph.split('\n').join(' '))
        .join('\n');
    } else {
      value = content.join('\n');
    }
    return strip ? value : `${value}\n`;
  }

  function scalar(raw) {
    const value = raw.trim();
    if (value === 'true' || value === 'false') {
      return value === 'true';
    }
    if (value.startsWith('"') || value.startsWith('[')) {
      try {
        return JSON.parse(value);
      } catch {
        return fail(`unsupported flow or quoted value ${value}`);
      }
    }
    if (/^[&*!|>{]/.test(value)) {
      return fail(`unsupported scalar ${value}`);
    }
    return value;
  }

  function mapping(indent) {
    const result = {};
    for (;;) {
      skipBlank();
      const line = lines[position];
      if (line === undefined || indentOf(line) !== indent || line.trimStart().startsWith('- ')) {
        return result;
      }
      const match = /^([A-Za-z_][\w-]*):(?: (.*))?$/.exec(line.trim());
      if (!match) {
        return fail(`expected "key: value", found ${line.trim()}`);
      }
      const [, key, rest = ''] = match;
      if (Object.hasOwn(result, key)) {
        return fail(`duplicate key ${key}`);
      }
      position += 1;
      if (rest === '' || rest === '#') {
        result[key] = block(indent + 1);
      } else if (/^[>|]-?$/.test(rest)) {
        result[key] = blockScalar(rest, indent);
      } else {
        result[key] = scalar(rest);
      }
    }
  }

  function sequence(indent) {
    const items = [];
    for (;;) {
      skipBlank();
      const line = lines[position];
      if (line === undefined || indentOf(line) !== indent || !line.trimStart().startsWith('- ')) {
        return items;
      }
      // `- key: value` continues as a mapping two columns in: blank out the dash and read it as one.
      lines[position] = `${' '.repeat(indent)}  ${line.trimStart().slice(2)}`;
      const body = lines[position].trim();
      items.push(/^[A-Za-z_][\w-]*:(?: |$)/.test(body) ? mapping(indent + 2) : scalar(body));
      if (!/^[A-Za-z_][\w-]*:(?: |$)/.test(body)) {
        position += 1;
      }
    }
  }

  function block(indent) {
    skipBlank();
    const line = lines[position];
    if (line === undefined || indentOf(line) < indent) {
      return null;
    }
    return line.trimStart().startsWith('- ') ? sequence(indentOf(line)) : mapping(indentOf(line));
  }

  const document = block(0);
  skipBlank();
  if (position < lines.length) {
    fail(`unexpected content ${lines[position].trim()}`);
  }
  return document;
}

const ELEMENT_KEYS = ['type', 'id', 'attributes', 'validations'];
const ATTRIBUTE_KEYS = new Map([
  ['checkboxes', ['label', 'options']],
  ['input', ['label', 'description']],
  ['textarea', ['label', 'description']],
  ['markdown', ['value']]
]);

const only = (value, allowed, where) => {
  for (const key of Object.keys(value ?? {})) {
    if (!allowed.includes(key)) {
      throw new Error(
        `consumer_request.yml: unknown key "${key}" in ${where}; update the draft_consumer_request mirror`
      );
    }
  }
};

// The form as the mirror in src/request/form.ts describes it: ids, types, labels, required flags, checkbox
// labels, issue labels and the two sentences of the note. Unknown element types and keys throw.
export function readForm(text) {
  const document = parseYaml(text);
  only(document, ['name', 'description', 'labels', 'body'], 'the form');
  const note = [];
  const elements = [];
  for (const element of document.body) {
    only(element, ELEMENT_KEYS, 'an element');
    const allowed = ATTRIBUTE_KEYS.get(element.type);
    if (allowed === undefined) {
      throw new Error(`consumer_request.yml: unknown element type "${element.type}"; update the mirror`);
    }
    only(element.attributes, allowed, `${element.type} attributes`);
    only(element.validations, ['required'], 'validations');
    if (element.type === 'markdown') {
      const paragraphs = element.attributes.value
        .trim()
        .split(/\n\n+/)
        .map((paragraph) => paragraph.split('\n').join(' '));
      note.push(paragraphs[0], paragraphs[1].split(/(?<=\.)\s/)[0]);
    } else if (element.type === 'checkboxes') {
      for (const option of element.attributes.options) {
        only(option, ['label', 'required'], 'a checkbox option');
      }
      elements.push({
        type: element.type,
        id: element.id,
        label: element.attributes.label,
        options: element.attributes.options.map((option) => ({
          label: option.label,
          required: option.required === true
        }))
      });
    } else {
      elements.push({
        type: element.type,
        id: element.id,
        label: element.attributes.label,
        required: element.validations?.required === true
      });
    }
  }
  return { name: document.name, labels: document.labels, elements, note };
}
