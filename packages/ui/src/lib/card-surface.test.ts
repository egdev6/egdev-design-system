import { expect, it } from 'vitest';
import { surfaceVariants } from '../primitives/surface/types';
import { cardBandRecipe, cardShellRecipe } from './card-surface';

it('pins the raised shell independently of Surface defaults', () => {
  expect(cardShellRecipe).toStrictEqual({ tone: 'surface-1', elevation: 1, radius: 'xl' });
});

it.each(['none', 'sm', 'md'] as const)('preserves the raised xl shell with %s padding', (padding) => {
  expect(surfaceVariants({ ...cardShellRecipe, padding })).toBe(
    surfaceVariants({ tone: 'surface-1', elevation: 1, padding, radius: 'xl' })
  );
});

it('preserves the square, unpadded surface-2 band', () => {
  expect(surfaceVariants(cardBandRecipe)).toBe(
    surfaceVariants({ tone: 'surface-2', elevation: 0, padding: 'none', radius: 'none' })
  );
});
