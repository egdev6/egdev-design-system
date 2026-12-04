import { createHash } from 'node:crypto';
import { render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { beats, buildProductionCss, declared, findEmitted } from '../../test/css-output';
import { Logo } from './Logo';
import { markArtwork, wordmarkArtwork } from './logo-artwork';
import type { LogoProps, LogoSize } from './types';
import { useLogo } from './useLogo';

const sizes: [LogoSize, string][] = [
  ['sm', 'h-9'],
  ['md', 'h-10'],
  ['lg', 'h-11']
];

const inks = {
  light: 'fill-(--logo-red)',
  shade: 'fill-(--logo-red-shade)',
  name: 'fill-primitive-white'
} as const;

/**
 * Provenance of the artwork data (docs/components/logo/v0.2/revision.md): SHA-256 of a shape list's `data` strings
 * joined by a newline, in file order. The mark polygons are the v0.1 copy; the wordmark paths are derived from the
 * v0.1 paths by the v0.2 rewrite (relative commands, one decimal).
 */
const MARK_POINTS_SHA256 = 'e24c4ef108f66476b36428e91800eebfc9a05ff07f3db3ab439ab45c395522f8';
const WORDMARK_PATHS_SHA256 = '412f2fca27217d78231cd20be0dd8784e70f211ca7120d35ff7f8a307b9fb293';

function dataHash(shapes: readonly { readonly data: string }[]) {
  return createHash('sha256')
    .update(shapes.map((shape) => shape.data).join('\n'))
    .digest('hex');
}

function root(container: HTMLElement) {
  const logo = container.querySelector('.eg-logo');
  if (!logo) {
    throw new Error('Missing eg-logo root');
  }
  return logo;
}

function artwork(container: HTMLElement) {
  const svg = root(container).querySelector('svg');
  if (!svg) {
    throw new Error('Missing logo artwork');
  }
  return svg;
}

describe('Logo', () => {
  it('renders a named image "egdev" with the 32 px wordmark by default (LG-01)', () => {
    const { container } = render(<Logo />);
    const image = screen.getByRole('img', { name: 'egdev' });
    expect(image).toBe(root(container));
    expect(image.tagName).toBe('SPAN');
    expect(image).toHaveAttribute('aria-label', 'egdev');
    expect(image).toHaveClass('eg-logo', 'h-10');
    expect(artwork(container)).toHaveAttribute('viewBox', wordmarkArtwork.viewBox);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('draws the V4 isotype polygons with the two token inks for the mark variant (LG-02)', () => {
    const { container } = render(<Logo variant='mark' />);
    const svg = artwork(container);
    expect(svg).toHaveAttribute('viewBox', '0 0 638.45 612.37');
    const polygons = [...svg.querySelectorAll('polygon')];
    expect(polygons).toHaveLength(markArtwork.shapes.length);
    expect(svg.querySelectorAll('path')).toHaveLength(0);
    markArtwork.shapes.forEach((shape, index) => {
      expect(polygons[index]).toHaveAttribute('points', shape.data);
      expect(polygons[index]?.getAttribute('class')).toBe(inks[shape.ink]);
    });
    const used = new Set(polygons.map((polygon) => polygon.getAttribute('class')));
    expect([...used].sort()).toEqual([inks.light, inks.shade].sort());
  });

  it('draws the wordmark paths with the red faces and the white name (LG-06)', () => {
    const { container } = render(<Logo variant='wordmark' />);
    const svg = artwork(container);
    expect(svg).toHaveAttribute('viewBox', '0 0 653 258');
    const paths = [...svg.querySelectorAll('path')];
    expect(paths).toHaveLength(wordmarkArtwork.shapes.length);
    wordmarkArtwork.shapes.forEach((shape, index) => {
      expect(paths[index]).toHaveAttribute('d', shape.data);
      expect(paths[index]?.getAttribute('class')).toBe(inks[shape.ink]);
    });
    expect(paths.filter((path) => path.getAttribute('class') === inks.name)).toHaveLength(1);
    // The artwork carries only token ink classes: no inline fills, strokes or styles.
    for (const shape of svg.querySelectorAll('path, polygon')) {
      expect(shape).not.toHaveAttribute('fill');
      expect(shape).not.toHaveAttribute('style');
    }
  });

  it('pins the artwork data: the mark polygons as copied, the wordmark paths as derived in v0.2 (LG-02, LG-06)', () => {
    expect(markArtwork.shapes.map((shape) => shape.ink)).toEqual([
      'light',
      'shade',
      'light',
      'shade',
      'light',
      'light',
      'light'
    ]);
    expect(markArtwork.shapes[0]?.data).toBe(
      '415.52 185.14 415.52 231.18 350.31 197.81 350.31 315.25 638.45 466.95 638.45 297.64 415.52 185.14'
    );
    expect(wordmarkArtwork.shapes.map((shape) => [shape.kind, shape.ink])).toEqual([
      ['path', 'name'],
      ['path', 'light'],
      ['path', 'shade'],
      ['path', 'light'],
      ['path', 'shade'],
      ['path', 'light'],
      ['path', 'light'],
      ['path', 'light']
    ]);
    expect(dataHash(markArtwork.shapes)).toBe(MARK_POINTS_SHA256);
    expect(wordmarkArtwork.shapes[0]?.data.startsWith('M381.6 89.9c.7.1 1.4.5 2 1.2')).toBe(true);
    expect(wordmarkArtwork.shapes[0]?.data.endsWith('m2.7-8.2c.1-.2.2-.3.1-.3-.5.5-.7.7-.5.8l.4-.5z')).toBe(true);
    expect(wordmarkArtwork.shapes[7]?.data).toBe('M230.1 100.3l-24-11.3v-22l24 11.2v22.1z');
    expect(dataHash(wordmarkArtwork.shapes)).toBe(WORDMARK_PATHS_SHA256);
  });

  it('writes every wordmark path with relative commands and the shortest one-decimal numbers (LG-06)', () => {
    for (const shape of wordmarkArtwork.shapes) {
      const d = shape.data;
      // One absolute move opens the path. Every later command is relative, and `z` closes.
      expect(d.startsWith('M')).toBe(true);
      expect(d.slice(1)).toMatch(/^[mlhvcz\d. -]*$/);
      // Numbers follow the SVG grammar: a second dot, or a sign, starts the next number.
      const numbers = d.match(/-?(?:\d+\.\d*|\.\d+|\d+)/g) ?? [];
      expect(numbers.length).toBeGreaterThanOrEqual(2);
      for (const value of numbers) {
        // At most one decimal, no trailing zero and no `0` before the dot.
        expect(value).toMatch(/^(?:0|-?(?:[1-9]\d*|(?:[1-9]\d*)?\.[1-9]))$/);
      }
      // Separators only where needed: never next to a command letter, before a minus or between a decimal and `.n`.
      expect(d).not.toMatch(/ [-a-z]|[A-Za-z] |\.\d \./);
    }
  });

  it.each(sizes)(
    'resolves the %s preset to %s on the root, the artwork following its ratio (LG-03)',
    (size, utility) => {
      const { result } = renderHook(() => useLogo({ size }));
      const classes = result.current.rootProps.className.split(' ');
      expect(classes).toContain(utility);
      for (const [, other] of sizes.filter(([candidate]) => candidate !== size)) {
        expect(classes).not.toContain(other);
      }
      expect(result.current.artworkClassName.split(' ')).toEqual(expect.arrayContaining(['block', 'h-full', 'w-auto']));
    }
  );

  it('applies the brand-artwork root recipe without Material paint', () => {
    const { container } = render(<Logo />);
    const logo = root(container);
    expect(logo).toHaveClass('inline-block', 'shrink-0', 'leading-none', 'rounded-sm');
    expect(logo.className).not.toMatch(/\b(bg|border|shadow|text)-/);
  });

  it('renders a named native link that Tab focuses with the focus ring (LG-04)', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <>
        <button type='button'>Before</button>
        <Logo href='/' label='egdev, home' />
      </>
    );
    const link = screen.getByRole('link', { name: 'egdev, home' });
    expect(link).toBe(root(container));
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', '/');
    expect(link).toHaveClass('focus-visible:outline-none', 'focus-visible:shadow-focus');
    expect(link).not.toHaveAttribute('role');
    expect(screen.queryByRole('img')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Before' }));
    await user.tab();
    expect(link).toHaveFocus();
  });

  it('forwards native anchor events and attributes in link mode', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(<Logo href='/home' target='_self' rel='home' data-source='topbar' onClick={onClick} />);
    const link = screen.getByRole('link', { name: 'egdev' });
    expect(link).toHaveAttribute('target', '_self');
    expect(link).toHaveAttribute('rel', 'home');
    expect(link).toHaveAttribute('data-source', 'topbar');
    link.focus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is not focusable in image mode and has no own state', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <>
        <Logo />
        <button type='button'>After</button>
      </>
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    const logo = root(container);
    expect(logo).not.toHaveAttribute('tabindex');
    expect(logo).not.toHaveAttribute('data-state');
    expect(logo).not.toHaveClass('focus-visible:shadow-focus');
  });

  it('always hides the artwork so each mode exposes exactly one name (LG-05)', () => {
    for (const element of [<Logo key='image' />, <Logo key='link' href='/' label='egdev, home' />]) {
      const { container, unmount } = render(element);
      const svg = artwork(container);
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).toHaveAttribute('focusable', 'false');
      expect(svg.querySelector('title')).toBeNull();
      expect(root(container)).toHaveTextContent('');
      expect(screen.getAllByRole(element.props.href ? 'link' : 'img')).toHaveLength(1);
      unmount();
    }
  });

  it.each([
    ['empty', ''],
    ['whitespace-only', '   ']
  ])('falls back to the egdev name when the label is %s', (_case, label) => {
    render(<Logo label={label} />);
    expect(screen.getByRole('img', { name: 'egdev' })).toBeInTheDocument();
  });

  it('keeps eg-logo and merges layout className last on the root only (LG-07)', () => {
    const { container } = render(<Logo size='lg' className='ms-2 self-center consumer-logo' />);
    const logo = root(container);
    expect(logo).toHaveClass('eg-logo', 'h-11', 'ms-2', 'self-center', 'consumer-logo');
    expect(logo.className.split(' ').at(-1)).toBe('consumer-logo');
    expect(artwork(container).getAttribute('class')).not.toMatch(/ms-2|consumer-logo/);
  });

  it('forwards native span attributes in image mode (LG-07)', () => {
    const { container } = render(<Logo id='brand' title='egdev' lang='en' data-source='footer' />);
    const logo = root(container);
    expect(logo).toHaveAttribute('id', 'brand');
    expect(logo).toHaveAttribute('title', 'egdev');
    expect(logo).toHaveAttribute('lang', 'en');
    expect(logo).toHaveAttribute('data-source', 'footer');
  });

  it('keeps component-owned naming and content against unsupported JavaScript prop spreads', () => {
    const image = {
      role: 'presentation',
      'aria-label': 'Injected',
      'aria-labelledby': 'other',
      'aria-hidden': true,
      children: 'Injected',
      dangerouslySetInnerHTML: { __html: '<b>Injected</b>' }
    };
    const { container: imageContainer } = render(<Logo {...image} label='egdev' />);
    const imageRoot = root(imageContainer);
    expect(imageRoot).toHaveAttribute('role', 'img');
    expect(imageRoot).toHaveAttribute('aria-label', 'egdev');
    expect(imageRoot).not.toHaveAttribute('aria-labelledby');
    expect(imageRoot).not.toHaveAttribute('aria-hidden');
    expect(imageRoot).toHaveTextContent('');
    expect(imageRoot.querySelector('svg')).not.toBeNull();
    const link = {
      'aria-label': 'Injected',
      'aria-labelledby': 'other',
      children: 'Injected',
      dangerouslySetInnerHTML: { __html: '<b>Injected</b>' }
    };
    const { container: linkContainer } = render(<Logo {...link} href='/' label='egdev, home' />);
    const linkRoot = root(linkContainer);
    expect(linkRoot).toHaveAttribute('aria-label', 'egdev, home');
    expect(linkRoot).not.toHaveAttribute('aria-labelledby');
    expect(linkRoot).toHaveTextContent('');
    expect(linkRoot.querySelector('svg')).not.toBeNull();
  });

  it('derives the mode and name in the hook and never leaks own props to the DOM', () => {
    const { result } = renderHook(() =>
      useLogo({ href: '/', label: 'egdev, home', variant: 'mark', size: 'sm', id: 'home' })
    );
    expect(result.current.href).toBe('/');
    expect(result.current.artwork).toBe(markArtwork);
    expect(result.current.rootProps).toMatchObject({ id: 'home', href: '/', 'aria-label': 'egdev, home' });
    expect(result.current.rootProps).not.toHaveProperty('role');
    for (const prop of ['label', 'size', 'variant']) {
      expect(result.current.rootProps).not.toHaveProperty(prop);
    }
    const { result: image } = renderHook(() => useLogo({}));
    expect(image.current.href).toBeUndefined();
    expect(image.current.artwork).toBe(wordmarkArtwork);
    expect(image.current.rootProps).toMatchObject({ role: 'img', 'aria-label': 'egdev' });
    expect(image.current.rootProps).not.toHaveProperty('href');
    expect(image.current.shapes.map((shape) => shape.className)).toEqual(
      wordmarkArtwork.shapes.map((shape) => inks[shape.ink])
    );
  });
});

describe('Logo types (LG-07)', () => {
  it('accepts native attributes per mode and rejects contract-owned props across both branches', () => {
    const link: LogoProps = { href: '/', target: '_blank', rel: 'noopener', label: 'egdev, home' };
    const image: LogoProps = { variant: 'mark', size: 'lg', title: 'egdev', lang: 'en' };
    // @ts-expect-error The artwork is component-owned: no children.
    const children: LogoProps = { children: 'egdev' };
    // @ts-expect-error The image role is component-owned.
    const role: LogoProps = { role: 'presentation' };
    // @ts-expect-error The image role is component-owned, also with an explicit absent href.
    const roleImage: LogoProps = { href: undefined, role: 'presentation' };
    // @ts-expect-error The accessible name comes from label.
    const ariaLabel: LogoProps = { 'aria-label': 'egdev' };
    // @ts-expect-error The link name comes from label, not aria-labelledby.
    const labelledBy: LogoProps = { href: '/', 'aria-labelledby': 'brand' };
    // @ts-expect-error The image cannot be hidden from assistive technology.
    const hidden: LogoProps = { 'aria-hidden': true };
    // @ts-expect-error Anchor attributes require href.
    const target: LogoProps = { target: '_blank' };
    // @ts-expect-error Anchor attributes require href, also with an explicit absent href.
    const targetImage: LogoProps = { href: undefined, target: '_blank' };
    // @ts-expect-error Logo has no public ref API (D8).
    const ref: LogoProps = { ref: null };
    // @ts-expect-error Router links wrap an unlinked Logo; there is no asChild (D4).
    const asChild: LogoProps = { href: '/', asChild: true };
    // @ts-expect-error Heights are presets only.
    const numeric: LogoProps = { size: 32 };
    // @ts-expect-error Only the mark and wordmark artwork exist.
    const icon: LogoProps = { variant: 'icon' };
    const rejected = [children, role, roleImage, ariaLabel, labelledBy, hidden, target, targetImage, ref, asChild];
    expect([link, image, ...rejected, numeric, icon]).toHaveLength(14);
  });
});

// #553. Forced colors drops box-shadow and this recipe removes the outline, so the focus ring alone left no
// indicator. A system-color outline stands in for it behind `forced-colors:`, and only on the link root, the one
// focusable part.
describe('Logo forced-colors focus (#553)', () => {
  const focus = {
    style: 'forced-colors:focus-visible:outline-solid',
    width: 'forced-colors:focus-visible:outline-(length:--focus-width)',
    offset: 'forced-colors:focus-visible:outline-offset-(--focus-offset)',
    color: 'forced-colors:focus-visible:outline-[color:Highlight]'
  } as const;
  const indicator = Object.values(focus);
  const normalOutline = (element: Element) =>
    [...element.classList].filter((name) => /(?:^|[:\]])-?outline-/.test(name) && !name.startsWith('forced-colors:'));

  it('draws a system-color outline on the link root and on nothing that is not a link', () => {
    const { rerender } = render(<Logo href='#home' />);
    expect(screen.getByRole('link', { name: 'egdev' })).toHaveClass(...indicator);
    rerender(<Logo />);
    const image = screen.getByRole('img', { name: 'egdev' });
    for (const name of indicator) {
      expect(image).not.toHaveClass(name);
    }
  });

  it('adds no normal-mode outline utility: the ring stays the only focus paint', () => {
    render(<Logo href='#home' />);
    const link = screen.getByRole('link', { name: 'egdev' });
    expect(link).toHaveClass('focus-visible:outline-none', 'focus-visible:shadow-focus');
    expect(normalOutline(link)).toEqual(['focus-visible:outline-none']);
  });

  describe('production stylesheet', () => {
    let css = '';
    // No literal timeout: this file imports the css-output helper, so vitest.setup.ts gives it the heavy budget.
    beforeAll(async () => {
      css = await buildProductionCss();
    });

    it('emits the utilities inside forced colors only, on the focused element', () => {
      for (const [selector, candidate, property, value] of [
        ['&:focus-visible', focus.style, 'outline-style', /^solid$/],
        ['&:focus-visible', focus.width, 'outline-width', /^var\(--focus-width\)$/],
        ['&:focus-visible', focus.offset, 'outline-offset', /^var\(--focus-offset\)$/],
        ['&:focus-visible', focus.color, 'outline-color', /^highlight$/i]
      ] as const) {
        const emitted = findEmitted(css, candidate);
        expect(emitted, `Missing compiled production rule ${candidate}`).toBeDefined();
        expect(emitted?.selector, candidate).toBe(selector);
        expect(emitted?.conditions, candidate).toEqual(['@media(forced-colors:active)']);
        expect(declared(emitted?.declarations ?? '', property), candidate).toMatch(value);
      }
    });

    it('out-ranks the outline removal and leaves the normal-mode ring unconditional', () => {
      for (const [winner, loser] of [
        [focus.style, 'focus-visible:outline-none'],
        [focus.width, 'focus-visible:outline-none'],
        [focus.style, focus.width]
      ] as const) {
        expect(beats(css, winner, loser), `${winner} over ${loser}`).toBe(true);
        // Negative control: the ranking helper must also say no.
        expect(beats(css, loser, winner), `${loser} over ${winner}`).toBe(false);
      }
      for (const [candidate, declaration] of [
        ['focus-visible:outline-none', 'outline-style: none'],
        ['focus-visible:shadow-focus', '--color-focus-ring']
      ] as const) {
        const emitted = findEmitted(css, candidate);
        expect(emitted?.conditions, candidate).toEqual([]);
        expect(emitted?.declarations, candidate).toContain(declaration);
      }
    });
  });
});
