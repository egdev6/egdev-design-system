import { cn } from '@/lib/cn';
import { type FlagPath, flagArtwork, flagViewBox } from './flag-artwork';
import { type FlagProps, flagArtworkVariants, flagFrameVariants } from './types';

type FlagView = {
  rootProps: { className: string; 'aria-hidden': true };
  svgProps: { className: string; viewBox: string; focusable: 'false' };
  paths: readonly FlagPath[];
};

/** Pick the fixed artwork and its decorative frame without forwarding consumer props. */
export function useFlag({ code }: FlagProps): FlagView | null {
  if (typeof code !== 'string' || !Object.hasOwn(flagArtwork, code)) {
    return null;
  }

  return {
    rootProps: { className: cn(flagFrameVariants()), 'aria-hidden': true },
    svgProps: { className: cn(flagArtworkVariants()), viewBox: flagViewBox, focusable: 'false' },
    paths: flagArtwork[code]
  };
}
