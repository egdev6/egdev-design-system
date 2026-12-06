import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { IconName as PublicIconName, IconProps as PublicIconProps } from '../../index';
import { Icon } from './Icon';
import { Directions, Gallery } from './Icon.stories';
import { type IconGlyph, iconPaths } from './icon-paths';
import type { IconName, IconSize } from './types';
import { useIcon } from './useIcon';

const sectionGlyphNames = ['layout-grid', 'palette', 'keyboard', 'refresh-cw'] as const;
const panelGlyphNames = ['panel-left-close', 'panel-left-open'] as const;
const passiveGlyphNames = [...sectionGlyphNames, ...panelGlyphNames] as const;
const expectedNames = [
  'github',
  'youtube',
  'twitch',
  'x',
  'linkedin',
  'instagram',
  'tiktok',
  'discord',
  'search',
  'arrow-left',
  'arrow-right',
  'arrow-up-right',
  'arrow-down',
  'play',
  'users',
  'menu',
  'radio',
  'terminal',
  'hammer',
  'compass',
  'alert',
  'close',
  'user',
  'bookmark',
  'bell',
  'settings',
  'log-out',
  'chevron-down',
  'calendar',
  'inbox',
  'lightbulb',
  'shuffle',
  'pause',
  'pencil',
  'send',
  'grip',
  'upload',
  'flask',
  'plug',
  'bot',
  'trash',
  'copy',
  'check',
  'minus',
  'plus',
  'circle-alert',
  'circle-check',
  'info',
  'download',
  'external-link',
  ...sectionGlyphNames,
  ...panelGlyphNames
] as const satisfies readonly PublicIconName[];
const names = Object.keys(iconPaths) as IconName[];
const sizes: [IconSize, string][] = [
  ['sm', 'size-4'],
  ['md', 'size-(--icon-size)'],
  ['lg', 'size-7']
];
const glyphElements = new Set(['path', 'circle', 'rect', 'line', 'polyline', 'polygon']);
const newGlyphs = [
  {
    name: 'arrow-left',
    label: 'Go back',
    paths: ['M19 12h-14', 'm12 5-7 7 7 7']
  },
  {
    name: 'download',
    label: 'Download',
    paths: ['M12 15V3', 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm7 10 5 5 5-5']
  },
  {
    name: 'external-link',
    label: 'Open external link',
    paths: ['M15 3h6v6', 'M10 14 21 3', 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6']
  }
] as const;

// The exact strings S9/L5 quotes for the icon Quorb uses: a shared frame-and-divider path, then the chevron.
const panelGlyphs = [
  { name: 'panel-left-close', paths: ['M3 4h18v16H3zM9 4v16', 'm15 10-2 2 2 2'] },
  { name: 'panel-left-open', paths: ['M3 4h18v16H3zM9 4v16', 'm13 10 2 2-2 2'] }
] as const;

const brandGlyphs = [
  { name: 'twitch', label: 'Twitch', path: 'M21 2H3v16h5v4l4-4h5l4-4V2zm-10 9V7m5 4V7' },
  {
    name: 'tiktok',
    label: 'TikTok',
    path: 'M11.5 3H16C16.5 5.8 18.3 7.3 21.5 7.6V11.5C19.5 11.4 17.6 10.7 16 9.5V15.5C16 19 13 22 9.25 22 5.5 22 2.5 19.2 2.5 15.5 2.5 11.9 5.2 9.2 8.5 9V12.8C7.2 13 6.25 14 6.25 15.5 6.25 17 7.4 18.2 8.9 18.2 10.4 18.2 11.5 17 11.5 15.5Z'
  },
  {
    name: 'discord',
    label: 'Discord',
    path: 'M8.5 6.5 7.5 4.5C5.7 4.8 4.5 5.4 3.8 6.4 2.8 8.4 2.25 11.4 2.25 16.3 3.4 17.6 5.05 18.6 6.9 19L8.25 16.8C10.6 17.5 13.4 17.5 15.75 16.8L17.1 19C18.95 18.6 20.6 17.6 21.75 16.3 21.75 11.4 21.2 8.4 20.2 6.4 19.5 5.4 18.3 4.8 16.5 4.5L15.5 6.5C13.25 5.9 10.75 5.9 8.5 6.5ZM8.75 11.5V13M15.25 11.5V13'
  }
] as const;

const svgOf = (container: HTMLElement) => {
  const svg = container.querySelector('svg.eg-icon');
  if (!svg) {
    throw new Error('Icon must render an svg root with the eg-icon marker');
  }
  return svg;
};

// Keep the full ordered tuples readable at one element per snapshot line.
const serializeGlyph = (glyph: IconGlyph | undefined) =>
  glyph?.map(([tag, attrs]) => JSON.stringify([tag, Object.fromEntries(Object.entries(attrs).sort())])).join('\n');

describe('Icon glyph set', () => {
  it('ships exactly 56 unique names through the public type and glyph set', () => {
    expect(expectedNames).toHaveLength(56);
    expect(new Set(expectedNames).size).toBe(56);
    expect(names).toHaveLength(56);
    expect(new Set(names).size).toBe(56);
    expect([...names].sort()).toEqual([...expectedNames].sort());
    expect(names).not.toContain('external');
    expectTypeOf<PublicIconName>().toEqualTypeOf<(typeof expectedNames)[number]>();
    expectTypeOf<PublicIconProps['name']>().toEqualTypeOf<PublicIconName>();
    const arrow: PublicIconName = 'arrow-left';
    const props: PublicIconProps = { name: arrow };
    expect(props.name).toBe('arrow-left');
  });

  it.each(['ltr', 'rtl'] as const)('keeps both arrows physical and untransformed in %s', (dir) => {
    const { container } = render(
      <div dir={dir}>
        <Icon name='arrow-left' />
        <Icon name='arrow-right' />
      </div>
    );
    const icons = [...container.querySelectorAll('svg.eg-icon')];
    expect(icons).toHaveLength(2);
    expect(icons.map((svg) => [...svg.children].map((child) => [child.tagName, child.getAttribute('d')]))).toEqual([
      [
        ['path', 'M19 12h-14'],
        ['path', 'm12 5-7 7 7 7']
      ],
      [
        ['path', 'M5 12h14'],
        ['path', 'm12 5 7 7-7 7']
      ]
    ]);
    for (const svg of icons) {
      expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
      expect(svg).toHaveAttribute('stroke-linecap', 'round');
      expect(svg).toHaveAttribute('stroke-linejoin', 'round');
      expect(svg).toHaveClass('eg-icon', 'stroke-current', 'stroke-(length:--icon-stroke)', 'fill-none');
      expect(svg).not.toHaveAttribute('transform');
      expect(svg).not.toHaveAttribute('style');
      for (const child of svg.children) {
        expect(child).not.toHaveAttribute('transform');
      }
    }
  });

  it('replaces left and right paths without replacing the decorative svg root', () => {
    const { container, rerender } = render(<Icon name='arrow-left' />);
    const original = svgOf(container);
    rerender(<Icon name='arrow-right' />);
    expect(svgOf(container)).toBe(original);
    expect([...original.querySelectorAll('path')].map((path) => path.getAttribute('d'))).toEqual([
      'M5 12h14',
      'm12 5 7 7-7 7'
    ]);
    rerender(<Icon name='arrow-left' />);
    expect(svgOf(container)).toBe(original);
    expect([...original.querySelectorAll('path')].map((path) => path.getAttribute('d'))).toEqual([
      'M19 12h-14',
      'm12 5-7 7 7 7'
    ]);
  });

  it.each(names)('renders %s as a 24x24 viewBox svg with its own glyph elements', (name) => {
    const { container } = render(<Icon name={name} />);
    const svg = svgOf(container);
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
    const children = [...svg.children];
    expect(children).toHaveLength(iconPaths[name].length);
    children.forEach((child, index) => {
      const [element, attributes] = iconPaths[name][index] ?? [];
      expect(child.tagName).toBe(element);
      expect(glyphElements.has(child.tagName)).toBe(true);
      for (const [attribute, value] of Object.entries(attributes ?? {})) {
        expect(child.getAttribute(attribute), `${name} ${element} ${attribute}`).toBe(value);
      }
    });
  });

  it('keeps verbatim Lucide geometry for the added marks', () => {
    const d = (name: IconName) =>
      [...svgOf(render(<Icon name={name} />).container).querySelectorAll('path')].map((path) => path.getAttribute('d'));
    expect(d('check')).toEqual(['M20 6 9 17l-5-5']);
    expect(d('minus')).toEqual(['M5 12h14']);
    expect(d('plus')).toEqual(['M5 12h14', 'M12 5v14']);
  });

  // Expected elements come from the decoded @preview SVGs in the pinned Lucide source maps.
  it('matches the Lucide 1.55.0 layout-grid preview geometry', () => {
    expect(serializeGlyph(iconPaths['layout-grid'])).toMatchInlineSnapshot(`
      "["rect",{"height":"7","rx":"1","width":"7","x":"3","y":"3"}]
      ["rect",{"height":"7","rx":"1","width":"7","x":"14","y":"3"}]
      ["rect",{"height":"7","rx":"1","width":"7","x":"14","y":"14"}]
      ["rect",{"height":"7","rx":"1","width":"7","x":"3","y":"14"}]"
    `);
  });

  it('matches the Lucide 1.55.0 palette preview geometry', () => {
    expect(serializeGlyph(iconPaths.palette)).toMatchInlineSnapshot(`
      "["path",{"d":"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"}]
      ["circle",{"cx":"13.5","cy":"6.5","fill":"currentColor","r":".5"}]
      ["circle",{"cx":"17.5","cy":"10.5","fill":"currentColor","r":".5"}]
      ["circle",{"cx":"6.5","cy":"12.5","fill":"currentColor","r":".5"}]
      ["circle",{"cx":"8.5","cy":"7.5","fill":"currentColor","r":".5"}]"
    `);
  });

  it('matches the Lucide 1.55.0 keyboard preview geometry', () => {
    expect(serializeGlyph(iconPaths.keyboard)).toMatchInlineSnapshot(`
      "["path",{"d":"M10 8h.01"}]
      ["path",{"d":"M12 12h.01"}]
      ["path",{"d":"M14 8h.01"}]
      ["path",{"d":"M16 12h.01"}]
      ["path",{"d":"M18 8h.01"}]
      ["path",{"d":"M6 8h.01"}]
      ["path",{"d":"M7 16h10"}]
      ["path",{"d":"M8 12h.01"}]
      ["rect",{"height":"16","rx":"2","width":"20","x":"2","y":"4"}]"
    `);
  });

  it('matches the Lucide 1.55.0 refresh-cw preview geometry', () => {
    expect(serializeGlyph(iconPaths['refresh-cw'])).toMatchInlineSnapshot(`
      "["path",{"d":"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"}]
      ["path",{"d":"M21 3v5h-5"}]
      ["path",{"d":"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"}]
      ["path",{"d":"M8 16H3v5"}]"
    `);
  });

  it.each(passiveGlyphNames)('keeps %s passive across labels, presets and fills', (name) => {
    expect(names).toContain(name);
    const { container, rerender } = render(<Icon name={name} />);
    const svg = svgOf(container);
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
    expect(svg).toHaveClass('fill-none', 'size-(--icon-size)', 'stroke-current');
    expect(container.querySelector('span')).toBeNull();

    rerender(<Icon name={name} label='' size='sm' />);
    expect(svgOf(container)).toBe(svg);
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
    expect(svg).toHaveClass('fill-none', 'size-4');
    expect(container.querySelector('span')).toBeNull();

    rerender(
      <button type='button'>
        <Icon name={name} label='Section glyph' size='lg' filled={true} />
      </button>
    );
    expect(screen.getByRole('button', { name: 'Section glyph' })).toBeInTheDocument();
    const labelled = svgOf(container);
    expect(labelled).toHaveAttribute('aria-hidden', 'true');
    expect(labelled).toHaveAttribute('focusable', 'false');
    expect(labelled).toHaveClass('fill-current', 'size-7', 'stroke-current');
    expect(labelled).not.toHaveClass('fill-none');
  });

  it.each(panelGlyphs)('draws $name from the Quorb paths quoted by S9, as stroked paths only', ({ name, paths }) => {
    const { container } = render(<Icon name={name} />);
    const svg = svgOf(container);
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
    expect([...svg.children].map((child) => [child.tagName, child.getAttribute('d')])).toEqual(
      paths.map((path) => ['path', path])
    );
    for (const child of svg.children) {
      expect([...child.attributes].map((attribute) => attribute.name)).toEqual(['d']);
    }
    expect(svg).toHaveClass('fill-none', 'stroke-current', 'size-(--icon-size)');
    expect(svg).not.toHaveAttribute('transform');
  });

  it('swaps the panel glyphs on the same svg root, changing only the chevron', () => {
    const { container, rerender } = render(<Icon name='panel-left-close' />);
    const svg = svgOf(container);
    const paths = () => [...svg.querySelectorAll('path')].map((path) => path.getAttribute('d'));
    expect(paths()).toEqual(panelGlyphs[0].paths);
    rerender(<Icon name='panel-left-open' />);
    expect(svgOf(container)).toBe(svg);
    expect(paths()).toEqual(panelGlyphs[1].paths);
    expect(panelGlyphs[0].paths[0]).toBe(panelGlyphs[1].paths[0]);
    expect(panelGlyphs[0].paths[1]).not.toBe(panelGlyphs[1].paths[1]);
    rerender(<Icon name='panel-left-close' />);
    expect(svgOf(container)).toBe(svg);
    expect(paths()).toEqual(panelGlyphs[0].paths);
  });

  it.each(['ltr', 'rtl'] as const)('keeps the panel glyphs physical and untransformed in %s', (dir) => {
    const { container } = render(
      <div dir={dir}>
        <Icon name='panel-left-close' />
        <Icon name='panel-left-open' />
      </div>
    );
    const icons = [...container.querySelectorAll('svg.eg-icon')];
    expect(icons.map((svg) => [...svg.querySelectorAll('path')].map((path) => path.getAttribute('d')))).toEqual(
      panelGlyphs.map(({ paths }) => [...paths])
    );
    for (const svg of icons) {
      expect(svg).not.toHaveAttribute('transform');
      expect(svg).not.toHaveAttribute('style');
      for (const child of svg.children) {
        expect(child).not.toHaveAttribute('transform');
      }
    }
  });

  it('swaps search and palette on the same unfilled svg and preserves the four child fills', () => {
    expect(names).toContain('palette');
    const { container, rerender } = render(<Icon name='search' />);
    const svg = svgOf(container);
    const search = svg.innerHTML;
    rerender(<Icon name='palette' />);
    expect(svgOf(container)).toBe(svg);
    expect(svg).toHaveClass('fill-none');
    expect(svg).not.toHaveAttribute('fill');
    const dots = [...svg.querySelectorAll('circle')];
    expect(dots).toHaveLength(4);
    for (const dot of dots) {
      expect(dot).toHaveAttribute('fill', 'currentColor');
    }
    rerender(<Icon name='search' />);
    expect(svgOf(container)).toBe(svg);
    expect(svg.innerHTML).toBe(search);
  });

  it('rejects unknown names and the unapproved external alias at the type level', () => {
    // @ts-expect-error The glyph set is closed; there is no runtime fallback glyph.
    const unknown = <Icon name='unknown-glyph' />;
    // @ts-expect-error The approved public name is external-link, never external.
    const external = <Icon name='external' />;
    expect(unknown).toBeTruthy();
    expect(external).toBeTruthy();
  });

  it.each(newGlyphs)('renders $name with source geometry and both accessibility modes', ({ name, label, paths }) => {
    const { container, rerender } = render(
      <button type='button'>
        <Icon name={name} />
      </button>
    );
    const svg = svgOf(container);
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
    expect(svg).toHaveAttribute('stroke-linecap', 'round');
    expect(svg).toHaveAttribute('stroke-linejoin', 'round');
    expect(svg).toHaveClass('stroke-current', 'fill-none', 'size-(--icon-size)');
    expect(svg).not.toHaveAttribute('stroke');
    expect(svg.querySelector('title')).toBeNull();
    expect([...svg.children].map((child) => [child.tagName, child.getAttribute('d')])).toEqual(
      paths.map((path) => ['path', path])
    );
    expect(container.querySelector('span')).toBeNull();

    rerender(
      <button type='button'>
        <Icon name={name} label='' />
      </button>
    );
    expect(svgOf(container)).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('span')).toBeNull();

    rerender(
      <button type='button'>
        <Icon name={name} label={label} />
      </button>
    );
    expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    expect(screen.getAllByText(label)).toHaveLength(1);
    expect(svgOf(container)).toHaveAttribute('aria-hidden', 'true');
    expect(svgOf(container)).toHaveAttribute('focusable', 'false');
  });

  it.each(brandGlyphs)('renders $name with the shared stroke and both accessibility modes', ({ name, label, path }) => {
    const profile = (glyphLabel?: string) => (
      <button type='button' aria-label={glyphLabel ? undefined : 'Open profile'}>
        <Icon name={name} label={glyphLabel} />
      </button>
    );
    const { container, rerender } = render(profile());
    const hiddenSvg = () => {
      const svg = svgOf(container);
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).toHaveAttribute('focusable', 'false');
      expect(svg).not.toHaveAttribute('role');
      expect(svg.querySelector('title')).toBeNull();
      return svg;
    };

    const svg = hiddenSvg();
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
    expect(svg).toHaveAttribute('stroke-linecap', 'round');
    expect(svg).toHaveAttribute('stroke-linejoin', 'round');
    expect(svg).toHaveClass('stroke-current', 'stroke-(length:--icon-stroke)', 'fill-none', 'size-(--icon-size)');
    expect(svg.children).toHaveLength(1);
    expect(svg.firstElementChild?.tagName).toBe('path');
    expect(svg.firstElementChild?.getAttributeNames()).toEqual(['d']);
    expect(svg.firstElementChild).toHaveAttribute('d', path);
    expect(screen.getByRole('button', { name: 'Open profile' })).toBeInTheDocument();
    expect(screen.queryByText(label)).not.toBeInTheDocument();

    rerender(profile(''));
    expect(hiddenSvg()).toBe(svg);
    expect(screen.getByRole('button', { name: 'Open profile' })).toBeInTheDocument();
    expect(screen.queryByText(label)).not.toBeInTheDocument();

    rerender(profile(label));
    hiddenSvg();
    expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    expect(screen.getAllByText(label)).toHaveLength(1);
  });

  it('switches the two new glyphs without replacing the svg root', () => {
    const { container, rerender } = render(<Icon name='download' />);
    const original = svgOf(container);
    rerender(<Icon name='external-link' />);
    expect(svgOf(container) === original).toBe(true);
    expect([...original.querySelectorAll('path')].map((path) => path.getAttribute('d'))).toEqual(newGlyphs[2].paths);
    rerender(<Icon name='download' />);
    expect(svgOf(container) === original).toBe(true);
    expect([...original.querySelectorAll('path')].map((path) => path.getAttribute('d'))).toEqual(newGlyphs[1].paths);
  });

  it('shows the new glyphs in the gallery alongside existing icons', () => {
    if (!Gallery.render) {
      throw new Error('Gallery must have a render function');
    }
    const content = Gallery.render({ name: 'search' }, {} as Parameters<typeof Gallery.render>[1]);
    const { container } = render(<>{content}</>);
    expect(container.querySelectorAll('svg.eg-icon')).toHaveLength(56);
    for (const name of expectedNames) {
      const card = screen.getByText(name).parentElement;
      expect(card?.querySelector('svg.eg-icon')).toBeInTheDocument();
    }
  });

  it('shows both physical arrows at each preset in the Directions story', () => {
    if (!Directions.render) {
      throw new Error('Directions must have a render function');
    }
    const content = Directions.render({ name: 'arrow-left' }, {} as Parameters<typeof Directions.render>[1]);
    const { container } = render(<>{content}</>);
    for (const dir of ['ltr', 'rtl']) {
      const icons = [...container.querySelectorAll(`[dir="${dir}"] svg.eg-icon`)];
      expect(icons).toHaveLength(6);
      for (const [index, utility] of ['size-4', 'size-(--icon-size)', 'size-7'].entries()) {
        const left = icons[index * 2];
        const right = icons[index * 2 + 1];
        expect(left).toHaveClass(utility);
        expect(right).toHaveClass(utility);
        expect([...(left?.querySelectorAll('path') ?? [])].map((path) => path.getAttribute('d'))).toEqual([
          'M19 12h-14',
          'm12 5-7 7 7 7'
        ]);
        expect([...(right?.querySelectorAll('path') ?? [])].map((path) => path.getAttribute('d'))).toEqual([
          'M5 12h14',
          'm12 5 7 7-7 7'
        ]);
      }
    }
  });

  it('swaps glyph paths on rerender while keeping the same root element', () => {
    const { container, rerender } = render(<Icon name='search' />);
    const before = svgOf(container);
    rerender(<Icon name='close' />);
    const after = svgOf(container);
    expect(after === before).toBe(true);
    expect([...after.querySelectorAll('path')].map((path) => path.getAttribute('d'))).toEqual([
      'M18 6 6 18',
      'm6 6 12 12'
    ]);
    expect(after.querySelector('circle')).toBeNull();
  });
});

describe('Icon appearance', () => {
  it('defaults to a 16px stroke-only glyph with round geometry inheriting currentColor', () => {
    const { container } = render(<Icon name='radio' />);
    const svg = svgOf(container);
    expect(svg).toHaveClass(
      'eg-icon',
      'inline-block',
      'shrink-0',
      'align-middle',
      'stroke-current',
      'stroke-(length:--icon-stroke)',
      'size-(--icon-size)',
      'fill-none'
    );
    expect(svg).not.toHaveClass('fill-current');
    expect(svg).toHaveAttribute('stroke-linecap', 'round');
    expect(svg).toHaveAttribute('stroke-linejoin', 'round');
    for (const attribute of ['width', 'height', 'fill', 'stroke', 'stroke-width', 'style', 'data-state']) {
      expect(svg).not.toHaveAttribute(attribute);
    }
  });

  it.each(sizes)('maps size %s to the %s preset', (size, utility) => {
    const { result } = renderHook(() => useIcon({ name: 'radio', size }));
    const classes = result.current.svgProps.className.split(' ');
    expect(classes).toContain(utility);
    expect(classes.filter((name) => name.startsWith('size-'))).toEqual([utility]);
  });

  it('fills the glyph with currentColor when filled, keeping the stroke', () => {
    const { container } = render(<Icon name='play' filled={true} size='lg' />);
    const svg = svgOf(container);
    expect(svg).toHaveClass('fill-current', 'stroke-current', 'size-7');
    expect(svg).not.toHaveClass('fill-none');
    expect(svg).not.toHaveAttribute('filled');
  });

  it('lets supported size, color and layout utilities win while keeping the public marker', () => {
    const { container } = render(<Icon name='arrow-right' size='lg' className='size-3.5 text-fg-brand-default mt-1' />);
    const svg = svgOf(container);
    expect(svg).toHaveClass('eg-icon', 'size-3.5', 'text-fg-brand-default', 'mt-1');
    expect(svg).not.toHaveClass('size-7');
    const classes = (svg.getAttribute('class') ?? '').split(' ');
    expect(classes.filter((name) => name.startsWith('size-'))).toEqual(['size-3.5']);
  });
});

describe('Icon accessibility', () => {
  it('keeps a decorative left arrow out of tab order and a named button named once', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <>
        <button type='button'>Before</button>
        <Icon name='arrow-left' />
        <button type='button'>
          Back
          <Icon name='arrow-left' label='' />
        </button>
        <button type='button'>After</button>
      </>
    );
    const icons = [...container.querySelectorAll('svg.eg-icon')];
    expect(icons).toHaveLength(2);
    for (const svg of icons) {
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).toHaveAttribute('focusable', 'false');
      expect(svg).not.toHaveAttribute('role');
      expect(svg.querySelector('title')).toBeNull();
    }
    expect(screen.getAllByRole('button', { name: 'Back' })).toHaveLength(1);
    expect(container.querySelector('span')).toBeNull();
    for (const name of ['Before', 'Back', 'After']) {
      await user.tab();
      expect(screen.getByRole('button', { name })).toHaveFocus();
    }
  });

  it('is decorative by default: hidden, not focusable and without a name or role', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <>
        <button type='button'>Before</button>
        <Icon name='search' />
        <button type='button'>After</button>
      </>
    );
    const svg = svgOf(container);
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
    for (const attribute of ['role', 'aria-label', 'aria-labelledby', 'tabindex']) {
      expect(svg).not.toHaveAttribute(attribute);
    }
    expect(svg.querySelector('title')).toBeNull();
    expect(container.querySelectorAll('span')).toHaveLength(0);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('names an informative icon through AccessibleIcon without a manual role or title', () => {
    const { container } = render(
      <button type='button'>
        <Icon name='search' label='Search' />
      </button>
    );
    expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument();
    expect(screen.getAllByText('Search')).toHaveLength(1);
    const svg = svgOf(container);
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
    expect(svg).toHaveClass('eg-icon', 'size-(--icon-size)');
    expect(svg).not.toHaveAttribute('role');
    expect(svg).not.toHaveAttribute('label');
    expect(svg.querySelector('title')).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('treats an empty label as absent and stays decorative', () => {
    const { container } = render(
      <button type='button'>
        <Icon name='search' label='' />
        Find
      </button>
    );
    expect(screen.getByRole('button', { name: 'Find' })).toBeInTheDocument();
    expect(container.querySelectorAll('span')).toHaveLength(0);
    expect(svgOf(container)).toHaveAttribute('aria-hidden', 'true');
  });

  it('reports the decorative or labelled mode from the hook', () => {
    expect(renderHook(() => useIcon({ name: 'bell' })).result.current.label).toBeUndefined();
    expect(renderHook(() => useIcon({ name: 'bell', label: '' })).result.current.label).toBeUndefined();
    expect(renderHook(() => useIcon({ name: 'bell', label: 'Notifications' })).result.current.label).toBe(
      'Notifications'
    );
  });
});

describe('Icon native attributes', () => {
  it('forwards compatible svg attributes', () => {
    const { container } = render(
      <>
        <p id='icon-hint'>Opens the search dialog</p>
        <Icon
          name='search'
          id='consumer-icon'
          data-source='consumer'
          aria-describedby='icon-hint'
          style={{ verticalAlign: 'text-bottom' }}
        />
      </>
    );
    const svg = svgOf(container);
    expect(svg).toHaveAttribute('id', 'consumer-icon');
    expect(svg).toHaveAttribute('data-source', 'consumer');
    expect(svg).toHaveAttribute('aria-describedby', 'icon-hint');
    expect(svg).toHaveStyle({ verticalAlign: 'text-bottom' });
  });

  it('keeps geometry, paint and naming invariants against unsupported JavaScript spreads', () => {
    const unsupported = {
      children: 'Not permitted',
      dangerouslySetInnerHTML: { __html: '<circle r="12" />' },
      viewBox: '0 0 48 48',
      role: 'img',
      'aria-hidden': false,
      'aria-label': 'Wrong label',
      'aria-labelledby': 'other',
      focusable: 'true',
      fill: 'red',
      stroke: 'blue',
      strokeWidth: 4,
      width: 64,
      height: 64,
      strokeLinecap: 'square' as const,
      asChild: true,
      ref: () => {
        throw new Error('A public ref must not be attached');
      }
    };
    const { container } = render(<Icon name='minus' {...unsupported} />);
    const svg = svgOf(container);
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
    expect(svg).toHaveAttribute('stroke-linecap', 'round');
    for (const attribute of [
      'role',
      'aria-label',
      'aria-labelledby',
      'fill',
      'stroke',
      'stroke-width',
      'width',
      'height',
      'aschild'
    ]) {
      expect(svg).not.toHaveAttribute(attribute);
    }
    expect([...svg.children].map((child) => child.tagName)).toEqual(['path']);
    expect(svg.textContent).toBe('');
  });
});

describe('Icon file contract', () => {
  it('keeps the six mandatory files plus the spec-named path module and no stylesheet', () => {
    const files = readdirSync(import.meta.dirname).sort();
    expect(files).toEqual([
      'Icon.stories.tsx',
      'Icon.test.tsx',
      'Icon.tsx',
      'icon-paths.ts',
      'index.ts',
      'types.ts',
      'useIcon.ts'
    ]);
  });

  it('keeps the path module as data with provenance and out of the public barrel', () => {
    const paths = readFileSync(resolve(import.meta.dirname, 'icon-paths.ts'), 'utf8');
    expect(paths).toMatch(/Lucide/);
    expect(paths).toMatch(/ISC/);
    expect(paths).toMatch(/Quorb/);
    expect(paths).toContain(
      '25 Foundation glyphs + 26 Lucide additions + 3 derived glyphs + 2 Quorb panel glyphs = 56.'
    );
    expect(paths).toContain('`tiktok` and `discord` are derived');
    expect(paths).not.toMatch(/from 'react'|<[a-z]+[\s/>]/);
    const barrel = readFileSync(resolve(import.meta.dirname, 'index.ts'), 'utf8');
    expect(barrel).not.toMatch(/icon-paths|iconPaths|iconVariants/);
  });
});
