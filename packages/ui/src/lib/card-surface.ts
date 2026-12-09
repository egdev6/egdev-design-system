/** Raised xl card shell; callers keep their existing padding. */
export const cardShellRecipe = { tone: 'surface-1', elevation: 1, radius: 'xl' } as const;

/** Unpadded inset band; callers compose the appropriate edges and gutters. */
export const cardBandRecipe = { tone: 'surface-2', elevation: 0, padding: 'none', radius: 'none' } as const;
