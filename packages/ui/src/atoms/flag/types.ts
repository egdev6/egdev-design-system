import { cva } from 'class-variance-authority';

/** The closed v0.1 set; additional countries require their own reviewed artwork. */
export type FlagCode = 'es' | 'gb';

/** Decorative national artwork for a host that supplies the text or accessible name. */
export type FlagProps = {
  /**
   * Lowercase country code: Spain (es) or the United Kingdom (gb).
   * @control select
   */
  code: FlagCode;
};

/** Match the Chip icon slot without letting its direct-SVG square sizing affect the artwork. */
export const flagFrameVariants = cva([
  'eg-flag inline-block w-3.5 aspect-3/2 shrink-0 align-middle overflow-hidden rounded-[calc(var(--radius-sm)/2)]',
  'outline-solid outline-(length:--border-width)',
  'outline-(color:--color-border-hairline-strong) forced-colors:outline-[color:CanvasText]'
]);

/** Retain fixed artwork paint in forced colors, without opting out the frame or the host. */
export const flagArtworkVariants = cva('block h-auto w-full forced-colors:forced-color-adjust-none');
