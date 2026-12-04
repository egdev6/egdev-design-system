import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, MouseEvent } from 'react';
import type { IconName } from '../../atoms/icon';

/** Short, readable Badge metadata; no compact appearance override. */
export type NavListTag = {
  /**
   * Non-empty short metadata text. Blank text omits the tag.
   * @control text
   */
  children: string;
  /**
   * Badge's existing soft color family.
   * @default neutral
   * @control select
   */
  tone?: 'neutral' | 'brand';
};

/** Decorative StatusDot paired with a readable equivalent. */
export type NavListSignal = {
  /**
   * StatusDot signal state, independent of disclosure state.
   * @control select
   */
  state: 'live' | 'standby';
  /**
   * Non-empty signal equivalent included in the group name. Blank text omits the signal.
   * @control text
   */
  text: string;
};

/** Native same-context destination; unavailable destinations are omitted by the consumer.
 * Optional native `lang` and `hrefLang` annotate the anchor independently, with no defaults.
 */
export type NavListLink = Pick<ComponentPropsWithoutRef<'a'>, 'lang' | 'hrefLang'> & {
  /**
   * Entry role; omitted means a destination link.
   * @default link
   * @control select
   */
  kind?: 'link';
  /**
   * Non-empty React key, unique across the whole list; never used as a DOM id.
   * @control text
   */
  id: string;
  /**
   * Required non-empty destination name. It stays accessible when truncated or hidden in the Sidebar rail.
   * @control text
   */
  label: string;
  /**
   * Required native destination URL.
   * @control text
   */
  href: string;
  /**
   * Optional decorative leading system glyph. The Sidebar rail uses a compass when omitted.
   * @control select
   */
  icon?: IconName;
  /**
   * Native current-page indication. The consumer marks at most one link across the list.
   * @control select
   */
  'aria-current'?: 'page';
  /**
   * Raw finite non-negative integer quantity, including zero. Invalid counts are omitted.
   * In the Sidebar rail a dot replaces the visible number, and the number remains readable to assistive technology.
   * @control number
   */
  count?: number;
  /**
   * Optional readable Badge metadata, visually hidden in the Sidebar rail.
   * @control false
   * @controlReason Structured Badge data is not a scalar control; see CountsAndTags.
   */
  tag?: NavListTag;
  /**
   * Readable warning equivalent for the alert glyph, or warning dot in the Sidebar rail. Blank text is omitted.
   * @control text
   */
  warning?: string;
};

/** In-view action entry; renders a native button, never a destination. */
export type NavListAction = {
  /**
   * Required entry role for an action with no destination.
   * @control select
   */
  kind: 'action';
  /**
   * Non-empty React key, unique across the whole list; never used as a DOM id.
   * @control text
   */
  id: string;
  /**
   * Required non-empty action name. It stays accessible when truncated or hidden in the Sidebar rail.
   * @control text
   */
  label: string;
  /**
   * Activates this action with the original React button click event.
   * @control false
   * @controlReason Callback functions are not serializable; see SectionActions.
   */
  onSelect: (event: MouseEvent<HTMLButtonElement>) => void;
  /**
   * Optional decorative leading system glyph. The Sidebar rail uses a compass when omitted.
   * @control select
   */
  icon?: IconName;
  /**
   * Current in-view section. The consumer marks at most one entry across the list, including links.
   * @control select
   */
  'aria-current'?: 'true';
  /**
   * Raw finite non-negative integer quantity, including zero. Invalid counts are omitted.
   * In the Sidebar rail a dot replaces the visible number, and the number remains readable to assistive technology.
   * @control number
   */
  count?: number;
  /**
   * Optional readable Badge metadata, visually hidden in the Sidebar rail.
   * @control false
   * @controlReason Structured Badge data is not a scalar control; see CountsAndTags.
   */
  tag?: NavListTag;
  /**
   * Readable warning equivalent for the alert glyph, or warning dot in the Sidebar rail. Blank text is omitted.
   * @control text
   */
  warning?: string;
};

/** A destination link or in-view action, including inside either kind of group. */
export type NavListItem = NavListLink | NavListAction;

/** One grouping level only; group counts are supplied, never computed. */
export type NavListGroupBase = {
  /**
   * Non-empty React key, unique across the whole list; keep stable to preserve disclosure state.
   * @control text
   */
  id: string;
  /**
   * Required non-empty group name. In the Sidebar rail a divider replaces the caption visually.
   * @control text
   */
  label: string;
  /**
   * Ordered links and in-view actions; nested groups are not supported.
   * @control false
   * @controlReason Structured row data is not a scalar control; see StaticGroups, CollapsibleGroups and SectionActions.
   */
  items: NavListItem[];
  /**
   * Supplied finite non-negative integer quantity, including zero; invalid counts are omitted.
   * @control number
   */
  count?: number;
  /**
   * Optional StatusDot and readable equivalent; retained while collapsed.
   * @control false
   * @controlReason Structured signal data is not a scalar control; see GroupSignals.
   */
  signal?: NavListSignal;
};

/** Non-interactive caption and a named nested list. */
export type NavListStaticGroup = NavListGroupBase & {
  /**
   * Static group entry role.
   * @control select
   */
  kind: 'group';
};

/**
 * Independent Radix disclosure in expanded navigation; do not switch controlled mode while mounted.
 * In the Sidebar rail all group items are shown without a trigger, and the disclosure state is retained.
 */
export type NavListCollapsibleGroup = NavListGroupBase & {
  /**
   * Independent disclosure entry role.
   * @control select
   */
  kind: 'collapsible-group';
  /**
   * Controlled visibility; wins over defaultOpen. Incoming updates do not emit callbacks.
   * @control boolean
   */
  open?: boolean;
  /**
   * Initial uncontrolled visibility, read once by Radix.
   * @default false
   * @control boolean
   */
  defaultOpen?: boolean;
  /**
   * User-requested next visibility; the controlling owner must acknowledge it.
   * @control false
   * @controlReason Callback functions are not serializable; see ControlledGroups.
   */
  onOpenChange?: (open: boolean) => void;
};

/** Ordered in-flow navigation entry schema, not menu or tree data. */
export type NavListEntry = NavListItem | NavListStaticGroup | NavListCollapsibleGroup;

/**
 * Named navigation landmark. Composing it in a collapsed Sidebar presents the same entries as an icon rail.
 * className supports outer width, margin, placement and alignment only. No ref or asChild.
 * @classNameAllows width min-width max-width inline-size min-inline-size max-inline-size
 */
export type NavListProps = Omit<
  ComponentPropsWithoutRef<'nav'>,
  'children' | 'aria-label' | 'aria-labelledby' | 'role'
> & {
  /**
   * Required non-empty accessible name of the navigation landmark.
   * @control text
   */
  label: string;
  /**
   * Ordered destination links, in-view action buttons and one-level groups that can contain both.
   * Empty data renders an empty list. Mark at most one entry current: page for links, true for actions.
   * Link entries accept independent optional native lang and hrefLang with no defaults.
   * A collapsed Sidebar supplies compact presentation: icon rows with a tooltip and readable metadata,
   * and named groups separated by decorative rules.
   * @control false
   * @controlReason Structured entry data is not a scalar control; see StaticGroups, CollapsibleGroups and SectionActions.
   */
  items: NavListEntry[];
  /**
   * Native click notification with the original entry and React event. For client routing,
   * preventDefault only on unmodified primary activations; modifiers and auxclick remain native.
   * @control false
   * @controlReason Callback functions are not serializable; see Default and CurrentPage.
   */
  onNavigate?: (item: NavListLink, event: MouseEvent<HTMLAnchorElement>) => void;
};

/** Public root recipe; the host, not NavList, owns the panel. */
export const navListVariants = cva('eg-nav-list min-w-0 font-sans');
/**
 * One spacing step between entries, in the outer list and every nested list and in both Sidebar widths, so
 * neighboring hover fills never touch. Focus rings sit inside the rows (a negative outline offset) or within
 * the group margins, and nothing here clips or pulls an entry outward.
 */
export const navListListVariants = cva('m-0 p-0 list-none flex flex-col gap-1');
export const navListLinkVariants = cva([
  'group/nav-link relative isolate box-border flex items-center rounded-md',
  'min-w-[calc(var(--space-1)*7.5)]',
  'gap-[calc(var(--space-1)*3.125)] px-[calc(var(--space-1)*2.5)] py-[calc(var(--space-1)*2.1875)]',
  'font-sans text-nav-row leading-[var(--text-label-default--line-height)]',
  'tracking-[var(--text-label-default--letter-spacing)] font-[var(--text-body-muted--font-weight)]',
  'text-fg-secondary no-underline hover:bg-surface-2 hover:text-fg-default',
  'aria-[current=page]:text-fg-default aria-[current=true]:text-fg-default',
  'transition-colors duration-[var(--duration-fast)] ease-[var(--ease-out)] motion-reduce:transition-none',
  'focus-visible:outline-solid focus-visible:outline-[length:var(--focus-width)]',
  'focus-visible:outline-[var(--color-focus-ring-inverse)] focus-visible:outline-offset-[calc(var(--focus-width)*-1)]'
]);
export const navListActionVariants = cva('w-full text-start font-[family-name:inherit]');
export const navListActionRestVariants = cva('border-0 bg-transparent');
export const navListCurrentVariants = cva('border-transparent');
export const navListMarkerVariants = cva([
  'pointer-events-none absolute inset-0 rounded-md border-0 border-solid',
  'border-s-[length:calc(var(--space-1)*0.625)] border-bg-flood',
  // Retain the current edge when a later, separately shipped utility layer repeats border-0.
  'group-aria-[current]/nav-link:border-s-[length:calc(var(--space-1)*0.625)]',
  'hidden group-aria-[current=page]/nav-link:block group-aria-[current=true]/nav-link:block'
]);
export const navListIconVariants = cva('size-(--icon-size)');
export const navListLabelVariants = cva('flex-1 min-w-0 truncate');
export const navListCountVariants = cva([
  'shrink-0 tabular-nums font-mono text-nav-count text-fg-muted',
  'leading-[var(--text-nav-group--line-height)] font-[var(--text-label-default--font-weight)]'
]);
export const navListMetadataVariants = cva('ml-auto inline-flex shrink-0 items-center gap-2');
export const navListCaptionVariants = cva([
  'flex items-center gap-2 mx-0 px-[calc(var(--space-1)*2.5)]',
  'mt-[calc(var(--space-1)*5.625)] mb-[calc(var(--space-1)*1.875)]',
  'group-[:nth-child(1_of_[data-nav-group])]/nav-group:mt-[calc(var(--space-1)*1.25)]',
  'text-fg-muted font-display text-nav-group font-[var(--text-label-eyebrow--font-weight)] uppercase'
]);
export const navListTriggerVariants = cva([
  'group/nav-trigger flex w-full items-center gap-2 mx-0 px-[calc(var(--space-1)*2.5)]',
  'mt-[calc(var(--space-1)*5.625)] mb-[calc(var(--space-1)*1.875)]',
  'group-[:nth-child(1_of_[data-nav-group])]/nav-group:mt-[calc(var(--space-1)*1.25)]',
  'min-w-[calc(var(--space-1)*7.5)] py-[calc(var(--space-1)*1.5625)] border-0 bg-transparent rounded-md',
  'text-left font-display text-nav-group font-[var(--text-label-eyebrow--font-weight)] uppercase',
  'text-fg-muted focus-visible:shadow-focus'
]);
export const navListChevronVariants = cva([
  'order-last size-3.5 group-data-[state=closed]/nav-trigger:-rotate-90',
  'transition-transform duration-[var(--duration-fast)] ease-[var(--ease-out)]',
  'motion-reduce:transform-none motion-reduce:transition-none'
]);
export const navListWarningVariants = cva('size-4 text-status-warning');

/**
 * Compact rows keep the expanded row's padding, width and alignment, so an icon sits on the same inline-start
 * column in both Sidebar widths; only the gap resets, because the name and the dot are out of flow. The row
 * is the 5-step icon plus 2.5 steps of padding on each side: a 10-step chip (32px under default tokens).
 * Its minimum height is the expanded row's: two 2.1875-step paddings plus the label line box (the row font
 * size times its line height, which is taller than the icon), plus the border box of a current row. Without
 * it every compact row would be a fraction of a pixel shorter and the entries below would drift.
 */
export const navListCompactRowVariants = cva('gap-0', {
  variants: {
    current: {
      false: 'min-h-[calc(var(--space-1)*4.375_+_var(--text-nav-row)*var(--text-label-default--line-height))]',
      true: 'min-h-[calc(var(--space-1)*4.375_+_var(--text-nav-row)*var(--text-label-default--line-height)_+_var(--border-width)*2)]'
    }
  },
  defaultVariants: { current: false }
});
/**
 * Count and warning dot at the logical end-bottom corner of the icon. Offset 1 step from the chip edges, it
 * lies in the end padding and overlaps the icon's own box by half a step at most, which is the blank margin of
 * the system glyphs, so it sits next to the glyph rather than over it.
 */
export const navListCompactDotVariants = cva('pointer-events-none absolute end-1 bottom-1 size-2 rounded-full', {
  variants: { warning: { true: 'bg-status-warning', false: 'bg-fg-secondary' } }
});
/**
 * Group divider on the row column: no centering margins and no fixed width, so it spans the same chip width.
 * It occupies exactly the block of the caption or trigger it replaces, so no entry moves vertically when the
 * Sidebar collapses or expands. It reuses the caption's margin utilities (including the first-group margin) and
 * takes the caption's height: the caption line box (font size times line height) for a static group, plus the
 * trigger's two 1.5625-step paddings for a disclosure. Equal padding above and below, with the background
 * clipped to the content box, paints one hairline centered in that height.
 */
export const navListDividerVariants = cva(
  [
    'box-border shrink-0 bg-border-hairline bg-clip-content',
    'mt-[calc(var(--space-1)*5.625)] mb-[calc(var(--space-1)*1.875)]',
    'group-[:nth-child(1_of_[data-nav-group])]/nav-group:mt-[calc(var(--space-1)*1.25)]'
  ],
  {
    variants: {
      kind: {
        group: [
          'h-[calc(var(--text-nav-group)*var(--text-nav-group--line-height))]',
          'py-[calc((var(--text-nav-group)*var(--text-nav-group--line-height)_-_var(--border-width))_/_2)]'
        ],
        'collapsible-group': [
          'h-[calc(var(--text-nav-group)*var(--text-nav-group--line-height)_+_var(--space-1)*3.125)]',
          'py-[calc((var(--text-nav-group)*var(--text-nav-group--line-height)_+_var(--space-1)*3.125_-_var(--border-width))_/_2)]'
        ]
      }
    },
    defaultVariants: { kind: 'group' }
  }
);
