import { cva } from 'class-variance-authority';
import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from 'react';

/** Native heading rank for the document outline, independent of typography. */
export type CommunityCardLevel = 2 | 3 | 4 | 5 | 6;

type CommunityCardNativeProps = Omit<
  ComponentPropsWithoutRef<'article'>,
  | 'children'
  | 'className'
  | 'title'
  | 'role'
  | 'tabIndex'
  | 'contentEditable'
  | 'dangerouslySetInnerHTML'
  | 'aria-label'
  | 'aria-labelledby'
  | 'aria-disabled'
  | 'aria-selected'
  | 'aria-pressed'
  | 'aria-live'
  | 'style'
>;

/** Passive named community card with a tonal header in Grafito and a single plane in Pulso. className supports outer layout
 * only (grid placement, width, margin, equal-height stretching), merged last; appearance, spacing
 * and parts remain owned. The heading names the article; no ref, asChild or whole-card activation.
 * @classNameAllows width min-width max-width inline-size min-inline-size max-inline-size
 */
export type CommunityCardProps = CommunityCardNativeProps & {
  /**
   * Visible community name and the complete article name. Blank or whitespace-only titles warn
   * in development and render nothing, because an unnamed article is never promised.
   * @control text
   */
  title: string;
  /**
   * Native heading rank only; the display typography never follows the rank.
   * @default 3
   * @control select
   */
  level?: CommunityCardLevel;
  /**
   * Optional relationship line above the name. Visually limited to two lines; the full text remains
   * in the DOM. Whitespace-only renders nothing and the top row collapses to the mark when supplied.
   * @control text
   */
  eyebrow?: string;
  /**
   * Free descriptive copy in reading order: paragraphs and phrasing content, never headings or
   * interactive content. Direct CommunityCardMark children are hoisted into the header band's top
   * row; a CommunityCardAction child stays in the body flow where it is placed.
   * @control false
   * @controlReason Non-serializable ReactNode content; see Default, WithButton and WithLink for body compositions.
   */
  children?: ReactNode;
  /**
   * Outer layout only (grid placement, margin, width); appearance stays with the recipes.
   * @control text
   */
  className?: string;
};

/** Decorative consumer mark slot on the trailing edge of the header band's top row.
 * @classNameAllows width min-width max-width inline-size min-inline-size max-inline-size
 */
export type CommunityCardMarkProps = {
  /**
   * Exactly one consumer-supplied, non-interactive mark element: a `CommunityCardMarkImage`,
   * native image or custom wordmark, never an anchor, button or tab stop.
   * Either named — `role="img"` with `aria-label`, or `img` with `alt` — so it joins the card
   * content, or decorative — `img` with `alt=""` or `aria-hidden` — when the mark repeats the
   * visible name, so the card is not announced twice. Non-image marks must fit within 153.6 ×
   * 51.2 CSS pixels without distortion; consumers own this constraint and the slot does not clip.
   * Not type-enforced; rendered untouched.
   * @control false
   * @controlReason A consumer ReactElement is not serializable; see WithImageMark and WithWordmarkMark.
   */
  children: ReactElement;
  /**
   * Local layout only (width, margin); appearance stays with the recipes.
   * @control text
   */
  className?: string;
};

type CommunityCardNativeImageProps = ComponentPropsWithoutRef<'img'>;

/** The sole, passive image inside CommunityCardMark. No children, native passthrough, ref or style overrides. */
export type CommunityCardMarkImageProps = {
  /** A non-blank consumer image URL. Blank or missing values suppress the image.
   * @control text
   */
  src: Extract<CommunityCardNativeImageProps['src'], string>;
  /** Native image alternative; supply an explicit empty string when the mark repeats the card heading.
   * @control text
   */
  alt: Extract<CommunityCardNativeImageProps['alt'], string>;
  /** Intrinsic pixel width as a positive safe integer, not a CSS display width.
   * @control number
   */
  width: Extract<CommunityCardNativeImageProps['width'], number>;
  /** Intrinsic pixel height as a positive safe integer, not a CSS display height.
   * @control number
   */
  height: Extract<CommunityCardNativeImageProps['height'], number>;
};

/** Bottom-edge zone for the card's single supplied action; the card itself stays passive.
 * @classNameAllows width min-width max-width inline-size min-inline-size max-inline-size
 */
export type CommunityCardActionProps = {
  /**
   * Exactly one consumer `Button` (optionally `asChild` with an anchor) or `Link`. Two competing
   * actions are outside the contract; the action keeps its own events, focus ring and target.
   * @control false
   * @controlReason A consumer ReactElement is not serializable; see WithButton and WithLink.
   */
  children: ReactElement;
  /**
   * Local layout only (width, margin); appearance stays with the recipes.
   * @control text
   */
  className?: string;
};

/** Frame layout. Pulso moves the reference padding and spacing onto the one painted plane. */
export const communityCardVariants = cva([
  'eg-community-card flex min-w-0 flex-col items-stretch gap-0 overflow-hidden backdrop-filter-none',
  '[:root[data-eg-register=pulso]_&]:gap-4',
  '[:root[data-eg-register=pulso]_&]:p-6',
  '[@media(width>760px)]:[:root[data-eg-register=pulso]_&]:p-8'
]);

/** Keep the band marker and Grafito treatment; in Pulso the header is structural only. */
export const communityCardBandVariants = cva([
  'eg-community-card__band h-[var(--space-24)] shrink-0 border-b border-border-hairline rounded-t-xl min-[48rem]:h-[calc(var(--space-16)+var(--space-10))]',
  '[:root[data-eg-register=pulso]_&]:h-auto',
  '[:root[data-eg-register=pulso]_&]:bg-transparent',
  '[:root[data-eg-register=pulso]_&]:bg-none',
  '[:root[data-eg-register=pulso]_&]:border-0',
  '[:root[data-eg-register=pulso]_&]:shadow-none',
  '[:root[data-eg-register=pulso]_&:empty]:hidden'
]);

/** Preserve Grafito's 48rem padding; the Pulso row gets a minimum only in the wide fixture. */
export const communityCardTopRowVariants = cva([
  'flex min-w-0 items-center justify-between gap-3 px-6 py-4 min-[48rem]:px-8 min-[48rem]:py-5',
  '[:root[data-eg-register=pulso]_&]:gap-4',
  '[:root[data-eg-register=pulso]_&]:p-0',
  '[@media(width>760px)]:[:root[data-eg-register=pulso]_&]:min-h-[calc(var(--space-16)+var(--space-2))]'
]);

/** Local relationship line and its decorative diamond; text clamps independently of the marker. */
export const communityCardEyebrowVariants = cva(
  "inline-flex min-w-0 items-center gap-2.5 font-display uppercase text-body-default font-(weight:--text-label-eyebrow--font-weight) [letter-spacing:var(--text-label-eyebrow--letter-spacing)] text-fg-secondary before:content-[''] before:size-2 before:shrink-0 before:rotate-45 before:bg-fg-brand-default"
);

export const communityCardEyebrowTextVariants = cva('min-w-0 wrap-anywhere line-clamp-2');

/** Consumer mark slot on the trailing edge; a consumer image keeps its aspect inside the cap. */
export const communityCardMarkVariants = cva(
  'eg-community-card__mark ms-auto flex max-h-16 max-w-[calc(var(--space-24)*2)] shrink items-center justify-center [&>img]:max-h-16 [&>img]:max-w-full [&>img]:object-contain'
);

/** Contain the native image within the token-capped mark slot and let it shrink with the row. */
export const communityCardMarkImageVariants = cva(
  'eg-community-card__mark-image h-auto w-auto min-w-0 max-h-16 max-w-full shrink object-contain'
);

/** Uppercase display name with natural wrapping; Pulso uses the fluid section size and tighter leading. */
export const communityCardTitleVariants = cva([
  'm-0 min-w-0 wrap-anywhere font-display uppercase text-title-section text-fg-default',
  '[:root[data-eg-register=pulso]_&]:text-heading-section',
  '[:root[data-eg-register=pulso]_&]:leading-(--leading-pulso-community-title)'
]);

/** Pulso prose sizing belongs only to direct paragraphs, never to the heading, rich slots or action. */
export const communityCardBodyVariants = cva([
  'flex min-w-0 flex-1 flex-col gap-4 p-6 text-body-default text-fg-secondary min-[48rem]:p-8',
  '[:root[data-eg-register=pulso]_&]:p-0',
  '[:root[data-eg-register=pulso]_&>p]:m-0',
  '[:root[data-eg-register=pulso]_&>p]:wrap-anywhere',
  '[:root[data-eg-register=pulso]_&>p]:max-w-(--measure-pulso-community-copy)',
  '[:root[data-eg-register=pulso]_&>p]:font-sans',
  '[:root[data-eg-register=pulso]_&>p]:font-(weight:--text-body-muted--font-weight)',
  '[:root[data-eg-register=pulso]_&>p]:leading-(--leading-pulso-community-copy)'
]);

/** Bottom-edge zone for the card's single supplied action; engages when the host stretches the card. */
export const communityCardActionVariants = cva('eg-community-card__action mt-auto flex items-center');
