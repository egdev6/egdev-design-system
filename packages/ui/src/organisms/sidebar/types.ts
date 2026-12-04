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

/** Host-sized collapsible panel. className supports outer layout; ordinary width utilities apply to the expanded panel. */
export type SidebarProps = Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'role' | 'dangerouslySetInnerHTML'> & {
  /**
   * Optional product name and consumer artwork, optionally linked to its home. Blank names omit the header.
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
   * Optional pinned utility and metadata content, not navigation. The footer gap clears
   * adjacent md/md targets under default tokens; supply extra clearance for sm/md (gap-6)
   * and sm/sm (gap-7). The footer does not wrap; direct items stack in the rail, where
   * consumers must supply content that fits. Reserve clearance from other controls and clipping.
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

export const sidebarVariants = cva([
  'eg-sidebar group/sidebar box-border flex h-full w-75 min-h-0 flex-col data-[state=collapsed]:w-19',
  'transition-[width] duration-[var(--duration-base)] ease-[var(--ease-out)] motion-reduce:transition-none'
]);
export const sidebarHeaderVariants = cva([
  'flex shrink-0 items-center gap-3 px-4 pt-5 pb-4',
  'group-data-[state=collapsed]/sidebar:flex-col group-data-[state=collapsed]/sidebar:px-2'
]);
export const sidebarNameVariants = cva('min-w-0 truncate font-display text-heading-small text-fg-default');
export const sidebarToggleVariants = cva('ms-auto group-data-[state=collapsed]/sidebar:ms-0');
export const sidebarBodyVariants = cva('relative min-h-0 flex-1 overflow-hidden');
export const sidebarViewportVariants = cva('size-full');
export const sidebarContentVariants = cva('px-3 pb-4 group-data-[state=collapsed]/sidebar:px-2');
export const sidebarScrollbarVariants = cva('flex w-2 touch-none select-none p-0.5 data-[state=hidden]:hidden');
export const sidebarThumbVariants = cva('relative flex-1 rounded-full bg-border-hairline-strong');
export const sidebarFooterVariants = cva([
  'flex items-center gap-5 px-4 py-3 font-sans text-label-default text-fg-muted',
  'group-data-[state=collapsed]/sidebar:flex-col group-data-[state=collapsed]/sidebar:px-2'
]);
