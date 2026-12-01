import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, MouseEvent } from 'react';

/** A host-owned section destination. */
export type SectionNavItem = {
  /**
   * Stable, unique section identity.
   * @control text
   */
  id: string;
  /**
   * Localized section name.
   * @control text
   */
  label: string;
  /**
   * Same-document destination.
   * @control text
   */
  href: string;
};

type NativeProps = Omit<
  ComponentPropsWithoutRef<'nav'>,
  'children' | 'role' | 'aria-label' | 'aria-labelledby' | 'dangerouslySetInnerHTML' | 'style'
>;
/** Host-driven navigation; the host supplies equivalent progress text and moves focus before hiding. Root className supports outer placement only. */
export type SectionNavProps = NativeProps & {
  /**
   * Localized navigation and dialog name.
   * @control text
   */
  label: string;
  /**
   * Localized disclosure name. In Pulso, include the visible padded number and current section name.
   * When unmatched, Pulso displays this name as the fallback instead.
   * @control text
   */
  disclosureLabel: string;
  /**
   * Localized name of the actual next destination. Update it when the destination changes or wraps to the first item.
   * @control text
   */
  nextLabel: string;
  /**
   * Ordered section destinations. The number shown for each section is its 1-based position in this array,
   * zero-padded to at least two digits.
   * @control false
   * @controlReason Structured items are not serializable as a control; see Default.
   */
  items: SectionNavItem[];
  /**
   * Host-designated current section identity.
   * @control text
   */
  activeId: string;
  /**
   * Scroll progress in percent; host supplies equivalent text.
   * @control number
   */
  value: number;
  /**
   * Controlled visibility; the host acknowledges requested changes.
   * @control boolean
   */
  open?: boolean;
  /**
   * Initial uncontrolled visibility.
   * @default false
   * @control boolean
   */
  defaultOpen?: boolean;
  /**
   * Notify the host when visibility is requested.
   * @control false
   * @controlReason Callbacks are not serializable; see Controlled.
   */
  onOpenChange?: (open: boolean) => void;
  /**
   * Notify the host of link activation without intercepting navigation.
   * @control false
   * @controlReason Callbacks are not serializable; see Controlled.
   */
  onNavigate?: (item: SectionNavItem, event: MouseEvent<HTMLAnchorElement>) => void;
};

export const sectionNavRootVariants = cva([
  'eg-section-nav fixed z-10 right-[calc(var(--space-6)+env(safe-area-inset-right,0px))] bottom-[calc(var(--space-6)+env(safe-area-inset-bottom,0px))] flex flex-col items-end gap-0 transition-none transform-none before:content-none motion-reduce:transition-none motion-reduce:transform-none',
  '[:root[data-eg-register=pulso]_&]:max-w-[calc(100%-2*var(--space-6)-env(safe-area-inset-left,0px)-env(safe-area-inset-right,0px))]'
]);
export const sectionNavPillVariants = cva([
  'relative flex items-center h-14 px-4 [@media(width<=520px)]:h-14 [@media(width<=520px)]:px-3 overflow-hidden',
  '[:root[data-eg-register=pulso]_&]:h-auto [:root[data-eg-register=pulso]_&]:min-h-16 [:root[data-eg-register=pulso]_&]:max-w-full [:root[data-eg-register=pulso]_&]:overflow-visible [:root[data-eg-register=pulso]_&]:px-3',
  '[:root[data-eg-register=pulso]_&]:border-alpha-red-22',
  '[@media(width<=520px)]:[:root[data-eg-register=pulso]_&]:min-h-14 [@media(width<=520px)]:[:root[data-eg-register=pulso]_&]:px-2'
]);
export const sectionNavTriggerVariants = cva([
  'flex items-center gap-3 border-0 bg-transparent p-0 font-sans text-body-default text-fg-default cursor-pointer min-w-14 min-h-14 [@media(width<=520px)]:min-w-14 [@media(width<=520px)]:min-h-14 motion-reduce:transition-none',
  '[:root[data-eg-register=pulso]_&]:box-border [:root[data-eg-register=pulso]_&]:py-2 [:root[data-eg-register=pulso]_&]:min-w-14 [:root[data-eg-register=pulso]_&]:min-h-14',
  '[@media(width<=520px)]:[:root[data-eg-register=pulso]_&]:gap-2',
  '[:root[data-eg-register=pulso]_&]:forced-colors:focus-visible:[outline:var(--focus-width)_solid_CanvasText]'
]);
export const sectionNavNextVariants = cva([
  'inline-flex items-center justify-center text-fg-default min-w-14 min-h-14 [@media(width<=520px)]:min-w-14 [@media(width<=520px)]:min-h-14 focus-visible:shadow-[var(--shadow-focus)] motion-reduce:transition-none',
  '[:root[data-eg-register=pulso]_&]:shrink-0 [:root[data-eg-register=pulso]_&]:forced-colors:focus-visible:[outline:var(--focus-width)_solid_CanvasText]'
]);
export const sectionNavArrowVariants = cva('', {
  variants: { wrapsToFirst: { true: '[:root[data-eg-register=pulso]_&]:rotate-180', false: '' } }
});
export const sectionNavListVariants = cva('m-0 p-0 list-none');
export const sectionNavLinkVariants = cva([
  'flex items-center gap-3 min-h-14 text-fg-default no-underline focus-visible:shadow-[var(--shadow-focus)] aria-[current=location]:underline motion-reduce:transition-none',
  '[:root[data-eg-register=pulso]_&]:focus-visible:outline-2 [:root[data-eg-register=pulso]_&]:focus-visible:outline-focus-ring [:root[data-eg-register=pulso]_&]:focus-visible:-outline-offset-2'
]);
export const sectionNavNumberVariants = cva('font-display text-meta tabular-nums text-fg-brand-raised');
export const sectionNavLabelVariants = cva('font-display text-meta uppercase');

export const sectionNavDockTextVariants = cva([
  '[:root[data-eg-register=pulso]_&]:font-display [:root[data-eg-register=pulso]_&]:text-body-large',
  '[@media(width<=520px)]:[:root[data-eg-register=pulso]_&]:text-body-default'
]);
export const sectionNavDockNameVariants = cva([
  '[:root[data-eg-register=pulso]_&]:min-w-0 [:root[data-eg-register=pulso]_&]:wrap-anywhere',
  '[:root[data-eg-register=pulso]_&]:motion-safe:transition-[opacity,translate] [:root[data-eg-register=pulso]_&]:motion-safe:duration-[var(--duration-base)] [:root[data-eg-register=pulso]_&]:motion-safe:ease-[var(--ease-out)]',
  '[:root[data-eg-register=pulso]_&]:motion-safe:starting:opacity-0 [:root[data-eg-register=pulso]_&]:motion-safe:starting:translate-y-1'
]);
export const sectionNavSeparatorVariants = cva(
  'hidden [:root[data-eg-register=pulso]_&]:block h-6 shrink-0 border-s-(length:--border-width) border-solid border-alpha-red-22'
);
export const sectionNavFallbackVariants = cva(
  'hidden [:root[data-eg-register=pulso]_&]:block [:root[data-eg-register=pulso]_&]:wrap-anywhere'
);
export const sectionNavGrafitoDetailVariants = cva('[:root[data-eg-register=pulso]_&]:hidden');
export const sectionNavRowNumberVariants = cva('[:root[data-eg-register=pulso]_&]:sr-only');
export const sectionNavRowNameVariants = cva([
  '[:root[data-eg-register=pulso]_&]:font-sans [:root[data-eg-register=pulso]_&]:text-body-default [:root[data-eg-register=pulso]_&]:normal-case [:root[data-eg-register=pulso]_&]:wrap-anywhere',
  '[:root[data-eg-register=pulso]_[aria-current=location]_&]:underline'
]);
export const sectionNavProgressClipVariants = cva([
  'contents',
  '[:root[data-eg-register=pulso]_&]:block [:root[data-eg-register=pulso]_&]:absolute [:root[data-eg-register=pulso]_&]:inset-0 [:root[data-eg-register=pulso]_&]:overflow-hidden [:root[data-eg-register=pulso]_&]:rounded-[inherit] pointer-events-none'
]);
