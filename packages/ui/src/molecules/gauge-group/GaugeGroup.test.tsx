import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import { Pressable } from '../../primitives/pressable';
import { GaugeGroup, type GaugeGroupItems, type GaugeGroupProps, type GaugeGroupSize } from './index';

const readings: GaugeGroupItems = [
  { label: 'Session', value: 42.5, state: 'warning', stateText: 'Review' },
  { label: 'Weekly', value: 101 }
];
const threeReadings: GaugeGroupItems = [readings[0], { label: 'Daily', value: 40 }, readings[1]];

function declarations(element: Element | null, property: string): string[] {
  return [...(element?.classList ?? [])].filter((className) => className.startsWith(`[${property}:`));
}

describe('GaugeGroup', () => {
  it('renders independent named meters and a visible ordered list without aggregate semantics', () => {
    const { container } = render(<GaugeGroup label='Usage' items={readings} />);
    const group = screen.getByRole('group', { name: 'Usage' });
    const list = within(group).getByRole('list');
    expect(list).toBeVisible();
    expect(list).not.toHaveClass('sr-only');
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Outer');
    expect(rows[1]).toHaveTextContent('Inner');
    expect(within(group).getByRole('meter', { name: 'Session' })).toHaveAttribute('aria-valuenow', '42.5');
    expect(within(group).getByRole('meter', { name: 'Session' })).toHaveAccessibleDescription('Review');
    expect(within(group).getByRole('meter', { name: 'Weekly' })).toHaveAttribute('aria-valuetext', '100 / 100');
    expect(group).not.toHaveAttribute('aria-valuenow');
    expect(group).not.toHaveAttribute('aria-live');
    expect(container.querySelectorAll('.eg-gauge-arc')).toHaveLength(2);
  });

  it('labels one independent outermost reading Single', () => {
    const { container } = render(<GaugeGroup label='Usage' items={[readings[0]]} center='42' />);
    const group = screen.getByRole('group', { name: 'Usage' });
    const list = within(group).getByRole('list');
    const row = within(list).getByRole('listitem');
    expect(within(row).getByText('Single')).toBeVisible();
    const meter = within(group).getByRole('meter', { name: 'Session' });
    expect(within(row).getByRole('meter')).toBe(meter);
    expect(meter).toHaveAttribute('aria-valuenow', '42.5');
    expect(meter).toHaveAccessibleDescription('Review');
    expect(container.querySelectorAll('.eg-gauge-arc')).toHaveLength(1);
    expect(container.querySelector('.eg-gauge-group-slot')).toHaveClass('[--eg-gauge-group-slot-inset:var(--space-0)]');
    expect(container.querySelector('.eg-gauge-group-center')).toHaveClass(
      '[--eg-gauge-group-center-inset:var(--space-1)]'
    );
  });

  it('hides the list visually without dropping any reading or description', () => {
    const items: GaugeGroupItems = [readings[0], readings[1], { label: 'Daily', value: NaN }];
    const { rerender } = render(<GaugeGroup label='Usage' items={items} />);
    const group = screen.getByRole('group', { name: 'Usage' });
    const list = within(group).getByRole('list');
    const cueId = within(list).getByRole('meter', { name: 'Session' }).getAttribute('aria-describedby');

    rerender(<GaugeGroup label='Usage' items={items} hideList={true} />);
    expect(within(group).getByRole('list')).toBe(list);
    expect(list).toHaveClass('sr-only');
    expect(list).not.toHaveAttribute('hidden');
    expect(list).not.toHaveAttribute('aria-hidden');
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    const session = within(rows[0] as HTMLElement).getByRole('meter', { name: 'Session' });
    expect(session).toHaveAttribute('aria-valuemin', '0');
    expect(session).toHaveAttribute('aria-valuemax', '100');
    expect(session).toHaveAttribute('aria-valuenow', '42.5');
    expect(session).toHaveAttribute('aria-valuetext', '42.5 / 100');
    expect(session).toHaveAttribute('aria-describedby', cueId);
    expect(session).toHaveAccessibleDescription('Review');
    const weekly = within(rows[1] as HTMLElement).getByRole('meter', { name: 'Weekly' });
    expect(weekly).toHaveAttribute('aria-valuenow', '100');
    expect(weekly).not.toHaveAccessibleDescription();
    expect(rows[2]).toHaveTextContent('InnerDailyData unavailable');
    expect(within(group).getAllByRole('meter')).toEqual([session, weekly]);
    expect(within(group).queryByRole('progressbar')).not.toBeInTheDocument();
    expect(group).not.toHaveAttribute('aria-valuenow');
    expect(group).not.toHaveAttribute('hidelist');

    rerender(<GaugeGroup label='Usage' items={items} hideList={false} />);
    expect(within(group).getByRole('list')).toBe(list);
    expect(list).not.toHaveClass('sr-only');
    expect(session).toHaveAccessibleDescription('Review');
  });

  it('keeps unavailable slots and independently recovers them with stable descriptions', () => {
    const { container, rerender } = render(<GaugeGroup label='Usage' items={readings} center='OK' />);
    const id = screen.getByRole('meter', { name: 'Session' }).getAttribute('aria-describedby');
    const missing: GaugeGroupItems = [{ ...readings[0], value: NaN }, readings[1]];
    rerender(<GaugeGroup label='Usage' items={missing} center='OK' />);
    expect(screen.queryByRole('meter', { name: 'Session' })).not.toBeInTheDocument();
    expect(screen.getByText('Data unavailable')).toBeVisible();
    expect(container.querySelectorAll('.eg-gauge-group-slot')).toHaveLength(1);
    expect(screen.getByRole('meter', { name: 'Weekly' })).toHaveAttribute('aria-valuenow', '100');
    rerender(<GaugeGroup label='Usage' items={readings} center='OK' />);
    expect(screen.getByRole('meter', { name: 'Session' })).toHaveAttribute('aria-describedby', id);
    const allMissing: GaugeGroupItems = [
      { label: 'Session', value: Infinity },
      { label: 'Weekly', value: -Infinity }
    ];
    rerender(<GaugeGroup label='Usage' items={allMissing} center='OK' />);
    expect(screen.queryAllByRole('meter')).toHaveLength(0);
    expect(container.querySelectorAll('.eg-gauge-arc')).toHaveLength(0);
    expect(container.querySelector('.eg-gauge-group-center')).toBeNull();
    expect(screen.getAllByText('Data unavailable')).toHaveLength(2);
  });

  it('retains three radial positions when a middle value is unavailable', () => {
    const items: GaugeGroupItems = [readings[0], { label: 'Offline', value: NaN }, readings[1]];
    const { container } = render(<GaugeGroup label='Usage' items={items} />);
    const rows = screen.getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining('Outer'),
      expect.stringContaining('Middle'),
      expect.stringContaining('Inner')
    ]);
    const slots = container.querySelectorAll('.eg-gauge-group-slot');
    expect(slots).toHaveLength(2);
    expect(slots[1]?.className).toContain('--eg-gauge-group-slot-inset');
    expect(slots[0]?.className).not.toBe(slots[1]?.className);
  });

  it.each([
    [-1, 0],
    [0, 0],
    [42.5, 42.5],
    [100, 100],
    [101, 100]
  ])('clamps %s to %s without changing its peer', (value, expected) => {
    const items: GaugeGroupItems = [
      { label: 'First', value },
      { label: 'Second', value: 25 }
    ];
    const { container } = render(<GaugeGroup label='Usage' items={items} />);
    expect(screen.getByRole('meter', { name: 'First' })).toHaveAttribute('aria-valuenow', String(expected));
    expect(screen.getByRole('meter', { name: 'First' })).toHaveAttribute('aria-valuetext', `${expected} / 100`);
    expect(screen.getByRole('meter', { name: 'Second' })).toHaveAttribute('aria-valuenow', '25');
    expect((container.querySelector('.eg-gauge-arc') as HTMLElement).style.getPropertyValue('--eg-gauge-value')).toBe(
      String(expected)
    );
  });

  it.each(['normal', 'warning', 'critical', 'muted'] as const)(
    'associates %s text with its own meter only',
    (state) => {
      const items: GaugeGroupItems = [
        { label: 'First', value: 20, state, stateText: 'Condition' },
        { label: 'Second', value: 20 }
      ];
      render(<GaugeGroup label='Usage' items={items} />);
      expect(screen.getByRole('meter', { name: 'First' })).toHaveAccessibleDescription('Condition');
      expect(screen.getByRole('meter', { name: 'Second' })).not.toHaveAccessibleDescription();
      expect(screen.getByText('Condition').parentElement?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
      expect(screen.getByRole('meter', { name: 'First' })).not.toHaveAttribute('aria-disabled');
    }
  );

  it.each([
    { size: 'md', hideList: false },
    { size: 32, hideList: true }
  ] as const)('paints only the chosen normal arcs in a compact $size diagram', ({ size, hideList }) => {
    const props = { label: 'Usage', size, density: 'compact', hideList, center: '42' } as const;
    const items = [
      { label: 'Session', value: 42.5 },
      { label: 'Daily', value: 40, valueText: '40 of 100 used', state: 'normal' },
      { label: 'Weekly', value: 25 }
    ] as const satisfies GaugeGroupItems;
    const { container, rerender } = render(<GaugeGroup {...props} items={items} />);
    const group = screen.getByRole('group', { name: 'Usage' });
    const list = within(group).getByRole('list');
    const listMarkup = list.outerHTML;
    const baseline = container.innerHTML;
    const arcs = group.querySelectorAll<HTMLElement>('.eg-gauge-arc');
    const uncoloredPeer = arcs.item(2).outerHTML;
    const diagram = arcs.item(0).parentElement?.parentElement;
    const diagramRoot = diagram?.cloneNode();
    const slotClasses = () => [...group.querySelectorAll('.eg-gauge-group-slot')].map((slot) => slot.className);
    const uncoloredSlotClasses = slotClasses();

    const colored: GaugeGroupItems = [{ ...items[0], color: '#12ABef' }, { ...items[1], color: '#000000' }, items[2]];
    rerender(<GaugeGroup {...props} items={colored} />);
    expect([...group.querySelectorAll('[style*="--eg-gauge-ring-color"]')]).toEqual([arcs.item(0), arcs.item(1)]);
    for (const [index, color] of ['#12abef', '#000000'].entries()) {
      const arc = arcs.item(index);
      expect(arc.style.getPropertyValue('--eg-gauge-ring-color')).toBe(color);
      expect(arc.style).toHaveLength(2);
      expect(declarations(arc, '--eg-gauge-fill')).toEqual(['[--eg-gauge-fill:var(--eg-gauge-ring-color)]']);
      expect(arc).toHaveClass('rounded-full', '[--eg-gauge-track:--alpha(var(--color-fg-default)/10%)]');
    }
    expect([...arcs].map((arc) => arc.style.getPropertyValue('--eg-gauge-value'))).toEqual(['42.5', '40', '25']);
    expect(arcs.item(2).outerHTML).toBe(uncoloredPeer);
    expect(diagram?.cloneNode().isEqualNode(diagramRoot ?? null)).toBe(true);
    expect(slotClasses()).toEqual(uncoloredSlotClasses);
    expect(group.querySelector('[color]')).toBeNull();
    expect(list.outerHTML).toBe(listMarkup);
    expect(list.classList.contains('sr-only')).toBe(hideList);
    expect(within(list).getByRole('meter', { name: 'Session' })).toHaveAttribute('aria-valuenow', '42.5');
    expect(within(list).getByRole('meter', { name: 'Daily' })).toHaveAttribute('aria-valuetext', '40 of 100 used');
    expect(within(list).getByText('Middle')).toBeInTheDocument();

    rerender(<GaugeGroup {...props} items={items} />);
    expect(container.innerHTML).toBe(baseline);
  });

  it.each(['warning', 'critical', 'muted'] as const)('keeps %s treatment and cues over color', (state) => {
    const reading = { label: 'Session', value: 42, state, stateText: 'Review session' };
    const { container, rerender } = render(<GaugeGroup label='Usage' items={[reading]} />);
    const baseline = container.innerHTML;

    rerender(<GaugeGroup label='Usage' items={[{ ...reading, state: 'normal', color: '#12ABef' }]} />);
    expect(container.querySelector<HTMLElement>('.eg-gauge-arc')?.style.getPropertyValue('--eg-gauge-ring-color')).toBe(
      '#12abef'
    );

    rerender(<GaugeGroup label='Usage' items={[{ ...reading, color: '#12ABef' }]} />);
    expect(container.innerHTML).toBe(baseline);
    expect(screen.getByRole('meter', { name: 'Session' })).toHaveAccessibleDescription('Review session');
  });

  it.each([
    ['empty', ''],
    ['shorthand', '#123'],
    ['with alpha', '#12345678'],
    ['missing the hash', '123456'],
    ['non-hexadecimal', '#12gh56'],
    ['a named color', 'red'],
    ['a CSS color function', 'rgb(20 30 40)'],
    ['a CSS variable', 'var(--color-fg-brand-default)'],
    ['a gradient', 'linear-gradient(red, blue)'],
    ['with leading whitespace', ' #123456'],
    ['with a trailing newline', '#123456\n'],
    ['not a string', 123456]
  ])('restores uncolored markup without warnings when a ring color is %s', (_case, color) => {
    const reading = { label: 'Session', value: 42 };
    const { container, rerender } = render(<GaugeGroup label='Usage' items={[reading]} />);
    const baseline = container.innerHTML;
    rerender(<GaugeGroup label='Usage' items={[{ ...reading, color: '#ABCDEF' }]} />);
    const warn = vi.spyOn(console, 'warn');
    const error = vi.spyOn(console, 'error');
    try {
      // A caller outside TypeScript can also supply a non-string value.
      rerender(<GaugeGroup label='Usage' items={[{ ...reading, color: color as string }]} />);
      expect(container.innerHTML).toBe(baseline);
      expect(warn).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
      error.mockRestore();
    }
  });

  it('leaves unavailable readings unpainted with their original fallback', () => {
    const missing = { label: 'Offline', value: NaN };
    const { container, rerender } = render(<GaugeGroup label='Usage' items={[missing, readings[1]]} />);
    const baseline = container.innerHTML;
    rerender(<GaugeGroup label='Usage' items={[{ ...missing, color: '#12ABef' }, readings[1]]} />);
    expect(container.innerHTML).toBe(baseline);
    expect(screen.getByText('Data unavailable')).toBeVisible();
    expect(screen.queryByRole('meter', { name: 'Offline' })).not.toBeInTheDocument();
    expect(container.querySelectorAll('.eg-gauge-arc')).toHaveLength(1);
  });

  it('protects the root, merges layout and retains only root external descriptions', () => {
    const hostile = {
      role: 'button',
      tabIndex: 0,
      'aria-hidden': true,
      'aria-live': 'assertive',
      'aria-valuenow': 2,
      style: { color: 'red' }
    };
    const { container } = render(
      <>
        <p id='external'>Context</p>
        <GaugeGroup
          {...hostile}
          label='Usage'
          items={readings}
          aria-describedby='external external'
          className='mt-2 mt-4'
        />
      </>
    );
    const group = screen.getByRole('group', { name: 'Usage' });
    expect(group).toHaveAccessibleDescription('Context');
    expect(group).toHaveAttribute('aria-describedby', 'external');
    expect(group).toHaveClass('eg-gauge-group', 'mt-4');
    expect(group).not.toHaveClass('mt-2');
    expect(group).not.toHaveAttribute('tabindex');
    expect(group).not.toHaveAttribute('aria-live');
    expect(group).not.toHaveAttribute('style');
    expect(container.querySelectorAll('button, a, input, [tabindex]')).toHaveLength(0);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByRole('meter', { name: 'Weekly' })).not.toHaveAccessibleDescription();
  });

  it('keeps tuple and root public type boundaries', () => {
    expectTypeOf<{ label: string; items: GaugeGroupItems }>().toExtend<GaugeGroupProps>();
    expectTypeOf<GaugeGroupItems['length']>().toEqualTypeOf<1 | 2 | 3>();
    expectTypeOf<GaugeGroupItems[number]['color']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<GaugeGroupProps['size']>().toEqualTypeOf<GaugeGroupSize | number | undefined>();
    expectTypeOf<GaugeGroupProps['density']>().toEqualTypeOf<'default' | 'compact' | undefined>();
    expectTypeOf<GaugeGroupProps['hideList']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<{ label: string; value: number; state: 'warning' }>().not.toExtend<GaugeGroupItems[number]>();
    expectTypeOf<
      Extract<
        keyof GaugeGroupProps,
        'ref' | 'asChild' | 'children' | 'role' | 'style' | 'onClick' | 'centerScale' | 'centerSize'
      >
    >().toEqualTypeOf<never>();
  });

  it.each(['md', 32] as const)('renders identical markup for omitted and explicit default density at %s', (size) => {
    const props = { label: 'Usage', items: threeReadings, size, center: '42' };
    const { container, rerender } = render(<GaugeGroup {...props} />);
    const implicit = container.innerHTML;

    rerender(<GaugeGroup {...props} density='default' />);
    expect(screen.getByRole('group', { name: 'Usage' })).not.toHaveAttribute('density');
    expect(container.innerHTML).toBe(implicit);
  });

  describe.each([
    { size: 'sm', diameter: 'var(--space-14)', stroke: 'var(--space-1)' },
    { size: 'md', diameter: 'var(--space-20)', stroke: 'var(--space-1)' },
    { size: 'lg', diameter: 'var(--space-24)', stroke: 'var(--space-1)' },
    { size: 64.5, diameter: 'var(--eg-gauge-group-size)', stroke: 'calc(var(--eg-gauge-group-size)/14)' }
  ] as const)('compact geometry at $size', ({ size, diameter, stroke }) => {
    const readingCounts = [
      { count: 1, items: [readings[0]] },
      { count: 2, items: readings },
      { count: 3, items: threeReadings }
    ] satisfies { count: 1 | 2 | 3; items: GaugeGroupItems }[];

    it.each(readingCounts)('fits $count readings and their clear center', ({ count, items }) => {
      const { container } = render(
        <GaugeGroup label='Usage' items={items} size={size} density='compact' center='42' />
      );
      const frame = container.querySelector<HTMLElement>('[aria-hidden="true"]');
      expect(frame).toHaveClass(`w-[${diameter}]`, `h-[${diameter}]`, `[--eg-gauge-stroke:${stroke}]`);
      if (typeof size === 'number') {
        expect(frame?.style.getPropertyValue('--eg-gauge-group-size')).toBe(`${size}px`);
        expect(frame?.style).toHaveLength(1);
      } else {
        expect(frame).not.toHaveAttribute('style');
      }

      const slots = container.querySelectorAll('.eg-gauge-group-slot');
      expect([...slots].map((slot) => declarations(slot, '--eg-gauge-group-slot-inset'))).toEqual(
        [
          ['[--eg-gauge-group-slot-inset:var(--space-0)]'],
          ['[--eg-gauge-group-slot-inset:calc(var(--eg-gauge-stroke)*1.5)]'],
          ['[--eg-gauge-group-slot-inset:calc(var(--eg-gauge-stroke)*3)]']
        ].slice(0, count)
      );
      const centerInsets = {
        1: typeof size === 'number' ? 'var(--eg-gauge-stroke)' : 'var(--space-1)',
        2: 'calc(var(--eg-gauge-stroke)*2.5)',
        3: 'calc(var(--eg-gauge-stroke)*4)'
      };
      expect(declarations(container.querySelector('.eg-gauge-group-center'), '--eg-gauge-group-center-inset')).toEqual([
        `[--eg-gauge-group-center-inset:${centerInsets[count]}]`
      ]);
    });
  });

  it('keeps compact geometry and the accessible readings when the list is visually hidden', () => {
    const props = { label: 'Usage', items: threeReadings, size: 32, density: 'compact', center: '42' } as const;
    const { container, rerender } = render(<GaugeGroup {...props} />);
    const list = screen.getByRole('list');
    const meters = within(list).getAllByRole('meter');
    const center = container.querySelector('.eg-gauge-group-center');
    const centerInset = '[--eg-gauge-group-center-inset:calc(var(--eg-gauge-stroke)*4)]';
    const diagram = () => container.querySelector('[aria-hidden="true"]')?.outerHTML;
    const before = diagram();
    expect(list).not.toHaveClass('sr-only');
    expect(center).toHaveClass(centerInset);

    rerender(<GaugeGroup {...props} hideList={true} />);
    expect(screen.getByRole('group', { name: 'Usage' })).not.toHaveAttribute('density');
    expect(screen.getByRole('list')).toBe(list);
    expect(list).toHaveClass('sr-only');
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(within(list).getAllByRole('meter')).toEqual(meters);
    expect(within(list).getByRole('meter', { name: 'Session' })).toHaveAccessibleDescription('Review');
    expect(within(list).getByRole('meter', { name: 'Daily' })).toHaveAttribute('aria-valuenow', '40');
    expect(within(list).getByRole('meter', { name: 'Weekly' })).toHaveAttribute('aria-valuetext', '100 / 100');
    expect(diagram()).toBe(before);
    expect(center).toHaveTextContent('42');
  });

  it.each([
    ['sm', '14'],
    ['md', '20'],
    ['lg', '24']
  ] as const)('uses the %s diameter and stable three-slot geometry', (size, token) => {
    const items: GaugeGroupItems = [readings[0], { label: 'Daily', value: 40 }, readings[1]];
    const { container } = render(<GaugeGroup label='Usage' items={items} size={size} center='42' />);
    const frame = container.querySelector('[aria-hidden="true"]');
    expect(frame).toHaveClass(`w-[var(--space-${token})]`, `h-[var(--space-${token})]`);
    expect(frame).toHaveClass('[--eg-gauge-stroke:var(--space-1)]');
    expect(frame).not.toHaveAttribute('style');
    const slots = container.querySelectorAll('.eg-gauge-group-slot');
    expect(slots).toHaveLength(3);
    expect(slots[0]?.className).toContain('[--eg-gauge-group-slot-inset:var(--space-0)]');
    expect(slots[1]?.className).toContain('[--eg-gauge-group-slot-inset:calc(var(--space-1)+var(--space-1))]');
    expect(slots[2]?.className).toContain('[--eg-gauge-group-slot-inset:calc((var(--space-1)+var(--space-1))*2)]');
    expect(container.querySelector('.eg-gauge-group-center')).toHaveClass(
      '[--eg-gauge-group-center-inset:var(--space-5)]'
    );
  });

  it.each([0.5, 32, 64.5, 80, 1000])('preserves finite positive diameter %s without a cap', (size) => {
    const { container } = render(<GaugeGroup label='Usage' items={readings} size={size} />);
    const frame = container.querySelector<HTMLDivElement>('[aria-hidden="true"]');
    expect(frame).toHaveClass('w-[var(--eg-gauge-group-size)]', 'h-[var(--eg-gauge-group-size)]');
    expect(frame?.style.getPropertyValue('--eg-gauge-group-size')).toBe(`${size}px`);
    expect(frame?.style).toHaveLength(1);
    expect(screen.getByRole('meter', { name: 'Session' })).toHaveAttribute('aria-valuenow', '42.5');
  });

  it('scales stroke, ring insets and the innermost hole at a 32 px diameter', () => {
    const items: GaugeGroupItems = [readings[0], { label: 'Daily', value: 40 }, readings[1]];
    const { container, rerender } = render(<GaugeGroup label='Usage' items={items} size={32} center='42' />);
    const frame = container.querySelector('[aria-hidden="true"]');
    expect(frame).toHaveClass('[--eg-gauge-stroke:calc(var(--eg-gauge-group-size)/14)]');
    expect(frame).not.toHaveClass('[--eg-gauge-stroke:var(--space-1)]');
    const slots = container.querySelectorAll('.eg-gauge-group-slot');
    expect(slots).toHaveLength(3);
    expect(slots[0]).toHaveClass('[--eg-gauge-group-slot-inset:var(--space-0)]');
    expect(slots[1]).toHaveClass('[--eg-gauge-group-slot-inset:calc(var(--eg-gauge-stroke)*2)]');
    expect(slots[2]).toHaveClass('[--eg-gauge-group-slot-inset:calc(var(--eg-gauge-stroke)*4)]');
    expect(container.querySelector('.eg-gauge-group-center')).toHaveClass(
      '[--eg-gauge-group-center-inset:calc(var(--eg-gauge-stroke)*5)]'
    );

    rerender(<GaugeGroup label='Usage' items={readings} size={32} center='42' />);
    expect(container.querySelector('.eg-gauge-group-center')).toHaveClass(
      '[--eg-gauge-group-center-inset:calc(var(--eg-gauge-stroke)*3)]'
    );
    rerender(<GaugeGroup label='Usage' items={[readings[0]]} size={32} center='42' />);
    expect(container.querySelector('.eg-gauge-group-center')).toHaveClass(
      '[--eg-gauge-group-center-inset:var(--eg-gauge-stroke)]'
    );
  });

  it.each([0, -1, NaN, Infinity, -Infinity])('falls back to md for invalid numeric diameter %s', (size) => {
    const { container } = render(<GaugeGroup label='Usage' items={readings} size={size} />);
    const frame = container.querySelector('[aria-hidden="true"]');
    expect(frame).toHaveClass('w-[var(--space-20)]', 'h-[var(--space-20)]', '[--eg-gauge-stroke:var(--space-1)]');
    expect(frame).not.toHaveAttribute('style');
    expect(screen.getByRole('meter', { name: 'Session' })).toHaveAttribute('aria-valuenow', '42.5');
  });

  it('uses the two-slot center inset', () => {
    const { container } = render(<GaugeGroup label='Usage' items={readings} center='42' />);
    expect(container.querySelector('.eg-gauge-group-center')).toHaveClass(
      '[--eg-gauge-group-center-inset:var(--space-3)]'
    );
  });

  it('keeps cue relationships unique between instances', () => {
    render(
      <>
        <GaugeGroup label='One' items={readings} />
        <GaugeGroup label='Two' items={readings} />
      </>
    );
    const [one, two] = screen.getAllByRole('group');
    const first = within(one as HTMLElement).getByRole('meter', { name: 'Session' });
    const second = within(two as HTMLElement).getByRole('meter', { name: 'Session' });
    expect(first).toHaveAccessibleDescription('Review');
    expect(second).toHaveAccessibleDescription('Review');
    expect(first.getAttribute('aria-describedby')).not.toBe(second.getAttribute('aria-describedby'));
  });

  it('does not take focus or become actionable', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type='button'>Before</button>
        <GaugeGroup label='Usage' items={readings} />
        <button type='button'>After</button>
      </>
    );
    const group = screen.getByRole('group', { name: 'Usage' });
    await user.tab();
    expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    await user.click(group);
    expect(group).not.toHaveFocus();
    expect(group.querySelector('button, a, input, [tabindex], [aria-live]')).toBeNull();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('rejects sparse reading arrays rather than silently omitting a slot', () => {
    const sparse = new Array(2);
    sparse[1] = readings[1];
    expect(() => render(<GaugeGroup label='Usage' items={sparse as unknown as GaugeGroupItems} />)).toThrow(TypeError);
  });

  it.each([
    { name: 'a non-array', items: null },
    { name: 'zero readings', items: [] },
    { name: 'four readings', items: [...readings, ...readings] }
  ])('rejects $name before rendering the group', ({ items }) => {
    const container = document.createElement('div');
    expect(() =>
      render(<GaugeGroup label='Usage' items={items as unknown as GaugeGroupItems} />, { container })
    ).toThrow(
      expect.objectContaining({ name: 'TypeError', message: 'GaugeGroup: items must contain one to three readings' })
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('rejects an unsupported preset or a numeric string without coercion', () => {
    const container = document.createElement('div');
    for (const size of ['huge', '32']) {
      expect(() =>
        render(<GaugeGroup label='Usage' items={readings} size={size as GaugeGroupSize} />, { container })
      ).toThrow(
        expect.objectContaining({ name: 'TypeError', message: 'GaugeGroup: size must be sm, md, lg or a number' })
      );
      expect(container).toBeEmptyDOMElement();
    }
  });

  it.each([
    { label: '', items: readings },
    { label: 'Usage', items: [null, readings[1]] },
    { label: 'Usage', items: [{ label: ' ', value: 1 }, readings[1]] },
    { label: 'Usage', items: [{ label: 'X', value: '2' }, readings[1]] },
    { label: 'Usage', items: [{ label: 'X', value: 2, state: 'warning' }, readings[1]] },
    { label: 'Usage', items: [{ label: 'X', value: 2, valueText: ' ' }, readings[1]] },
    { label: 'Usage', items: [[], readings[1]] },
    { label: 'Usage', items: [{ value: 1 }, readings[1]] },
    { label: 'Usage', items: [{ label: 'X' }, readings[1]] },
    { label: 'Usage', items: [{ label: 'X', value: 1, state: 'unknown' }, readings[1]] },
    { label: 'Usage', items: [{ label: 'X', value: NaN, state: 'critical' }, readings[1]] },
    { label: 'Usage', items: [{ label: 'X', value: 1, stateText: ' ' }, readings[1]] },
    { label: 'Usage', items: [{ label: 'X', value: 1, unavailableText: '' }, readings[1]] }
  ])('rejects invalid input %j', (props) => {
    expect(() => render(<GaugeGroup {...(props as unknown as GaugeGroupProps)} />)).toThrow(TypeError);
  });

  describe('decorative', () => {
    it('renders only a phrasing, accessibility-hidden diagram without list, meters or group name', () => {
      const { container } = render(
        <GaugeGroup
          label='Usage'
          items={threeReadings}
          decorative={true}
          density='compact'
          size={32}
          center='IO'
          id='orb'
          className='m-2'
          aria-describedby='external'
        />
      );
      const root = container.firstElementChild;
      expect(root?.tagName).toBe('SPAN');
      expect(root).toHaveClass('eg-gauge-group', 'm-2');
      expect(root).toHaveAttribute('id', 'orb');
      expect(root).toHaveAttribute('aria-hidden', 'true');
      expect(root).not.toHaveAttribute('role');
      expect(root).not.toHaveAttribute('aria-label');
      expect(root).not.toHaveAttribute('aria-describedby');
      expect(container.querySelectorAll('div, ol, ul, li, p')).toHaveLength(0);
      expect(container.querySelectorAll('[role], [aria-valuenow], [id]:not(#orb)')).toHaveLength(0);
      expect(screen.queryByRole('group')).toBeNull();
      expect(screen.queryByRole('meter')).toBeNull();
      expect(screen.queryByRole('list')).toBeNull();
      expect(container.querySelectorAll('.eg-gauge-arc')).toHaveLength(3);
      expect(container.querySelector('.eg-gauge-group-center')).toHaveTextContent('IO');
      expect(container).not.toHaveTextContent('Outer');
      expect(container).not.toHaveTextContent('Review');
    });

    it('keeps the diagram geometry of the default render', () => {
      const props = { label: 'Usage', items: threeReadings, density: 'compact', size: 32 } as const;
      const { container: plain } = render(<GaugeGroup {...props} />);
      const { container: decorative } = render(<GaugeGroup {...props} decorative={true} />);
      const frame = (container: HTMLElement) => container.querySelector('.eg-gauge-group > :first-child');
      expect(frame(decorative)?.tagName).toBe('SPAN');
      expect(frame(decorative)?.className).toBe(frame(plain)?.className);
      expect(frame(decorative)?.getAttribute('style')).toBe(frame(plain)?.getAttribute('style'));
      expect(frame(decorative)?.innerHTML).toBe(frame(plain)?.innerHTML);
    });

    it('ignores hideList and still validates its input', () => {
      const { container } = render(<GaugeGroup label='Usage' items={readings} decorative={true} hideList={true} />);
      expect(container.querySelector('ol')).toBeNull();
      expect(() =>
        render(<GaugeGroup {...({ label: ' ', items: readings, decorative: true } as unknown as GaugeGroupProps)} />)
      ).toThrow(TypeError);
      expect(() =>
        render(<GaugeGroup {...({ label: 'Usage', items: [], decorative: true } as unknown as GaugeGroupProps)} />)
      ).toThrow(TypeError);
    });

    it('is valid content inside Pressable, which keeps the only accessible name', async () => {
      const onClick = vi.fn();
      render(
        <Pressable label='Open widget, Session 42.5 / 100' radius='full' onClick={onClick}>
          <GaugeGroup label='Usage' items={threeReadings} decorative={true} density='compact' size='sm' />
        </Pressable>
      );
      const button = screen.getByRole('button', { name: 'Open widget, Session 42.5 / 100' });
      expect(button.querySelectorAll('div, ol, ul, li, p')).toHaveLength(0);
      expect(within(button).queryByRole('meter')).toBeNull();
      expect(within(button).queryByRole('group')).toBeNull();
      await userEvent.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('restores the full semantic render when decorative is turned off', () => {
      const { container, rerender } = render(<GaugeGroup label='Usage' items={readings} decorative={true} />);
      rerender(<GaugeGroup label='Usage' items={readings} decorative={false} />);
      expect(container.firstElementChild?.tagName).toBe('DIV');
      expect(screen.getByRole('group', { name: 'Usage' })).not.toHaveAttribute('aria-hidden');
      expect(screen.getAllByRole('meter')).toHaveLength(2);
    });

    it('types decorative as an optional boolean', () => {
      expectTypeOf<GaugeGroupProps['decorative']>().toEqualTypeOf<boolean | undefined>();
    });
  });
});
