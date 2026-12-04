// The Consumer request form (.github/ISSUE_TEMPLATE/consumer_request.yml), mirrored element by element: ids,
// types, labels, required flags, checkbox labels, issue labels and the two sentences of the note. A consumer app
// has no copy of the form and this module reads no file, so tests/consumer-request-form.test.mjs keeps the mirror
// equal to the YAML. Each field names the tool input that fills it.
export type CheckboxField = 'duplicateSearchDone' | 'understandsDsDecides';
export type TextField = 'consumerApp' | 'outcome' | 'consumerIssue' | 'mitigation';
export type FormElement =
  | {
      type: 'checkboxes';
      id: string;
      label: string;
      options: { label: string; required: boolean; field: CheckboxField }[];
    }
  | { type: 'input' | 'textarea'; id: string; label: string; required: boolean; field: TextField };

export const consumerRequestForm = {
  labels: ['enhancement'],
  formUrl: 'https://github.com/egdev6/egdev-design-system/issues/new?template=consumer_request.yml',
  elements: [
    {
      type: 'checkboxes',
      id: 'preflight',
      label: 'Pre-flight checks',
      options: [
        { label: 'I searched existing issues and found no duplicate.', required: true, field: 'duplicateSearchDone' },
        {
          label:
            'I understand that the design system decides the solution using [CATALOGACION.md](https://github.com/egdev6/egdev-design-system/blob/main/docs/CATALOGACION.md).',
          required: true,
          field: 'understandsDsDecides'
        }
      ]
    },
    { type: 'input', id: 'consumer_app', label: 'Consumer app', required: true, field: 'consumerApp' },
    { type: 'textarea', id: 'need', label: 'Interface outcome', required: true, field: 'outcome' },
    { type: 'input', id: 'consumer_issue', label: 'Consumer issue link', required: true, field: 'consumerIssue' },
    { type: 'textarea', id: 'mitigation', label: 'Current mitigation', required: false, field: 'mitigation' }
  ] satisfies FormElement[],
  note: [
    'Only the design-system-dependent part of the work waits at this request; the rest of the consumer PR can continue.',
    'This issue closes when the release that ships the change is published, not when the PR merges.'
  ]
};

export type FormValues = Record<TextField, string> & Record<CheckboxField, boolean>;

// GitHub renders an issue form as `### <label>`, a blank line and the value; a ticked box is `- [x]`, an empty
// optional field is `_No response_`, and a form that ends in a textarea ends the body with one newline. Observed
// on the form-created issues #556 to #559 and on third-party form issues (T4 step 0, #702).
export function renderBody(values: FormValues): string {
  const sections = consumerRequestForm.elements.map((element: FormElement) => {
    if (element.type === 'checkboxes') {
      const boxes = element.options.map((option) => `- [${values[option.field] ? 'x' : ' '}] ${option.label}`);
      return `### ${element.label}\n\n${boxes.join('\n')}`;
    }
    const value = values[element.field];
    return `### ${element.label}\n\n${value === '' ? '_No response_' : value}`;
  });
  return `${sections.join('\n\n')}\n`;
}

export const formHeadings: string[] = consumerRequestForm.elements.map(
  (element: FormElement) => `### ${element.label}`
);
