import { fileURLToPath } from 'node:url';
import type { StorybookConfig } from '@storybook/react-vite';
import tailwindcss from '@tailwindcss/vite';
import { mergeConfig } from 'vite';

const documentedNativeProps: Record<string, readonly string[]> = {
  scrollReveal: ['children', 'id', 'title', 'dir', 'lang', 'className', 'style', 'onFocus'],
  ambientBackground: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'style'],
  isotipo3D: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className'],
  indicator: ['id', 'title', 'dir', 'aria-describedby', 'className', 'onClick', 'onKeyDown', 'onFocus', 'onBlur'],
  panel: ['id', 'title', 'dir', 'aria-describedby', 'className'],
  panelHeader: ['id', 'title', 'dir', 'aria-describedby', 'className'],
  panelBody: ['id', 'title', 'dir', 'aria-describedby', 'className'],
  panelFooter: ['id', 'title', 'dir', 'aria-describedby', 'className'],
  collapsible: ['id', 'title', 'dir', 'aria-describedby', 'className'],
  collapsibleHeader: ['id', 'title', 'dir', 'aria-describedby', 'className'],
  collapsibleTrigger: [
    'id',
    'title',
    'dir',
    'aria-describedby',
    'className',
    'onClick',
    'onKeyDown',
    'onFocus',
    'onBlur',
    'aria-label',
    'aria-labelledby'
  ],
  collapsibleContent: ['title', 'dir', 'aria-describedby', 'className', 'role', 'aria-label', 'aria-labelledby'],
  moduleCard: ['id', 'dir', 'aria-describedby', 'aria-busy', 'onClick', 'className', 'style'],
  // TerminalCard redeclares children/className with own annotations; the Omit'd native
  // intersection only re-admits these remaining documented native div rows.
  terminalCard: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'onClick'],
  // ArticleFeature redeclares children/className on both union branches; the Omit'd native
  // anchor intersection only re-admits these documented rows. aria-label/aria-labelledby stay
  // documented because the whole-card anchor name is deliberately consumer-overridable.
  articleFeature: [
    'id',
    'dir',
    'lang',
    'target',
    'rel',
    'aria-describedby',
    'aria-label',
    'aria-labelledby',
    'onClick'
  ],
  // CommunityCard redeclares children/className with own annotations; style is protected
  // (spec §3), so the Omit'd native intersection only re-admits these documented article rows.
  communityCard: ['id', 'dir', 'lang', 'aria-describedby', 'onClick'],
  projectCard: ['id', 'dir', 'lang', 'aria-describedby', 'style', 'onClick'],
  tipCard: ['id', 'dir', 'lang', 'aria-describedby', 'style', 'onClick'],
  timeline: ['id', 'title', 'aria-describedby', 'aria-busy', 'className', 'style', 'onClick'],
  table: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'style', 'onClick'],
  appShell: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'onClick'],
  blogGrid: [
    'id',
    'title',
    'dir',
    'lang',
    'aria-label',
    'aria-labelledby',
    'aria-describedby',
    'className',
    'style',
    'onClick'
  ],
  chapterBreak: ['dir', 'lang', 'aria-label', 'aria-labelledby', 'aria-describedby', 'className', 'onClick'],
  closing: ['dir', 'lang', 'aria-label', 'aria-labelledby', 'aria-describedby', 'className', 'onClick'],
  blogGridFeature: [],
  blogGridRows: [],
  blogGridRow: [],
  blogGridArchive: [],
  liveBandField: ['id', 'title', 'dir', 'lang', 'aria-label', 'aria-labelledby', 'aria-describedby', 'className'],
  liveBandStreams: ['id', 'title', 'dir', 'lang', 'aria-label', 'aria-labelledby', 'aria-describedby', 'className'],
  liveBandVod: ['id', 'title', 'dir', 'lang', 'aria-label', 'aria-labelledby', 'aria-describedby', 'target', 'rel'],
  liveBandList: [],
  liveBandRows: ['id', 'title', 'dir', 'lang', 'aria-label', 'aria-labelledby', 'aria-describedby', 'className'],
  liveBandRow: [],
  hero: ['dir', 'lang', 'aria-label', 'aria-labelledby', 'aria-describedby', 'className', 'onClick'],
  labStage: ['dir', 'lang', 'aria-label', 'aria-labelledby', 'aria-describedby', 'className', 'onClick'],
  nowStrip: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'onClick'],
  footer: ['id', 'title', 'dir', 'lang', 'aria-label', 'aria-labelledby', 'aria-describedby', 'className', 'onClick'],
  footerMotto: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className'],
  footerBrand: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className'],
  footerNavigation: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className'],
  footerSocial: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className'],
  footerLegal: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className'],
  notesBoard: [
    'id',
    'title',
    'dir',
    'lang',
    'aria-label',
    'aria-labelledby',
    'aria-describedby',
    'className',
    'onClick'
  ],
  notesBoardSide: [],
  notesBoardList: [],
  sectionNav: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'onClick', 'hidden'],
  sectionShell: [
    'id',
    'title',
    'dir',
    'lang',
    'aria-label',
    'aria-labelledby',
    'aria-describedby',
    'className',
    'onClick'
  ],
  appIcon: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className'],
  avatar: ['id', 'title', 'aria-describedby', 'className', 'style'],
  navList: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'onClick'],
  pagination: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'onClick'],
  tabBar: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'onClick'],
  topBar: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'style', 'onClick'],
  sidebar: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'onClick'],
  calendarGrid: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'onClick'],
  moduleRail: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'onClick'],
  previewFrame: ['id', 'title', 'dir', 'lang', 'aria-label', 'aria-labelledby', 'aria-describedby', 'className'],
  carousel: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'onKeyDown', 'onFocus', 'onBlur'],
  button: ['type', 'disabled', 'onClick', 'id', 'title', 'aria-describedby', 'className', 'name', 'value', 'tabIndex'],
  buttonGroup: ['id', 'title', 'dir', 'aria-labelledby', 'aria-describedby', 'className'],
  pageHeader: ['id', 'dir', 'lang', 'aria-describedby', 'className', 'style', 'onClick'],
  checkbox: ['id', 'aria-label', 'aria-labelledby', 'aria-describedby', 'aria-invalid', 'className', 'form'],
  chip: ['id', 'title', 'name', 'onClick', 'aria-describedby', 'className', 'href', 'target', 'rel'],
  chipGroup: ['id', 'title', 'onClick', 'aria-describedby', 'className', 'style'],
  colorSwatchGroup: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'disabled'],
  countdown: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className'],
  dropzone: ['id', 'title', 'disabled', 'className', 'aria-describedby', 'onClick'],
  attachmentField: ['id', 'title', 'aria-describedby', 'className', 'style'],
  gauge: ['id', 'title', 'aria-describedby', 'className', 'style'],
  field: ['id', 'title', 'aria-describedby', 'className', 'style'],
  fieldMessage: ['id', 'title', 'role', 'aria-live', 'aria-describedby', 'className', 'style'],
  notice: ['id', 'title', 'role', 'aria-describedby', 'className', 'style'],
  divider: ['id', 'title', 'dir', 'aria-label', 'aria-labelledby', 'className', 'style'],
  aspectRatio: ['id', 'title', 'aria-describedby', 'className', 'style', 'onClick'],
  visuallyHidden: ['id', 'title', 'aria-describedby', 'className', 'style', 'lang'],
  skeleton: ['id', 'title', 'className', 'style'],
  spinner: ['id', 'title', 'className', 'style'],
  stat: ['id', 'title', 'aria-describedby', 'className', 'style'],
  socialLinks: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'style', 'onClick'],
  tabs: ['id', 'title', 'aria-describedby', 'className', 'style'],
  logo: ['id', 'title', 'className', 'style', 'target', 'rel'],
  statusDot: ['id', 'title', 'className', 'style'],
  kbd: ['id', 'title', 'className'],
  link: ['id', 'title', 'href', 'target', 'rel', 'onClick', 'aria-describedby', 'className', 'style'],
  listItem: ['id', 'title', 'aria-describedby', 'aria-labelledby', 'className', 'style', 'onClick'],
  listItemLeading: ['id', 'title', 'aria-describedby', 'className'],
  listItemTitle: ['id', 'title', 'aria-describedby', 'aria-labelledby', 'className'],
  listItemTrailing: ['id', 'title', 'aria-describedby', 'className'],
  listItemBody: ['id', 'title', 'aria-describedby', 'className'],
  listItemContent: ['id', 'title', 'aria-describedby', 'className'],
  listItemMedia: ['id', 'title', 'aria-describedby', 'className'],
  listItemFooter: ['id', 'title', 'aria-describedby', 'className'],
  listItemMeta: ['id', 'title', 'aria-describedby', 'className'],
  listItemActions: ['id', 'title', 'aria-describedby', 'className'],
  badge: ['id', 'title', 'aria-describedby', 'className'],
  radioGroup: ['id', 'aria-labelledby', 'aria-describedby', 'className'],
  selectTile: ['id', 'title', 'aria-describedby', 'className', 'style'],
  nowCard: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'style'],

  switch: ['id', 'aria-label', 'aria-labelledby', 'aria-describedby', 'className'],
  progressBar: ['id', 'title', 'aria-describedby', 'className', 'style'],
  meterRow: ['id', 'title', 'dir', 'lang', 'className', 'style'],
  pixel: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'style'],
  stepMeter: ['id', 'dir', 'lang', 'aria-describedby', 'className', 'style'],
  embed: [
    'allow',
    'allowFullScreen',
    'referrerPolicy',
    'sandbox',
    'onLoad',
    'id',
    'dir',
    'lang',
    'aria-describedby',
    'className'
  ],
  emptyState: ['id', 'dir', 'lang', 'aria-describedby', 'className', 'style', 'onClick'],
  breadcrumb: ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'style'],
  photoFrame: [
    'srcSet',
    'sizes',
    'width',
    'height',
    'loading',
    'decoding',
    'crossOrigin',
    'referrerPolicy',
    'onLoad',
    'onError',
    'id',
    'title',
    'lang',
    'dir',
    'aria-describedby',
    'className',
    'style'
  ],
  pullQuote: ['cite', 'id', 'title', 'lang', 'dir', 'aria-describedby', 'className'],
  textarea: [
    'id',
    'name',
    'rows',
    'placeholder',
    'disabled',
    'readOnly',
    'required',
    'maxLength',
    'aria-invalid',
    'aria-describedby',
    'className'
  ],
  input: ['id', 'name', 'placeholder', 'disabled', 'readOnly', 'required', 'className'],
  sectionHeader: ['id', 'dir', 'lang', 'aria-describedby', 'aria-labelledby', 'className', 'style', 'onClick'],
  sectionPanel: ['id', 'dir', 'lang', 'aria-describedby', 'aria-busy', 'className'],
  detailHeader: ['id', 'dir', 'lang', 'aria-describedby', 'className', 'onClick'],
  searchTrigger: [
    'id',
    'title',
    'disabled',
    'onClick',
    'aria-describedby',
    'aria-keyshortcuts',
    'aria-haspopup',
    'aria-expanded',
    'aria-controls',
    'className'
  ],
  select: [
    'id',
    'title',
    'aria-label',
    'aria-labelledby',
    'aria-describedby',
    'aria-invalid',
    'className',
    'onFocus',
    'onBlur',
    'form'
  ],
  slider: ['id', 'title', 'aria-describedby', 'className'],
  toggle: ['disabled', 'type', 'id', 'title', 'className', 'style', 'onClick', 'aria-describedby'],
  // Native props re-exposed in autodocs per component, keyed by camelCase component name.
  // Gauge retains its approved passive measurement list; Label documents the native
  // association (htmlFor/id) and the approved class-merge surface. Nothing else from
  // node_modules declarations is admitted.
  gaugeGroup: ['id', 'title', 'aria-describedby', 'className'],
  label: ['htmlFor', 'id', 'className'],
  stack: ['id', 'title', 'aria-describedby', 'className', 'style'],
  cluster: ['id', 'title', 'aria-describedby', 'className', 'style'],
  grid: ['id', 'title', 'aria-describedby', 'className', 'style'],
  gridItem: ['id', 'title', 'aria-describedby', 'className', 'style'],
  text: ['id', 'title', 'aria-describedby', 'className', 'style'],
  heading: ['id', 'title', 'aria-describedby', 'className', 'style'],
  prose: ['id', 'title', 'lang', 'dir', 'aria-describedby', 'className', 'style'],
  icon: ['id', 'aria-describedby', 'className', 'style'],
  iconButton: [
    'id',
    'title',
    'aria-describedby',
    'className',
    'type',
    'disabled',
    'onClick',
    'onKeyDown',
    'name',
    'value',
    'tabIndex'
  ],
  alertDialogTrigger: ['disabled', 'id', 'title', 'onClick', 'aria-label', 'aria-describedby', 'className'],
  alertDialogCancel: ['disabled', 'id', 'title', 'onClick', 'aria-label', 'aria-describedby', 'className'],
  alertDialogAction: ['disabled', 'id', 'title', 'onClick', 'aria-label', 'aria-describedby', 'className'],
  alertDialogContent: ['id', 'dir', 'lang', 'className', 'onClick'],
  dialogTrigger: ['disabled', 'id', 'title', 'onClick', 'aria-label', 'aria-describedby', 'className'],
  dialogClose: ['disabled', 'id', 'title', 'onClick', 'aria-label', 'aria-describedby', 'className'],
  dialogContent: ['id', 'dir', 'lang', 'className', 'onClick'],
  popoverTrigger: ['disabled', 'id', 'title', 'onClick', 'aria-label', 'aria-describedby', 'className'],
  popoverClose: ['disabled', 'id', 'title', 'onClick', 'aria-label', 'aria-describedby', 'className'],
  popoverContent: ['title', 'aria-describedby', 'className', 'onClick'],
  surface: ['id', 'title', 'role', 'aria-label', 'aria-labelledby', 'className', 'style']
};
// Own props that exist only as type-level rejections (`?: never` slots). They must never reach
// autodocs or Controls: Chip's union declares them to close excess-property leaks, not as API.
const hiddenOwnProps: Record<string, readonly string[]> = {
  chip: ['type', 'aria-pressed']
};

const camelCase = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);

const config: StorybookConfig = {
  staticDirs: [
    { from: '../packages/tokens/dist', to: '/tokens' },
    { from: './public', to: '/brand' }
  ],
  stories: ['../docs/**/*.mdx', '../packages/*/src/**/*.mdx', '../packages/*/src/**/*.stories.@(ts|tsx)'],
  addons: [
    '@storybook/addon-docs',
    '@storybook/addon-a11y',
    {
      name: '@storybook/addon-mcp',
      options: {
        endpoint: '/mcp',
        toolsets: { dev: false, docs: true, test: false }
      }
    }
  ],
  framework: { name: '@storybook/react-vite', options: {} },
  features: { componentsManifest: true },
  typescript: {
    reactDocgen: 'react-docgen-typescript',
    reactDocgenTypescriptOptions: {
      // Match the installed Vite plugin defaults in direct parser regressions too.
      shouldIncludePropTagMap: true,
      savePropValueAsString: true,
      shouldExtractLiteralValuesFromEnum: true,
      shouldRemoveUndefinedFromOptional: true,
      propFilter: (prop, component) => {
        const name = camelCase(component.name);
        if (hiddenOwnProps[name]?.includes(prop.name)) {
          return false;
        }
        return (
          documentedNativeProps[name]?.includes(prop.name) ||
          (prop.parent ? !/node_modules/.test(prop.parent.fileName) : true)
        );
      }
    }
  },
  viteFinal: async (cfg) =>
    mergeConfig(cfg, {
      plugins: [tailwindcss()],
      resolve: { alias: { '@': fileURLToPath(new URL('../packages/ui/src', import.meta.url)) } }
    })
};
export default config;
