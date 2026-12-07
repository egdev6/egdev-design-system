import type { FlagCode } from './types';

export type FlagPath = { readonly d: string; readonly fill: string };

export const flagViewBox = '0 0 60 40';

/**
 * Hand-drawn path data for Flag v0.1 (#740), not imported assets. These fixed sRGB inks identify
 * the national artwork; they are neither theme tokens nor consumer paint. This is the only module
 * permitted to hold them under the Flag v0.1 artwork exception.
 */
export const flagArtwork: Readonly<Record<FlagCode, readonly FlagPath[]>> = {
  // A red field with a centered yellow half-height band leaves two equal red quarters.
  es: [
    { d: 'M0 0h60v40H0z', fill: '#AA151B' },
    { d: 'M0 10h60v20H0z', fill: '#F1BF00' }
  ],
  gb: [
    { d: 'M0 0h60v40H0z', fill: '#012169' },
    { d: 'M0 0h8l52 35v5h-8L0 5z M60 0h-8L0 35v5h8L60 5z', fill: '#FFFFFF' },
    // Offset, quartered red diagonals; the central cross covers their joins.
    { d: 'M0 2l30 20v3L0 5z M60 38 30 18v-3l30 20z M53 0h4L30 18v-3z M7 40H3l27-18v3z', fill: '#C8102E' },
    { d: 'M24 0h12v13h24v14H36v13H24V27H0V13h24z', fill: '#FFFFFF' },
    { d: 'M26 0h8v16h26v8H34v16h-8V24H0v-8h26z', fill: '#C8102E' }
  ]
};
