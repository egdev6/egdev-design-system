export const PULSO_SELECTOR: ':root[data-eg-register="pulso"]';
export const COLOR_MIX_SUPPORT: string;

export type Declaration = { name: string; value: string };
export type GroupedDeclaration = Declaration & { group: 'theme' | 'inline' | 'root' | 'compiled' };
export type TokenDeclaration = GroupedDeclaration & { selector: string | null; conditions: string[] };
export type TokenBranch = { selector?: string | null; conditions?: string[] };

export function extractTokenDeclarations(css: string): TokenDeclaration[];
export function extractDeclarations(css: string): Declaration[];
export function extractGroupedDeclarations(css: string): GroupedDeclaration[];
export function effectiveDeclarations(declarations: TokenDeclaration[], branch?: TokenBranch): TokenDeclaration[];
export function toDeclarationMap(css: string, branch?: TokenBranch): Map<string, string>;
export function findDuplicates(declarations: (Declaration | TokenDeclaration)[]): string[];
export function findUnresolvedAliases(declarations: Declaration[]): string[];
export function findAliasCycles(declarations: Declaration[]): string[];
export function compareParity(
  actualCss: string,
  baselineCss: string,
  branch?: TokenBranch
): { ok: boolean; missing: string[]; extra: string[]; changed: string[] };
