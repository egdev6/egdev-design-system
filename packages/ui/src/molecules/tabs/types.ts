import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';

/** Counter status family, independent of selection. */
export type TabsTone = 'neutral' | 'danger';
/** In-page tab row treatment. */
export type TabsVariant = 'underline' | 'segmented' | 'outline';
/** Underline dimensions; segmented and outline have one fixed height. */
export type TabsSize = 'md' | 'sm';

/** One sibling view. Values must be unique and non-empty; keep at least one item enabled. */
export type TabsItem = {
  /**
   * Unique, non-empty tab and panel identity within this collection.
   * @control text
   */
  value: string;
  /**
   * Visible tab text; reinforce danger counters with meaningful text such as With errors.
   * @control text
   */
  label: string;
  /**
   * Optional raw numeric counter, including zero; no formatting or cap is applied.
   * @control number
   */
  count?: number;
  /**
   * Counter color family; has no effect when count is absent.
   * @default neutral
   * @control select
   */
  tone?: TabsTone;
  /**
   * Prevent selection and skip this tab in Radix keyboard navigation.
   * @control boolean
   */
  disabled?: boolean;
  /**
   * Panel contents unmount while inactive; lift persistent state into the consumer.
   * @control false
   * @controlReason Non-serializable ReactNode; see the Default and Segmented stories.
   */
  content: ReactNode;
};

/**
 * Horizontal in-page view switcher. Radix owns selection, automatic activation, focus and ARIA.
 * className supports outer layout (margin, width, grid placement), merged last through cn;
 * appearance and internal-part overrides are unsupported. No ref, asChild or children API.
 * Right to left needs a Radix DirectionProvider ancestor: Radix writes dir on the root, so a bare dir
 * attribute on an ancestor is ignored.
 * @classNameAllows width min-width max-width inline-size min-inline-size max-inline-size
 */
export type TabsProps = Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'defaultValue' | 'dir' | 'onChange'> & {
  /**
   * Ordered views: unique, non-empty values and at least one enabled item are required.
   * @control false
   * @controlReason Items contain non-serializable ReactNode panels; see the Default and WithCounts stories.
   */
  items: TabsItem[];
  /**
   * Accessible name of the tablist.
   * @control text
   */
  label: string;
  /**
   * Controlled selection. When absent, Radix manages selection internally.
   * @control text
   */
  value?: string;
  /**
   * Initial uncontrolled selection; when absent, selects the first enabled item.
   * @control text
   */
  defaultValue?: string;
  /**
   * Notifies a user-driven selection change; incoming prop updates do not emit it.
   * @control false
   * @controlReason Non-serializable callback; see the Controlled story.
   */
  onValueChange?: (value: string) => void;
  /**
   * Underline row, recessed segmented well, or outline well whose selected tab shows an accent border
   * and chip sheen over surface-1.
   * @default underline
   * @control select
   */
  variant?: TabsVariant;
  /**
   * Underline height and horizontal padding only; segmented and outline always use their single height.
   * @default md
   * @control select
   */
  size?: TabsSize;
  /**
   * Fill the available width with equal segmented or outline tabs when they fit; overflowing tabs may be
   * unequal. Has no effect on underline.
   * @default false
   * @control boolean
   */
  fullWidth?: boolean;
  /**
   * Wrap and start-align segmented or outline labels, including long words; has no effect on underline.
   * @default false
   * @control boolean
   */
  labelWrap?: boolean;
  /**
   * Fill the host's block size with a fixed tab list and a natively scrolling active panel. The host must
   * have a definite height; otherwise Tabs stays content-sized and nothing scrolls. The root also carries
   * a bare data-fill attribute in this mode. Inactive panels unmount, so scroll position is not preserved.
   * @default false
   * @control boolean
   */
  fill?: boolean;
  /**
   * Actions after the tab strip and its scroll buttons, outside the tablist and before the panels.
   * The slot does not scroll with the tabs or reduce panel width. Omit it to keep the original row.
   * @control false
   * @controlReason Non-serializable ReactNode; see the WithActions story.
   */
  actions?: ReactNode;
};

/** Public root recipe resets the legacy tablist geometry without emitting legacy part markers. */
export const tabsVariants = cva('eg-tabs flex flex-col gap-0 border-0 overflow-visible', {
  variants: { fill: { true: 'h-full min-h-0' } }
});

/**
 * v0.4 edge fade for scrollable lists: tabs.css animates the registered fade sizes from the list's own
 * inline scroll timeline; the static three-layer token mask (left ramp, solid middle, right ramp) is sized
 * and positioned here from them as physical edges, swapped in RTL. Sizes resolve on the list itself
 * because custom properties inside a :root token would already be substituted there. Scroll padding keeps
 * the focused tab outside the faded zones and contains the focus-ring clearance. Longhands only: the
 * animation shorthand would reset animation-timeline.
 */
const tabsEdgeFade = [
  '[--eg-tabs-fade-size:var(--space-8)] scroll-px-8',
  '[--mask-fade-left:var(--eg-tabs-fade-start)] [--mask-fade-right:var(--eg-tabs-fade-end)]',
  'rtl:[--mask-fade-left:var(--eg-tabs-fade-end)] rtl:[--mask-fade-right:var(--eg-tabs-fade-start)]',
  'supports-[animation-timeline:scroll()]:[mask-image:var(--mask-scroll-fade-inline)] supports-[animation-timeline:scroll()]:[mask-repeat:no-repeat]',
  'supports-[animation-timeline:scroll()]:[mask-size:var(--mask-fade-left)_100%,calc(100%_-_var(--mask-fade-left)_-_var(--mask-fade-right))_100%,var(--mask-fade-right)_100%]',
  'supports-[animation-timeline:scroll()]:[mask-position:left,var(--mask-fade-left)_0,right]',
  'supports-[animation-timeline:scroll()]:[animation-name:eg-tabs-edge-fade] supports-[animation-timeline:scroll()]:[animation-duration:auto]',
  'supports-[animation-timeline:scroll()]:[animation-timing-function:linear] supports-[animation-timeline:scroll()]:[animation-fill-mode:both]',
  'supports-[animation-timeline:scroll()]:[animation-timeline:scroll(self_inline)]'
];

/** Only the segmented and outline lists compose the existing Surface well recipe in useTabs. */
export const tabsListVariants = cva('', {
  variants: {
    variant: {
      underline: 'flex items-stretch gap-1 border-b border-border-default overflow-x-auto [scrollbar-width:none]',
      segmented: 'inline-flex self-start gap-0.5 p-0.75',
      outline: 'inline-flex self-start gap-0.5 p-0.75'
    },
    fullWidth: { true: '', false: '' },
    // Without an actions row, the root's non-scrollable list is the fixed flex child.
    fill: { true: '' },
    withActions: { true: '' }
  },
  compoundVariants: [
    { variant: ['segmented', 'outline'], fullWidth: false, fill: true, class: 'shrink-0' },
    { variant: ['segmented', 'outline'], fullWidth: false, withActions: true, class: 'self-center' },
    {
      variant: ['segmented', 'outline'],
      fullWidth: true,
      // Reserve room for the 4px focus ring even at the scrollport edges. The overflow scrollbar is
      // thin and token-colored: Blink/WebKit pseudo-elements without arrow buttons, and the standard
      // properties only where those pseudo-elements do not exist (Firefox), because Chromium 121+
      // ignores the pseudo-elements once the standard properties are set.
      class: [
        'grid grid-flow-col auto-cols-[1fr] w-full self-stretch overflow-x-auto p-1.5 scroll-px-1.5',
        '[&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-button]:hidden',
        '[&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border-control hover:[&::-webkit-scrollbar-thumb]:bg-fg-muted',
        'supports-[not_selector(::-webkit-scrollbar)]:[scrollbar-width:thin] supports-[not_selector(::-webkit-scrollbar)]:[scrollbar-color:var(--color-border-control)_transparent]'
      ]
    },
    { variant: 'underline', class: tabsEdgeFade },
    { variant: ['segmented', 'outline'], fullWidth: true, class: tabsEdgeFade }
  ],
  defaultVariants: { variant: 'underline' }
});

/** Lay out the strip and its trailing actions above the panel, with no row paint. */
export const tabsActionsRowVariants = cva('flex items-center gap-2', {
  variants: { fill: { true: 'shrink-0' } }
});

export const tabsActionsVariants = cva('shrink-0');

/** Position the list; IconButton owns compact-target styling for direct scroll-button children. */
export const tabsScrollAreaVariants = cva('relative', {
  variants: { fill: { true: 'shrink-0' }, withActions: { true: 'min-w-0 flex-1' } }
});

/**
 * Fine-hover primary-pointer scroll buttons over the faded edges; IconButton sm matches the fade zone.
 * A touch-capable hybrid can still touch their approximately 25.6px visible boxes under default tokens;
 * the list also scrolls by dragging. Visibility follows the hook-owned visible, inert or hidden state.
 */
export const tabsScrollButtonVariants = cva(
  [
    'absolute inset-y-0 my-auto hidden [@media(hover:hover)_and_(pointer:fine)]:inline-flex items-center justify-center',
    '[transition:opacity_var(--duration-fast)_var(--ease-out),color_var(--duration-fast)_var(--ease-out),background-color_var(--duration-fast)_var(--ease-out)] motion-reduce:transition-none',
    'data-[state=hidden]:invisible data-[state=hidden]:pointer-events-none data-[state=hidden]:opacity-0',
    'data-[state=inert]:opacity-45 data-[state=inert]:cursor-default'
  ],
  {
    variants: { side: { start: 'start-0', end: 'end-0' } },
    defaultVariants: { side: 'end' }
  }
);

/** The only system chevron points down; rotate it toward the logical inline side, mirrored in RTL. */
export const tabsScrollIconVariants = cva('', {
  variants: { side: { start: 'rotate-90 rtl:-rotate-90', end: '-rotate-90 rtl:rotate-90' } },
  defaultVariants: { side: 'end' }
});

/** Attribute-based selection styling; no duplicated state classes or keyboard behavior. */
export const tabsTriggerVariants = cva(
  [
    'relative inline-flex items-center gap-2 border-0 bg-transparent cursor-pointer whitespace-nowrap font-sans text-label-default text-fg-secondary',
    'transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:text-fg-default data-[state=active]:text-fg-default',
    'disabled:opacity-45 disabled:pointer-events-none disabled:cursor-not-allowed motion-reduce:transition-none'
  ],
  {
    variants: {
      variant: {
        underline: [
          'after:absolute after:-bottom-px after:h-0.5 after:rounded-full after:bg-transparent after:transition-colors motion-reduce:after:transition-none',
          'data-[state=active]:after:bg-state-selected data-[state=active]:after:shadow-[var(--shadow-state-indicator)]',
          'focus-visible:outline-none focus-visible:inset-ring-2 focus-visible:inset-ring-focus-ring',
          // #553: the indicator sits inside the box here, so the forced-colors line does too (an outer offset would be clipped).
          'forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-(length:--focus-width) forced-colors:focus-visible:-outline-offset-(--focus-width) forced-colors:focus-visible:outline-[color:Highlight]'
        ],
        segmented: [
          'min-h-8.5 px-3 rounded-[calc(var(--radius-md)---spacing(0.75))] isolate border border-transparent',
          'data-[state=active]:border-border-brand data-[state=active]:bg-state-selected-surface data-[state=active]:bg-[image:var(--gradient-sheen)] data-[state=active]:shadow-[var(--shadow-edge-strong),var(--shadow-elev-1)]',
          "data-[state=active]:before:content-['']",
          'data-[state=active]:before:pointer-events-none data-[state=active]:before:absolute data-[state=active]:before:inset-0 data-[state=active]:before:-z-10 data-[state=active]:before:rounded-[inherit] data-[state=active]:before:bg-border-brand',
          'focus-visible:outline-none focus-visible:shadow-focus data-[state=active]:focus-visible:shadow-focus',
          // #553: forced colors drops box-shadow, so a system-color line stands in for the focus indicator.
          'forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-(length:--focus-width) forced-colors:focus-visible:outline-offset-(--focus-offset) forced-colors:focus-visible:outline-[color:Highlight]'
        ],
        // Accent-following border and chip sheen over surface-1 with the edge-only shadow; no overlay.
        outline: [
          'min-h-8.5 px-3 rounded-[calc(var(--radius-md)---spacing(0.75))] border border-transparent',
          'data-[state=active]:border-state-selected data-[state=active]:[background:var(--gradient-chip-active),var(--color-surface-1)] data-[state=active]:shadow-[var(--shadow-edge-strong)]',
          'focus-visible:outline-none focus-visible:shadow-focus data-[state=active]:focus-visible:shadow-focus',
          // #553: forced colors drops box-shadow, so a system-color line stands in for the focus indicator.
          'forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-(length:--focus-width) forced-colors:focus-visible:outline-offset-(--focus-offset) forced-colors:focus-visible:outline-[color:Highlight]'
        ]
      },
      size: { md: '', sm: '' },
      fullWidth: { true: '', false: '' },
      labelWrap: { true: '', false: '' }
    },
    compoundVariants: [
      { variant: 'underline', size: 'md', class: 'min-h-11 px-3 after:inset-x-3' },
      { variant: 'underline', size: 'sm', class: 'min-h-9 px-2 after:inset-x-2' },
      { variant: ['segmented', 'outline'], fullWidth: true, class: 'justify-center' },
      {
        variant: ['segmented', 'outline'],
        labelWrap: true,
        class: 'whitespace-normal wrap-anywhere text-start justify-start py-1'
      },
      // Full width scrolls, so keep words whole and let a long word widen its column instead.
      { variant: ['segmented', 'outline'], fullWidth: true, labelWrap: true, class: 'wrap-break-word' }
    ],
    defaultVariants: { variant: 'underline', size: 'md' }
  }
);

/** A compact counter part, not a Badge recipe override. */
export const tabsCountVariants = cva(
  'inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full shadow-edge text-label-default leading-none tabular-nums',
  {
    variants: {
      tone: {
        neutral: 'bg-bg-glass text-fg-secondary',
        danger: 'bg-status-danger/14 text-status-danger'
      },
      variant: { underline: '', segmented: '', outline: '' },
      labelWrap: { true: '', false: '' }
    },
    compoundVariants: [{ variant: ['segmented', 'outline'], labelWrap: true, class: 'whitespace-nowrap' }],
    defaultVariants: { tone: 'neutral', variant: 'underline' }
  }
);

/** Panel spacing only: consumers own content surfaces. */
export const tabsPanelVariants = cva(
  'pt-4 focus-visible:outline-2 focus-visible:outline-focus-ring focus-visible:outline-offset-2',
  {
    variants: {
      // v0.5 fill: the active panel is the native scroller. The inset ring replaces the base offset through
      // twMerge (later wins) so an ancestor scroller cannot clip it.
      fill: { true: 'min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable] focus-visible:-outline-offset-2' }
    }
  }
);
