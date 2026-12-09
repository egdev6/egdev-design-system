export function cssRuleOpening(header: string, flags?: string): RegExp;
export function cssBlock(css: string, opening: RegExp): string;
export function cssRuleContext(css: string, position: number): { start: number; parents: string[] };
