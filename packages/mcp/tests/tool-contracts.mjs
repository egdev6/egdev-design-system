// The `tools/list` entries of the two tools added by #702, with the capability description updated for #709.
// The SDK also adds an
// `execution` object, which these comparisons leave out. stdio.test.mjs and readme-examples.test.mjs pin the
// emitted descriptions, input schemas and annotations to exactly these objects.
export const surfaceProperty = {
  description: 'Include web or app components plus common components.',
  type: 'string',
  enum: ['web', 'app']
};

export const findCapabilityEntry = {
  name: 'find_capability',
  description:
    'Check whether the installed EGDEV design system already offers a component, prop, variant value, composition or token for a need, before you write custom UI or ask for a design-system change. Offline and deterministic: it matches names, component summaries, prop names and descriptions, variant values, catalog rows and token names in the installed artifact, with no network and no model. Pass a free-text `need` and/or exact hints (`component`, `prop`, `variant`). Optional filters: `surface` for web or app plus common components, `register` for scoped values. `available: true` means a strong match exists, not that it meets your need: confirm it with `get_component`. `available: false` means no strong match in the artifact; read `status`, `caveats` and `guidance`, which can point to a documented composition or to a consumer request.',
  inputSchema: {
    type: 'object',
    properties: {
      need: {
        description:
          "What the interface must do, in plain words (for example 'progress bar' or 'status next to a card title'). Up to 300 characters.",
        type: 'string',
        minLength: 1,
        maxLength: 300
      },
      component: {
        description:
          "Exact component name to check (for example 'Button'). Combine with `prop` and `variant` to test a specific claim.",
        type: 'string',
        minLength: 1,
        maxLength: 80
      },
      prop: {
        description: "Prop name to check on that component or its parts (for example 'variant').",
        type: 'string',
        minLength: 1,
        maxLength: 80
      },
      variant: {
        description: "Variant value to check for that prop (for example 'danger').",
        type: 'string',
        minLength: 1,
        maxLength: 80
      },
      register: {
        description: "Visual register that scopes token values and register-aware components (for example 'pulso').",
        type: 'string',
        minLength: 1,
        maxLength: 40
      },
      surface: surfaceProperty
    },
    $schema: 'http://json-schema.org/draft-07/schema#'
  },
  annotations: {
    readOnlyHint: true,
    idempotentHint: true,
    openWorldHint: false
  }
};

export const draftConsumerRequestEntry = {
  name: 'draft_consumer_request',
  description:
    "Draft a design-system Consumer request issue (title and Markdown body) in the exact shape of the repository's Consumer request form, so you can follow the consumer-request flow without leaving the session. Read-only: it never opens, edits or comments on an issue and sends nothing anywhere. Show the draft to the user and file it only with their approval. Describe the interface outcome, not a solution: the design system decides the solution. Run `find_capability` first and draft only when the need is not already covered. It cannot search GitHub: set `duplicateSearchDone` only after you searched open and closed issues in egdev6/egdev-design-system.",
  inputSchema: {
    type: 'object',
    properties: {
      consumerApp: {
        type: 'string',
        minLength: 1,
        maxLength: 100,
        description: "Name of the consumer app (for example 'Nexo hub')."
      },
      outcome: {
        type: 'string',
        minLength: 1,
        maxLength: 4000,
        description:
          'What the interface must do for the app, in plain words. Do not name a component, prop, variant or other solution.'
      },
      consumerIssue: {
        type: 'string',
        minLength: 1,
        maxLength: 300,
        description: "Issue in the consumer app's repository: an https URL or owner/repo#number."
      },
      mitigation: {
        description:
          'Optional. Current mitigation, its code marker and its allowlist entry; see `pendingPlaceholder` in the result.',
        type: 'string',
        maxLength: 4000
      },
      summary: {
        description:
          "Optional short phrase for the issue title, verb first (for example 'show a status next to a card title'). Derived from the outcome when omitted.",
        type: 'string',
        maxLength: 80
      },
      duplicateSearchDone: {
        description:
          'Set true only after searching existing issues in egdev6/egdev-design-system and finding no duplicate. Defaults to false: the box stays unchecked.',
        type: 'boolean'
      },
      understandsDsDecides: {
        description:
          'Set true to confirm that the design system decides the solution using CATALOGACION.md. Defaults to false: the box stays unchecked.',
        type: 'boolean'
      }
    },
    required: ['consumerApp', 'outcome', 'consumerIssue'],
    $schema: 'http://json-schema.org/draft-07/schema#'
  },
  annotations: {
    readOnlyHint: true,
    idempotentHint: true,
    openWorldHint: false
  }
};
