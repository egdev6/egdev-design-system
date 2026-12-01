import { useEffect, useRef, useState } from 'react';
import { COLOR_MIX_SUPPORT, PULSO_SELECTOR, toDeclarationMap } from '../packages/tokens/scripts/token-css.mjs';
import type { Register } from './register-preview';

type ColorToken = { name: string; declaration: string; canonical: string };

/** Colors from the same declaration inventory as the system artifact. */
export function parseColorTokens(source: string, register: Register = 'grafito'): ColorToken[] {
  const declarations = toDeclarationMap(
    source,
    register === 'pulso' ? { selector: PULSO_SELECTOR, conditions: [COLOR_MIX_SUPPORT] } : undefined
  );
  function resolve(name: string, path: string[] = []): string {
    if (path.includes(name)) {
      throw new Error(`Circular color reference: ${[...path, name].join(' → ')}`);
    }
    const value = declarations.get(name);
    if (value === undefined) {
      throw new Error(`Missing color reference: ${name}`);
    }
    return value.replace(/var\(\s*(--[\w-]+)\s*\)/g, (_, reference: string) => resolve(reference, [...path, name]));
  }
  return [...declarations]
    .filter(([name]) => name.startsWith('--color-') || /^--logo-red(?:-shade)?$/.test(name))
    .map(([name, declaration]) => ({ name, declaration, canonical: resolve(name) }));
}

const groups = [
  ['Brand reds', '--color-primitive-red-'],
  ['Graphite', '--color-primitive-graphite-'],
  ['Neutrals', '--color-primitive-'],
  ['Alpha colors', '--color-alpha-'],
  ['Ambient colors', '--color-ambient-'],
  ['Logo colors', '--logo-']
] as const;
const sections = [
  'Brand reds',
  'Graphite',
  'Neutrals',
  'Alpha colors',
  'Semantic roles',
  'Ambient colors',
  'Logo colors'
];
const groupFor = (name: string) => groups.find(([, prefix]) => name.startsWith(prefix))?.[0] ?? 'Semantic roles';

function previewValue(color: string): string {
  const rgb = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(color);
  return rgb
    ? `#${rgb
        .slice(1)
        .map((channel) => Number(channel).toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase()}`
    : color;
}

type TokenCardProps = { token: ColorToken; register: Register; defaultToken?: ColorToken };

function TokenCard({ token, register, defaultToken }: TokenCardProps) {
  const original = useRef<HTMLSpanElement>(null);
  const preview = useRef<HTMLSpanElement>(null);
  const [effective, setEffective] = useState<{ value: string; different: boolean }>();
  useEffect(() => {
    if (original.current && preview.current) {
      const originalColor = window.getComputedStyle(original.current).backgroundColor;
      const previewColor = window.getComputedStyle(preview.current).backgroundColor;
      setEffective({ value: previewValue(previewColor), different: originalColor !== previewColor });
    }
  }, [register, token.canonical, token.name]);
  const comparison = register === 'pulso' ? 'Pulso source' : 'original';
  return (
    <article className='eg-docs-card eg-docs-color-card' data-token={token.name} data-different={effective?.different}>
      <h3>
        <code>{token.name}</code>
      </h3>
      <p className='eg-docs-color-source'>
        {register === 'pulso' ? 'Pulso source: ' : 'Source: '}
        <code>{token.declaration}</code>
      </p>
      {register === 'pulso' && (
        <p className='eg-docs-color-source'>
          Grafito default: <code>{defaultToken?.canonical ?? 'No default'}</code>
        </p>
      )}
      <div className='eg-docs-color-pair'>
        <figure>
          <span
            ref={original}
            className='eg-docs-swatch'
            data-view='original'
            style={{ backgroundColor: token.canonical }}
          />
          <figcaption>
            <strong>{register === 'pulso' ? 'Pulso source token' : 'Original token'}</strong>
            <code>{token.canonical}</code>
          </figcaption>
        </figure>
        <figure>
          <span
            ref={preview}
            className='eg-docs-swatch'
            data-view='preview'
            style={{ backgroundColor: `var(${token.name})` }}
          />
          <figcaption>
            <strong>{register === 'pulso' ? 'Pulso preview' : 'Storybook preview'}</strong>
            <code>{effective?.value || 'Reading preview…'}</code>
          </figcaption>
        </figure>
      </div>
      <p className='eg-docs-color-comparison'>
        {effective ? `${effective.different ? 'Differs from' : 'Same as'} ${comparison}` : 'Waiting for browser values'}
      </p>
    </article>
  );
}

/** Private Storybook Docs utility; no public component or token stylesheet imports. */
export function ColorInventory({ source, register = 'grafito' }: { source: string; register?: Register }) {
  const tokens = parseColorTokens(source, register);
  const defaults = new Map(register === 'pulso' ? parseColorTokens(source).map((token) => [token.name, token]) : []);
  return (
    <>
      {sections.map((title) => (
        <section className='eg-docs-panel' key={title}>
          <h2>
            <span className='eg-docs-section-title'>{title}</span>
          </h2>
          <div className='eg-docs-grid eg-docs-color-grid'>
            {tokens
              .filter(({ name }) => groupFor(name) === title)
              .map((token) => (
                <TokenCard key={token.name} token={token} register={register} defaultToken={defaults.get(token.name)} />
              ))}
          </div>
        </section>
      ))}
    </>
  );
}
