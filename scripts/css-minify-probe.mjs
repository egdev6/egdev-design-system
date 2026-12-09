import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { build } from 'vite';
import { buildProductionCss } from '../packages/ui/src/test/css-output.ts';
import { explainDifference, traceDeclarations, traceStyles } from './lib/css-minify-differences.mjs';
import { compareFixtures, inventorySelectors } from './lib/css-minify-fixture.mjs';
import { minifyWhitespace } from './lib/css-minify-whitespace.mjs';

const requireFromVite = createRequire(import.meta.resolve('vite'));
const postcss = requireFromVite('postcss');
const stylesPath = new URL('../packages/ui/dist/styles.css', import.meta.url);
const tokensPath = new URL('../packages/tokens/dist/tokens.css', import.meta.url);
const views = [
  { name: 'wide', width: 1280, height: 900 },
  { name: 'compact', width: 390, height: 600 }
];
const registers = ['grafito', 'pulso', 'pulso-bounded'];
const controlRuns = 3;
const usage = 'Usage: node scripts/css-minify-probe.mjs [--check identity|whitespace|shipped | --candidates]';

function declarationText(sheet) {
  const declarations = [];
  sheet.walkDecls((decl) => {
    declarations.push(decl.toString());
  });
  return declarations;
}

// Historical candidate analysis only. Neither the shipped build nor the gate runs Lightning CSS.
async function minifyWithVite(source, chrome) {
  const exclude = chrome
    ? Object.values(requireFromVite('lightningcss').Features).reduce((mask, feature) => mask | feature, 0)
    : undefined;
  let targets;
  const result = await build({
    configFile: false,
    envDir: false,
    logLevel: 'warn',
    css: { postcss: { plugins: [] }, ...(exclude === undefined ? {} : { lightningcss: { exclude } }) },
    plugins: [
      {
        name: 'css-minify-probe:unminified-input',
        enforce: 'pre',
        load(id) {
          if (id === fileURLToPath(stylesPath)) {
            return source;
          }
        },
        configResolved(config) {
          targets = config.build.cssTarget;
        }
      }
    ],
    build: {
      write: false,
      minify: false,
      cssMinify: 'lightningcss',
      ...(chrome ? { cssTarget: `chrome${chrome}` } : {}),
      rolldownOptions: { input: fileURLToPath(stylesPath) }
    }
  });
  const assets = (Array.isArray(result) ? result : [result]).flatMap((output) =>
    'output' in output ? output.output : []
  );
  const asset = assets.find((item) => item.type === 'asset' && item.fileName.endsWith('.css'));
  if (!asset) {
    throw new Error('Vite did not emit an in-memory minified stylesheet');
  }
  return { css: Buffer.from(asset.source).toString('utf8'), targets, exclude };
}

function byteSizes(css) {
  const buffer = Buffer.from(css);
  return {
    raw: buffer.length,
    gzip: gzipSync(buffer, { level: 9 }).length,
    brotli: brotliCompressSync(buffer, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT }
    }).length
  };
}

async function run(check) {
  // The in-memory build uses the same production entry without the output compaction plugin.
  const [css, tokenCss] = await Promise.all([buildProductionCss(), readFile(tokensPath, 'utf8')]);
  const sheet = postcss.parse(css);
  const fixtures = inventorySelectors(sheet);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1320, height: 940 },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      colorScheme: 'light',
      locale: 'en-US'
    });
    await page.route('**/*', (route) => route.abort());
    await page.setContent('<!doctype html><meta charset="utf-8"><title>CSS minification probe</title>');

    let sourceTrace;
    async function compare(candidate, explain = false) {
      let trace;
      if (explain) {
        sourceTrace ??= traceDeclarations(sheet);
        trace = { source: sourceTrace, output: traceDeclarations(postcss.parse(candidate)) };
      }
      const traces = trace && traceStyles(trace.source, trace.output);
      const differences = [];
      const unmatched = [];
      let quiesced = 0;
      let samples = 0;
      let values = 0;
      for (const view of views) {
        for (const register of registers) {
          const scene = { ...view, register };
          const report = await page.evaluate(compareFixtures, {
            baseline: css,
            candidate,
            tokenCss,
            scene,
            traces,
            fixtures: fixtures.filter((fixture) => fixture.register === register)
          });
          for (const difference of report.differences) {
            differences.push({
              view: view.name,
              register,
              ...(trace ? explainDifference(difference, trace) : difference)
            });
          }
          unmatched.push(...report.unmatched);
          quiesced += report.quiesced;
          samples += report.samples;
          values += report.values;
        }
      }
      if (unmatched.length) {
        throw new Error(`Unmatched selector fixtures:\n${JSON.stringify(unmatched, null, 2)}`);
      }
      return { selectors: fixtures.length, quiesced, samples, values, differences };
    }

    const identity = [];
    for (let run = 0; run < controlRuns; run++) {
      identity.push(await compare(css));
    }
    if (identity.some(({ differences }) => differences.length)) {
      throw new Error(`Identity control failed; candidate testing is invalid:\n${JSON.stringify(identity)}`);
    }
    if (check === 'identity') {
      console.log(`identity: 0 differences on each of ${controlRuns} comparisons`);
      return;
    }

    const chromiumVersion = browser.version();
    if (!check || check === 'shipped') {
      const shippedCss = await readFile(stylesPath, 'utf8');
      const shipped = { sizes: byteSizes(shippedCss), ...(await compare(shippedCss, true)) };
      if (shipped.differences.length) {
        throw new Error(`Shipped styles.css changed computed values:\n${JSON.stringify(shipped.differences)}`);
      }
      const baseline = byteSizes(css);
      if (shipped.sizes.raw >= baseline.raw) {
        throw new Error(
          `Shipped styles.css must be smaller than the unminified build (${shipped.sizes.raw} >= ${baseline.raw} bytes)`
        );
      }
      // Parse the artifacts separately so even values under inactive rules are checked.
      const originalDeclarations = declarationText(sheet);
      const shippedDeclarations = declarationText(postcss.parse(shippedCss));
      if (
        shippedDeclarations.length !== originalDeclarations.length ||
        originalDeclarations.some((declaration, index) => declaration !== shippedDeclarations[index])
      ) {
        throw new Error('Shipped styles.css changed declaration text');
      }
      if (shippedCss !== minifyWhitespace(css)) {
        throw new Error('Shipped styles.css is not the approved whitespace-only output');
      }
      if (check === 'shipped') {
        console.log('shipped: 0 differences');
      } else {
        console.log(JSON.stringify({ chromiumVersion, views, baseline, identity, shipped }, null, 2));
      }
      return;
    }

    const whitespaceCss = minifyWhitespace(css);
    const whitespace = {
      name: 'whitespace',
      sizes: byteSizes(whitespaceCss),
      ...(await compare(whitespaceCss, check === 'candidates'))
    };
    if (check === 'whitespace') {
      if (whitespace.differences.length) {
        throw new Error(`Whitespace minification changed computed values:\n${JSON.stringify(whitespace.differences)}`);
      }
      console.log('whitespace: 0 differences');
      return;
    }

    const chromiumMajor = chromiumVersion.split('.')[0];
    const candidates = [whitespace];
    for (const [name, chrome] of [
      ['lightning-vite', undefined],
      ['lightning-conservative', chromiumMajor]
    ]) {
      const minified = await minifyWithVite(css, chrome);
      const { targets, exclude } = minified;
      candidates.push({
        name,
        targets,
        exclude,
        sizes: byteSizes(minified.css),
        ...(await compare(minified.css, true))
      });
    }
    for (const candidate of candidates) {
      const classifications = { a: 0, b: 0, unclassified: 0 };
      for (const { classification } of candidate.differences) {
        classifications[classification]++;
      }
      candidate.classifications = classifications;
    }
    console.log(JSON.stringify({ chromiumVersion, views, baseline: byteSizes(css), identity, candidates }, null, 2));
  } finally {
    await browser.close();
  }
}

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--help') {
  console.log(usage);
} else if (args.length === 1 && args[0] === '--candidates') {
  await run('candidates');
} else if (
  args.length === 0 ||
  (args.length === 2 && args[0] === '--check' && ['identity', 'whitespace', 'shipped'].includes(args[1]))
) {
  await run(args[1]);
} else {
  console.error(usage);
  process.exitCode = 2;
}
