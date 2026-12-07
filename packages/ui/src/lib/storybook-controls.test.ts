// @vitest-environment node
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { composeStory, INTERNAL_DEFAULT_PROJECT_ANNOTATIONS } from '@storybook/react-vite';
import { withCustomConfig } from 'react-docgen-typescript';
import type { SBType, StrictArgTypes } from 'storybook/internal/types';
import { beforeAll, describe, expect, it } from 'vitest';
import { jsdocControlsEnhancer, mapJSDocControls } from '../../../../.storybook/jsdoc-controls';
import config from '../../../../.storybook/main';
import preview from '../../../../.storybook/preview';
import { Spain, UnitedKingdom } from '../atoms/flag/Flag.stories';
import { FillColors, MutedWithColor, Default as ProgressBarDefault } from '../atoms/progress-bar/ProgressBar.stories';
import * as switchStories from '../atoms/switch/Switch.stories';
import { Default as GaugeGroupDefault, SeriesColorOrb } from '../molecules/gauge-group/GaugeGroup.stories';
import { Banded, Default, WithEyebrow } from '../molecules/section-panel/SectionPanel.stories';
import { heavyTestTimeoutMs as heavyDocgenTimeoutMs } from '../test/timeouts';

const components = [
  ['ModuleCard', 'molecules/module-card'],
  ['NowCard', 'molecules/now-card'],
  ['NowCardBody', 'molecules/now-card'],
  ['NowCardFooter', 'molecules/now-card'],
  ['NowCardDetail', 'molecules/now-card'],
  ['Timeline', 'molecules/timeline'],
  ['Avatar', 'atoms/avatar'],
  ['NavList', 'molecules/nav-list'],
  ['LanguageSwitcher', 'molecules/language-switcher'],
  ['Pagination', 'molecules/pagination'],
  ['Button', 'atoms/button'],
  ['Carousel', 'molecules/carousel'],
  ['ButtonGroup', 'molecules/button-group'],
  ['PageHeader', 'molecules/page-header'],
  ['ProjectCard', 'molecules/project-card'],
  ['ProjectCardTags', 'molecules/project-card'],
  ['ProjectCardCode', 'molecules/project-card'],
  ['ProjectCardFooter', 'molecules/project-card'],
  ['ArticleFeature', 'molecules/article-feature'],
  ['ArticleFeatureCover', 'molecules/article-feature'],
  ['Checkbox', 'atoms/checkbox'],
  ['Chip', 'atoms/chip'],
  ['ChipGroup', 'molecules/chip-group'],
  ['Countdown', 'atoms/countdown'],
  ['AspectRatio', 'primitives/aspect-ratio'],
  ['Cluster', 'primitives/stack'],
  ['Gauge', 'atoms/gauge'],
  ['Field', 'molecules/field'],
  ['FieldMessage', 'atoms/field-message'],
  ['ShortcutRecorder', 'molecules/shortcut-recorder'],
  ['Dropzone', 'atoms/dropzone'],
  ['AttachmentField', 'molecules/attachment-field'],
  ['Heading', 'primitives/text'],
  ['Icon', 'atoms/icon'],
  ['IconButton', 'atoms/icon-button'],
  ['Stack', 'primitives/stack'],
  ['Grid', 'primitives/grid'],
  ['GridItem', 'primitives/grid'],
  ['Text', 'primitives/text'],
  ['Surface', 'primitives/surface'],
  ['VisuallyHidden', 'primitives/visually-hidden'],
  ['Skeleton', 'primitives/skeleton'],
  ['Spinner', 'atoms/spinner'],
  ['Stat', 'atoms/stat'],
  ['Slider', 'atoms/slider'],
  ['RadioGroup', 'atoms/radio-group'],
  ['SearchTrigger', 'atoms/search-trigger'],
  ['SocialLinks', 'molecules/social-links'],
  ['SectionHeader', 'molecules/section-header'],
  ['SectionPanel', 'molecules/section-panel'],
  ['DetailHeader', 'molecules/detail-header'],
  ['Notice', 'molecules/notice'],
  ['Input', 'atoms/input'],
  ['Kbd', 'atoms/kbd'],
  ['Link', 'atoms/link'],
  ['ListItem', 'molecules/list-item'],
  ['ListItemTitle', 'molecules/list-item'],
  ['Badge', 'atoms/badge'],
  ['Logo', 'atoms/logo'],
  ['MeterRow', 'molecules/meter-row'],
  ['ProgressBar', 'atoms/progress-bar'],
  ['PullQuote', 'atoms/pull-quote'],
  ['Select', 'atoms/select'],
  ['SelectTile', 'molecules/select-tile'],
  ['StatusDot', 'atoms/status-dot'],
  ['Switch', 'atoms/switch'],
  ['Textarea', 'atoms/textarea'],
  ['Toggle', 'atoms/toggle'],
  ['Tooltip', 'atoms/tooltip'],
  // After Tooltip: TipCard re-exports PhotoFrameFocalPoint, whose shared top/right/bottom/left
  // literals must not re-intern before Tooltip's side enum (literal interning sets option order).
  ['TipCard', 'molecules/tip-card'],
  ['Menu', 'molecules/menu'],
  ['Tabs', 'molecules/tabs'],
  // Preserve the existing query prefix: TypeScript enum ordering depends on literal interning.
  ['Indicator', 'atoms/indicator'],
  ['Panel', 'molecules/panel'],
  ['PanelHeader', 'molecules/panel'],
  ['PanelBody', 'molecules/panel'],
  ['PanelFooter', 'molecules/panel'],
  ['Collapsible', 'molecules/collapsible'],
  ['CollapsibleHeader', 'molecules/collapsible'],
  ['CollapsibleTrigger', 'molecules/collapsible'],
  ['CollapsibleContent', 'molecules/collapsible'],
  ['GaugeGroup', 'molecules/gauge-group'],
  ['TerminalCard', 'molecules/terminal-card'],
  ['TerminalCardBar', 'molecules/terminal-card'],
  ['TerminalCardList', 'molecules/terminal-card'],
  ['CommunityCard', 'molecules/community-card'],
  ['CommunityCardMark', 'molecules/community-card'],
  ['CommunityCardMarkImage', 'molecules/community-card'],
  ['CommunityCardAction', 'molecules/community-card'],
  ['PhotoFrame', 'atoms/photo-frame'],
  ['Table', 'molecules/table'],
  ['BlogGrid', 'organisms/blog-grid'],
  ['BlogGridFeature', 'organisms/blog-grid'],
  ['BlogGridRows', 'organisms/blog-grid'],
  ['BlogGridRow', 'organisms/blog-grid'],
  ['BlogGridArchive', 'organisms/blog-grid'],
  ['LiveBandField', 'organisms/live-band'],
  ['LiveBandList', 'organisms/live-band'],
  ['LiveBandRow', 'organisms/live-band'],
  ['LiveBandRows', 'organisms/live-band'],
  ['LiveBandStreams', 'organisms/live-band'],
  ['LiveBandVod', 'organisms/live-band'],
  ['NowStrip', 'organisms/now-strip'],
  ['Footer', 'organisms/footer'],
  ['FooterMotto', 'organisms/footer'],
  ['FooterBrand', 'organisms/footer'],
  ['FooterNavigation', 'organisms/footer'],
  ['FooterSocial', 'organisms/footer'],
  ['FooterLegal', 'organisms/footer'],
  ['NotesBoard', 'organisms/notes-board'],
  ['NotesBoardList', 'organisms/notes-board'],
  ['NotesBoardSide', 'organisms/notes-board'],
  ['SectionShell', 'templates/section-shell'],
  ['TopBar', 'organisms/top-bar'],
  ['TopBarBrand', 'organisms/top-bar'],
  ['TopBarEnd', 'organisms/top-bar'],
  ['TopBarMobileTrigger', 'organisms/top-bar'],
  ['TopBarSearchCompact', 'organisms/top-bar'],
  ['TopBarSearchFull', 'organisms/top-bar'],
  ['TopBarUserMenu', 'organisms/top-bar'],
  ['Pixel', 'atoms/pixel'],
  ['SectionNav', 'organisms/section-nav'],
  ['ChapterBreak', 'organisms/chapter-break'],
  ['LabStage', 'organisms/lab-stage'],
  ['Closing', 'organisms/closing'],
  ['Hero', 'organisms/hero'],
  ['WebSection', 'organisms/web-section'],
  ['WebTemplate', 'templates/web-template'],
  ['AppIcon', 'atoms/app-icon'],
  ['StepMeter', 'atoms/step-meter'],
  ['Prose', 'primitives/prose'],
  ['EmptyState', 'molecules/empty-state'],
  ['Breadcrumb', 'molecules/breadcrumb'],
  ['Embed', 'atoms/embed'],
  ['ColorSwatchGroup', 'molecules/color-swatch-group'],
  ['Flag', 'atoms/flag'],
  ['Pressable', 'primitives/pressable']
] as const;
const expectedIconNames = [
  'github',
  'youtube',
  'twitch',
  'x',
  'linkedin',
  'instagram',
  'tiktok',
  'discord',
  'search',
  'arrow-left',
  'arrow-right',
  'arrow-up-right',
  'arrow-down',
  'play',
  'users',
  'menu',
  'radio',
  'terminal',
  'hammer',
  'compass',
  'alert',
  'close',
  'user',
  'bookmark',
  'bell',
  'settings',
  'log-out',
  'chevron-down',
  'calendar',
  'inbox',
  'lightbulb',
  'shuffle',
  'pause',
  'pencil',
  'send',
  'grip',
  'upload',
  'flask',
  'plug',
  'bot',
  'trash',
  'copy',
  'check',
  'minus',
  'plus',
  'circle-alert',
  'circle-check',
  'info',
  'download',
  'external-link',
  'layout-grid',
  'palette',
  'keyboard',
  'refresh-cw',
  'panel-left-close',
  'panel-left-open'
];
const parser = withCustomConfig(fileURLToPath(new URL('../../tsconfig.json', import.meta.url)), {
  ...config.typescript?.reactDocgenTypescriptOptions
});
let docs: ReturnType<typeof parser.parse>;

function component(name: string) {
  const doc = docs.find((item) => item.displayName === name);
  if (!doc) {
    throw new Error(`Missing docgen for ${name}`);
  }
  // Attach real parser output at the same boundary used by Vite's docgen transform.
  return Object.assign((_props: Record<string, unknown>) => null, { __docgenInfo: doc });
}

function story(name: string, registered = true) {
  return composeStory(
    {},
    { title: `Metadata/${name}`, component: component(name) },
    registered ? preview : {},
    'Default'
  );
}

type FixtureType = { name: string; value?: unknown[] | string };

function fixture(type: FixtureType, directive: unknown, reason?: string) {
  const argTypes: StrictArgTypes = {
    sample: {
      // Exercise runtime metadata too: SBEnumType's declared union omits primitive booleans.
      name: 'sample',
      description: 'Original description',
      type: type as SBType,
      table: {
        type: { summary: 'Original type' },
        defaultValue: { summary: 'Documented default' }
      }
    }
  };
  const metadata = {
    displayName: 'Fixture',
    __docgenInfo: {
      props: { sample: { tags: { control: directive, controlReason: reason } } }
    }
  };
  return { argTypes, metadata };
}

const expected: Record<string, Record<string, string | false>> = {
  websection: { header: false, media: false, body: false, actions: false, social: false },
  webtemplate: { topBar: false, content: false, footer: false, messages: false },
  labstage: {
    title: 'text',
    level: 'select',
    titleVariant: 'select',
    eyebrow: 'text',
    accent: 'text',
    lede: 'text',
    children: false,
    media: false,
    id: 'text'
  },
  chapterbreak: {
    title: 'text',
    level: 'select',
    titleVariant: 'select',
    eyebrow: 'text',
    accent: 'text',
    lede: 'text',
    media: false,
    id: 'text'
  },
  closing: {
    title: 'text',
    level: 'select',
    titleVariant: 'select',
    eyebrow: 'text',
    accent: 'text',
    lede: 'text',
    children: false,
    media: false
  },
  hero: {
    title: 'text',
    level: 'select',
    titleVariant: 'select',
    eyebrow: 'text',
    accent: 'text',
    lede: 'text',
    children: false,
    media: false,
    social: false,
    id: 'text'
  },
  sectionnav: {
    label: 'text',
    disclosureLabel: 'text',
    nextLabel: 'text',
    items: false,
    activeId: 'text',
    value: 'number',
    open: 'boolean',
    defaultOpen: 'boolean',
    onOpenChange: false,
    onNavigate: false
  },
  pixel: { state: 'select' },
  stepmeter: { label: 'text', value: 'number', steps: 'number' },
  prose: { children: false, size: 'select', tone: 'select' },
  emptystate: { title: 'text', level: 'select', description: 'text', icon: 'select', actions: false },
  notesboard: { children: false, sticky: 'boolean' },
  notesboardlist: { children: false },
  notesboardside: { children: false },
  bloggrid: { children: false },
  bloggridfeature: { children: false },
  bloggridrows: { children: false },
  bloggridrow: { children: false },
  bloggridarchive: { children: false },
  livebandfield: { children: false },
  livebandlist: { children: false },
  livebandrow: { children: false },
  livebandrows: { children: false },
  livebandstreams: { children: false },
  livebandvod: { children: false, href: 'text' },
  nowstrip: { label: 'text', children: false },
  footer: { wrap: 'boolean', register: 'select', children: false },
  footermotto: { children: false },
  footerbrand: { children: false },
  footernavigation: { label: 'text', level: 'select', items: false },
  footersocial: { children: false },
  footerlegal: { children: false },
  sectionshell: { height: 'select', register: 'select', wrap: 'boolean', children: false },
  topbar: {
    label: 'text',
    items: false,
    onNavigate: false,
    mobileNavigation: false,
    children: false,
    initialBackground: 'select',
    contentWidth: 'select'
  },
  topbarbrand: { children: false },
  topbarend: { children: false },
  topbarmobiletrigger: { children: false },
  topbarsearchcompact: { children: false },
  topbarsearchfull: { children: false },
  topbarusermenu: { children: false },
  colorswatchgroup: {
    label: 'text',
    options: false,
    value: 'text',
    onValueChange: false,
    customLabel: 'text',
    size: 'select',
    hideValue: 'boolean'
  },
  gaugegroup: {
    label: 'text',
    items: false,
    size: false,
    density: 'select',
    hideList: 'boolean',
    decorative: 'boolean',
    center: false
  },
  articlefeature: {
    title: 'text',
    href: 'text',
    asChild: 'boolean',
    level: 'select',
    eyebrow: 'text',
    detail: 'text',
    description: 'text',
    actionLabel: 'text',
    children: false,
    className: 'text'
  },
  articlefeaturecover: { coverWord: 'text', badge: 'text', children: false, className: 'text' },
  photoframe: {
    src: 'text',
    alt: 'text',
    ratio: false,
    variant: 'select',
    focalPoint: 'select',
    fit: 'select',
    imageCaption: 'text'
  },
  indicator: {
    children: false,
    tone: 'select',
    size: 'select',
    position: 'select',
    variant: 'select',
    count: 'number',
    max: 'number',
    badgeIcon: 'select'
  },
  panel: { children: false, variant: 'select', tone: 'select', accentEdge: 'select', fill: 'boolean' },
  panelheader: { children: false },
  panelbody: { children: false },
  panelfooter: { children: false },
  collapsible: { open: 'boolean', defaultOpen: 'boolean', onOpenChange: false, children: false, disabled: 'boolean' },
  collapsibleheader: { children: false, actions: false },
  collapsibletrigger: { children: false, motion: 'select' },
  collapsiblecontent: { children: false, padding: 'select', presence: 'select' },
  modulecard: {
    title: 'text',
    level: 'select',
    icon: false,
    children: false,
    footer: false,
    messages: false,
    status: 'select',
    variant: 'select',
    tone: 'select',
    actions: false
  },
  nowcard: {
    statusBadge: false,
    statusPresentation: 'select',
    title: 'text',
    level: 'select',
    size: 'select',
    children: false
  },
  nowcardbody: { children: false, className: 'text' },
  nowcardfooter: { children: false, className: 'text' },
  nowcarddetail: { children: false, className: 'text' },
  projectcard: {
    title: 'text',
    level: 'select',
    eyebrow: 'text',
    index: 'text',
    statusBadge: false,
    variant: 'select',
    size: 'select',
    children: false,
    className: 'text'
  },
  projectcardtags: { items: false, className: 'text' },
  projectcardcode: { label: 'text', items: false, className: 'text' },
  projectcardfooter: { children: false, className: 'text' },
  communitycard: {
    title: 'text',
    level: 'select',
    eyebrow: 'text',
    children: false,
    className: 'text'
  },
  communitycardmark: { children: false, className: 'text' },
  communitycardmarkimage: { src: 'text', alt: 'text', width: 'number', height: 'number' },
  communitycardaction: { children: false, className: 'text' },
  tipcard: {
    title: 'text',
    level: 'select',
    badge: 'text',
    src: 'text',
    alt: 'text',
    focalPoint: 'select',
    className: 'text'
  },
  field: {
    label: 'text',
    children: false,
    hint: 'text',
    hintTone: 'select',
    error: 'text',
    aside: false,
    counter: false,
    readout: 'text',
    hideLabel: 'boolean',
    layout: 'select'
  },
  fieldmessage: { children: false, tone: 'select', icon: 'select' },
  shortcutrecorder: { value: false, defaultValue: false, onValueChange: false, error: 'text', messages: false },
  timeline: {
    label: 'text',
    size: 'select',
    variant: 'select',
    items: false,
    messages: false,
    dir: 'select',
    'aria-live': 'select'
  },
  selecttile: {
    type: 'select',
    variant: 'select',
    label: 'text',
    options: false,
    ratio: 'select',
    disabled: 'boolean',
    dir: 'select',
    value: false,
    defaultValue: false,
    onValueChange: false,
    name: 'text',
    required: 'boolean'
  },
  carousel: {
    items: false,
    actions: false,
    label: 'text',
    value: 'text',
    defaultValue: 'text',
    onValueChange: false,
    messages: false,
    trackLayout: 'select',
    fadeEdges: 'boolean',
    hideScrollbar: 'boolean',
    coverflow: 'boolean',
    variant: 'select'
  },
  sectionpanel: { title: 'text', eyebrow: 'text', level: 'select', variant: 'select', children: false },
  sectionheader: {
    title: false,
    eyebrow: false,
    accent: 'text',
    accentBreak: 'boolean',
    lede: false,
    variant: 'select',
    level: 'select',
    titleId: 'text',
    tone: 'select'
  },
  appicon: { monogram: 'text', src: 'text', label: 'text', size: 'select' },
  avatar: { src: 'text', label: 'text', size: 'select', paused: 'boolean' },
  navlist: { label: 'text', items: false, onNavigate: false },
  languageswitcher: { label: 'text', items: false },
  flag: { code: 'select' },
  breadcrumb: { label: 'text', items: false, onNavigate: false },
  embed: { label: 'text', ratio: 'number', src: 'text', children: false, fallback: false, loading: 'select' },
  pagination: {
    label: 'text',
    value: 'number',
    pageCount: 'number',
    getHref: false,
    onNavigate: false,
    messages: false
  },
  detailheader: {
    title: false,
    eyebrow: false,
    lede: false,
    level: 'select',
    metadata: false,
    tags: false,
    links: false,
    newTabText: 'text',
    messages: false
  },
  button: {
    children: false,
    variant: 'select',
    size: 'select',
    icon: false,
    iconPosition: 'select',
    loading: 'boolean',
    asChild: 'boolean',
    labelWrap: 'boolean'
  },
  buttongroup: { label: 'text', variant: 'select', children: false },
  pageheader: { title: 'text', eyebrow: 'text', level: 'select', actions: false, leadingAction: false, lede: 'text' },
  checkbox: {
    checked: false,
    defaultChecked: false,
    onCheckedChange: false,
    disabled: 'boolean',
    required: 'boolean',
    name: 'text',
    value: 'text'
  },
  chipgroup: {
    type: 'select',
    label: 'text',
    options: false,
    disabled: 'boolean',
    dir: 'select',
    value: false,
    defaultValue: false,
    onValueChange: false
  },
  chip: {
    children: false,
    icon: false,
    pressed: 'boolean',
    defaultPressed: 'boolean',
    onPressedChange: false,
    mode: 'select',
    disabled: 'boolean',
    href: 'text',
    external: 'boolean',
    newTabText: 'text'
  },
  aspectratio: {
    ratio: 'number'
  },
  badge: { children: false, tone: 'select', variant: 'select', icon: false },
  countdown: {
    deadline: 'number',
    deadlineText: 'text',
    label: 'text',
    units: false,
    size: 'select',
    tone: 'select',
    onExpire: false,
    initializingText: 'text',
    expiredText: 'text',
    unavailableText: 'text',
    actions: false
  },
  dropzone: {
    onFiles: false,
    label: 'text',
    dropLabel: 'text',
    accept: 'text',
    multiple: 'boolean',
    variant: 'select'
  },
  attachmentfield: {
    label: 'text',
    acceptedTypes: false,
    maxFileBytes: 'number',
    maxFiles: 'number',
    onFilesRejected: false,
    messages: false,
    disabled: 'boolean',
    resetKey: false,
    children: false,
    value: false,
    onValueChange: false,
    defaultValue: false
  },
  stack: { gap: 'select', justifyContent: 'select', asChild: 'boolean', alignItems: 'select' },
  cluster: { gap: 'select', justifyContent: 'select', asChild: 'boolean', alignItems: 'select' },
  grid: { columnCount: 'select', gap: 'select', alignItems: 'select', collapseBelow: 'select', asChild: 'boolean' },
  griditem: { span: 'select', rowSpan: 'select', asChild: 'boolean' },
  text: {
    variant: 'select',
    foreground: 'select',
    tone: 'select',
    accent: 'text',
    accentBreak: 'boolean',
    children: false,
    asChild: 'boolean',
    truncate: 'boolean'
  },
  heading: {
    variant: 'select',
    foreground: 'select',
    tone: 'select',
    accent: 'text',
    accentBreak: 'boolean',
    children: false,
    level: 'select'
  },
  pressable: { label: 'text', radius: 'select', asChild: 'boolean', children: false },
  surface: { tone: 'select', elevation: 'select', padding: 'select', radius: 'select', asChild: 'boolean' },
  visuallyhidden: { children: false, asChild: 'boolean' },
  skeleton: { variant: 'select', size: 'select', pulse: 'boolean' },
  icon: { name: 'select', size: 'select', filled: 'boolean', label: 'text' },
  iconbutton: { label: 'text', icon: false, variant: 'select', size: 'select', asChild: 'boolean', children: false },
  spinner: { label: 'text', size: 'select' },
  stat: {
    label: 'text',
    value: false,
    delta: 'text',
    highlighted: 'boolean',
    size: 'select',
    unavailableText: 'text'
  },
  logo: { variant: 'select', size: 'select', label: 'text', href: 'text' },
  meterrow: { label: 'text', value: 'number', valueText: 'text', help: 'text', variant: 'select', messages: false },
  statusdot: { state: 'select', pulse: 'boolean' },
  kbd: { children: 'text', label: 'text' },
  link: {
    children: false,
    asChild: 'boolean',
    href: 'text',
    external: 'boolean',
    newTabText: 'text',
    arrow: 'boolean'
  },
  slider: {
    label: 'text',
    value: 'number',
    defaultValue: 'number',
    onValueChange: false,
    onValueCommit: false,
    min: 'number',
    max: 'number',
    step: 'number',
    valueText: false,
    disabled: 'boolean',
    name: 'text'
  },
  radiogroup: {
    label: 'text',
    options: false,
    value: 'text',
    defaultValue: 'text',
    onValueChange: false,
    orientation: 'select',
    disabled: 'boolean',
    required: 'boolean',
    name: 'text'
  },
  switch: {
    checked: 'boolean',
    defaultChecked: 'boolean',
    onCheckedChange: false,
    disabled: 'boolean',
    required: 'boolean',
    name: 'text',
    value: 'text'
  },
  tooltip: { content: 'text', children: false, side: 'select', className: 'text' },
  menu: {
    children: false,
    items: false,
    header: false,
    side: 'select',
    align: 'select',
    open: 'boolean',
    defaultOpen: 'boolean',
    onOpenChange: false,
    onNavigate: false,
    className: 'text'
  },
  tabs: {
    items: false,
    label: 'text',
    value: 'text',
    defaultValue: 'text',
    onValueChange: false,
    variant: 'select',
    size: 'select',
    fullWidth: 'boolean',
    labelWrap: 'boolean',
    fill: 'boolean',
    actions: false
  },
  progressbar: {
    value: 'number',
    label: 'text',
    valueText: 'text',
    size: 'select',
    variant: 'select',
    edge: 'boolean',
    color: 'text'
  },
  pullquote: { text: 'text', accent: 'text', source: 'text', variant: 'select', tone: 'select' },
  searchtrigger: { label: 'text', shortcut: 'text', compact: 'boolean' },
  sociallinks: {
    items: false,
    label: 'text',
    caption: false,
    inline: 'boolean',
    variant: 'select',
    size: 'select',
    gap: 'select',
    newTabText: 'text'
  },
  listitem: { status: 'select', variant: 'select', size: 'select', asChild: 'boolean', children: false },
  listitemtitle: { level: 'select', children: false },
  notice: {
    summary: 'text',
    children: false,
    tone: 'select',
    size: 'select',
    icon: false,
    actions: false,
    role: 'select'
  },
  textarea: { variant: 'select' },
  input: { size: 'select', variant: 'select', type: 'select', icon: false, loading: 'boolean' },
  select: {
    options: false,
    value: 'text',
    defaultValue: 'text',
    onValueChange: false,
    placeholder: 'text',
    size: 'select',
    name: 'text',
    required: 'boolean',
    disabled: 'boolean'
  },
  toggle: {
    pressed: 'boolean',
    defaultPressed: 'boolean',
    onPressedChange: false,
    children: false,
    icon: false,
    label: 'text',
    size: 'select'
  },
  table: {
    label: 'text',
    hideLabel: 'boolean',
    columns: false,
    rows: false,
    size: 'select',
    maxHeight: 'select',
    activeRowId: 'text',
    messages: false,
    variant: 'select',
    sort: false,
    defaultSort: false,
    onSortChange: false,
    selectable: 'boolean',
    value: false,
    defaultValue: false,
    onValueChange: false
  },
  gauge: {
    label: 'text',
    value: 'number',
    valueText: 'text',
    state: 'select',
    stateText: 'text',
    unavailableText: 'text',
    center: false,
    size: false
  },
  terminalcard: { label: 'text', children: false, className: 'text' },
  terminalcardbar: { children: false, shell: 'text', className: 'text' },
  terminalcardlist: { items: false, className: 'text' }
};
const ownPropCounts: Record<string, number> = {
  websection: 5,
  webtemplate: 4,
  labstage: 9,
  chapterbreak: 8,
  closing: 8,
  hero: 10,
  sectionnav: 10,
  pixel: 1,
  stepmeter: 3,
  prose: 3,
  emptystate: 5,
  notesboard: 2,
  notesboardlist: 1,
  notesboardside: 1,
  bloggrid: 1,
  bloggridfeature: 1,
  bloggridrows: 1,
  bloggridrow: 1,
  bloggridarchive: 1,
  livebandfield: 1,
  livebandlist: 1,
  livebandrow: 1,
  livebandrows: 1,
  livebandstreams: 1,
  livebandvod: 2,
  nowstrip: 2,
  footer: 3,
  footermotto: 1,
  footerbrand: 1,
  footernavigation: 3,
  footersocial: 1,
  footerlegal: 1,
  table: 16,
  sectionshell: 4,
  topbar: 7,
  topbarbrand: 1,
  topbarend: 1,
  topbarmobiletrigger: 1,
  topbarsearchcompact: 1,
  topbarsearchfull: 1,
  topbarusermenu: 1,
  colorswatchgroup: 7,
  gaugegroup: 7,
  articlefeature: 10,
  articlefeaturecover: 4,
  terminalcard: 3,
  terminalcardbar: 3,
  terminalcardlist: 2,
  photoframe: 7,
  indicator: 8,
  panel: 5,
  panelheader: 1,
  panelbody: 1,
  panelfooter: 1,
  collapsible: 5,
  collapsibleheader: 2,
  collapsibletrigger: 2,
  collapsiblecontent: 3,
  modulecard: 10,
  nowcard: 6,
  nowcardbody: 2,
  nowcardfooter: 2,
  nowcarddetail: 2,
  projectcard: 9,
  projectcardtags: 2,
  projectcardcode: 3,
  projectcardfooter: 2,
  communitycard: 5,
  communitycardmark: 2,
  communitycardmarkimage: 4,
  communitycardaction: 2,
  tipcard: 7,
  timeline: 7,
  selecttile: 12,
  carousel: 12,
  appicon: 4,
  avatar: 4,
  button: 8,
  checkbox: 7,
  chip: 10,
  chipgroup: 8,
  countdown: 11,
  aspectratio: 1,
  badge: 4,
  buttongroup: 3,
  pageheader: 6,
  dropzone: 6,
  attachmentfield: 12,
  gauge: 8,
  field: 10,
  fieldmessage: 3,
  shortcutrecorder: 5,
  icon: 4,
  iconbutton: 6,
  skeleton: 3,
  spinner: 2,
  stat: 6,
  logo: 4,
  meterrow: 6,
  statusdot: 2,
  kbd: 2,
  link: 6,
  listitem: 5,
  listitemtitle: 2,
  slider: 11,
  radiogroup: 9,
  searchtrigger: 3,
  navlist: 3,
  languageswitcher: 2,
  flag: 1,
  breadcrumb: 3,
  embed: 6,
  pagination: 6,
  detailheader: 9,
  sociallinks: 8,
  sectionheader: 9,
  sectionpanel: 5,
  notice: 7,
  switch: 7,
  tooltip: 4,
  menu: 10,
  tabs: 11,
  progressbar: 7,
  pullquote: 5,
  textarea: 1,
  input: 5,
  select: 9,
  toggle: 7,
  visuallyhidden: 2,
  stack: 4,
  cluster: 4,
  grid: 5,
  griditem: 3,
  text: 8,
  heading: 7,
  pressable: 4,
  surface: 5
};
const ownPropCount = (name: string): number => {
  const count = ownPropCounts[name.toLowerCase()];
  if (count === undefined) {
    throw new Error(`Missing own prop count for ${name}`);
  }
  return count;
};

describe('pure JSDoc Controls metadata mapping', () => {
  it.each([
    [{ name: 'string' }, 'text', { type: 'text' }],
    [{ name: 'number' }, 'number', { type: 'number' }],
    [{ name: 'boolean' }, 'boolean', { type: 'boolean' }],
    [{ name: 'enum', value: [false, true] }, 'boolean', { type: 'boolean' }],
    [{ name: 'enum', value: [true, false] }, 'boolean', { type: 'boolean' }],
    [{ name: 'enum', value: ['z', 2, false] }, 'select\nselect', { type: 'select' }],
    [{ name: 'string' }, ' text\r\ntext\n ', { type: 'text' }],
    [{ name: 'other', value: 'ReactNode' }, 'false', false]
  ] satisfies [FixtureType, unknown, unknown][])(
    'maps extracted %j with directive %j without mutating unrelated fields',
    (type, directive, control) => {
      const { argTypes, metadata } = fixture(type, directive, 'Non-serializable content; use the Content story.');
      const before = structuredClone(argTypes);
      const result = mapJSDocControls(argTypes, metadata);
      expect(result.diagnostics).toEqual([]);
      expect(result.argTypes.sample).toEqual({
        ...before.sample,
        control,
        ...('value' in type && type.name === 'enum' && String(directive).startsWith('select')
          ? { options: type.value }
          : {})
      });
      expect(result.argTypes.sample?.table?.disable).toBeUndefined();
      expect(argTypes).toEqual(before);
    }
  );

  it.each([
    [{ name: 'string' }, 'select'],
    [{ name: 'other', value: 'GaugeSize | number' }, 'select'],
    [{ name: 'enum', value: [] }, 'select'],
    [{ name: 'enum', value: [Number.NaN] }, 'select'],
    [{ name: 'enum', value: [Number.POSITIVE_INFINITY] }, 'select'],
    [{ name: 'enum', value: [{ value: '"alias"' }] }, 'select'],
    [{ name: 'enum', value: ['false', 'true'] }, 'boolean'],
    [{ name: 'enum', value: [true] }, 'boolean'],
    [{ name: 'other', value: 'ReactNode' }, 'boolean'],
    [{ name: 'string' }, 'number'],
    [{ name: 'number' }, 'text'],
    [{ name: 'text' }, 'text'],
    [{ name: 'string' }, 'string'],
    [{ name: 'number' }, 'range'],
    [{ name: 'enum', value: ['a', 'b'] }, 'select\nnumber'],
    [{ name: 'string' }, ''],
    [{ name: 'string' }, null],
    [{ name: 'string' }, { type: 'text' }],
    [{ name: 'other', value: 'ReactNode' }, 'false']
  ] satisfies [FixtureType, unknown][])(
    'diagnoses incompatible or unsupported metadata: %j / %j',
    (type, directive) => {
      const { argTypes, metadata } = fixture(type, directive);
      const result = mapJSDocControls(argTypes, metadata);
      expect(result.diagnostics).toHaveLength(1);
      expect(result.diagnostics[0]).toMatch(/^Fixture\.sample: /);
      expect(result.argTypes).toEqual(argTypes);
      expect(result.argTypes.sample?.control).toBeUndefined();
    }
  );

  it('rejects the obsolete string directive without changing the row or native fallback', () => {
    const { argTypes, metadata } = fixture({ name: 'string' }, 'string');
    expect(mapJSDocControls(argTypes, metadata)).toEqual({
      argTypes,
      diagnostics: ['Fixture.sample: unsupported @control string']
    });
  });

  it.each([false, { type: 'radio' }] as const)('preserves explicit control override %j', (control) => {
    const { argTypes, metadata } = fixture({ name: 'enum', value: ['b', 'a'] }, 'select');
    argTypes.sample = { ...argTypes.sample, name: 'sample', control, options: ['a', 'b'] };
    expect(mapJSDocControls(argTypes, metadata)).toEqual({ argTypes, diagnostics: [] });
  });

  it('rejects conflicting options instead of synthesizing a select from unverified choices', () => {
    const { argTypes, metadata } = fixture({ name: 'enum', value: ['b', 'a'] }, 'select');
    argTypes.sample = { ...argTypes.sample, name: 'sample', options: ['alias'] };
    const result = mapJSDocControls(argTypes, metadata);
    expect(result.argTypes).toEqual(argTypes);
    expect(result.diagnostics).toEqual(['Fixture.sample: @control select conflicts with existing options']);
  });

  it('ignores unknown, inherited, untagged and absent rows without creating props', () => {
    const { argTypes } = fixture({ name: 'string' }, 'text');
    const metadata = {
      __docgenInfo: {
        props: {
          sample: { parent: { fileName: '/repo/node_modules/@types/react/index.d.ts' }, tags: { control: 'nonsense' } },
          missing: { tags: { control: 'text' } }
        }
      }
    };
    for (const value of [
      undefined,
      null,
      [],
      'unknown',
      {},
      { __docgenInfo: [] },
      metadata,
      { __docgenInfo: { props: { sample: { tags: {} } } } }
    ]) {
      expect(mapJSDocControls(argTypes, value)).toEqual({ argTypes, diagnostics: [] });
    }
    expect(mapJSDocControls({}, metadata)).toEqual({ argTypes: {}, diagnostics: [] });
  });

  it('fails safe per prop without dropping a valid sibling', () => {
    const { argTypes, metadata } = fixture({ name: 'string' }, 'text');
    const result = mapJSDocControls(
      { ...argTypes, invalid: { name: 'invalid', type: { name: 'number' } } },
      {
        ...metadata,
        __docgenInfo: {
          props: {
            ...metadata.__docgenInfo.props,
            invalid: { tags: { control: 'text' } }
          }
        }
      }
    );
    expect(result.argTypes.sample?.control).toEqual({ type: 'text' });
    expect(result.argTypes.invalid?.control).toBeUndefined();
    expect(result.diagnostics).toEqual(['Fixture.invalid: @control text is incompatible with the extracted type']);
  });
});

describe('Dialog sheet layout Controls', () => {
  it('maps the Dialog root pending boolean without injecting an argument', { timeout: heavyDocgenTimeoutMs }, () => {
    const doc = parser
      .parse(fileURLToPath(new URL('../molecules/dialog/Dialog.tsx', import.meta.url)))
      .find((item) => item.displayName === 'Dialog');
    expect(doc).toBeDefined();
    const metadata = Object.assign((_props: Record<string, unknown>) => null, { __docgenInfo: doc });
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    expect(mapJSDocControls(extract(metadata), metadata).diagnostics).toEqual([]);
    const composed = composeStory({}, { title: 'Metadata/Dialog', component: metadata }, preview, 'Default');
    expect(composed.argTypes.pending?.control).toEqual({ type: 'boolean' });
    expect(composed.argTypes.pending?.table?.defaultValue?.summary).toBe('false');
    expect(composed.argTypes.pending?.type?.required).not.toBe(true);
    expect(composed.args).toEqual({});
  });
  it('maps the full public rows and conditional choices without diagnostics or injected args', {
    timeout: heavyDocgenTimeoutMs
  }, () => {
    const doc = parser
      .parse(fileURLToPath(new URL('../molecules/dialog/Dialog.tsx', import.meta.url)))
      .find((item) => item.displayName === 'DialogContent');
    expect(doc).toBeDefined();
    const metadata = Object.assign((_props: Record<string, unknown>) => null, { __docgenInfo: doc });
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    expect(mapJSDocControls(extract(metadata), metadata).diagnostics).toEqual([]);
    const composed = composeStory({}, { title: 'Metadata/DialogContent', component: metadata }, preview, 'Default');
    for (const [name, options, defaultValue] of [
      ['size', ['sm', 'md', 'lg', 'full'], '"md"'],
      ['titleOverflow', ['default', 'clamp'], '"default"'],
      ['actionsPlacement', ['footer', 'header'], '"footer"']
    ] as const) {
      const row = composed.argTypes[name];
      expect(row?.control, name).toEqual({ type: 'select' });
      expect([...(row?.options ?? [])].sort(), name).toEqual([...options].sort());
      expect(row?.table?.defaultValue?.summary, name).toBe(defaultValue);
      expect(row?.type?.required, name).not.toBe(true);
    }
    for (const name of [
      'variant',
      'container',
      'overlayScope',
      'bodyPadding',
      'headerLayout',
      'title',
      'description',
      'statusText',
      'children',
      'actions',
      'dismissLabel'
    ]) {
      expect(composed.argTypes[name], name).toBeDefined();
    }
    expect(composed.args).toEqual({});
  });
});

describe('Dialog header-layout Controls', () => {
  it('maps AlertDialog pending and placement through real extraction without injecting values', {
    timeout: heavyDocgenTimeoutMs
  }, () => {
    const extracted = parser.parse(
      fileURLToPath(new URL('../molecules/alert-dialog/AlertDialog.tsx', import.meta.url))
    );
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    for (const name of ['AlertDialog', 'AlertDialogContent']) {
      const doc = extracted.find((item) => item.displayName === name);
      expect(doc).toBeDefined();
      const metadata = Object.assign((_props: Record<string, unknown>) => null, { __docgenInfo: doc });
      expect(mapJSDocControls(extract(metadata), metadata).diagnostics, name).toEqual([]);
      const composed = composeStory({}, { title: `Metadata/${name}`, component: metadata }, preview, 'Default');
      expect(composed.args).toEqual({});
      if (name === 'AlertDialog') {
        expect(composed.argTypes.pending?.control).toEqual({ type: 'boolean' });
        expect(composed.argTypes.pending?.table?.defaultValue?.summary).toBe('false');
        expect(composed.argTypes.pending?.type?.required).not.toBe(true);
      } else {
        expect(composed.argTypes.container?.control).toBe(false);
        expect(composed.argTypes.container?.table?.disable).toBeUndefined();
        expect(composed.argTypes.container?.table?.defaultValue).toBeUndefined();
        expect(composed.argTypes.overlayScope?.control).toEqual({ type: 'select' });
        expect([...(composed.argTypes.overlayScope?.options ?? [])].sort()).toEqual(['container', 'viewport']);
        expect(composed.argTypes.overlayScope?.table?.defaultValue).toBeUndefined();
      }
    }
  });

  for (const [name, path, defaultValue] of [
    ['DialogContent', 'molecules/dialog/Dialog.tsx', 'inline'],
    ['AlertDialogContent', 'molecules/alert-dialog/AlertDialog.tsx', 'stacked']
  ] as const) {
    it(`maps ${name} as an optional select with its own default and no injected argument`, {
      timeout: heavyDocgenTimeoutMs
    }, () => {
      const doc = parser
        .parse(fileURLToPath(new URL(`../${path}`, import.meta.url)))
        .find((item) => item.displayName === name);
      expect(doc).toBeDefined();
      const metadata = Object.assign((_props: Record<string, unknown>) => null, { __docgenInfo: doc });
      const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
      expect(mapJSDocControls(extract(metadata), metadata).diagnostics).toEqual([]);
      const composed = composeStory({}, { title: `Metadata/${name}`, component: metadata }, preview, 'Default');
      const row = composed.argTypes.headerLayout;
      expect(row?.control).toEqual({ type: 'select' });
      expect([...(row?.options ?? [])].sort()).toEqual(['inline', 'stacked']);
      expect(row?.type?.required).not.toBe(true);
      expect(row?.table?.defaultValue?.summary).toBe(`"${defaultValue}"`);
      expect(composed.args).toEqual({});
    });
  }
});

describe('registered JSDoc Controls through installed Storybook extraction and inference', () => {
  it('documents optional Tabs actions without offering a controller or injecting an arg (#732)', () => {
    const metadata = component('Tabs');
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    expect(mapJSDocControls(extract(metadata), metadata).diagnostics).toEqual([]);
    const { argTypes, args } = story('Tabs');
    expect(argTypes.actions).toMatchObject({ control: false, type: { required: false } });
    expect(argTypes.actions?.table?.disable).toBeUndefined();
    expect(argTypes.actions?.table?.defaultValue).toBeUndefined();
    expect(args).toEqual({});
  });

  it('presents the required Pressable name and optional radius and Slot controls without injecting args (#741)', () => {
    const { argTypes, args } = story('Pressable');
    expect(argTypes.label).toMatchObject({ control: { type: 'text' }, type: { name: 'string', required: true } });
    expect(argTypes.label?.table?.defaultValue).toBeUndefined();
    expect(argTypes.radius).toMatchObject({
      control: { type: 'select' },
      options: ['md', 'full'],
      type: { required: false }
    });
    expect(argTypes.asChild).toMatchObject({ control: { type: 'boolean' }, type: { required: false } });
    expect(argTypes.children).toMatchObject({ control: false, type: { required: false } });
    expect(argTypes.shape).toBeUndefined();
    expect(args).toEqual({});
  });

  it('presents the required Flag country code as a two-option select without a default (FL-04)', () => {
    const { argTypes, args } = story('Flag');
    expect(Object.keys(argTypes)).toEqual(['code']);
    expect(argTypes.code).toMatchObject({
      control: { type: 'select' },
      options: ['es', 'gb'],
      type: { required: true }
    });
    expect(argTypes.code?.table?.defaultValue).toBeUndefined();
    expect(args).toEqual({});
    expect(Spain.args).toEqual({ code: 'es' });
    expect(UnitedKingdom.args).toEqual({ code: 'gb' });
  });

  it('LS-AC07 and LS3-04 map the group name, pair and optional flags-only toggle without injecting args', () => {
    const { argTypes, args } = story('LanguageSwitcher');
    expect(argTypes.label).toMatchObject({ control: { type: 'text' }, type: { required: true } });
    expect(argTypes.items).toMatchObject({ control: false, type: { required: true } });
    for (const name of ['label', 'items']) {
      expect(argTypes[name]?.table?.disable).not.toBe(true);
      expect(argTypes[name]?.table?.defaultValue).toBeUndefined();
    }
    expect(argTypes.hideLabel).toMatchObject({
      control: { type: 'boolean' },
      type: { required: false },
      table: { defaultValue: { summary: 'false' } }
    });
    expect(mapJSDocControls(argTypes, component('LanguageSwitcher')).diagnostics).toEqual([]);
    expect(args).toEqual({});
  });

  it('maps PhotoFrame placement and finish to selects in extracted order with no arg injection (PF6-05)', () => {
    const metadata = component('PhotoFrame');
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    const extracted = extract(metadata);
    expect(mapJSDocControls(extracted, metadata).diagnostics).toEqual([]);
    const composed = story('PhotoFrame');
    for (const [name, options, fallback] of [
      ['captionPlacement', ['below', 'overlay'], 'below'],
      ['variant', ['accented', 'default', 'framed'], 'default']
    ] as const) {
      const row = composed.argTypes[name];
      expect(row?.control, name).toEqual({ type: 'select' });
      expect([...(row?.options ?? [])].sort(), name).toEqual(options);
      const extractedType = extracted[name]?.type;
      expect(extractedType?.name, name).toBe('enum');
      expect(row?.options, name).toEqual(extractedType?.name === 'enum' ? extractedType.value : undefined);
      expect(row?.table?.defaultValue?.summary, name).toBe(`"${fallback}"`);
    }
    expect(composed.args).toEqual({});
  });

  it('keeps SectionNav naming controls and defaults without adding register inputs (SN4-06)', () => {
    const nav = story('SectionNav');
    for (const name of ['disclosureLabel', 'nextLabel']) {
      expect(nav.argTypes[name]?.type, name).toMatchObject({ name: 'string', required: true });
      expect(nav.argTypes[name]?.control, name).toEqual({ type: 'text' });
      expect(nav.argTypes[name]?.table?.defaultValue, name).toBeUndefined();
    }
    for (const name of ['register', 'variant', 'size']) {
      expect(nav.argTypes[name], name).toBeUndefined();
    }
    expect(nav.argTypes.defaultOpen?.table?.defaultValue?.summary).toBe('false');
  });

  it('retains TopBar required inputs, native rows and parts without defaults', () => {
    const card = story('TopBar');
    const mobile = card.argTypes.mobileNavigation;
    expect(mobile?.control).toBe(false);
    expect(mobile?.type?.required).not.toBe(true);
    expect(mobile?.table?.disable).toBeUndefined();
    expect(mobile?.table?.defaultValue).toBeUndefined();
    expect(mobile?.description).toMatch(/compact navigation/i);
    expect(card.args).not.toHaveProperty('mobileNavigation');
    for (const name of ['label', 'items', 'children']) {
      expect(card.argTypes[name]?.type?.required, name).toBe(true);
      expect(card.argTypes[name]?.table?.defaultValue, name).toBeUndefined();
    }
    for (const name of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'style', 'onClick']) {
      expect(card.argTypes[name], name).toBeDefined();
    }
    for (const name of ['role', 'ref', 'asChild', 'dangerouslySetInnerHTML']) {
      expect(card.argTypes[name], name).toBeUndefined();
    }
    for (const [name, options, value] of [
      ['initialBackground', ['solid', 'transparent'], '"transparent"'],
      ['contentWidth', ['content', 'full'], '"content"']
    ] as const) {
      expect(card.argTypes[name]?.control).toEqual({ type: 'select' });
      expect([...(card.argTypes[name]?.options ?? [])].sort()).toEqual(options);
      expect(card.argTypes[name]?.table?.defaultValue?.summary).toBe(value);
    }
    for (const name of [
      'TopBarBrand',
      'TopBarEnd',
      'TopBarMobileTrigger',
      'TopBarSearchCompact',
      'TopBarSearchFull',
      'TopBarUserMenu'
    ]) {
      expect(story(name).argTypes.children?.type?.required, name).toBe(true);
      expect(story(name).argTypes.children?.control, name).toBe(false);
      expect(story(name).argTypes.className, name).toBeUndefined();
    }
  });
  it('retains CommunityCard band anatomy, required parts and documented native rows', () => {
    const card = story('CommunityCard');
    expect(card.argTypes.title?.type).toMatchObject({ name: 'string', required: true });
    expect(card.argTypes.title?.control).toEqual({ type: 'text' });
    expect(card.argTypes.level?.control).toEqual({ type: 'select' });
    expect(card.argTypes.eyebrow?.control).toEqual({ type: 'text' });
    expect(card.argTypes.children?.type?.required).toBe(false);
    expect(card.argTypes.children?.control).toBe(false);
    expect(card.argTypes.className?.control).toEqual({ type: 'text' });
    for (const name of ['id', 'dir', 'lang', 'aria-describedby', 'onClick']) {
      expect(card.argTypes[name], name).toBeDefined();
    }
    for (const name of [
      'style',
      'role',
      'tabIndex',
      'aria-label',
      'aria-labelledby',
      'aria-pressed',
      'aria-selected',
      'aria-live',
      'ref',
      'asChild',
      'variant'
    ]) {
      expect(card.argTypes[name], name).toBeUndefined();
    }
    const mark = story('CommunityCardMark');
    expect(mark.argTypes.children?.type?.required).toBe(true);
    expect(mark.argTypes.children?.control).toBe(false);
    expect(mark.argTypes.className?.control).toEqual({ type: 'text' });
    const action = story('CommunityCardAction');
    expect(action.argTypes.children?.type?.required).toBe(true);
    expect(action.argTypes.children?.control).toBe(false);
    expect(action.argTypes.className?.control).toEqual({ type: 'text' });
    for (const composed of [card, mark, action]) {
      expect(composed.args).toEqual({});
    }
  });

  it('exposes four required CommunityCardMarkImage controls without defaults', () => {
    const { argTypes } = story('CommunityCardMarkImage');
    expect(Object.keys(argTypes).sort()).toEqual(['alt', 'height', 'src', 'width']);
    for (const [prop, control] of Object.entries(expected.communitycardmarkimage ?? {})) {
      expect(argTypes[prop]?.control, prop).toEqual({ type: control });
      expect(argTypes[prop]?.type, prop).toMatchObject({
        name: control === 'text' ? 'string' : 'number',
        required: true
      });
      expect(argTypes[prop]?.table?.defaultValue, prop).toBeUndefined();
    }
  });

  it('retains AppIcon required monogram, passive native rows and size choices', () => {
    const { argTypes, args } = story('AppIcon');
    expect(argTypes.monogram?.type).toMatchObject({ name: 'string', required: true });
    for (const prop of ['monogram', 'src', 'label']) {
      expect(argTypes[prop]?.control).toEqual({ type: 'text' });
      expect(argTypes[prop]?.table?.defaultValue).toBeUndefined();
    }
    expect(argTypes.size?.control).toEqual({ type: 'select' });
    expect([...(argTypes.size?.options ?? [])].sort()).toEqual(['lg', 'md', 'sm']);
    expect(argTypes.size?.table?.defaultValue?.summary).toBe('"md"');
    for (const prop of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className']) {
      expect(argTypes[prop], prop).toBeDefined();
    }
    for (const prop of [
      'children',
      'role',
      'aria-label',
      'aria-labelledby',
      'aria-hidden',
      'tabIndex',
      'style',
      'dangerouslySetInnerHTML',
      'contentEditable',
      'onClick',
      'onKeyDown',
      'ref',
      'asChild',
      'alt'
    ]) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
    expect(args).toEqual({});
  });
  it('maps Carousel track layout as an optional select without injecting an argument', () => {
    const metadata = component('Carousel');
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    expect(mapJSDocControls(extract(metadata), metadata).diagnostics).toEqual([]);
    const { argTypes, args } = story('Carousel');
    expect(argTypes.trackLayout?.control).toEqual({ type: 'select' });
    expect(argTypes.trackLayout?.options).toEqual(['default', 'full-width', 'rail']);
    expect(argTypes.trackLayout?.type?.required).not.toBe(true);
    expect(argTypes.trackLayout?.table?.defaultValue?.summary).toBe('"default"');
    expect(args).toEqual({});
  });
  it('maps the Carousel rail flags to optional boolean Controls without injecting args (#731)', () => {
    const { argTypes, args } = story('Carousel');
    for (const name of ['fadeEdges', 'hideScrollbar', 'coverflow']) {
      expect(argTypes[name], name).toMatchObject({
        control: { type: 'boolean' },
        type: { required: false },
        table: { defaultValue: { summary: 'false' } }
      });
    }
    expect(args).toEqual({});
  });
  it('documents the Carousel action slot without a widget or an injected default', () => {
    const { argTypes, args } = story('Carousel');
    expect(argTypes.actions?.control).toBe(false);
    expect(argTypes.actions?.table?.disable).not.toBe(true);
    expect(argTypes.actions?.table?.defaultValue?.summary).toBeUndefined();
    expect(args).toEqual({});
  });
  it('maps Carousel variant as an optional select without injecting an argument', () => {
    const metadata = component('Carousel');
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    expect(mapJSDocControls(extract(metadata), metadata).diagnostics).toEqual([]);
    const { argTypes, args } = story('Carousel');
    expect(argTypes.variant?.control).toEqual({ type: 'select' });
    expect(argTypes.variant?.options).toEqual(['default', 'current-emphasis']);
    expect(argTypes.variant?.type?.required).not.toBe(true);
    expect(argTypes.variant?.table?.defaultValue?.summary).toBe('"default"');
    expect(args).toEqual({});
  });
  it('maps TipCard caption treatment to an optional select in the extracted order (TC-05)', () => {
    const metadata = component('TipCard');
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    const extracted = extract(metadata);
    expect(mapJSDocControls(extracted, metadata).diagnostics).toEqual([]);
    const { argTypes, args } = story('TipCard');
    expect(argTypes.variant?.control).toEqual({ type: 'select' });
    expect(argTypes.variant?.options).toEqual(extracted.variant?.type?.value);
    expect([...(argTypes.variant?.options ?? [])].sort()).toEqual(['default', 'overlay']);
    expect(argTypes.variant?.type?.required).not.toBe(true);
    expect(argTypes.variant?.table?.defaultValue?.summary).toBe('"default"');
    expect(args).toEqual({});
  });
  it.each(['Hero', 'Closing', 'ChapterBreak', 'LabStage'])(
    'maps %s titleVariant as an optional select without injecting an argument (#560)',
    (name) => {
      const metadata = component(name);
      const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
      expect(mapJSDocControls(extract(metadata), metadata).diagnostics, name).toEqual([]);
      const { argTypes, args } = story(name);
      expect(argTypes.titleVariant?.control, name).toEqual({ type: 'select' });
      expect([...(argTypes.titleVariant?.options ?? [])].sort(), name).toEqual(['hero', 'show']);
      expect(argTypes.titleVariant?.type?.required, name).not.toBe(true);
      expect(argTypes.titleVariant?.table?.defaultValue?.summary, name).toBe('"hero"');
      expect(args, name).toEqual({});
    }
  );
  it('maps Collapsible part controls and defaults through the registered pipeline', () => {
    for (const name of ['CollapsibleHeader', 'CollapsibleTrigger', 'CollapsibleContent']) {
      const metadata = component(name);
      const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
      expect(mapJSDocControls(extract(metadata), metadata).diagnostics, name).toEqual([]);
      expect(story(name).args).toEqual({});
    }
    const header = story('CollapsibleHeader').argTypes;
    expect(header.children?.control).toBe(false);
    expect(header.actions?.control).toBe(false);
    expect(header.children?.type?.required).toBe(true);
    const trigger = story('CollapsibleTrigger').argTypes;
    expect(trigger.motion?.control).toEqual({ type: 'select' });
    expect([...(trigger.motion?.options ?? [])].sort()).toEqual(['default', 'none']);
    expect(trigger.motion?.table?.defaultValue?.summary).toBe('"default"');
    const content = story('CollapsibleContent').argTypes;
    expect(content.padding?.control).toEqual({ type: 'select' });
    expect([...(content.padding?.options ?? [])].sort()).toEqual(['md', 'sm']);
    expect(content.padding?.table?.defaultValue?.summary).toBe('"md"');
    expect(content.presence?.control).toEqual({ type: 'select' });
    expect([...(content.presence?.options ?? [])].sort()).toEqual(['keep-mounted', 'unmount']);
    expect(content.presence?.table?.defaultValue?.summary).toBe('"unmount"');
    expect(content.forceMount).toBeUndefined();
  });

  it('maps Button labelWrap as an optional boolean control without an injected argument', () => {
    const metadata = component('Button');
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    expect(mapJSDocControls(extract(metadata), metadata).diagnostics).toEqual([]);
    const { argTypes, args } = story('Button');
    expect(argTypes.labelWrap?.control).toEqual({ type: 'boolean' });
    expect(argTypes.labelWrap?.type?.required).not.toBe(true);
    expect(argTypes.labelWrap?.table?.defaultValue?.summary).toBe('false');
    expect(args).toEqual({});
  });
  it('maps the Tabs layout flags as optional boolean controls with false defaults', () => {
    const metadata = component('Tabs');
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    const rows: StrictArgTypes = extract(metadata);
    expect(mapJSDocControls(rows, metadata).diagnostics).toEqual([]);
    const composed = story('Tabs');
    for (const name of ['fullWidth', 'labelWrap', 'fill']) {
      expect(composed.argTypes[name]?.control, name).toEqual({ type: 'boolean' });
      expect(composed.argTypes[name]?.type?.required, name).not.toBe(true);
      expect(composed.argTypes[name]?.table?.defaultValue?.summary, name).toBe('false');
    }
    expect(composed.args).toEqual({});
  });
  it('extracts Table required data and maps its controls without diagnostics', () => {
    const metadata = component('Table');
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    const rows: StrictArgTypes = extract(metadata);
    expect(rows.label?.type?.required).toBe(true);
    expect(rows.columns?.type?.required).toBe(true);
    expect(rows.rows?.type?.required).toBe(true);
    expect(mapJSDocControls(rows, metadata).diagnostics).toEqual([]);
    const composed = story('Table');
    expect(composed.argTypes.label?.control).toEqual({ type: 'text' });
    expect(composed.argTypes.columns?.control).toBe(false);
    expect(composed.argTypes.hideLabel?.control).toEqual({ type: 'boolean' });
  });
  it('maps PageHeader lede and leading action without hiding rows or inventing defaults', () => {
    const metadata = component('PageHeader');
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    expect(mapJSDocControls(extract(metadata), metadata).diagnostics).toEqual([]);
    const { argTypes, args } = story('PageHeader');
    expect(argTypes.lede?.type).toMatchObject({ name: 'string', required: false });
    expect(argTypes.lede?.control).toEqual({ type: 'text' });
    expect(argTypes.leadingAction?.control).toBe(false);
    for (const name of ['lede', 'leadingAction']) {
      expect(argTypes[name]?.table?.disable, name).toBeUndefined();
      expect(argTypes[name]?.table?.defaultValue, name).toBeUndefined();
    }
    expect(argTypes.actions?.control).toBe(false);
    expect(args).toEqual({});
  });
  it('retains Field required content, stacked defaults, choices and supported native rows', () => {
    const { argTypes, args } = story('Field');
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.children?.type?.required).toBe(true);
    expect(argTypes.children?.control).toBe(false);
    expect(argTypes.counter?.control).toBe(false);
    expect(argTypes.aside?.control).toBe(false);
    expect(argTypes.aside?.type?.required).not.toBe(true);
    expect(argTypes.aside?.table?.disable).toBeUndefined();
    expect(argTypes.aside?.table?.defaultValue).toBeUndefined();
    expect(argTypes.layout?.control).toEqual({ type: 'select' });
    expect(argTypes.layout?.options).toEqual(['stacked', 'choice', 'choice-trailing']);
    expect(argTypes.layout?.table?.defaultValue?.summary).toBe('"stacked"');
    expect(argTypes.hideLabel?.table?.defaultValue?.summary).toBe('false');
    expect(args).toEqual({});
    for (const name of ['id', 'title', 'className', 'aria-describedby', 'style']) {
      expect(argTypes[name], name).toBeDefined();
      expect(argTypes[name], name).toEqual(story('Field', false).argTypes[name]);
    }
    for (const name of ['ref', 'asChild', 'size', 'icon']) {
      expect(argTypes[name], name).toBeUndefined();
    }
  });
  beforeAll(() => {
    // Parse only implemented components: pending files fail their own tests, never their siblings.
    docs = parser.parse(
      components
        .map(([name, directory]) =>
          fileURLToPath(
            new URL(
              `../${directory}/${directory === 'organisms/footer' ? 'Footer' : directory === 'organisms/notes-board' ? 'NotesBoard' : directory === 'organisms/blog-grid' ? 'BlogGrid' : directory === 'organisms/live-band' ? 'LiveBand' : directory === 'primitives/grid' ? 'Grid' : name}.tsx`,
              import.meta.url
            )
          )
        )
        .filter((path) => existsSync(path))
    );
  });

  it('LV-05 exposes managed VOD props through the registered Docs and Controls pipeline', () => {
    const metadata = component('LiveBandVod');
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    expect(mapJSDocControls(extract(metadata), metadata).diagnostics).toEqual([]);
    const { argTypes, args } = story('LiveBandVod');
    expect(argTypes.href?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.children?.type?.required).toBe(true);
    expect(argTypes.durationText?.control).toEqual({ type: 'text' });
    expect(argTypes.durationText?.type?.required).not.toBe(true);
    expect(argTypes.thumbnail?.control).toBe(false);
    expect(argTypes.thumbnail?.type?.required).not.toBe(true);
    for (const name of ['thumbnail', 'durationText']) {
      expect(argTypes[name]?.table?.disable).toBeUndefined();
      expect(argTypes[name]?.table?.defaultValue).toBeUndefined();
      expect(args).not.toHaveProperty(name);
    }
  });

  it('demonstrates the native pipeline ignores separate docgen control tags', () => {
    const argTypes = story('Gauge', false).argTypes;
    expect(component('Gauge').__docgenInfo.props.state?.tags).toMatchObject({ control: 'select\nselect' });
    expect(argTypes.state?.control).toEqual({ type: 'radio' });
    expect(argTypes.center?.control).toEqual({ type: 'object' });
    expect(argTypes.size?.control).toEqual({ type: 'object' });
    expect(argTypes.state?.table?.jsDocTags).toBeUndefined();
  });

  it('installs ColorSwatchGroup size and hidden-value controls without setting args', () => {
    const { argTypes, args } = story('ColorSwatchGroup');
    expect(argTypes.size?.control).toEqual({ type: 'select' });
    expect([...(argTypes.size?.options ?? [])].sort()).toEqual(['md', 'sm']);
    expect(argTypes.size?.type?.required).not.toBe(true);
    expect(argTypes.size?.table?.defaultValue?.summary).toBe('"md"');
    expect(argTypes.hideValue?.control).toEqual({ type: 'boolean' });
    expect(argTypes.hideValue?.type?.required).not.toBe(true);
    expect(argTypes.hideValue?.table?.defaultValue?.summary).toBe('false');
    expect(args).not.toHaveProperty('size');
    expect(args).not.toHaveProperty('hideValue');
  });

  it('retains GaugeGroup root metadata and passive native rows', () => {
    const { argTypes, args } = story('GaugeGroup');
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.items?.control).toBe(false);
    expect(argTypes.center?.control).toBe(false);
    expect(argTypes.size?.control).toBe(false);
    expect(argTypes.size?.table?.disable).toBeUndefined();
    expect(argTypes.size?.table?.defaultValue?.summary).toBe('md');
    expect(argTypes.density?.control).toEqual({ type: 'select' });
    expect([...(argTypes.density?.options ?? [])].sort()).toEqual(['compact', 'default']);
    expect(argTypes.density?.type?.required).not.toBe(true);
    // Installed Docs quotes string enum defaults; the docgen @default is bare.
    expect(argTypes.density?.table?.defaultValue?.summary).toBe('"default"');
    expect(args).not.toHaveProperty('density');
    expect(Object.keys(GaugeGroupDefault.args ?? {})).toEqual(['label', 'items']);
    expect(argTypes.color).toBeUndefined();
    expect(SeriesColorOrb.args?.items?.map(({ color }) => color)).toEqual(['#5CC8FF', '#FFB454', '#B8A0FF']);
    expect(argTypes.hideList?.control).toEqual({ type: 'boolean' });
    expect(argTypes.hideList?.type?.required).not.toBe(true);
    expect(argTypes.hideList?.table?.defaultValue?.summary).toBe('false');
    expect(argTypes.decorative?.control).toEqual({ type: 'boolean' });
    expect(argTypes.decorative?.type?.required).not.toBe(true);
    expect(argTypes.decorative?.table?.defaultValue?.summary).toBe('false');
    for (const name of ['id', 'title', 'aria-describedby', 'className']) {
      expect(argTypes[name], name).toBeDefined();
    }
    for (const name of ['style', 'role', 'children', 'onClick', 'ref']) {
      expect(argTypes[name], name).toBeUndefined();
    }
  });

  it('retains ArticleFeature whole-card anchor rows, the href/asChild branches and paint-only parts', () => {
    const { argTypes } = story('ArticleFeature');
    expect(argTypes.title?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.href?.type?.name).toBe('string');
    expect(argTypes.href?.control).toEqual({ type: 'text' });
    expect(argTypes.asChild?.control).toEqual({ type: 'boolean' });
    expect(argTypes.level?.options).toEqual([2, 3, 4, 5, 6]);
    expect(argTypes.children?.control).toBe(false);
    expect(argTypes.children?.table?.disable).toBeUndefined();
    expect(argTypes.actionLabel?.control).toEqual({ type: 'text' });
    expect(argTypes.description?.type?.name).toBe('string');
    expect(argTypes.description?.control).toEqual({ type: 'text' });
    // Cover-only fields never leak into the root Controls; the anchor keeps its native rows.
    expect(argTypes.coverWord).toBeUndefined();
    expect(argTypes.coverMark).toBeUndefined();
    expect(argTypes.badge).toBeUndefined();
    for (const name of [
      'id',
      'dir',
      'lang',
      'target',
      'rel',
      'aria-describedby',
      'aria-label',
      'aria-labelledby',
      'onClick'
    ]) {
      expect(argTypes[name], name).toBeDefined();
    }
    for (const name of ['role', 'tabIndex', 'style', 'ref']) {
      expect(argTypes[name], name).toBeUndefined();
    }
    const cover = story('ArticleFeatureCover');
    expect(cover.argTypes.coverMark).toMatchObject({ control: false });
    expect(cover.argTypes.coverMark?.type?.required).not.toBe(true);
    expect(cover.argTypes.coverMark?.table?.disable).toBeUndefined();
    expect(cover.argTypes.coverMark?.table?.defaultValue).toBeUndefined();
    expect(cover.argTypes.coverWord?.control).toEqual({ type: 'text' });
    expect(cover.argTypes.badge?.control).toEqual({ type: 'text' });
    expect(cover.argTypes.children?.control).toBe(false);
    expect(cover.argTypes.className?.control).toEqual({ type: 'text' });
    expect(cover.argTypes.href).toBeUndefined();
    expect(cover.argTypes.asChild).toBeUndefined();
    for (const composed of [story('ArticleFeature'), cover]) {
      expect(composed.args).toEqual({});
    }
  });

  it('retains TerminalCard required group naming, collection items and decorative row presentation', () => {
    const { argTypes } = story('TerminalCard');
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.label?.control).toEqual({ type: 'text' });
    expect(argTypes.children?.type?.required).toBe(true);
    expect(argTypes.children?.control).toBe(false);
    expect(argTypes.className?.control).toEqual({ type: 'text' });
    expect(argTypes.items).toBeUndefined();
    expect(argTypes.shell).toBeUndefined();
    // The row's caret/tone are nested data fields; they must never be promoted to root Controls.
    for (const name of ['caret', 'tone', 'term', 'value']) {
      expect(argTypes[name], name).toBeUndefined();
    }
    for (const name of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'onClick']) {
      expect(argTypes[name], name).toBeDefined();
    }
    for (const name of ['style', 'role', 'aria-label', 'aria-labelledby', 'ref', 'asChild']) {
      expect(argTypes[name], name).toBeUndefined();
    }
    const bar = story('TerminalCardBar');
    expect(bar.argTypes.shell?.control).toEqual({ type: 'text' });
    expect(bar.argTypes.children?.type?.required).toBe(true);
    expect(bar.argTypes.children?.control).toBe(false);
    expect(bar.argTypes.items).toBeUndefined();
    const list = story('TerminalCardList');
    expect(list.argTypes.items?.type?.required).toBe(true);
    expect(list.argTypes.items?.control).toBe(false);
    expect(list.argTypes.className?.control).toEqual({ type: 'text' });
    for (const composed of [story('TerminalCard'), bar, list]) {
      expect(composed.args).toEqual({});
    }
  });

  it('retains the ShortcutRecorder relationships and documents structured props without widgets', () => {
    const { argTypes, args } = story('ShortcutRecorder');
    const unenhanced = story('ShortcutRecorder', false).argTypes;
    const native = ['id', 'aria-labelledby', 'aria-describedby', 'aria-invalid', 'className'];
    expect(Object.keys(argTypes).sort()).toEqual(
      [...native, 'value', 'defaultValue', 'onValueChange', 'error', 'messages'].sort()
    );
    for (const name of native) {
      expect(unenhanced[name], name).toBeDefined();
      expect(argTypes[name], name).toEqual(unenhanced[name]);
    }
    for (const name of ['value', 'defaultValue', 'onValueChange', 'messages']) {
      expect(argTypes[name]?.control, name).toBe(false);
      expect(argTypes[name]?.table?.disable, name).toBeUndefined();
    }
    expect(component('ShortcutRecorder').__docgenInfo.props.defaultValue?.defaultValue?.value).toBe('null');
    // Storybook suppresses null in the rendered default column; the enhancer does not invent a summary.
    expect(argTypes.defaultValue?.table?.defaultValue).toBeUndefined();
    expect(args).toEqual({});
  });

  it('keeps every controlled and uncontrolled AttachmentField row after real union extraction', () => {
    const metadata = component('AttachmentField');
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    expect(mapJSDocControls(extract(metadata), metadata).diagnostics).toEqual([]);
    const reset = metadata.__docgenInfo.props.resetKey;
    expect(reset?.type.name).toMatch(/string.*number|number.*string/);
    expect(reset?.required).toBe(false);
    expect(reset?.defaultValue).toBeNull();
    const resetTags = reset?.tags as Record<string, string> | undefined;
    expect(resetTags?.control?.split('\n').every((value: string) => value === 'false')).toBe(true);
    expect(resetTags?.controlReason).toMatch(/consumer.*save handler.*Controlled story/);
    const { argTypes, args } = story('AttachmentField');
    for (const name of ['label', 'value', 'onValueChange', 'defaultValue', 'acceptedTypes', 'messages', 'resetKey']) {
      expect(argTypes[name], name).toBeDefined();
    }
    expect(argTypes.label?.type?.required).toBe(true);
    for (const name of ['value', 'defaultValue', 'onValueChange', 'resetKey']) {
      expect(argTypes[name]?.control, name).toBe(false);
    }
    expect(argTypes.resetKey?.type?.required).not.toBe(true);
    expect(argTypes.resetKey?.table?.disable).toBeUndefined();
    expect(argTypes.resetKey?.table?.defaultValue).toBeUndefined();
    expect(argTypes.resetKey?.description).toMatch(/Object\.is/);
    for (const name of ['id', 'title', 'aria-describedby', 'className', 'style']) {
      expect(argTypes[name], name).toBeDefined();
    }
    for (const name of ['onPaste', 'onChange', 'ref', 'asChild', 'role', 'aria-label']) {
      expect(argTypes[name], name).toBeUndefined();
    }
    expect(args).toEqual({});
  });

  it('exposes Panel accentEdge as an optional start-only select without a default', () => {
    const { argTypes, args } = story('Panel');
    expect(argTypes.accentEdge?.control).toEqual({ type: 'select' });
    expect(argTypes.accentEdge?.options).toEqual(['start']);
    expect(argTypes.accentEdge?.type?.required).not.toBe(true);
    expect(argTypes.accentEdge?.table?.defaultValue).toBeUndefined();
    expect(args).not.toHaveProperty('accentEdge');
    for (const name of ['PanelHeader', 'PanelBody', 'PanelFooter']) {
      expect(story(name).argTypes.accentEdge, name).toBeUndefined();
    }
  });

  it('shows only SectionPanel constants and keeps the disabled children row documented (AC-09)', () => {
    const { argTypes } = story('SectionPanel');
    expect(argTypes.level?.options).toEqual([1, 2, 3, 4, 5, 6]);
    expect(argTypes.variant?.options).toEqual(['default', 'banded']);
    expect(argTypes.level?.table?.defaultValue?.summary).toBe('2');
    expect(argTypes.variant?.table?.defaultValue?.summary).toBe('"default"');
    expect(argTypes.children).toMatchObject({ control: false, type: { required: true } });
    expect(argTypes.children?.table?.disable).toBeUndefined();
    expect(Object.keys(Default.args ?? {}).sort()).toEqual(['children', 'title']);
    expect(Object.keys(Banded.args ?? {}).sort()).toEqual(['children', 'title', 'variant']);
    expect(Banded.args?.variant).toBe('banded');
    expect(Object.keys(WithEyebrow.args ?? {}).sort()).toEqual(['children', 'eyebrow', 'title']);
  });

  it('offers SectionShell height as an unset optional dropdown in extractor order (SS2-04)', () => {
    const { argTypes, args } = story('SectionShell');
    expect(argTypes.height?.control).toEqual({ type: 'select' });
    expect(argTypes.height?.options).toEqual(['content', 'viewport']);
    expect(argTypes.height?.type?.required).not.toBe(true);
    expect(args).not.toHaveProperty('height');
  });

  it('exposes Panel fill as an optional boolean control with a false default and only on Panel', () => {
    const { argTypes, args } = story('Panel');
    expect(argTypes.fill?.control).toEqual({ type: 'boolean' });
    expect(argTypes.fill?.type?.required).not.toBe(true);
    expect(argTypes.fill?.table?.defaultValue?.summary).toBe('false');
    expect(args).not.toHaveProperty('fill');
    for (const name of ['PanelHeader', 'PanelBody', 'PanelFooter']) {
      expect(story(name).argTypes.fill, name).toBeUndefined();
    }
  });

  it.each(components)('%s maps every annotated own prop after real extraction and inference', (name) => {
    const composed = story(name);
    expect(Object.keys(expected[name.toLowerCase()] ?? {})).toHaveLength(ownPropCount(name));
    for (const [prop, control] of Object.entries(expected[name.toLowerCase()] ?? {})) {
      expect
        .soft(composed.argTypes[prop]?.control, `${name}.${prop}`)
        .toEqual(control === false ? false : { type: control });
      if (control === 'text') {
        expect(composed.argTypes[prop]?.type?.name, `${name}.${prop} semantic type`).toBe('string');
      }
    }
    if (
      ![
        'Button',
        'VisuallyHidden',
        'Stack',
        'Cluster',
        'Grid',
        'GridItem',
        'Text',
        'Pressable',
        'Surface',
        'Link',
        'IconButton',
        'ListItem',
        'ArticleFeature'
      ].includes(name)
    ) {
      expect(composed.argTypes.asChild, `${name} must not expose asChild`).toBeUndefined();
    }
    expect(composed.args).toEqual({});
    const native = story(name, false).argTypes;
    for (const [prop, control] of Object.entries(expected[name.toLowerCase()] ?? {})) {
      if (control === 'select') {
        expect(composed.argTypes[prop]?.options, `${name}.${prop} full enum order`).toEqual(native[prop]?.options);
      }
    }
    // This is the installed renderer extractor, not inference reconstructed from tags.
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    expect(typeof extract).toBe('function');
    const extracted: StrictArgTypes = extract(component(name));
    expect(mapJSDocControls(extracted, component(name)).diagnostics).toEqual([]);
    for (const [prop, row] of Object.entries(extracted)) {
      const { control: _control, options: _options, ...unchanged } = composed.argTypes[prop] ?? {};
      expect(unchanged).toEqual(row);
    }
  });

  it.each([
    ['Indicator', { variant: '"dot"', tone: '"danger"', size: '"sm"', position: '"top-right"', max: '99' }],
    ['Panel', { variant: '"default"', tone: '"surface-1"', fill: 'false' }],
    ['ProjectCard', { level: '3', variant: '"default"', size: '"md"' }],
    ['CommunityCard', { level: '3' }],
    ['FooterNavigation', { level: '2' }],
    ['NotesBoard', { sticky: 'false' }],
    ['Pixel', { state: '"idle"' }],
    ['StepMeter', { steps: '4' }],
    ['Embed', { ratio: '16 / 9', loading: '"lazy"' }],
    ['SectionShell', { height: '"viewport"', register: '"pro"', wrap: 'true' }],
    ['TipCard', { level: '3', focalPoint: '"center"' }],
    ['SectionShell', { register: '"pro"', wrap: 'true' }],
    ['TipCard', { level: '3', focalPoint: '"center"', variant: '"default"' }],
    ['Collapsible', { defaultOpen: 'false', disabled: 'false' }],
    ['Gauge', { state: '"normal"', size: 'md', unavailableText: '"Data unavailable"' }],
    ['NowCard', { level: '3', size: '"md"', statusPresentation: '"badge"' }],
    ['NowCardBody', {}],
    ['NowCardFooter', {}],
    ['NowCardDetail', {}],
    ['Checkbox', { defaultChecked: 'false', disabled: 'false', required: 'false', value: '"on"' }],
    ['Menu', { side: '"bottom"', align: '"start"', defaultOpen: 'false' }],
    ['Chip', { mode: '"toggle"', defaultPressed: 'false', disabled: 'false', external: 'false' }],
    ['AspectRatio', { ratio: '1' }],
    ['AttachmentField', { disabled: 'false' }],
    ['Stack', { gap: '4', alignItems: '"stretch"', justifyContent: '"start"', asChild: 'false' }],
    ['Cluster', { gap: '4', alignItems: '"center"', justifyContent: '"start"', asChild: 'false' }],
    ['Grid', { columnCount: '1', gap: '4', alignItems: '"stretch"', asChild: 'false' }],
    ['GridItem', { asChild: 'false' }],
    [
      'Text',
      {
        variant: '"eyebrow"',
        foreground: '"inherit"',
        accentBreak: 'true',
        asChild: 'false',
        truncate: 'false'
      }
    ],
    ['Heading', { variant: '"section"', foreground: '"inherit"', tone: '"canvas"', accentBreak: 'true', level: '2' }],
    ['Pressable', { radius: '"md"', asChild: 'false' }],
    ['Prose', { size: '"md"', tone: '"canvas"' }],
    ['EmptyState', { level: '3' }],
    ['Surface', { tone: '"surface-1"', elevation: '1', padding: '"md"', radius: '"xl"', asChild: 'false' }],
    ['VisuallyHidden', { asChild: 'false' }],
    ['Skeleton', { variant: '"line"', size: '"md"', pulse: 'true' }],
    ['Slider', { min: '0', max: '100', step: '1', disabled: 'false' }],
    ['RadioGroup', { orientation: '"vertical"', disabled: 'false', required: 'false' }],
    ['Switch', { defaultChecked: 'false', disabled: 'false', required: 'false', value: '"on"', size: '"md"' }],
    ['Tooltip', { side: '"top"' }],
    [
      'Dropzone',
      { label: '"Drag, paste or upload"', dropLabel: '"Drop here"', multiple: 'false', variant: '"default"' }
    ],
    ['ProgressBar', { size: '"sm"', variant: '"default"', edge: 'false' }],
    ['PullQuote', { variant: '"pull"', tone: '"canvas"' }],
    ['SearchTrigger', { label: '"Search…"', compact: 'false' }],
    [
      'SocialLinks',
      {
        label: '"Social profiles"',
        caption: 'Follow me',
        inline: 'false',
        variant: '"outline"',
        size: '"lg"',
        gap: '2',
        newTabText: '"(opens in a new tab)"'
      }
    ],
    ['SectionHeader', { variant: '"stack"', tone: '"canvas"', level: '2', accentBreak: 'false' }],
    ['DetailHeader', { level: '1', newTabText: '"(opens in a new tab)"' }],
    ['Notice', { tone: '"neutral"', size: '"md"' }],
    ['ButtonGroup', { variant: '"spaced"' }],
    ['Textarea', { variant: '"default"' }],
    [
      'Countdown',
      {
        label: '"Next event in"',
        size: '"md"',
        tone: '"inherit"',
        initializingText: '"Calculating time remaining"',
        expiredText: '"Time reached"',
        unavailableText: '"Time unavailable"'
      }
    ],
    ['Icon', { size: '"md"', filled: 'false' }],
    ['IconButton', { variant: '"ghost"', size: '"md"', asChild: 'false' }],
    ['Input', { size: '"md"', variant: '"default"', type: '"text"' }],
    ['Spinner', { size: '"md"' }],
    ['Stat', { highlighted: 'false', size: '"md"', unavailableText: '"No data"' }],
    ['Select', { size: '"md"', required: 'false', disabled: 'false' }],
    ['Avatar', { size: '"md"', paused: 'false' }],
    ['AppIcon', { size: '"md"' }],
    [
      'Link',
      { asChild: 'false', external: 'false', arrow: 'true', newTabText: '"(opens in a new tab)"', variant: '"plain"' }
    ],
    ['Logo', { variant: '"wordmark"', size: '"md"', label: '"egdev"' }],
    ['StatusDot', { state: '"stopped"', pulse: 'true' }]
  ] as const)('%s presents actual constant defaults without extra quote characters', (name, defaults) => {
    const { argTypes, args } = story(name);
    for (const [prop, summary] of Object.entries(defaults)) {
      expect.soft(argTypes[prop]?.table?.defaultValue?.summary, `${name}.${prop}`).toBe(summary);
    }
    // Documentation must not initialize optional Controls args just to fill the UI.
    expect(args).toEqual({});
  });

  it('keeps computed fallbacks and optional absence in descriptions, not fixed default metadata', () => {
    for (const [name, prop, rules] of [
      ['Gauge', 'valueText', [/When omitted/, /normalized decimal "X \/ 100"/, /Non-finite values.*no aria-valuetext/]],
      ['Gauge', 'stateText', [/Omitted when not supplied/]],
      ['Gauge', 'center', [/No center content when omitted/]]
    ] as const) {
      const row = story(name).argTypes[prop];
      expect.soft(row, `${name}.${prop} row`).toBeDefined();
      expect.soft(row?.table?.defaultValue, `${name}.${prop} must not invent a fixed default`).toBeUndefined();
      for (const rule of rules) {
        expect.soft(row?.description, `${name}.${prop} fallback rule`).toMatch(rule);
      }
    }
    expect(story('Gauge').argTypes.unavailableText?.table?.defaultValue?.summary).toBe('"Data unavailable"');
  });

  it('preserves explicit controls in real story composition without hiding rows', () => {
    const definition = {
      argTypes: { state: { control: { type: 'radio' as const } }, center: { control: false as const } }
    };
    const meta = { title: 'Metadata/Overrides', component: component('Gauge') };
    const composed = composeStory(definition, meta, preview, 'Default');
    const native = composeStory(definition, meta, {}, 'Default');
    // Storybook normalizes story-level controls before enhancers; preserve that representation too.
    expect(composed.argTypes.state?.control).toMatchObject({ type: 'radio' });
    expect(composed.argTypes.state?.control).toEqual(native.argTypes.state?.control);
    expect(composed.argTypes.center?.control).toEqual(native.argTypes.center?.control);
    expect(composed.argTypes.center?.table?.disable).toBeUndefined();
    expect(composed.args).toEqual({});
  });

  it('registers the first-pass enhancer without changing preview parameters', () => {
    expect(preview.argTypesEnhancers).toEqual([jsdocControlsEnhancer]);
    expect(jsdocControlsEnhancer.secondPass).toBeUndefined();
    expect(preview.parameters?.backgrounds).toEqual({ disable: true });
    expect(preview.parameters?.layout).toBe('padded');
  });

  it('maps Text truncation to an optional boolean without injecting an argument or widening Heading', () => {
    const metadata = component('Text');
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    expect(mapJSDocControls(extract(metadata), metadata).diagnostics).toEqual([]);
    const { argTypes, args } = story('Text');
    expect(argTypes.truncate?.control).toEqual({ type: 'boolean' });
    expect(argTypes.truncate?.type?.required).not.toBe(true);
    expect(argTypes.truncate?.table?.defaultValue?.summary).toBe('false');
    expect(args).not.toHaveProperty('truncate');
    expect(story('Heading').argTypes.truncate).toBeUndefined();
  });

  it('maps Text flood and title accent tones without a global default or a new Heading choice', () => {
    const { argTypes, args } = story('Text');
    expect(argTypes.tone?.control).toEqual({ type: 'select' });
    expect([...(argTypes.tone?.options ?? [])].sort()).toEqual(['canvas', 'flood', 'raised']);
    expect(argTypes.tone?.table?.defaultValue).toBeUndefined();
    expect(args).not.toHaveProperty('tone');
    expect([...(story('Heading').argTypes.tone?.options ?? [])].sort()).toEqual(['canvas', 'raised']);
  });

  it('maps Text and compact Heading foreground to seven choices without injecting arguments', () => {
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    for (const name of ['Text', 'Heading']) {
      const metadata = component(name);
      expect(mapJSDocControls(extract(metadata), metadata).diagnostics).toEqual([]);
      const { argTypes, args } = story(name);
      expect(argTypes.foreground?.control).toEqual({ type: 'select' });
      expect([...(argTypes.foreground?.options ?? [])].sort()).toEqual([
        'danger',
        'default',
        'inherit',
        'muted',
        'on-flood',
        'secondary',
        'warning'
      ]);
      expect(argTypes.foreground?.table?.defaultValue?.summary).toBe('"inherit"');
      expect(args).toEqual({});
    }
    expect(story('Heading').argTypes.variant?.options).toContain('compact');
    expect(story('Text').argTypes.variant?.options).not.toContain('compact');
  });

  it('exposes all Button size choices with md as the default', () => {
    const { argTypes } = story('Button');
    expect([...(argTypes.size?.options ?? [])].sort()).toEqual(['lg', 'md', 'sm']);
    expect(argTypes.size?.table?.defaultValue?.summary).toBe('"md"');
  });

  it('exposes the complete glyph selects for Icon, FieldMessage and EmptyState without changing defaults or arguments', () => {
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    for (const [name, prop, required] of [
      ['Icon', 'name', true],
      ['FieldMessage', 'icon', false],
      ['EmptyState', 'icon', false]
    ] as const) {
      const metadata = component(name);
      expect(mapJSDocControls(extract(metadata), metadata).diagnostics).toEqual([]);
      const { argTypes, args } = story(name);
      const glyph = argTypes[prop];
      expect(glyph?.type?.required === true).toBe(required);
      expect(glyph?.control).toEqual({ type: 'select' });
      expect(glyph?.options, `${name}.${prop}`).toHaveLength(56);
      expect(new Set(glyph?.options).size).toBe(56);
      expect([...(glyph?.options ?? [])].sort()).toEqual([...expectedIconNames].sort());
      expect(glyph?.options).not.toContain('external');
      expect(glyph?.options).toEqual(story(name, false).argTypes[prop]?.options);
      expect(glyph?.table?.defaultValue).toBeUndefined();
      expect(args).not.toHaveProperty(prop);
    }
    expect(story('Icon').argTypes.size?.table?.defaultValue?.summary).toBe('"md"');
    expect(story('Icon').argTypes.filled?.table?.defaultValue?.summary).toBe('false');
    const message = story('FieldMessage').argTypes;
    expect(message.tone?.table?.defaultValue?.summary).toBe('"description"');
    expect(message.tone?.control).toEqual({ type: 'select' });
    expect(message.children?.control).toBe(false);
    expect(message.children?.type?.required).toBe(true);
    expect(message.children?.table?.disable).toBeUndefined();
    expect(message.children?.table?.defaultValue).toBeUndefined();
  });

  it('retains IconButton required hidden naming, full choices and native button rows', () => {
    const { argTypes } = story('IconButton');
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.icon?.type?.required).toBe(true);
    for (const prop of ['label', 'icon', 'children']) {
      expect(argTypes[prop]?.table?.defaultValue, prop).toBeUndefined();
    }
    expect([...(argTypes.variant?.options ?? [])].sort()).toEqual(['ghost', 'outline', 'primary', 'secondary']);
    expect([...(argTypes.size?.options ?? [])].sort()).toEqual(['lg', 'md', 'sm']);
    for (const prop of ['icon', 'children']) {
      expect(argTypes[prop]?.control).toBe(false);
      expect(argTypes[prop]?.table?.disable).toBeUndefined();
    }
    for (const prop of [
      'id',
      'title',
      'className',
      'disabled',
      'type',
      'onClick',
      'name',
      'value',
      'tabIndex',
      'aria-describedby'
    ]) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('IconButton', false).argTypes[prop]);
    }
    expect(argTypes['aria-label']).toBeUndefined();
  });

  it('retains Checkbox mixed state types, disabled boolean and native naming without public parts', () => {
    const { argTypes } = story('Checkbox');
    for (const prop of ['checked', 'defaultChecked', 'onCheckedChange']) {
      expect(argTypes[prop]?.control).toBe(false);
      expect(argTypes[prop]?.table?.disable).toBeUndefined();
      expect(argTypes[prop]?.description).toBeTruthy();
    }
    expect(argTypes.checked?.type?.name).not.toBe('boolean');
    expect(argTypes.disabled?.control).toEqual({ type: 'boolean' });
    expect(argTypes.checked?.table?.defaultValue).toBeUndefined();
    expect(argTypes.name?.table?.defaultValue).toBeUndefined();
    for (const prop of [
      'id',
      'aria-label',
      'aria-labelledby',
      'aria-describedby',
      'aria-invalid',
      'className',
      'form'
    ]) {
      expect(argTypes[prop], prop).toEqual(story('Checkbox', false).argTypes[prop]);
      expect(argTypes[prop], prop).toBeDefined();
    }
    for (const prop of ['asChild', 'children', 'size', 'label', 'type', 'onChange', 'indicatorClassName']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains Gauge rows, full public types, requiredness, defaults and ordered state choices', () => {
    const { argTypes } = story('Gauge');
    expect(argTypes.state?.options).toEqual(['normal', 'warning', 'critical', 'muted']);
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.value?.type).toMatchObject({ name: 'number', required: true });
    expect(argTypes.label?.table?.defaultValue).toBeUndefined();
    expect(argTypes.value?.table?.defaultValue).toBeUndefined();
    expect(argTypes.valueText?.table?.defaultValue).toBeUndefined();
    expect(argTypes.center?.table?.defaultValue).toBeUndefined();
    expect(argTypes.size?.table?.defaultValue?.summary).toBe('md');
    expect(argTypes.stateText?.description).toMatch(/Required non-empty/);
    for (const prop of ['center', 'size']) {
      expect(argTypes[prop]?.control).toBe(false);
      expect(argTypes[prop]?.table?.disable).not.toBe(true);
      expect(argTypes[prop]?.name).toBe(prop);
      expect(argTypes[prop]?.description).toBeTruthy();
    }
    expect(component('Gauge').__docgenInfo.props.size?.type.name).toBe('number | GaugeSize');
    expect(argTypes.center?.type?.name).not.toBe('boolean');
    for (const prop of ['id', 'title', 'aria-describedby', 'className', 'style']) {
      expect(argTypes[prop]).toEqual(story('Gauge', false).argTypes[prop]);
    }
    for (const prop of ['role', 'onClick', 'asChild', 'tabIndex']) {
      expect(argTypes[prop]).toBeUndefined();
    }
  });

  it('retains Skeleton silhouette rows, full choice order and decorative native rows', () => {
    const { argTypes } = story('Skeleton');
    // The installed extractor reorders resolved union members; only the choice set is contractual.
    expect([...(argTypes.variant?.options ?? [])].sort()).toEqual(['block', 'circle', 'line']);
    expect([...(argTypes.size?.options ?? [])].sort()).toEqual(['lg', 'md', 'sm']);
    expect(argTypes.pulse?.type, 'pulse').toMatchObject({ name: 'boolean', required: false });
    expect(argTypes.pulse?.control, 'pulse').toEqual({ type: 'boolean' });
    expect(argTypes.pulse?.table?.defaultValue?.summary, 'pulse must document its on default').toBe('true');
    for (const prop of ['variant', 'size']) {
      expect(argTypes[prop]?.type, prop).toMatchObject({ name: 'enum', required: false });
      expect(argTypes[prop]?.control, prop).toEqual({ type: 'select' });
      expect(argTypes[prop]?.table?.defaultValue, `${prop} must document its preset`).toBeDefined();
    }
    for (const prop of ['id', 'title', 'className', 'style']) {
      expect(argTypes[prop], prop).toEqual(story('Skeleton', false).argTypes[prop]);
    }
    for (const prop of [
      'children',
      'dangerouslySetInnerHTML',
      'ref',
      'asChild',
      'role',
      'aria-label',
      'aria-hidden',
      'aria-live',
      'aria-busy',
      'tabIndex',
      'contentEditable'
    ]) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains SelectTile cardinality, ratio presets and A1 whole-type disabled controls', () => {
    const { argTypes } = story('SelectTile');
    expect(argTypes.type?.control).toEqual({ type: 'select' });
    expect(new Set(argTypes.type?.options)).toEqual(new Set(['single', 'multiple']));
    expect(argTypes.variant?.control).toEqual({ type: 'select' });
    expect(new Set(argTypes.variant?.options)).toEqual(new Set(['default', 'text-only']));
    expect(argTypes.variant?.table?.defaultValue?.summary).toBe('"default"');
    expect(argTypes.ratio?.control).toEqual({ type: 'select' });
    expect(new Set(argTypes.ratio?.options)).toEqual(
      new Set(['landscape', 'portrait', 'story', 'square', 'wide', 'banner'])
    );
    for (const prop of ['value', 'defaultValue']) {
      expect(argTypes[prop]?.control).toBe(false);
      expect(argTypes[prop]?.table?.disable).toBeUndefined();
      expect(argTypes[prop]?.table?.defaultValue?.summary).toBeUndefined();
    }
    for (const prop of ['type', 'label', 'options']) {
      expect(argTypes[prop]?.type?.required).toBe(true);
    }
    expect(argTypes.ratio?.table?.defaultValue?.summary).toBe('"landscape"');
    expect(argTypes.dir?.table?.defaultValue?.summary).toBe('"ltr"');
  });

  it('retains Stat required label/value rows, the figure union reason and passive native rows', () => {
    const { argTypes, args } = story('Stat');
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.label?.control).toEqual({ type: 'text' });
    expect(argTypes.value?.type).toMatchObject({ required: true });
    expect(argTypes.value?.control).toBe(false);
    expect(argTypes.value?.table?.disable).toBeUndefined();
    expect(argTypes.value?.table?.defaultValue).toBeUndefined();
    expect(argTypes.delta?.table?.defaultValue).toBeUndefined();
    expect([...(argTypes.size?.options ?? [])].sort()).toEqual(['md', 'sm']);
    expect(args).toEqual({});
    for (const prop of ['id', 'title', 'aria-describedby', 'className', 'style']) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('Stat', false).argTypes[prop]);
    }
    for (const prop of ['children', 'role', 'ref', 'asChild', 'aria-live', 'aria-labelledby']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains Spinner label/size rows without a fixed label default or semantic native rows', () => {
    const { argTypes } = story('Spinner');
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: false });
    expect(argTypes.label?.control).toEqual({ type: 'text' });
    expect(argTypes.label?.table?.defaultValue).toBeUndefined();
    expect([...(argTypes.size?.options ?? [])].sort()).toEqual(['lg', 'md', 'sm']);
    expect(argTypes.size?.type).toMatchObject({ name: 'enum', required: false });
    expect(argTypes.size?.control).toEqual({ type: 'select' });
    for (const prop of ['id', 'title', 'className', 'style']) {
      expect(argTypes[prop], prop).toEqual(story('Spinner', false).argTypes[prop]);
    }
    for (const prop of ['children', 'ref', 'asChild', 'role', 'aria-hidden', 'aria-live']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains Link union controls, required content, conditional href and native navigation rows', () => {
    const { argTypes, args } = story('Link');
    expect(argTypes.children?.type).toMatchObject({ required: true });
    expect(argTypes.children?.control).toBe(false);
    expect(argTypes.children?.table?.defaultValue).toBeUndefined();
    expect(argTypes.href?.type).toMatchObject({ name: 'string', required: false });
    expect(argTypes.href?.table?.defaultValue).toBeUndefined();
    for (const prop of ['asChild', 'external', 'arrow']) {
      expect(argTypes[prop]?.control, prop).toEqual({ type: 'boolean' });
    }
    expect(argTypes.variant?.control).toEqual({ type: 'select' });
    expect(argTypes.variant?.options).toEqual(['plain', 'underlined', 'quiet']);
    for (const prop of ['id', 'title', 'target', 'rel', 'onClick', 'aria-describedby', 'className', 'style']) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('Link', false).argTypes[prop]);
    }
    expect(args).toEqual({});
  });

  it('retains Badge choices, required content and optional icon without fabricated args or defaults', () => {
    const { argTypes, args } = story('Badge');
    // TypeScript can intern shared literals in earlier components; preserve extracted order, not an invented sort.
    expect([...(argTypes.tone?.options ?? [])].sort()).toEqual([
      'brand',
      'danger',
      'info',
      'neutral',
      'success',
      'warning'
    ]);
    const toneMetadata = component('Badge').__docgenInfo.props.tone;
    expect(argTypes.tone?.options).toEqual(
      toneMetadata?.type.value.map((item: { value: string }) => JSON.parse(item.value))
    );
    expect(argTypes.variant?.options).toEqual(['soft', 'solid']);
    expect(argTypes.tone?.table?.defaultValue?.summary).toBe('"neutral"');
    expect(argTypes.variant?.table?.defaultValue?.summary).toBe('"soft"');
    expect(argTypes.children?.type?.required).toBe(true);
    for (const prop of ['children', 'icon']) {
      expect(argTypes[prop]?.control).toBe(false);
      expect(argTypes[prop]?.table?.disable).toBeUndefined();
      expect(argTypes[prop]?.table?.defaultValue).toBeUndefined();
    }
    expect(args).toEqual({});
    for (const prop of ['id', 'title', 'aria-describedby', 'className']) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('Badge', false).argTypes[prop]);
    }
    expect(argTypes.ref).toBeUndefined();
    expect(argTypes.asChild).toBeUndefined();
  });

  it('retains Logo variant/size/label/href rows, the image/link native rows and no naming overrides', () => {
    const { argTypes } = story('Logo');
    for (const prop of ['variant', 'size']) {
      expect(argTypes[prop]?.type, prop).toMatchObject({ name: 'enum', required: false });
      expect(argTypes[prop]?.control, prop).toEqual({ type: 'select' });
    }
    expect([...(argTypes.variant?.options ?? [])].sort()).toEqual(['mark', 'wordmark']);
    expect([...(argTypes.size?.options ?? [])].sort()).toEqual(['lg', 'md', 'sm']);
    for (const prop of ['label', 'href']) {
      expect(argTypes[prop]?.type, prop).toMatchObject({ name: 'string', required: false });
      expect(argTypes[prop]?.control, prop).toEqual({ type: 'text' });
    }
    // An absent href is a derived image mode, not a fixed default value.
    expect(argTypes.href?.table?.defaultValue).toBeUndefined();
    for (const prop of ['id', 'title', 'className', 'style', 'target', 'rel']) {
      expect(argTypes[prop], prop).toEqual(story('Logo', false).argTypes[prop]);
    }
    for (const prop of ['children', 'ref', 'asChild', 'role', 'aria-label', 'aria-labelledby', 'aria-hidden']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains StatusDot state/pulse rows, the seven state choices and decorative native rows', () => {
    const { argTypes } = story('StatusDot');
    expect([...(argTypes.state?.options ?? [])].sort()).toEqual([
      'error',
      'idle',
      'live',
      'running',
      'standby',
      'stopped',
      'warning'
    ]);
    expect(argTypes.state?.type).toMatchObject({ name: 'enum', required: false });
    expect(argTypes.state?.control).toEqual({ type: 'select' });
    expect(argTypes.pulse?.type).toMatchObject({ name: 'boolean', required: false });
    expect(argTypes.pulse?.control).toEqual({ type: 'boolean' });
    for (const prop of ['id', 'title', 'className', 'style']) {
      expect(argTypes[prop], prop).toEqual(story('StatusDot', false).argTypes[prop]);
    }
    for (const prop of ['children', 'ref', 'asChild', 'role', 'aria-hidden', 'aria-label', 'aria-labelledby']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains StepMeter required label/value rows, the steps constant and passive native rows', () => {
    const { argTypes, args } = story('StepMeter');
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.label?.control).toEqual({ type: 'text' });
    expect(argTypes.label?.table?.defaultValue).toBeUndefined();
    expect(argTypes.value?.type).toMatchObject({ name: 'number', required: true });
    expect(argTypes.value?.control).toEqual({ type: 'number' });
    expect(argTypes.value?.table?.defaultValue).toBeUndefined();
    expect(argTypes.steps?.type).toMatchObject({ name: 'number', required: false });
    expect(argTypes.steps?.control).toEqual({ type: 'number' });
    expect(argTypes.steps?.table?.defaultValue?.summary).toBe('4');
    // Documentation must not initialize the optional steps control just to fill the UI.
    expect(args).toEqual({});
    for (const prop of ['id', 'dir', 'lang', 'aria-describedby', 'className', 'style']) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('StepMeter', false).argTypes[prop]);
    }
    for (const prop of [
      'children',
      'role',
      'aria-label',
      'aria-labelledby',
      'aria-hidden',
      'aria-live',
      'aria-valuemin',
      'aria-valuemax',
      'aria-valuenow',
      'aria-valuetext',
      'title',
      'tabIndex',
      'contentEditable',
      'onClick',
      'ref',
      'asChild'
    ]) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains Embed required label text, the ratio and source rows, the loading select and two ReactNode rows without defaults they do not own', () => {
    const { argTypes, args } = story('Embed');
    const tags = (name: string) =>
      component('Embed').__docgenInfo.props[name]?.tags as Record<string, string> | undefined;
    const reasons = (name: string) => new Set((tags(name)?.controlReason ?? '').split('\n').map((line) => line.trim()));
    expect([...reasons('fallback')]).toEqual([
      expect.stringMatching(/ReactNode content is not serializable; see Fallback/)
    ]);
    expect([...reasons('children')]).toEqual([
      expect.stringMatching(/ReactNode content is not serializable; see ScriptEmbed/)
    ]);
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.label?.control).toEqual({ type: 'text' });
    expect(argTypes.label?.table?.defaultValue).toBeUndefined();
    expect(argTypes.ratio?.type).toMatchObject({ name: 'number', required: false });
    expect(argTypes.ratio?.control).toEqual({ type: 'number' });
    expect(argTypes.ratio?.table?.defaultValue?.summary).toBe('16 / 9');
    expect(argTypes.src?.type).toMatchObject({ name: 'string', required: false });
    expect(argTypes.src?.control).toEqual({ type: 'text' });
    expect(argTypes.src?.table?.defaultValue).toBeUndefined();
    // The select keeps the extracted values and their extracted order: the order is read, never chosen.
    expect(argTypes.loading?.control).toEqual({ type: 'select' });
    expect(argTypes.loading?.type).toMatchObject({ name: 'enum', required: false });
    expect(argTypes.loading?.options).toEqual(['eager', 'lazy']);
    expect(argTypes.loading?.options).toEqual(story('Embed', false).argTypes.loading?.options);
    expect(argTypes.loading?.table?.defaultValue?.summary).toBe('"lazy"');
    // The two ReactNode rows stay documented with no widget and no hidden table row.
    for (const name of ['children', 'fallback']) {
      expect(argTypes[name]?.control, name).toBe(false);
      expect(argTypes[name]?.table?.disable, name).toBeUndefined();
      expect(argTypes[name]?.table?.defaultValue, name).toBeUndefined();
    }
    expect(argTypes.fallback?.type).toMatchObject({ required: false });
    // Documentation must not initialize any control just to fill the UI.
    expect(args).toEqual({});
    for (const prop of [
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
    ]) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('Embed', false).argTypes[prop]);
    }
    for (const prop of [
      'title',
      'role',
      'aria-label',
      'aria-labelledby',
      'aria-hidden',
      'aria-busy',
      'tabIndex',
      'style',
      'onClick',
      'onKeyDown',
      'onError',
      'srcDoc',
      'ref',
      'asChild',
      'variant',
      'size',
      'tone'
    ]) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains Breadcrumb required label text, the items and onNavigate rows without widgets or defaults', () => {
    const { argTypes, args } = story('Breadcrumb');
    const tags = (name: string) =>
      component('Breadcrumb').__docgenInfo.props[name]?.tags as Record<string, string> | undefined;
    expect(tags('items')?.controlReason).toMatch(/Structured entry data is not a scalar control; see Default/);
    expect(tags('onNavigate')?.controlReason).toMatch(/Callback functions are not serializable; see ClientRouting/);
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.label?.control).toEqual({ type: 'text' });
    expect(argTypes.label?.table?.defaultValue).toBeUndefined();
    // The two rows stay documented with no widget: structured data and a callback cannot be edited as a value.
    expect(argTypes.items?.type).toMatchObject({ required: true });
    expect(argTypes.items?.control).toBe(false);
    expect(argTypes.items?.table?.disable).toBeUndefined();
    expect(argTypes.items?.table?.defaultValue).toBeUndefined();
    expect(argTypes.onNavigate?.type).toMatchObject({ required: false });
    expect(argTypes.onNavigate?.control).toBe(false);
    expect(argTypes.onNavigate?.table?.disable).toBeUndefined();
    expect(argTypes.onNavigate?.table?.defaultValue).toBeUndefined();
    // Documentation must not initialize any control just to fill the UI.
    expect(args).toEqual({});
    for (const prop of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'style']) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('Breadcrumb', false).argTypes[prop]);
    }
    for (const prop of [
      'children',
      'role',
      'aria-label',
      'aria-labelledby',
      'dangerouslySetInnerHTML',
      'ref',
      'asChild',
      'variant',
      'size',
      'tone'
    ]) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains Pagination required label text, the numeric page rows and three function-like rows without widgets or defaults', () => {
    const { argTypes, args } = story('Pagination');
    const tags = (name: string) =>
      component('Pagination').__docgenInfo.props[name]?.tags as Record<string, string> | undefined;
    expect(tags('getHref')?.controlReason).toMatch(/A function is not serializable; see Default and ClientRouting/);
    expect(tags('onNavigate')?.controlReason).toMatch(/Callback functions are not serializable; see ClientRouting/);
    expect(tags('messages')?.controlReason).toMatch(/The dictionary includes a formatter function; see Localized/);
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.label?.control).toEqual({ type: 'text' });
    // The two numeric rows are number widgets and required: the route owns them, so no default is invented.
    for (const name of ['value', 'pageCount']) {
      expect(argTypes[name]?.type, name).toMatchObject({ name: 'number', required: true });
      expect(argTypes[name]?.control, name).toEqual({ type: 'number' });
    }
    // The three function-like rows stay documented with no widget: a function cannot be edited as a value.
    expect(argTypes.getHref?.type).toMatchObject({ required: true });
    for (const name of ['getHref', 'onNavigate', 'messages']) {
      expect(argTypes[name]?.control, name).toBe(false);
      expect(argTypes[name]?.table?.disable, name).toBeUndefined();
    }
    expect(argTypes.onNavigate?.type).toMatchObject({ required: false });
    expect(argTypes.messages?.type).toMatchObject({ required: false });
    // No @default exists, so the Default column stays empty everywhere.
    for (const name of ['label', 'value', 'pageCount', 'getHref', 'onNavigate', 'messages']) {
      expect(argTypes[name]?.table?.defaultValue, name).toBeUndefined();
    }
    // Documentation must not initialize any control just to fill the UI.
    expect(args).toEqual({});
    for (const prop of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className', 'onClick']) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('Pagination', false).argTypes[prop]);
    }
    for (const prop of [
      'children',
      'role',
      'aria-label',
      'aria-labelledby',
      'dangerouslySetInnerHTML',
      'style',
      'ref',
      'asChild',
      'variant',
      'size',
      'tone',
      'defaultValue',
      'onValueChange'
    ]) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('keeps the narrowed Chip aria-current declaration out of the rows without a diagnostic or an injected argument', () => {
    const metadata = component('Chip');
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    // The merged union row starts at React's AriaAttributes, so the Storybook propFilter drops it before Controls:
    // there is no row to map, no widget to offer and no diagnostic for the pure helper to raise.
    expect(metadata.__docgenInfo.props['aria-current']).toBeUndefined();
    expect(mapJSDocControls(extract(metadata), metadata).diagnostics).toEqual([]);
    const { argTypes, args } = story('Chip');
    expect(argTypes['aria-current']).toBeUndefined();
    expect(args).toEqual({});
    // The ten annotated own rows keep their widgets: the narrowing changes none of them.
    expect(argTypes.href?.control).toEqual({ type: 'text' });
    expect(argTypes.mode?.control).toEqual({ type: 'select' });
  });

  it('retains Prose children without a widget, size and tone selects with constant defaults and passive native rows', () => {
    const { argTypes, args } = story('Prose');
    const tags = component('Prose').__docgenInfo.props.children?.tags as Record<string, string> | undefined;
    expect(tags?.controlReason).toMatch(/ReactNode.*Default and Elements/);
    expect(argTypes.children?.type).toMatchObject({ required: true });
    expect(argTypes.children?.control).toBe(false);
    expect(argTypes.children?.table?.disable).toBeUndefined();
    expect(argTypes.children?.table?.defaultValue).toBeUndefined();
    expect(argTypes.size?.type).toMatchObject({ name: 'enum', required: false });
    expect(argTypes.size?.control).toEqual({ type: 'select' });
    expect(argTypes.size?.options).toEqual(story('Prose', false).argTypes.size?.options);
    expect([...(argTypes.size?.options ?? [])].sort()).toEqual(['md', 'sm']);
    expect(argTypes.size?.table?.defaultValue?.summary).toBe('"md"');
    expect(argTypes.tone?.type).toMatchObject({ name: 'enum', required: false });
    expect(argTypes.tone?.control).toEqual({ type: 'select' });
    expect(argTypes.tone?.options).toEqual(story('Prose', false).argTypes.tone?.options);
    expect([...(argTypes.tone?.options ?? [])].sort()).toEqual(['canvas', 'raised']);
    expect(argTypes.tone?.table?.defaultValue?.summary).toBe('"canvas"');
    // Documentation must not initialize the optional size and tone controls just to fill the UI.
    expect(args).toEqual({});
    for (const prop of ['id', 'title', 'lang', 'dir', 'aria-describedby', 'className', 'style']) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('Prose', false).argTypes[prop]);
    }
    for (const prop of [
      'role',
      'aria-label',
      'aria-labelledby',
      'dangerouslySetInnerHTML',
      'onClick',
      'ref',
      'asChild'
    ]) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains EmptyState required title text, the level select with its constant default and the actions reason', () => {
    const { argTypes, args } = story('EmptyState');
    const tags = component('EmptyState').__docgenInfo.props.actions?.tags as Record<string, string> | undefined;
    expect(tags?.controlReason).toMatch(/ReactElement\/boolean union.*Default, WithLinkAction and AsLinkButton/);
    expect(argTypes.title?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.title?.control).toEqual({ type: 'text' });
    expect(argTypes.title?.table?.defaultValue).toBeUndefined();
    expect(argTypes.level?.type).toMatchObject({ name: 'enum', required: false });
    expect(argTypes.level?.control).toEqual({ type: 'select' });
    expect(argTypes.level?.options).toEqual([2, 3, 4, 5, 6]);
    expect(argTypes.level?.options).toEqual(story('EmptyState', false).argTypes.level?.options);
    expect(argTypes.level?.table?.defaultValue?.summary).toBe('3');
    expect(argTypes.description?.type).toMatchObject({ name: 'string', required: false });
    expect(argTypes.description?.control).toEqual({ type: 'text' });
    expect(argTypes.description?.table?.defaultValue).toBeUndefined();
    // The actions row stays documented but has no widget: a ReactElement/boolean union cannot be edited as a value.
    expect(argTypes.actions?.control).toBe(false);
    expect(argTypes.actions?.table?.disable).toBeUndefined();
    expect(argTypes.actions?.table?.defaultValue).toBeUndefined();
    // Documentation must not initialize the optional controls just to fill the UI.
    expect(args).toEqual({});
    for (const prop of ['id', 'dir', 'lang', 'aria-describedby', 'className', 'style', 'onClick']) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('EmptyState', false).argTypes[prop]);
    }
    for (const prop of [
      'children',
      'role',
      'aria-live',
      'aria-atomic',
      'aria-relevant',
      'aria-label',
      'aria-labelledby',
      'tabIndex',
      'contentEditable',
      'dangerouslySetInnerHTML',
      'ref',
      'asChild'
    ]) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains Kbd required children and optional label text rows without defaults or extra rows', () => {
    const { argTypes, args } = story('Kbd');
    expect(argTypes.children?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.children?.control).toEqual({ type: 'text' });
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: false });
    expect(argTypes.label?.control).toEqual({ type: 'text' });
    for (const prop of ['children', 'label']) {
      expect(argTypes[prop]?.table?.defaultValue, prop).toBeUndefined();
    }
    expect(args).toEqual({});
    for (const prop of ['id', 'title', 'className']) {
      expect(argTypes[prop], prop).toEqual(story('Kbd', false).argTypes[prop]);
    }
    for (const prop of ['ref', 'asChild', 'dangerouslySetInnerHTML', 'role', 'onClick']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains Select structured options, callback rows and native naming without inventing defaults', () => {
    const { argTypes } = story('Select');
    expect(argTypes.options?.type).toMatchObject({ required: true });
    expect(argTypes.options?.control).toBe(false);
    expect(argTypes.onValueChange?.control).toBe(false);
    expect([...(argTypes.size?.options ?? [])].sort()).toEqual(['md', 'sm']);
    for (const prop of ['options', 'onValueChange', 'value', 'defaultValue', 'placeholder', 'name']) {
      expect(argTypes[prop]?.table?.defaultValue, prop).toBeUndefined();
      expect(argTypes[prop]?.table?.disable, prop).not.toBe(true);
    }
    for (const prop of [
      'id',
      'aria-label',
      'aria-labelledby',
      'aria-describedby',
      'aria-invalid',
      'className',
      'onFocus',
      'onBlur'
    ]) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('Select', false).argTypes[prop]);
    }
    for (const prop of ['asChild', 'open', 'defaultOpen', 'onOpenChange', 'children', 'dir', 'type', 'onChange']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains Slider rows: required label, numeric bounds, false-control callbacks and routed native rows', () => {
    const { argTypes, args } = story('Slider');
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.label?.table?.defaultValue).toBeUndefined();
    for (const prop of ['value', 'defaultValue', 'min', 'max', 'step']) {
      expect(argTypes[prop]?.type, prop).toMatchObject({ name: 'number', required: false });
    }
    // Absent value and defaultValue are derived rules (uncontrolled, falls back to min), not constants.
    for (const prop of ['value', 'defaultValue', 'valueText', 'name', 'onValueChange', 'onValueCommit']) {
      expect(argTypes[prop]?.table?.defaultValue, prop).toBeUndefined();
    }
    expect(argTypes.defaultValue?.description).toMatch(/Falls back to min when omitted/);
    for (const prop of ['onValueChange', 'onValueCommit', 'valueText']) {
      expect(argTypes[prop]?.control, prop).toBe(false);
      expect(argTypes[prop]?.table?.disable, prop).not.toBe(true);
      expect(argTypes[prop]?.description, prop).toBeTruthy();
    }
    expect(args).toEqual({});
    for (const prop of ['id', 'title', 'aria-describedby', 'className']) {
      expect(argTypes[prop], prop).toEqual(story('Slider', false).argTypes[prop]);
    }
    for (const prop of ['children', 'ref', 'asChild', 'dir', 'onChange', 'orientation', 'inverted', 'style']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('keeps Countdown required and native rows and documents the optional footer action without a widget', () => {
    const { argTypes, args } = story('Countdown');
    expect(argTypes.deadline?.type).toMatchObject({ name: 'number', required: true });
    expect(argTypes.deadlineText?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.actions?.type).toMatchObject({ required: false });
    for (const prop of ['deadline', 'deadlineText', 'units', 'onExpire', 'actions']) {
      expect(argTypes[prop]?.table?.defaultValue, `${prop} has no fixed default`).toBeUndefined();
    }
    for (const prop of ['units', 'onExpire', 'actions']) {
      expect(argTypes[prop]?.control, prop).toBe(false);
      expect(argTypes[prop]?.table?.disable, prop).toBeUndefined();
    }
    expect([...(argTypes.size?.options ?? [])].sort()).toEqual(['md', 'sm']);
    expect([...(argTypes.tone?.options ?? [])].sort()).toEqual(['canvas', 'inherit']);
    expect(args).toEqual({});
    for (const prop of ['id', 'title', 'dir', 'lang', 'aria-describedby', 'className']) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('Countdown', false).argTypes[prop]);
    }
    for (const prop of ['ref', 'asChild', 'children', 'role', 'aria-label', 'aria-live', 'tabIndex', 'onTick', 'now']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains Dropzone file callback, exact variant choices and native disabled without injecting args', () => {
    const { argTypes, args } = story('Dropzone');
    expect(argTypes.onFiles?.control).toBe(false);
    expect(argTypes.onFiles?.type).toMatchObject({ required: true });
    expect(argTypes.onFiles?.table?.disable).toBeUndefined();
    expect(argTypes.onFiles?.table?.defaultValue).toBeUndefined();
    expect(argTypes.accept?.table?.defaultValue).toBeUndefined();
    expect([...(argTypes.variant?.options ?? [])].sort()).toEqual(['default', 'inline']);
    expect(args).toEqual({});
    for (const prop of ['id', 'title', 'disabled', 'className', 'aria-describedby', 'onClick']) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('Dropzone', false).argTypes[prop]);
    }
    for (const prop of ['ref', 'asChild', 'type', 'children', 'onDrop', 'onPaste', 'onDragEnter', 'over']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains SectionHeader required copy, derived absences and exact enum controls without args', () => {
    const { argTypes, args } = story('SectionHeader');
    expect(argTypes.title?.type).toMatchObject({ required: true });
    for (const name of ['title', 'eyebrow', 'lede']) {
      expect(argTypes[name]?.control).toBe(false);
      expect(argTypes[name]?.table?.disable).toBeUndefined();
    }
    for (const name of ['accent', 'titleId']) {
      expect(argTypes[name]?.type).toMatchObject({ name: 'string' });
    }
    expect(argTypes.variant?.options).toEqual(['inline', 'stack', 'split']);
    expect([...(argTypes.level?.options ?? [])].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(argTypes.tone?.options).toEqual(['canvas', 'raised']);
    for (const name of ['title', 'eyebrow', 'accent', 'lede', 'titleId']) {
      expect(argTypes[name]?.table?.defaultValue).toBeUndefined();
    }
    for (const name of ['id', 'dir', 'lang', 'aria-describedby', 'aria-labelledby', 'className', 'style', 'onClick']) {
      expect(argTypes[name]).toBeDefined();
      expect(argTypes[name]).toEqual(story('SectionHeader', false).argTypes[name]);
    }
    for (const name of ['children', 'dangerouslySetInnerHTML', 'ref', 'asChild', 'actions', 'layout']) {
      expect(argTypes[name]).toBeUndefined();
    }
    expect(args).toEqual({});
  });

  it('retains DetailHeader required title, the collection and messages rows, the level select and the constant defaults', () => {
    const { argTypes, args } = story('DetailHeader');
    const reason = (name: string) =>
      (component('DetailHeader').__docgenInfo.props[name]?.tags as Record<string, string> | undefined)?.controlReason;
    expect(argTypes.title?.type).toMatchObject({ required: true });
    // Every row without a widget stays documented, never disabled, and never gets an invented default.
    for (const name of ['title', 'eyebrow', 'lede', 'metadata', 'tags', 'links', 'messages']) {
      expect(argTypes[name]?.control, name).toBe(false);
      expect(argTypes[name]?.table?.disable, name).toBeUndefined();
      expect(argTypes[name]?.table?.defaultValue, name).toBeUndefined();
    }
    for (const name of ['title', 'eyebrow', 'lede']) {
      expect(reason(name), name).toMatch(
        /Text or structured multilingual runs cannot be represented by one control; see/
      );
    }
    expect(reason('metadata')).toMatch(/Structured entries are not a scalar control; see .*Event.*Note/);
    expect(reason('tags')).toMatch(/An array of strings is not a scalar control; see .*Project/);
    expect(reason('links')).toMatch(/Structured entries are not a scalar control; see .*Event/);
    expect(reason('messages')).toMatch(/A partial object of two names is not a scalar control; see Localized/);
    expect([...(argTypes.level?.options ?? [])].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(argTypes.level?.control).toEqual({ type: 'select' });
    expect(argTypes.level?.table?.defaultValue?.summary).toBe('1');
    expect(argTypes.newTabText?.type).toMatchObject({ name: 'string', required: false });
    expect(argTypes.newTabText?.control).toEqual({ type: 'text' });
    expect(argTypes.newTabText?.table?.defaultValue?.summary).toBe('"(opens in a new tab)"');
    for (const name of ['id', 'dir', 'lang', 'aria-describedby', 'className', 'onClick']) {
      expect(argTypes[name], name).toBeDefined();
      expect(argTypes[name], name).toEqual(story('DetailHeader', false).argTypes[name]);
    }
    for (const name of [
      'children',
      'role',
      'aria-label',
      'aria-labelledby',
      'style',
      'dangerouslySetInnerHTML',
      'ref',
      'asChild',
      'variant',
      'tone'
    ]) {
      expect(argTypes[name], name).toBeUndefined();
    }
    // Documentation must not initialize any control just to fill the UI.
    expect(args).toEqual({});
  });

  it('retains ButtonGroup naming, required children and finite variant choices without filling optional args', () => {
    const { argTypes, args } = story('ButtonGroup');
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: false });
    expect(argTypes.label?.table?.defaultValue).toBeUndefined();
    expect(argTypes.variant?.options).toEqual(['spaced', 'attached']);
    expect(argTypes.children?.type).toMatchObject({ required: true });
    expect(argTypes.children?.control).toBe(false);
    expect(argTypes.children?.table?.disable).toBeUndefined();
    expect(args).not.toHaveProperty('label');
    expect(args).not.toHaveProperty('variant');
    for (const prop of ['id', 'title', 'dir', 'aria-labelledby', 'aria-describedby', 'className']) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('ButtonGroup', false).argTypes[prop]);
    }
    for (const prop of ['ref', 'role', 'aria-label', 'asChild', 'orientation', 'size']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains SearchTrigger text/boolean rows, the absent shortcut default and host integration native rows', () => {
    const { argTypes, args } = story('SearchTrigger');
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: false });
    expect(argTypes.shortcut?.type).toMatchObject({ name: 'string', required: false });
    expect(argTypes.shortcut?.table?.defaultValue).toBeUndefined();
    expect(argTypes.shortcut?.description).toMatch(/Omitted unless the host supplies a\s+real binding/);
    expect(args).toEqual({});
    for (const prop of [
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
    ]) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('SearchTrigger', false).argTypes[prop]);
    }
    for (const prop of ['ref', 'asChild', 'type', 'role', 'children', 'aria-label', 'aria-labelledby', 'onOpen']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains RadioGroup required rows, handler and options rows without widgets and documented native rows', () => {
    const { argTypes, args } = story('RadioGroup');
    expect(argTypes.label?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.options?.type).toMatchObject({ required: true });
    for (const prop of ['options', 'onValueChange']) {
      expect(argTypes[prop]?.control, prop).toBe(false);
      expect(argTypes[prop]?.table?.disable, prop).toBeUndefined();
      expect(argTypes[prop]?.description, prop).toBeTruthy();
    }
    // Options keep the extracted literal order, which TypeScript resolves alphabetically.
    expect(argTypes.orientation?.options).toEqual(['horizontal', 'vertical']);
    for (const prop of ['label', 'options', 'value', 'defaultValue', 'name']) {
      expect(argTypes[prop]?.table?.defaultValue, `${prop} has no fixed default`).toBeUndefined();
    }
    expect(args).toEqual({});
    for (const prop of ['id', 'aria-labelledby', 'aria-describedby', 'className']) {
      expect(argTypes[prop], prop).toEqual(story('RadioGroup', false).argTypes[prop]);
    }
    for (const prop of ['ref', 'asChild', 'children', 'aria-label', 'role', 'dir', 'onChange', 'onClick', 'size']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains Switch boolean state rows, the handler row without a widget and documented native rows', () => {
    const { argTypes, args } = story('Switch');
    for (const prop of ['checked', 'defaultChecked', 'disabled', 'required']) {
      expect(argTypes[prop]?.type, prop).toMatchObject({ name: 'boolean', required: false });
      expect(argTypes[prop]?.control, prop).toEqual({ type: 'boolean' });
    }
    expect(argTypes.checked?.table?.defaultValue, 'checked has no fixed default').toBeUndefined();
    expect(argTypes.name?.table?.defaultValue, 'name is absent by default').toBeUndefined();
    expect(argTypes.onCheckedChange?.control).toBe(false);
    expect(argTypes.onCheckedChange?.table?.disable).toBeUndefined();
    expect(argTypes.onCheckedChange?.description).toBeTruthy();
    expect(args).toEqual({});
    for (const prop of ['id', 'aria-label', 'aria-labelledby', 'aria-describedby', 'className']) {
      expect(argTypes[prop], prop).toEqual(story('Switch', false).argTypes[prop]);
    }
    for (const prop of ['ref', 'asChild', 'children', 'type', 'onChange', 'onClick', 'variant']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('documents Switch sizes in an ordered select and a Sizes story without replacing default args', () => {
    const { argTypes } = story('Switch');
    const size = argTypes.size;
    expect(size).toMatchObject({ control: { type: 'select' }, type: { name: 'enum', required: false } });
    expect(size?.options).toEqual(size?.type?.name === 'enum' ? size.type.value : []);
    expect([...(size?.options ?? [])].sort()).toEqual(['lg', 'md', 'sm']);
    expect(mapJSDocControls(argTypes, component('Switch')).diagnostics).toEqual([]);
    expect(switchStories).toHaveProperty('Sizes.render', expect.any(Function));
    expect(Object.keys(switchStories.Default.args ?? {}).sort()).toEqual(['aria-label', 'onCheckedChange']);
  });

  it('retains Tooltip required content/children rows, the side choices and no native or open-state rows', () => {
    const { argTypes, args } = story('Tooltip');
    expect(argTypes.content?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.content?.control).toEqual({ type: 'text' });
    expect(argTypes.children?.type).toMatchObject({ required: true });
    expect(argTypes.children?.control).toBe(false);
    expect(argTypes.children?.table?.disable).toBeUndefined();
    expect(argTypes.side?.options).toEqual(['top', 'right', 'bottom', 'left']);
    expect(argTypes.side?.control).toEqual({ type: 'select' });
    expect(argTypes.className?.control).toEqual({ type: 'text' });
    for (const prop of ['content', 'children', 'className']) {
      expect(argTypes[prop]?.table?.defaultValue, prop).toBeUndefined();
    }
    expect(args).toEqual({});
    for (const prop of ['ref', 'asChild', 'open', 'defaultOpen', 'onOpenChange', 'delayDuration', 'align', 'id']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains PullQuote required text, exact choices and inherited native cite without injecting args', () => {
    const { argTypes, args } = story('PullQuote');
    expect(argTypes.text?.type).toMatchObject({ name: 'string', required: true });
    expect(argTypes.text?.table?.defaultValue).toBeUndefined();
    for (const prop of ['accent', 'source']) {
      expect(argTypes[prop]?.type, prop).toMatchObject({ name: 'string', required: false });
      expect(argTypes[prop]?.table?.defaultValue, prop).toBeUndefined();
    }
    expect([...(argTypes.variant?.options ?? [])].sort()).toEqual(['display', 'pull']);
    expect([...(argTypes.tone?.options ?? [])].sort()).toEqual(['canvas', 'raised']);
    expect(args).toEqual({});
    for (const prop of ['cite', 'id', 'title', 'lang', 'dir', 'aria-describedby', 'className']) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('PullQuote', false).argTypes[prop]);
    }
    for (const prop of ['ref', 'asChild', 'children', 'role', 'dangerouslySetInnerHTML', 'level']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains ProgressBar rows, ordered presets and requiredness without injecting args', () => {
    const { argTypes, args } = story('ProgressBar');
    expect(argTypes.value?.type).toMatchObject({ name: 'number', required: true });
    expect(argTypes.value?.control).toEqual({ type: 'number' });
    expect(argTypes.value?.table?.defaultValue).toBeUndefined();
    for (const prop of ['label', 'valueText', 'color']) {
      expect(argTypes[prop]?.type, prop).toMatchObject({ name: 'string', required: false });
      expect(argTypes[prop]?.control, prop).toEqual({ type: 'text' });
      expect(argTypes[prop]?.table?.defaultValue, prop).toBeUndefined();
    }
    expect(argTypes.size?.options).toEqual(['sm', 'lg']);
    expect([...(argTypes.variant?.options ?? [])].sort()).toEqual(['default', 'muted']);
    expect(argTypes.edge?.type).toMatchObject({ name: 'boolean', required: false });
    expect(args).toEqual({});
    expect(ProgressBarDefault.args).not.toHaveProperty('color');
    expect(FillColors.render).toBeTypeOf('function');
    expect(MutedWithColor.args).toMatchObject({ variant: 'muted', color: '#FFB454' });
    for (const prop of ['id', 'title', 'aria-describedby', 'className', 'style']) {
      expect(argTypes[prop], prop).toEqual(story('ProgressBar', false).argTypes[prop]);
    }
    for (const prop of ['children', 'ref', 'asChild', 'role', 'max', 'getValueLabel', 'aria-label', 'aria-hidden']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains the Textarea variant select and only the documented native form rows', () => {
    const { argTypes, args } = story('Textarea');
    expect([...(argTypes.variant?.options ?? [])].sort()).toEqual(['code', 'default', 'prose']);
    expect(argTypes.variant?.type).toMatchObject({ name: 'enum', required: false });
    expect(argTypes.variant?.control).toEqual({ type: 'select' });
    expect(args).toEqual({});
    const documented = [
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
    ];
    for (const prop of documented) {
      expect(argTypes[prop], prop).toBeDefined();
      expect(argTypes[prop], prop).toEqual(story('Textarea', false).argTypes[prop]);
    }
    for (const prop of ['children', 'ref', 'asChild', 'dangerouslySetInnerHTML', 'role', 'style', 'onClick']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });

  it('retains Input select rows, the icon row without a widget and only documented native rows', () => {
    const { argTypes, args } = story('Input');
    expect([...(argTypes.size?.options ?? [])].sort()).toEqual(['md', 'sm']);
    expect([...(argTypes.variant?.options ?? [])].sort()).toEqual(['code', 'default']);
    expect([...(argTypes.type?.options ?? [])].sort()).toEqual([
      'email',
      'number',
      'password',
      'search',
      'tel',
      'text',
      'url'
    ]);
    for (const prop of ['size', 'variant', 'type']) {
      expect(argTypes[prop]?.type, prop).toMatchObject({ name: 'enum', required: false });
      expect(argTypes[prop]?.control, prop).toEqual({ type: 'select' });
    }
    expect(argTypes.icon?.control).toBe(false);
    expect(argTypes.icon?.table?.disable).toBeUndefined();
    expect(argTypes.icon?.table?.defaultValue).toBeUndefined();
    expect(argTypes.loading?.type).toMatchObject({ name: 'boolean', required: false });
    expect(argTypes.loading?.control).toEqual({ type: 'boolean' });
    expect(argTypes.loading?.table?.defaultValue?.summary).toBe('false');
    expect(args).toEqual({});
    for (const prop of ['id', 'name', 'placeholder', 'disabled', 'readOnly', 'required', 'className']) {
      expect(argTypes[prop], prop).toEqual(story('Input', false).argTypes[prop]);
    }
    for (const prop of ['children', 'asChild', 'ref', 'onChange', 'style', 'invalid']) {
      expect(argTypes[prop], prop).toBeUndefined();
    }
  });
});

describe('Inherited native Storybook summary regression', () => {
  it('preserves correct mixed-native handler targets through extraction and the own-prop enhancer', () => {
    const scoped = withCustomConfig(fileURLToPath(new URL('../../tsconfig.json', import.meta.url)), {
      ...config.typescript?.reactDocgenTypescriptOptions
    });
    const cases = [
      {
        directory: 'popover',
        parts: [
          ['PopoverTrigger', 'HTMLButtonElement'],
          ['PopoverContent', 'HTMLDivElement']
        ]
      },
      ...(existsSync(fileURLToPath(new URL('../molecules/collapsible/Collapsible.tsx', import.meta.url)))
        ? [{ directory: 'collapsible', parts: [['CollapsibleTrigger', 'HTMLButtonElement']] }]
        : [])
    ];
    const extract = INTERNAL_DEFAULT_PROJECT_ANNOTATIONS.parameters?.docs?.extractArgTypes;
    expect(typeof extract).toBe('function');
    for (const sample of cases) {
      const file = sample.directory === 'popover' ? 'Popover' : 'Collapsible';
      const extracted = scoped.parse(
        fileURLToPath(new URL('../molecules/' + sample.directory + '/' + file + '.tsx', import.meta.url))
      );
      for (const [name, target] of sample.parts) {
        const doc = extracted.find((item) => item.displayName === name);
        if (!doc) {
          throw new Error('Missing normal-order docgen for ' + name);
        }
        const actual = Object.assign(() => null, { __docgenInfo: doc });
        const rows: StrictArgTypes = extract(actual);
        const mapped = mapJSDocControls(rows, actual);
        expect(mapped.diagnostics).toEqual([]);
        for (const handler of name === 'CollapsibleTrigger'
          ? ['onClick', 'onKeyDown', 'onFocus', 'onBlur']
          : ['onClick']) {
          expect.soft(rows[handler]?.table?.type?.summary, name + '.' + handler).toContain(target);
          expect(mapped.argTypes[handler]).toEqual(rows[handler]);
        }
      }
    }
  });
});
