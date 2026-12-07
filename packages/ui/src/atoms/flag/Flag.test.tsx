import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { FlagCode, FlagProps } from '../..';
import * as ui from '../..';
import { buildProductionCss, declared, findEmitted } from '../../test/css-output';

function publicFlag() {
  expect(ui.Flag).toBeTypeOf('function');
  return ui.Flag;
}

describe('Flag', () => {
  const artwork = [
    { code: 'es', paths: ['M0 0h60v40H0z', 'M0 10h60v20H0z'], inks: 2 },
    {
      code: 'gb',
      paths: [
        'M0 0h60v40H0z',
        'M0 0h8l52 35v5h-8L0 5z M60 0h-8L0 35v5h8L60 5z',
        'M0 2l30 20v3L0 5z M60 38 30 18v-3l30 20z M53 0h4L30 18v-3z M7 40H3l27-18v3z',
        'M24 0h12v13h24v14H36v13H24V27H0V13h24z',
        'M26 0h8v16h26v8H34v16h-8V24H0v-8h26z'
      ],
      inks: 3
    }
  ] as const;

  it.each(artwork)('draws $code as a fixed-size, decorative 3:2 SVG (FL-01–03)', ({ code, paths, inks }) => {
    const Flag = publicFlag();
    const { container } = render(<Flag code={code} />);
    const root = container.querySelector('.eg-flag');
    expect(root?.tagName).toBe('SPAN');
    expect(root).toHaveAttribute('aria-hidden', 'true');
    expect(root).not.toHaveAttribute('tabindex');
    expect(root).not.toHaveAttribute('code');
    expect(root).toHaveClass(
      'w-3.5',
      'aspect-3/2',
      'shrink-0',
      'overflow-hidden',
      'forced-colors:outline-[color:CanvasText]'
    );
    const svg = root?.querySelector('svg');
    expect(svg).toHaveAttribute('viewBox', '0 0 60 40');
    expect(svg).toHaveAttribute('focusable', 'false');
    expect(svg).toHaveClass('block', 'w-full', 'forced-colors:forced-color-adjust-none');
    const shapes = Array.from(svg?.querySelectorAll('path') ?? []);
    expect(shapes.map((path) => path.getAttribute('d'))).toEqual(paths);
    const fills = shapes.map((path) => path.getAttribute('fill'));
    for (const fill of fills) {
      expect(fill).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(new Set(fills).size).toBe(inks);
    expect(root?.textContent).toBe('');
    expect(root?.querySelector('title, image')).toBeNull();
    expect(container.querySelector('[style]')).toBeNull();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it.each(['en-GB', 'ES', '__proto__', undefined])('omits unsupported artwork for %s (FL-01)', (code) => {
    const Flag = publicFlag();
    // Unchecked JavaScript callers can supply inputs outside the TypeScript union.
    const { container } = render(<Flag code={code as FlagCode} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('only accepts the required country-code union, with no presentational overrides (FL-04)', () => {
    publicFlag();
    expectTypeOf<FlagProps>().toEqualTypeOf<{ code: 'es' | 'gb' }>();
    expectTypeOf<FlagCode>().toEqualTypeOf<'es' | 'gb'>();
  });

  it('keeps the language links named and focusable without adding tab stops (FL-02)', async () => {
    const Flag = publicFlag();
    const user = userEvent.setup();
    render(
      <ui.LanguageSwitcher
        label='Language'
        hideLabel={true}
        items={[
          { href: '#english', lang: 'en', label: 'English', icon: <Flag code='gb' />, 'aria-current': 'true' },
          { href: '#spanish', lang: 'en', hrefLang: 'es', label: 'Spanish', icon: <Flag code='es' /> }
        ]}
      />
    );
    const group = screen.getByRole('group', { name: 'Language' });
    const english = within(group).getByRole('link', { name: 'English', current: true });
    const spanish = within(group).getByRole('link', { name: 'Spanish' });
    expect(english).toHaveAttribute('hreflang', 'en');
    expect(spanish).toHaveAttribute('hreflang', 'es');
    expect(spanish).not.toHaveAttribute('aria-current');
    for (const [link, label] of [
      [english, 'English'],
      [spanish, 'Spanish']
    ] as const) {
      expect(link).toHaveAttribute('lang', 'en');
      expect(within(link).getByText(label)).toHaveClass('sr-only');
      const flag = link.querySelector('.eg-flag');
      expect(flag).toHaveAttribute('aria-hidden', 'true');
      expect(flag?.parentElement).toHaveClass('size-3.5');
      expect(link.querySelectorAll('svg')).toHaveLength(1);
    }
    expect(within(group).queryByRole('img')).not.toBeInTheDocument();
    await user.tab();
    expect(english).toHaveFocus();
    await user.tab();
    expect(spanish).toHaveFocus();
  });

  it('emits the token frame and local forced-colors utilities in the production stylesheet (FL-03)', async () => {
    const css = await buildProductionCss();
    for (const [candidate, property, value, forced] of [
      ['w-3.5', 'width', /^calc\(var\(--space-1\)\s*\*\s*3\.5\)$/, false],
      ['aspect-3/2', 'aspect-ratio', /^3\s*\/\s*2$/, false],
      ['rounded-[calc(var(--radius-sm)/2)]', 'border-radius', /^calc\(var\(--radius-sm\)\s*\/\s*2\)$/, false],
      ['outline-(length:--border-width)', 'outline-width', /^var\(--border-width\)$/, false],
      [
        'outline-(color:--color-border-hairline-strong)',
        'outline-color',
        /^var\(--color-border-hairline-strong\)$/,
        false
      ],
      ['forced-colors:outline-[color:CanvasText]', 'outline-color', /^canvastext$/i, true],
      ['forced-colors:forced-color-adjust-none', 'forced-color-adjust', /^none$/, true]
    ] as const) {
      const emitted = findEmitted(css, candidate);
      expect(emitted, candidate).toBeDefined();
      expect(declared(emitted?.declarations ?? '', property), candidate).toMatch(value);
      expect(emitted?.conditions, candidate).toEqual(forced ? ['@media(forced-colors:active)'] : []);
    }
  });
});
