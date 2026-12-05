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
  'eg-section-nav fixed z-fixed right-[calc(var(--space-6)+env(safe-area-inset-right,0px))] bottom-[calc(var(--space-6)+env(safe-area-inset-bottom,0px))] flex flex-col items-end gap-0 transition-none transform-none before:content-none motion-reduce:transition-none motion-reduce:transform-none',
  '[:root[data-eg-register=pulso]_&]:max-w-[calc(100%-2*var(--space-6)-env(safe-area-inset-left,0px)-env(safe-area-inset-right,0px))]'
]);
export const sectionNavPillVariants = cva([
  'relative flex items-center h-14 px-4 [@media(width<=520px)]:h-14 [@media(width<=520px)]:px-3 overflow-hidden',
  '[:root[data-eg-register=pulso]_&]:h-auto [:root[data-eg-register=pulso]_&]:min-h-[calc(var(--space-12)+var(--space-1))] [:root[data-eg-register=pulso]_&]:max-w-full [:root[data-eg-register=pulso]_&]:overflow-visible [:root[data-eg-register=pulso]_&]:px-3',
  '[@media(width<=520px)]:[:root[data-eg-register=pulso]_&]:min-h-[calc(var(--space-12)-var(--space-1)/2)] [@media(width<=520px)]:[:root[data-eg-register=pulso]_&]:px-2',
  // The dock ancestry beats the shared overlay's Pulso fallback. The list has its own portal scope.
  '[:root[data-eg-register=pulso]_.eg-section-nav_&]:bg-primitive-neutral-950',
  '[:root[data-eg-register=pulso]_.eg-section-nav_&]:bg-none',
  '[:root[data-eg-register=pulso]_.eg-section-nav_&]:border-alpha-red-22',
  '[:root[data-eg-register=pulso]_.eg-section-nav_&]:backdrop-filter-none',
  '[:root[data-eg-register=pulso]_.eg-section-nav_&]:[-webkit-backdrop-filter:none]',
  '[:root[data-eg-register=pulso]_.eg-section-nav_&]:shadow-[var(--shadow-pulso-dock-elevation)]',
  '[:root[data-eg-register=pulso]_.eg-section-nav_&]:[&:is(:hover,:has(>_[data-state=open]))]:border-border-brand',
  // Glass applies by default inside these gates (see Surface). Reduced transparency and forced colors
  // override on the same chain, so they share its specificity and are emitted later. Never negate the preference.
  '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:bg-[color:var(--color-surface-pulso-dock)]',
  '[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:bg-primitive-neutral-950',
  'forced-colors:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:bg-[color:Canvas]',
  'forced-colors:[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:bg-[color:Canvas]',
  '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:[backdrop-filter:blur(var(--blur-glass))]',
  '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:[backdrop-filter:none]',
  '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:[-webkit-backdrop-filter:blur(var(--blur-glass))]',
  '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:[-webkit-backdrop-filter:none]',
  '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:shadow-[var(--shadow-pulso-dock-elevation),var(--shadow-glow-base)]',
  '[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:shadow-[var(--shadow-pulso-dock-elevation)]',
  'forced-colors:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:shadow-none',
  'forced-colors:[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:shadow-none',
  '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:[&:is(:hover,:has(>_[data-state=open]))]:shadow-[var(--shadow-pulso-dock-elevation),var(--shadow-glow-active)]',
  '[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:[&:is(:hover,:has(>_[data-state=open]))]:shadow-[var(--shadow-pulso-dock-elevation)]',
  'forced-colors:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:[&:is(:hover,:has(>_[data-state=open]))]:shadow-none',
  'forced-colors:[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_.eg-section-nav_&]:[&:is(:hover,:has(>_[data-state=open]))]:shadow-none',
  'forced-colors:[:root[data-eg-register=pulso]_.eg-section-nav_&]:bg-[color:Canvas]',
  'forced-colors:[:root[data-eg-register=pulso]_.eg-section-nav_&]:text-[color:CanvasText]',
  'forced-colors:[:root[data-eg-register=pulso]_.eg-section-nav_&]:border-[color:CanvasText]',
  'forced-colors:[:root[data-eg-register=pulso]_.eg-section-nav_&]:[&:is(:hover,:has(>_[data-state=open]))]:border-[color:CanvasText]',
  'forced-colors:[:root[data-eg-register=pulso]_.eg-section-nav_&]:shadow-none'
]);

// Each target can grow, but its minimum is the available pill interior after the two rim edges.
const pulsoDockTarget = [
  '[:root[data-eg-register=pulso]_&]:min-w-[calc(var(--space-12)-var(--space-1))]',
  '[:root[data-eg-register=pulso]_&]:min-h-[calc(var(--space-12)+var(--space-1)-2*var(--border-width))]',
  '[@media(width<=520px)]:[:root[data-eg-register=pulso]_&]:min-h-[calc(var(--space-12)-var(--space-1)/2-2*var(--border-width))]'
];

export const sectionNavTriggerVariants = cva([
  'flex items-center gap-3 border-0 bg-transparent p-0 font-sans text-body-default text-fg-default cursor-pointer min-w-14 min-h-14 [@media(width<=520px)]:min-w-14 [@media(width<=520px)]:min-h-14 motion-reduce:transition-none',
  '[:root[data-eg-register=pulso]_&]:box-border [:root[data-eg-register=pulso]_&]:py-2',
  '[@media(width<=520px)]:[:root[data-eg-register=pulso]_&]:gap-2',
  '[:root[data-eg-register=pulso]_&]:forced-colors:focus-visible:[outline:var(--focus-width)_solid_CanvasText]',
  ...pulsoDockTarget
]);
export const sectionNavNextVariants = cva([
  'inline-flex items-center justify-center text-fg-default min-w-14 min-h-14 [@media(width<=520px)]:min-w-14 [@media(width<=520px)]:min-h-14 focus-visible:shadow-[var(--shadow-focus)] motion-reduce:transition-none',
  '[:root[data-eg-register=pulso]_&]:shrink-0 [:root[data-eg-register=pulso]_&]:forced-colors:focus-visible:[outline:var(--focus-width)_solid_CanvasText]',
  ...pulsoDockTarget
]);
export const sectionNavArrowVariants = cva('', {
  variants: { wrapsToFirst: { true: '[:root[data-eg-register=pulso]_&]:rotate-180', false: '' } }
});
// This class is passed only to the actual section-index portal. Its existing marker adds
// specificity over the overlay fallback without depending on the dock's DOM ancestry.
export const sectionNavPanelVariants = cva([
  '[:root[data-eg-register=pulso]_&.eg-popover]:w-max',
  '[:root[data-eg-register=pulso]_&.eg-popover]:min-w-[min(var(--size-pulso-dock-list-min),var(--radix-popover-content-available-width,100dvw),calc(100dvw-2*var(--space-2)-env(safe-area-inset-left,0px)-env(safe-area-inset-right,0px)))]',
  '[:root[data-eg-register=pulso]_&.eg-popover]:max-w-[min(var(--radix-popover-content-available-width,100dvw),calc(100dvw-2*var(--space-2)-env(safe-area-inset-left,0px)-env(safe-area-inset-right,0px)))]',
  '[:root[data-eg-register=pulso]_&.eg-popover]:rounded-[var(--radius-pulso-dock-list)]',
  '[:root[data-eg-register=pulso]_&.eg-popover]:p-2',
  '[:root[data-eg-register=pulso]_&.eg-popover]:bg-primitive-neutral-950',
  '[:root[data-eg-register=pulso]_&.eg-popover]:bg-none',
  '[:root[data-eg-register=pulso]_&.eg-popover]:border-alpha-red-22',
  '[:root[data-eg-register=pulso]_&.eg-popover]:backdrop-filter-none',
  '[:root[data-eg-register=pulso]_&.eg-popover]:[-webkit-backdrop-filter:none]',
  '[:root[data-eg-register=pulso]_&.eg-popover]:shadow-[var(--shadow-pulso-dock-list)]',
  // Glass applies by default inside these gates (see Surface). Reduced transparency and forced colors
  // override on the same chain, so they share its specificity and are emitted later. Never negate the preference.
  '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&.eg-popover]:bg-[color:var(--color-surface-pulso-dock-list)]',
  '[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&.eg-popover]:bg-primitive-neutral-950',
  'forced-colors:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&.eg-popover]:bg-[color:Canvas]',
  'forced-colors:[@media(prefers-reduced-transparency:reduce)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&.eg-popover]:bg-[color:Canvas]',
  '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&.eg-popover]:[backdrop-filter:blur(var(--blur-glass))]',
  '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&.eg-popover]:[backdrop-filter:none]',
  '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&.eg-popover]:[-webkit-backdrop-filter:blur(var(--blur-glass))]',
  '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&.eg-popover]:[-webkit-backdrop-filter:none]',
  'forced-colors:[:root[data-eg-register=pulso]_&.eg-popover]:bg-[color:Canvas]',
  'forced-colors:[:root[data-eg-register=pulso]_&.eg-popover]:text-[color:CanvasText]',
  'forced-colors:[:root[data-eg-register=pulso]_&.eg-popover]:border-[color:CanvasText]',
  'forced-colors:[:root[data-eg-register=pulso]_&.eg-popover]:shadow-none',
  'forced-colors:[:root[data-eg-register=pulso]_&.eg-popover]:focus-visible:outline-[color:Highlight]'
]);
export const sectionNavListVariants = cva('m-0 p-0 list-none');
// Pulso rows (#698 S6) take the reference radius, inset and #CCC ink (fg-secondary), with white ink on the current row.
// Under Pulso, fine pointers read the 41px reference row (--size-pulso-dock-row-min, owner decision L4); touch keeps
// the 56px minimum so the 44px target of the spec holds. The border-box keeps the inset inside those minimums
// (the library ships no preflight), as the dock trigger does.
export const sectionNavLinkVariants = cva([
  'flex items-center gap-3 min-h-14 text-fg-default no-underline focus-visible:shadow-[var(--shadow-focus)] aria-[current=location]:underline motion-reduce:transition-none',
  '[:root[data-eg-register=pulso]_&]:box-border [:root[data-eg-register=pulso]_&]:rounded-md [:root[data-eg-register=pulso]_&]:px-3 [:root[data-eg-register=pulso]_&]:py-2',
  '[:root[data-eg-register=pulso]_&]:pointer-fine:min-h-(--size-pulso-dock-row-min)',
  '[:root[data-eg-register=pulso]_&]:text-fg-secondary',
  '[:root[data-eg-register=pulso]_&]:aria-[current=location]:text-fg-default',
  '[:root[data-eg-register=pulso]_&]:focus-visible:outline-2 [:root[data-eg-register=pulso]_&]:focus-visible:outline-focus-ring [:root[data-eg-register=pulso]_&]:focus-visible:-outline-offset-2',
  '[:root[data-eg-register=pulso]_&]:aria-[current=location]:bg-alpha-red-12',
  'forced-colors:[:root[data-eg-register=pulso]_&]:text-[color:LinkText]',
  'forced-colors:[:root[data-eg-register=pulso]_&]:aria-[current=location]:text-[color:LinkText]',
  'forced-colors:[:root[data-eg-register=pulso]_&]:aria-[current=location]:bg-[color:Canvas]',
  'forced-colors:[:root[data-eg-register=pulso]_&]:focus-visible:outline-[color:Highlight]'
]);
export const sectionNavNumberVariants = cva('font-display text-meta tabular-nums text-fg-brand-raised');
export const sectionNavLabelVariants = cva('font-display text-meta uppercase');

const pulsoDockText = [
  '[:root[data-eg-register=pulso]_&]:font-display',
  '[:root[data-eg-register=pulso]_&]:[font-weight:var(--text-heading-section--font-weight)]',
  '[@media(width<=520px)]:[:root[data-eg-register=pulso]_&]:text-[length:var(--text-body-default)]',
  'forced-colors:[:root[data-eg-register=pulso]_&]:text-[color:CanvasText]'
];
export const sectionNavDockNumberVariants = cva([
  ...pulsoDockText,
  '[:root[data-eg-register=pulso]_&]:text-[length:var(--text-pulso-dock-number)]',
  '[:root[data-eg-register=pulso]_&]:tracking-(--text-pulso-dock-number--letter-spacing)',
  '[:root[data-eg-register=pulso]_&]:text-fg-brand-default'
]);
export const sectionNavDockLabelVariants = cva([
  ...pulsoDockText,
  '[:root[data-eg-register=pulso]_&]:text-[length:var(--text-pulso-dock-name)]',
  '[:root[data-eg-register=pulso]_&]:leading-(--text-pulso-dock-name--line-height)',
  '[:root[data-eg-register=pulso]_&]:tracking-(--text-meta--letter-spacing)',
  '[:root[data-eg-register=pulso]_&]:text-primitive-white'
]);
export const sectionNavDockNameVariants = cva([
  '[:root[data-eg-register=pulso]_&]:min-w-0 [:root[data-eg-register=pulso]_&]:wrap-anywhere',
  '[:root[data-eg-register=pulso]_&]:motion-safe:transition-[opacity,translate] [:root[data-eg-register=pulso]_&]:motion-safe:duration-[var(--duration-base)] [:root[data-eg-register=pulso]_&]:motion-safe:ease-[var(--ease-out)]',
  '[:root[data-eg-register=pulso]_&]:motion-safe:starting:opacity-0 [:root[data-eg-register=pulso]_&]:motion-safe:starting:translate-y-1'
]);
export const sectionNavSeparatorVariants = cva(
  'hidden [:root[data-eg-register=pulso]_&]:block h-6 shrink-0 border-s-(length:--border-width) border-solid border-alpha-red-22 [:root[data-eg-register=pulso]_&]:h-[var(--text-pulso-dock-number)] [:root[data-eg-register=pulso]_&]:border-border-brand forced-colors:[:root[data-eg-register=pulso]_&]:border-[color:CanvasText]'
);
export const sectionNavFallbackVariants = cva(
  'hidden [:root[data-eg-register=pulso]_&]:block [:root[data-eg-register=pulso]_&]:wrap-anywhere'
);
// Hides only the disclosure chevron in Pulso. The index rows keep their Pixel and zone number in every register.
export const sectionNavGrafitoDetailVariants = cva('[:root[data-eg-register=pulso]_&]:hidden');
export const sectionNavRowNameVariants = cva([
  '[:root[data-eg-register=pulso]_&]:font-sans [:root[data-eg-register=pulso]_&]:text-[length:var(--text-row-label)] [:root[data-eg-register=pulso]_&]:[font-weight:var(--text-label-default--font-weight)] [:root[data-eg-register=pulso]_&]:tracking-(--text-label-default--letter-spacing) [:root[data-eg-register=pulso]_&]:normal-case [:root[data-eg-register=pulso]_&]:wrap-anywhere',
  '[:root[data-eg-register=pulso]_[aria-current=location]_&]:underline'
]);
export const sectionNavProgressClipVariants = cva([
  'contents',
  '[:root[data-eg-register=pulso]_&]:block [:root[data-eg-register=pulso]_&]:absolute [:root[data-eg-register=pulso]_&]:inset-0 [:root[data-eg-register=pulso]_&]:overflow-hidden [:root[data-eg-register=pulso]_&]:rounded-[inherit] pointer-events-none'
]);
