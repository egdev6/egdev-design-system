import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import type { ProductIdentity } from '../../types/product-identity';

/** Localizable text for the built-in width control. */
export type SidebarMessages = {
  /**
   * Names the action in the expanded panel. Missing or blank values use "Collapse sidebar".
   * @control text
   */
  collapse?: string;
  /**
   * Names the action in the icon rail. Missing or blank values use "Expand sidebar".
   * @control text
   */
  expand?: string;
};

/**
 * Host-sized collapsible panel with a built-in icon-only toggle in a bottom row above the footer.
 * Collapsing only narrows the panel: the product mark, navigation icons, toggle and footer items keep
 * their inline-start position. className supports outer layout; ordinary width utilities apply to the
 * expanded panel.
 */
export type SidebarProps = Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'role' | 'dangerouslySetInnerHTML'> & {
  /**
   * Optional product name and consumer artwork, optionally linked to its home. Blank names omit the header.
   * The artwork starts at the same inline edge in both widths; a 10-step (32px) mark is centered in the rail.
   * @control false
   * @controlReason Structured ReactNode identity is not serializable; see LinkedProduct and WithoutProduct.
   */
  product?: ProductIdentity;
  /**
   * In-flow content, including independently labelled NavLists. They present icons, dots and group
   * dividers in the collapsed panel; other children do not change automatically.
   * @control false
   * @controlReason ReactNode composition is not serializable; see Default and Overflow.
   */
  children: ReactNode;
  /**
   * Optional pinned utility and metadata content, not navigation. It sits below the built-in toggle row.
   * The footer gap clears adjacent md/md targets under default tokens; supply extra clearance for sm/md
   * (gap-6) and sm/sm (gap-7). The footer does not wrap; direct items stack at the inline start in the rail,
   * on the navigation icon column, where consumers must supply content that fits (an md control is centered).
   * Reserve clearance from other controls and clipping.
   * @control false
   * @controlReason ReactNode composition is not serializable; see WithFooter.
   */
  footer?: ReactNode;
  /**
   * Controlled icon-rail state. When supplied, it wins over defaultCollapsed. Do not switch control mode while mounted.
   * @control boolean
   */
  collapsed?: boolean;
  /**
   * Initial uncontrolled icon-rail state, read only on mount.
   * @default false
   * @control boolean
   */
  defaultCollapsed?: boolean;
  /**
   * Requests the next collapsed state on toggle activation. Incoming prop updates do not emit it.
   * @control false
   * @controlReason Callback functions are not serializable; see Controlled.
   */
  onCollapsedChange?: (collapsed: boolean) => void;
  /**
   * Localized toggle labels. Missing or blank entries fall back independently to the English labels.
   * @control false
   * @controlReason A message dictionary is not a scalar control; see LocalizedToggle.
   */
  messages?: SidebarMessages;
};

/**
 * Root width. The rail is 16 spacing steps plus the two 1px Surface borders, so the navigation icon column
 * has the same inset on both sides: 2 x (3-step content padding + 2.5-step row padding) + the 5-step icon
 * = 16 steps (51.2px under default tokens, 64px under the pulso register). Only the width changes with the
 * state; every part keeps its inline-start position, so collapsing never moves an icon sideways.
 */
export const sidebarVariants = cva([
  'eg-sidebar group/sidebar box-border flex h-full w-75 min-h-0 flex-col',
  'data-[state=collapsed]:w-[calc(var(--space-16)_+_var(--border-width)*2)]',
  'transition-[width] duration-[var(--duration-base)] ease-[var(--ease-out)] motion-reduce:transition-none'
]);
/** The inline padding is the column start (3 steps), shared by the content, footer and toggle in both widths. */
export const sidebarHeaderVariants = cva('flex shrink-0 items-center gap-3 px-3 pt-5 pb-4');
export const sidebarNameVariants = cva('min-w-0 truncate font-display text-heading-small text-fg-default');
/**
 * Bottom row for the toggle. It is a separate row, never part of the header, and keeps the same inline
 * inset in both widths. The 2-step inset plus the large IconButton (12 steps) plus 2 steps fill the 16-step
 * rail, and the button's centered 5-step glyph lands 5.5 steps from the edge, on the navigation icon column.
 * The top padding clears the button's extended target from the scrolling body; the bottom padding is the gap
 * above the footer, or above the panel edge when there is no footer.
 */
export const sidebarToggleRowVariants = cva('flex shrink-0 px-2 pt-2 pb-4');
export const sidebarBodyVariants = cva('relative min-h-0 flex-1 overflow-hidden');
export const sidebarViewportVariants = cva('size-full');
/**
 * The 3-step inline padding is the column start in both widths. Without a header the content restores the
 * top padding that the header's bottom padding provided.
 */
export const sidebarContentVariants = cva('px-3 pb-4', {
  variants: { header: { true: '', false: 'pt-4' } },
  defaultVariants: { header: true }
});
export const sidebarScrollbarVariants = cva('flex w-2 touch-none select-none p-0.5 data-[state=hidden]:hidden');
export const sidebarThumbVariants = cva('relative flex-1 rounded-full bg-border-hairline-strong');
/**
 * The footer is a bordered Surface, so its inline padding is the 3-step column start minus its own 1px border:
 * its items start on the navigation column in both widths. The rail restacks the items vertically and keeps
 * them at the inline start instead of centering them.
 */
export const sidebarFooterVariants = cva([
  'flex items-center gap-5 px-[calc(var(--space-3)_-_var(--border-width))] py-3 font-sans text-label-default text-fg-muted',
  'group-data-[state=collapsed]/sidebar:flex-col group-data-[state=collapsed]/sidebar:items-start'
]);
