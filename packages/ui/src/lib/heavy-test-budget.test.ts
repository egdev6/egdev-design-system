// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { heavyTestTimeoutMs, isHeavyTestSource } from '../test/timeouts';

// #513. Tests that compile (a TypeScript program, react-docgen-typescript, the production CSS entry) or spawn a
// process are CPU-bound: on a loaded machine they run several times slower and Vitest cannot interrupt their
// synchronous work, so a timeout can only reject a correct result that arrived late. vitest.setup.ts gives every
// such file one shared budget (docs/decisions/test-timeout-budget.md). The fixtures below are what classifies
// THIS file as heavy, so the budget assertion exercises the real setup path.
describe('heavy test budget', () => {
  it.each([
    ['a TypeScript program', 'const program = ts.createProgram([file], options, host);'],
    ['react-docgen-typescript', "import { withCustomConfig } from 'react-docgen-typescript';"],
    ['the Tailwind Vite plugin', "import tailwindcss from '@tailwindcss/vite';"],
    ['the Tailwind compiler', "import { compile } from 'tailwindcss';"],
    ['a Vite build', "import { build } from 'vite';"],
    ['the production CSS helper', "import { buildProductionCss } from '../../test/css-output';"],
    ['a child process', "const result = spawnSync('pnpm', ['run', 'test', '--help']);"]
  ])('classifies a test file that uses %s as heavy', (_name, source) => {
    expect(isHeavyTestSource(source)).toBe(true);
  });

  it('classifies a component test file without that work as light', () => {
    const source = "import { render, screen } from '@testing-library/react';\nit('renders', () => {});";
    expect(isHeavyTestSource(source)).toBe(false);
  });

  it('gives a heavy test file the shared budget without declaring a timeout', ({ task }) => {
    expect(task.timeout).toBe(heavyTestTimeoutMs);
  });

  it('keeps the budget at two minutes or more, an order of magnitude above the slowest idle test', () => {
    expect(heavyTestTimeoutMs).toBeGreaterThanOrEqual(120_000);
  });

  // A literal timeout of 10 s or more would override the file default and bring back the number tuned per test.
  it('leaves no literal timeout of 10 s or more in the heavy tests of lib and test', () => {
    const own = basename(fileURLToPath(import.meta.url));
    // The third argument of it/beforeAll (`}, 20_000)`), an option (`timeout: 20_000`) or a local constant.
    const numericTimeout = /(?:\}\s*,\s*|\btimeout:\s*|\bconst\s+\w*Timeout\w*\s*=\s*)(\d[\d_]*)\b/g;
    const heavyFiles = ['lib', 'test'].flatMap((name) => {
      const directory = fileURLToPath(new URL(`../${name}`, import.meta.url));
      return readdirSync(directory)
        .filter((file) => /\.test\.tsx?$/.test(file) && file !== own)
        .map((file) => join(directory, file))
        .filter((path) => isHeavyTestSource(readFileSync(path, 'utf8')));
    });
    // Guards the detection itself: an empty list would make the assertion below pass without checking anything.
    expect(heavyFiles.length).toBeGreaterThan(25);
    const literals = heavyFiles.flatMap((path) =>
      [...readFileSync(path, 'utf8').matchAll(numericTimeout)]
        .filter((match) => Number(match[1]?.replaceAll('_', '')) >= 10_000)
        .map((match) => `${basename(path)}: ${match[1]}`)
    );
    expect(literals).toEqual([]);
  });
});
