export const surfaces: readonly ['web', 'app'];
export type Surface = (typeof surfaces)[number];
export type SurfaceMark = Surface | 'common';
export function selectSurface<T>(artifact: T, surface?: Surface): T;
export function renderSystemMd(artifact: unknown, surface?: Surface): string;
