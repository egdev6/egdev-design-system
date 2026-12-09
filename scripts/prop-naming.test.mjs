import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { evidencePath } from './lib/repo-files.mjs';
import { testRepo } from './lib/test-repo.mjs';
import * as props from './prop-naming.mjs';

const { renderRegistry, runCli, validateRegistry } = props;
const root = fileURLToPath(new URL('../', import.meta.url));
const sourcePath = 'scripts/prop-naming.test.mjs';
const apiPoliciesLog = 'odd/tasks/improvements-761.md#log';
const sizeScaleLog = 'odd/tasks/quorb-752.md#log';
const sectionHeightReference = 'docs/components/section-shell/v0.2/prop-naming-approval.json';
const indicatorReference = 'docs/components/remaining-components/v0.1/ui-first-wave-owner-approvals.md';
const indicatorConventions = [
  [
    'anchor-corner-position',
    '0bdb30bd41f9447f7318b3e211518a65959318a7ef4244b2c85a428cfa2bf378',
    '26f3ae6a441f8bf0776bd794896e38d2ec3ce7b207dd7fe2e577c0c140a5e13f'
  ],
  [
    'indicator-count',
    'd4ffee5fc649db1a92475f63d514e28e75757679d53b09a2a6cf4a86a3b23a0d',
    '85f28d95c3bd673ec6628e13b6094ae89f0edaa83d84125d7fa430578ac29ea3'
  ],
  [
    'indicator-count-cap',
    '7d727f7e689ec2d0ac91c72f70a1442f9ddc72d01e18384934ad6e10466ec535',
    'a2efb834d4b4185b2e0b41dc8e6e6a051731570603b415e3c850d27d83f8d241'
  ]
];
// These introductions postdate every frozen delegated receipt. Their separate owner binding is tested below.
function beforeIndicatorConventions(registry) {
  return registry.filter(
    (entry) => !indicatorConventions.some(([id]) => id === entry.id && entry.approval?.reference === indicatorReference)
  );
}
function indicatorProposalHash(entry) {
  // Reconstruct the exact ten-field proposed JSON order/format authorized by I-N, not registry serialization.
  return digest(
    JSON.stringify(
      {
        id: entry.id,
        name: entry.name,
        meaning: entry.meaning,
        whenToUse: entry.whenToUse,
        avoid: entry.avoid,
        status: 'proposed',
        approval: null,
        aliases: entry.aliases,
        exceptions: entry.exceptions,
        usages: []
      },
      null,
      2
    ) + '\n'
  );
}
const dialogCloseAutoFocusUsage = {
  conventionId: 'close-auto-focus',
  source: 'packages/ui/src/molecules/dialog/types.ts#DialogContentProps'
};
// Reviewed implementation usages added after the immutable naming receipts.
const postReceiptUsages = [
  dialogCloseAutoFocusUsage,
  // AttachmentField v0.1 reuses five existing conventions after the frozen receipts.
  ...[
    'accessible-name',
    'primary-value',
    'initial-uncontrolled-value',
    'interactive-value-change',
    'localized-messages'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/attachment-field/types.ts#AttachmentFieldProps'
  })),
  {
    conventionId: 'transient-feedback-reset-key',
    source: 'packages/ui/src/molecules/attachment-field/types.ts#AttachmentFieldProps'
  },
  {
    conventionId: 'single-line-text-truncation',
    source: 'packages/ui/src/primitives/text/types.ts#TextProps.truncate'
  },
  // ColorSwatchGroup records reviewed own props after the existing convention receipts.
  ...[
    ['accessible-name', 'ColorSwatchGroupProps.label'],
    ['choice-options', 'ColorSwatchGroupProps.options'],
    ['primary-value', 'ColorSwatchGroupProps.value'],
    ['interactive-value-change', 'ColorSwatchGroupProps.onValueChange'],
    ['accessible-name', 'ColorSwatchGroupOption.label'],
    ['primary-value', 'ColorSwatchGroupOption.value'],
    ['preset-dimensions', 'ColorSwatchGroupProps.size'],
    ['visually-hidden-value', 'ColorSwatchGroupProps.hideValue']
  ].map(([conventionId, symbol]) => ({
    conventionId,
    source: `packages/ui/src/molecules/color-swatch-group/types.ts#${symbol}`
  })),
  ...['accessible-name', 'collection-items', 'navigation-intent', 'localized-messages'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/organisms/tab-bar/types.ts#TabBarProps'
  })),
  { conventionId: 'leading-icon', source: 'packages/ui/src/organisms/tab-bar/types.ts#TabBarItem' },
  ...[
    'collection-items',
    'accessible-name',
    'dismiss-label',
    'localized-messages',
    'collection-filtering',
    'results-busy',
    'search-query-change',
    'open-state',
    'initial-uncontrolled-open',
    'open-change'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/command-palette/types.ts#CommandPaletteProps'
  })),
  ...['accessible-name', 'leading-icon', 'keyboard-shortcut-hint'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/command-palette/types.ts#CommandPaletteItem'
  })),
  ...['product-identity', 'panel-footer'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/organisms/sidebar/types.ts#SidebarProps'
  })),
  { conventionId: 'localized-messages', source: 'packages/ui/src/organisms/sidebar/types.ts#SidebarProps.messages' },
  ...[
    'accessible-name',
    'collection-items',
    'add-request',
    'move-intent',
    'navigation-intent',
    'heading-level',
    'localized-messages'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/organisms/calendar-grid/types.ts#CalendarGridProps'
  })),
  {
    conventionId: 'item-presentation-status',
    source: 'packages/ui/src/organisms/calendar-grid/types.ts#CalendarGridEntry'
  },
  ...[
    'aspect-ratio',
    'visual-treatment',
    'surface-material-tone',
    'trailing-actions',
    'panel-footer',
    'safe-area-guide',
    'guide-zones',
    'figure-caption'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/organisms/preview-frame/types.ts#PreviewFrameProps'
  })),
  ...['open-state', 'initial-uncontrolled-open', 'open-change'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/alert-dialog/types.ts#AlertDialogProps'
  })),
  ...[
    'heading-title',
    'content-description',
    'trailing-actions',
    'surface-material-tone',
    'portal-container',
    'dialog-overlay-scope'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/alert-dialog/types.ts#AlertDialogContentProps'
  })),
  ...['AlertDialogTriggerProps', 'AlertDialogCancelProps', 'AlertDialogActionProps'].map((symbol) => ({
    conventionId: 'slot-composition',
    source: `packages/ui/src/molecules/alert-dialog/types.ts#${symbol}`
  })),
  ...['open-state', 'initial-uncontrolled-open', 'open-change'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/dialog/types.ts#DialogProps'
  })),
  ...[
    'heading-title',
    'content-description',
    'header-status-text',
    'trailing-actions',
    'dismiss-label',
    'visual-treatment',
    'preset-dimensions',
    'portal-container',
    'dialog-overlay-scope',
    'inner-padding'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/dialog/types.ts#DialogContentProps'
  })),
  ...['DialogTriggerProps', 'DialogCloseProps'].map((symbol) => ({
    conventionId: 'slot-composition',
    source: `packages/ui/src/molecules/dialog/types.ts#${symbol}`
  })),
  ...[
    'accessible-name',
    'visually-hidden-label',
    'visual-treatment',
    'preset-dimensions',
    'primary-value',
    'initial-uncontrolled-value',
    'interactive-value-change',
    'localized-messages',
    'table-columns',
    'table-rows',
    'table-sort',
    'initial-uncontrolled-sort',
    'sort-change',
    'row-selection',
    'active-row',
    'viewport-max-height'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/table/types.ts#TableProps'
  })),
  ...[
    'accessible-name',
    'collection-items',
    'preset-dimensions',
    'decorative-center-content',
    'visually-hidden-list',
    'ring-density',
    'decorative-separation'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/gauge-group/types.ts#GaugeGroupProps'
  })),
  ...[
    'accessible-name',
    'primary-value',
    'measurement-text-equivalent',
    'consumer-selected-condition',
    'condition-description',
    'unavailable-measurement-message'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/gauge-group/types.ts#GaugeGroupRing'
  })),
  ...['aspect-ratio', 'visual-treatment', 'image-focal-point', 'image-caption'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/atoms/photo-frame/types.ts#PhotoFrameProps'
  })),
  ...['surface-material-tone', 'leading-icon'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/atoms/field-message/types.ts#FieldMessageProps'
  })),
  ...['visual-treatment', 'surface-material-tone', 'preset-dimensions', 'corner-badge-icon'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/atoms/indicator/types.ts#IndicatorProps'
  })),
  ...['visual-treatment', 'surface-material-tone', 'panel-accent-edge'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/panel/types.ts#PanelProps'
  })),
  ...['open-state', 'initial-uncontrolled-open', 'open-change'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/collapsible/types.ts#CollapsibleProps'
  })),
  { conventionId: 'trailing-actions', source: 'packages/ui/src/molecules/collapsible/types.ts#CollapsibleHeaderProps' },
  ...['inner-padding', 'disclosure-presence'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/collapsible/types.ts#CollapsibleContentProps'
  })),
  {
    conventionId: 'disclosure-motion',
    source: 'packages/ui/src/molecules/collapsible/types.ts#CollapsibleTriggerProps'
  },
  ...[
    'surface-material-tone',
    'leading-icon',
    'message-summary',
    'trailing-actions',
    'auto-dismiss-duration',
    'dismiss-label',
    'action-alternative-text'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/toast/types.ts#ToastProps'
  })),
  ...['accessible-name', 'announcement-label'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/toast/types.ts#ToastProviderProps'
  })),
  ...['heading-title', 'heading-eyebrow', 'heading-level', 'trailing-actions', 'section-lede'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/page-header/types.ts#PageHeaderProps'
  })),
  ...[
    'heading-title',
    'heading-level',
    'item-presentation-status',
    'trailing-actions',
    'localized-messages',
    'panel-footer',
    'visual-treatment',
    'surface-material-tone',
    'leading-icon'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/module-card/types.ts#ModuleCardProps'
  })),
  ...['heading-title', 'heading-level', 'heading-eyebrow', 'visual-treatment'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/section-panel/types.ts#SectionPanelProps'
  })),
  ...[
    'accessible-name',
    'field-hint',
    'field-error',
    'character-counter',
    'value-readout',
    'visually-hidden-label',
    'label-layout'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/field/types.ts#FieldProps'
  })),
  ...[
    'primary-value',
    'initial-uncontrolled-value',
    'interactive-value-change',
    'field-error',
    'localized-messages',
    'preset-dimensions' // #776 adds the recorder size under the existing convention.
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/shortcut-recorder/types.ts#ShortcutRecorderProps'
  })),
  { conventionId: 'preset-dimensions', source: 'packages/ui/src/atoms/kbd/types.ts#KbdProps' },
  ...['accessible-name', 'collection-items', 'navigation-intent'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/nav-list/types.ts#NavListProps'
  })),
  ...['open-state', 'initial-uncontrolled-open', 'open-change'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/nav-list/types.ts#NavListCollapsibleGroup'
  })),
  { conventionId: 'menu-entry-kind', source: 'packages/ui/src/molecules/nav-list/types.ts#NavListEntry' },
  { conventionId: 'leading-icon', source: 'packages/ui/src/molecules/nav-list/types.ts#NavListLink' },
  { conventionId: 'accessible-name', source: 'packages/ui/src/molecules/nav-list/types.ts#NavListAction' },
  { conventionId: 'leading-icon', source: 'packages/ui/src/molecules/nav-list/types.ts#NavListAction' },
  { conventionId: 'surface-material-tone', source: 'packages/ui/src/molecules/nav-list/types.ts#NavListTag' },
  ...[
    ['accessible-name', 'LanguageSwitcherProps.label'],
    ['accessible-name', 'LanguageSwitcherItem.label'],
    ['collection-items', 'LanguageSwitcherProps.items'],
    ['leading-icon', 'LanguageSwitcherItem.icon'],
    ['visually-hidden-label', 'LanguageSwitcherProps.hideLabel']
  ].map(([conventionId, symbol]) => ({
    conventionId,
    source: `packages/ui/src/molecules/language-switcher/types.ts#${symbol}`
  })),
  ...['accessible-name', 'visual-treatment', 'preset-dimensions', 'collection-items', 'localized-messages'].map(
    (conventionId) => ({ conventionId, source: 'packages/ui/src/molecules/timeline/types.ts#TimelineProps' })
  ),
  ...['transient-highlight', 'surface-material-tone', 'leading-icon'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/timeline/types.ts#TimelineEvent'
  })),
  ...[
    'accessible-name',
    'choice-options',
    'primary-value',
    'initial-uncontrolled-value',
    'interactive-value-change',
    'selection-cardinality',
    'aspect-ratio',
    'visual-treatment'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/select-tile/types.ts#SelectTileProps'
  })),
  ...[
    'accessible-name',
    'primary-value',
    'option-metadata',
    'preview-thumbnail',
    'live-presentation',
    'thumbnail-badge'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/select-tile/types.ts#SelectTileOption'
  })),
  ...['open-state', 'initial-uncontrolled-open', 'open-change', 'interaction-modality'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/popover/types.ts#PopoverProps'
  })),
  ...['accessible-name', 'floating-side', 'floating-align', 'close-auto-focus'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/popover/types.ts#PopoverContentProps'
  })),
  ...['PopoverTriggerProps', 'PopoverCloseProps'].map((symbol) => ({
    conventionId: 'slot-composition',
    source: `packages/ui/src/molecules/popover/types.ts#${symbol}`
  })),
  {
    conventionId: 'visual-treatment',
    source: 'packages/ui/src/atoms/link/types.ts#LinkProps'
  },
  ...[
    'collection-items',
    'accessible-name',
    'group-caption',
    'inline-caption-layout',
    'visual-treatment',
    'preset-dimensions',
    'layout-gap',
    'new-tab-notice'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/social-links/types.ts#SocialLinksProps'
  })),
  ...['accessible-name', 'leading-icon', 'new-tab-navigation'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/social-links/types.ts#SocialLinkItem'
  })),
  ...[
    'heading-title',
    'heading-eyebrow',
    'trailing-text-accent',
    'accent-line-break',
    'section-lede',
    'visual-treatment',
    'heading-level',
    'heading-id',
    'surface-material-tone'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/section-header/types.ts#SectionHeaderProps'
  })),
  ...[
    'accessible-name',
    'primary-value',
    'measurement-text-equivalent',
    'visual-treatment',
    'localized-messages',
    'numeric-display-help'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/meter-row/types.ts#MeterRowProps'
  })),
  ...[
    'floating-side',
    'collection-items',
    'floating-align',
    'open-state',
    'initial-uncontrolled-open',
    'open-change',
    'panel-header',
    'navigation-intent'
  ].map((conventionId) => ({ conventionId, source: 'packages/ui/src/molecules/menu/types.ts#MenuProps' })),
  ...['menu-entry-kind', 'leading-icon', 'surface-material-tone', 'keyboard-shortcut-hint'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/menu/types.ts#MenuEntry'
  })),
  { conventionId: 'collection-items', source: 'packages/ui/src/molecules/menu/types.ts#MenuSubmenuItem' },
  ...[
    'accessible-name',
    'primary-value',
    'initial-uncontrolled-value',
    'interactive-value-change',
    'collection-items',
    'localized-messages',
    'visual-treatment',
    'trailing-actions'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/carousel/types.ts#CarouselProps'
  })),
  ...['accessible-name', 'primary-value'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/carousel/types.ts#CarouselItem'
  })),
  ...[
    'accessible-name',
    'primary-value',
    'initial-uncontrolled-value',
    'interactive-value-change',
    'choice-options',
    'selection-cardinality'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/chip-group/types.ts#ChipGroupProps'
  })),
  ...['accessible-name', 'primary-value', 'leading-icon'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/chip-group/types.ts#ChipGroupOption'
  })),
  ...['visual-treatment', 'slot-composition', 'item-presentation-status', 'preset-dimensions'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/list-item/types.ts#ListItemProps'
  })),
  {
    conventionId: 'heading-level',
    source: 'packages/ui/src/molecules/list-item/types.ts#ListItemTitleProps'
  },
  ...[
    'accessible-name',
    'collection-items',
    'primary-value',
    'initial-uncontrolled-value',
    'interactive-value-change',
    'visual-treatment',
    'preset-dimensions',
    'tab-list-full-width',
    'control-label-wrap',
    'trailing-actions'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/tabs/types.ts#TabsProps'
  })),
  { conventionId: 'surface-material-tone', source: 'packages/ui/src/molecules/tabs/types.ts#TabsItem' },
  ...['surface-material-tone', 'preset-dimensions', 'leading-icon', 'message-summary', 'trailing-actions'].map(
    (conventionId) => ({
      conventionId,
      source: 'packages/ui/src/molecules/notice/types.ts#NoticeProps'
    })
  ),
  ...['accessible-name', 'visual-treatment'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/button-group/types.ts#ButtonGroupProps'
  })),
  ...['accessible-name', 'leading-icon', 'visual-treatment', 'preset-dimensions', 'slot-composition'].map(
    (conventionId) => ({
      conventionId,
      source: 'packages/ui/src/atoms/icon-button/types.ts#IconButtonProps'
    })
  ),
  ...['brand-monogram', 'identity-image-source', 'accessible-name', 'preset-dimensions'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/atoms/app-icon/types.ts#AppIconProps'
  })),
  { conventionId: 'checked-change', source: 'packages/ui/src/atoms/checkbox/types.ts#CheckboxProps' },
  { conventionId: 'preset-dimensions', source: 'packages/ui/src/atoms/avatar/types.ts#AvatarProps' },
  { conventionId: 'accessible-name', source: 'packages/ui/src/atoms/avatar/types.ts#AvatarProps' },
  { conventionId: 'paused-presentation', source: 'packages/ui/src/atoms/avatar/types.ts#AvatarProps' },
  { conventionId: 'visual-treatment', source: 'packages/ui/src/atoms/button/types.ts#ButtonProps' },
  { conventionId: 'preset-dimensions', source: 'packages/ui/src/atoms/button/types.ts#ButtonProps' },
  { conventionId: 'leading-icon', source: 'packages/ui/src/atoms/button/types.ts#ButtonProps' },
  { conventionId: 'icon-placement', source: 'packages/ui/src/atoms/button/types.ts#ButtonProps' },
  { conventionId: 'pending-activity', source: 'packages/ui/src/atoms/button/types.ts#ButtonProps' },
  { conventionId: 'slot-composition', source: 'packages/ui/src/atoms/button/types.ts#ButtonProps' },
  { conventionId: 'control-label-wrap', source: 'packages/ui/src/atoms/button/types.ts#ButtonProps' },
  { conventionId: 'surface-material-tone', source: 'packages/ui/src/atoms/badge/types.ts#BadgeProps' },
  { conventionId: 'visual-treatment', source: 'packages/ui/src/atoms/badge/types.ts#BadgeProps' },
  { conventionId: 'leading-icon', source: 'packages/ui/src/atoms/badge/types.ts#BadgeProps' },
  { conventionId: 'accessible-name', source: 'packages/ui/src/atoms/slider/types.ts#SliderProps' },
  { conventionId: 'primary-value', source: 'packages/ui/src/atoms/slider/types.ts#SliderProps' },
  { conventionId: 'initial-uncontrolled-value', source: 'packages/ui/src/atoms/slider/types.ts#SliderProps' },
  { conventionId: 'interactive-value-change', source: 'packages/ui/src/atoms/slider/types.ts#SliderProps' },
  { conventionId: 'committed-value-change', source: 'packages/ui/src/atoms/slider/types.ts#SliderProps' },
  { conventionId: 'measurement-text-equivalent', source: 'packages/ui/src/atoms/slider/types.ts#SliderProps' },
  ...[
    'accessible-name',
    'initial-uncontrolled-pressed',
    'leading-icon',
    'preset-dimensions',
    'pressed-change',
    'pressed-state'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/atoms/toggle/types.ts#ToggleProps'
  })),
  ...['initial-uncontrolled-pressed', 'leading-icon', 'pressed-change', 'pressed-state'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/atoms/chip/types.ts#ChipProps'
  })),
  ...['new-tab-navigation', 'new-tab-notice', 'render-mode'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/atoms/chip/types.ts#ChipProps'
  })),
  { conventionId: 'accessible-name', source: 'packages/ui/src/atoms/dropzone/types.ts#DropzoneProps' },
  { conventionId: 'visual-treatment', source: 'packages/ui/src/atoms/dropzone/types.ts#DropzoneProps' },
  { conventionId: 'files-received', source: 'packages/ui/src/atoms/dropzone/types.ts#DropzoneProps' },
  { conventionId: 'drop-target-label', source: 'packages/ui/src/atoms/dropzone/types.ts#DropzoneProps' },
  { conventionId: 'accessible-name', source: 'packages/ui/src/atoms/stat/types.ts#StatProps' },
  { conventionId: 'primary-value', source: 'packages/ui/src/atoms/stat/types.ts#StatProps' },
  { conventionId: 'value-context', source: 'packages/ui/src/atoms/stat/types.ts#StatProps' },
  { conventionId: 'transient-highlight', source: 'packages/ui/src/atoms/stat/types.ts#StatProps' },
  { conventionId: 'preset-dimensions', source: 'packages/ui/src/atoms/stat/types.ts#StatProps' },
  { conventionId: 'unavailable-measurement-message', source: 'packages/ui/src/atoms/stat/types.ts#StatProps' },
  ...['accessible-name', 'keyboard-shortcut-hint', 'compact-presentation'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/atoms/search-trigger/types.ts#SearchTriggerProps'
  })),
  ...['quotation-text', 'trailing-text-accent', 'quotation-source', 'visual-treatment', 'surface-material-tone'].map(
    (conventionId) => ({
      conventionId,
      source: 'packages/ui/src/atoms/pull-quote/types.ts#PullQuoteProps'
    })
  ),
  {
    conventionId: 'aspect-ratio',
    source: 'packages/ui/src/primitives/aspect-ratio/types.ts#AspectRatioProps'
  },
  {
    conventionId: 'slot-composition',
    source: 'packages/ui/src/primitives/visually-hidden/types.ts#VisuallyHiddenProps'
  },
  { conventionId: 'layout-orientation', source: 'packages/ui/src/primitives/divider/types.ts#DividerProps' },
  { conventionId: 'decorative-separation', source: 'packages/ui/src/primitives/divider/types.ts#DividerProps' },
  { conventionId: 'portal-container', source: 'packages/ui/src/primitives/portal/types.ts#PortalProps' },
  { conventionId: 'visual-treatment', source: 'packages/ui/src/primitives/label/types.ts#LabelProps' },
  { conventionId: 'visual-treatment', source: 'packages/ui/src/primitives/skeleton/types.ts#SkeletonProps' },
  { conventionId: 'preset-dimensions', source: 'packages/ui/src/primitives/skeleton/types.ts#SkeletonProps' },
  { conventionId: 'signal-pulse', source: 'packages/ui/src/primitives/skeleton/types.ts#SkeletonProps' },
  { conventionId: 'layout-gap', source: 'packages/ui/src/primitives/stack/types.ts#StackProps' },
  { conventionId: 'layout-gap', source: 'packages/ui/src/primitives/stack/types.ts#ClusterProps' },
  { conventionId: 'cross-axis-alignment', source: 'packages/ui/src/primitives/stack/types.ts#StackProps' },
  { conventionId: 'cross-axis-alignment', source: 'packages/ui/src/primitives/stack/types.ts#ClusterProps' },
  { conventionId: 'main-axis-distribution', source: 'packages/ui/src/primitives/stack/types.ts#StackProps' },
  { conventionId: 'main-axis-distribution', source: 'packages/ui/src/primitives/stack/types.ts#ClusterProps' },
  { conventionId: 'slot-composition', source: 'packages/ui/src/primitives/stack/types.ts#StackProps' },
  { conventionId: 'slot-composition', source: 'packages/ui/src/primitives/stack/types.ts#ClusterProps' },
  { conventionId: 'visual-treatment', source: 'packages/ui/src/primitives/text/types.ts#TextProps' },
  { conventionId: 'visual-treatment', source: 'packages/ui/src/primitives/text/types.ts#HeadingProps' },
  { conventionId: 'surface-material-tone', source: 'packages/ui/src/primitives/text/types.ts#TextProps' },
  { conventionId: 'surface-material-tone', source: 'packages/ui/src/primitives/text/types.ts#HeadingProps' },
  { conventionId: 'slot-composition', source: 'packages/ui/src/primitives/text/types.ts#TextProps' },
  { conventionId: 'heading-level', source: 'packages/ui/src/primitives/text/types.ts#HeadingProps' },
  { conventionId: 'trailing-text-accent', source: 'packages/ui/src/primitives/text/types.ts#TextProps' },
  { conventionId: 'trailing-text-accent', source: 'packages/ui/src/primitives/text/types.ts#HeadingProps' },
  { conventionId: 'accent-line-break', source: 'packages/ui/src/primitives/text/types.ts#TextProps' },
  { conventionId: 'accent-line-break', source: 'packages/ui/src/primitives/text/types.ts#HeadingProps' },
  { conventionId: 'icon-glyph-name', source: 'packages/ui/src/atoms/icon/types.ts#IconProps' },
  { conventionId: 'preset-dimensions', source: 'packages/ui/src/atoms/icon/types.ts#IconProps' },
  { conventionId: 'filled-glyph', source: 'packages/ui/src/atoms/icon/types.ts#IconProps' },
  { conventionId: 'accessible-name', source: 'packages/ui/src/atoms/icon/types.ts#IconProps' },
  { conventionId: 'surface-material-tone', source: 'packages/ui/src/primitives/surface/types.ts#SurfaceProps' },
  { conventionId: 'surface-elevation', source: 'packages/ui/src/primitives/surface/types.ts#SurfaceProps' },
  { conventionId: 'inner-padding', source: 'packages/ui/src/primitives/surface/types.ts#SurfaceProps' },
  { conventionId: 'corner-radius', source: 'packages/ui/src/primitives/surface/types.ts#SurfaceProps' },
  { conventionId: 'slot-composition', source: 'packages/ui/src/primitives/surface/types.ts#SurfaceProps' },
  { conventionId: 'accessible-name', source: 'packages/ui/src/atoms/spinner/types.ts#SpinnerProps' },
  { conventionId: 'preset-dimensions', source: 'packages/ui/src/atoms/spinner/types.ts#SpinnerProps' },
  { conventionId: 'accessible-name', source: 'packages/ui/src/atoms/radio-group/types.ts#RadioGroupProps' },
  { conventionId: 'choice-options', source: 'packages/ui/src/atoms/radio-group/types.ts#RadioGroupProps' },
  { conventionId: 'primary-value', source: 'packages/ui/src/atoms/radio-group/types.ts#RadioGroupProps' },
  { conventionId: 'initial-uncontrolled-value', source: 'packages/ui/src/atoms/radio-group/types.ts#RadioGroupProps' },
  { conventionId: 'interactive-value-change', source: 'packages/ui/src/atoms/radio-group/types.ts#RadioGroupProps' },
  { conventionId: 'layout-orientation', source: 'packages/ui/src/atoms/radio-group/types.ts#RadioGroupProps' },
  { conventionId: 'checked-change', source: 'packages/ui/src/atoms/switch/types.ts#SwitchProps' },
  { conventionId: 'preset-dimensions', source: 'packages/ui/src/atoms/switch/types.ts#SwitchProps' },
  { conventionId: 'tooltip-content', source: 'packages/ui/src/atoms/tooltip/types.ts#TooltipProps' },
  { conventionId: 'floating-side', source: 'packages/ui/src/atoms/tooltip/types.ts#TooltipProps' },
  { conventionId: 'primary-value', source: 'packages/ui/src/atoms/progress-bar/types.ts#ProgressBarProps' },
  { conventionId: 'accessible-name', source: 'packages/ui/src/atoms/progress-bar/types.ts#ProgressBarProps' },
  {
    conventionId: 'measurement-text-equivalent',
    source: 'packages/ui/src/atoms/progress-bar/types.ts#ProgressBarProps'
  },
  { conventionId: 'preset-dimensions', source: 'packages/ui/src/atoms/progress-bar/types.ts#ProgressBarProps' },
  { conventionId: 'visual-treatment', source: 'packages/ui/src/atoms/progress-bar/types.ts#ProgressBarProps' },
  { conventionId: 'container-edge-placement', source: 'packages/ui/src/atoms/progress-bar/types.ts#ProgressBarProps' },
  { conventionId: 'visual-treatment', source: 'packages/ui/src/atoms/textarea/types.ts#TextareaProps' },
  { conventionId: 'preset-dimensions', source: 'packages/ui/src/atoms/input/types.ts#InputProps' },
  { conventionId: 'visual-treatment', source: 'packages/ui/src/atoms/input/types.ts#InputProps' },
  { conventionId: 'leading-icon', source: 'packages/ui/src/atoms/input/types.ts#InputProps' },
  { conventionId: 'pending-activity', source: 'packages/ui/src/atoms/input/types.ts#InputProps' },
  { conventionId: 'visual-treatment', source: 'packages/ui/src/atoms/logo/types.ts#LogoProps' },
  { conventionId: 'preset-dimensions', source: 'packages/ui/src/atoms/logo/types.ts#LogoProps' },
  { conventionId: 'accessible-name', source: 'packages/ui/src/atoms/logo/types.ts#LogoProps' },
  {
    conventionId: 'consumer-selected-condition',
    source: 'packages/ui/src/atoms/status-dot/types.ts#StatusDotProps'
  },
  { conventionId: 'signal-pulse', source: 'packages/ui/src/atoms/status-dot/types.ts#StatusDotProps' },
  { conventionId: 'accessible-name', source: 'packages/ui/src/atoms/kbd/types.ts#KbdProps' },
  { conventionId: 'slot-composition', source: 'packages/ui/src/atoms/link/types.ts#LinkProps' },
  { conventionId: 'new-tab-navigation', source: 'packages/ui/src/atoms/link/types.ts#LinkProps' },
  { conventionId: 'new-tab-notice', source: 'packages/ui/src/atoms/link/types.ts#LinkProps' },
  { conventionId: 'trailing-arrow', source: 'packages/ui/src/atoms/link/types.ts#LinkProps' },
  { conventionId: 'primary-value', source: 'packages/ui/src/atoms/select/types.ts#SelectProps' },
  { conventionId: 'initial-uncontrolled-value', source: 'packages/ui/src/atoms/select/types.ts#SelectProps' },
  { conventionId: 'interactive-value-change', source: 'packages/ui/src/atoms/select/types.ts#SelectProps' },
  { conventionId: 'preset-dimensions', source: 'packages/ui/src/atoms/select/types.ts#SelectProps' },
  { conventionId: 'choice-options', source: 'packages/ui/src/atoms/select/types.ts#SelectProps' },
  { conventionId: 'selection-placeholder', source: 'packages/ui/src/atoms/select/types.ts#SelectProps' },
  ...[
    'accessible-name',
    'preset-dimensions',
    'surface-material-tone',
    'unavailable-measurement-message',
    'deadline-instant',
    'absolute-deadline-text',
    'time-unit-labels',
    'deadline-expiration',
    'clock-initialization-message',
    'expired-deadline-message',
    'trailing-actions'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/atoms/countdown/types.ts#CountdownProps'
  })),
  ...['heading-title', 'heading-level', 'heading-eyebrow', 'trailing-text-accent', 'section-lede', 'scene-media'].map(
    (conventionId) => ({ conventionId, source: 'packages/ui/src/organisms/chapter-break/types.ts#ChapterBreakProps' })
  ),
  ...['heading-title', 'heading-level', 'heading-eyebrow', 'trailing-text-accent', 'section-lede', 'scene-media'].map(
    (conventionId) => ({ conventionId, source: 'packages/ui/src/organisms/lab-stage/types.ts#LabStageProps' })
  ),
  ...['heading-title', 'heading-level', 'heading-eyebrow', 'trailing-text-accent', 'section-lede', 'scene-media'].map(
    (conventionId) => ({ conventionId, source: 'packages/ui/src/organisms/closing/types.ts#ClosingProps' })
  ),
  ...[
    'scene-media',
    'scene-social',
    'heading-title',
    'heading-level',
    'heading-eyebrow',
    'trailing-text-accent',
    'section-lede'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/organisms/hero/types.ts#HeroProps'
  })),
  { conventionId: 'consumer-selected-condition', source: 'packages/ui/src/atoms/pixel/types.ts#PixelProps' },
  { conventionId: 'board-sticky-side', source: 'packages/ui/src/organisms/notes-board/types.ts#NotesBoardProps' },
  ...[
    'active-section-id',
    'accessible-name',
    'collection-items',
    'primary-value',
    'navigation-intent',
    'open-state',
    'initial-uncontrolled-open',
    'open-change'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/organisms/section-nav/types.ts#SectionNavProps'
  })),
  // SectionShell records reviewed own props after the convention receipt.
  ...['section-register', 'section-content-wrap'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/templates/section-shell/types.ts#SectionShellProps'
  })),
  // AppShell #130 records its two template layout slots and its skip-label messages at implementation.
  ...['side-navigation', 'bottom-navigation', 'localized-messages'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/templates/app-shell/types.ts#AppShellProps'
  })),
  // ProjectCard T8 records its reviewed usages at implementation; the receipt binds convention content only.
  ...[
    'heading-title',
    'heading-level',
    'heading-eyebrow',
    'visual-treatment',
    'preset-dimensions',
    'decorative-index',
    'leading-status-badge'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/project-card/types.ts#ProjectCardProps'
  })),
  ...['collection-items', 'accessible-name'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/project-card/types.ts#ProjectCardCodeProps'
  })),
  {
    conventionId: 'collection-items',
    source: 'packages/ui/src/molecules/project-card/types.ts#ProjectCardTagsProps'
  },
  // NowCard T9 records its reviewed usages at implementation; the receipt binds convention content only.
  ...['heading-title', 'heading-level', 'preset-dimensions', 'leading-status-badge'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/now-card/types.ts#NowCardProps'
  })),
  // TerminalCard T10 records its reviewed usages at implementation; the receipt binds convention content only.
  {
    conventionId: 'accessible-name',
    source: 'packages/ui/src/molecules/terminal-card/types.ts#TerminalCardProps'
  },
  {
    conventionId: 'collection-items',
    source: 'packages/ui/src/molecules/terminal-card/types.ts#TerminalCardListProps'
  },
  {
    conventionId: 'surface-material-tone',
    source: 'packages/ui/src/molecules/terminal-card/types.ts#TerminalCardRow'
  },
  {
    conventionId: 'shell-label',
    source: 'packages/ui/src/molecules/terminal-card/types.ts#TerminalCardBarProps'
  },
  {
    conventionId: 'terminal-caret',
    source: 'packages/ui/src/molecules/terminal-card/types.ts#TerminalCardRow'
  },
  // TipCard uses the existing convention receipts; v0.2 adds reviewed visual-treatment usage only.
  ...['heading-title', 'heading-level', 'image-focal-point', 'cover-badge', 'visual-treatment'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/tip-card/types.ts#TipCardProps'
  })),
  // NowStrip DI6 adds a reviewed usage without changing the convention receipt.
  { conventionId: 'accessible-name', source: 'packages/ui/src/organisms/now-strip/types.ts#NowStripProps' },
  // Footer DI3 adds usages only; existing receipts bind convention content, not usages.
  ...['collection-items', 'accessible-name', 'heading-level'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/organisms/footer/types.ts#FooterNavigationProps'
  })),
  { conventionId: 'accessible-name', source: 'packages/ui/src/organisms/footer/types.ts#FooterNavigationItem' },
  // Footer v0.4 (#561, #565) reuses the two section conventions as usages only; the v0.4 receipt binds their widened text.
  ...['section-register', 'section-content-wrap'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/organisms/footer/types.ts#FooterProps'
  })),
  // TopBar DI2 adds usages only; existing receipts bind convention content, not usages.
  ...['accessible-name', 'collection-items', 'navigation-intent'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/organisms/top-bar/types.ts#TopBarProps'
  })),
  ...['accessible-name', 'heading-title', 'dismiss-label'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/organisms/top-bar/types.ts#TopBarMobileNavigation'
  })),
  // CommunityCard T13 adds usages only; existing receipts bind convention content, not usages.
  ...['heading-title', 'heading-level', 'heading-eyebrow'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/community-card/types.ts#CommunityCardProps'
  })),
  // ArticleFeature T12 records its reviewed usages at implementation; the receipt binds convention
  // content only. The cover usage carries the alternative badge name authorized by the approved
  // ArticleFeatureCover exception and is registered under the canonical coverBadge convention.
  ...[
    'heading-title',
    'heading-level',
    'heading-eyebrow',
    'slot-composition',
    'card-link-action-label',
    'content-detail',
    'content-description'
  ].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/article-feature/types.ts#ArticleFeatureProps'
  })),
  ...['cover-badge', 'decorative-cover-word', 'decorative-cover-mark'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/article-feature/types.ts#ArticleFeatureCoverProps'
  })),
  ...[
    ['panel-header', 'header'],
    ['scene-media', 'media'],
    ['web-section-body-slot', 'body'],
    ['trailing-actions', 'actions'],
    ['scene-social', 'social']
  ].map(([conventionId, prop]) => ({
    conventionId,
    source: `packages/ui/src/organisms/web-section/types.ts#WebSectionProps.${prop}`
  })),
  ...[
    ['page-top-bar-slot', 'topBar'],
    ['tooltip-content', 'content'],
    ['panel-footer', 'footer'],
    ['localized-messages', 'messages']
  ].map(([conventionId, prop]) => ({
    conventionId,
    source: `packages/ui/src/templates/web-template/types.ts#WebTemplateProps.${prop}`
  })),
  // StepMeter #556 reuses two approved conventions as usages only: no new meaning, exception or receipt for them.
  ...['accessible-name', 'primary-value'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/atoms/step-meter/types.ts#StepMeterProps'
  })),
  // Prose #569 reuses two approved conventions as usages only: no new meaning, exception or receipt for them.
  ...['preset-dimensions', 'surface-material-tone'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/primitives/prose/types.ts#ProseProps'
  })),
  // EmptyState #573 reuses five approved conventions as usages only: no new meaning, exception or receipt for them.
  ...['heading-title', 'heading-level', 'content-description', 'trailing-actions', 'leading-icon'].map(
    (conventionId) => ({
      conventionId,
      source: 'packages/ui/src/molecules/empty-state/types.ts#EmptyStateProps'
    })
  ),
  // Breadcrumb #570 reuses three approved conventions as usages only: no new meaning, exception or receipt for them.
  ...['collection-items', 'accessible-name', 'navigation-intent'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/breadcrumb/types.ts#BreadcrumbProps'
  })),
  { conventionId: 'accessible-name', source: 'packages/ui/src/molecules/breadcrumb/types.ts#BreadcrumbItem' },
  // DetailHeader #572 reuses six approved conventions as usages only: no new meaning, exception or receipt for them.
  ...['heading-title', 'heading-level', 'heading-eyebrow', 'section-lede', 'localized-messages', 'new-tab-notice'].map(
    (conventionId) => ({
      conventionId,
      source: 'packages/ui/src/molecules/detail-header/types.ts#DetailHeaderProps'
    })
  ),
  // Pagination #571 reuses four approved conventions as usages only: no new meaning, exception or receipt for them.
  ...['accessible-name', 'primary-value', 'localized-messages', 'navigation-intent'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/molecules/pagination/types.ts#PaginationProps'
  })),
  // Embed #574 reuses two approved conventions as usages only: no new meaning, exception or receipt for them.
  ...['accessible-name', 'aspect-ratio'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/atoms/embed/types.ts#EmbedProps'
  })),
  // Hero, Closing, ChapterBreak and LabStage #560 record one usage each of the newly approved titleVariant convention.
  ...[
    'packages/ui/src/organisms/closing/types.ts#ClosingProps',
    'packages/ui/src/organisms/hero/types.ts#HeroProps',
    'packages/ui/src/organisms/chapter-break/types.ts#ChapterBreakProps',
    'packages/ui/src/organisms/lab-stage/types.ts#LabStageProps'
  ].map((source) => ({ conventionId: 'heading-title-variant', source })),
  // NowCard #564 records one usage of the newly approved statusPresentation convention.
  { conventionId: 'leading-status-presentation', source: 'packages/ui/src/molecules/now-card/types.ts#NowCardProps' },
  // Grid #395 records one usage of each newly approved convention and reuses three approved ones as usages only.
  { conventionId: 'grid-columns', source: 'packages/ui/src/primitives/grid/types.ts#GridProps' },
  { conventionId: 'layout-collapse-below', source: 'packages/ui/src/primitives/grid/types.ts#GridProps' },
  { conventionId: 'grid-item-span', source: 'packages/ui/src/primitives/grid/types.ts#GridItemProps' },
  { conventionId: 'grid-item-row-span', source: 'packages/ui/src/primitives/grid/types.ts#GridItemProps' },
  { conventionId: 'layout-gap', source: 'packages/ui/src/primitives/grid/types.ts#GridProps' },
  { conventionId: 'cross-axis-alignment', source: 'packages/ui/src/primitives/grid/types.ts#GridProps' },
  { conventionId: 'slot-composition', source: 'packages/ui/src/primitives/grid/types.ts#GridProps' },
  { conventionId: 'slot-composition', source: 'packages/ui/src/primitives/grid/types.ts#GridItemProps' },
  { conventionId: 'progress-fill-color', source: 'packages/ui/src/atoms/progress-bar/types.ts#ProgressBarProps.color' },
  {
    conventionId: 'progress-fill-color',
    source: 'packages/ui/src/molecules/gauge-group/types.ts#GaugeGroupRing.color'
  },
  ...['accessible-name', 'slot-composition', 'corner-radius'].map((conventionId) => ({
    conventionId,
    source: 'packages/ui/src/primitives/pressable/types.ts#PressableProps'
  }))
];
// These proposed or independently approved conventions postdate the immutable historical receipts.
const postReceiptProposals = [
  'field-message-content',
  'field-guidance-tone',
  'interaction-drag-rotate',
  'interaction-flip-gesture',
  'interaction-interactive-mode',
  'interaction-pose-change',
  'animation-paused',
  // AmbientBackground v0.5 direction conventions (L23/L25/L26), approved after these receipts.
  'line-particle-direction',
  'square-particle-direction',
  'web-section-body-slot',
  'page-top-bar-slot',
  'top-bar-initial-background',
  'top-bar-content-width',
  'top-bar-mobile-navigation',
  'top-bar-end-mobile-placement',
  // Tabs and Carousel v0.2 conventions were approved after the historical receipts.
  'tab-list-full-width',
  'control-label-wrap',
  'carousel-track-layout',
  // Dialog header layout was approved later and is scoped to two content components.
  'dialog-header-layout',
  // Collapsible v0.5 conventions have their own delegated approval after the frozen receipts.
  'disclosure-presence',
  'disclosure-motion',
  'identity-image-source',
  'panel-accent-edge',
  // AttachmentField v0.1 conventions have their own approval record (docs/decisions/prop-naming-attachment-field-approval.json).
  'accepted-file-types',
  'max-file-bytes',
  'max-file-count',
  'files-rejected',
  // Panel and Tabs fill share one approved convention with its own approval record (docs/decisions/prop-naming-panel-tabs-fill-approval.json).
  'host-fill',
  // PhotoFrame fit adds one approved convention with its own approval record (docs/decisions/prop-naming-photo-frame-fit-approval.json).
  'image-fit',
  // PhotoFrame v0.6 separately approves placement for the existing native image caption.
  'image-caption-placement',
  // AttachmentField v0.2 adds its independently approved reset token after the frozen receipts.
  'transient-feedback-reset-key',
  // Text v0.3 and AlertDialog v0.2 record separately approved conventions after the frozen receipts.
  'single-line-text-truncation',
  'modal-action-pending',
  // Dialog v0.4 proposes two component-scoped concepts without global naming approval.
  'dialog-title-overflow',
  'dialog-action-placement',
  // StepMeter v0.1 step total: approved by its own receipt (docs/components/step-meter/v0.1/step-count-approval.json).
  'step-count',
  // DetailHeader v0.1 content conventions: approved by their own receipt (docs/components/detail-header/v0.1/prop-naming-approval.json).
  'content-metadata',
  'content-tags',
  'external-links',
  // Pagination v0.1 page conventions: approved by their own receipt (docs/components/pagination/v0.1/prop-naming-approval.json).
  'page-count',
  'page-href',
  // Embed v0.1 fallback convention: approved by its own receipt (docs/components/embed/v0.1/prop-naming-approval.json).
  'unavailable-content-fallback',
  // Scene titleVariant v0.2 convention: approved by its own receipt (docs/components/hero/v0.2/prop-naming-approval.json).
  'heading-title-variant',
  // NowCard v0.4 statusPresentation convention: approved by its own receipt (docs/components/now-card/v0.4/prop-naming-approval.json).
  'leading-status-presentation',
  // Grid v0.1 layout conventions: approved by their own receipt (docs/components/grid/v0.1/prop-naming-approval.json).
  'grid-columns',
  'layout-collapse-below',
  'grid-item-span',
  'grid-item-row-span',
  // HomeTemplate v0.3 has its own #641 naming approval.
  'isotipo-placement',
  // LiveBand v0.2 recording metadata has its own L14 naming receipt.
  'recording-thumbnail',
  'recording-duration-text',
  // SectionShell v0.2 adds height under its own receipt; it is not part of the v0.1 approval.
  'section-height',
  // NavList v0.4 adds the independently approved entry callback after the frozen receipts.
  'entry-action-select',
  // The Quorb changes have one separate owner receipt for five new naming conventions (S8, L2).
  'collapsed-state',
  'initial-uncontrolled-collapsed',
  'collapsed-change',
  'visually-hidden-list',
  'field-aside',
  // #710 approves the component props, not these two registry proposals.
  'visually-hidden-value',
  'ring-density',
  // #724 approves the ProgressBar and GaugeGroupRing props, not the global convention.
  'progress-fill-color',
  // #731 approves the Carousel options, not their global naming conventions.
  'scroll-track-edge-fade',
  'native-scrollbar-visibility',
  'scroll-track-coverflow',
  // #740 authorizes Flag's code, not a global naming convention.
  'flag-country-code',
  // #761 introduces the React 19 ref convention after the frozen receipts.
  'root-element-ref',
  // #776 introduced it as proposed; the owner approved it on 2026-12-09.
  'table-cell-vertical-alignment'
];
// These three immutable receipts predate whole-file predecessor pins. Their original
// content-hash and owner-decision tests below still apply; new receipts must pin exact bytes.
const legacyUnpinnedAmendments = new Set([
  'docs/decisions/prop-naming-web-section-approval.json',
  'docs/decisions/prop-naming-web-template-approval.json',
  'docs/decisions/prop-naming-content-description-approval.json'
]);
function beforePostChainAmendments(entry, receiptRoot, stopAtReference) {
  const visited = new Set();
  while (entry.approval?.reference.endsWith('.json') && !entry.approval.reference.startsWith('https://')) {
    const { reference, scope, contentHash } = entry.approval;
    // The delegated chain and its parallel NowCard branch are projected at individual test boundaries.
    if (
      reference === stopAtReference ||
      receiptChain.includes(relocatedReceiptPath(reference)) ||
      reference === parallelNowCardReceiptReference
    ) {
      break;
    }
    const receipt = JSON.parse(fs.readFileSync(evidencePath(receiptRoot, reference), 'utf8'));
    const amendments = receipt.semanticAmendments?.filter(
      (item) => item.id === entry.id || (item.previousId && receipt.entries.length === 1)
    );
    if (!amendments?.length) {
      break;
    }
    assert.equal(amendments.length, 1, reference);
    assert.ok(!visited.has(reference), `Cyclic amendment history: ${reference}`);
    visited.add(reference);
    assert.equal(receipt.kind, 'human-approval-record', reference);
    assert.equal(receipt.nativeReviewApproval, false, reference);
    const approved = receipt.entries.find((record) => record.scope === scope);
    assert.equal(approved?.contentHash, contentHash, reference);
    assert.equal(props.conventionHash(approved.convention), contentHash, reference);
    assert.equal(props.conventionHash(entry), contentHash, entry.id);

    const [amendment] = amendments;
    const { previousReference, previousContentHash } = amendment;
    const bytes = fs.readFileSync(evidencePath(receiptRoot, relocatedReceiptPath(previousReference)));
    const pin = receipt.priorReceipts?.find(({ path }) => path === previousReference);
    if (pin || !legacyUnpinnedAmendments.has(reference)) {
      assert.equal(pin?.wholeFileSHA256, digest(bytes), `Predecessor receipt bytes: ${previousReference}`);
    }
    const previousId = amendment.previousId ?? entry.id;
    const previous = JSON.parse(bytes).entries.find((record) => record.scope === `convention:${previousId}`);
    assert.equal(previous?.contentHash, previousContentHash, previousReference);
    assert.equal(props.conventionHash(previous.convention), previousContentHash, previousReference);
    if (!legacyUnpinnedAmendments.has(reference)) {
      assert.deepEqual(amendment.changedFields, props.conventionChanges(previous.convention, approved.convention));
    }

    const approval = { reference: previousReference, scope: previous.scope, contentHash: previousContentHash };
    if ([apiPoliciesLog, sizeScaleLog].includes(receipt.evidence?.channel)) {
      // #761 and #752 amend in place. Frozen registry digests also pin the approval key's position.
      entry = { ...entry, ...previous.convention, approval };
    } else if (entry.id === 'tooltip-content') {
      // Preserve the key order used by the frozen atom receipt projection.
      const { aliases, exceptions, ...convention } = previous.convention;
      entry = { ...convention, approval, aliases, exceptions, usages: entry.usages };
    } else {
      entry = { ...previous.convention, approval, usages: entry.usages };
    }
  }
  return entry;
}

function historicalRegistry(registry, reviewedUsages = postReceiptUsages, receiptRoot = root) {
  return beforeIndicatorConventions(registry)
    .filter(({ id }) => !postReceiptProposals.includes(id))
    .map((entry) => {
      const usages = entry.usages.filter(
        (usage) =>
          !reviewedUsages.some(
            (reviewed) =>
              reviewed.conventionId === entry.id && reviewed.source === `${usage.source.path}#${usage.source.symbol}`
          )
      );
      return beforePostChainAmendments({ ...entry, usages }, receiptRoot);
    });
}

test('Retired placement convention keeps its original approval without live usage', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const entry = registry.find(({ id }) => id === 'isotipo-placement');
  assert.ok(entry);
  const { approval, usages, ...convention } = entry;
  const reference = 'docs/decisions/home-template-prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const scope = 'convention:isotipo-placement';
  const contentHash = props.conventionHash(entry);
  assert.deepEqual(receipt.entries, [{ scope, contentHash, convention }]);
  assert.deepEqual(approval, { reference, scope, contentHash });
  assert.deepEqual(usages, []);
  assert.deepEqual(historicalRegistry([entry]), []);
});

test('AttachmentField resetKey binds its approved convention and every reviewed source revision', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const entry = registry.find(({ id }) => id === 'transient-feedback-reset-key');
  assert.ok(entry, 'The approved resetKey convention must be registered');
  const reference = 'docs/decisions/prop-naming-attachment-field-reset-key-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'owner-choice');
  for (const [quote, locator] of [
    ['Apruebo todo (recomendado)', 'odd/tasks/attachment-field-reset-key.md L2'],
    ['Apruebo con las recomendaciones', 'odd/tasks/attachment-field-reset-key.md L3']
  ]) {
    assert.ok(
      receipt.evidence.userStatements.some(
        ({ quote: actual, provenance }) =>
          actual === quote && provenance.includes(locator) && provenance.includes('2026-11-20')
      )
    );
  }
  const amendment = fs.readFileSync(
    resolve(root, 'docs/components/attachment-field/v0.2/reset-key-amendment.md'),
    'utf8'
  );
  // The hash definition line quotes the heading too, so slice from the heading line itself.
  const heading = amendment.indexOf('\n## 1. What changes') + 1;
  assert.notEqual(heading, 0);
  assert.equal(
    digest(amendment.slice(heading)),
    'sha256:3d83fc4b53f8617a54c7c4de89306e3d6153157fe30fcce766991c82700a1263'
  );
  const { approval, usages, ...convention } = entry;
  assert.deepEqual(convention, {
    id: 'transient-feedback-reset-key',
    name: 'resetKey',
    meaning:
      'Consumer token changes reset component-defined transient feedback without changing its value or remounting.',
    whenToUse: 'Use declaratively when a consumer needs to reset transient feedback.',
    avoid: 'List resets, React identity keys and callbacks.',
    status: 'approved',
    aliases: [],
    exceptions: []
  });
  const contentHash = props.conventionHash(entry);
  assert.deepEqual(approval, { reference, scope: 'convention:transient-feedback-reset-key', contentHash });
  assert.deepEqual(receipt.entries, [{ scope: approval.scope, contentHash, convention }]);
  const path = 'packages/ui/src/molecules/attachment-field/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  assert.deepEqual(usages, [
    {
      component: 'AttachmentField',
      type: 'string | number (optional)',
      status: 'existing',
      source: { path, symbol: 'AttachmentFieldProps', revision }
    }
  ]);
  const reviewed = registry.flatMap(({ id, usages: observations }) =>
    observations.filter(({ source }) => source.path === path).map(({ source }) => ({ id, source }))
  );
  assert.deepEqual(reviewed.map(({ id }) => id).sort(), [
    'accepted-file-types',
    'accessible-name',
    'files-rejected',
    'initial-uncontrolled-value',
    'interactive-value-change',
    'localized-messages',
    'max-file-bytes',
    'max-file-count',
    'primary-value',
    'transient-feedback-reset-key'
  ]);
  for (const { source } of reviewed) {
    assert.deepEqual(source, { path, symbol: 'AttachmentFieldProps', revision });
  }
  assert.deepEqual(historicalRegistry([entry]), []);
  validate(registry);
  const changed = structuredClone(registry);
  changed.find(({ id }) => id === entry.id).meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
});

test('Dialog placement and body padding bind the delegated naming approval and reviewed source', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/dialog/v0.2/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const sourcePath = 'packages/ui/src/molecules/dialog/types.ts';
  const source = {
    path: sourcePath,
    symbol: 'DialogContentProps',
    revision: digest(fs.readFileSync(resolve(root, sourcePath)))
  };
  assert.equal(receipt.nativeReviewApproval, false);
  for (const prior of receipt.priorReceipts) {
    assert.equal(prior.wholeFileSHA256, digest(fs.readFileSync(resolve(root, relocatedReceiptPath(prior.path)))));
  }
  for (const id of ['portal-container', 'dialog-overlay-scope', 'inner-padding']) {
    const entry = registry.find((item) => item.id === id);
    assert.deepEqual(entry.usages.find((usage) => usage.component === 'DialogContent').source, source);
  }
  for (const id of ['dialog-overlay-scope', 'inner-padding']) {
    const current = registry.find((item) => item.id === id);
    const previous = receipt.entries.find((item) => item.scope === `convention:${id}`);
    const entry =
      id === 'dialog-overlay-scope'
        ? {
            ...current,
            ...previous.convention,
            approval: { reference, scope: previous.scope, contentHash: previous.contentHash }
          }
        : current;
    const { approval: binding, usages, ...convention } = entry;
    const contentHash = props.conventionHash(entry);
    assert.deepEqual(binding, { reference, scope: `convention:${id}`, contentHash });
    assert.deepEqual(previous, { scope: binding.scope, contentHash, convention });
  }
  const padding = registry.find(({ id }) => id === 'inner-padding');
  const exception = padding.exceptions.find(
    (item) => item.scope === 'DialogContent' && item.propName === 'bodyPadding'
  );
  const { approval: binding, ...payload } = exception;
  assert.deepEqual(binding, {
    reference,
    scope: 'exception:inner-padding:DialogContent:bodyPadding',
    contentHash: props.exceptionHash(exception)
  });
  assert.deepEqual(
    receipt.entries.find((item) => item.scope === binding.scope),
    {
      scope: binding.scope,
      contentHash: binding.contentHash,
      exception: payload,
      // The earlier receipt remains pinned to the reviewed source at the time of its approval.
      source: { ...source, revision: 'sha256:cd7acbf2d79d113bec8e1b9d8acfb40af210618b0eea11b0192b98466ffe3e27' }
    }
  );
  validate(registry);
});

test('AlertDialog placement and pending bind the forwarded owner choices and preserve Dialog naming history', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/alert-dialog/v0.2/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const previousPath = 'docs/components/dialog/v0.2/prop-naming-approval.json';
  const previous = JSON.parse(fs.readFileSync(resolve(root, previousPath), 'utf8')).entries.find(
    ({ scope }) => scope === 'convention:dialog-overlay-scope'
  );
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(receipt.evidence.date, '2026-11-23');
  assert.ok(receipt.evidence.userStatements.some(({ quote }) => quote === 'Enmendar el texto (Recomendado)'));
  assert.ok(
    receipt.evidence.userStatements.some(
      ({ quote }) => quote === 'Incluye aprobar las convenciones nuevas que el plan propone (modal-action-pending)'
    )
  );
  assert.deepEqual(receipt.priorReceipts, [
    { path: previousPath, wholeFileSHA256: digest(fs.readFileSync(resolve(root, previousPath))) }
  ]);
  assert.equal(receipt.semanticAmendments[0].previousContentHash, previous.contentHash);
  assert.equal(props.conventionHash(previous.convention), previous.contentHash);
  const placement = registry.find(({ id }) => id === 'dialog-overlay-scope');
  const pending = registry.find(({ id }) => id === 'modal-action-pending');
  for (const entry of [placement, pending]) {
    const { approval, usages, ...convention } = entry;
    const contentHash = props.conventionHash(entry);
    assert.deepEqual(approval, { reference, scope: `convention:${entry.id}`, contentHash });
    assert.deepEqual(
      receipt.entries.find(({ scope }) => scope === approval.scope),
      { scope: approval.scope, contentHash, convention }
    );
  }
  const { approval: _approval, usages: _usages, ...convention } = placement;
  assert.deepEqual(
    { ...convention, meaning: previous.convention.meaning, whenToUse: previous.convention.whenToUse },
    previous.convention
  );
  assert.equal(convention.meaning, 'The layout boundary of a Dialog or AlertDialog modal overlay grid.');
  assert.equal(
    convention.whenToUse,
    'Choose viewport or container layout for the Dialog or AlertDialog overlay, independently of the portal mount target.'
  );
  const path = 'packages/ui/src/molecules/alert-dialog/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  for (const id of ['portal-container', 'dialog-overlay-scope']) {
    assert.deepEqual(
      registry.find((entry) => entry.id === id).usages.find(({ component }) => component === 'AlertDialogContent')
        .source,
      { path, symbol: 'AlertDialogContentProps', revision }
    );
  }
  assert.deepEqual(pending.usages, [
    {
      component: 'AlertDialog',
      type: 'boolean (optional; default false)',
      status: 'existing',
      source: { path, symbol: 'AlertDialogProps', revision }
    },
    {
      component: 'Dialog',
      type: 'boolean (optional; default false)',
      status: 'existing',
      source: {
        path: 'packages/ui/src/molecules/dialog/types.ts',
        symbol: 'DialogProps',
        revision: digest(fs.readFileSync(resolve(root, 'packages/ui/src/molecules/dialog/types.ts')))
      }
    }
  ]);
  for (const entry of registry) {
    for (const usage of entry.usages.filter((item) =>
      [path, 'packages/ui/src/molecules/dialog/types.ts'].includes(item.source.path)
    )) {
      assert.equal(usage.source.revision, digest(fs.readFileSync(resolve(root, usage.source.path))));
    }
  }
  validate(registry);
});

test('Dialog header layout binds the scoped owner decision and both reviewed sources', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/dialog/v0.2/header-layout-prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  for (const quote of [
    'headerLayout="inline"|"stacked" (Recommended)',
    'En la primera línea, junto al título (Recommended)',
    'Agregar la prop también a AlertDialog',
    'Sí, hasta el merge (Recommended)'
  ]) {
    assert.ok(receipt.evidence.userStatements.some((statement) => statement.quote === quote));
  }
  const prior = receipt.priorReceipts[0];
  assert.equal(prior.path, 'docs/components/dialog/v0.2/prop-naming-approval.json');
  assert.equal(prior.wholeFileSHA256, digest(fs.readFileSync(resolve(root, prior.path))));
  const amendment = receipt.evidence.amendment;
  assert.equal(amendment.wholeFileSHA256, digest(fs.readFileSync(resolve(root, amendment.path))));

  const entry = registry.find(({ id }) => id === 'dialog-header-layout');
  assert.equal(entry.name, 'headerLayout');
  assert.equal(entry.status, 'approved');
  const { approval, usages, ...convention } = entry;
  const contentHash = props.conventionHash(entry);
  assert.deepEqual(approval, { reference, scope: 'convention:dialog-header-layout', contentHash });
  assert.deepEqual(receipt.entries, [{ scope: approval.scope, contentHash, convention }]);
  assert.deepEqual(usages, [
    {
      component: 'DialogContent',
      type: "'inline' | 'stacked' (default inline)",
      status: 'existing',
      source: {
        path: 'packages/ui/src/molecules/dialog/types.ts',
        symbol: 'DialogContentProps',
        revision: digest(fs.readFileSync(resolve(root, 'packages/ui/src/molecules/dialog/types.ts')))
      }
    },
    {
      component: 'AlertDialogContent',
      type: "'inline' | 'stacked' (default stacked)",
      status: 'existing',
      source: {
        path: 'packages/ui/src/molecules/alert-dialog/types.ts',
        symbol: 'AlertDialogContentProps',
        revision: digest(fs.readFileSync(resolve(root, 'packages/ui/src/molecules/alert-dialog/types.ts')))
      }
    }
  ]);
  assert.deepEqual(historicalRegistry([entry]), []);
  for (const { source } of registry.flatMap((item) => item.usages)) {
    if (usages.some((usage) => usage.source.path === source.path)) {
      assert.equal(source.revision, digest(fs.readFileSync(resolve(root, source.path))));
    }
  }
  validate(registry);
  const changed = structuredClone(registry);
  changed.find(({ id }) => id === entry.id).meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
});

test('Tabs layout conventions bind the owner choices, scoped receipt and reviewed source', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/tabs/v0.2/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.ok(
    receipt.evidence.userStatements.some(
      ({ quote, provenance }) => quote === 'Aprobar las cuatro' && provenance.includes('L5')
    )
  );
  assert.ok(
    receipt.evidence.userStatements.some(
      ({ quote, provenance }) => quote === 'Aprobar e implementar' && provenance.includes('L1')
    )
  );
  const sourcePath = 'packages/ui/src/molecules/tabs/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, sourcePath)));
  for (const [id, name] of [
    ['tab-list-full-width', 'fullWidth'],
    ['control-label-wrap', 'labelWrap']
  ]) {
    const entry = registry.find((item) => item.id === id);
    assert.ok(entry, id);
    assert.equal(entry.name, name);
    assert.equal(entry.status, 'approved');
    const { approval, usages, ...convention } = entry;
    const hash = props.conventionHash(entry);
    assert.deepEqual(approval, { reference, scope: `convention:${id}`, contentHash: hash });
    assert.deepEqual(
      receipt.entries.find(({ scope }) => scope === `convention:${id}`),
      {
        scope: `convention:${id}`,
        contentHash: hash,
        convention
      }
    );
    assert.deepEqual(
      usages.filter(({ component }) => component === 'Tabs'),
      [
        {
          component: 'Tabs',
          type: 'boolean (default false; segmented only)',
          status: 'existing',
          source: { path: sourcePath, symbol: 'TabsProps', revision }
        }
      ]
    );
    if (id === 'control-label-wrap') {
      const buttonPath = 'packages/ui/src/atoms/button/types.ts';
      assert.deepEqual(
        usages.filter(({ component }) => component === 'Button'),
        [
          {
            component: 'Button',
            type: 'boolean (default false; plain text and compatible slotted links)',
            status: 'existing',
            source: {
              path: buttonPath,
              symbol: 'ButtonProps',
              revision: digest(fs.readFileSync(resolve(root, buttonPath)))
            }
          }
        ]
      );
    }
    assert.deepEqual(historicalRegistry([entry]), []);
  }
});

test('Carousel track layout binds the owner choices, scoped receipt and every reviewed source', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const previousReference = 'docs/components/carousel/v0.2/prop-naming-approval.json';
  const previousBytes = fs.readFileSync(resolve(root, previousReference), 'utf8');
  const previousReceipt = JSON.parse(previousBytes);
  assert.equal(previousReceipt.kind, 'human-approval-record');
  assert.equal(previousReceipt.nativeReviewApproval, false);
  for (const [quote, locator] of [
    ['Aprobar las cuatro', 'nexo-adoption-m1-specs.md#log L5'],
    ['No, union inline en la prop', 'carousel-full-width-track.md#log L1'],
    ['Aprobar e implementar', 'carousel-full-width-track.md#log L1']
  ]) {
    assert.ok(
      previousReceipt.evidence.userStatements.some((item) => item.quote === quote && item.provenance.includes(locator))
    );
  }
  const path = 'packages/ui/src/molecules/carousel/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const entry = registry.find(({ id }) => id === 'carousel-track-layout');
  assert.equal(entry.name, 'trackLayout');
  assert.equal(entry.status, 'approved');
  assert.equal(
    entry.whenToUse,
    'Choose a padded default track, a full-width track with a visually hidden scrollbar, or a centered multi-item rail, while retaining native scrolling.'
  );
  const { approval, usages, ...convention } = entry;
  const contentHash = props.conventionHash(entry);
  const reference = 'docs/components/carousel/v0.5/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const [previous] = previousReceipt.entries;
  assert.equal(props.conventionHash(previous.convention), previous.contentHash);
  assert.deepEqual({ ...convention, whenToUse: previous.convention.whenToUse }, previous.convention);
  assert.equal(receipt.nativeReviewApproval, false);
  assert.ok(
    receipt.evidence.userStatements.some(
      ({ quote, provenance }) =>
        quote === 'Aprobar, sin token nuevo en #618' && provenance.includes('website-backlog-v2.md#log L14')
    )
  );
  assert.deepEqual(receipt.priorReceipts, [{ path: previousReference, wholeFileSHA256: digest(previousBytes) }]);
  assert.deepEqual(receipt.semanticAmendments, [
    { id: entry.id, previousReference, previousContentHash: previous.contentHash, changedFields: ['whenToUse'] }
  ]);
  assert.deepEqual(approval, { reference, scope: 'convention:carousel-track-layout', contentHash });
  assert.deepEqual(receipt.entries, [{ scope: approval.scope, contentHash, convention }]);
  const expectedUsage = (type) => ({
    component: 'Carousel',
    type,
    status: 'existing',
    source: { path, symbol: 'CarouselProps', revision }
  });
  assert.deepEqual(usages, [expectedUsage("'default' | 'full-width' | 'rail' (default 'default')")]);
  const action = registry.find(({ id }) => id === 'trailing-actions');
  assert.deepEqual(
    action.usages.filter(({ component }) => component === 'Carousel'),
    [expectedUsage('ReactElement | null | false (optional; one named Link or Button)')]
  );
  const visual = registry.find(({ id }) => id === 'visual-treatment');
  assert.deepEqual(
    visual.usages.filter(({ component }) => component === 'Carousel'),
    [
      expectedUsage(
        "'default' | 'current-emphasis' (default 'default'); current-emphasis applies to 'default' and 'rail' tracks, resolves to 'default' on 'full-width'"
      )
    ]
  );
  const railProposals = [
    ['scroll-track-edge-fade', 'fadeEdges'],
    ['native-scrollbar-visibility', 'hideScrollbar'],
    ['scroll-track-coverflow', 'coverflow']
  ].map(([id, name]) => {
    const proposal = registry.find((item) => item.id === id);
    assert.ok(proposal, id);
    assert.equal(proposal.name, name);
    assert.equal(proposal.status, 'proposed');
    assert.equal(proposal.approval, null);
    assert.deepEqual(proposal.aliases, []);
    assert.deepEqual(proposal.exceptions, []);
    assert.deepEqual(proposal.usages, [expectedUsage('boolean (optional; default false; rail only)')]);
    return proposal;
  });
  assert.deepEqual(historicalRegistry([entry, ...railProposals]), []);
  const own = registry.flatMap((item) => item.usages.filter((usage) => usage.source.path === path));
  assert.equal(own.length, 14);
  for (const usage of own) {
    assert.equal(usage.source.revision, revision);
    assert.ok(['CarouselProps', 'CarouselItem'].includes(usage.source.symbol));
  }
  validate(registry);
});

test('SelectTile text-only reuses visual-treatment and refreshes all reviewed source revisions', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const path = 'packages/ui/src/molecules/select-tile/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const entry = registry.find(({ id }) => id === 'visual-treatment');
  assert.equal(entry.name, 'variant');
  assert.equal(entry.status, 'approved');
  assert.equal(entry.approval.contentHash, props.conventionHash(entry));
  assert.deepEqual(
    entry.usages.filter(({ component }) => component === 'SelectTile'),
    [
      {
        component: 'SelectTile',
        type: "'default' | 'text-only' (single); 'default' (multiple)",
        status: 'existing',
        source: { path, symbol: 'SelectTileProps', revision }
      }
    ]
  );
  const own = registry.flatMap((item) => item.usages.filter((usage) => usage.source.path === path));
  assert.equal(own.length, 14);
  for (const usage of own) {
    assert.equal(usage.source.revision, revision);
    assert.ok(['SelectTileProps', 'SelectTileOption'].includes(usage.source.symbol));
  }
  validate(registry);
});

test('Field trailing choice updates only the approved layout usage and all reviewed Field revisions', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const sourcePath = 'packages/ui/src/molecules/field/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, sourcePath)));
  const layout = registry.find(({ id }) => id === 'label-layout');
  assert.equal(layout.name, 'layout');
  assert.equal(layout.status, 'approved');
  assert.equal(layout.approval.reference, 'docs/decisions/prop-naming-molecule-specs-approval.json');
  assert.equal(layout.approval.contentHash, props.conventionHash(layout));
  assert.deepEqual(
    layout.usages.filter(({ component }) => component === 'Field'),
    [
      {
        component: 'Field',
        type: "FieldLayout = 'stacked' | 'choice' | 'choice-trailing'",
        status: 'existing',
        source: { path: sourcePath, symbol: 'FieldProps', revision }
      }
    ]
  );
  const usages = registry.flatMap((entry) =>
    entry.usages.filter((usage) => usage.source.path === sourcePath).map((usage) => ({ id: entry.id, usage }))
  );
  assert.deepEqual(usages.map(({ id }) => id).sort(), [
    'accessible-name',
    'character-counter',
    'field-aside',
    'field-error',
    'field-guidance-tone',
    'field-hint',
    'label-layout',
    'value-readout',
    'visually-hidden-label'
  ]);
  for (const { usage } of usages) {
    assert.deepEqual(usage.source, { path: sourcePath, symbol: 'FieldProps', revision });
    assert.equal(usage.status, 'existing');
  }
  assert.equal(registry.find(({ id }) => id === 'field-guidance-tone').status, 'proposed');
  validate(registry);
});

test('ShortcutRecorder records only its reviewed usages under existing conventions', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const path = 'packages/ui/src/molecules/shortcut-recorder/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const usages = registry
    .flatMap(({ id, name, usages }) =>
      usages
        .filter((usage) => usage.component === 'ShortcutRecorder' || usage.source.path === path)
        .map((usage) => [id, name, usage])
    )
    .sort(([a], [b]) => a.localeCompare(b));
  const usage = (type) => ({
    component: 'ShortcutRecorder',
    type,
    status: 'existing',
    source: { path, symbol: 'ShortcutRecorderProps', revision }
  });
  assert.deepEqual(usages, [
    ['field-error', 'error', usage('string')],
    ['initial-uncontrolled-value', 'defaultValue', usage('ShortcutRecorderValue | null')],
    ['interactive-value-change', 'onValueChange', usage('(value: ShortcutRecorderValue | null) => void')],
    ['localized-messages', 'messages', usage('Partial<ShortcutRecorderMessages>')],
    ['preset-dimensions', 'size', usage("'sm' | 'md' (default md)")],
    ['primary-value', 'value', usage('ShortcutRecorderValue | null')]
  ]);
  validate(registry);
});

test('Table alignment is owner-approved and Kbd size reuses the approved dimension convention (#776)', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const alignment = registry.find(({ id }) => id === 'table-cell-vertical-alignment');
  const table = 'packages/ui/src/molecules/table/types.ts';
  const reference = 'docs/decisions/prop-naming-vertical-align-776-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  assert.equal(alignment.name, 'verticalAlign');
  assert.equal(alignment.status, 'approved');
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar verticalAlign (recomendado)');
  assert.deepEqual(receipt.previouslyProposedNowApproved, ['table-cell-vertical-alignment']);
  const scope = 'convention:table-cell-vertical-alignment';
  const contentHash = props.conventionHash(alignment);
  assert.deepEqual(alignment.approval, { reference, scope, contentHash });
  const { approval, usages, ...convention } = alignment;
  assert.deepEqual(receipt.entries, [{ scope, contentHash, convention }]);
  assert.deepEqual(alignment.usages, [
    {
      component: 'Table',
      type: "'top' | 'center' (TableProps defaults to top; TableColumn inherits the table value)",
      status: 'existing',
      source: { path: table, symbol: 'TableProps', revision: digest(fs.readFileSync(resolve(root, table))) }
    }
  ]);
  const size = registry.find(({ id }) => id === 'preset-dimensions');
  const kbd = 'packages/ui/src/atoms/kbd/types.ts';
  assert.equal(size.status, 'approved');
  assert.deepEqual(
    size.usages.find(({ component }) => component === 'Kbd'),
    {
      component: 'Kbd',
      type: "'sm' | 'md' (default md)",
      status: 'existing',
      source: { path: kbd, symbol: 'KbdProps', revision: digest(fs.readFileSync(resolve(root, kbd))) }
    }
  );
});

test('PageHeader binds its scoped leading-action exception, lede usage and reviewed source', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/page-header/v0.2/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  for (const [quote, locator] of [
    ['lede', 'nexo-adoption-m1-specs.md L5'],
    ['Aprobar leadingAction', 'nexo-adoption-m1-specs.md L5'],
    ['Aprobar e implementar', 'page-header-leading-action.md L1']
  ]) {
    assert.ok(
      receipt.evidence.userStatements.some((item) => item.quote === quote && item.provenance.includes(locator))
    );
  }
  const path = 'packages/ui/src/molecules/page-header/types.ts';
  const source = { path, symbol: 'PageHeaderProps', revision: digest(fs.readFileSync(resolve(root, path))) };
  const entry = registry.find(({ id }) => id === 'trailing-actions');
  const exception = entry.exceptions.find((item) => item.scope === 'PageHeader' && item.propName === 'leadingAction');
  assert.deepEqual(exception.approval, {
    reference,
    scope: 'exception:trailing-actions:PageHeader:leadingAction',
    contentHash: props.exceptionHash(exception)
  });
  const { approval: _exceptionApproval, ...exceptionPayload } = exception;
  assert.deepEqual(receipt.entries[1], {
    scope: exception.approval.scope,
    contentHash: props.exceptionHash(exception),
    exception: exceptionPayload,
    // The immutable receipt records the source reviewed at approval, not later working-tree revisions.
    source: { ...source, revision: 'sha256:efd948e4151568a21c5487e72c4f79b3bb3d56bcd91a39d2948717da6dca9d24' }
  });
  const { approval, usages, ...convention } = entry;
  assert.deepEqual(approval, {
    reference,
    scope: 'convention:trailing-actions',
    contentHash: props.conventionHash(entry)
  });
  assert.deepEqual(receipt.entries[0], { scope: approval.scope, contentHash: approval.contentHash, convention });
  assert.equal(usages.filter((usage) => usage.component === 'PageHeader').length, 1);
  const prior = receipt.priorReceipts[0];
  assert.equal(prior.wholeFileSHA256, digest(fs.readFileSync(resolve(root, prior.path))));
  const previous = JSON.parse(fs.readFileSync(resolve(root, prior.path), 'utf8')).entries.find(
    (item) => item.scope === approval.scope
  );
  assert.equal(receipt.semanticAmendments[0].previousContentHash, previous.contentHash);
  assert.equal(props.conventionHash(previous.convention), previous.contentHash);
  assert.deepEqual({ ...convention, exceptions: [] }, previous.convention);
  const expectedIds = ['heading-title', 'heading-eyebrow', 'heading-level', 'trailing-actions', 'section-lede'];
  const own = registry.flatMap((item) =>
    item.usages.filter((usage) => usage.source.path === path).map((usage) => ({ id: item.id, usage }))
  );
  assert.deepEqual(own.map(({ id }) => id).sort(), [...expectedIds].sort());
  for (const { usage } of own) {
    assert.deepEqual(usage.source, source);
    assert.equal(usage.status, 'existing');
  }
  const lede = registry.find(({ id }) => id === 'section-lede');
  assert.equal(lede.approval.reference, 'docs/decisions/prop-naming-molecule-specs-approval.json');
  assert.equal(lede.approval.contentHash, props.conventionHash(lede));
  assert.equal(lede.usages.find((usage) => usage.component === 'PageHeader').type, 'string');
  validate(registry);
  const changed = structuredClone(registry);
  changed.find(({ id }) => id === entry.id).exceptions[0].reason += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
});

test('WebTemplate conventions bind the delegated approval and reviewed usage', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/decisions/prop-naming-web-template-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  assert.ok(
    receipt.evidence.userStatements.some(
      ({ quote, provenance }) => quote.includes('aplica las propuestas por defecto') && provenance.includes('L23')
    )
  );
  for (const name of ['topBar', 'content', 'footer']) {
    const entry = registry.find((item) => item.name === name);
    const usage = entry.usages.find((item) => item.component === 'WebTemplate');
    assert.equal(usage.source.revision, digest(fs.readFileSync(resolve(root, usage.source.path))));
    const approved = receipt.entries.find((item) => item.scope === `convention:${entry.id}`);
    assert.equal(approved?.contentHash, props.conventionHash(entry));
    assert.equal(entry.approval.reference, reference);
  }
});

test('WebSection slot conventions bind the delegated approval and reviewed usage', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/decisions/prop-naming-web-section-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  assert.ok(
    receipt.evidence.userStatements.some(
      ({ quote, provenance }) => quote.includes('aplica las propuestas por defecto') && provenance.includes('L23')
    )
  );
  for (const name of ['header', 'media', 'body', 'actions', 'social']) {
    const entry = registry.find((item) => item.name === name);
    assert.ok(entry, name);
    const usage = entry.usages.find((item) => item.component === 'WebSection');
    assert.ok(usage, name);
    assert.equal(usage.source.path, 'packages/ui/src/organisms/web-section/types.ts');
    assert.equal(usage.source.revision, digest(fs.readFileSync(resolve(root, usage.source.path))));
    const approved = receipt.entries.find((item) => item.scope === `convention:${entry.id}`);
    if (name === 'actions') {
      // PageHeader's later scoped exception changes only exceptions; retain the WebSection pre-image.
      const laterReference = 'docs/components/page-header/v0.2/prop-naming-approval.json';
      const later = JSON.parse(fs.readFileSync(resolve(root, laterReference), 'utf8'));
      const amendment = later.semanticAmendments.find((item) => item.id === entry.id);
      assert.equal(amendment.previousReference, reference);
      assert.equal(amendment.previousContentHash, approved.contentHash);
      assert.equal(props.conventionHash(approved.convention), approved.contentHash);
      const { approval: _approval, usages: _usages, ...current } = entry;
      assert.deepEqual({ ...current, exceptions: [] }, approved.convention);
      assert.equal(entry.approval.reference, laterReference);
    } else {
      assert.equal(approved?.contentHash, props.conventionHash(entry));
      assert.equal(entry.approval.reference, reference);
    }
  }
});

test('content description binds the owner decision and preserves dialog usage history', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const entry = registry.find(({ id }) => id === 'content-description');
  const reference = 'docs/decisions/prop-naming-content-description-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const previous = JSON.parse(fs.readFileSync(resolve(root, receipt.semanticAmendments[0].previousReference), 'utf8'));
  const old = previous.entries.find(({ scope }) => scope === 'convention:dialog-description');
  const { approval, usages, ...convention } = entry;
  assert.equal(old.contentHash, receipt.semanticAmendments[0].previousContentHash);
  assert.equal(props.conventionHash(old.convention), old.contentHash);
  assert.deepEqual(receipt.entries, [
    { scope: 'convention:content-description', contentHash: props.conventionHash(entry), convention }
  ]);
  assert.deepEqual(approval, {
    reference,
    scope: receipt.entries[0].scope,
    contentHash: receipt.entries[0].contentHash
  });
  assert.ok(
    receipt.evidence.userStatements.some(({ quote }) => quote === 'Unificar en un concepto general (recomendado)')
  );
  assert.deepEqual(
    usages.map(({ component }) => component),
    ['AlertDialogContent', 'DialogContent', 'ArticleFeature', 'EmptyState']
  );
});

test('post-receipt usages exist with valid source evidence', () => {
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  for (const reviewed of postReceiptUsages) {
    const current = actual.find(({ id }) => id === reviewed.conventionId);
    assert.ok(current, reviewed.conventionId);
    const matching = current.usages.filter(
      (usage) => `${usage.source.path}#${usage.source.symbol}` === reviewed.source
    );
    assert.equal(matching.length, 1, reviewed.source);
    assert.ok(fs.statSync(resolve(root, matching[0].source.path)).isFile());
    assert.equal(matching[0].source.revision, digest(fs.readFileSync(resolve(root, matching[0].source.path))));
    if (postReceiptProposals.includes(current.id)) {
      assert.deepEqual(historicalRegistry([current], [reviewed]), []);
      continue;
    }
    const filtered = historicalRegistry([current], [reviewed])[0].usages;
    assert.ok(
      filtered.every((usage) => `${usage.source.path}#${usage.source.symbol}` !== reviewed.source),
      reviewed.source
    );
    assert.deepEqual(
      filtered,
      current.usages.filter((usage) => usage !== matching[0])
    );
  }
});
test('Hero binds both approved scene conventions and its reviewed usages', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const plan = fs.readFileSync(resolve(root, 'docs/components/hero/v0.1/implementation-plan.md'), 'utf8');
  assert.equal(digest(plan), 'sha256:11906914c6cc8b6f5eddade2a14a3f3415061727408e4e03c34e09901de8eb82');
  const proposals = [...plan.split('## 5. Naming proposals')[1].matchAll(/```json\n([\s\S]*?)\n```/g)].map((m) =>
    JSON.parse(m[1])
  );
  const path = 'packages/ui/src/organisms/hero/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  for (const proposal of proposals) {
    const current = registry.find(({ id }) => id === proposal.id);
    const entry = historicalRegistry(
      [current],
      postReceiptUsages.filter(({ source }) => source.includes('web-section/types.ts'))
    )[0];
    assert.ok(entry, proposal.id);
    const reference = `docs/components/hero/v0.1/prop-naming-approval-${proposal.id}.json`;
    const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
    const { approval, usages, ...convention } = entry;
    const { approval: _pending, usages: _empty, ...proposed } = proposal;
    assert.deepEqual(convention, { ...proposed, status: 'approved' });
    assert.equal(receipt.evidence.ownerChoice, 'Aprobar plan y gates (Recomendado)');
    assert.deepEqual(receipt.entries, [
      { scope: `convention:${entry.id}`, contentHash: props.conventionHash(entry), convention }
    ]);
    assert.deepEqual(approval, {
      reference,
      scope: receipt.entries[0].scope,
      contentHash: receipt.entries[0].contentHash
    });
    // Closing is a later approved consumer of scene-media; Hero still records exactly one usage per convention.
    assert.equal(usages.filter((usage) => usage.component === 'Hero').length, 1);
    for (const prior of receipt.priorReceipts) {
      assert.equal(prior.wholeFileSHA256, digest(fs.readFileSync(resolve(root, prior.path))));
    }
  }
  for (const id of [
    'scene-media',
    'scene-social',
    'heading-title',
    'heading-level',
    'heading-eyebrow',
    'trailing-text-accent',
    'section-lede'
  ]) {
    const usages = registry.find((entry) => entry.id === id).usages.filter((usage) => usage.component === 'Hero');
    assert.equal(usages.length, 1, id);
    assert.equal(usages[0].status, 'existing');
    assert.deepEqual(usages[0].source, { path, symbol: 'HeroProps', revision });
  }
  validate(registry);
  for (const id of ['scene-media', 'scene-social']) {
    const changed = structuredClone(registry);
    changed.find((entry) => entry.id === id).meaning += ' Changed.';
    assert.throws(() => validate(changed), /approval/i);
  }
});

test('Popover binds the approved close auto-focus convention and reviewed usage', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/popover/v0.1/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const current = registry.find(({ id }) => id === 'close-auto-focus');
  const [entry] = historicalRegistry([current], [dialogCloseAutoFocusUsage]);
  const { approval, usages, ...convention } = entry;
  assert.equal(receipt.evidence.ownerChoice, 'Enmienda acotada de Popover: exponer onCloseAutoFocus (Recomendado)');
  assert.deepEqual(receipt.entries, [
    { scope: 'convention:close-auto-focus', contentHash: props.conventionHash(entry), convention }
  ]);
  assert.deepEqual(approval, {
    reference,
    scope: receipt.entries[0].scope,
    contentHash: receipt.entries[0].contentHash
  });
  const path = 'packages/ui/src/molecules/popover/types.ts';
  assert.deepEqual(usages, [
    {
      component: 'PopoverContent',
      type: '(event: Event) => void',
      status: 'existing',
      source: { path, symbol: 'PopoverContentProps', revision: digest(fs.readFileSync(resolve(root, path))) }
    }
  ]);
  for (const prior of receipt.priorReceipts) {
    assert.equal(prior.wholeFileSHA256, digest(fs.readFileSync(resolve(root, prior.path))));
  }
  validate(registry);
});

test('DialogContent binds the narrow close auto-focus amendment without rewriting Popover history', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/top-bar/v0.4/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar todos, con los nombres');
  assert.equal(receipt.evidence.channel, 'odd/tasks/website-backlog-v2.md#log');
  const [prior] = receipt.priorReceipts;
  assert.equal(prior.path, 'docs/components/popover/v0.1/prop-naming-approval.json');
  assert.equal(prior.wholeFileSHA256, digest(fs.readFileSync(resolve(root, prior.path))));
  const previous = JSON.parse(fs.readFileSync(resolve(root, prior.path), 'utf8')).entries[0];
  assert.deepEqual(receipt.semanticAmendments, [
    {
      id: 'close-auto-focus',
      previousReference: prior.path,
      previousContentHash: previous.contentHash,
      changedFields: ['meaning', 'whenToUse', 'avoid']
    }
  ]);
  const entry = registry.find(({ id }) => id === 'close-auto-focus');
  const { approval, usages, ...convention } = entry;
  const scope = 'convention:close-auto-focus';
  const contentHash = props.conventionHash(entry);
  assert.deepEqual(approval, { reference, scope, contentHash });
  assert.deepEqual(
    receipt.entries.find((binding) => binding.scope === scope),
    { scope, contentHash, convention }
  );
  const [path, symbol] = dialogCloseAutoFocusUsage.source.split('#');
  assert.deepEqual(
    usages.filter(({ component }) => component !== 'PopoverContent'),
    [
      {
        component: 'DialogContent',
        type: '(event: Event) => void',
        status: 'existing',
        source: { path, symbol, revision: digest(fs.readFileSync(resolve(root, path))) }
      }
    ]
  );
  const changed = structuredClone(registry);
  changed.find(({ id }) => id === entry.id).meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
  validate(registry);
});

test('GaugeGroup binds the widened decorative amendment without rewriting Divider history', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/gauge-group/v0.5/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.evidence.ownerChoice, 'decorative, ampliando la convención (recomendado)');
  assert.equal(receipt.evidence.channel, 'odd/tasks/gaugegroup-decorative-746.md#log');
  const [prior] = receipt.priorReceipts;
  assert.equal(prior.path, 'docs/decisions/prop-naming-molecule-specs-approval.json');
  assert.equal(prior.wholeFileSHA256, digest(fs.readFileSync(resolve(root, prior.path))));
  const previous = JSON.parse(fs.readFileSync(resolve(root, prior.path), 'utf8')).entries.find(
    ({ scope }) => scope === 'convention:decorative-separation'
  );
  assert.deepEqual(receipt.semanticAmendments, [
    {
      id: 'decorative-separation',
      previousReference: prior.path,
      previousContentHash: previous.contentHash,
      changedFields: ['meaning', 'whenToUse', 'avoid']
    }
  ]);
  const entry = registry.find(({ id }) => id === 'decorative-separation');
  const { approval, usages, ...convention } = entry;
  const scope = 'convention:decorative-separation';
  const contentHash = props.conventionHash(entry);
  assert.deepEqual(approval, { reference, scope, contentHash });
  assert.deepEqual(
    receipt.entries.find((binding) => binding.scope === scope),
    { scope, contentHash, convention }
  );
  const path = 'packages/ui/src/molecules/gauge-group/types.ts';
  assert.deepEqual(
    usages.map(({ component, type }) => [component, type]),
    [
      ['Divider', 'boolean'],
      ['GaugeGroup', 'boolean']
    ]
  );
  assert.deepEqual(usages[1].source, {
    path,
    symbol: 'GaugeGroupProps',
    revision: digest(fs.readFileSync(resolve(root, path)))
  });
  const changed = structuredClone(registry);
  changed.find(({ id }) => id === entry.id).meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
  validate(registry);
});

test('TopBar binds the two L9 conventions without rewriting naming history', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/top-bar/v0.4/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const path = 'packages/ui/src/organisms/top-bar/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  assert.equal(receipt.evidence.logEntry, 'L9');
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar todos, con los nombres');
  for (const [id, name, component, symbol, type] of [
    ['top-bar-mobile-navigation', 'mobileNavigation', 'TopBar', 'TopBarProps', 'TopBarMobileNavigation'],
    [
      'top-bar-end-mobile-placement',
      'endPlacement',
      'TopBarMobileNavigation',
      'TopBarMobileNavigation',
      "'bar' | 'sheet' (default bar)"
    ]
  ]) {
    const entry = registry.find((candidate) => candidate.id === id);
    const { approval, usages, ...convention } = entry;
    const scope = `convention:${id}`;
    const contentHash = props.conventionHash(entry);
    assert.equal(convention.name, name);
    assert.equal(convention.status, 'approved');
    assert.deepEqual(
      receipt.entries.find((binding) => binding.scope === scope),
      { scope, contentHash, convention }
    );
    assert.deepEqual(approval, { reference, scope, contentHash });
    assert.deepEqual(usages, [{ component, type, status: 'existing', source: { path, symbol, revision } }]);
    assert.deepEqual(historicalRegistry([entry]), []);
  }
  validate(registry);
});

test('Dialog sheet concepts remain proposed and bind every reviewed source revision', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const path = 'packages/ui/src/molecules/dialog/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const usages = registry.flatMap((entry) => entry.usages.filter((usage) => usage.source.path === path));
  assert.equal(usages.length, 20);
  for (const usage of usages) {
    assert.equal(usage.source.revision, revision);
  }
  for (const [id, name, type] of [
    ['dialog-title-overflow', 'titleOverflow', "'default' | 'clamp' (sheet only; default default)"],
    ['dialog-action-placement', 'actionsPlacement', "'footer' | 'header' (sheet only; default footer)"]
  ]) {
    const entry = registry.find((item) => item.id === id);
    assert.ok(entry);
    assert.equal(entry.name, name);
    assert.equal(entry.status, 'proposed');
    assert.equal(entry.approval, null);
    assert.deepEqual(entry.aliases, []);
    assert.deepEqual(entry.exceptions, []);
    assert.deepEqual(entry.usages, [
      {
        component: 'DialogContent',
        type,
        status: 'existing',
        source: { path, symbol: 'DialogContentProps', revision }
      }
    ]);
    assert.deepEqual(historicalRegistry([entry]), []);
  }
  const size = registry.find(({ id }) => id === 'preset-dimensions');
  assert.match(size.usages.find(({ component }) => component === 'DialogContent').type, /sheet.*full/i);
  validate(registry);
});

test('StepMeter step count binds its scoped owner approval, reuses two approved conventions and binds every reviewed source revision', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/step-meter/v0.1/step-count-approval.json';
  assert.ok(fs.existsSync(resolve(root, reference)), 'The step-count approval receipt must be recorded');
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const path = 'packages/ui/src/atoms/step-meter/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const source = { path, symbol: 'StepMeterProps', revision };
  const entry = registry.find(({ id }) => id === 'step-count');
  assert.ok(entry);
  // The receipt carries the owner's verbatim answer and binds the approved form of the exact convention payload.
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(receipt.evidence.date, '2026-11-26');
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar `step-count` (Recomendado)');
  assert.deepEqual(receipt.priorReceipts, []);
  assert.deepEqual(receipt.previouslyProposedNowApproved, ['step-count']);
  assert.deepEqual(receipt.semanticAmendments, []);
  assert.equal(entry.name, 'steps');
  assert.equal(entry.meaning, 'Total number of discrete steps of a stepped scale.');
  assert.equal(
    entry.whenToUse,
    'A passive stepped indicator lets the consumer choose how many steps its scale has, within a bounded range, while the filled count is supplied separately as the primary value.'
  );
  assert.equal(
    entry.avoid,
    'Item or entry counts, display overflow thresholds, step increments of a continuous control, and wizard or navigation step lists.'
  );
  // Convention approval stays separate from the spec approval: only this scoped receipt promotes the entry.
  assert.equal(entry.status, 'approved');
  const { approval, usages, ...convention } = entry;
  assert.deepEqual(approval, {
    reference,
    scope: 'convention:step-count',
    contentHash: props.conventionHash(entry)
  });
  assert.deepEqual(receipt.entries, [{ scope: approval.scope, contentHash: approval.contentHash, convention }]);
  assert.deepEqual(entry.aliases, []);
  assert.deepEqual(entry.exceptions, []);
  assert.deepEqual(usages, [
    { component: 'StepMeter', type: 'number (optional; integer 1-10, default 4)', status: 'existing', source }
  ]);
  assert.deepEqual(historicalRegistry([entry]), []);
  // The two reused entries keep their approved status and gain exactly one StepMeter usage each.
  for (const [id, type] of [
    ['accessible-name', 'string (required)'],
    ['primary-value', 'number (required; floored and clamped to 0 to steps)']
  ]) {
    const reused = registry.find((item) => item.id === id);
    assert.equal(reused.status, 'approved', id);
    const reusedUsages = reused.usages.filter(({ component }) => component === 'StepMeter');
    assert.deepEqual(reusedUsages, [{ component: 'StepMeter', type, status: 'existing', source }], id);
  }
  // Every registry usage of the file carries the live whole-file revision, so a late edit cannot go unnoticed.
  const own = registry.flatMap((item) => item.usages.filter((usage) => usage.source.path === path));
  assert.equal(own.length, 3);
  for (const usage of own) {
    assert.equal(usage.source.revision, revision);
  }
  validate(registry);
  // Changed semantic content or a dropped approval invalidates the entry; a recomputed digest is not consent.
  const changed = structuredClone(registry);
  changed.find(({ id }) => id === 'step-count').meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
  const unapproved = structuredClone(registry);
  unapproved.find(({ id }) => id === 'step-count').approval = null;
  assert.throws(() => validate(unapproved), /approval/i);
});

test('Prose reuses two approved conventions as usages only and binds its reviewed source revision (#569)', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const path = 'packages/ui/src/primitives/prose/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const source = { path, symbol: 'ProseProps', revision };
  // Both entries keep their approved status and gain exactly one Prose usage each: no new entry, exception or receipt.
  for (const [id, type] of [
    ['preset-dimensions', "ProseSize ('sm' | 'md')"],
    ['surface-material-tone', "ProseTone ('canvas' | 'raised')"]
  ]) {
    const reused = registry.find((item) => item.id === id);
    assert.equal(reused.status, 'approved', id);
    assert.deepEqual(
      reused.exceptions.filter(({ scope }) => scope.includes('Prose')),
      [],
      id
    );
    assert.deepEqual(
      reused.usages.filter(({ component }) => component === 'Prose'),
      [{ component: 'Prose', type, status: 'existing', source }],
      id
    );
    // The frozen receipts compare the registry without the reviewed post-receipt usages.
    assert.deepEqual(
      historicalRegistry([reused]).flatMap(({ usages }) => usages.filter(({ component }) => component === 'Prose')),
      [],
      id
    );
  }
  assert.deepEqual(
    registry.filter((item) => item.usages.some(({ component }) => component === 'Prose')).map(({ id }) => id),
    ['preset-dimensions', 'surface-material-tone']
  );
  // Every registry usage of the file carries the live whole-file revision, so a late edit cannot go unnoticed.
  const own = registry.flatMap((item) => item.usages.filter((usage) => usage.source.path === path));
  assert.equal(own.length, 2);
  for (const usage of own) {
    assert.equal(usage.source.revision, revision);
  }
  validate(registry);
});

test('EmptyState reuses five approved conventions as usages only and binds its reviewed source revision (#573)', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const path = 'packages/ui/src/molecules/empty-state/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const source = { path, symbol: 'EmptyStateProps', revision };
  const reviewed = [
    ['heading-title', 'string (required; blank renders nothing with a development warning)'],
    ['heading-level', 'EmptyStateLevel (2 | 3 | 4 | 5 | 6; default 3)'],
    ['content-description', 'string (optional; blank or non-string omits the paragraph)'],
    ['trailing-actions', 'one Button or Link (optional; null and booleans omit it)'],
    ['leading-icon', 'IconName (optional decorative glyph, rendered at lg)']
  ];
  // Every entry keeps its approved status and gains exactly one EmptyState usage: no new entry, exception or receipt.
  for (const [id, type] of reviewed) {
    const reused = registry.find((item) => item.id === id);
    assert.equal(reused.status, 'approved', id);
    assert.deepEqual(
      reused.exceptions.filter(({ scope }) => scope.includes('EmptyState')),
      [],
      id
    );
    assert.deepEqual(
      reused.usages.filter(({ component }) => component === 'EmptyState'),
      [{ component: 'EmptyState', type, status: 'existing', source }],
      id
    );
    // The frozen receipts compare the registry without the reviewed post-receipt usages.
    assert.deepEqual(
      historicalRegistry([reused]).flatMap(({ usages }) =>
        usages.filter(({ component }) => component === 'EmptyState')
      ),
      [],
      id
    );
  }
  assert.deepEqual(
    registry
      .filter((item) => item.usages.some(({ component }) => component === 'EmptyState'))
      .map(({ id }) => id)
      .sort(),
    reviewed.map(([id]) => id).sort()
  );
  // Every registry usage of the file carries the live whole-file revision, so a late edit cannot go unnoticed.
  const own = registry.flatMap((item) => item.usages.filter((usage) => usage.source.path === path));
  assert.equal(own.length, 5);
  for (const usage of own) {
    assert.equal(usage.source.revision, revision);
  }
  validate(registry);
});

test('Countdown adds exactly one trailing-actions usage to the approved convention (#622)', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const path = 'packages/ui/src/atoms/countdown/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const entry = registry.find(({ id }) => id === 'trailing-actions');
  assert.equal(entry.name, 'actions');
  assert.equal(entry.status, 'approved');
  assert.deepEqual(
    entry.usages.filter(({ component }) => component === 'Countdown'),
    [
      {
        component: 'Countdown',
        type: 'ReactElement | null (optional; one Button or Link)',
        status: 'existing',
        source: { path, symbol: 'CountdownProps', revision }
      }
    ]
  );
  assert.equal(
    historicalRegistry([entry])[0].usages.some(({ component }) => component === 'Countdown'),
    false
  );
  const usages = registry.flatMap(({ usages }) => usages.filter((usage) => usage.source.path === path));
  assert.equal(usages.length, 11);
  assert.ok(usages.every(({ source }) => source.revision === revision));
});

test('Breadcrumb reuses three approved conventions as usages only and binds its reviewed source revision (#570)', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const path = 'packages/ui/src/molecules/breadcrumb/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const reviewed = [
    [
      'collection-items',
      'Breadcrumb',
      'BreadcrumbProps',
      'BreadcrumbItem[] (required; ordered from the root to the current page)'
    ],
    ['accessible-name', 'Breadcrumb', 'BreadcrumbProps', 'string (required navigation landmark name)'],
    ['accessible-name', 'BreadcrumbItem', 'BreadcrumbItem', 'string (required)'],
    [
      'navigation-intent',
      'Breadcrumb',
      'BreadcrumbProps',
      '(item: BreadcrumbItem, event: MouseEvent<HTMLAnchorElement>) => void'
    ]
  ];
  // Every entry keeps its approved status and gains exactly its Breadcrumb usages: no new entry, exception or receipt.
  for (const [id, component, symbol, type] of reviewed) {
    const reused = registry.find((item) => item.id === id);
    assert.equal(reused.status, 'approved', id);
    assert.deepEqual(
      reused.exceptions.filter(({ scope }) => scope.includes('Breadcrumb')),
      [],
      id
    );
    assert.deepEqual(
      reused.usages.filter((usage) => usage.component === component),
      [{ component, type, status: 'existing', source: { path, symbol, revision } }],
      `${id} ${component}`
    );
    // The frozen receipts compare the registry without the reviewed post-receipt usages.
    assert.deepEqual(
      historicalRegistry([reused]).flatMap(({ usages }) => usages.filter((usage) => usage.source.path === path)),
      [],
      id
    );
  }
  assert.deepEqual(
    registry
      .filter((item) => item.usages.some(({ source }) => source.path === path))
      .map(({ id }) => id)
      .sort(),
    ['accessible-name', 'collection-items', 'navigation-intent']
  );
  // Every registry usage of the file carries the live whole-file revision, so a late edit cannot go unnoticed.
  const own = registry.flatMap((item) => item.usages.filter((usage) => usage.source.path === path));
  assert.equal(own.length, 4);
  for (const usage of own) {
    assert.equal(usage.source.revision, revision);
  }
  validate(registry);
});

test('SectionPanel adds only the four reviewed existing usages (#624)', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const path = 'packages/ui/src/molecules/section-panel/types.ts';
  const source = { path, symbol: 'SectionPanelProps', revision: digest(fs.readFileSync(resolve(root, path))) };
  const expected = {
    'heading-title': 'string (required, complete region name)',
    'heading-level': 'SectionPanelLevel (1 to 6; default 2)',
    'heading-eyebrow': 'string (optional; omitted when blank)',
    'visual-treatment': "SectionPanelVariant ('default' | 'banded'; default 'default')"
  };
  const uses = registry.flatMap(({ id, usages }) =>
    usages.filter(({ component }) => component === 'SectionPanel').map((usage) => [id, usage])
  );
  assert.equal(uses.length, 4);
  for (const [id, usage] of uses) {
    assert.ok(Object.hasOwn(expected, id), id);
    assert.deepEqual(usage, { component: 'SectionPanel', type: expected[id], status: 'existing', source });
  }
});

test('NavList v0.4 binds the owner-approved action callback and preserves unregistered count (#605)', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const find = (id) => registry.find((entry) => entry.id === id);
  const reference = 'docs/components/nav-list/v0.4/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const [{ scope, contentHash, convention }] = receipt.entries;
  const { approval, usages, ...payload } = find('entry-action-select');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.evidence.ownerChoice, 'Sí, todo; `count` queda pendiente (Recomendado)');
  assert.equal(scope, 'convention:entry-action-select');
  assert.equal(payload.status, 'approved');
  assert.deepEqual(payload, convention);
  assert.equal(props.conventionHash(payload), contentHash);
  assert.deepEqual(approval, { reference, scope, contentHash });
  const evidence = (path, symbol) => ({ path, symbol, revision: digest(fs.readFileSync(resolve(root, path))) });
  const source = evidence('packages/ui/src/molecules/nav-list/types.ts', 'NavListAction');
  assert.deepEqual(usages, [
    {
      component: 'NavListAction',
      type: '(event: MouseEvent<HTMLButtonElement>) => void (required)',
      status: 'existing',
      source
    },
    {
      component: 'Menu',
      type: '(event: Event) => void (optional)',
      status: 'existing',
      source: evidence('packages/ui/src/molecules/menu/types.ts', 'MenuActionItem')
    }
  ]);
  const nav = (id) => find(id).usages.filter((usage) => usage.source.path === source.path);
  for (const id of ['accessible-name', 'leading-icon']) {
    const usage = nav(id).find(({ component }) => component === 'NavListAction');
    assert.deepEqual(usage?.source, source, id);
    assert.equal(usage?.status, 'existing', id);
  }
  assert.match(nav('menu-entry-kind')[0].type, /'action'/);
  assert.match(nav('collection-items')[0].type, /NavListGroupBase\.items narrows to NavListItem\[\]/);
  assert.deepEqual(nav('indicator-count'), []);
  const own = registry.flatMap((entry) => entry.usages.filter((usage) => usage.source.path === source.path));
  assert.equal(own.length, 12);
  assert.ok(own.every((usage) => usage.source.revision === source.revision));
});

test('Quorb naming conventions bind their L2 approval and reviewed component usages (#676, #677, #682)', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/decisions/prop-naming-quorb-requests-approval.json';
  const sidebar = 'packages/ui/src/organisms/sidebar/types.ts';
  const gaugeGroup = 'packages/ui/src/molecules/gauge-group/types.ts';
  const field = 'packages/ui/src/molecules/field/types.ts';
  const usage = (component, type, path, symbol) => ({
    component,
    type,
    status: 'existing',
    source: { path, symbol, revision: digest(fs.readFileSync(resolve(root, path))) }
  });
  const approved = [
    [
      'collapsed-state',
      'collapsed',
      'ffad9ca6faed45f971fc361fd83e4986520d73d136b9678d97bddd8526875d37',
      usage('Sidebar', 'boolean (optional; controlled)', sidebar, 'SidebarProps.collapsed')
    ],
    [
      'initial-uncontrolled-collapsed',
      'defaultCollapsed',
      '69d2388fdccb693683c58254ea0b38c0d7282e8e7b0151f63541fd338a945702',
      usage('Sidebar', 'boolean (optional; default false)', sidebar, 'SidebarProps.defaultCollapsed')
    ],
    [
      'collapsed-change',
      'onCollapsedChange',
      '4bd8328fa16b4fc7603f8d859f37e53f17a500eeb7e9b3e14c0f2f13990ce545',
      usage('Sidebar', '(collapsed: boolean) => void (optional)', sidebar, 'SidebarProps.onCollapsedChange')
    ],
    [
      'visually-hidden-list',
      'hideList',
      'b34df7baba128cbcca7eb90ff88805c3468252b06624601bf9bce48b4f7f5b3b',
      usage('GaugeGroup', 'boolean', gaugeGroup, 'GaugeGroupProps')
    ],
    [
      'field-aside',
      'aside',
      '1641ec4d22739ad9cba4201147cc1643c9b91b7a30f33f7c09b053cb292b6392',
      usage('Field', 'ReactNode', field, 'FieldProps')
    ]
  ];
  const entries = approved.map(([id, name, hash, observation]) => {
    const entry = registry.find((item) => item.id === id);
    assert.ok(entry, `Missing approved convention: ${id}`);
    const { approval, usages, ...convention } = entry;
    const scope = `convention:${id}`;
    const contentHash = `sha256:${hash}`;
    assert.equal(convention.name, name);
    assert.equal(convention.status, 'approved');
    assert.equal(props.conventionHash(convention), contentHash);
    assert.deepEqual(approval, { reference, scope, contentHash });
    assert.deepEqual(usages, [observation]);
    return { scope, contentHash, convention };
  });
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'owner-choice');
  assert.deepEqual(receipt.evidence.userStatements, [
    {
      quote: 'Aprobar las propuestas',
      provenance: 'odd/tasks/quorb-requests-676-677-682.md L2 (2026-12-04)'
    }
  ]);
  assert.deepEqual(receipt.entries, entries);
  for (const [id, observation] of [
    [
      'localized-messages',
      usage('Sidebar', 'SidebarMessages (optional collapse and expand labels)', sidebar, 'SidebarProps.messages')
    ],
    ['preset-dimensions', usage('GaugeGroup', 'GaugeGroupSize | number', gaugeGroup, 'GaugeGroupProps')],
    [
      'collection-items',
      usage(
        'GaugeGroup',
        'GaugeGroupItems (readonly tuple of one, two or three readings)',
        gaugeGroup,
        'GaugeGroupProps'
      )
    ]
  ]) {
    const entry = registry.find((item) => item.id === id);
    assert.deepEqual(
      entry.usages.filter(({ component }) => component === observation.component),
      [observation]
    );
  }
  const compact = registry.find(({ name }) => name === 'compact');
  assert.deepEqual(
    compact.usages.map(({ component }) => component),
    ['SearchTrigger']
  );
  validate(registry);
});

test('DetailHeader binds its scoped owner approval for three new conventions, reuses six approved ones and binds every reviewed source revision (#572)', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/detail-header/v0.1/prop-naming-approval.json';
  assert.ok(fs.existsSync(resolve(root, reference)), 'The DetailHeader naming receipt must be recorded');
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const path = 'packages/ui/src/molecules/detail-header/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const source = { path, symbol: 'DetailHeaderProps', revision };
  // The receipt carries the owner's verbatim answers and binds the approved form of the exact convention payloads.
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.deepEqual(receipt.evidence.userStatements, [
    {
      quote: 'Aprobar todas (Recomendado)',
      provenance: 'odd/tasks/round-5-consumer-requests.md L5 (specs, DetailHeader v0.1 OQ-5 naming conventions)',
      date: '2026-11-26'
    },
    {
      quote: 'Aprobar los 10 (Recomendado)',
      provenance:
        'odd/tasks/round-5-consumer-requests.md L6 (plans, DetailHeader v0.1 D2 registry receipt for the newly named conventions)',
      date: '2026-11-26'
    }
  ]);
  const log = fs.readFileSync(resolve(root, 'odd/tasks/round-5-consumer-requests.md'), 'utf8');
  for (const { quote } of receipt.evidence.userStatements) {
    assert.ok(log.includes(`"${quote}"`), `The task log must hold the owner's answer: ${quote}`);
  }
  // The approved spec and plan payloads (their line-start first heading through EOF) are the recorded digests, and
  // the spec quotes each convention's text verbatim in its table of new proposals.
  const payload = (file, heading) => {
    const text = fs.readFileSync(resolve(root, file), 'utf8');
    return text.slice(text.search(heading));
  };
  const specPath = 'docs/components/detail-header/v0.1/spec.md';
  const planPath = 'docs/components/detail-header/v0.1/implementation-plan.md';
  const specPayload = payload(specPath, /^## 1\. Purpose and scope$/m);
  assert.equal(receipt.evidence.specPath, specPath);
  assert.equal(receipt.evidence.specPayloadSHA256, digest(Buffer.from(specPayload)));
  // The receipt sits under the spec as amended by Amendments 1 and 2 (the owner's L8 and L9 answers): the live payload
  // is the twice-amended one.
  assert.equal(
    receipt.evidence.specPayloadSHA256,
    'sha256:0dff7daeb46ccf733680ab1b1e5c3b196bd73eb651967240ee31a024a659c39f'
  );
  // Amendment 1 changed the link item recipe only and Amendment 2 the tag label only. The chain starts at the digest the
  // owner approved at L5, each link ends at the next one's start, and each carries the owner's verbatim answer, which
  // the approval record and the task log both hold.
  const amendmentQuotes = [
    'Agregar `wrap-anywhere` (Recomendado)',
    'B: arreglar los tags dentro de DetailHeader (Recomendado)'
  ];
  assert.deepEqual(receipt.evidence.specAmendments, [
    {
      name: 'Amendment 1',
      date: '2026-11-27',
      record: 'docs/components/detail-header/v0.1/approval.md',
      change:
        'Adds the static utility wrap-anywhere to the link item recipe and the matching DH-11 wording; the three convention texts are byte-identical in both payloads.',
      ownerChoice: amendmentQuotes[0],
      provenance: 'odd/tasks/round-5-consumer-requests.md L8',
      specPayloadSHA256Before: 'sha256:df34b603ee5474f6019997d8f367117d2790e212511b538a6c6b289a10988ece',
      specPayloadSHA256After: 'sha256:97f8419da9fed153dd3cba8483f9295843edc4e55b113de6d540bade09b851c8'
    },
    {
      name: 'Amendment 2',
      date: '2026-11-27',
      record: 'docs/components/detail-header/v0.1/approval.md',
      change:
        'Adds a label span with the static utilities whitespace-normal and wrap-anywhere inside the static Chip of every tag, with its recipe row and the matching anatomy and DH-11 wording; the three convention texts are byte-identical in all three payloads.',
      ownerChoice: amendmentQuotes[1],
      provenance: 'odd/tasks/round-5-consumer-requests.md L9',
      specPayloadSHA256Before: 'sha256:97f8419da9fed153dd3cba8483f9295843edc4e55b113de6d540bade09b851c8',
      specPayloadSHA256After: receipt.evidence.specPayloadSHA256
    }
  ]);
  const approvalRecord = fs.readFileSync(resolve(root, receipt.evidence.specAmendments[0].record), 'utf8');
  for (const [index, amendment] of receipt.evidence.specAmendments.entries()) {
    for (const hash of [amendment.specPayloadSHA256Before, amendment.specPayloadSHA256After]) {
      assert.ok(approvalRecord.includes(hash.replace('sha256:', '')), `approval.md must record ${hash}`);
    }
    assert.ok(approvalRecord.includes(`## ${amendment.name} —`), `approval.md must hold the ${amendment.name} section`);
    assert.ok(
      approvalRecord.includes(`"${amendmentQuotes[index]}"`),
      `approval.md must hold the ${amendment.name} answer`
    );
    assert.ok(log.includes(`"${amendmentQuotes[index]}"`), `The task log must hold the ${amendment.name} answer`);
  }
  assert.equal(receipt.evidence.planPath, planPath);
  assert.equal(
    receipt.evidence.planPayloadSHA256,
    digest(Buffer.from(payload(planPath, /^## 1\. Authority and gates$/m)))
  );
  assert.equal(
    receipt.evidence.planPayloadSHA256,
    'sha256:f5cf17969cd2c77f7ef324e07410f2545d46218543f33ae9c2bccf96950a419b'
  );
  assert.match(receipt.evidence.interpretation, /not native review authority/i);
  assert.deepEqual(receipt.priorReceipts, []);
  assert.deepEqual(receipt.semanticAmendments, []);
  assert.deepEqual(receipt.previouslyProposedNowApproved, ['content-metadata', 'content-tags', 'external-links']);
  assert.deepEqual(
    receipt.entries.map(({ scope }) => scope),
    ['convention:content-metadata', 'convention:content-tags', 'convention:external-links']
  );
  const expectedNew = [
    [
      'content-metadata',
      'metadata',
      'Ordered label/value facts about a content unit, rendered as a description list.',
      'A header or card presents factual attributes such as date, place or source.',
      'Option detail (`meta`), one context fact (`detail`), selectable options, rich or interactive values.',
      'DetailHeaderMetadataItem[] (optional)'
    ],
    [
      'content-tags',
      'tags',
      'Ordered short classification labels of a content unit, rendered as non-interactive pills.',
      'A content unit lists its topics or categories.',
      'Filters or selection (`options`), status (`statusBadge`), navigation.',
      'string[] (optional)'
    ],
    [
      'external-links',
      'links',
      'Ordered external destinations related to a content unit, each opened in a new browsing context.',
      'A content unit links to canonical, source-code, demo or event pages.',
      'In-product navigation (`items`, `onNavigate`), social profiles, same-tab links.',
      'DetailHeaderLink[] (optional)'
    ]
  ];
  for (const [id, name, meaning, whenToUse, avoid, type] of expectedNew) {
    const entry = registry.find((item) => item.id === id);
    assert.ok(entry, id);
    assert.equal(entry.name, name, id);
    assert.equal(entry.meaning, meaning, id);
    assert.equal(entry.whenToUse, whenToUse, id);
    assert.equal(entry.avoid, avoid, id);
    // Every field of the payload is the approved spec text, so the receipt binds what the owner read.
    for (const field of [meaning, whenToUse, avoid, name]) {
      assert.ok(specPayload.includes(field), `${id}: ${field}`);
    }
    // Convention approval stays separate from the spec approval: only this scoped receipt promotes the entry.
    assert.equal(entry.status, 'approved', id);
    const { approval, usages, ...convention } = entry;
    assert.deepEqual(approval, {
      reference,
      scope: `convention:${id}`,
      contentHash: props.conventionHash(entry)
    });
    assert.deepEqual(
      receipt.entries.find(({ scope }) => scope === approval.scope),
      { scope: approval.scope, contentHash: approval.contentHash, convention, source },
      id
    );
    assert.deepEqual(entry.aliases, [], id);
    assert.deepEqual(entry.exceptions, [], id);
    assert.deepEqual(usages, [{ component: 'DetailHeader', type, status: 'existing', source }], id);
    assert.deepEqual(historicalRegistry([entry]), [], id);
    // Changed semantic content or a dropped approval invalidates the entry; a recomputed digest is not consent.
    const changed = structuredClone(registry);
    changed.find((item) => item.id === id).meaning += ' Changed.';
    assert.throws(() => validate(changed), /approval/i, id);
    const unapproved = structuredClone(registry);
    unapproved.find((item) => item.id === id).approval = null;
    assert.throws(() => validate(unapproved), /approval/i, id);
  }
  // The six reused entries keep their approved status and gain exactly one DetailHeader usage each.
  const reused = [
    ['heading-title', 'SectionHeaderText (string or readonly text runs)'],
    ['heading-level', 'SectionHeaderLevel (1 to 6; default 1)'],
    ['heading-eyebrow', 'SectionHeaderText (string or readonly text runs)'],
    ['section-lede', 'SectionHeaderText (string or readonly text runs)'],
    ['localized-messages', 'Partial<DetailHeaderMessages>'],
    ['new-tab-notice', 'string (localized new-tab notice appended to every link)']
  ];
  for (const [id, type] of reused) {
    const entry = registry.find((item) => item.id === id);
    assert.equal(entry.status, 'approved', id);
    assert.deepEqual(
      entry.exceptions.filter(({ scope }) => scope.includes('DetailHeader')),
      [],
      id
    );
    assert.deepEqual(
      entry.usages.filter(({ component }) => component === 'DetailHeader'),
      [{ component: 'DetailHeader', type, status: 'existing', source }],
      id
    );
    // The frozen receipts compare the registry without the reviewed post-receipt usages.
    assert.deepEqual(
      historicalRegistry([entry]).flatMap(({ usages }) => usages.filter((usage) => usage.source.path === path)),
      [],
      id
    );
  }
  assert.deepEqual(
    registry
      .filter((item) => item.usages.some((usage) => usage.source.path === path))
      .map(({ id }) => id)
      .sort(),
    [...expectedNew, ...reused].map(([id]) => id).sort()
  );
  // Every registry usage of the file carries the live whole-file revision, so a late edit cannot go unnoticed.
  const own = registry.flatMap((item) => item.usages.filter((usage) => usage.source.path === path));
  assert.equal(own.length, 9);
  for (const usage of own) {
    assert.equal(usage.source.revision, revision);
  }
  validate(registry);
});

test('Pagination binds its scoped owner approval for two new conventions, reuses four approved ones and binds every reviewed source revision (#571)', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/pagination/v0.1/prop-naming-approval.json';
  assert.ok(fs.existsSync(resolve(root, reference)), 'The Pagination naming receipt must be recorded');
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const path = 'packages/ui/src/molecules/pagination/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const source = { path, symbol: 'PaginationProps', revision };
  // The receipt carries the owner's verbatim answers and binds the approved form of the exact convention payloads.
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.deepEqual(receipt.evidence.userStatements, [
    {
      quote: 'Aprobar todas (Recomendado)',
      provenance: 'odd/tasks/round-5-consumer-requests.md L5 (specs, Pagination v0.1 OQ-5 naming conventions)',
      date: '2026-11-26'
    },
    {
      quote: 'Aprobar los 10 (Recomendado)',
      provenance:
        'odd/tasks/round-5-consumer-requests.md L6 (plans, Pagination v0.1 D2 registry receipt for the newly named conventions)',
      date: '2026-11-26'
    }
  ]);
  const log = fs.readFileSync(resolve(root, 'odd/tasks/round-5-consumer-requests.md'), 'utf8');
  for (const { quote } of receipt.evidence.userStatements) {
    assert.ok(log.includes(`"${quote}"`), `The task log must hold the owner's answer: ${quote}`);
  }
  // The approved spec and plan payloads (their line-start first heading through EOF) are the recorded digests, and
  // the spec quotes each convention's text in its table of new proposals.
  const payload = (file, heading) => {
    const text = fs.readFileSync(resolve(root, file), 'utf8');
    return text.slice(text.search(heading));
  };
  const specPath = 'docs/components/pagination/v0.1/spec.md';
  const planPath = 'docs/components/pagination/v0.1/implementation-plan.md';
  const specPayload = payload(specPath, /^## 1\. Purpose and scope$/m);
  assert.equal(receipt.evidence.specPath, specPath);
  assert.equal(receipt.evidence.specPayloadSHA256, digest(Buffer.from(specPayload)));
  assert.equal(
    receipt.evidence.specPayloadSHA256,
    'sha256:cb81738188ea161a6819027bec4bfe13703bf30c127966cf67d2c17489cd9a2f'
  );
  assert.equal(receipt.evidence.planPath, planPath);
  assert.equal(
    receipt.evidence.planPayloadSHA256,
    digest(Buffer.from(payload(planPath, /^## 1\. Authority and gates$/m)))
  );
  assert.equal(
    receipt.evidence.planPayloadSHA256,
    'sha256:d4a494eb48896e4dbca5080ff34b77cdf1bd7e9a46a0637f8bd0362c04ddd0ff'
  );
  assert.match(receipt.evidence.interpretation, /not native review authority/i);
  assert.deepEqual(receipt.priorReceipts, []);
  assert.deepEqual(receipt.semanticAmendments, []);
  assert.deepEqual(receipt.previouslyProposedNowApproved, ['page-count', 'page-href']);
  assert.deepEqual(
    receipt.entries.map(({ scope }) => scope),
    ['convention:page-count', 'convention:page-href']
  );
  const expectedNew = [
    [
      'page-count',
      'pageCount',
      'Total number of pages of a paginated collection, supplied by the consumer.',
      'A component navigates between the pages of a collection that the consumer splits and counts, and renders a bounded window of page controls from the current page and this total.',
      'Item or entry totals, supplementary item counts (use `count`), step counts of a stepped scale (use `steps`), display overflow thresholds and limits on how many page controls render.',
      'number (required; floored, below 2 renders nothing)'
    ],
    [
      'page-href',
      'getHref',
      'Function that returns the native destination URL of one page of a paginated collection; called during render with an integer page and expected to be pure.',
      'A component renders crawlable anchors from a derived sequence of pages, so the consumer encodes route and filter state into each URL.',
      "Click interception or routing (use `onNavigate`), destinations supplied as entry data (use an entry's `href` inside `items`), parsing the current location, and side effects.",
      '(page: number) => string (required)'
    ]
  ];
  // The registry texts are the approved spec wording in sentence case with a final period (plan D2, confirmed).
  const spoken = (field) => field.replace(/\.$/, '').replace(/^./, (letter) => letter.toLowerCase());
  for (const [id, name, meaning, whenToUse, avoid, type] of expectedNew) {
    const entry = registry.find((item) => item.id === id);
    assert.ok(entry, id);
    assert.equal(entry.name, name, id);
    assert.equal(entry.meaning, meaning, id);
    assert.equal(entry.whenToUse, whenToUse, id);
    assert.equal(entry.avoid, avoid, id);
    // The meaning is quoted verbatim in the spec; the use and avoid texts are written there as lower-case clauses.
    for (const field of [meaning, whenToUse, avoid]) {
      assert.ok(specPayload.includes(field) || specPayload.includes(spoken(field)), `${id}: ${field}`);
    }
    assert.ok(specPayload.includes(`name \`${name}\``), `${id}: the spec names ${name}`);
    // Convention approval stays separate from the spec approval: only this scoped receipt promotes the entry.
    assert.equal(entry.status, 'approved', id);
    const { approval, usages, ...convention } = entry;
    assert.deepEqual(approval, {
      reference,
      scope: `convention:${id}`,
      contentHash: props.conventionHash(entry)
    });
    assert.deepEqual(
      receipt.entries.find(({ scope }) => scope === approval.scope),
      { scope: approval.scope, contentHash: approval.contentHash, convention, source },
      id
    );
    assert.deepEqual(entry.aliases, [], id);
    assert.deepEqual(entry.exceptions, [], id);
    assert.deepEqual(usages, [{ component: 'Pagination', type, status: 'existing', source }], id);
    assert.deepEqual(historicalRegistry([entry]), [], id);
    // Changed semantic content or a dropped approval invalidates the entry; a recomputed digest is not consent.
    const changed = structuredClone(registry);
    changed.find((item) => item.id === id).meaning += ' Changed.';
    assert.throws(() => validate(changed), /approval/i, id);
    const unapproved = structuredClone(registry);
    unapproved.find((item) => item.id === id).approval = null;
    assert.throws(() => validate(unapproved), /approval/i, id);
  }
  // The four reused entries keep their approved status and gain exactly one Pagination usage each.
  const reused = [
    ['accessible-name', 'string (required navigation landmark name)'],
    ['primary-value', 'number (required; floored and clamped to 1..pageCount)'],
    ['localized-messages', 'Partial<PaginationMessages>'],
    ['navigation-intent', '(page: number, event: MouseEvent<HTMLAnchorElement>) => void']
  ];
  for (const [id, type] of reused) {
    const entry = registry.find((item) => item.id === id);
    assert.equal(entry.status, 'approved', id);
    assert.deepEqual(
      entry.exceptions.filter(({ scope }) => scope.includes('Pagination')),
      [],
      id
    );
    assert.deepEqual(
      entry.usages.filter(({ component }) => component === 'Pagination'),
      [{ component: 'Pagination', type, status: 'existing', source }],
      id
    );
    // The frozen receipts compare the registry without the reviewed post-receipt usages.
    assert.deepEqual(
      historicalRegistry([entry]).flatMap(({ usages }) => usages.filter((usage) => usage.source.path === path)),
      [],
      id
    );
  }
  // The navigation-intent payload adaptation (a page number instead of an entry) changes no text, hash or status.
  const intent = registry.find((item) => item.id === 'navigation-intent');
  assert.equal(
    intent.meaning,
    "Notification that the user activated a link entry rendered by the component, with the entry and the originating event; preventing the event's default lets a client-side router handle the navigation."
  );
  assert.deepEqual(
    registry
      .filter((item) => item.usages.some((usage) => usage.source.path === path))
      .map(({ id }) => id)
      .sort(),
    [...expectedNew, ...reused].map(([id]) => id).sort()
  );
  // Every registry usage of the file carries the live whole-file revision, so a late edit cannot go unnoticed.
  const own = registry.flatMap((item) => item.usages.filter((usage) => usage.source.path === path));
  assert.equal(own.length, 6);
  for (const usage of own) {
    assert.equal(usage.source.revision, revision);
  }
  validate(registry);
});

test('Embed binds its scoped owner approval for one new convention, reuses two approved ones and binds every reviewed source revision (#574)', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/embed/v0.1/prop-naming-approval.json';
  assert.ok(fs.existsSync(resolve(root, reference)), 'The Embed naming receipt must be recorded');
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const path = 'packages/ui/src/atoms/embed/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const source = { path, symbol: 'EmbedProps', revision };
  // The receipt carries the owner's verbatim answers and binds the approved form of the exact convention payload.
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.deepEqual(receipt.evidence.userStatements, [
    {
      quote: 'Aprobar todas (Recomendado)',
      provenance: 'odd/tasks/round-5-consumer-requests.md L5 (specs, Embed v0.1 OQ-6 naming convention)',
      date: '2026-11-26'
    },
    {
      quote: 'Aprobar los 10 (Recomendado)',
      provenance:
        'odd/tasks/round-5-consumer-requests.md L6 (plans, Embed v0.1 D2 registry receipt for the newly named convention)',
      date: '2026-11-26'
    }
  ]);
  const log = fs.readFileSync(resolve(root, 'odd/tasks/round-5-consumer-requests.md'), 'utf8');
  for (const { quote } of receipt.evidence.userStatements) {
    assert.ok(log.includes(`"${quote}"`), `The task log must hold the owner's answer: ${quote}`);
  }
  // The approved spec and plan payloads (their line-start first heading through EOF) are the recorded digests, and the
  // spec quotes the convention's text in its table of new proposals.
  const payload = (file, heading) => {
    const text = fs.readFileSync(resolve(root, file), 'utf8');
    return text.slice(text.search(heading));
  };
  const specPath = 'docs/components/embed/v0.1/spec.md';
  const planPath = 'docs/components/embed/v0.1/implementation-plan.md';
  const specPayload = payload(specPath, /^## 1\. Purpose and scope$/m);
  assert.equal(receipt.evidence.specPath, specPath);
  // The receipt sits under the spec as amended by Amendment 1 (the owner's L8 answer): the live payload is the amended one.
  assert.equal(receipt.evidence.specPayloadSHA256, digest(Buffer.from(specPayload)));
  assert.equal(
    receipt.evidence.specPayloadSHA256,
    'sha256:11b9368099008dafb0e175ed8628ae9df32837b1ad8df2a0b8b2329f0c3035f6'
  );
  // The amendment changed the fallback layer recipe only. It records the digest the owner approved at L5, the amended
  // one, and the owner's verbatim answer, which the approval record and the task log both hold.
  const amendmentQuote = 'A: agregar `box-border` (Recomendado)';
  assert.deepEqual(receipt.evidence.specAmendments, [
    {
      name: 'Amendment 1',
      date: '2026-11-27',
      record: 'docs/components/embed/v0.1/approval.md',
      change:
        'Adds the static keyword utility box-border to the fallback layer recipe and the matching EM-11 wording; the three convention texts are byte-identical in both payloads.',
      ownerChoice: amendmentQuote,
      provenance: 'odd/tasks/round-5-consumer-requests.md L8',
      specPayloadSHA256Before: 'sha256:a004144377a34800c9729c2b983bf48bdaaadd3bb8d41b0ca3338c98317e1b69',
      specPayloadSHA256After: receipt.evidence.specPayloadSHA256
    }
  ]);
  const approvalRecord = fs.readFileSync(resolve(root, receipt.evidence.specAmendments[0].record), 'utf8');
  for (const hash of [
    receipt.evidence.specAmendments[0].specPayloadSHA256Before,
    receipt.evidence.specAmendments[0].specPayloadSHA256After
  ]) {
    assert.ok(approvalRecord.includes(hash.replace('sha256:', '')), `approval.md must record ${hash}`);
  }
  assert.ok(approvalRecord.includes(`"${amendmentQuote}"`), 'approval.md must hold the amendment answer');
  assert.ok(log.includes(`"${amendmentQuote}"`), 'The task log must hold the amendment answer (L8)');
  assert.equal(receipt.evidence.planPath, planPath);
  assert.equal(
    receipt.evidence.planPayloadSHA256,
    digest(Buffer.from(payload(planPath, /^## 1\. Authority and gates$/m)))
  );
  assert.equal(
    receipt.evidence.planPayloadSHA256,
    'sha256:df0282e3cb879efa4704bcbe9334f623cd719de5c0651457f953da2484b938be'
  );
  assert.match(receipt.evidence.interpretation, /not native review authority/i);
  assert.deepEqual(receipt.priorReceipts, []);
  assert.deepEqual(receipt.semanticAmendments, []);
  assert.deepEqual(receipt.previouslyProposedNowApproved, ['unavailable-content-fallback']);
  assert.deepEqual(
    receipt.entries.map(({ scope }) => scope),
    ['convention:unavailable-content-fallback']
  );
  const id = 'unavailable-content-fallback';
  const meaning =
    'Consumer-supplied content a component shows in place of its primary content while that content is unavailable or deliberately withheld.';
  const whenToUse =
    'A component owns the reserved space and the state of external or deferred content, and the consumer supplies the readable alternative, such as a short explanation and a link to the original.';
  const avoid =
    'Numeric or time displays (use unavailableText), image-load initials (identity-image-source), form errors (error), loading indicators or skeletons, built-in default copy, or deciding when content is withheld (policy stays with the consumer).';
  const entry = registry.find((item) => item.id === id);
  assert.ok(entry);
  assert.equal(entry.name, 'fallback');
  assert.equal(entry.meaning, meaning);
  assert.equal(entry.whenToUse, whenToUse);
  assert.equal(entry.avoid, avoid);
  // The three texts are quoted verbatim in the spec, and the spec names the concept and the prop.
  for (const field of [meaning, whenToUse, avoid]) {
    assert.ok(specPayload.includes(field), field);
  }
  assert.ok(specPayload.includes(`semantic ID \`${id}\`, name \`fallback\``));
  // Convention approval stays separate from the spec approval: only this scoped receipt promotes the entry.
  assert.equal(entry.status, 'approved');
  const { approval, usages, ...convention } = entry;
  assert.deepEqual(approval, {
    reference,
    scope: `convention:${id}`,
    contentHash: props.conventionHash(entry)
  });
  assert.deepEqual(
    receipt.entries.find(({ scope }) => scope === approval.scope),
    { scope: approval.scope, contentHash: approval.contentHash, convention, source }
  );
  assert.deepEqual(entry.aliases, []);
  assert.deepEqual(entry.exceptions, []);
  assert.deepEqual(usages, [{ component: 'Embed', type: 'ReactNode (optional)', status: 'existing', source }]);
  assert.deepEqual(historicalRegistry([entry]), []);
  // The name is free: no other canonical name or alias is `fallback`, so the validator accepts the new concept.
  assert.deepEqual(
    registry.filter((item) => item.name === 'fallback' || item.aliases.includes('fallback')).map((item) => item.id),
    [id]
  );
  // Changed semantic content or a dropped approval invalidates the entry; a recomputed digest is not consent.
  const changed = structuredClone(registry);
  changed.find((item) => item.id === id).meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
  const unapproved = structuredClone(registry);
  unapproved.find((item) => item.id === id).approval = null;
  assert.throws(() => validate(unapproved), /approval/i);
  // The two reused entries keep their approved status and gain exactly one Embed usage each, with no exception.
  const reused = [
    ['accessible-name', 'string (required; non-empty after trimming, otherwise nothing renders)'],
    ['aspect-ratio', 'number (optional; default 16 / 9; an unrepresentable value falls back to the default)']
  ];
  for (const [reusedId, type] of reused) {
    const existing = registry.find((item) => item.id === reusedId);
    assert.equal(existing.status, 'approved', reusedId);
    assert.deepEqual(
      existing.exceptions.filter(({ scope }) => scope.includes('Embed')),
      [],
      reusedId
    );
    assert.deepEqual(
      existing.usages.filter(({ component }) => component === 'Embed'),
      [{ component: 'Embed', type, status: 'existing', source }],
      reusedId
    );
    // The frozen receipts compare the registry without the reviewed post-receipt usages.
    assert.deepEqual(
      historicalRegistry([existing]).flatMap(({ usages: remaining }) =>
        remaining.filter((usage) => usage.source.path === path)
      ),
      [],
      reusedId
    );
  }
  // The prop types that stay native or general carry no entry: src, children, loading and the iframe attributes.
  assert.deepEqual(
    registry
      .filter((item) => item.usages.some((usage) => usage.source.path === path))
      .map(({ id: entryId }) => entryId)
      .sort(),
    [id, ...reused.map(([reusedId]) => reusedId)].sort()
  );
  // Every registry usage of the file carries the live whole-file revision, so a late edit cannot go unnoticed.
  const own = registry.flatMap((item) => item.usages.filter((usage) => usage.source.path === path));
  assert.equal(own.length, 3);
  for (const usage of own) {
    assert.equal(usage.source.revision, revision);
  }
  validate(registry);
});

test('The four scenes bind the scoped owner approval of the heading-title-variant convention and every reviewed source revision (#560)', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/hero/v0.2/prop-naming-approval.json';
  assert.ok(fs.existsSync(resolve(root, reference)), 'The scene titleVariant naming receipt must be recorded');
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  // Landing order of the usages: Closing, then Hero and ChapterBreak, then LabStage.
  const scenes = [
    ['Closing', 'packages/ui/src/organisms/closing/types.ts', 'ClosingProps'],
    ['Hero', 'packages/ui/src/organisms/hero/types.ts', 'HeroProps'],
    ['ChapterBreak', 'packages/ui/src/organisms/chapter-break/types.ts', 'ChapterBreakProps'],
    ['LabStage', 'packages/ui/src/organisms/lab-stage/types.ts', 'LabStageProps']
  ].map(([component, path, symbol]) => ({
    component,
    path,
    source: { path, symbol, revision: digest(fs.readFileSync(resolve(root, path))) }
  }));
  // The receipt carries the owner's verbatim answers and binds the approved form of the exact convention payload.
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.deepEqual(receipt.evidence.userStatements, [
    {
      quote: 'Aprobar todas (Recomendado)',
      provenance: 'odd/tasks/round-5-consumer-requests.md L5 (specs, scene titleVariant v0.2 OQ-4 naming convention)',
      date: '2026-11-26'
    },
    {
      quote: 'Aprobar (Recomendado)',
      provenance:
        'odd/tasks/round-5-consumer-requests.md L9 (plan, scene titleVariant v0.2 D2 registry receipt for the newly named convention)',
      date: '2026-11-27'
    }
  ]);
  const log = fs.readFileSync(resolve(root, 'odd/tasks/round-5-consumer-requests.md'), 'utf8');
  for (const { quote } of receipt.evidence.userStatements) {
    assert.ok(log.includes(`"${quote}"`), `The task log must hold the owner's answer: ${quote}`);
  }
  // The approved spec and plan payloads (their line-start first heading through EOF) are the recorded digests, and
  // the spec quotes the convention's three texts in its table of new proposals.
  const payload = (file, heading) => {
    const text = fs.readFileSync(resolve(root, file), 'utf8');
    return text.slice(text.search(heading));
  };
  const specPath = 'docs/components/hero/v0.2/spec.md';
  const planPath = 'docs/components/hero/v0.2/implementation-plan.md';
  const specPayload = payload(specPath, /^## 1\. Purpose and scope$/m);
  assert.equal(receipt.evidence.specPath, specPath);
  assert.equal(receipt.evidence.specPayloadSHA256, digest(Buffer.from(specPayload)));
  assert.equal(
    receipt.evidence.specPayloadSHA256,
    'sha256:170160c2115a7b7b29b5743a046b7a08187c3f1fc821577e2ae9f192ac0a2474'
  );
  assert.equal(receipt.evidence.planPath, planPath);
  assert.equal(
    receipt.evidence.planPayloadSHA256,
    digest(Buffer.from(payload(planPath, /^## 1\. Authority and gates$/m)))
  );
  assert.equal(
    receipt.evidence.planPayloadSHA256,
    'sha256:791a3fdfa8dfff2a84ff597215e11164f15c3468ac443e17f238ffa88b7de0de'
  );
  // The three amendment notes ride on the same approval record as the shared spec.
  for (const note of [
    'docs/components/closing/v0.2/amendment.md',
    'docs/components/chapter-break/v0.2/amendment.md',
    'docs/components/lab-stage/v0.2/amendment.md'
  ]) {
    assert.ok(fs.existsSync(resolve(root, note)), note);
  }
  assert.match(receipt.evidence.interpretation, /not native review authority/i);
  assert.deepEqual(receipt.priorReceipts, []);
  assert.deepEqual(receipt.semanticAmendments, []);
  assert.deepEqual(receipt.previouslyProposedNowApproved, ['heading-title-variant']);
  assert.deepEqual(
    receipt.entries.map(({ scope }) => scope),
    ['convention:heading-title-variant']
  );
  const id = 'heading-title-variant';
  const meaning =
    'Display-title typography recipe of the heading slot a composite component owns, chosen from the Heading recipes that component supports.';
  const whenToUse =
    "A composite renders its title through Heading and lets the consumer pick one of a small finite set of Heading's existing recipes so the title fits the container it sits in; the rank stays on `level`.";
  const avoid =
    "The component's own visual treatment (use `variant`), heading rank, dimension presets (use `size`), colour tone, accent layout, arbitrary font sizes or CSS values.";
  const entry = registry.find((item) => item.id === id);
  assert.ok(entry);
  assert.equal(entry.name, 'titleVariant');
  assert.equal(entry.meaning, meaning);
  assert.equal(entry.whenToUse, whenToUse);
  assert.equal(entry.avoid, avoid);
  // The spec writes the three texts as prose (lower-case first letter, no final period); the registry holds them as
  // sentences, and nothing else differs.
  for (const field of [meaning, whenToUse, avoid]) {
    assert.ok(specPayload.includes(field.charAt(0).toLowerCase() + field.slice(1, -1)), field);
  }
  assert.ok(specPayload.includes(`semantic ID \`${id}\`, name \`titleVariant\``));
  // Convention approval stays separate from the spec approval: only this scoped receipt promotes the entry.
  assert.equal(entry.status, 'approved');
  const { approval, usages, ...convention } = entry;
  assert.deepEqual(approval, {
    reference,
    scope: `convention:${id}`,
    contentHash: props.conventionHash(entry)
  });
  assert.deepEqual(
    receipt.entries.find(({ scope }) => scope === approval.scope),
    {
      scope: approval.scope,
      contentHash: approval.contentHash,
      convention,
      // The immutable receipt binds the reviewed Closing v0.2 source; live usages are checked below.
      source: {
        ...scenes[0].source,
        revision: 'sha256:41b07659f7deb7c3f1ab36e2648117ec5d45f534651c5e1747e7626d6682bb8b'
      }
    }
  );
  assert.deepEqual(entry.aliases, []);
  assert.deepEqual(entry.exceptions, []);
  const type = "'hero' | 'show' (optional; default 'hero'; any other runtime value resolves to 'hero')";
  assert.deepEqual(
    usages,
    scenes.map(({ component, source }) => ({ component, type, status: 'existing', source }))
  );
  assert.deepEqual(historicalRegistry([entry]), []);
  // The name is free: no other canonical name or alias is titleVariant, so the validator accepts the new concept.
  assert.deepEqual(
    registry
      .filter((item) => item.name === 'titleVariant' || item.aliases.includes('titleVariant'))
      .map((item) => item.id),
    [id]
  );
  // Changed semantic content or a dropped approval invalidates the entry; a recomputed digest is not consent.
  const changed = structuredClone(registry);
  changed.find((item) => item.id === id).meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
  const unapproved = structuredClone(registry);
  unapproved.find((item) => item.id === id).approval = null;
  assert.throws(() => validate(unapproved), /approval/i);
  // The seven reused conventions keep their approved status, gain no exception and carry the live revision of each
  // scene; no other entry lists a scene file.
  const shared = [
    'scene-media',
    'heading-title',
    'heading-level',
    'heading-eyebrow',
    'trailing-text-accent',
    'section-lede'
  ];
  const reused = new Map([
    ['Closing', shared],
    ['Hero', [...shared, 'scene-social']],
    ['ChapterBreak', shared],
    ['LabStage', shared]
  ]);
  for (const { component, path, source } of scenes) {
    const own = registry.flatMap((item) =>
      item.usages.filter((usage) => usage.source.path === path).map((usage) => ({ id: item.id, usage }))
    );
    assert.deepEqual(own.map(({ id: entryId }) => entryId).sort(), [id, ...reused.get(component)].sort(), component);
    for (const { id: entryId, usage } of own) {
      assert.equal(usage.component, component, entryId);
      assert.equal(usage.source.revision, source.revision, `${component} ${entryId}`);
      if (entryId !== id) {
        const existing = registry.find((item) => item.id === entryId);
        assert.equal(existing.status, 'approved', entryId);
        assert.deepEqual(
          existing.exceptions.filter(({ scope }) => scope === component),
          [],
          entryId
        );
        assert.equal(usage.status, 'existing', entryId);
      }
    }
  }
  validate(registry);
});

test('NowCard binds the scoped owner approval of the leading-status-presentation convention and its reviewed source revision (#564)', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/now-card/v0.4/prop-naming-approval.json';
  assert.ok(fs.existsSync(resolve(root, reference)), 'The NowCard statusPresentation naming receipt must be recorded');
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const path = 'packages/ui/src/molecules/now-card/types.ts';
  const source = { path, symbol: 'NowCardProps', revision: digest(fs.readFileSync(resolve(root, path))) };
  // The receipt carries the owner's verbatim answer and binds the approved form of the exact convention payload.
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.deepEqual(receipt.evidence.userStatements, [
    {
      quote: 'Aprobar todo (Recomendado)',
      provenance:
        'odd/tasks/round-5-consumer-requests.md L13 (cataloging, spec and plan, NowCard v0.4 OQ-4 naming convention and D5 registry receipt for the newly named convention)',
      date: '2026-11-27'
    }
  ]);
  const log = fs.readFileSync(resolve(root, 'odd/tasks/round-5-consumer-requests.md'), 'utf8');
  for (const { quote } of receipt.evidence.userStatements) {
    assert.ok(log.includes(`"${quote}"`), `The task log must hold the owner's answer: ${quote}`);
    assert.ok(
      fs.readFileSync(resolve(root, 'docs/components/now-card/v0.4/approval.md'), 'utf8').includes(`"${quote}"`),
      `The approval record must hold the owner's answer: ${quote}`
    );
  }
  // The approved spec and plan payloads (their line-start first heading through EOF) are the recorded digests, and
  // the spec quotes the convention's three texts in its table of the new convention.
  const payload = (file, heading) => {
    const text = fs.readFileSync(resolve(root, file), 'utf8');
    return text.slice(text.search(heading));
  };
  const specPath = 'docs/components/now-card/v0.4/spec.md';
  const planPath = 'docs/components/now-card/v0.4/implementation-plan.md';
  const specPayload = payload(specPath, /^## 1\. Purpose and scope$/m);
  assert.equal(receipt.evidence.specPath, specPath);
  assert.equal(receipt.evidence.specPayloadSHA256, digest(Buffer.from(specPayload)));
  assert.equal(
    receipt.evidence.specPayloadSHA256,
    'sha256:50b9141f4c26fd01aa5016af57c1ebd3221cdc44b839c94b9a17a882cb456b39'
  );
  assert.equal(receipt.evidence.planPath, planPath);
  assert.equal(
    receipt.evidence.planPayloadSHA256,
    digest(Buffer.from(payload(planPath, /^## 1\. Authority and gates$/m)))
  );
  assert.equal(
    receipt.evidence.planPayloadSHA256,
    'sha256:5a50e7a2c3a3cb95f715040ae87c9e16e4be98914d4cebc1c126698466ca1551'
  );
  assert.match(receipt.evidence.interpretation, /not native review authority/i);
  assert.deepEqual(receipt.priorReceipts, []);
  assert.deepEqual(receipt.semanticAmendments, []);
  assert.deepEqual(receipt.previouslyProposedNowApproved, ['leading-status-presentation']);
  assert.deepEqual(
    receipt.entries.map(({ scope }) => scope),
    ['convention:leading-status-presentation']
  );
  const id = 'leading-status-presentation';
  const meaning =
    'How a heading-owning card presents its leading status slot: the supplied node at its content width, or a full-width status band that the card paints around it.';
  const whenToUse =
    'A card that renders a consumer-supplied status node before its heading offers a small finite choice of how that slot is presented, with the default leaving the node as supplied.';
  const avoid =
    "The component's own visual treatment (use `variant`), the status node's tone or treatment, lifecycle presentation (use `status`), dimension presets (use `size`), arbitrary widths or CSS values.";
  const entry = registry.find((item) => item.id === id);
  assert.ok(entry);
  assert.equal(entry.name, 'statusPresentation');
  assert.equal(entry.meaning, meaning);
  assert.equal(entry.whenToUse, whenToUse);
  assert.equal(entry.avoid, avoid);
  // The spec quotes the three texts as the registry holds them, and nothing else differs.
  for (const field of [meaning, whenToUse, avoid]) {
    assert.ok(specPayload.includes(`"${field}"`), field);
  }
  assert.ok(specPayload.includes(`semantic ID \`${id}\`, name \`statusPresentation\``));
  // Convention approval stays separate from the spec approval: only this scoped receipt promotes the entry.
  assert.equal(entry.status, 'approved');
  const { approval, usages, ...convention } = entry;
  assert.deepEqual(approval, {
    reference,
    scope: `convention:${id}`,
    contentHash: props.conventionHash(entry)
  });
  assert.deepEqual(
    receipt.entries.find(({ scope }) => scope === approval.scope),
    {
      scope: approval.scope,
      contentHash: approval.contentHash,
      convention,
      // Keep the approved NowCard v0.4 receipt separate from the current usage revision.
      source: { ...source, revision: 'sha256:cb4f5e4ccf91666842b318fea264723dd64753a5e0bbef392c4f21c4ca49873a' }
    }
  );
  assert.deepEqual(entry.aliases, []);
  assert.deepEqual(entry.exceptions, []);
  const type = "'badge' | 'band' (optional; default 'badge'; any other runtime value resolves to 'badge')";
  assert.deepEqual(usages, [{ component: 'NowCard', type, status: 'existing', source }]);
  assert.deepEqual(historicalRegistry([entry]), []);
  // The name is free: no other canonical name or alias is statusPresentation, so the validator accepts the concept.
  assert.deepEqual(
    registry
      .filter((item) => item.name === 'statusPresentation' || item.aliases.includes('statusPresentation'))
      .map((item) => item.id),
    [id]
  );
  // Changed semantic content or a dropped approval invalidates the entry; a recomputed digest is not consent.
  const changed = structuredClone(registry);
  changed.find((item) => item.id === id).meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
  const unapproved = structuredClone(registry);
  unapproved.find((item) => item.id === id).approval = null;
  assert.throws(() => validate(unapproved), /approval/i);
  // The four reused conventions keep their approved status, gain no exception and carry the live revision of the
  // file; no other entry lists it.
  const own = registry.flatMap((item) =>
    item.usages.filter((usage) => usage.source.path === path).map((usage) => ({ id: item.id, usage }))
  );
  assert.deepEqual(
    own.map(({ id: entryId }) => entryId).sort(),
    [id, 'heading-level', 'heading-title', 'leading-status-badge', 'preset-dimensions'].sort()
  );
  for (const { id: entryId, usage } of own) {
    assert.equal(usage.component, 'NowCard', entryId);
    assert.equal(usage.source.revision, source.revision, entryId);
    if (entryId !== id) {
      const existing = registry.find((item) => item.id === entryId);
      assert.equal(existing.status, 'approved', entryId);
      assert.deepEqual(
        existing.exceptions.filter(({ scope }) => scope === 'NowCard'),
        [],
        entryId
      );
      assert.equal(usage.status, 'existing', entryId);
    }
  }
  validate(registry);
});

test('Grid binds its scoped owner approval for four new conventions, reuses three approved ones and binds every reviewed source revision (#395)', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/grid/v0.1/prop-naming-approval.json';
  assert.ok(fs.existsSync(resolve(root, reference)), 'The Grid naming receipt must be recorded');
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const path = 'packages/ui/src/primitives/grid/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const gridSource = { path, symbol: 'GridProps', revision };
  const itemSource = { path, symbol: 'GridItemProps', revision };
  // The receipt carries the owner's verbatim answers and binds the approved form of the exact convention payloads.
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.deepEqual(receipt.evidence.userStatements, [
    {
      quote: '`columnCount` (Recomendado)',
      provenance: 'odd/tasks/layout-grid-395.md L4 (name, Grid v0.1 OQ-1 column-count prop)',
      date: '2026-11-27'
    },
    {
      quote: 'Aprobar (Recomendado)',
      provenance:
        'odd/tasks/layout-grid-395.md L4 (approval, Grid v0.1 spec and plan, OQ-6 conventions and D3 registry receipts for the newly named conventions)',
      date: '2026-11-27'
    }
  ]);
  const log = fs.readFileSync(resolve(root, 'odd/tasks/layout-grid-395.md'), 'utf8');
  const approvalRecord = fs.readFileSync(resolve(root, 'docs/components/grid/v0.1/approval.md'), 'utf8');
  for (const { quote } of receipt.evidence.userStatements) {
    assert.ok(log.includes(`"${quote}"`), `The task log must hold the owner's answer: ${quote}`);
    assert.ok(approvalRecord.includes(`"${quote}"`), `The approval record must hold the owner's answer: ${quote}`);
  }
  // The approved spec and plan payloads (their line-start first heading through EOF) are the recorded digests, and
  // the spec quotes each convention's text in its table of the new conventions.
  const payload = (file, heading) => {
    const text = fs.readFileSync(resolve(root, file), 'utf8');
    return text.slice(text.search(heading));
  };
  const specPath = 'docs/components/grid/v0.1/spec.md';
  const planPath = 'docs/components/grid/v0.1/implementation-plan.md';
  const specPayload = payload(specPath, /^## 1\. Purpose and scope$/m);
  assert.equal(receipt.evidence.specPath, specPath);
  assert.equal(receipt.evidence.specPayloadSHA256, digest(Buffer.from(specPayload)));
  assert.equal(
    receipt.evidence.specPayloadSHA256,
    'sha256:b7de8109cea062361a1f2847400032eec460fc65d47dbd014ccc72b2f17ca885'
  );
  assert.equal(receipt.evidence.planPath, planPath);
  assert.equal(
    receipt.evidence.planPayloadSHA256,
    digest(Buffer.from(payload(planPath, /^## 1\. Authority and gates$/m)))
  );
  assert.equal(
    receipt.evidence.planPayloadSHA256,
    'sha256:46fb0348e4971d4b582ca5de3f949ba956b699c8abfa04af407bbe77871b5500'
  );
  assert.match(receipt.evidence.interpretation, /not native review authority/i);
  assert.deepEqual(receipt.priorReceipts, []);
  assert.deepEqual(receipt.semanticAmendments, []);
  assert.deepEqual(receipt.previouslyProposedNowApproved, [
    'grid-columns',
    'layout-collapse-below',
    'grid-item-span',
    'grid-item-row-span'
  ]);
  assert.deepEqual(
    receipt.entries.map(({ scope }) => scope),
    [
      'convention:grid-columns',
      'convention:layout-collapse-below',
      'convention:grid-item-span',
      'convention:grid-item-row-span'
    ]
  );
  const expectedNew = [
    [
      'grid-columns',
      'columnCount',
      'Number of equal-width columns of a grid layout container.',
      'A reusable grid layout container exposes a small finite set of equal column counts.',
      'Table column definitions (use `columns`), explicit track sizes or templates, item spans (use `span`) and responsive breakpoints (use `collapseBelow`).',
      { component: 'Grid', type: '1 | 2 | 3 | 4 | 12 (default 1)', source: gridSource }
    ],
    [
      'layout-collapse-below',
      'collapseBelow',
      'Viewport width in CSS pixels at and below which a layout container drops to a single column; above it the container keeps its columns.',
      'A grid layout container offers a small finite set of inclusive viewport thresholds at which its columns stack.',
      'Container-relative thresholds, arbitrary pixel values, automatic responsive detection and changing the order of the children.',
      { component: 'Grid', type: '860 | 1080 (inclusive; absent never collapses)', source: gridSource }
    ],
    [
      'grid-item-span',
      'span',
      'Number of grid columns that one item of a grid layout container occupies.',
      "A grid item part places itself by a finite column span in the container's automatic flow.",
      'Explicit start or end lines, reordering the items, column counts of the container (use `columnCount`) and native table cell attributes.',
      { component: 'GridItem', type: '1 | … | 12', source: itemSource }
    ],
    [
      'grid-item-row-span',
      'rowSpan',
      'Number of implicit grid rows that one item of a grid layout container occupies.',
      'A grid item part stretches over a finite number of rows next to items that span fewer.',
      'Explicit row lines or templates, reordering the items, column spans (use `span`) and native table cell attributes.',
      { component: 'GridItem', type: '1 | 2 | 3 | 4', source: itemSource }
    ]
  ];
  for (const [id, name, meaning, whenToUse, avoid, usage] of expectedNew) {
    const entry = registry.find((item) => item.id === id);
    assert.ok(entry, id);
    assert.equal(entry.name, name, id);
    assert.equal(entry.meaning, meaning, id);
    assert.equal(entry.whenToUse, whenToUse, id);
    assert.equal(entry.avoid, avoid, id);
    // The spec quotes the three texts as the registry holds them, and names the concept.
    for (const field of [meaning, whenToUse, avoid]) {
      assert.ok(specPayload.includes(field), `${id}: ${field}`);
    }
    assert.ok(specPayload.includes(`name \`${name}\``), `${id}: the spec names ${name}`);
    // Convention approval stays separate from the spec approval: only this scoped receipt promotes the entry.
    assert.equal(entry.status, 'approved', id);
    const { approval, usages, ...convention } = entry;
    assert.deepEqual(approval, {
      reference,
      scope: `convention:${id}`,
      contentHash: props.conventionHash(entry)
    });
    assert.deepEqual(
      receipt.entries.find(({ scope }) => scope === approval.scope),
      { scope: approval.scope, contentHash: approval.contentHash, convention, source: usage.source },
      id
    );
    assert.deepEqual(entry.aliases, [], id);
    assert.deepEqual(entry.exceptions, [], id);
    assert.deepEqual(usages, [{ ...usage, status: 'existing' }], id);
    assert.deepEqual(historicalRegistry([entry]), [], id);
    // Changed semantic content or a dropped approval invalidates the entry; a recomputed digest is not consent.
    const changed = structuredClone(registry);
    changed.find((item) => item.id === id).meaning += ' Changed.';
    assert.throws(() => validate(changed), /approval/i, id);
    const unapproved = structuredClone(registry);
    unapproved.find((item) => item.id === id).approval = null;
    assert.throws(() => validate(unapproved), /approval/i, id);
  }
  // The column-count name is free of the table-columns convention: no exception to `columns` exists for Grid.
  assert.deepEqual(registry.find((item) => item.id === 'table-columns').name, 'columns');
  assert.deepEqual(
    registry.flatMap((item) => item.exceptions.filter(({ scope }) => /^Grid(Item)?$/.test(scope))),
    []
  );
  // The three reused entries keep their approved status and gain exactly the Grid usages.
  const reused = [
    [
      'layout-gap',
      [{ component: 'Grid', type: 'LayoutGap (0|1|2|3|4|5|6|7|8|10|12|14|16|20|24)', source: gridSource }]
    ],
    [
      'cross-axis-alignment',
      [{ component: 'Grid', type: 'LayoutAlignItems (start|center|end|stretch|baseline)', source: gridSource }]
    ],
    [
      'slot-composition',
      [
        { component: 'Grid', type: 'boolean (asChild)', source: gridSource },
        { component: 'GridItem', type: 'boolean (asChild)', source: itemSource }
      ]
    ]
  ];
  for (const [id, expectedUsages] of reused) {
    const entry = registry.find((item) => item.id === id);
    assert.equal(entry.status, 'approved', id);
    assert.deepEqual(
      entry.usages.filter(({ component }) => component === 'Grid' || component === 'GridItem'),
      expectedUsages.map((usage) => ({ ...usage, status: 'existing' })),
      id
    );
    // The frozen receipts compare the registry without the reviewed post-receipt usages.
    assert.deepEqual(
      historicalRegistry([entry]).flatMap(({ usages }) => usages.filter((usage) => usage.source.path === path)),
      [],
      id
    );
  }
  assert.deepEqual(
    registry
      .filter((item) => item.usages.some((usage) => usage.source.path === path))
      .map(({ id }) => id)
      .sort(),
    [...expectedNew.map(([id]) => id), ...reused.map(([id]) => id)].sort()
  );
  // Every registry usage of the file carries the live whole-file revision, so a late edit cannot go unnoticed.
  const own = registry.flatMap((item) => item.usages.filter((usage) => usage.source.path === path));
  assert.equal(own.length, 8);
  for (const usage of own) {
    assert.equal(usage.source.revision, revision);
  }
  validate(registry);
});

test('Text truncation binds its scoped owner approval and reviewed source', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/text/v0.3/prop-naming-approval.json';
  assert.ok(fs.existsSync(resolve(root, reference)), 'Text truncation approval receipt must be recorded');
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const entry = registry.find(({ id }) => id === 'single-line-text-truncation');
  assert.ok(entry);
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(receipt.evidence.date, '2026-11-22');
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar `truncate` (Recomendado)');
  assert.equal(receipt.evidence.amendmentPath, 'docs/components/text/v0.3/truncate-amendment.md');
  assert.equal(
    receipt.evidence.amendmentPayloadSHA256,
    'sha256:fd8f0fdebc2bfd898a51cee69f94685cc64a9f877045f151fea609b202fcd799'
  );
  const bytes = fs.readFileSync(resolve(root, receipt.evidence.amendmentPath));
  const heading = /^## 1\. Purpose and scope\n/m.exec(bytes.toString('utf8'));
  assert.ok(heading);
  assert.equal(
    digest(Buffer.from(bytes.toString('utf8').slice(heading.index))),
    receipt.evidence.amendmentPayloadSHA256
  );
  assert.ok(bytes.toString('utf8').includes(receipt.evidence.ownerChoice));
  const { approval, usages, ...convention } = entry;
  assert.equal(entry.status, 'approved');
  assert.equal(entry.name, 'truncate');
  assert.deepEqual(approval, {
    reference,
    scope: 'convention:single-line-text-truncation',
    contentHash: props.conventionHash(entry)
  });
  const path = 'packages/ui/src/primitives/text/types.ts';
  const source = {
    path,
    symbol: 'TextProps.truncate',
    revision: 'sha256:41a2d11b8fd42de6f7ec8fc8b05d203459c1dd93eb62b184b8f83e75ebe0f4fc'
  };
  assert.deepEqual(receipt.entries, [{ scope: approval.scope, contentHash: approval.contentHash, convention, source }]);
  assert.deepEqual(usages, [
    {
      component: 'Text',
      type: 'boolean (optional; default false)',
      status: 'existing',
      source: { ...source, revision: digest(fs.readFileSync(resolve(root, path))) }
    }
  ]);
  assert.deepEqual(historicalRegistry([entry]), []);
  validate(registry);
  const changed = structuredClone(registry);
  changed.find(({ id }) => id === entry.id).meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
});

test('Text binds its body foreground exception and reviewed Text and Heading sources', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/text/v0.2/foreground-exception-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const entry = registry.find(({ id }) => id === 'surface-material-tone');
  const exception = entry.exceptions.find((item) => item.scope === 'Text' && item.propName === 'foreground');
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.match(receipt.evidence.ownerChoice, /Aplica las recomendaciones/);
  assert.equal(
    receipt.evidence.amendmentPayloadSHA256,
    'sha256:8dc92d7052a5e2c70e6d54097d9d1b0abd1b8fa600253d021493ea5ff3842667'
  );
  assert.deepEqual(exception.approval, {
    reference,
    scope: 'exception:surface-material-tone:Text:foreground',
    contentHash: props.exceptionHash(exception)
  });
  const { usages } = entry;
  const convention = receipt.entries[0].convention;
  assert.equal(receipt.entries[0].scope, 'convention:surface-material-tone');
  assert.equal(receipt.entries[0].contentHash, props.conventionHash(convention));
  assert.deepEqual(convention.exceptions, [exception]);
  const path = 'packages/ui/src/primitives/text/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const { approval: _exceptionApproval, ...exceptionPayload } = exception;
  assert.deepEqual(receipt.entries[1], {
    scope: exception.approval.scope,
    contentHash: exception.approval.contentHash,
    exception: exceptionPayload,
    // The immutable receipt records the reviewed Text v0.2 source, not later working-tree revisions.
    source: {
      path,
      symbol: 'TextProps',
      revision: 'sha256:7c4907d2f3aa220550309b32a1262e2a4ed69ed940c586801115814f01217d7d'
    }
  });
  assert.match(
    usages.find(({ component }) => component === 'Text').type,
    /TextTone \(canvas\|raised; title accent\); tone\?: 'flood' \(eyebrow only\); TextForeground .*body foreground exception/
  );
  assert.doesNotMatch(usages.find(({ component }) => component === 'Heading').type, /eyebrow|tone\?: 'flood'/);
  assert.match(
    registry.find(({ id }) => id === 'visual-treatment').usages.find(({ component }) => component === 'Text').type,
    /body\|body-large\|lede/
  );
  const own = registry.flatMap((item) => item.usages.filter((usage) => usage.source.path === path));
  assert.equal(own.length, 11);
  for (const usage of own) {
    assert.equal(usage.source.revision, revision);
    assert.ok(['TextProps', 'HeadingProps', 'TextProps.truncate'].includes(usage.source.symbol));
  }
  for (const prior of receipt.priorReceipts) {
    assert.equal(prior.wholeFileSHA256, digest(fs.readFileSync(resolve(root, relocatedReceiptPath(prior.path)))));
  }
  const [amendment] = receipt.semanticAmendments;
  const previous = JSON.parse(fs.readFileSync(resolve(root, amendment.previousReference), 'utf8')).entries.find(
    ({ convention: item }) => item.id === entry.id
  );
  assert.equal(amendment.previousContentHash, previous.contentHash);
  assert.equal(props.conventionHash(previous.convention), previous.contentHash);
  assert.deepEqual({ ...convention, exceptions: [] }, previous.convention);
  validate(registry);
  const changed = structuredClone(registry);
  changed.find(({ id }) => id === entry.id).exceptions[0].reason += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
});

test('Heading binds its compact foreground exception and preserves the Text receipt', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/panel/v0.3/heading-foreground-exception-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const current = registry.find(({ id }) => id === 'surface-material-tone');
  const entry = beforePostChainAmendments(current, root);
  const exception = entry.exceptions.find((item) => item.scope === 'Heading' && item.propName === 'foreground');
  const { approval: binding, usages, ...convention } = entry;
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.match(receipt.evidence.ownerChoice, /Aplica las recomendaciones/);
  const amendmentBytes = fs.readFileSync(resolve(root, 'docs/components/panel/v0.3/band-heading-amendment.md'));
  const payload = amendmentBytes.subarray(amendmentBytes.indexOf(Buffer.from('## 1. Purpose and scope')));
  assert.equal(receipt.evidence.amendmentPayloadSHA256, digest(payload));
  assert.deepEqual(binding, {
    reference,
    scope: 'convention:surface-material-tone',
    contentHash: props.conventionHash(entry)
  });
  assert.deepEqual(receipt.entries[0], { scope: binding.scope, contentHash: binding.contentHash, convention });
  assert.deepEqual(exception.approval, {
    reference,
    scope: 'exception:surface-material-tone:Heading:foreground',
    contentHash: props.exceptionHash(exception)
  });
  const { approval: _exceptionApproval, ...exceptionPayload } = exception;
  const path = 'packages/ui/src/primitives/text/types.ts';
  assert.deepEqual(receipt.entries[1], {
    scope: exception.approval.scope,
    contentHash: exception.approval.contentHash,
    exception: exceptionPayload,
    // The immutable receipt records the source reviewed at approval, not later working-tree revisions.
    source: {
      path,
      symbol: 'HeadingProps',
      revision: 'sha256:0d73906f1500925d27c220ca2ec883a36ad21ac28c063b29d318757bb932b69c'
    }
  });
  const headingUsage = usages.find(({ component }) => component === 'Heading');
  assert.equal(headingUsage.source.revision, digest(fs.readFileSync(resolve(root, path))));
  assert.match(headingUsage.type, /TextTone.*TextForeground.*compact/);
  assert.match(
    registry.find(({ id }) => id === 'visual-treatment').usages.find(({ component }) => component === 'Heading').type,
    /compact/
  );
  for (const prior of receipt.priorReceipts) {
    assert.equal(prior.wholeFileSHA256, digest(fs.readFileSync(resolve(root, prior.path))));
  }
  const [amendment] = receipt.semanticAmendments;
  const previous = JSON.parse(fs.readFileSync(resolve(root, amendment.previousReference), 'utf8')).entries[0];
  assert.equal(amendment.previousContentHash, previous.contentHash);
  assert.equal(previous.contentHash, props.conventionHash(previous.convention));
  assert.deepEqual(
    { ...convention, exceptions: convention.exceptions.filter(({ scope }) => scope !== 'Heading') },
    previous.convention
  );
  validate(registry);
});

test('SectionNav binds accessible-name exceptions and their source evidence', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/section-nav/v0.1/accessible-name-exceptions-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const current = registry.find(({ id }) => id === 'accessible-name');
  // The later ColorSwatchGroup exception must not rewrite the SectionNav receipt's pre-image.
  const entry = registryBeforeSemanticAmendments([current], reference)[0];
  assert.equal(receipt.evidence.ownerChoice, 'Excepciones de accessible-name con comprobante nuevo (Recomendado)');
  assert.equal(entry.approval.reference, reference);
  assert.equal(entry.approval.contentHash, props.conventionHash(entry));
  const { approval: _approval, usages, ...convention } = entry;
  assert.deepEqual(receipt.entries[0], {
    scope: 'convention:accessible-name',
    contentHash: props.conventionHash(entry),
    convention
  });
  const path = 'packages/ui/src/organisms/section-nav/types.ts';
  for (const propName of ['disclosureLabel', 'nextLabel']) {
    const exception = entry.exceptions.find((item) => item.scope === 'SectionNav' && item.propName === propName);
    assert.equal(exception.approval.contentHash, props.exceptionHash(exception));
    const record = receipt.entries.find((item) => item.scope === `exception:accessible-name:SectionNav:${propName}`);
    assert.equal(record.contentHash, props.exceptionHash(exception));
    // The v0.1 receipt binds the file the owner reviewed; later amendments move the live file, as the literal
    // revisions elsewhere in this suite already do. The live-file comparison stays on the registry usages.
    assert.deepEqual(record.source, {
      path,
      symbol: 'SectionNavProps',
      revision: 'sha256:bc0f8e59bd0b872d303a0f78c35a5fea2cdbeae5bb2ce07f1e5b4b6801b9620a'
    });
    assert.deepEqual(record.exception, { scope: exception.scope, propName, reason: exception.reason });
  }
  assert.equal(usages.filter((usage) => usage.component === 'SectionNav').length, 1);
  for (const prior of receipt.priorReceipts) {
    assert.equal(prior.wholeFileSHA256, digest(fs.readFileSync(resolve(root, prior.path))));
  }
  const [amendment] = receipt.semanticAmendments;
  const previous = JSON.parse(fs.readFileSync(resolve(root, amendment.previousReference), 'utf8')).entries.find(
    ({ convention: item }) => item.id === entry.id
  );
  assert.equal(amendment.previousContentHash, previous.contentHash);
  assert.equal(props.conventionHash(previous.convention), previous.contentHash);
  validate(registry);
  const changed = structuredClone(registry);
  changed.find(({ id }) => id === entry.id).exceptions[0].reason += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
});

test('ColorSwatchGroup binds its scoped naming exception and reviewed usages without rewriting history', () => {
  const reference = 'docs/components/color-swatch-group/v0.1/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const entry = registry.find(({ id }) => id === 'accessible-name');
  const path = 'packages/ui/src/molecules/color-swatch-group/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.evidence.ownerChoice, 'Sí, igual que el 1 y 2');
  assert.equal(receipt.evidence.specPath, 'docs/components/color-swatch-group/v0.1/spec.md');
  assert.equal(receipt.evidence.specWholeFileSHA256, digest(fs.readFileSync(resolve(root, receipt.evidence.specPath))));
  assert.match(receipt.evidence.interpretation, /no broader naming convention change or global alias/);
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  for (const prior of receipt.priorReceipts) {
    assert.equal(prior.wholeFileSHA256, digest(fs.readFileSync(resolve(root, prior.path))), prior.path);
  }
  assert.ok(laterReceipts('docs/components/panel/v0.3/heading-foreground-exception-approval.json').has(reference));
  const [amendment] = receipt.semanticAmendments;
  assert.equal(amendment.id, 'accessible-name');
  assert.deepEqual(amendment.changedFields, ['exceptions']);
  assert.equal(
    amendment.previousReference,
    'docs/components/section-nav/v0.1/accessible-name-exceptions-approval.json'
  );
  const previous = JSON.parse(fs.readFileSync(resolve(root, amendment.previousReference), 'utf8')).entries.find(
    ({ scope }) => scope === 'convention:accessible-name'
  );
  assert.equal(amendment.previousContentHash, previous.contentHash);
  assert.equal(previous.contentHash, props.conventionHash(previous.convention));
  const exception = entry.exceptions.find(
    (item) => item.scope === 'ColorSwatchGroup' && item.propName === 'customLabel'
  );
  assert.ok(exception);
  assert.equal(exception.reason, 'Names the separate optional native color input while label names the group');
  assert.deepEqual(exception.approval, {
    reference,
    scope: 'exception:accessible-name:ColorSwatchGroup:customLabel',
    contentHash: props.exceptionHash(exception)
  });
  const { approval, usages: _usages, ...convention } = entry;
  assert.deepEqual(approval, {
    reference,
    scope: 'convention:accessible-name',
    contentHash: props.conventionHash(entry)
  });
  assert.deepEqual(receipt.entries[0], { scope: approval.scope, contentHash: approval.contentHash, convention });
  assert.deepEqual(
    { ...convention, exceptions: convention.exceptions.filter((item) => item.scope !== 'ColorSwatchGroup') },
    previous.convention
  );
  const { approval: _exceptionApproval, ...exceptionPayload } = exception;
  assert.deepEqual(receipt.entries[1], {
    scope: exception.approval.scope,
    contentHash: exception.approval.contentHash,
    exception: exceptionPayload,
    // The receipt is an immutable approval record: it keeps the source revision reviewed at approval time.
    source: {
      path,
      symbol: 'ColorSwatchGroupProps.customLabel',
      revision: 'sha256:6e52ed0be8db660730c84b1cd9d1cf0ed7bc974dc75947a24854c0bafdcf71c4'
    }
  });
  for (const [id, component, type, symbol] of [
    ['accessible-name', 'ColorSwatchGroup', 'string (required visible group name)', 'ColorSwatchGroupProps.label'],
    [
      'accessible-name',
      'ColorSwatchGroupOption',
      'string (accessible preset name; visually hidden)',
      'ColorSwatchGroupOption.label'
    ],
    ['choice-options', 'ColorSwatchGroup', 'ColorSwatchGroupOption[]', 'ColorSwatchGroupProps.options'],
    [
      'primary-value',
      'ColorSwatchGroup',
      'string (required controlled six-digit hexadecimal color)',
      'ColorSwatchGroupProps.value'
    ],
    [
      'primary-value',
      'ColorSwatchGroupOption',
      'string (opaque six-digit hexadecimal preset color)',
      'ColorSwatchGroupOption.value'
    ],
    [
      'interactive-value-change',
      'ColorSwatchGroup',
      '(value: string) => void (required user-request callback)',
      'ColorSwatchGroupProps.onValueChange'
    ],
    ['preset-dimensions', 'ColorSwatchGroup', "'md' | 'sm'", 'ColorSwatchGroupProps.size'],
    ['visually-hidden-value', 'ColorSwatchGroup', 'boolean', 'ColorSwatchGroupProps.hideValue']
  ]) {
    const actual = registry.find((item) => item.id === id)?.usages.filter((usage) => usage.component === component);
    assert.deepEqual(actual, [{ component, type, status: 'existing', source: { path, symbol, revision } }], id);
  }
  const own = registry.flatMap((item) => item.usages.filter((usage) => usage.source.path === path));
  assert.equal(own.length, 8);
  assert.equal(
    historicalRegistry(registry)
      .flatMap((item) => item.usages)
      .some((usage) => usage.source.path === path),
    false
  );
  const projected = registryBeforeSemanticAmendments([entry], amendment.previousReference)[0];
  assert.deepEqual(projected.exceptions, previous.convention.exceptions);
  assert.deepEqual(projected.approval, {
    reference: amendment.previousReference,
    scope: previous.scope,
    contentHash: previous.contentHash
  });
  validate(registry);
  const broadened = structuredClone(registry);
  const changed = broadened.find(({ id }) => id === 'accessible-name');
  changed.exceptions.find((item) => item.scope === 'ColorSwatchGroup').reason += ' Broadened.';
  assert.throws(() => validate(broadened), /approval/i);
  assert.notEqual(props.conventionHash(changed), receipt.entries[0].contentHash);
});

test('Quorb #710 records the new prop names without granting global convention approval', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  for (const [id, name, component, type, path, symbol] of [
    [
      'visually-hidden-value',
      'hideValue',
      'ColorSwatchGroup',
      'boolean',
      'packages/ui/src/molecules/color-swatch-group/types.ts',
      'ColorSwatchGroupProps.hideValue'
    ],
    [
      'ring-density',
      'density',
      'GaugeGroup',
      "'default' | 'compact'",
      'packages/ui/src/molecules/gauge-group/types.ts',
      'GaugeGroupProps'
    ]
  ]) {
    const entry = registry.find((item) => item.id === id);
    assert.ok(entry, id);
    assert.equal(entry.name, name);
    assert.equal(entry.status, 'proposed');
    assert.equal(entry.approval, null);
    assert.deepEqual(entry.aliases, []);
    assert.deepEqual(entry.exceptions, []);
    assert.deepEqual(entry.usages, [
      {
        component,
        type,
        status: 'existing',
        source: { path, symbol, revision: digest(fs.readFileSync(resolve(root, path))) }
      }
    ]);
  }
});

test('Pixel widens the existing condition convention with recoverable approved history', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const entry = registry.find(({ id }) => id === 'consumer-selected-condition');
  const reference = 'docs/components/pixel/v0.1/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar plan y gates (Recomendado)');
  assert.equal(entry.approval.reference, reference);
  assert.equal(entry.approval.contentHash, props.conventionHash(entry));
  assert.equal(
    entry.meaning,
    'The consumer-selected interpretation of a measurement or position marker; values and domain are component-specific, independent of automatic thresholds.'
  );
  assert.equal(
    entry.whenToUse,
    "A component exposes a consumer-selected measurement condition or a position marker's condition, such as idle, past or active."
  );
  assert.equal(
    entry.avoid,
    "Visual variants, material tone, loading behavior, automatic threshold inference or deriving a collection's progress."
  );
  const { approval: _approval, usages, ...convention } = entry;
  assert.deepEqual(receipt.entries, [
    { scope: 'convention:consumer-selected-condition', contentHash: props.conventionHash(entry), convention }
  ]);
  const path = 'packages/ui/src/atoms/pixel/types.ts';
  assert.deepEqual(
    usages.find(({ component }) => component === 'Pixel'),
    {
      component: 'Pixel',
      type: 'PixelState (default idle)',
      status: 'existing',
      source: { path, symbol: 'PixelProps', revision: digest(fs.readFileSync(resolve(root, path))) }
    }
  );
  assert.deepEqual(
    usages.filter(({ component }) => component !== 'Pixel').map(({ component }) => component),
    ['GaugeGroupRing', 'Gauge', 'StatusDot']
  );
  for (const prior of receipt.priorReceipts) {
    assert.equal(prior.wholeFileSHA256, digest(fs.readFileSync(resolve(root, prior.path))));
  }
  const [amendment] = receipt.semanticAmendments;
  const previous = JSON.parse(fs.readFileSync(resolve(root, amendment.previousReference), 'utf8')).entries.find(
    ({ convention: item }) => item.id === entry.id
  );
  assert.equal(amendment.previousContentHash, previous.contentHash);
  assert.equal(props.conventionHash(previous.convention), previous.contentHash);
  validate(registry);
  const changed = structuredClone(registry);
  changed.find(({ id }) => id === entry.id).meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
});

test('CommunityCard records only its three approved heading usages', () => {
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const path = 'packages/ui/src/molecules/community-card/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const expected = [
    ['heading-title', 'string (required)'],
    ['heading-level', 'CommunityCardLevel'],
    ['heading-eyebrow', 'string']
  ];
  assert.deepEqual(
    actual
      .flatMap((entry) =>
        entry.usages
          .filter((usage) => usage.component.startsWith('CommunityCard') || usage.source.path === path)
          .map((usage) => [entry.id, usage])
      )
      .sort(([a], [b]) => a.localeCompare(b)),
    expected
      .map(([id, type]) => [
        id,
        {
          component: 'CommunityCard',
          type,
          status: 'existing',
          source: { path, symbol: 'CommunityCardProps', revision }
        }
      ])
      .sort(([a], [b]) => a.localeCompare(b))
  );
});
test('NowStrip records only its approved accessible-name usage', () => {
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const path = 'packages/ui/src/organisms/now-strip/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  assert.deepEqual(
    actual.flatMap((entry) =>
      entry.usages
        .filter((usage) => usage.component.startsWith('NowStrip') || usage.source.path === path)
        .map((usage) => [entry.id, usage])
    ),
    [
      [
        'accessible-name',
        {
          component: 'NowStrip',
          type: 'string (required visible group name)',
          status: 'existing',
          source: { path, symbol: 'NowStripProps', revision }
        }
      ]
    ]
  );
});
test('Footer records only its four approved navigation usages and the two approved section usages', () => {
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const path = 'packages/ui/src/organisms/footer/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const expected = [
    ['collection-items', 'FooterNavigation', 'FooterNavigationItem[] (required)', 'FooterNavigationProps'],
    ['accessible-name', 'FooterNavigation', 'string (required landmark name)', 'FooterNavigationProps'],
    ['accessible-name', 'FooterNavigationItem', 'string (required destination name)', 'FooterNavigationItem'],
    ['heading-level', 'FooterNavigation', 'FooterNavigationLevel (default 2)', 'FooterNavigationProps'],
    // Footer v0.4 (#561, #565): the two section conventions widened by its receipt.
    ['section-content-wrap', 'Footer', 'boolean (default false)', 'FooterProps'],
    ['section-register', 'Footer', "FooterRegister ('none' | 'grafito'; default none)", 'FooterProps']
  ];
  const sort = (a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b));
  assert.deepEqual(
    actual
      .flatMap((entry) =>
        entry.usages
          .filter((usage) => usage.component.startsWith('Footer') || usage.source.path === path)
          .map((usage) => [entry.id, usage])
      )
      .sort(sort),
    expected
      .map(([id, component, type, symbol]) => [
        id,
        { component, type, status: 'existing', source: { path, symbol, revision } }
      ])
      .sort(sort)
  );
});
test('TopBar records only its reviewed v0.3 and v0.4 prop usages', () => {
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const path = 'packages/ui/src/organisms/top-bar/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const expected = [
    ['accessible-name', 'string (required navigation landmark name)'],
    ['accessible-name', 'string (required compact trigger name)', 'TopBarMobileNavigation'],
    ['collection-items', 'TopBarItem[] (required ordered destinations)'],
    ['dismiss-label', 'string (required dismiss name)', 'TopBarMobileNavigation'],
    ['heading-title', 'string (required visible sheet title)', 'TopBarMobileNavigation'],
    ['navigation-intent', '(item: TopBarItem, event: MouseEvent<HTMLAnchorElement>) => void'],
    ['top-bar-initial-background', "'transparent' | 'solid' (default transparent)"],
    ['top-bar-content-width', "'content' | 'full' (default content)"],
    ['top-bar-mobile-navigation', 'TopBarMobileNavigation'],
    ['top-bar-end-mobile-placement', "'bar' | 'sheet' (default bar)", 'TopBarMobileNavigation']
  ];
  assert.deepEqual(
    actual
      .flatMap((entry) =>
        entry.usages
          .filter((usage) => usage.component.startsWith('TopBar') || usage.source.path === path)
          .map((usage) => [entry.id, usage])
      )
      .sort(([a], [b]) => a.localeCompare(b)),
    expected
      .map(([id, type, component = 'TopBar']) => [
        id,
        {
          component,
          type,
          status: 'existing',
          source: { path, symbol: component === 'TopBar' ? 'TopBarProps' : component, revision }
        }
      ])
      .sort(([a], [b]) => a.localeCompare(b))
  );
});
test('historical registry removes only exact reviewed convention and source pairs', () => {
  const reviewed = [{ conventionId: 'example', source: 'example.ts#ExampleProps' }];
  const accepted = { source: { path: 'example.ts', symbol: 'ExampleProps' } };
  const otherSymbol = { source: { path: 'example.ts', symbol: 'Unreviewed' } };
  const otherPath = { source: { path: 'other.ts', symbol: 'ExampleProps' } };
  const fixture = [
    { id: 'example', usages: [accepted, otherSymbol, otherPath], meaning: 'Unchanged' },
    { id: 'another', usages: [accepted] }
  ];
  assert.deepEqual(historicalRegistry(fixture, reviewed), [
    { ...fixture[0], usages: [otherSymbol, otherPath] },
    fixture[1]
  ]);
  assert.throws(() => assert.deepEqual(historicalRegistry(fixture, reviewed)[0].usages, []));
  assert.deepEqual(historicalRegistry(fixture, []), fixture);
});
const digest = (bytes) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
test('historical registry derives amendments from pinned receipts without filtering other usages', (t) => {
  const repo = testRepo(t, []);
  const convention = {
    id: 'test-approval',
    name: 'sample',
    meaning: 'The reviewed meaning.',
    whenToUse: 'For the sample.',
    avoid: 'Other uses.',
    status: 'approved',
    aliases: [],
    exceptions: []
  };
  const scope = `convention:${convention.id}`;
  const first = 'docs/first.json';
  const second = 'docs/second.json';
  const third = 'docs/third.json';
  const record = (value) => ({ scope, contentHash: props.conventionHash(value), convention: value });
  const writeReceipt = (reference, value, previousReference, previous) => {
    const priorReceipts = previous
      ? [{ path: previousReference, wholeFileSHA256: digest(repo.read(previousReference)) }]
      : [];
    const semanticAmendments = previous
      ? [
          {
            id: value.id,
            previousReference,
            previousContentHash: props.conventionHash(previous),
            changedFields: ['meaning']
          }
        ]
      : [];
    repo.write(
      reference,
      JSON.stringify({
        kind: 'human-approval-record',
        nativeReviewApproval: false,
        priorReceipts,
        semanticAmendments,
        entries: [record(value)]
      })
    );
  };
  const amended = { ...convention, meaning: 'One reviewed amendment.' };
  const current = { ...convention, meaning: 'A second reviewed amendment.' };
  writeReceipt(first, convention);
  writeReceipt(second, amended, first, convention);
  writeReceipt(third, current, second, amended);
  const usages = [{ source: { path: 'example.ts', symbol: 'ExampleProps' } }];
  const registry = [
    { ...current, approval: { reference: third, scope, contentHash: props.conventionHash(current) }, usages }
  ];
  assert.deepEqual(historicalRegistry(registry, [], repo.root), [
    { ...convention, approval: { reference: first, scope, contentHash: props.conventionHash(convention) }, usages }
  ]);
  repo.write(second, `${repo.read(second)}\n`);
  assert.throws(() => historicalRegistry(registry, [], repo.root), /Predecessor receipt bytes/);
});
test('LiveBandVod records the two L14 naming approvals and reviewed prop declarations', () => {
  const reference = 'docs/components/live-band/v0.2/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.evidence.reference, 'odd/tasks/website-backlog-v2.md L14');
  const spec = fs.readFileSync(resolve(root, receipt.evidence.specPath), 'utf8');
  const heading = /^## 1\. Purpose and scope$/m.exec(spec);
  assert.ok(heading);
  assert.equal(digest(spec.slice(heading.index)), receipt.evidence.specPayloadSHA256);
  const path = 'packages/ui/src/organisms/live-band/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const expected = [
    ['recording-thumbnail', 'thumbnail', "Pick<PhotoFrameProps, 'src' | 'alt'>"],
    ['recording-duration-text', 'durationText', 'string']
  ];
  assert.equal(receipt.entries.length, expected.length);
  for (const [id, name, type] of expected) {
    const scope = `convention:${id}`;
    const record = receipt.entries.find((item) => item.scope === scope);
    const { approval, usages, ...convention } = registry.find((item) => item.id === id);
    assert.deepEqual(convention, record.convention);
    assert.equal(convention.name, name);
    assert.equal(convention.status, 'approved');
    assert.deepEqual(approval, { reference, scope, contentHash: record.contentHash });
    assert.equal(props.conventionHash(convention), record.contentHash);
    assert.deepEqual(usages, [
      { component: 'LiveBandVod', type, status: 'existing', source: { path, symbol: 'LiveBandVodProps', revision } }
    ]);
  }
});
test('Indicator conventions bind exact owner-approved proposal bytes and actual reviewed usages', () => {
  const bytes = fs.readFileSync(resolve(root, indicatorReference));
  const text = bytes.toString('utf8');
  const heading = /^## Approved scopes\n/m.exec(text);
  assert.ok(heading);
  assert.equal(
    digest(Buffer.from(text.slice(heading.index))),
    // Corrected canonical after the 2026-10-31 link-only fix; see link-correction-record.md.
    'sha256:0634a27670d7fc00c1d66257c64c5dbe3fc5c892f04ad453dfe597403837070c'
  );
  assert.ok(text.includes('218403be9baee574e213cf1b06db1f7bd4d3951b20c7e24e593e90ef011fb062'));
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  // Union of both branch additions: two new approved conventions over the shared base; the
  // ArticleFeature naming additions add three more later in the chain.
  // AmbientBackground adds two directions; TopBar and Tabs each add two; Carousel and AppIcon add one each;
  // Dialog adds overlay scope and header layout; Collapsible adds two approved conventions; Panel adds one proposal.
  // AttachmentField adds four approved file-intake conventions.
  // Panel and Tabs fill add one approved shared convention (host-fill).
  // PhotoFrame adds image-fit in v0.5 and image-caption-placement in v0.6.
  // AttachmentField v0.2 adds the approved reset token; Text v0.3 adds truncation.
  // AlertDialog v0.2 adds its independently approved pending convention; Dialog v0.4 proposes two more.
  // StepMeter v0.1 proposes the step total.
  // DetailHeader v0.1 adds three approved content conventions (metadata, tags, external links).
  // Pagination v0.1 adds two approved page conventions (page count, page href).
  // Embed v0.1 adds one approved fallback convention.
  // Scene titleVariant v0.2 adds one approved display-title recipe convention.
  // NowCard v0.4 adds one approved status-presentation convention.
  // Grid v0.1 adds four approved layout conventions (column count, collapse threshold, item span, item row span).
  // TopBar v0.4 adds two approved compact navigation conventions.
  // HomeTemplate v0.3 adds the approved isotipo placement convention.
  // LiveBand v0.2 adds two approved recording metadata conventions.
  // ArticleFeatureCover v0.3 adds one approved decorative-mark convention.
  // SectionShell v0.2 adds one approved sizing policy.
  // NavList v0.4 adds one approved entry-action callback convention.
  // Quorb adds five approved Sidebar, GaugeGroup and Field naming conventions.
  // #710 proposes visually-hidden-value and ring-density.
  // #724 proposes progress-fill-color.
  // #731 proposes scroll-track-edge-fade, native-scrollbar-visibility and scroll-track-coverflow.
  // #740 proposes flag-country-code.
  // #761 adds the approved root-element-ref convention.
  // #776 adds one proposed Table alignment convention; both size usages reuse preset-dimensions.
  assert.equal(actual.length, 220);
  assert.equal(beforeIndicatorConventions(actual).length, 217);
  const source = 'packages/ui/src/atoms/indicator/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, source)));
  for (const [id, proposed, approved] of indicatorConventions) {
    const entry = actual.find((entry) => entry.id === id);
    assert.ok(entry, id);
    assert.equal(entry.status, 'approved', id);
    assert.equal(indicatorProposalHash(entry), 'sha256:' + proposed, id);
    assert.equal(props.conventionHash(entry), 'sha256:' + approved, id);
    assert.deepEqual(entry.approval, {
      reference: indicatorReference,
      scope: 'convention:' + id,
      contentHash: 'sha256:' + approved
    });
    assert.deepEqual(entry.aliases, []);
    assert.deepEqual(entry.exceptions, []);
    assert.equal(entry.usages.length, 1);
    assert.equal(entry.usages[0].component, 'Indicator');
    assert.equal(entry.usages[0].status, 'existing');
    assert.deepEqual(entry.usages[0].source, { path: source, symbol: 'IndicatorProps', revision });
    const broadened = structuredClone(entry);
    broadened.meaning += ' Broadened.';
    broadened.approval.contentHash = props.conventionHash(broadened);
    assert.notEqual(
      indicatorProposalHash(broadened),
      'sha256:' + proposed,
      'Rehashing cannot grant different semantics'
    );
  }
  assert.deepEqual(
    actual
      .filter((entry) => entry.usages.some((usage) => usage.component === 'Indicator'))
      .map(({ id }) => id)
      .sort(),
    [
      'anchor-corner-position',
      'corner-badge-icon',
      'indicator-count',
      'indicator-count-cap',
      'preset-dimensions',
      'surface-material-tone',
      'visual-treatment'
    ]
  );
  const avatar = actual.flatMap((entry) =>
    entry.usages.filter((usage) => usage.source.path === 'packages/ui/src/atoms/avatar/types.ts')
  );
  // corner-badge-icon lost its Avatar usage when the badgeIcon prop was removed (S10).
  assert.equal(avatar.length, 3);
  for (const usage of avatar) {
    assert.equal(usage.source.symbol, 'AvatarProps');
    assert.equal(usage.source.revision, digest(fs.readFileSync(resolve(root, usage.source.path))));
  }
});
test('Collapsible v0.5 conventions bind delegated approval and reviewed usages', () => {
  const reference = 'docs/components/collapsible/v0.5/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(registry);
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(
    receipt.evidence.amendmentCanonicalSHA256,
    'sha256:ece44f5ae7a7a27fcbe7c8dfc4e646e1b8bb9c1f2195e520884e3e1626f7d11c'
  );
  assert.deepEqual(
    receipt.entries.map(({ convention }) => convention.id),
    ['disclosure-presence', 'disclosure-motion']
  );
  for (const { convention, scope, contentHash } of receipt.entries) {
    const entry = registry.find(({ id }) => id === convention.id);
    assert.ok(entry);
    assert.equal(props.conventionHash(entry), contentHash);
    assert.deepEqual(entry.approval, { reference, scope, contentHash });
    const { approval: _approval, usages, ...actual } = entry;
    assert.deepEqual(actual, convention);
    assert.equal(usages.length, 1);
    assert.equal(usages[0].source.revision, digest(fs.readFileSync(resolve(root, usages[0].source.path))));
  }
});

test('AppIcon naming binds its scoped approval and reviewed source', () => {
  const reference = 'docs/components/app-icon/v0.1/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const entry = actual.find(({ id }) => id === 'identity-image-source');
  const record = receipt.entries[0];
  assert.deepEqual(entry.approval, { reference, scope: record.scope, contentHash: props.conventionHash(entry) });
  const { approval, usages, ...convention } = entry;
  assert.deepEqual(convention, record.convention);
  assert.equal(record.contentHash, props.conventionHash(entry));
  const path = 'packages/ui/src/atoms/app-icon/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const matches = actual.flatMap((item) =>
    item.usages.filter((usage) => usage.component === 'AppIcon').map((usage) => [item.id, usage])
  );
  assert.deepEqual(matches.map(([id]) => id).sort(), [
    'accessible-name',
    'brand-monogram',
    'identity-image-source',
    'preset-dimensions'
  ]);
  for (const [, usage] of matches) {
    assert.deepEqual(usage.source, { path, symbol: 'AppIconProps', revision });
  }
});
test('pre-Indicator projection removes only exact introduced IDs and approval reference', () => {
  const introduced = { id: 'indicator-count', approval: { reference: indicatorReference } };
  const otherReference = { id: 'indicator-count', approval: { reference: 'docs/other.md' } };
  const otherId = { id: 'unreviewed-convention', approval: { reference: indicatorReference } };
  assert.deepEqual(beforeIndicatorConventions([introduced, otherReference, otherId]), [otherReference, otherId]);
});
const source = () => ({
  path: sourcePath,
  symbol: 'seed',
  revision: digest(fs.readFileSync(resolve(root, sourcePath)))
});
const seed = () => [
  {
    id: 'selected-value',
    name: 'value',
    meaning: 'Selected or displayed value.',
    whenToUse: 'Selection or measurement.',
    avoid: 'Visual treatment.',
    status: 'proposed',
    approval: null,
    aliases: [],
    exceptions: [],
    usages: [{ component: 'Example', type: 'string', status: 'existing', source: source() }]
  }
];
const validate = (registry, options = {}) => validateRegistry(registry, { root, ...options });
const entry = (overrides) => [{ ...seed()[0], ...overrides }];
const second = (overrides) => [...seed(), { ...seed()[0], id: 'other', name: 'other', usages: [], ...overrides }];
const usage = (overrides) => entry({ usages: [{ ...seed()[0].usages[0], ...overrides }] });
const evidence = (overrides) => usage({ source: { ...source(), ...overrides } });
const pendingException = (overrides = {}) => ({
  scope: 'Example',
  propName: 'selectedValue',
  reason: 'A separately reviewed component responsibility.',
  approval: null,
  ...overrides
});
const approval = (scope, contentHash) => ({
  reference: 'https://example.test/reviews/1#decision',
  scope,
  contentHash
});
function approve(entry, status = 'approved') {
  entry.status = status;
  entry.approval = approval(`convention:${entry.id}`, props.conventionHash(entry));
}
// Delegated receipts in order; each later receipt is accepted only when it pins its predecessor's exact bytes.
// Relocation changes where frozen receipt bytes are read, never the path recorded in a hash pin.
const relocatedReceipts = new Map([
  ['docs/components/home-template/v0.1/prop-naming-approval.json', 'docs/decisions/prop-naming-approval.json'],
  [
    'docs/components/home-template/v0.3/prop-naming-approval.json',
    'docs/decisions/home-template-prop-naming-approval.json'
  ],
  [
    'docs/components/scroll-reveal/v0.1/prop-naming-approval.json',
    'docs/decisions/scroll-reveal-prop-naming-approval.json'
  ]
]);
const relocatedReceiptPath = (path) => relocatedReceipts.get(path) ?? path;

const receiptChain = [
  'docs/decisions/prop-naming-molecule-specs-approval.json',
  'docs/decisions/prop-naming-organism-specs-approval.json',
  'docs/decisions/prop-naming-template-specs-approval.json',
  'docs/decisions/prop-naming-isotipo3d-approval.json',
  'docs/decisions/prop-naming-skeleton-v0.2-approval.json',
  'docs/components/button/v0.1/prop-naming-approval.json',
  'docs/components/toggle/v0.1/prop-naming-approval-leading-icon-combined.json',
  'docs/components/icon-button/v0.1/prop-naming-approval-leading-icon-combined.json',
  'docs/components/sidebar/v0.1/product-identity-approval.json',
  'docs/components/calendar-grid/v0.1/collection-items-organism-approval.json',
  'docs/components/chip/v0.2/render-mode-approval.json',
  'docs/components/project-card/v0.1/decorative-index-approval.json',
  'docs/components/terminal-card/v0.1/terminal-naming-approval.json',
  'docs/components/tip-card/v0.1/cover-badge-approval.json',
  'docs/components/article-feature/v0.1/prop-naming-approval.json',
  'docs/components/section-shell/v0.1/prop-naming-approval.json',
  'docs/components/notes-board/v0.1/prop-naming-approval.json',
  'docs/components/pixel/v0.1/prop-naming-approval.json',
  'docs/components/popover/v0.1/prop-naming-approval.json',
  'docs/components/section-nav/v0.1/prop-naming-approval.json',
  'docs/components/section-nav/v0.1/accessible-name-exceptions-approval.json',
  'docs/components/hero/v0.1/prop-naming-approval-scene-media.json',
  'docs/components/hero/v0.1/prop-naming-approval-scene-social.json',
  'docs/decisions/scroll-reveal-prop-naming-approval.json',
  'docs/decisions/prop-naming-approval.json',
  'docs/components/text/v0.2/foreground-exception-approval.json',
  'docs/components/dialog/v0.2/prop-naming-approval.json',
  'docs/components/panel/v0.3/heading-foreground-exception-approval.json',
  'docs/components/color-swatch-group/v0.1/prop-naming-approval.json',
  'docs/components/footer/v0.4/prop-naming-approval.json',
  'docs/components/article-feature/v0.3/prop-naming-approval.json'
];
function laterReceipts(reference) {
  const later = new Map();
  for (let index = receiptChain.indexOf(reference) + 1; index > 0 && index < receiptChain.length; index += 1) {
    const previous = receiptChain[index - 1];
    const current = JSON.parse(fs.readFileSync(resolve(root, receiptChain[index]), 'utf8'));
    assert.equal(
      current.priorReceipts.find(({ path }) => relocatedReceiptPath(path) === previous)?.wholeFileSHA256,
      digest(fs.readFileSync(resolve(root, previous))),
      receiptChain[index]
    );
    later.set(receiptChain[index], current);
  }
  return later;
}

// Receipt entries carry either a convention record or a scoped exception record. Historical
// projections count conventions only, so exception records project out without editing receipt
// bytes; the cover-badge receipt is the first to record exceptions alongside its convention.
function receiptConventions(receipt) {
  return receipt.entries.filter((record) => record.convention !== undefined);
}

// The NowCard receipt pins the same ProjectCard decorative-index predecessor as the TerminalCard
// receipt, so receiptChain continues through the TerminalCard side and this parallel branch is
// projected explicitly wherever a historical snapshot must account for the full current registry.
const parallelNowCardReceiptReference = 'docs/components/now-card/v0.1/leading-status-badge-approval.json';
const parallelNowCardReceipt = JSON.parse(fs.readFileSync(resolve(root, parallelNowCardReceiptReference), 'utf8'));

// Semantic amendments from receipts later than `afterReference` are projected back onto the
// current registry so a historical whole-registry snapshot stays reconstructable, the same way
// laterReceipts/superseded projections resolve amended entries for earlier receipt tests. The
// pre-image convention and approval come from the pinned previousReference receipt record and
// are bound by amendment.previousContentHash, never by editing receipts or hash literals.
function registryBeforeSemanticAmendments(registry, afterReference) {
  const reverted = new Map();
  for (const laterReceipt of laterReceipts(afterReference).values()) {
    const history = new Map();
    for (const prior of laterReceipt.priorReceipts) {
      history.set(prior.path, JSON.parse(fs.readFileSync(resolve(root, relocatedReceiptPath(prior.path)), 'utf8')));
    }
    for (const amendment of laterReceipt.semanticAmendments) {
      const previous = history
        .get(amendment.previousReference)
        ?.entries.find(({ convention }) => convention.id === amendment.id);
      assert.ok(previous, amendment.id);
      assert.equal(previous.contentHash, amendment.previousContentHash, amendment.id);
      assert.equal(previous.contentHash, props.conventionHash(previous.convention), amendment.id);
      // The earliest later amendment holds the pre-image as of afterReference.
      if (reverted.has(amendment.id)) {
        continue;
      }
      reverted.set(amendment.id, {
        ...previous.convention,
        approval: {
          reference: amendment.previousReference,
          scope: previous.scope,
          contentHash: previous.contentHash
        }
      });
    }
  }
  return registry.map((entry) => {
    const previous = reverted.get(entry.id);
    return previous ? { ...entry, ...previous, usages: entry.usages } : entry;
  });
}
function approveException(entry, exception) {
  exception.approval = approval(
    `exception:${entry.id}:${exception.scope}:${exception.propName}`,
    props.exceptionHash(exception)
  );
}

const iconButtonReference = 'docs/components/icon-button/v0.1/prop-naming-approval.json';
test('IconButton alone permits required decorative icon-only content without rewriting approval history', () => {
  const receipt = JSON.parse(fs.readFileSync(resolve(root, iconButtonReference), 'utf8'));
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar excepción para IconButton');
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.equal(receipt.semanticAmendments.length, 1);
  const [amendment] = receipt.semanticAmendments;
  assert.equal(amendment.id, 'leading-icon');
  assert.deepEqual(amendment.changedFields, ['meaning', 'whenToUse', 'avoid']);
  const previousReceipt = JSON.parse(fs.readFileSync(resolve(root, amendment.previousReference), 'utf8'));
  const previous = previousReceipt.entries.find(({ convention }) => convention.id === amendment.id);
  assert.equal(previous.contentHash, amendment.previousContentHash);
  assert.equal(previous.contentHash, props.conventionHash(previous.convention));
  // The combined receipt supersedes this parallel branch; check its recorded state, not the current text.
  const current = {
    ...actual.find(({ id }) => id === amendment.id),
    ...receipt.entries[0].convention,
    approval: {
      reference: iconButtonReference,
      scope: receipt.entries[0].scope,
      contentHash: receipt.entries[0].contentHash
    }
  };
  const { approval, usages: _usages, ...convention } = current;
  assert.deepEqual(receipt.entries, [
    { scope: 'convention:leading-icon', contentHash: props.conventionHash(current), convention }
  ]);
  assert.deepEqual(approval, {
    reference: iconButtonReference,
    scope: 'convention:leading-icon',
    contentHash: props.conventionHash(current)
  });
  assert.deepEqual(current.exceptions, [], 'Same-name semantic amendments are not alternative-name exceptions');
  for (const field of amendment.changedFields) {
    assert.equal(amendment.before[field], previous.convention[field]);
    assert.equal(amendment.after[field], current[field]);
  }
  assert.equal(
    current.meaning,
    previous.convention.meaning +
      ' IconButton alone requires one decorative ReactElement icon, named separately by its required label.'
  );
  assert.equal(
    current.whenToUse,
    previous.convention.whenToUse +
      ' IconButton alone also permits required decorative icon-only content with a separate required label.'
  );
  assert.equal(
    current.avoid,
    previous.convention.avoid +
      ' The icon-only exclusion has one exception: IconButton.icon with required label; no other component gains icon-only permission.'
  );
  assert.equal(receipt.priorReceipts.length, 8);
  for (const prior of receipt.priorReceipts) {
    assert.equal(digest(fs.readFileSync(resolve(root, prior.path))), prior.wholeFileSHA256, prior.path);
  }
  const before = registryBeforeSemanticAmendments(
    historicalRegistry(actual),
    'docs/decisions/prop-naming-skeleton-v0.2-approval.json'
  );
  assert.deepEqual(
    before.find(({ id }) => id === amendment.id),
    {
      ...previous.convention,
      approval: { reference: amendment.previousReference, scope: previous.scope, contentHash: previous.contentHash },
      usages: []
    }
  );
  assert.deepEqual(
    actual
      .filter((entry) => entry.usages.some(({ component }) => component === 'IconButton'))
      .map(({ id }) => id)
      .sort(),
    ['accessible-name', 'leading-icon', 'preset-dimensions', 'slot-composition', 'visual-treatment']
  );
  const broadened = structuredClone(actual);
  const icon = broadened.find(({ id }) => id === amendment.id);
  icon.avoid = 'All components may use icon-only or trailing icons.';
  assert.throws(() => validate(broadened), /approval/i);
  icon.approval.contentHash = props.conventionHash(icon);
  assert.doesNotThrow(() => validate(broadened), 'Schema validation cannot grant semantic approval');
  assert.notEqual(
    icon.approval.contentHash,
    receipt.entries[0].contentHash,
    'Rehashing cannot authorize other components'
  );
  assert.notDeepEqual(icon.avoid, convention.avoid);
});

const calendarGridReference = 'docs/components/calendar-grid/v0.1/collection-items-organism-approval.json';
test('CalendarGrid extends collection-items to organisms without rewriting historical approvals', () => {
  const receipt = JSON.parse(fs.readFileSync(resolve(root, calendarGridReference), 'utf8'));
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar para organismos (Recomendado)');
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.equal(receipt.semanticAmendments.length, 1);
  const [amendment] = receipt.semanticAmendments;
  assert.equal(amendment.id, 'collection-items');
  assert.deepEqual(amendment.changedFields, ['whenToUse']);
  const previousReceipt = JSON.parse(fs.readFileSync(resolve(root, amendment.previousReference), 'utf8'));
  const previous = previousReceipt.entries.find(({ convention }) => convention.id === amendment.id);
  assert.equal(amendment.previousContentHash, previous.contentHash);
  assert.equal(previous.contentHash, props.conventionHash(previous.convention));
  const current = actual.find(({ id }) => id === amendment.id);
  for (const field of amendment.changedFields) {
    assert.equal(amendment.before[field], previous.convention[field]);
    assert.equal(amendment.after[field], current[field]);
  }
  assert.equal(
    actual.find(({ id }) => id === amendment.id).usages.filter(({ component }) => component === 'CalendarGrid').length,
    1
  );
  const { approval, usages: _usages, ...convention } = current;
  assert.deepEqual(receipt.entries, [
    { scope: 'convention:collection-items', contentHash: props.conventionHash(current), convention }
  ]);
  assert.deepEqual(approval, {
    reference: calendarGridReference,
    scope: 'convention:collection-items',
    contentHash: props.conventionHash(current)
  });
  for (const prior of receipt.priorReceipts) {
    assert.equal(digest(fs.readFileSync(resolve(root, prior.path))), prior.wholeFileSHA256, prior.path);
  }
  assert.deepEqual(
    registryBeforeSemanticAmendments(
      historicalRegistry(actual),
      'docs/decisions/prop-naming-molecule-specs-approval.json'
    ).find(({ id }) => id === amendment.id),
    {
      ...previous.convention,
      approval: { reference: amendment.previousReference, scope: previous.scope, contentHash: previous.contentHash },
      usages: []
    }
  );
});

const toggleReference = 'docs/components/toggle/v0.1/prop-naming-approval.json';
test('Toggle alone permits required icon-only content without widening other components or rewriting history', () => {
  const receipt = JSON.parse(fs.readFileSync(resolve(root, toggleReference), 'utf8'));
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar excepción para Toggle');
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.equal(receipt.semanticAmendments.length, 1);
  const [amendment] = receipt.semanticAmendments;
  assert.equal(amendment.id, 'leading-icon');
  assert.deepEqual(amendment.changedFields, ['meaning', 'whenToUse', 'avoid']);
  const previousReceipt = JSON.parse(fs.readFileSync(resolve(root, amendment.previousReference), 'utf8'));
  const previous = previousReceipt.entries.find(({ convention }) => convention.id === amendment.id);
  assert.equal(amendment.previousContentHash, previous.contentHash);
  assert.equal(previous.contentHash, props.conventionHash(previous.convention));
  // The combined receipt supersedes this parallel branch; check its recorded state, not the current text.
  const current = {
    ...actual.find(({ id }) => id === amendment.id),
    ...receipt.entries[0].convention,
    approval: {
      reference: toggleReference,
      scope: receipt.entries[0].scope,
      contentHash: receipt.entries[0].contentHash
    }
  };
  const { approval, usages: _usages, ...convention } = current;
  assert.deepEqual(current.exceptions, [], 'Same-name semantic permissions are not alternative-name exceptions');
  assert.deepEqual(receipt.entries, [
    { scope: 'convention:leading-icon', contentHash: props.conventionHash(current), convention }
  ]);
  assert.deepEqual(approval, {
    reference: toggleReference,
    scope: 'convention:leading-icon',
    contentHash: props.conventionHash(current)
  });
  const additions = {
    meaning:
      ' Toggle alone also accepts a required decorative icon as its sole visible content, with a required accessible label.',
    whenToUse: ' Toggle alone permits its icon-only branch when icon and accessible label are both required.',
    avoid:
      ' The icon-only exclusion has one exception: Toggle with a required icon and accessible label; no other component gains icon-only permission. Trailing and interactive icons remain excluded.'
  };
  for (const field of amendment.changedFields) {
    assert.equal(amendment.before[field], previous.convention[field]);
    assert.equal(amendment.after[field], previous.convention[field] + additions[field]);
    assert.equal(current[field], amendment.after[field]);
  }
  assert.equal(receipt.priorReceipts.length, 8);
  for (const prior of receipt.priorReceipts) {
    assert.equal(digest(fs.readFileSync(resolve(root, prior.path))), prior.wholeFileSHA256, prior.path);
  }
  assert.deepEqual(
    registryBeforeSemanticAmendments(historicalRegistry(actual), skeletonReference).find(
      ({ id }) => id === amendment.id
    ),
    {
      ...previous.convention,
      approval: { reference: amendment.previousReference, scope: previous.scope, contentHash: previous.contentHash },
      usages: []
    }
  );
  const changed = structuredClone(actual);
  const broadened = changed.find(({ id }) => id === amendment.id);
  broadened.avoid = 'Icon-only controls are permitted everywhere.';
  assert.throws(() => validate(changed), /approval/i);
  broadened.approval.contentHash = props.conventionHash(broadened);
  assert.doesNotThrow(() => validate(changed), 'Schema validation cannot prove owner consent');
  assert.notEqual(broadened.approval.contentHash, receipt.entries[0].contentHash);
  assert.notDeepEqual(broadened.avoid, convention.avoid);
  assert.deepEqual(
    actual
      .filter((entry) => entry.usages.some(({ component }) => component === 'Toggle'))
      .map(({ id }) => id)
      .sort(),
    [
      'accessible-name',
      'initial-uncontrolled-pressed',
      'leading-icon',
      'preset-dimensions',
      'pressed-change',
      'pressed-state'
    ]
  );
});

const buttonReference = 'docs/components/button/v0.1/prop-naming-approval.json';
test('Button alone permits trailing decorative icons through a bounded semantic amendment', () => {
  const receipt = JSON.parse(fs.readFileSync(resolve(root, buttonReference), 'utf8'));
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar excepción para Button');
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.equal(receipt.semanticAmendments.length, 1);
  const [amendment] = receipt.semanticAmendments;
  assert.equal(amendment.id, 'leading-icon');
  assert.deepEqual(amendment.changedFields, ['meaning', 'whenToUse', 'avoid']);
  const previousReceipt = JSON.parse(fs.readFileSync(resolve(root, amendment.previousReference), 'utf8'));
  const previous = previousReceipt.entries.find(({ convention }) => convention.id === 'leading-icon');
  assert.equal(previous.contentHash, amendment.previousContentHash);
  assert.equal(previous.contentHash, props.conventionHash(previous.convention));
  // The combined receipt is a later linear amendment; project the registry back to this receipt.
  const current = registryBeforeSemanticAmendments(actual, buttonReference).find(({ id }) => id === 'leading-icon');
  const { approval, usages: _usages, ...convention } = current;
  assert.deepEqual(receipt.entries, [
    { scope: 'convention:leading-icon', contentHash: props.conventionHash(current), convention }
  ]);
  assert.deepEqual(approval, {
    reference: buttonReference,
    scope: 'convention:leading-icon',
    contentHash: props.conventionHash(current)
  });
  assert.deepEqual(
    current.exceptions,
    [],
    'Registry exceptions rename props; this same-name semantic exception uses an amendment'
  );
  for (const field of amendment.changedFields) {
    assert.equal(amendment.before[field], previous.convention[field]);
    assert.equal(amendment.after[field], current[field]);
  }
  assert.equal(
    current.meaning,
    previous.convention.meaning + ' Button alone may place this icon before or after its label, after it by default.'
  );
  assert.equal(
    current.whenToUse,
    previous.convention.whenToUse + ' Button alone also permits its iconPosition start/end slot, default end.'
  );
  assert.equal(
    current.avoid,
    previous.convention.avoid +
      ' The trailing-icon exclusion has one exception: Button with iconPosition; no other component gains trailing-icon permission.'
  );
  for (const prior of receipt.priorReceipts) {
    assert.equal(digest(fs.readFileSync(resolve(root, prior.path))), prior.wholeFileSHA256, prior.path);
  }
  const changed = structuredClone(actual);
  changed.find(({ id }) => id === 'leading-icon').avoid = 'Trailing icons are permitted everywhere.';
  assert.throws(() => validate(changed), /approval/i);
  const broadened = changed.find(({ id }) => id === 'leading-icon');
  broadened.approval.contentHash = props.conventionHash(broadened);
  assert.doesNotThrow(() => validate(changed), 'Schema validation is not semantic approval');
  assert.notEqual(broadened.approval.contentHash, receipt.entries[0].contentHash);
  assert.notDeepEqual(
    broadened.avoid,
    convention.avoid,
    'A refreshed hash cannot authorize trailing icons for other components'
  );
  assert.deepEqual(
    actual
      .filter((entry) => entry.usages.some(({ component }) => component === 'Button'))
      .map(({ id }) => id)
      .sort(),
    [
      'control-label-wrap',
      'icon-placement',
      'leading-icon',
      'pending-activity',
      'preset-dimensions',
      'slot-composition',
      'visual-treatment'
    ]
  );
  assert.equal(receipt.priorReceipts.length, 8);
  const before = registryBeforeSemanticAmendments(
    historicalRegistry(actual),
    'docs/decisions/prop-naming-skeleton-v0.2-approval.json'
  );
  const restored = before.find(({ id }) => id === 'leading-icon');
  assert.deepEqual(restored, {
    ...previous.convention,
    approval: { reference: amendment.previousReference, scope: previous.scope, contentHash: previous.contentHash },
    usages: []
  });
});

const combinedReference = 'docs/components/toggle/v0.1/prop-naming-approval-leading-icon-combined.json';
test('combined leading-icon receipt keeps Button and Toggle grants scoped and pins both prior approvals', () => {
  const receipt = JSON.parse(fs.readFileSync(resolve(root, combinedReference), 'utf8'));
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(receipt.evidence.ownerChoice, 'Texto combinado + nueva aprobación (recomendado); Aprobado tal cual');
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.ok(laterReceipts(buttonReference).has(combinedReference), 'The combined receipt pins Button bytes');
  assert.ok(!receiptChain.includes(toggleReference), 'The parallel Toggle receipt is not spliced into the chain');
  const pins = new Map(receipt.priorReceipts.map(({ path, wholeFileSHA256 }) => [path, wholeFileSHA256]));
  assert.equal(pins.size, 10);
  for (const [path, pin] of pins) {
    assert.equal(digest(fs.readFileSync(resolve(root, path))), pin, path);
  }
  assert.ok(pins.has(buttonReference) && pins.has(toggleReference));
  assert.equal(receipt.semanticAmendments.length, 1);
  const [amendment] = receipt.semanticAmendments;
  assert.equal(amendment.id, 'leading-icon');
  assert.equal(amendment.previousReference, buttonReference);
  assert.deepEqual(amendment.changedFields, ['meaning', 'whenToUse', 'avoid']);
  const previous = JSON.parse(fs.readFileSync(resolve(root, buttonReference), 'utf8')).entries[0];
  assert.equal(amendment.previousContentHash, previous.contentHash);
  // The IconButton combined receipt is a later linear amendment; project the registry back to this receipt.
  const current = registryBeforeSemanticAmendments(actual, combinedReference).find(({ id }) => id === 'leading-icon');
  const { approval, usages: _usages, ...convention } = current;
  assert.deepEqual(receipt.entries, [
    { scope: 'convention:leading-icon', contentHash: props.conventionHash(current), convention }
  ]);
  assert.deepEqual(approval, {
    reference: combinedReference,
    scope: 'convention:leading-icon',
    contentHash: props.conventionHash(current)
  });
  for (const field of amendment.changedFields) {
    assert.equal(amendment.before[field], previous.convention[field]);
    assert.equal(amendment.after[field], current[field]);
  }
  assert.equal(
    current.meaning,
    "Optional decorative icon rendered beside a component's text label (before it by default) and hidden from assistive technology. Button alone may place this icon before or after its label, after it by default. Toggle alone also accepts a required decorative icon as its sole visible content, with a required accessible label."
  );
  assert.equal(
    current.whenToUse,
    'A labelled component offers a leading pictogram that repeats or decorates meaning already present in its text. Button alone also permits its iconPosition start/end slot, default end. Toggle alone permits its icon-only branch when icon and accessible label are both required.'
  );
  assert.equal(
    current.avoid,
    'Icon-only controls (their accessible name is a separate required prop), trailing or interactive icons, or the sole carrier of meaning. Two scoped exceptions apply: Button with iconPosition may place the icon after its label, and Toggle with a required icon and accessible label may render icon-only. No other component gains trailing-icon or icon-only permission, and interactive icons remain excluded.'
  );
  assert.deepEqual(current.exceptions, []);
  const changed = structuredClone(actual);
  const broadened = changed.find(({ id }) => id === 'leading-icon');
  broadened.avoid = 'Trailing and icon-only icons are permitted everywhere.';
  assert.throws(() => validate(changed), /approval/i);
});

const iconButtonCombinedReference = 'docs/components/icon-button/v0.1/prop-naming-approval-leading-icon-combined.json';
test('IconButton combined leading-icon receipt keeps Button, Toggle and IconButton grants scoped and pins prior approvals', () => {
  const receipt = JSON.parse(fs.readFileSync(resolve(root, iconButtonCombinedReference), 'utf8'));
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(
    receipt.evidence.channel,
    'Interactive owner decision on 2026-10-26 in the parent session, forwarded by the parent task'
  );
  assert.equal(receipt.evidence.ownerChoice, 'Aprobado tal cual');
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.ok(
    laterReceipts(combinedReference).has(iconButtonCombinedReference),
    'The IconButton combined receipt pins the Button and Toggle combined bytes'
  );
  assert.ok(
    !receiptChain.includes(iconButtonReference),
    'The parallel IconButton receipt is not spliced into the chain'
  );
  const pins = new Map(receipt.priorReceipts.map(({ path, wholeFileSHA256 }) => [path, wholeFileSHA256]));
  assert.equal(pins.size, 12);
  for (const [path, pin] of pins) {
    assert.equal(digest(fs.readFileSync(resolve(root, path))), pin, path);
  }
  for (const reference of [buttonReference, toggleReference, combinedReference, iconButtonReference]) {
    assert.ok(pins.has(reference), reference);
  }
  assert.equal(receipt.semanticAmendments.length, 1);
  const [amendment] = receipt.semanticAmendments;
  assert.equal(amendment.id, 'leading-icon');
  assert.equal(amendment.previousReference, combinedReference);
  assert.deepEqual(amendment.changedFields, ['meaning', 'whenToUse', 'avoid']);
  const previous = JSON.parse(fs.readFileSync(resolve(root, combinedReference), 'utf8')).entries[0];
  assert.equal(amendment.previousContentHash, previous.contentHash);
  const current = actual.find(({ id }) => id === 'leading-icon');
  const { approval, usages: _usages, ...convention } = current;
  assert.deepEqual(receipt.entries, [
    { scope: 'convention:leading-icon', contentHash: props.conventionHash(current), convention }
  ]);
  assert.deepEqual(approval, {
    reference: iconButtonCombinedReference,
    scope: 'convention:leading-icon',
    contentHash: props.conventionHash(current)
  });
  for (const field of amendment.changedFields) {
    assert.equal(amendment.before[field], previous.convention[field]);
    assert.equal(amendment.after[field], current[field]);
  }
  assert.equal(
    current.meaning,
    "Optional decorative icon rendered beside a component's text label (before it by default) and hidden from assistive technology. Button alone may place this icon before or after its label, after it by default. Toggle alone also accepts a required decorative icon as its sole visible content, with a required accessible label. IconButton alone requires one decorative ReactElement icon, named separately by its required label."
  );
  assert.equal(
    current.whenToUse,
    'A labelled component offers a leading pictogram that repeats or decorates meaning already present in its text. Button alone also permits its iconPosition start/end slot, default end. Toggle alone permits its icon-only branch when icon and accessible label are both required. IconButton alone also permits required decorative icon-only content with a separate required label.'
  );
  assert.equal(
    current.avoid,
    'Icon-only controls (their accessible name is a separate required prop), trailing or interactive icons, or the sole carrier of meaning. Three scoped exceptions apply: Button with iconPosition may place the icon after its label; Toggle with a required icon and accessible label may render icon-only; IconButton.icon with its required label is icon-only by design. No other component gains trailing-icon or icon-only permission, and interactive icons remain excluded.'
  );
  assert.deepEqual(current.exceptions, []);
  const changed = structuredClone(actual);
  const broadened = changed.find(({ id }) => id === 'leading-icon');
  broadened.avoid = 'Trailing and icon-only icons are permitted everywhere.';
  assert.throws(() => validate(changed), /approval/i);
});

test('seed and component-specific types are valid; importing performs no CLI work', () => {
  const registry = seed();
  registry[0].usages.push({ component: 'Gauge', type: 'number', status: 'proposed', source: source() });
  assert.doesNotThrow(() => validate(registry));
  assert.match(renderRegistry(registry), /number/);
});

test('registry binds eight explicit convention approvals separately from Gauge implementation usage', () => {
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  assert.match(renderRegistry(actual), /Conventions start as proposed and require separate scoped approval\./);
  const approvedIds = [
    'primary-value',
    'preset-dimensions',
    'accessible-name',
    'consumer-selected-condition',
    'condition-description',
    'measurement-text-equivalent',
    'decorative-center-content',
    'unavailable-measurement-message'
  ];
  const deferredIds = [
    'initial-uncontrolled-value',
    'interactive-value-change',
    'visual-treatment',
    'surface-material-tone',
    'surface-elevation'
  ];
  for (const id of approvedIds) {
    assert.equal(actual.find((entry) => entry.id === id)?.status, 'approved', id);
  }
  // Deferral belongs to the historical receipt; later scoped decisions may accept those IDs.
  const elevation = actual.find((entry) => entry.id === 'surface-elevation');
  assert.equal(elevation?.status, 'approved');
  assert.equal(elevation.approval.reference, 'docs/decisions/prop-naming-molecule-specs-approval.json');
  const reference = 'docs/decisions/prop-naming-gauge-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.deepEqual(receipt.entries.map((record) => record.convention.id).sort(), [...approvedIds].sort());
  assert.deepEqual([...receipt.deferredIds].sort(), [...deferredIds].sort());
  const receipts = new Map([[reference, receipt]]);
  for (const id of [...approvedIds, ...deferredIds]) {
    const entry = actual.find((entry) => entry.id === id);
    const { approval, usages: _usages, ...convention } = entry;
    if (approval === null) {
      continue;
    }
    if (!receipts.has(approval.reference)) {
      receipts.set(approval.reference, JSON.parse(fs.readFileSync(resolve(root, approval.reference), 'utf8')));
    }
    const current = receipts.get(approval.reference);
    assert.equal(current.kind, 'human-approval-record');
    assert.equal(current.nativeReviewApproval, false);
    const record = current.entries.find((record) => record.convention.id === id);
    assert.deepEqual(record.convention, convention);
    assert.equal(record.scope, `convention:${id}`);
    assert.equal(record.contentHash, props.conventionHash(entry));
    assert.deepEqual(approval, { reference: approval.reference, scope: record.scope, contentHash: record.contentHash });
  }
  const observed = actual.flatMap((entry) =>
    entry.usages.filter((usage) => usage.component === 'Gauge').map((usage) => [entry.name, usage])
  );
  const expected = {
    value: 'number',
    label: 'string',
    size: "GaugeSize | number (GaugeSize = 'sm' | 'md' | 'lg'; numeric CSS pixels, e.g. 64)",
    state: "GaugeState = 'normal' | 'warning' | 'critical' | 'muted' (GaugeStateProps union)",
    stateText: 'string (conditional requiredness in GaugeStateProps)',
    valueText: 'string',
    center: 'ReactNode',
    unavailableText: 'string'
  };
  assert.deepEqual(observed.map(([name]) => name).sort(), Object.keys(expected).sort());
  for (const [name, usage] of observed) {
    assert.equal(usage.type, expected[name]);
    assert.equal(usage.status, 'existing');
    assert.equal(usage.source.path, 'packages/ui/src/atoms/gauge/types.ts');
    assert.equal(usage.source.symbol, 'GaugeProps');
    assert.equal(usage.source.revision, digest(fs.readFileSync(resolve(root, usage.source.path))));
  }
});

test('molecule naming receipt binds delegated decisions without speculative implementation evidence', () => {
  const reference = 'docs/decisions/prop-naming-molecule-specs-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-observed-human-delegation');
  assert.deepEqual(
    receipt.evidence.userStatements.map(({ quote }) => quote),
    [
      'no me preguntes, aplica tu las opciones sugeridas y si tengo que irerar en la revisión ya lo vemos',
      'no dejes pendientes. todo de una cuando definamos specs. añade captura y acepta props',
      'hazlo'
    ]
  );
  assert.ok(receipt.evidence.userStatements.every(({ provenance }) => provenance.length > 0));
  assert.match(receipt.evidence.interpretation, /No per-convention user quotation/);
  assert.equal(receipt.evidence.draftSnapshot.count, 36);
  assert.equal(Object.keys(receipt.evidence.draftSnapshot.wholeFileSHA256).length, 36);
  assert.deepEqual(receipt.previouslyProposedNowApproved, ['surface-elevation']);
  assert.equal(receipt.entries.length, 66);
  assert.equal(new Set(receipt.entries.map(({ scope }) => scope)).size, receipt.entries.length);

  // Read tracked receipts only: ignored drafts are provenance, not a dependency of CI tests.
  const history = new Map();
  for (const prior of receipt.priorReceipts) {
    const bytes = fs.readFileSync(resolve(root, prior.path));
    assert.equal(digest(bytes), prior.wholeFileSHA256, prior.path);
    history.set(prior.path, JSON.parse(bytes));
  }
  // A later receipt is reviewed history only when it pins this receipt's exact bytes.
  const later = laterReceipts(reference);
  assert.ok(later.size >= 1);
  const superseded = new Map(
    [...later].flatMap(([laterReference, laterReceipt]) =>
      laterReceipt.semanticAmendments
        .filter(({ previousReference }) => previousReference === reference)
        .map((amendment) => [amendment.id, { ...amendment, laterReference }])
    )
  );
  const receipts = new Map([
    ...history,
    [reference, receipt],
    ...later,
    [parallelNowCardReceiptReference, parallelNowCardReceipt]
  ]);
  for (const entry of historicalRegistry(actual)) {
    assert.equal(entry.status, 'approved', entry.id);
    const { approval, usages: _usages, ...convention } = entry;
    const currentReceipt = receipts.get(approval.reference);
    assert.ok(currentReceipt, `Unreviewed receipt: ${approval.reference}`);
    assert.equal(currentReceipt.kind, 'human-approval-record');
    assert.equal(currentReceipt.nativeReviewApproval, false);
    const record = currentReceipt.entries.find(
      (record) => record.convention !== undefined && record.convention.id === entry.id
    );
    assert.ok(record, entry.id);
    assert.deepEqual(record.convention, convention, entry.id);
    assert.equal(record.scope, `convention:${entry.id}`);
    assert.equal(record.contentHash, props.conventionHash(entry), entry.id);
    assert.deepEqual(approval, { reference: approval.reference, scope: record.scope, contentHash: record.contentHash });
    assert.ok(
      entry.usages.every((usage) => usage.component === 'Gauge'),
      entry.id
    );
  }
  for (const record of receipt.entries) {
    const current = actual.find((entry) => entry.id === record.convention.id);
    const entry = historicalRegistry([current], [])[0];
    assert.ok(entry, record.scope);
    const amendment = superseded.get(entry.id);
    if (amendment) {
      assert.equal(amendment.previousContentHash, record.contentHash, entry.id);
      assert.equal(entry.approval.reference, amendment.laterReference, entry.id);
    } else {
      assert.equal(entry.approval.reference, reference, entry.id);
    }
    // Receipt bytes bind current content, not merely an existing file path or fresh digest.
    const changed = structuredClone(actual);
    changed.find((entry) => entry.id === record.convention.id).meaning += ' Changed.';
    assert.throws(() => validate(changed), /approval/i, entry.id);
  }

  const amendedFields = {
    'consumer-selected-condition': ['meaning', 'whenToUse'],
    'condition-description': ['meaning', 'whenToUse'],
    'decorative-center-content': ['meaning'],
    'measurement-text-equivalent': ['meaning', 'whenToUse', 'avoid'],
    'unavailable-measurement-message': ['meaning', 'avoid'],
    'layout-orientation': ['meaning', 'whenToUse', 'avoid']
  };
  assert.deepEqual(receipt.semanticAmendments.map(({ id }) => id).sort(), Object.keys(amendedFields).sort());
  for (const amendment of receipt.semanticAmendments) {
    const previous = history
      .get(amendment.previousReference)
      .entries.find(({ convention }) => convention.id === amendment.id);
    assert.equal(previous.contentHash, amendment.previousContentHash, amendment.id);
    assert.equal(previous.contentHash, props.conventionHash(previous.convention), amendment.id);
    const current = receipt.entries.find(({ convention }) => convention.id === amendment.id);
    assert.notEqual(current.contentHash, previous.contentHash, amendment.id);
    const changedFields = Object.keys(previous.convention).filter(
      (field) => JSON.stringify(previous.convention[field]) !== JSON.stringify(current.convention[field])
    );
    assert.deepEqual(changedFields.sort(), [...amendedFields[amendment.id]].sort(), amendment.id);
    assert.deepEqual([...amendment.changedFields].sort(), changedFields, amendment.id);
    assert.ok(amendment.boundary.length > 0);
  }
  const amendments = new Set(receipt.semanticAmendments.map(({ id }) => id));
  const newlyAccepted = receipt.entries.filter(
    ({ convention }) => !amendments.has(convention.id) && convention.id !== 'surface-elevation'
  );
  assert.equal(newlyAccepted.length, 59);
  const historicalIds = new Set(
    [...history.values()].flatMap(({ entries }) => entries.map(({ convention }) => convention.id))
  );
  for (const { convention } of newlyAccepted) {
    assert.equal(historicalIds.has(convention.id), false, convention.id);
    assert.deepEqual(historicalRegistry(actual).find(({ id }) => id === convention.id).usages, [], convention.id);
    assert.deepEqual(convention.aliases, [], convention.id);
    assert.deepEqual(convention.exceptions, [], convention.id);
  }
  assert.equal(
    actual.some(
      ({ id, name, aliases }) => id === 'independent-gauge-rings' || name === 'rings' || aliases.includes('rings')
    ),
    false
  );
  assert.equal(actual.find(({ id }) => id === 'collection-items').name, 'items');
  assert.match(actual.find(({ id }) => id === 'measurement-text-equivalent').avoid, /indeterminate-progress/);
  assert.match(
    actual.find(({ id }) => id === 'unavailable-measurement-message').avoid,
    /initial clock sampling.*expired zero time.*indeterminate task progress/
  );
  assert.match(
    actual.find(({ id }) => id === 'layout-orientation').avoid,
    /inventing keyboard behavior for passive separators/
  );
});

test('organism naming receipt binds delegated decisions and the menu-entry-kind widening', () => {
  const reference = 'docs/decisions/prop-naming-organism-specs-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(registry);
  const actual = registryBeforeSemanticAmendments(historicalRegistry(registry), reference);
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-observed-human-delegation');
  assert.deepEqual(
    receipt.evidence.userStatements.map(({ quote }) => quote),
    [
      'no me preguntes, aplica tu las opciones sugeridas y si tengo que irerar en la revisión ya lo vemos',
      'no dejes pendientes. todo de una cuando definamos specs. añade captura y acepta props',
      'empezamos con spcs de organismos'
    ]
  );
  assert.ok(receipt.evidence.userStatements.every(({ provenance }) => provenance.length > 0));
  assert.match(receipt.evidence.interpretation, /No per-convention user quotation/);
  assert.equal(receipt.evidence.draftSnapshot.count, 9);
  assert.equal(Object.keys(receipt.evidence.draftSnapshot.wholeFileSHA256).length, 9);
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.equal(receipt.entries.length, 21);
  assert.equal(new Set(receipt.entries.map(({ scope }) => scope)).size, receipt.entries.length);

  const history = new Map();
  for (const prior of receipt.priorReceipts) {
    const bytes = fs.readFileSync(resolve(root, prior.path));
    assert.equal(digest(bytes), prior.wholeFileSHA256, prior.path);
    history.set(prior.path, JSON.parse(bytes));
  }
  assert.equal(history.size, 4);
  for (const record of receipt.entries) {
    const entry = actual.find((entry) => entry.id === record.convention.id);
    assert.ok(entry, record.scope);
    const { approval, usages, ...convention } = entry;
    assert.deepEqual(record.convention, convention, entry.id);
    assert.equal(record.scope, `convention:${entry.id}`);
    assert.equal(record.contentHash, props.conventionHash(entry), entry.id);
    assert.deepEqual(approval, { reference, scope: record.scope, contentHash: record.contentHash });
    assert.deepEqual(historicalRegistry([entry])[0].usages, [], entry.id);
    const changed = structuredClone(actual);
    changed.find((entry) => entry.id === record.convention.id).meaning += ' Changed.';
    assert.throws(() => validate(changed), /approval/i, entry.id);
  }

  assert.deepEqual(
    receipt.semanticAmendments.map(({ id }) => id),
    ['menu-entry-kind']
  );
  const [amendment] = receipt.semanticAmendments;
  const previous = history
    .get(amendment.previousReference)
    .entries.find(({ convention }) => convention.id === amendment.id);
  assert.equal(previous.contentHash, amendment.previousContentHash);
  assert.equal(previous.contentHash, props.conventionHash(previous.convention));
  const current = receipt.entries.find(({ convention }) => convention.id === amendment.id);
  const changedFields = Object.keys(previous.convention).filter(
    (field) => JSON.stringify(previous.convention[field]) !== JSON.stringify(current.convention[field])
  );
  assert.deepEqual(changedFields.sort(), ['meaning', 'whenToUse']);
  assert.deepEqual([...amendment.changedFields].sort(), changedFields);
  for (const field of changedFields) {
    assert.equal(amendment.before[field], previous.convention[field], field);
    assert.equal(amendment.after[field], current.convention[field], field);
  }
  assert.match(current.convention.meaning, /data-driven menu or navigation entry/);
  assert.ok(amendment.boundary.length > 0);

  const historicalIds = new Set(
    [...history.values()].flatMap(({ entries }) => entries.map(({ convention }) => convention.id))
  );
  const newlyAccepted = receipt.entries.filter(({ convention }) => convention.id !== amendment.id);
  assert.equal(newlyAccepted.length, 20);
  for (const { convention } of newlyAccepted) {
    assert.equal(historicalIds.has(convention.id), false, convention.id);
    assert.deepEqual(convention.aliases, [], convention.id);
    assert.deepEqual(convention.exceptions, [], convention.id);
  }
  // 123 entries at this receipt; later receipts that pin it may only add new IDs.
  const later = laterReceipts(reference);
  const knownIds = new Set([...historicalIds, ...receipt.entries.map(({ convention }) => convention.id)]);
  // A later receipt that only amends a convention (the Footer v0.4 widening of the SectionShell pair) adds no ID.
  const laterAdded = [...later.values()].flatMap((laterReceipt) =>
    receiptConventions(laterReceipt).filter(
      ({ convention }) =>
        !knownIds.has(convention.id) && !laterReceipt.semanticAmendments.some(({ id }) => id === convention.id)
    )
  );
  assert.equal(historicalRegistry(actual).length, 123 + laterAdded.length + parallelNowCardReceipt.entries.length);
});

test('Sidebar product identity amendment binds the owner decision and the prior convention', () => {
  const reference = 'docs/components/sidebar/v0.1/product-identity-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(registry);
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar la enmienda (Recomendado)');
  for (const prior of receipt.priorReceipts) {
    assert.equal(digest(fs.readFileSync(resolve(root, prior.path))), prior.wholeFileSHA256);
  }
  const amendment = receipt.semanticAmendments[0];
  const previous = JSON.parse(fs.readFileSync(resolve(root, amendment.previousReference), 'utf8')).entries.find(
    ({ convention }) => convention.id === amendment.id
  );
  const current = registry.find(({ id }) => id === amendment.id);
  assert.equal(previous.contentHash, amendment.previousContentHash);
  for (const field of amendment.changedFields) {
    assert.equal(amendment.before[field], previous.convention[field]);
    assert.equal(amendment.after[field], current[field]);
  }
  assert.deepEqual(current.approval, {
    reference,
    scope: receipt.entries[0].scope,
    contentHash: props.conventionHash(current)
  });
  const { approval: _approval, usages: _usages, ...convention } = current;
  assert.deepEqual(receipt.entries[0].convention, convention);
});

test('Chip render-mode receipt binds the owner decision without rewriting historical approvals', () => {
  const reference = 'docs/components/chip/v0.2/render-mode-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(registry);
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar render-mode (Recomendado)');
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.deepEqual(receipt.semanticAmendments, []);
  for (const prior of receipt.priorReceipts) {
    assert.equal(digest(fs.readFileSync(resolve(root, prior.path))), prior.wholeFileSHA256, prior.path);
  }
  const [record] = receipt.entries;
  const entry = registry.find(({ id }) => id === 'render-mode');
  assert.ok(entry);
  const { approval, usages, ...convention } = entry;
  assert.deepEqual(record.convention, convention);
  assert.equal(record.scope, 'convention:render-mode');
  assert.equal(record.contentHash, props.conventionHash(entry));
  assert.equal(record.contentHash, approval.contentHash);
  assert.deepEqual(approval, { reference, scope: record.scope, contentHash: record.contentHash });
  assert.equal(entry.status, 'approved');
  assert.equal(entry.name, 'mode');
  assert.deepEqual(entry.aliases, []);
  assert.deepEqual(entry.exceptions, []);
  assert.deepEqual(
    entry.usages.map(({ component }) => component),
    ['Chip']
  );
  assert.equal(entry.usages[0].source.path, 'packages/ui/src/atoms/chip/types.ts');
  assert.equal(entry.usages[0].source.symbol, 'ChipProps');
  assert.equal(entry.usages[0].source.revision, digest(fs.readFileSync(resolve(root, entry.usages[0].source.path))));
  assert.deepEqual(historicalRegistry([entry])[0].usages, []);
  const changed = structuredClone(registry);
  changed.find(({ id }) => id === 'render-mode').meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
});

test('ProjectCard decorative-index receipt binds the owner decision without rewriting historical approvals', () => {
  const reference = 'docs/components/project-card/v0.1/decorative-index-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(registry);
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar decorative-index');
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.deepEqual(receipt.semanticAmendments, []);
  // The receipt pins the exact prior Chip render-mode receipt bytes; nothing historical is rewritten.
  assert.deepEqual(
    receipt.priorReceipts.map(({ path, wholeFileSHA256 }) => [path, wholeFileSHA256]),
    [
      [
        'docs/components/chip/v0.2/render-mode-approval.json',
        'sha256:5eb8181a9ff2344e18468c1db0a20d03c928b0bb623bc0ce084b69d099bb9d3b'
      ]
    ]
  );
  for (const prior of receipt.priorReceipts) {
    assert.equal(digest(fs.readFileSync(resolve(root, prior.path))), prior.wholeFileSHA256, prior.path);
  }
  assert.equal(receipt.entries.length, 1);
  const [record] = receipt.entries;
  const entry = registry.find(({ id }) => id === 'decorative-index');
  assert.ok(entry);
  const { approval, usages, ...convention } = entry;
  assert.deepEqual(record.convention, convention);
  assert.equal(record.scope, 'convention:decorative-index');
  assert.equal(record.contentHash, 'sha256:f6785858de73667d450eb9dc610a0e1aeebbeb8137e661ccfb6f475e8b7d41c6');
  assert.equal(record.contentHash, props.conventionHash(entry));
  assert.equal(record.contentHash, approval.contentHash);
  assert.deepEqual(approval, { reference, scope: record.scope, contentHash: record.contentHash });
  assert.equal(entry.status, 'approved');
  assert.equal(entry.name, 'index');
  assert.deepEqual(entry.aliases, []);
  assert.deepEqual(entry.exceptions, []);
  assert.deepEqual(
    entry.usages.map(({ component }) => component),
    ['ProjectCard']
  );
  // The usage revision is read from the reviewed working-tree file, never pinned to an older receipt byte.
  assert.equal(entry.usages[0].source.path, 'packages/ui/src/molecules/project-card/types.ts');
  assert.equal(entry.usages[0].source.symbol, 'ProjectCardProps');
  assert.equal(entry.usages[0].source.revision, digest(fs.readFileSync(resolve(root, entry.usages[0].source.path))));
  assert.deepEqual(historicalRegistry([entry])[0].usages, []);
  const changed = structuredClone(registry);
  changed.find(({ id }) => id === 'decorative-index').meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
});

test('NowCard leading-status-badge receipt binds the owner decision without rewriting historical approvals', () => {
  const reference = 'docs/components/now-card/v0.1/leading-status-badge-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(registry);
  // Both branch receipts pin only the ProjectCard decorative-index predecessor: the TerminalCard
  // receipt continues the chain, while this parallel receipt stays out of it, like Toggle's.
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar enmienda, plan y convención');
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.deepEqual(receipt.semanticAmendments, []);
  // The receipt pins the exact prior ProjectCard decorative-index receipt bytes; nothing historical is rewritten.
  assert.deepEqual(
    receipt.priorReceipts.map(({ path, wholeFileSHA256 }) => [path, wholeFileSHA256]),
    [
      [
        'docs/components/project-card/v0.1/decorative-index-approval.json',
        'sha256:53757ca6f89eb69d99c8cff7d23497a51fd90c26cc927fdbb5e53a8e079128dd'
      ]
    ]
  );
  for (const prior of receipt.priorReceipts) {
    assert.equal(digest(fs.readFileSync(resolve(root, prior.path))), prior.wholeFileSHA256, prior.path);
  }
  assert.equal(receipt.entries.length, 1);
  const [record] = receipt.entries;
  const entry = registry.find(({ id }) => id === 'leading-status-badge');
  assert.ok(entry);
  const { approval, usages, ...convention } = entry;
  assert.deepEqual(record.convention, convention);
  assert.equal(record.scope, 'convention:leading-status-badge');
  assert.equal(record.contentHash, 'sha256:221da6cbb0929f0346735d2436b0be6f0d869ccd5c2a9c3ec02ee7e482b6b900');
  assert.equal(record.contentHash, props.conventionHash(entry));
  assert.equal(record.contentHash, approval.contentHash);
  assert.deepEqual(approval, { reference, scope: record.scope, contentHash: record.contentHash });
  assert.equal(entry.status, 'approved');
  assert.equal(entry.name, 'statusBadge');
  assert.deepEqual(entry.aliases, []);
  assert.deepEqual(entry.exceptions, []);
  assert.deepEqual(
    entry.usages.map(({ component }) => component),
    ['NowCard', 'ProjectCard']
  );
  // The usage revision is read from the reviewed working-tree file, never pinned to an older receipt byte.
  assert.equal(entry.usages[0].source.path, 'packages/ui/src/molecules/now-card/types.ts');
  assert.equal(entry.usages[0].source.symbol, 'NowCardProps');
  assert.equal(entry.usages[0].source.revision, digest(fs.readFileSync(resolve(root, entry.usages[0].source.path))));
  // ProjectCard #558 reuses the approved convention as a usage only: no new concept, exception or receipt.
  assert.equal(entry.usages[1].type, 'ReactNode');
  assert.equal(entry.usages[1].status, 'existing');
  assert.equal(entry.usages[1].source.path, 'packages/ui/src/molecules/project-card/types.ts');
  assert.equal(entry.usages[1].source.symbol, 'ProjectCardProps');
  assert.equal(entry.usages[1].source.revision, digest(fs.readFileSync(resolve(root, entry.usages[1].source.path))));
  assert.deepEqual(historicalRegistry([entry])[0].usages, []);
  const changed = structuredClone(registry);
  changed.find(({ id }) => id === 'leading-status-badge').meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
});

test('TerminalCard naming receipt binds the owner decision without rewriting historical approvals', () => {
  const reference = 'docs/components/terminal-card/v0.1/terminal-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(registry);
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(
    receipt.evidence.channel,
    'https://github.com/egdev6/egdev-design-system/issues/277#issuecomment-6580404628; odd/tasks/web-catalog.md L16'
  );
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar con las recomendaciones (Recomendado)');
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.deepEqual(receipt.semanticAmendments, []);
  // The receipt pins the exact prior ProjectCard decorative-index receipt bytes; nothing historical is rewritten.
  assert.deepEqual(
    receipt.priorReceipts.map(({ path, wholeFileSHA256 }) => [path, wholeFileSHA256]),
    [
      [
        'docs/components/project-card/v0.1/decorative-index-approval.json',
        'sha256:53757ca6f89eb69d99c8cff7d23497a51fd90c26cc927fdbb5e53a8e079128dd'
      ]
    ]
  );
  for (const prior of receipt.priorReceipts) {
    assert.equal(digest(fs.readFileSync(resolve(root, prior.path))), prior.wholeFileSHA256, prior.path);
  }
  assert.ok(laterReceipts('docs/components/project-card/v0.1/decorative-index-approval.json').has(reference));
  const expected = [
    [
      'shell-label',
      'shell',
      'sha256:54ddb4e4e2dc864f2280797b53621ffd7fac1afc2bb61320e1795415218848c4',
      'TerminalCardBar',
      'TerminalCardBarProps'
    ],
    [
      'terminal-caret',
      'caret',
      'sha256:6ae6ba74cfb583998e848f274d17eddc030f3a061ee147afe363dea9ca420eb0',
      'TerminalCardRow',
      'TerminalCardRow'
    ]
  ];
  assert.deepEqual(
    receipt.entries.map(({ convention }) => convention.id),
    expected.map(([id]) => id)
  );
  // The usage revision is read from the reviewed working-tree file, never pinned to an older receipt byte.
  const revision = digest(fs.readFileSync(resolve(root, 'packages/ui/src/molecules/terminal-card/types.ts')));
  for (const [id, name, contentHash, component, symbol] of expected) {
    const record = receipt.entries.find(({ convention }) => convention.id === id);
    const entry = registry.find(({ id: entryId }) => entryId === id);
    assert.ok(entry, id);
    const { approval, usages, ...convention } = entry;
    assert.deepEqual(record.convention, convention, id);
    assert.equal(record.scope, `convention:${id}`);
    assert.equal(record.contentHash, contentHash, id);
    assert.equal(record.contentHash, props.conventionHash(entry), id);
    assert.equal(record.contentHash, approval.contentHash, id);
    assert.deepEqual(approval, { reference, scope: record.scope, contentHash: record.contentHash });
    assert.equal(entry.status, 'approved', id);
    assert.equal(entry.name, name, id);
    assert.deepEqual(entry.aliases, [], id);
    assert.deepEqual(entry.exceptions, [], id);
    assert.equal(usages.length, 1, id);
    assert.equal(usages[0].component, component, id);
    assert.equal(usages[0].source.path, 'packages/ui/src/molecules/terminal-card/types.ts', id);
    assert.equal(usages[0].source.symbol, symbol, id);
    assert.equal(usages[0].source.revision, revision, id);
    assert.deepEqual(historicalRegistry([entry])[0].usages, [], id);
    const changed = structuredClone(registry);
    changed.find(({ id: entryId }) => entryId === id).meaning += ' Changed.';
    assert.throws(() => validate(changed), /approval/i, id);
  }
});

test('cover-badge naming receipt binds the scoped owner decision without rewriting historical approvals', () => {
  const reference = 'docs/components/tip-card/v0.1/cover-badge-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(receipt.evidence.ownerChoice, 'Conservar badge con excepciones acotadas');
  assert.match(receipt.evidence.channel, /cover-badge-naming-amendment\.md/);
  assert.match(receipt.evidence.interpretation, /no global alias or thumbnail-badge widening/);
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.deepEqual(receipt.semanticAmendments, []);
  // The receipt pins the exact TerminalCard predecessor bytes; nothing historical is rewritten.
  assert.deepEqual(
    receipt.priorReceipts.map(({ path, wholeFileSHA256 }) => [path, wholeFileSHA256]),
    [
      [
        'docs/components/terminal-card/v0.1/terminal-naming-approval.json',
        'sha256:3331c5ce71fe4de1dc0d602547ad6e9e3d854482badf5987d03d6f4f57a5744a'
      ]
    ]
  );
  for (const prior of receipt.priorReceipts) {
    assert.equal(digest(fs.readFileSync(resolve(root, prior.path))), prior.wholeFileSHA256, prior.path);
  }
  assert.ok(laterReceipts('docs/components/terminal-card/v0.1/terminal-naming-approval.json').has(reference));
  const entry = actual.find(({ id }) => id === 'cover-badge');
  assert.ok(entry, 'cover-badge');
  assert.equal(entry.status, 'approved');
  assert.equal(entry.name, 'coverBadge');
  assert.deepEqual(entry.aliases, [], 'badge stays a scoped exception, never a global alias');
  const { approval, usages, ...convention } = entry;
  const [conventionRecord, tipRecord, coverRecord] = receipt.entries;
  assert.deepEqual(conventionRecord.convention, convention);
  assert.equal(conventionRecord.scope, 'convention:cover-badge');
  assert.equal(conventionRecord.contentHash, props.conventionHash(entry));
  assert.deepEqual(approval, {
    reference,
    scope: 'convention:cover-badge',
    contentHash: conventionRecord.contentHash
  });
  // Both alternative-name exceptions bind their own exact scope and payload hash.
  assert.deepEqual(
    receipt.entries.map(({ scope }) => scope),
    ['convention:cover-badge', 'exception:cover-badge:TipCard:badge', 'exception:cover-badge:ArticleFeatureCover:badge']
  );
  assert.equal(entry.exceptions.length, 2);
  for (const [record, scope] of [
    [tipRecord, 'TipCard'],
    [coverRecord, 'ArticleFeatureCover']
  ]) {
    const exception = entry.exceptions.find((candidate) => candidate.scope === scope);
    assert.ok(exception, scope);
    assert.equal(record.scope, `exception:cover-badge:${scope}:${exception.propName}`);
    assert.equal(record.contentHash, props.exceptionHash(exception), scope);
    assert.deepEqual(exception.approval, {
      reference,
      scope: record.scope,
      contentHash: record.contentHash
    });
  }
  // The reviewed usages carry actual working-tree source revisions. ArticleFeatureCover uses the
  // alternative badge name under the canonical coverBadge convention; its alternative-name
  // authority is the approved scoped exception above, never a global alias.
  const tipRevision = digest(fs.readFileSync(resolve(root, 'packages/ui/src/molecules/tip-card/types.ts')));
  const coverRevision = digest(fs.readFileSync(resolve(root, 'packages/ui/src/molecules/article-feature/types.ts')));
  assert.equal(usages.length, 2);
  assert.deepEqual(usages[0], {
    component: 'TipCard',
    type: 'string',
    status: 'existing',
    source: { path: 'packages/ui/src/molecules/tip-card/types.ts', symbol: 'TipCardProps', revision: tipRevision }
  });
  assert.deepEqual(usages[1], {
    component: 'ArticleFeatureCover',
    type: 'string',
    status: 'existing',
    source: {
      path: 'packages/ui/src/molecules/article-feature/types.ts',
      symbol: 'ArticleFeatureCoverProps',
      revision: coverRevision
    }
  });
  assert.deepEqual(historicalRegistry([entry])[0].usages, []);
  // Changed semantics cannot pass validation, and the pinned receipt hash cannot cover a widened
  // exception scope: widening changes conventionHash, so it would need a fresh scoped receipt.
  const changed = structuredClone(actual);
  changed.find(({ id }) => id === 'cover-badge').meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
  const widened = structuredClone(actual);
  const widenedEntry = widened.find(({ id }) => id === 'cover-badge');
  widenedEntry.exceptions.push({ scope: 'SelectTileOption', propName: 'badge', reason: 'Widened.', approval: null });
  assert.throws(() => validate(widened), /approval/i, 'A widened exception scope invalidates the pinned approval hash');
  assert.notEqual(
    props.conventionHash(widenedEntry),
    approval.contentHash,
    'The recorded receipt contentHash cannot authorize a wider exception scope'
  );
  // thumbnail-badge keeps its canonical badge name and gains no exception from this decision.
  const thumbnail = actual.find(({ id }) => id === 'thumbnail-badge');
  assert.ok(thumbnail, 'thumbnail-badge');
  assert.equal(thumbnail.name, 'badge');
  assert.deepEqual(thumbnail.aliases, []);
  assert.deepEqual(thumbnail.exceptions, []);
});

const articleFeatureReference = 'docs/components/article-feature/v0.1/prop-naming-approval.json';
test('ArticleFeatureCover coverMark binds the separate #619 naming receipt and reviewed declaration', () => {
  const reference = 'docs/components/article-feature/v0.3/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(registry);
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.evidence.channel, 'odd/tasks/website-backlog-v2.md L9');
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar todos, con los nombres');
  assert.ok(laterReceipts(articleFeatureReference).has(reference));
  for (const { path, wholeFileSHA256 } of receipt.priorReceipts) {
    assert.equal(digest(fs.readFileSync(resolve(root, path))), wholeFileSHA256, path);
  }
  const entry = registry.find(({ id }) => id === 'decorative-cover-mark');
  assert.ok(entry);
  const { approval, usages, ...convention } = entry;
  assert.equal(convention.name, 'coverMark');
  assert.equal(convention.status, 'approved');
  assert.deepEqual(convention.aliases, []);
  assert.deepEqual(convention.exceptions, []);
  const scope = 'convention:decorative-cover-mark';
  const contentHash = props.conventionHash(entry);
  assert.deepEqual(approval, { reference, scope, contentHash });
  assert.deepEqual(receipt.entries, [{ scope, contentHash, convention }]);
  const path = 'packages/ui/src/molecules/article-feature/types.ts';
  assert.deepEqual(usages, [
    {
      component: 'ArticleFeatureCover',
      type: 'ReactElement | null',
      status: 'existing',
      source: {
        path,
        symbol: 'ArticleFeatureCoverProps',
        revision: digest(fs.readFileSync(resolve(root, path)))
      }
    }
  ]);
  assert.deepEqual(historicalRegistry([entry])[0].usages, []);
});

test('ArticleFeature naming receipt binds the approved #280 conventions without rewriting historical approvals', () => {
  const receipt = JSON.parse(fs.readFileSync(resolve(root, articleFeatureReference), 'utf8'));
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(registry);
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(
    receipt.evidence.channel,
    'https://github.com/egdev6/egdev-design-system/issues/280#issuecomment-6581572442; odd/tasks/web-catalog.md L17'
  );
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar las recomendaciones (Recomendado)');
  assert.match(receipt.evidence.interpretation, /cover-badge-naming-amendment/);
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.deepEqual(receipt.semanticAmendments, []);
  // The receipt pins the exact prior TipCard cover-badge predecessor bytes; nothing historical is rewritten.
  assert.deepEqual(
    receipt.priorReceipts.map(({ path, wholeFileSHA256 }) => [path, wholeFileSHA256]),
    [
      [
        'docs/components/tip-card/v0.1/cover-badge-approval.json',
        'sha256:d4a7040af6eb27ee28d895478d3934092fa2d3665fb1b0c7f51d8124a6248aa4'
      ]
    ]
  );
  for (const prior of receipt.priorReceipts) {
    assert.equal(digest(fs.readFileSync(resolve(root, prior.path))), prior.wholeFileSHA256, prior.path);
  }
  assert.ok(laterReceipts('docs/components/tip-card/v0.1/cover-badge-approval.json').has(articleFeatureReference));
  assert.deepEqual(
    receipt.entries.map(({ convention }) => convention.id),
    ['card-link-action-label', 'content-detail', 'decorative-cover-word']
  );
  // The usage revision is read from the reviewed working-tree file, never pinned to an older receipt byte.
  const revision = digest(fs.readFileSync(resolve(root, 'packages/ui/src/molecules/article-feature/types.ts')));
  const expected = [
    ['card-link-action-label', 'actionLabel', 'ArticleFeature', 'ArticleFeatureProps', 'string'],
    ['content-detail', 'detail', 'ArticleFeature', 'ArticleFeatureProps', 'string'],
    ['decorative-cover-word', 'coverWord', 'ArticleFeatureCover', 'ArticleFeatureCoverProps', 'string']
  ];
  for (const [id, name, component, symbol, type] of expected) {
    const record = receipt.entries.find(({ convention }) => convention.id === id);
    const entry = registry.find(({ id: entryId }) => entryId === id);
    assert.ok(entry, id);
    const { approval, usages, ...convention } = entry;
    assert.deepEqual(record.convention, convention, id);
    assert.equal(record.scope, `convention:${id}`, id);
    assert.equal(record.contentHash, props.conventionHash(entry), id);
    assert.equal(record.contentHash, approval.contentHash, id);
    assert.deepEqual(approval, {
      reference: articleFeatureReference,
      scope: record.scope,
      contentHash: record.contentHash
    });
    assert.equal(entry.status, 'approved', id);
    assert.equal(entry.name, name, id);
    assert.deepEqual(entry.aliases, [], id);
    assert.deepEqual(entry.exceptions, [], id);
    assert.equal(usages.length, 1, id);
    assert.equal(usages[0].component, component, id);
    assert.equal(usages[0].type, type, id);
    assert.equal(usages[0].status, 'existing', id);
    assert.deepEqual(
      usages[0].source,
      { path: 'packages/ui/src/molecules/article-feature/types.ts', symbol, revision },
      id
    );
    assert.deepEqual(historicalRegistry([entry])[0].usages, [], id);
    const changed = structuredClone(registry);
    changed.find(({ id: entryId }) => entryId === id).meaning += ' Changed.';
    assert.throws(() => validate(changed), /approval/i, id);
  }
  // Reviewed ArticleFeature usages land exactly on the applied approved entries; nothing else gains one.
  assert.deepEqual(
    registry
      .filter((entry) => entry.usages.some(({ component }) => component === 'ArticleFeature'))
      .map(({ id }) => id)
      .sort(),
    [
      'card-link-action-label',
      'content-description',
      'content-detail',
      'heading-eyebrow',
      'heading-level',
      'heading-title',
      'slot-composition'
    ]
  );
  assert.deepEqual(
    registry
      .filter((entry) => entry.usages.some(({ component }) => component === 'ArticleFeatureCover'))
      .map(({ id }) => id)
      .sort(),
    ['cover-badge', 'decorative-cover-mark', 'decorative-cover-word']
  );
  // The retracted thumbnail-badge reuse stays retracted and option-metadata stays unwidened.
  const thumbnail = registry.find(({ id }) => id === 'thumbnail-badge');
  assert.deepEqual(
    thumbnail.usages.map(({ component }) => component),
    ['SelectTileOption']
  );
  const meta = registry.find(({ id }) => id === 'option-metadata');
  assert.deepEqual(
    meta.usages.map(({ component }) => component),
    ['SelectTileOption']
  );
});

test('SectionNav binds its approved convention and reviewed existing usages', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/components/section-nav/v0.1/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const entry = registry.find(({ id }) => id === 'active-section-id');
  const plan = fs.readFileSync(resolve(root, 'docs/components/section-nav/v0.1/implementation-plan.md'), 'utf8');
  assert.equal(digest(plan), 'sha256:16c42595c77871d8aa04ade026588167604b31c555e38aa2fc3cbdab379aad3f');
  const proposal = JSON.parse(plan.split('## 4. G4')[1].split('```json\n')[1].split('\n```')[0]);
  const { approval, usages, ...convention } = entry;
  const { approval: _pending, usages: _none, ...proposed } = proposal;
  assert.deepEqual(convention, { ...proposed, status: 'approved' });
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar plan y gates (Recomendado)');
  assert.deepEqual(receipt.entries, [
    { scope: 'convention:active-section-id', contentHash: props.conventionHash(entry), convention }
  ]);
  assert.deepEqual(approval, {
    reference,
    scope: receipt.entries[0].scope,
    contentHash: receipt.entries[0].contentHash
  });
  const path = 'packages/ui/src/organisms/section-nav/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  for (const id of [
    'active-section-id',
    'accessible-name',
    'collection-items',
    'primary-value',
    'navigation-intent',
    'open-state',
    'initial-uncontrolled-open',
    'open-change'
  ]) {
    const usage = registry.find((item) => item.id === id).usages.find((item) => item.component === 'SectionNav');
    assert.deepEqual(usage.source, { path, symbol: 'SectionNavProps', revision });
    assert.equal(usage.status, 'existing');
  }
  assert.equal(usages.length, 1);
  for (const prior of receipt.priorReceipts) {
    assert.equal(prior.wholeFileSHA256, digest(fs.readFileSync(resolve(root, prior.path))));
  }
  validate(registry);
  const changed = structuredClone(registry);
  changed.find(({ id }) => id === entry.id).meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
});

test('NotesBoard binds the approved plan convention and reviewed sticky usage', () => {
  const reference = 'docs/components/notes-board/v0.1/prop-naming-approval.json';
  const plan = fs.readFileSync(resolve(root, 'docs/components/notes-board/v0.1/implementation-plan.md'), 'utf8');
  assert.equal(digest(plan), 'sha256:f70605329effcc833da4fa9f5e274df43525651321bdd2af45af85d40b034569');
  const approvalPath = 'docs/components/web-catalog/v0.1/layer-d-plan-approvals.md';
  const approvalText = fs.readFileSync(resolve(root, approvalPath), 'utf8');
  assert.match(approvalText, /NotesBoard plan: "Aprobar plan y gates \(Recomendado\)"/);
  assert.ok(approvalText.includes('`board-sticky-side` / `sticky`'));
  const proposal = JSON.parse(plan.split('## 5. Naming proposal')[1].split('```json\n')[1].split('\n```')[0]);
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(receipt.evidence.channel, approvalPath);
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar plan y gates (Recomendado)');
  assert.ok(
    receipt.evidence.interpretation.includes('f70605329effcc833da4fa9f5e274df43525651321bdd2af45af85d40b034569')
  );
  assert.deepEqual(receipt.priorReceipts, [
    {
      path: 'docs/components/section-shell/v0.1/prop-naming-approval.json',
      wholeFileSHA256: digest(
        fs.readFileSync(resolve(root, 'docs/components/section-shell/v0.1/prop-naming-approval.json'))
      )
    }
  ]);
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.deepEqual(receipt.semanticAmendments, []);
  const entry = actual.find(({ id }) => id === 'board-sticky-side');
  const { approval, usages, ...convention } = entry;
  const { approval: _pending, usages: _none, ...proposedConvention } = proposal;
  assert.deepEqual(convention, { ...proposedConvention, status: 'approved' });
  assert.deepEqual(receipt.entries, [
    { scope: 'convention:board-sticky-side', contentHash: props.conventionHash(entry), convention }
  ]);
  assert.deepEqual(approval, {
    reference,
    scope: 'convention:board-sticky-side',
    contentHash: props.conventionHash(entry)
  });
  const path = 'packages/ui/src/organisms/notes-board/types.ts';
  assert.deepEqual(usages, [
    {
      component: 'NotesBoard',
      type: 'boolean (default false)',
      status: 'existing',
      source: { path, symbol: 'NotesBoardProps', revision: digest(fs.readFileSync(resolve(root, path))) }
    }
  ]);
  assert.deepEqual(
    actual.flatMap((item) =>
      item.usages.filter((usage) => usage.component === 'NotesBoard' || usage.source.path === path).map(() => item.id)
    ),
    ['board-sticky-side']
  );
  const changed = structuredClone(actual);
  changed.find(({ id }) => id === 'board-sticky-side').meaning += ' Changed.';
  assert.throws(() => validate(changed), /approval/i);
});

test('SectionShell binds approved plan conventions and only its reviewed own-prop usages', () => {
  const reference = 'docs/components/section-shell/v0.1/prop-naming-approval.json';
  const planPath = 'docs/components/section-shell/v0.1/implementation-plan.md';
  const approvalPath = 'docs/components/web-catalog/v0.1/layer-d-plan-approvals.md';
  const plan = fs.readFileSync(resolve(root, planPath), 'utf8');
  assert.equal(digest(plan), 'sha256:0b62bfd213b8cca5337a616457e904f1d1059bbd52891ef61489b72a3b66fc2e');
  const approvalText = fs.readFileSync(resolve(root, approvalPath), 'utf8');
  assert.match(approvalText, /SectionShell plan: "Aprobar plan y gates \(Recomendado\)"/);
  assert.ok(approvalText.includes('`section-register` / `register` and `section-content-wrap` / `wrap`'));
  assert.ok(approvalText.includes('0b62bfd213b8cca5337a616457e904f1d1059bbd52891ef61489b72a3b66fc2e'));
  const proposals = JSON.parse(
    plan.split('## 5. Naming gate and parent-owned registry')[1].split('```json\n')[1].split('\n```')[0]
  );
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(receipt.evidence.channel, approvalPath);
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar plan y gates (Recomendado)');
  assert.ok(
    receipt.evidence.interpretation.includes('0b62bfd213b8cca5337a616457e904f1d1059bbd52891ef61489b72a3b66fc2e')
  );
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.deepEqual(receipt.semanticAmendments, []);
  assert.deepEqual(receipt.priorReceipts, [
    {
      path: 'docs/components/article-feature/v0.1/prop-naming-approval.json',
      wholeFileSHA256: 'sha256:069c5eda7312e4af4b7e511d1b79113a85fc588aab14130787845f8e9423d653'
    }
  ]);
  assert.ok(laterReceipts(articleFeatureReference).has(reference));
  const path = 'packages/ui/src/templates/section-shell/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  const expected = [
    ['section-register', 'SectionShellRegister'],
    ['section-content-wrap', 'boolean']
  ];
  assert.deepEqual(
    receipt.entries.map(({ scope }) => scope),
    expected.map(([id]) => `convention:${id}`)
  );
  for (const [id, type] of expected) {
    // The Footer v0.4 receipt widened both conventions later: compare the pre-image this receipt approved.
    const entry = registryBeforeSemanticAmendments([actual.find((item) => item.id === id)], reference)[0];
    const record = receipt.entries.find(({ scope }) => scope === `convention:${id}`);
    const proposal = proposals.find((item) => item.id === id);
    const { approval, usages, ...convention } = entry;
    const { approval: _pending, usages: _none, ...proposedConvention } = proposal;
    assert.deepEqual(convention, { ...proposedConvention, status: 'approved' });
    assert.deepEqual(record.convention, convention);
    assert.equal(record.contentHash, props.conventionHash(entry));
    assert.deepEqual(approval, { reference, scope: record.scope, contentHash: record.contentHash });
    assert.deepEqual(
      usages.filter(({ component }) => component === 'SectionShell'),
      [{ component: 'SectionShell', type, status: 'existing', source: { path, symbol: 'SectionShellProps', revision } }]
    );
    assert.deepEqual(historicalRegistry([entry])[0].usages, []);
    const changed = structuredClone(actual);
    changed.find((item) => item.id === id).meaning += ' Changed.';
    assert.throws(() => validate(changed), /approval/i);
  }
  assert.deepEqual(
    actual
      .filter(({ id, approval }) => id !== 'section-height' || approval?.reference !== sectionHeightReference)
      .flatMap((entry) =>
        entry.usages
          .filter((usage) => usage.component === 'SectionShell' || usage.source.path === path)
          .map(() => entry.id)
      )
      .sort(),
    expected.map(([id]) => id).sort()
  );
});

test('SectionShell height binds its v0.2 owner approval separately from the register and wrap receipts', () => {
  const receipt = JSON.parse(fs.readFileSync(resolve(root, sectionHeightReference), 'utf8'));
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.equal(receipt.evidence.channel, 'odd/tasks/website-backlog-v2.md#log');
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar todos, con los nombres');
  assert.match(receipt.evidence.interpretation, /L9 explicitly approves the SectionShell height name/);
  const planBytes = fs.readFileSync(resolve(root, 'docs/components/section-shell/v0.2/implementation-plan.md'));
  assert.ok(receipt.evidence.interpretation.includes(digest(planBytes).slice('sha256:'.length)));
  const prior = 'docs/components/section-shell/v0.1/prop-naming-approval.json';
  assert.deepEqual(receipt.priorReceipts, [
    { path: prior, wholeFileSHA256: digest(fs.readFileSync(resolve(root, prior))) }
  ]);
  assert.deepEqual(receipt.semanticAmendments, []);
  const scope = 'convention:section-height';
  const contentHash = 'sha256:5679caf87fe0d7c83eb859c2d1d7ce55b6d7926d6ffec3d458d62267b8acdde1';
  const entry = registry.find(({ id }) => id === 'section-height');
  assert.ok(entry);
  const { approval, usages, ...convention } = entry;
  assert.deepEqual(approval, { reference: sectionHeightReference, scope, contentHash });
  assert.deepEqual(receipt.entries, [{ scope, contentHash, convention }]);
  assert.equal(props.conventionHash(convention), contentHash);
  assert.deepEqual(convention.aliases, []);
  assert.deepEqual(convention.exceptions, []);
  const path = 'packages/ui/src/templates/section-shell/types.ts';
  const revision = digest(fs.readFileSync(resolve(root, path)));
  assert.deepEqual(usages, [
    {
      component: 'SectionShell',
      type: "'viewport' | 'content'",
      status: 'existing',
      source: { path, symbol: 'SectionShellProps', revision }
    }
  ]);
});

test('Footer v0.4 receipt binds the section register and wrap amendments to the owner decisions', () => {
  const reference = 'docs/components/footer/v0.4/prop-naming-approval.json';
  const specPath = 'docs/components/footer/v0.4/spec.md';
  const shellReference = 'docs/components/section-shell/v0.1/prop-naming-approval.json';
  const swatchReference = 'docs/components/color-swatch-group/v0.1/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(registry);
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-recorded-forwarded-owner-approval');
  assert.deepEqual(receipt.evidence.userStatements, [
    {
      quote: 'Sí, ampliarlo (Recomendado)',
      provenance: 'odd/tasks/round-5-consumer-requests.md L3 (register convention widening)',
      date: '2026-11-26'
    },
    {
      quote: 'Aprobar todas (Recomendado)',
      provenance: 'odd/tasks/round-5-consumer-requests.md L5 (specs, Footer v0.4 OQ-1 convention scope)',
      date: '2026-11-26'
    }
  ]);
  // The approved spec payload (its line-start first heading through EOF) quotes the amended text verbatim.
  const specText = fs.readFileSync(resolve(root, specPath), 'utf8');
  const payload = specText.slice(specText.search(/^## 1\. Purpose and scope$/m));
  assert.equal(receipt.evidence.specPath, specPath);
  assert.equal(receipt.evidence.specPayloadSHA256, digest(Buffer.from(payload)));
  assert.equal(
    receipt.evidence.specPayloadSHA256,
    'sha256:331bad27caec2d85105c724e0656addb15ff7cc9c49d0944b3d09491084d279a'
  );
  assert.match(receipt.evidence.interpretation, /not native review authority/i);
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.deepEqual(
    receipt.priorReceipts.map(({ path }) => path),
    [swatchReference, shellReference]
  );
  for (const prior of receipt.priorReceipts) {
    assert.equal(prior.wholeFileSHA256, digest(fs.readFileSync(resolve(root, prior.path))), prior.path);
  }
  assert.ok(laterReceipts(swatchReference).has(reference));
  assert.deepEqual(
    receipt.entries.map(({ scope }) => scope),
    ['convention:section-register', 'convention:section-content-wrap']
  );
  assert.deepEqual(
    receipt.semanticAmendments.map(({ id }) => id),
    ['section-register', 'section-content-wrap']
  );
  const amended = {
    'section-register': {
      meaning:
        'The combined visual register selected for a section frame or for the site footer; values and recipes are component-specific.',
      whenToUse: "Select a section's coordinated scene and material treatment, or the site footer's material treatment."
    },
    'section-content-wrap': {
      meaning: 'Whether a section frame or the site footer supplies its own centered content wrapper.',
      whenToUse: 'Choose whether section or footer children receive the page content max-width and gutters.'
    }
  };
  const shell = JSON.parse(fs.readFileSync(resolve(root, shellReference), 'utf8'));
  for (const amendment of receipt.semanticAmendments) {
    const previous = shell.entries.find(({ convention }) => convention.id === amendment.id);
    const current = registry.find(({ id }) => id === amendment.id);
    const record = receipt.entries.find(({ scope }) => scope === `convention:${amendment.id}`);
    assert.equal(amendment.previousReference, shellReference, amendment.id);
    assert.equal(amendment.previousContentHash, previous.contentHash, amendment.id);
    assert.equal(previous.contentHash, props.conventionHash(previous.convention), amendment.id);
    assert.deepEqual(amendment.changedFields, ['meaning', 'whenToUse'], amendment.id);
    for (const field of amendment.changedFields) {
      assert.equal(amendment.before[field], previous.convention[field], `${amendment.id} before ${field}`);
      assert.equal(amendment.after[field], current[field], `${amendment.id} after ${field}`);
      assert.equal(amendment.after[field], amended[amendment.id][field], `${amendment.id} spec text ${field}`);
      assert.ok(payload.includes(amendment.before[field]), `${amendment.id} spec before ${field}`);
      assert.ok(payload.includes(amendment.after[field]), `${amendment.id} spec after ${field}`);
    }
    // Only meaning and whenToUse change: identity, avoid, status, aliases and exceptions stay as approved before.
    for (const field of ['id', 'name', 'avoid', 'status', 'aliases', 'exceptions']) {
      assert.deepEqual(current[field], previous.convention[field], `${amendment.id} unchanged ${field}`);
    }
    assert.match(amendment.boundary, /SectionShell and Footer only/);
    const { approval, usages: _usages, ...convention } = current;
    assert.deepEqual(record.convention, convention, amendment.id);
    assert.equal(record.contentHash, props.conventionHash(current), amendment.id);
    assert.notEqual(record.contentHash, previous.contentHash, amendment.id);
    assert.deepEqual(approval, { reference, scope: record.scope, contentHash: record.contentHash }, amendment.id);
    // A later edit of the amended text without a renewed receipt is rejected.
    for (const field of ['meaning', 'whenToUse']) {
      const changed = structuredClone(registry);
      changed.find(({ id }) => id === amendment.id)[field] += ' Changed.';
      assert.throws(() => validate(changed), /approval/i, `${amendment.id} ${field}`);
    }
  }
});

test('template naming receipt pins the organism receipt and binds two new layout slots', () => {
  const reference = 'docs/decisions/prop-naming-template-specs-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  const registryBytes = fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'));
  const actual = JSON.parse(registryBytes);
  validate(actual);
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-observed-human-delegation');
  assert.notEqual(receipt.sourceRegistrySHA256, digest(registryBytes));
  assert.deepEqual(
    receipt.evidence.userStatements.map(({ quote }) => quote),
    [
      'no me preguntes, aplica tu las opciones sugeridas y si tengo que irerar en la revisión ya lo vemos',
      'no dejes pendientes. todo de una cuando definamos specs. añade captura y acepta props',
      'si'
    ]
  );
  assert.ok(receipt.evidence.userStatements.every(({ provenance }) => provenance.length > 0));
  assert.match(receipt.evidence.userStatements[2].provenance, /¿Seguimos con AppShell\?/);
  assert.match(receipt.evidence.interpretation, /No per-convention user quotation/);
  assert.equal(receipt.evidence.draftSnapshot.count, 1);
  assert.deepEqual(Object.keys(receipt.evidence.draftSnapshot.wholeFileSHA256), ['app-shell.md']);
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.deepEqual(receipt.semanticAmendments, []);
  assert.deepEqual(
    receipt.entries.map(({ convention }) => convention.id),
    ['side-navigation', 'bottom-navigation']
  );

  const history = new Map();
  for (const prior of receipt.priorReceipts) {
    const bytes = fs.readFileSync(resolve(root, prior.path));
    assert.equal(digest(bytes), prior.wholeFileSHA256, prior.path);
    history.set(prior.path, JSON.parse(bytes));
  }
  assert.equal(history.size, 5);
  assert.ok(history.has('docs/decisions/prop-naming-organism-specs-approval.json'));
  const historicalIds = new Set(
    [...history.values()].flatMap(({ entries }) => entries.map(({ convention }) => convention.id))
  );
  for (const record of receipt.entries) {
    assert.equal(historicalIds.has(record.convention.id), false, record.convention.id);
    const entry = actual.find((entry) => entry.id === record.convention.id);
    assert.ok(entry, record.scope);
    const { approval, usages, ...convention } = entry;
    assert.deepEqual(record.convention, convention, entry.id);
    assert.equal(record.scope, `convention:${entry.id}`);
    assert.equal(record.contentHash, props.conventionHash(entry), entry.id);
    assert.deepEqual(approval, { reference, scope: record.scope, contentHash: record.contentHash });
    // The receipt pins convention content, not later reviewed usage evidence.
    assert.deepEqual(
      historicalRegistry(
        [entry],
        postReceiptUsages.filter(({ conventionId }) => conventionId === entry.id)
      )[0].usages,
      [],
      entry.id
    );
    assert.deepEqual(convention.aliases, [], entry.id);
    assert.deepEqual(convention.exceptions, [], entry.id);
    const changed = structuredClone(actual);
    changed.find((entry) => entry.id === record.convention.id).meaning += ' Changed.';
    assert.throws(() => validate(changed), /approval/i, entry.id);
  }
  assert.equal(actual.find(({ id }) => id === 'side-navigation').name, 'sideNavigation');
  assert.equal(actual.find(({ id }) => id === 'bottom-navigation').name, 'bottomNavigation');
  const later = laterReceipts(reference);
  const laterAdded = [...later.values()].flatMap((laterReceipt) =>
    receiptConventions(laterReceipt).filter(
      ({ convention }) =>
        !historicalIds.has(convention.id) &&
        !receipt.entries.some((r) => r.convention.id === convention.id) &&
        !laterReceipt.semanticAmendments.some(({ id }) => id === convention.id)
    )
  );
  assert.equal(historicalRegistry(actual).length, 125 + laterAdded.length + parallelNowCardReceipt.entries.length);
});

const isotipoReference = 'docs/decisions/prop-naming-isotipo3d-approval.json';
const skeletonReference = 'docs/decisions/prop-naming-skeleton-v0.2-approval.json';
const isotipoPriorPins = [
  ['gauge', '97374db3519c5cd1b0c7c05e5c73974138c47ce38c4326e702f613f800b69911'],
  ['atom-specs', 'a615c560018e7d142a9e627d85ba101c57c35a5289abf2fa48bf1cec0b69903b'],
  ['ambient-background', 'bf7574a50d0d52f0bc2fc2a2c224d200b0dd84537c3ec565f193b3cd93190e71'],
  ['molecule-specs', '2ef1fd8192f5004da741b83570a08b4a2e517cee6e714cd6154e37d67b53e838'],
  ['organism-specs', 'c8bdcbb7e3ef9ef2621440b97128b8468b7c5f10b2e5e9b2de528abee4d9dea4'],
  ['template-specs', '4bf0cffbbb2403aedd4830b4983519c863ebd851705f7050f4b7f104327a550a']
].map(([name, hash]) => ({
  path: `docs/decisions/prop-naming-${name}-approval.json`,
  wholeFileSHA256: `sha256:${hash}`
}));
function checkIsotipoHistory(receipt, read = (path) => fs.readFileSync(resolve(root, path))) {
  assert.deepEqual(receipt.priorReceipts, isotipoPriorPins);
  for (const prior of receipt.priorReceipts) {
    assert.equal(digest(read(prior.path)), prior.wholeFileSHA256, prior.path);
  }
}

test('Isotipo3D naming receipt preserves 125 entries and binds three scoped approvals, not full Draft consent', () => {
  const receipt = JSON.parse(fs.readFileSync(resolve(root, isotipoReference), 'utf8'));
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  // Later receipts may only add conventions; this frozen snapshot keeps its own 128 entries.
  const knownAtSkeleton = new Set(
    [
      ...receipt.priorReceipts.flatMap(({ path }) => JSON.parse(fs.readFileSync(resolve(root, path), 'utf8')).entries),
      ...receipt.entries
    ].map(({ convention }) => convention.id)
  );
  const laterAdded = new Set(
    [...laterReceipts(skeletonReference).values()]
      .flatMap((laterReceipt) => receiptConventions(laterReceipt))
      .map(({ convention }) => convention.id)
      .filter((id) => !knownAtSkeleton.has(id))
  );
  assert.equal(historicalRegistry(actual).length, 128 + laterAdded.size + parallelNowCardReceipt.entries.length);
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-observed-human-delegation');
  assert.equal(receipt.sourceRegistrySHA256, 'sha256:b5d1ffd75c8ded3c976115db39d9515f0ce321bdc15892fb63156309feea9adc');
  assert.equal(
    digest(
      `${JSON.stringify(
        registryBeforeSemanticAmendments(
          historicalRegistry(actual)
            .filter(
              ({ id }) =>
                ![
                  'dialog-overlay-scope',
                  'close-auto-focus',
                  'active-section-id',
                  'scene-media',
                  'scene-social',
                  'choreography-zone-table',
                  'anchor-zone-binding',
                  'zone-change'
                ].includes(id)
            )
            .slice(0, 125),
          isotipoReference
        ),
        null,
        2
      )}\n`
    ),
    receipt.sourceRegistrySHA256
  );
  assert.equal(receipt.sourceRegistryEntryCount, 125);
  assert.deepEqual(receipt.previouslyProposedNowApproved, ['effect-scene', 'effect-progress', 'pointer-tilt']);
  assert.deepEqual(receipt.semanticAmendments, []);
  assert.deepEqual(
    receipt.evidence.userStatements.map(({ quote }) => quote),
    ['ok']
  );
  assert.ok(receipt.evidence.userStatements[0].provenance.length > 0);
  assert.equal(
    receipt.evidence.question,
    '¿Autorizás conservar las tres capturas como referencias —Lab con recorte y fallback solo geometría/paleta— y registrar las convenciones scene, progress y pointerTilt? Sin instalar three, implementar ni publicar todavía.'
  );
  assert.match(receipt.evidence.interpretation, /not.*per-payload/);
  assert.equal(receipt.evidence.draftSnapshot.path, '.playwright-mcp/specs/isotipo3d/isotipo3d-v0.3.md');
  assert.equal(
    receipt.evidence.draftSnapshot.wholeFileSHA256,
    'sha256:a926e56dfc4b28d257f3cdabfeab7f4ac9e51c765030848d09190d7d3afaacfc'
  );
  assert.equal(
    receipt.evidence.draftSnapshot.canonicalSHA256,
    'sha256:8e2c363cc6871657789e94b17b68ddeaae3d6a358fe55ebbaa828b2f0e24389c'
  );
  assert.equal(receipt.evidence.draftSnapshot.canonicalBytes, 49890);
  checkIsotipoHistory(receipt);
  assert.ok(laterReceipts('docs/decisions/prop-naming-template-specs-approval.json').has(isotipoReference));
  const hashes = [
    [
      'effect-scene',
      'scene',
      '153b68933d1df373b063201e03fcac8c33b6780cec26065802af47bfbf6507dc',
      'a0ddc8aa8c8209ef712164e164408cf2e0d49d7b1ff11a9497d7e40c78f37818'
    ],
    [
      'effect-progress',
      'progress',
      '2d645be86ca2574d3b8a0330e846def3894da1cdfd46f2f7b3e204bdbf8bd36d',
      '5d3b9c8baefc158b078147f53b76a57f54a63e825c105f63f638010c2188a4b9'
    ],
    [
      'pointer-tilt',
      'pointerTilt',
      '91eae46168acb123c0f532b1ed3e45e0c9403386816faa20fc5c8977e3dd7815',
      '4dd09b904cc3152e23929278dda86055a623f6c837977a691d7f7f93d71e5c00'
    ]
  ];
  assert.deepEqual(
    receipt.entries.map(({ convention }) => convention.id),
    hashes.map(([id]) => id)
  );
  for (const [id, name, proposedHash, approvedHash] of hashes) {
    const record = receipt.entries.find(({ convention }) => convention.id === id);
    const entry = actual.find((entry) => entry.id === id);
    const { approval, usages, ...convention } = entry;
    assert.equal(entry.name, name);
    assert.equal(entry.status, 'approved');
    assert.deepEqual(record.convention, convention);
    assert.deepEqual(record.proposedConvention, { ...entry, status: 'proposed', approval: null, usages: [] });
    assert.equal(record.proposedContentHash, `sha256:${proposedHash}`);
    assert.equal(record.proposedContentHash, props.conventionHash(record.proposedConvention));
    assert.equal(record.contentHash, `sha256:${approvedHash}`);
    assert.equal(record.contentHash, props.conventionHash(entry));
    assert.equal(record.scope, `convention:${id}`);
    assert.deepEqual(approval, { reference: isotipoReference, scope: record.scope, contentHash: record.contentHash });
    assert.deepEqual(usages, []);
    assert.deepEqual(entry.aliases, []);
    assert.deepEqual(entry.exceptions, []);
  }
  assert.equal(
    actual.find(({ id }) => id === 'layer-opacity').approval.reference,
    'docs/decisions/prop-naming-ambient-background-approval.json'
  );
});

test('Isotipo3D rejects stale naming approvals and refreshed-but-unreviewed receipt semantics', () => {
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const receipt = JSON.parse(fs.readFileSync(resolve(root, isotipoReference), 'utf8'));
  for (const record of receipt.entries) {
    const changed = structuredClone(actual);
    const entry = changed.find(({ id }) => id === record.convention.id);
    entry.meaning += ' Changed.';
    assert.throws(() => validate(changed), /approval/i);
    entry.approval.contentHash = props.conventionHash(entry);
    assert.notEqual(entry.approval.contentHash, record.contentHash);
    const { approval: _approval, usages: _usages, ...convention } = entry;
    assert.notDeepEqual(convention, record.convention);
  }
});

test('Isotipo3D predecessor pins reject changed prior receipt bytes, changed pins and missing history in memory', () => {
  const receipt = JSON.parse(fs.readFileSync(resolve(root, isotipoReference), 'utf8'));
  for (const prior of isotipoPriorPins) {
    assert.throws(
      () =>
        checkIsotipoHistory(receipt, (path) => {
          const bytes = fs.readFileSync(resolve(root, path));
          return path === prior.path ? Buffer.concat([bytes, Buffer.from('\n')]) : bytes;
        }),
      /AssertionError/
    );
    const changed = structuredClone(receipt);
    changed.priorReceipts.find(({ path }) => path === prior.path).wholeFileSHA256 = `sha256:${'0'.repeat(64)}`;
    assert.throws(() => checkIsotipoHistory(changed), /AssertionError/);
  }
  const missing = structuredClone(receipt);
  missing.priorReceipts.pop();
  assert.throws(() => checkIsotipoHistory(missing), /AssertionError/);
});

test('Skeleton v0.2 naming receipt records the owner published-spec approval and widens signal-pulse', () => {
  const receipt = JSON.parse(fs.readFileSync(resolve(root, skeletonReference), 'utf8'));
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  // Later receipts may only add conventions; this frozen snapshot keeps its own 128 entries.
  const knownAtSkeleton = new Set(
    [
      ...receipt.priorReceipts.flatMap(({ path }) => JSON.parse(fs.readFileSync(resolve(root, path), 'utf8')).entries),
      ...receipt.entries
    ].map(({ convention }) => convention.id)
  );
  const laterAdded = new Set(
    [...laterReceipts(skeletonReference).values()]
      .flatMap((laterReceipt) => receiptConventions(laterReceipt))
      .map(({ convention }) => convention.id)
      .filter((id) => !knownAtSkeleton.has(id))
  );
  assert.equal(historicalRegistry(actual).length, 128 + laterAdded.size + parallelNowCardReceipt.entries.length);
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.authority, 'assistant-observed-human-delegation');
  assert.equal(receipt.sourceRegistryEntryCount, 128);
  assert.equal(receipt.sourceRegistrySHA256, 'sha256:76bd797a68e19111cb1449730149b766b2377acc08475ede02508adc0eb13885');
  assert.notEqual(
    receipt.sourceRegistrySHA256,
    digest(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json')))
  );
  assert.deepEqual(receipt.previouslyProposedNowApproved, []);
  assert.match(
    receipt.evidence.draftSnapshot.reference,
    /^https:\/\/github\.com\/egdev6\/egdev-design-system\/issues\/102#issuecomment-6328255802$/
  );
  assert.equal(
    receipt.evidence.draftSnapshot.canonicalSHA256,
    'sha256:4fea97ea3b2fcd36116fb3ab5acffb54ff9645f6f74a38616f67e0c16c6b5a72'
  );
  assert.deepEqual(
    receipt.evidence.userStatements.map(({ quote }) => quote),
    ['aprueba y publica']
  );
  assert.match(receipt.evidence.userStatements[0].provenance, /issues\/102#issuecomment-6328255802/);
  assert.match(receipt.evidence.userStatements[0].provenance, /2026-10-22/);
  assert.match(receipt.evidence.interpretation, /not.*per-payload/);

  const history = new Map();
  for (const prior of receipt.priorReceipts) {
    const bytes = fs.readFileSync(resolve(root, prior.path));
    assert.equal(digest(bytes), prior.wholeFileSHA256, prior.path);
    history.set(prior.path, JSON.parse(bytes));
  }
  assert.equal(history.size, 7);
  assert.ok(history.has('docs/decisions/prop-naming-atom-specs-approval.json'));
  assert.ok(laterReceipts(isotipoReference).has(skeletonReference));

  assert.deepEqual(
    receipt.semanticAmendments.map(({ id }) => id),
    ['signal-pulse']
  );
  const [amendment] = receipt.semanticAmendments;
  assert.equal(amendment.previousReference, 'docs/decisions/prop-naming-atom-specs-approval.json');
  const previous = history
    .get(amendment.previousReference)
    .entries.find(({ convention }) => convention.id === amendment.id);
  assert.equal(previous.contentHash, amendment.previousContentHash);
  assert.equal(previous.contentHash, props.conventionHash(previous.convention));
  const current = receipt.entries.find(({ convention }) => convention.id === amendment.id);
  assert.notEqual(current.contentHash, previous.contentHash);
  const changedFields = Object.keys(previous.convention).filter(
    (field) => JSON.stringify(previous.convention[field]) !== JSON.stringify(current.convention[field])
  );
  assert.deepEqual(changedFields.sort(), ['avoid', 'meaning', 'whenToUse']);
  assert.deepEqual([...amendment.changedFields].sort(), changedFields);
  for (const field of changedFields) {
    assert.equal(amendment.before[field], previous.convention[field], field);
    assert.equal(amendment.after[field], current.convention[field], field);
  }
  assert.equal(
    current.convention.meaning,
    'Whether a decorative signal indicator or placeholder plays its pulse animation; reduced-motion preferences always stop it.'
  );
  assert.equal(
    current.convention.whenToUse,
    'A decorative signal indicator or content placeholder offers an optional pulsing emphasis that the consumer can switch to a static presentation.'
  );
  assert.equal(
    current.convention.avoid,
    'Progress or completion animation, general motion toggles for interactive components, or conveying meaning only through motion.'
  );
  assert.ok(amendment.boundary.length > 0);

  assert.equal(receipt.entries.length, 1);
  for (const record of receipt.entries) {
    const entry = actual.find((entry) => entry.id === record.convention.id);
    assert.ok(entry, record.scope);
    const { approval, usages, ...convention } = entry;
    assert.deepEqual(record.convention, convention);
    assert.equal(record.scope, `convention:${entry.id}`);
    assert.equal(record.contentHash, props.conventionHash(entry));
    assert.deepEqual(approval, {
      reference: skeletonReference,
      scope: record.scope,
      contentHash: record.contentHash
    });
    const implementationUsage = {
      component: 'Skeleton',
      type: 'boolean',
      status: 'existing',
      source: {
        path: 'packages/ui/src/primitives/skeleton/types.ts',
        symbol: 'SkeletonProps',
        revision: digest(fs.readFileSync(resolve(root, 'packages/ui/src/primitives/skeleton/types.ts')))
      }
    };
    assert.deepEqual(
      usages.filter(({ source }) => source.path === implementationUsage.source.path),
      [implementationUsage]
    );
    // Later implementations (StatusDot, #71) append only reviewed post-receipt usages.
    assert.deepEqual(historicalRegistry([entry])[0].usages, []);
    assert.equal(entry.id, 'signal-pulse');
    assert.equal(entry.name, 'pulse');
    assert.equal(entry.status, 'approved');
    assert.deepEqual(entry.aliases, []);
    assert.deepEqual(entry.exceptions, []);
  }
  // The implementation commit records exactly one Skeleton usage under signal-pulse.
  assert.equal(
    actual.find(({ id }) => id === 'signal-pulse').usages.filter(({ component }) => component === 'Skeleton').length,
    1
  );
});

test('promoting observed usage to existing does not approve or change its proposed convention', () => {
  const registry = seed();
  const entry = registry[0];
  entry.usages[0].status = 'proposed';
  const before = props.conventionHash(entry);
  entry.usages[0].status = 'existing';
  assert.doesNotThrow(() => validate(registry));
  assert.equal(entry.status, 'proposed');
  assert.equal(entry.approval, null);
  assert.equal(props.conventionHash(entry), before);
  assert.match(renderRegistry(registry), /proposed; None recorded/);
});

for (const status of ['approved', 'deprecated']) {
  test(`${status} requires approval; synthetic scoped content-bound approval is accepted without proving consent`, () => {
    const registry = seed();
    registry[0].status = status;
    assert.throws(() => validate(registry), /approval/i);
    delete registry[0].approval;
    assert.throws(() => validate(registry), /approval/i);
    approve(registry[0], status);
    assert.doesNotThrow(() => validate(registry));
  });
}

for (const [field, value] of [
  ['reference', ' '],
  ['reference', 'approved by someone'],
  ['reference', 'http://example.test/review/1'],
  ['reference', 'https://user:password@example.test/review/1'],
  ['reference', '../approval.md'],
  ['reference', '/outside/approval.md'],
  ['reference', 'scripts/missing-approval.md'],
  ['scope', ' '],
  ['scope', 'convention:another-id'],
  ['contentHash', ' '],
  ['contentHash', 'sha256:invalid'],
  ['contentHash', `sha256:${'0'.repeat(64)}`]
]) {
  test(`rejects invalid approval ${field}: ${value}`, () => {
    const registry = seed();
    approve(registry[0]);
    registry[0].approval[field] = value;
    assert.throws(() => validate(registry));
  });
}

test('local approval references must resolve inside the repository; proposed entries cannot claim approval', () => {
  const registry = seed();
  approve(registry[0]);
  registry[0].approval.reference = `${sourcePath}#review-record`;
  assert.doesNotThrow(() => validate(registry));
  const io = {
    ...fs,
    realpathSync: (path) => (path === resolve(root, sourcePath) ? '/outside/approval' : fs.realpathSync(path))
  };
  assert.throws(() => validate(registry, { io }), /outside/);
  registry[0].status = 'proposed';
  assert.throws(() => validate(registry), /approval/i);
});

test('convention hashes have a fixed canonical definition, no approval/usage dependency and no array-order dependency', () => {
  const registry = seed();
  const e = registry[0];
  const canonical = {
    aliases: [],
    avoid: e.avoid,
    exceptions: [],
    id: e.id,
    meaning: e.meaning,
    name: e.name,
    status: e.status,
    whenToUse: e.whenToUse
  };
  assert.equal(props.conventionHash(e), digest(JSON.stringify(canonical)));
  e.aliases = ['z', 'a'];
  e.exceptions = [pendingException(), pendingException({ scope: 'Other', reason: 'Other reason.' })];
  approve(e);
  const before = props.conventionHash(e);
  e.approval.reference = 'https://example.test/reviews/2';
  e.usages.push({ component: 'Other', type: 'number', status: 'proposed', source: source() });
  approveException(e, e.exceptions[0]);
  e.aliases.reverse();
  e.exceptions.reverse();
  assert.equal(props.conventionHash(e), before);
  assert.doesNotThrow(() => validate(registry));
});

for (const key of ['id', 'name', 'meaning', 'whenToUse', 'avoid', 'status', 'aliases', 'exceptions']) {
  test(`approval goes stale when convention ${key} changes`, () => {
    const registry = seed();
    approve(registry[0]);
    const e = registry[0];
    if (key === 'aliases') {
      e.aliases.push('selected');
    } else if (key === 'exceptions') {
      e.exceptions.push(pendingException());
    } else if (key === 'status') {
      e.status = 'deprecated';
    } else {
      e[key] += 'Changed';
    }
    assert.throws(() => validate(registry), /approval/i);
  });
}

const invalid = [
  ['canonical name case collision', second({ name: 'VALUE' })],
  ['semantic ID collision', second({ id: 'SELECTED-VALUE' })],
  ['duplicate alias', entry({ aliases: ['selected', 'SELECTED'] })],
  ['alias canonical collision', entry({ aliases: ['VALUE'] })],
  [
    'cross-entry alias collision',
    [...entry({ aliases: ['selected'] }), ...entry({ id: 'other', name: 'other', aliases: ['SELECTED'] })]
  ],
  ['alias collides with later canonical', [...entry({ aliases: ['other'] }), ...entry({ id: 'other', name: 'OTHER' })]],
  ['duplicate component usage', entry({ usages: [seed()[0].usages[0], { ...seed()[0].usages[0], type: 'number' }] })],
  ['cross-entry public usage', second({ aliases: ['value'] })],
  ['missing source', evidence({ path: 'scripts/missing-prop-evidence.mjs' })],
  ['traversal', evidence({ path: 'scripts/../package.json' })],
  ['absolute source', evidence({ path: resolve(root, sourcePath) })],
  ['directory source', evidence({ path: 'scripts' })],
  ['backslash source', evidence({ path: 'scripts\\evidence' })],
  ['legacy string source', usage({ source: sourcePath })],
  ['absent source object', usage({ source: undefined })],
  ['missing source path', usage({ source: { symbol: 'ExampleProps', revision: source().revision } })],
  ['missing symbol', usage({ source: { path: sourcePath, revision: source().revision } })],
  ['empty symbol', evidence({ symbol: ' ' })],
  ['missing revision', usage({ source: { path: sourcePath, symbol: 'ExampleProps' } })],
  ['non-hash revision', evidence({ revision: 'HEAD' })],
  ['wrong file hash', evidence({ revision: `sha256:${'0'.repeat(64)}` })],
  ['bad convention status', entry({ status: 'existing' })],
  ['bad usage status', usage({ status: 'approved' })],
  ['empty type', usage({ type: ' ' })],
  ['empty meaning', entry({ meaning: '' })],
  ['unscoped exception', entry({ exceptions: [pendingException({ scope: '' })] })],
  ['wildcard exception scope', entry({ exceptions: [pendingException({ scope: '*' })] })],
  ['empty reason', entry({ exceptions: [pendingException({ reason: ' ' })] })],
  ['missing alternative prop name', entry({ exceptions: [{ scope: 'Example', reason: 'Reason.', approval: null }] })],
  ['invalid alternative prop name', entry({ exceptions: [pendingException({ propName: 'not-a-prop' })] })],
  ['same alternative as canonical', entry({ exceptions: [pendingException({ propName: 'VALUE' })] })],
  [
    'missing exception approval',
    entry({ exceptions: [{ scope: 'Example', propName: 'selected', reason: 'Reason.' }] })
  ],
  ['missing aliases', entry({ aliases: undefined })],
  ['extra entry field', entry({ invented: true })],
  ['extra source field', evidence({ invented: true })],
  ['invalid object', [null]]
];
for (const [name, registry] of invalid) {
  test(`rejects ${name}`, () => assert.throws(() => validate(registry)));
}

test('rejects malformed schema and symlink evidence outside root before reading', () => {
  for (const registry of [null, {}, [], [42]]) {
    assert.throws(() => validate(registry));
  }
  const io = {
    ...fs,
    readFileSync: () => assert.fail('must not read escaping evidence'),
    realpathSync: (path) => (path === resolve(root, sourcePath) ? '/outside/evidence' : fs.realpathSync(path))
  };
  assert.throws(() => validate(seed(), { io }), /outside/);
});

test('pending and approved exceptions bind component, alternative prop name and reason without global alias promotion', () => {
  const registry = seed();
  const exception = pendingException();
  registry[0].exceptions.push(exception);
  assert.doesNotThrow(() => validate(registry));
  assert.match(renderRegistry(registry), /Pending exception \(Example → selectedValue\)/);
  assert.deepEqual(registry[0].aliases, []);
  assert.equal(
    props.exceptionHash(exception),
    digest(
      JSON.stringify({
        propName: exception.propName,
        reason: exception.reason,
        scope: exception.scope
      })
    )
  );
  approveException(registry[0], exception);
  assert.doesNotThrow(() => validate(registry));
  assert.match(renderRegistry(registry), /Approved exception \(Example → selectedValue\)/);
  for (const key of ['scope', 'propName', 'reason']) {
    const changed = structuredClone(registry);
    changed[0].exceptions[0][key] += 'Changed';
    assert.throws(() => validate(changed), /approval/i);
  }
  for (const field of ['reference', 'scope', 'contentHash']) {
    const changed = structuredClone(registry);
    changed[0].exceptions[0].approval[field] = '';
    assert.throws(() => validate(changed), /approval/i);
  }
  exception.approval.scope = 'convention:selected-value';
  assert.throws(() => validate(registry), /approval/i);
});

test('approved alternative conflicts are component-scoped; pending exceptions grant no API permission', () => {
  const registry = second({ name: 'selectedValue' });
  const exception = pendingException();
  registry[0].exceptions.push(exception);
  registry[1].usages = [{ ...seed()[0].usages[0] }];
  assert.doesNotThrow(() => validate(registry));
  approveException(registry[0], exception);
  assert.throws(() => validate(registry), /public usage/i);
  registry[1].usages[0].component = 'Other';
  assert.doesNotThrow(() => validate(registry));
  registry.reverse();
  assert.doesNotThrow(() => validate(registry));
  registry[0].name = 'otherValue';
  registry[0].exceptions.push(pendingException({ propName: 'SELECTEDVALUE' }));
  approveException(registry[0], registry[0].exceptions[0]);
  assert.throws(() => validate(registry), /public usage/i);
});

test('duplicate scoped exceptions are rejected case-insensitively, not made global aliases', () => {
  const registry = seed();
  registry[0].exceptions = [pendingException(), pendingException({ scope: 'EXAMPLE', propName: 'SELECTEDVALUE' })];
  assert.throws(() => validate(registry), /duplicate/i);
  registry[0].exceptions[1].scope = 'Other';
  registry[0].aliases = ['selectedValue'];
  assert.doesNotThrow(() => validate(registry));
});

test('view is stable across ordering, escapes Markdown and displays approval and source evidence as text', () => {
  const registry = seed();
  registry[0].aliases = ['z', 'a'];
  registry[0].exceptions = [
    pendingException({ scope: 'Z', reason: 'Z reason' }),
    pendingException({ scope: 'A', reason: 'A | reason' })
  ];
  approveException(registry[0], registry[0].exceptions[0]);
  approve(registry[0]);
  registry[0].usages.push({ component: 'Another', type: 'number | null', status: 'proposed', source: source() });
  registry.push({ ...seed()[0], id: 'size', name: 'size', usages: [] });
  const before = renderRegistry(registry);
  registry.reverse();
  for (const entry of registry) {
    for (const key of ['usages', 'aliases', 'exceptions']) {
      entry[key].reverse();
    }
  }
  assert.equal(renderRegistry(registry), before);
  assert.match(before, /number &#124; null/);
  assert.match(before, /A &#124; reason/);
  assert.ok(before.includes(registry[1].approval.reference));
  assert.ok(before.includes(registry[1].approval.scope));
  assert.ok(before.includes(registry[1].approval.contentHash));
  assert.ok(before.includes(sourcePath));
  assert.ok(before.includes(source().revision));
  assert.doesNotMatch(before, /\[object Object\]/);
  assert.ok(before.includes('`convention:<entry.id>`'));
  assert.ok(before.includes('`exception:<entry.id>:<scope>:<propName>`'));
});

function fixture(overrides = {}) {
  const registryPath = 'skills/_shared/prop-naming.json';
  const outputPath = 'docs/prop-naming.md';
  const files = new Map([
    [resolve(root, registryPath), JSON.stringify(seed())],
    [resolve(root, outputPath), 'stale\n'],
    [resolve(root, sourcePath), fs.readFileSync(resolve(root, sourcePath))]
  ]);
  const writes = [];
  const messages = [];
  const io = {
    ...fs,
    readFileSync: (path) => {
      assert.ok(files.has(path), `Unexpected fixture read: ${path}`);
      return files.get(path);
    },
    writeFileSync: (path, text) => {
      assert.equal(path, resolve(root, outputPath));
      writes.push(path);
      files.set(path, text);
    },
    ...overrides
  };
  const run = (args) => runCli(args, { root, registryPath, outputPath, io, log: (text) => messages.push(text) });
  return { files, writes, messages, run, registry: resolve(root, registryPath), output: resolve(root, outputPath) };
}

test('CLI check fails stale without writes, write regenerates only view, default check succeeds', () => {
  const f = fixture();
  const original = f.files.get(f.registry);
  assert.equal(f.run(['--check']), 1);
  assert.equal(f.files.get(f.output), 'stale\n');
  assert.deepEqual(f.writes, []);
  assert.match(f.messages.join('\n'), /stale/i);
  assert.equal(f.run(['--write']), 0);
  assert.equal(f.files.get(f.output), renderRegistry(seed()));
  assert.deepEqual(f.writes, [f.output]);
  assert.equal(f.files.get(f.registry), original);
  assert.equal(f.run([]), 0);
  assert.match(f.messages.join('\n'), /up to date/i);
});

test('stale source evidence fails both modes without refreshing JSON or generated view', () => {
  const f = fixture();
  f.files.set(resolve(root, sourcePath), 'Changed file, even outside the reviewed symbol.');
  const before = new Map(f.files);
  for (const args of [['--check'], ['--write'], []]) {
    assert.equal(f.run(args), 1);
  }
  assert.match(f.messages.join('\n'), /revision/i);
  assert.deepEqual(f.writes, []);
  assert.deepEqual(f.files, before);
});

test('stale approval fails both modes without refreshing approval or generated view', () => {
  const f = fixture();
  const registry = seed();
  approve(registry[0]);
  registry[0].meaning += ' Changed.';
  f.files.set(f.registry, JSON.stringify(registry));
  const before = new Map(f.files);
  assert.equal(f.run(['--check']), 1);
  assert.equal(f.run(['--write']), 1);
  assert.match(f.messages.join('\n'), /approval/i);
  assert.deepEqual(f.writes, []);
  assert.deepEqual(f.files, before);
});

test('output symlinks cannot redirect regeneration to another repository file', () => {
  const f = fixture({
    realpathSync: (path) =>
      path === resolve(root, 'docs/prop-naming.md') ? resolve(root, sourcePath) : fs.realpathSync(path)
  });
  assert.equal(f.run(['--write']), 1);
  assert.deepEqual(f.writes, []);
});

test('invalid registry, unknown flags and escaping output never write', () => {
  const f = fixture();
  assert.equal(f.run(['--unknown']), 1);
  assert.equal(f.run(['--check', '--write']), 1);
  f.files.set(f.registry, '[{}]');
  assert.equal(f.run(['--write']), 1);
  f.files.set(f.registry, 'not json');
  assert.equal(f.run(['--write']), 1);
  assert.deepEqual(f.writes, []);
  assert.equal(runCli(['--write'], { root, outputPath: '../escape.md', log: (text) => f.messages.push(text) }), 1);
  const result = spawnSync(process.execPath, ['scripts/prop-naming.mjs', '--unknown'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /unknown/i);
});

test('Isotipo3D interaction and animation pause decisions bind exact scoped approvals', () => {
  const reference = 'docs/decisions/prop-naming-isotipo3d-interaction-approval.json';
  const bytes = fs.readFileSync(resolve(root, reference));
  assert.equal(digest(bytes), 'sha256:190011d7d6dde2795459bf4113f9ac1b576ac339aab0aded2d9167b474ef8812');
  const receipt = JSON.parse(bytes);
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  for (const prior of receipt.priorReceipts) {
    assert.equal(digest(fs.readFileSync(resolve(root, prior.path))), prior.wholeFileSHA256);
  }
  assert.deepEqual(receipt.ownerAnswers, [
    'Aprobar las 4 + nueva para paused',
    'Convención animationPaused + excepción'
  ]);
  const ids = [
    'interaction-drag-rotate',
    'interaction-flip-gesture',
    'interaction-interactive-mode',
    'interaction-pose-change',
    'animation-paused'
  ];
  assert.deepEqual(
    receipt.entries.map(({ convention }) => convention.id),
    ids
  );
  for (const record of receipt.entries) {
    const entry = actual.find(({ id }) => id === record.convention.id);
    const { approval, usages, ...convention } = entry;
    assert.deepEqual(convention, record.convention);
    assert.equal(record.contentHash, props.conventionHash(entry));
    assert.equal(record.scope, `convention:${entry.id}`);
    if (record.proposedContentHash) {
      assert.equal(record.proposedContentHash, props.conventionHash({ ...entry, status: 'proposed' }));
    }
    assert.deepEqual(approval, { reference, scope: `convention:${entry.id}`, contentHash: record.contentHash });
    assert.deepEqual(usages, []);
  }
  const paused = actual.find(({ id }) => id === 'animation-paused');
  assert.equal(paused.name, 'animationPaused');
  assert.equal(paused.exceptions.length, 1);
  const exception = paused.exceptions[0];
  assert.equal(exception.scope, 'Isotipo3D');
  assert.equal(exception.propName, 'paused');
  assert.deepEqual(exception.approval, {
    reference,
    scope: 'exception:animation-paused:Isotipo3D:paused',
    contentHash: props.exceptionHash(exception)
  });
  assert.deepEqual(receipt.exception, exception);
  assert.ok(
    !actual.find(({ id }) => id === 'paused-presentation').usages.some(({ component }) => component === 'Isotipo3D')
  );
});

test('Table registers reviewed usage without changing delegated convention approvals', () => {
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  const table = postReceiptUsages.filter(
    ({ source }) => source === 'packages/ui/src/molecules/table/types.ts#TableProps'
  );
  assert.equal(table.length, 16);
  for (const { conventionId } of table) {
    const entry = actual.find(({ id }) => id === conventionId);
    assert.equal(entry.status, 'approved', conventionId);
    assert.equal(entry.usages.filter(({ component }) => component === 'Table').length, 1, conventionId);
  }
});

test('Panel accentEdge registers one reviewed usage without promoting its scoped proposal', () => {
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  const entry = actual.find(({ id }) => id === 'panel-accent-edge');
  assert.ok(entry);
  assert.equal(entry.name, 'accentEdge');
  assert.equal(entry.meaning, 'opt in to a passive, inherited-color logical-start Panel edge');
  assert.equal(entry.status, 'proposed');
  assert.equal(entry.approval, null);
  assert.deepEqual(entry.aliases, []);
  assert.deepEqual(entry.exceptions, []);
  assert.equal(entry.usages.length, 1);
  const usage = entry.usages[0];
  assert.equal(usage.component, 'Panel');
  assert.equal(usage.status, 'existing');
  assert.match(usage.type, /'start'/);
  const path = 'packages/ui/src/molecules/panel/types.ts';
  assert.deepEqual(usage.source, {
    path,
    symbol: 'PanelProps',
    revision: digest(fs.readFileSync(resolve(root, path)))
  });
});

test('FieldMessage registers reviewed usage without promoting proposed content/guidance conventions', () => {
  const actual = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  validate(actual);
  for (const id of ['field-message-content', 'field-guidance-tone']) {
    const entry = actual.find((entry) => entry.id === id);
    assert.equal(entry.status, 'proposed');
    assert.equal(entry.approval, null);
    assert.equal(entry.usages.length, 1);
    assert.equal(entry.usages[0].status, 'existing');
  }
  const content = actual.find(({ id }) => id === 'field-message-content');
  assert.equal(
    content.meaning,
    'Consumer-authored content shown as one form-control annotation: ReactNode for description, plain text for semantic tones.'
  );
  assert.equal(
    content.usages[0].type,
    'ReactNode (description, including omitted tone); string (info, warning, success, error); required'
  );
  for (const id of ['surface-material-tone', 'leading-icon']) {
    const entry = actual.find((entry) => entry.id === id);
    assert.equal(entry.usages.filter((usage) => usage.component === 'FieldMessage').length, 1);
  }
});

test('Retired choreography conventions keep their three owner approvals and no live usages', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/decisions/prop-naming-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  assert.equal(receipt.evidence.ownerChoice, 'Aprobar las tres convenciones propuestas');
  assert.ok(
    receipt.evidence.interpretation.includes('622eacf3cccb774690b6c247dcaf6e31a8feb4aa858376b00fd274438dc8eb84')
  );
  const expected = [
    ['choreography-zone-table', 'zoneTable', 'Ordered scroll-choreography zone table.'],
    ['anchor-zone-binding', 'zone', 'Bind a rendered HomeTemplateAnchor to its configured zone key.'],
    ['zone-change', 'onZoneChange', 'Notify initial/current active-zone identity changes, not per-frame progress.']
  ];
  assert.equal(receipt.entries.length, expected.length);
  for (const [id, name, meaning] of expected) {
    const entry = registry.find((candidate) => candidate.id === id);
    assert.ok(entry, id);
    const { approval, usages, ...convention } = entry;
    assert.equal(entry.name, name);
    assert.equal(entry.meaning, meaning);
    assert.deepEqual(
      receipt.entries.find((record) => record.scope === `convention:${id}`),
      {
        scope: `convention:${id}`,
        contentHash: props.conventionHash(entry),
        convention
      }
    );
    assert.deepEqual(approval, { reference, scope: `convention:${id}`, contentHash: props.conventionHash(entry) });
    assert.deepEqual(usages, []);
  }
  for (const prior of receipt.priorReceipts) {
    assert.equal(prior.wholeFileSHA256, digest(fs.readFileSync(resolve(root, relocatedReceiptPath(prior.path)))));
  }
  validate(registry);
});

test('Retired entrance evidence leaves the delay convention approved and shared conventions intact', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  for (const id of ['entrance-delay']) {
    const entry = registry.find((candidate) => candidate.id === id);
    assert.ok(entry, id);
    const reference = 'docs/decisions/scroll-reveal-prop-naming-approval.json';
    const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
    assert.equal(receipt.evidence.ownerChoice, 'Approve both conventions');
    const { approval, usages, ...convention } = entry;
    assert.ok(
      receipt.entries.some(
        (record) => record.scope === 'convention:' + id && record.contentHash === props.conventionHash(entry)
      )
    );
    assert.equal(approval.reference, reference);
    assert.deepEqual(usages, []);
    assert.deepEqual(receipt.entries.find((record) => record.scope === 'convention:' + id).convention, convention);
  }
  for (const id of ['slot-composition', 'visual-treatment']) {
    const { usages } = registry.find((entry) => entry.id === id);
    assert.ok(usages.length > 0);
    assert.ok(!usages.some((usage) => usage.component === 'ScrollReveal'));
  }
  validate(registry);
});

const apiRoleChoice = 'tone=color, variant=estructura, status=dato (recomendado)';
for (const [id, name, ownerChoice, rules] of [
  [
    'root-element-ref',
    'ref',
    'ref de React 19 en todos (recomendado)',
    { meaning: /React 19.*root element/, whenToUse: /Every new component accepts ref as a prop/ }
  ],
  [
    'slot-composition',
    'asChild',
    'Unión discriminada, por nivel (recomendado)',
    {
      whenToUse: /Primitives and interactive atoms.*asChild\?: false.*asChild: true/,
      avoid: /plain boolean.*organisms or templates/i
    }
  ],
  [
    'preset-dimensions',
    'size',
    'Escala común sm|md|lg|xl (recomendado)',
    {
      meaning: /SizeScale.*'sm' \| 'md' \| 'lg' \| 'xl'/,
      whenToUse: /contiguous subset of SizeScale in ascending order/
    }
  ],
  ['surface-material-tone', 'tone', apiRoleChoice, { meaning: /color role/ }],
  ['visual-treatment', 'variant', apiRoleChoice, { meaning: /structural alternative/ }],
  ['item-presentation-status', 'status', apiRoleChoice, { meaning: /Data state of the represented entity/ }],
  [
    'localized-messages',
    'messages',
    apiRoleChoice,
    { whenToUse: /At every level.*messages\?: Partial<XMessages>/, avoid: /requiring a complete dictionary/i }
  ]
]) {
  test(`#761 ${name} records the owner-approved API policy`, () => {
    const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
    const current = registry.find((candidate) => candidate.id === id);
    assert.ok(current, `Missing convention: ${id}`);
    const introduced = id === 'root-element-ref';
    const suffix = introduced ? '' : `-${id}`;
    const reference = `docs/decisions/prop-naming-api-policies-761${suffix}-approval.json`;
    const entry = beforePostChainAmendments(current, root, reference);
    assert.equal(entry.name, name);
    assert.equal(entry.status, 'approved');
    for (const [field, rule] of Object.entries(rules)) {
      assert.match(entry[field], rule, `${id}.${field}`);
    }

    const scope = `convention:${id}`;
    const contentHash = props.conventionHash(entry);
    const { approval, usages, ...convention } = entry;
    assert.deepEqual(approval, { reference, scope, contentHash });
    const receipt = JSON.parse(fs.readFileSync(evidencePath(root, reference), 'utf8'));
    assert.equal(receipt.kind, 'human-approval-record');
    assert.equal(receipt.nativeReviewApproval, false);
    assert.equal(receipt.decision, ownerChoice);
    assert.equal(receipt.evidence.ownerChoice, ownerChoice);
    assert.equal(receipt.evidence.channel, apiPoliciesLog);
    assert.equal(receipt.evidence.date, '2026-12-09');
    assert.deepEqual(receipt.entries, [{ scope, contentHash, convention }]);
    if (introduced) {
      assert.deepEqual(receipt.semanticAmendments, []);
      assert.deepEqual(receipt.priorReceipts, []);
      assert.deepEqual(usages, []);
      assert.deepEqual(historicalRegistry([entry]), []);
    } else {
      assert.equal(receipt.semanticAmendments.length, 1);
      assert.equal(receipt.semanticAmendments[0].id, id);
      // Projection verifies the amendment and its predecessor against the pinned receipt bytes.
      assert.notEqual(beforePostChainAmendments(entry, root).approval.reference, reference);
    }
  });
}

test('#752 widens the contiguous size policy and binds the owner amendment without rewriting #761', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const entry = registry.find(({ id }) => id === 'preset-dimensions');
  const scale = "'xs' | 'sm' | 'md' | 'lg' | 'xl'";
  assert.equal(entry.meaning, `Component-specific dimensions from the shared SizeScale preset scale: ${scale}.`);
  assert.equal(
    entry.whenToUse,
    'Each component that offers size presets must select a contiguous subset of SizeScale in ascending order.'
  );
  const contract = fs.readFileSync(resolve(root, 'skills/_shared/component-contract.md'), 'utf8');
  assert.ok(contract.includes(`The shared preset \`SizeScale\` is \`${scale}\`.`));
  assert.deepEqual(entry.exceptions, []);
  assert.equal(
    entry.usages.find(({ component }) => component === 'AppIcon').type,
    "AppIconSize ('xs' | 'sm' | 'md' | 'lg'; default md)"
  );

  const reference = 'docs/decisions/prop-naming-size-scale-752-approval.json';
  const previousReference = 'docs/decisions/prop-naming-api-policies-761-preset-dimensions-approval.json';
  const scope = 'convention:preset-dimensions';
  const ownerChoice = 'Ampliar la escala a xs|sm|md|lg|xl (recomendado)';
  const { approval, usages, ...convention } = entry;
  const contentHash = props.conventionHash(entry);
  assert.deepEqual(approval, { reference, scope, contentHash });
  const receipt = JSON.parse(fs.readFileSync(evidencePath(root, reference), 'utf8'));
  const previousBytes = fs.readFileSync(evidencePath(root, previousReference));
  assert.equal(receipt.kind, 'human-approval-record');
  assert.equal(receipt.nativeReviewApproval, false);
  assert.equal(receipt.decision, ownerChoice);
  assert.equal(receipt.evidence.ownerChoice, ownerChoice);
  assert.equal(receipt.evidence.channel, sizeScaleLog);
  assert.equal(receipt.evidence.date, '2026-12-09');
  assert.deepEqual(receipt.entries, [{ scope, contentHash, convention }]);
  assert.deepEqual(receipt.priorReceipts, [{ path: previousReference, wholeFileSHA256: digest(previousBytes) }]);
  assert.deepEqual(receipt.semanticAmendments, [
    {
      id: entry.id,
      previousReference,
      previousContentHash: JSON.parse(previousBytes).entries[0].contentHash,
      changedFields: ['meaning']
    }
  ]);
});

test('Retired particle direction conventions preserve their delegated approvals', () => {
  const registry = JSON.parse(fs.readFileSync(resolve(root, 'skills/_shared/prop-naming.json'), 'utf8'));
  const reference = 'docs/decisions/prop-naming-ambient-direction-approval.json';
  const receipt = JSON.parse(fs.readFileSync(resolve(root, reference), 'utf8'));
  for (const [id, name] of [
    ['line-particle-direction', 'lineDirection'],
    ['square-particle-direction', 'squareDirection']
  ]) {
    const entry = registry.find((item) => item.id === id);
    assert.ok(entry, id);
    assert.equal(entry.name, name);
    assert.equal(entry.approval.reference, reference);
    const approved = receipt.entries.find((item) => item.scope === `convention:${id}`);
    assert.equal(approved?.contentHash, props.conventionHash(entry));
    assert.deepEqual(entry.usages, []);
  }
});
