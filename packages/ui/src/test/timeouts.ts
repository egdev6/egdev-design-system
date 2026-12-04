/**
 * Wall-clock budget, in milliseconds, for a test or hook whose cost is CPU-bound: building a TypeScript
 * program, running react-docgen-typescript, compiling the production CSS entry or spawning pnpm.
 *
 * On an idle machine these take 0.5 to 9 s; on a loaded one they took 4x to 10x longer when measured. Their
 * work is mostly synchronous, so Vitest cannot interrupt it: a timeout only rejects a correct result that
 * arrived late. `vitest.setup.ts` gives this budget to every test file that
 * `isHeavyTestSource` recognises, so no test needs a number of its own. A literal timeout in such a file
 * overrides the budget and brings the problem back.
 *
 * Decision record: docs/decisions/test-timeout-budget.md.
 */
export const heavyTestTimeoutMs = 120_000;

// What makes a test file CPU-bound: a TypeScript program, react-docgen-typescript, the Tailwind compiler or a Vite
// production build (directly, or through the css-output helper), or a spawned process.
const heavyWork =
  /\bcreateProgram\b|\bwithCustomConfig\b|react-docgen-typescript|@tailwindcss\/vite|from 'tailwindcss'|from 'vite'|\/css-output'|\bspawnSync\b|\bexecFileSync\b|\bexecSync\b/;

/** True when the source of a test file does heavy work and therefore gets {@link heavyTestTimeoutMs}. */
export function isHeavyTestSource(source: string): boolean {
  return heavyWork.test(source);
}
