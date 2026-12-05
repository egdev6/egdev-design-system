// A small artifact in the shape of packages/system/design-system.json, built for the capability tests. Every row
// exists to exercise one documented rule of find_capability; the real artifact is covered by
// capability-invariants.test.mjs.
const lowerFirst = (text) => `${text.slice(0, 1).toLowerCase()}${text.slice(1)}`;

export const prop = (name, type, description = '', extra = {}) => ({
  name,
  type,
  required: false,
  default: null,
  description,
  deprecated: false,
  ...extra
});

const anatomy = (name, axes) =>
  Object.keys(axes).length === 0
    ? []
    : [
        {
          name: `${lowerFirst(name)}Variants`,
          base: [],
          variants: Object.fromEntries(
            Object.entries(axes).map(([axis, values]) => [axis, Object.fromEntries(values.map((value) => [value, []]))])
          ),
          compounds: []
        }
      ];

export const exportRow = (name, { props = [], parts = [], axes = {}, source, summary } = {}) => ({
  name,
  package: '@egdev/ui',
  ...(summary === undefined ? {} : { summary }),
  source: source ?? `packages/ui/src/${lowerFirst(name)}/types.ts`,
  props,
  variants: [],
  parts: parts.map((part) => ({
    name: part,
    source: `packages/ui/src/${lowerFirst(name)}/${part}.tsx`,
    description: `${part} part.`,
    children: ''
  })),
  composedOf: [],
  anatomy: anatomy(name, axes),
  layout: [],
  surfaceUsage: []
});

export const catalogRow = (name, level, { action = 'nuevo', available = true, composes = [], ...fields } = {}) => ({
  name,
  level,
  package: '@egdev/ui',
  radix: '—',
  composes,
  action,
  available,
  ...fields
});

export const token = (name, value, group = 'theme') => ({ name, value, group });

export function makeArtifact() {
  const components = [
    exportRow('Button', {
      props: [
        prop('children', 'ReactNode', 'Visible label.'),
        prop('iconPosition', 'enum', 'Side of the icon.'),
        prop('label', 'string', 'Visible text of the button'),
        prop('loading', 'boolean', 'Shows the pending state.'),
        prop('size', 'enum', 'Control size. Larger sizes need more space.'),
        prop('variant', 'enum', 'Material treatment')
      ],
      axes: {
        variant: ['primary', 'secondary', 'neutral', 'dark'],
        size: ['lg', 'md', 'sm'],
        loading: ['true', 'false']
      }
    }),
    exportRow('Dialog', {
      parts: ['DialogContent', 'DialogTrigger'],
      props: [prop('children', 'ReactNode', 'Composed Trigger and Content.'), prop('open', 'boolean', 'Visibility.')]
    }),
    exportRow('DialogContent', {
      props: [
        prop('overlayScope', 'enum', 'Where the overlay paints.'),
        prop('size', 'enum', 'Panel width. Wider panels need more space.')
      ],
      axes: { size: ['sm', 'md', 'lg'] }
    }),
    exportRow('DialogTrigger'),
    exportRow('AlertDialog', {
      parts: ['AlertDialogAction'],
      props: [prop('children', 'ReactNode', 'Composed Trigger and Content.')]
    }),
    exportRow('AlertDialogAction'),
    exportRow('Popover', {
      props: [prop('modal', 'boolean', 'Trap keyboard focus inside the popover while it is open.')]
    }),
    exportRow('ToastProvider', { props: [prop('children', 'ReactNode', 'Toast host content.')] }),
    exportRow('useToast'),
    exportRow('Icon', {
      props: [
        prop('name', 'enum', 'Glyph to draw from the closed 54-name system icon set.', { required: true }),
        prop('size', 'enum', 'Glyph size.')
      ],
      axes: { size: ['sm', 'md'] }
    }),
    exportRow('ProgressBar', { props: [prop('value', 'number', 'Completed share from 0 to 100.')] }),
    exportRow('progressBarVariants'),
    exportRow('cn'),
    exportRow('Badge', {
      props: [prop('tone', 'enum', 'Status colour.')],
      axes: { tone: ['neutral', 'danger', 'warning'] }
    }),
    exportRow('Menu', { props: [prop('tone', 'enum', 'Entry colour.')], axes: { tone: ['neutral', 'danger'] } }),
    exportRow('Footer', {
      props: [prop('register', 'enum', 'Visual register.')],
      axes: { register: ['none', 'grafito'] }
    }),
    exportRow('SectionShell', {
      props: [prop('register', 'enum', 'Visual register.')],
      axes: { register: ['pro', 'show'] }
    }),
    exportRow('TopBar', { parts: ['TopBarUserMenu'], props: [prop('children', 'ReactNode', 'Bar content.')] }),
    exportRow('TopBarUserMenu'),
    exportRow('Spinner'),
    exportRow('Select'),
    exportRow('Collapsible'),
    exportRow('Input'),
    exportRow('Pagination'),
    exportRow('Tabs'),
    exportRow('Kicker', { axes: { kind: ['icon', 'text'] } }),
    exportRow('Indicator', { axes: { variant: ['icon', 'dot'] } })
  ];
  const catalog = [
    catalogRow('Button', 'atom'),
    catalogRow('Dialog', 'molecule'),
    catalogRow('AlertDialog', 'molecule'),
    catalogRow('Popover', 'molecule'),
    catalogRow('Icon', 'atom'),
    catalogRow('ProgressBar', 'atom'),
    catalogRow('Badge', 'atom'),
    catalogRow('Menu', 'molecule'),
    catalogRow('Footer', 'organism'),
    catalogRow('SectionShell', 'template'),
    catalogRow('TopBar', 'organism'),
    catalogRow('Spinner', 'atom'),
    catalogRow('Select', 'molecule'),
    catalogRow('Collapsible', 'molecule'),
    catalogRow('Input', 'atom'),
    catalogRow('Pagination', 'molecule'),
    catalogRow('Tabs', 'molecule'),
    catalogRow('Toast', 'molecule', { available: false }),
    catalogRow('UserMenu', 'recipe', { action: 'componer', available: false, composes: ['Avatar, Menu'] }),
    catalogRow('ListItem row variant', 'molecule', { action: 'absorber', available: false, composes: ['ListItem'] }),
    catalogRow('ListItem row variant', 'molecule', { action: 'absorber', available: false, composes: ['ListItem'] }),
    catalogRow('HoverCard', 'molecule', { available: false, composes: ['Surface overlay'] })
  ];
  return {
    name: 'fixture-design-system',
    schemaVersion: '1.0.0',
    packages: [
      { name: '@egdev/tokens', version: '1.2.3' },
      { name: '@egdev/ui', version: '4.5.6' }
    ],
    assets: [],
    catalog,
    components,
    anatomyUtilities: [],
    typographyRoles: [],
    compositionRecipes: [
      {
        id: 'Session preview',
        guidance:
          'When no existing organism fits, compose a Surface containing Badge and TerminalCard. Surface supplies Material paint.',
        components: ['Surface', 'Badge', 'TerminalCard'],
        sources: ['docs/MATERIAL.md']
      }
    ],
    types: [],
    tokens: [
      token('--color-focus-ring', 'var(--color-brand)'),
      token('--color-focus-ring-inverse', 'var(--color-white)'),
      token('--color-status-danger', '#d33'),
      token('--content-max', '1024px', 'root'),
      token('--space-5', '16px', 'root')
    ],
    tokenScopes: [
      {
        selector: ':root[data-eg-register="pulso"]',
        overrides: [
          { name: '--content-max', value: '1200px' },
          { name: '--color-status-danger', value: '#f55' }
        ]
      }
    ],
    materialRecipes: [],
    propNaming: [{ id: 'control-size', name: 'size', status: 'approved', components: ['Button', 'Icon'] }]
  };
}

// A tiny artifact that only holds the named exports (PascalCase components), for ranking and cap tests.
export function artifactWith({ exports = [], catalog = [], recipes = [], tokens = [] } = {}) {
  const base = makeArtifact();
  return {
    ...base,
    components: exports,
    catalog,
    compositionRecipes: recipes,
    tokens,
    tokenScopes: [],
    propNaming: []
  };
}
