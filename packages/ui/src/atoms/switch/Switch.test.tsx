import { render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useId, useState } from 'react';
import { beforeAll, describe, expect, expectTypeOf, it, onTestFinished, vi } from 'vitest';
import type { SwitchProps, SwitchSize } from '../../index';
import { beats, buildProductionCss, declared, findEmitted } from '../../test/css-output';
import { Switch } from './Switch';
import { switchThumbVariants, switchVariants } from './types';
import { useSwitch } from './useSwitch';

function thumb(control: HTMLElement) {
  const part = control.querySelector('span');
  if (!part) {
    throw new Error('Missing Switch thumb');
  }
  return part;
}

/** Radix measures its hidden form input; jsdom has no ResizeObserver. Restored after the test. */
function stubResizeObserver() {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    }
  );
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
}

/** Harness pairing a Switch with a native label through useId, as Field composes it (AC-09). */
function LabelledSwitch(props: Omit<SwitchProps, 'id'>) {
  const id = useId();
  return (
    <>
      <label htmlFor={id}>Stream alerts</label>
      <Switch id={id} {...props} />
    </>
  );
}

/** Controlled harness whose consumer state drives the switch (AC-03). */
function ControlledSwitch({ onCheckedChange }: { onCheckedChange: (checked: boolean) => void }) {
  const [checked, setChecked] = useState(true);
  return (
    <Switch
      aria-label='Overlay visible'
      checked={checked}
      onCheckedChange={(next) => {
        setChecked(next);
        onCheckedChange(next);
      }}
    />
  );
}

function expectClassTokens(element: HTMLElement, expected: string[]) {
  expect([...element.classList].sort()).toEqual([...expected].sort());
}

// Pin the v0.1 token sets, not class order.
const mediumTrack = `eg-switch relative inline-block shrink-0 box-border p-0 w-9 h-5 rounded-full border border-solid
  border-control-boundary bg-control-well shadow-[var(--shadow-well)] cursor-pointer
  transition-[background-color,border-color] ease-out duration-[var(--duration-fast)] motion-reduce:transition-none
  data-[state=checked]:bg-[image:var(--gradient-state-selected)] data-[state=checked]:border-state-selected data-[state=checked]:shadow-[var(--shadow-state-selected)]
  focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)] data-[state=checked]:focus-visible:shadow-[var(--shadow-focus)]
  aria-invalid:border-status-danger aria-invalid:border-(length:--border-width-invalid) aria-invalid:bg-status-danger-bg
  aria-invalid:data-[state=checked]:border-status-danger aria-invalid:data-[state=checked]:border-(length:--border-width-invalid)
  disabled:opacity-45 disabled:pointer-events-none disabled:cursor-not-allowed`.split(/\s+/);
// #553 added exactly these four utilities to the track. The v0.1 pin above stays as it was and every comparison
// below adds them, so the rest of the recipe is still proven unchanged.
const forcedFocus = [
  'forced-colors:focus-visible:outline-solid',
  'forced-colors:focus-visible:outline-(length:--focus-width)',
  'forced-colors:focus-visible:outline-offset-(--focus-offset)',
  'forced-colors:focus-visible:outline-[color:Highlight]'
];
const mediumThumb = `absolute top-0.5 start-0.5 size-3.5 rounded-full bg-fg-secondary
  transition-[translate,background-color] ease-out duration-[var(--duration-fast)] motion-reduce:transition-none
  data-[state=checked]:translate-x-4 rtl:data-[state=checked]:-translate-x-4
  data-[state=checked]:bg-on-selected`.split(/\s+/);

const modes = ['ltr', 'rtl'].flatMap((dir) => [false, true].map((checked) => [dir, checked] as const));
it.each(modes)('pins the v0.1 tokens and placement in %s, checked=%s (v0.2 AC-01)', (dir, checked) => {
  const props = { 'aria-label': 'Alerts', dir, checked };
  const { rerender } = render(<Switch {...props} />);
  const control = screen.getByRole('switch', { name: 'Alerts', checked });
  const assertMedium = (placement: string[] = []) => {
    expectClassTokens(control, [...mediumTrack, ...forcedFocus, ...placement]);
    expectClassTokens(thumb(control), mediumThumb);
    expect(control).not.toHaveAttribute('size');
  };
  assertMedium();
  const explicitSizes: unknown[] = ['md', 'xl', null, 1, 'toString'];
  for (const size of explicitSizes) {
    rerender(<Switch {...props} size={size as SwitchSize} className='ms-1 ms-2' />);
    assertMedium(['ms-2']);
  }
});

describe('Switch size presets', () => {
  it.each([
    ['sm', 'w-7', 'h-4', 'size-2.5', 3],
    ['lg', 'w-11', 'h-6', 'size-4.5', 5]
  ] as const)('uses %s geometry and preserves state recipes', (size, width, height, knob, travel) => {
    const props = { 'aria-label': 'Alerts', size, 'aria-invalid': true };
    const { rerender } = render(<Switch {...props} checked={false} />);
    const trackTokens = mediumTrack.map((token) => token.replace(/^w-9$/, width).replace(/^h-5$/, height));
    const thumbTokens = mediumThumb.map((token) =>
      token.replace('size-3.5', knob).replace(/translate-x-4$/, `translate-x-${travel}`)
    );
    for (const checked of [false, true]) {
      rerender(<Switch {...props} checked={checked} />);
      const control = screen.getByRole('switch', { name: 'Alerts', checked });
      expect(control).toHaveAttribute('aria-invalid', 'true');
      expect(thumb(control)).toHaveAttribute('data-state', checked ? 'checked' : 'unchecked');
      expectClassTokens(control, [...trackTokens, ...forcedFocus]);
      expectClassTokens(thumb(control), thumbTokens);
      expect(control).not.toHaveAttribute('size');
    }
  });

  it.each(['sm', 'md', 'lg'] as const)('keeps form, keyboard and disabled behavior at %s', async (size) => {
    stubResizeObserver();
    const user = userEvent.setup();
    const changed = vi.fn();
    const locked = { size, disabled: true, onCheckedChange: vi.fn() };
    render(
      <form aria-label='Preferences'>
        <Switch aria-label='Alerts' size={size} name='alerts' value='enabled' onCheckedChange={changed} />
        <Switch aria-label='Locked' {...locked} />
        <Switch aria-label='Locked' {...locked} defaultChecked={true} />
        <button type='button'>Next</button>
      </form>
    );
    const form = screen.getByRole('form', { name: 'Preferences' }) as HTMLFormElement;
    const control = screen.getByRole('switch', { name: 'Alerts', checked: false });
    expect([...new FormData(form)]).toEqual([]);
    await user.tab();
    expect(control).toHaveFocus();
    for (const [toggle, checked] of [
      [() => user.click(control), true],
      [() => user.keyboard(' '), false],
      [() => user.keyboard('{Enter}'), true]
    ] as const) {
      await toggle();
      expect(control).toHaveAttribute('aria-checked', String(checked));
      expect([...new FormData(form)]).toEqual(checked ? [['alerts', 'enabled']] : []);
    }
    expect(changed.mock.calls).toEqual([[true], [false], [true]]);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    for (const checked of [false, true]) {
      const disabled = screen.getByRole('switch', { name: 'Locked', checked });
      expect(disabled).toBeDisabled();
      await user.click(disabled);
      expect(disabled).toHaveAttribute('aria-checked', String(checked));
    }
    expect(locked.onCheckedChange).not.toHaveBeenCalled();
    expect(control).toHaveClass({ sm: 'w-7', md: 'w-9', lg: 'w-11' }[size]);
  });
});

describe('Switch', () => {
  it('renders one switch button with the public marker and a thumb (AC-01)', () => {
    const { container } = render(<Switch aria-label='Stream alerts' />);
    const control = screen.getByRole('switch', { name: 'Stream alerts' });
    expect(container.children).toHaveLength(1);
    expect(container.firstElementChild).toBe(control);
    expect(control.tagName).toBe('BUTTON');
    expect(control).toHaveAttribute('type', 'button');
    expect(control).toHaveClass('eg-switch');
    expect(control.children).toHaveLength(1);
    expect(thumb(control).tagName).toBe('SPAN');
  });

  it('forwards the ref to the root button and cleans it up on unmount (AC-01, D9)', () => {
    const ref = createRef<HTMLButtonElement>();
    const { unmount } = render(<Switch ref={ref} aria-label='Stream alerts' />);
    expect(ref.current).toBe(screen.getByRole('switch'));
    unmount();
    expect(ref.current).toBeNull();
  });

  it('starts unchecked by default and exposes Radix state on root and thumb (AC-03)', () => {
    render(<Switch aria-label='Stream alerts' />);
    const control = screen.getByRole('switch');
    expect(control).toHaveAttribute('aria-checked', 'false');
    expect(control).toHaveAttribute('data-state', 'unchecked');
    expect(thumb(control)).toHaveAttribute('data-state', 'unchecked');
  });

  it('honours defaultChecked when uncontrolled', () => {
    render(<Switch aria-label='Stream alerts' defaultChecked={true} />);
    const control = screen.getByRole('switch');
    expect(control).toHaveAttribute('aria-checked', 'true');
    expect(control).toHaveClass(
      'data-[state=checked]:border-state-selected',
      'data-[state=checked]:bg-[image:var(--gradient-state-selected)]',
      'data-[state=checked]:shadow-[var(--shadow-state-selected)]'
    );
    expect(thumb(control)).toHaveAttribute('data-state', 'checked');
    expect(thumb(control)).toHaveClass('data-[state=checked]:bg-on-selected');
  });

  it('toggles on click, Space and Enter and reports the next boolean (AC-02)', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Switch aria-label='Stream alerts' onCheckedChange={onCheckedChange} />);
    const control = screen.getByRole('switch');
    await user.click(control);
    expect(control).toHaveAttribute('aria-checked', 'true');
    await user.keyboard(' ');
    expect(control).toHaveAttribute('aria-checked', 'false');
    await user.keyboard('{Enter}');
    expect(control).toHaveAttribute('aria-checked', 'true');
    expect(onCheckedChange.mock.calls).toEqual([[true], [false], [true]]);
  });

  it('follows the consumer-owned checked prop in controlled mode (AC-03)', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<ControlledSwitch onCheckedChange={onCheckedChange} />);
    const control = screen.getByRole('switch', { name: 'Overlay visible' });
    expect(control).toHaveAttribute('aria-checked', 'true');
    await user.click(control);
    expect(control).toHaveAttribute('aria-checked', 'false');
    expect(onCheckedChange).toHaveBeenCalledWith(false);
  });

  it('keeps a controlled value when the consumer does not update it', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Switch aria-label='Stream alerts' checked={false} onCheckedChange={onCheckedChange} />);
    const control = screen.getByRole('switch');
    await user.click(control);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(control).toHaveAttribute('aria-checked', 'false');
  });

  it('cannot be focused or toggled while disabled (AC-04)', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(
      <>
        <button type='button'>Before</button>
        <Switch aria-label='Stream alerts' disabled={true} onCheckedChange={onCheckedChange} />
        <button type='button'>After</button>
      </>
    );
    const control = screen.getByRole('switch');
    expect(control).toBeDisabled();
    expect(control).toHaveAttribute('data-disabled');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    await user.click(control);
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(control).toHaveAttribute('aria-checked', 'false');
  });

  it('is a single Tab stop between real controls', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type='button'>Before</button>
        <Switch aria-label='Stream alerts' />
      </>
    );
    await user.tab();
    await user.tab();
    expect(screen.getByRole('switch', { name: 'Stream alerts' })).toHaveFocus();
  });

  it('is named and toggled by an associated native label (AC-09)', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<LabelledSwitch onCheckedChange={onCheckedChange} />);
    const control = screen.getByRole('switch', { name: 'Stream alerts' });
    await user.click(screen.getByText('Stream alerts'));
    expect(control).toHaveAttribute('aria-checked', 'true');
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('submits name and value inside a form only when on, and marks the input required (AC-08)', async () => {
    stubResizeObserver();
    const user = userEvent.setup();
    const { container } = render(
      <form>
        <Switch aria-label='Stream alerts' name='alerts' required={true} />
        <Switch aria-label='Overlay' name='overlay' value='visible' defaultChecked={true} />
      </form>
    );
    const form = container.querySelector('form');
    if (!form) {
      throw new Error('Missing form');
    }
    expect(new FormData(form).get('alerts')).toBeNull();
    expect(new FormData(form).get('overlay')).toBe('visible');
    const alerts = screen.getByRole('switch', { name: 'Stream alerts' });
    expect(alerts).toHaveAttribute('aria-required', 'true');
    expect(form.querySelector('input[name="alerts"]')).toBeRequired();
    await user.click(alerts);
    expect(new FormData(form).get('alerts')).toBe('on');
  });

  it('restores the initial state when its form is reset', async () => {
    stubResizeObserver();
    const user = userEvent.setup();
    const { container } = render(
      <form>
        <Switch aria-label='Stream alerts' />
      </form>
    );
    const control = screen.getByRole('switch');
    await user.click(control);
    expect(control).toHaveAttribute('aria-checked', 'true');
    container.querySelector('form')?.reset();
    await waitFor(() => expect(control).toHaveAttribute('aria-checked', 'false'));
  });

  it('passes native aria, data and id attributes through to the root button', () => {
    render(
      <>
        <p id='alerts-hint'>Plays a sound on new followers.</p>
        <Switch aria-label='Stream alerts' aria-describedby='alerts-hint' data-tracking='alerts' id='alerts' />
      </>
    );
    const control = screen.getByRole('switch', { name: 'Stream alerts' });
    expect(control).toHaveAttribute('id', 'alerts');
    expect(control).toHaveAttribute('data-tracking', 'alerts');
    expect(control).toHaveAccessibleDescription('Plays a sound on new followers.');
  });

  it('applies the Material well, checked fill, focus and disabled utilities to the track (AC-05, AC-06)', () => {
    render(<Switch aria-label='Stream alerts' />);
    const control = screen.getByRole('switch');
    expect(control).toHaveClass(
      'box-border',
      'p-0',
      'w-9',
      'h-5',
      'rounded-full',
      'border',
      'border-solid',
      'border-control-boundary',
      'bg-control-well',
      'shadow-[var(--shadow-well)]',
      'data-[state=checked]:bg-[image:var(--gradient-state-selected)]',
      'data-[state=checked]:border-state-selected',
      'data-[state=checked]:shadow-[var(--shadow-state-selected)]',
      'focus-visible:outline-none',
      'focus-visible:shadow-[var(--shadow-focus)]',
      'data-[state=checked]:focus-visible:shadow-[var(--shadow-focus)]',
      'disabled:opacity-45',
      'disabled:pointer-events-none',
      'motion-reduce:transition-none'
    );
    expect(thumb(control)).toHaveClass(
      'absolute',
      'top-0.5',
      'start-0.5',
      'size-3.5',
      'rounded-full',
      'bg-fg-secondary',
      'data-[state=checked]:translate-x-4',
      'rtl:data-[state=checked]:-translate-x-4',
      'data-[state=checked]:bg-on-selected',
      'motion-reduce:transition-none'
    );
    for (const oldClass of [
      'border-border-control',
      'bg-surface-0',
      'data-[state=checked]:bg-[image:var(--gradient-btn-primary)]',
      'data-[state=checked]:border-action-primary-solid-bg',
      'data-[state=checked]:shadow-[var(--shadow-btn-primary)]'
    ]) {
      expect(control).not.toHaveClass(oldClass);
    }
    expect(thumb(control)).not.toHaveClass('data-[state=checked]:bg-action-primary-solid-fg');
    // Logical inset and an RTL travel direction so the thumb mirrors in right-to-left contexts (#432).
    expect(thumb(control)).not.toHaveClass('left-0.5');
  });

  it('applies the danger border and tinted well while invalid, checked and unchecked (#219 option A)', () => {
    const { rerender } = render(<Switch aria-label='Stream alerts' aria-invalid='true' />);
    const control = screen.getByRole('switch', { name: 'Stream alerts' });
    expect(control).toHaveClass(
      'aria-invalid:border-status-danger',
      'aria-invalid:border-(length:--border-width-invalid)',
      'aria-invalid:bg-status-danger-bg'
    );
    rerender(<Switch aria-label='Stream alerts' aria-invalid='true' defaultChecked={true} />);
    expect(control).toHaveClass('aria-invalid:data-[state=checked]:border-status-danger');
    // The checked error keeps its opaque primary fill; the tint would be invisible beneath it.
    expect(control).not.toHaveClass('aria-invalid:data-[state=checked]:bg-status-danger-bg');
  });

  it('never mirrors Radix state into classes', async () => {
    const user = userEvent.setup();
    render(<Switch aria-label='Stream alerts' />);
    const control = screen.getByRole('switch');
    const before = control.className;
    const thumbBefore = thumb(control).className;
    await user.click(control);
    expect(control.className).toBe(before);
    expect(thumb(control).className).toBe(thumbBefore);
  });

  it('merges layout-only consumer classes last on the root, never on the thumb', () => {
    const { result } = renderHook(() => useSwitch({ className: 'ms-1 ms-2 consumer-switch' }));
    const root = result.current.rootProps.className.split(' ');
    expect(root[0]).toBe('eg-switch');
    expect(root.slice(-2)).toEqual(['ms-2', 'consumer-switch']);
    expect(root).not.toContain('ms-1');
    expect(result.current.thumbProps.className).toBe(switchThumbVariants());
  });

  it('derives the documented constant defaults and passes Radix props through the hook', () => {
    const onCheckedChange = vi.fn();
    const { result } = renderHook(() => useSwitch({ name: 'alerts', onCheckedChange, required: true }));
    expect(result.current.rootProps).toMatchObject({
      defaultChecked: false,
      value: 'on',
      name: 'alerts',
      required: true,
      onCheckedChange
    });
    expect(result.current.rootProps.className).toBe(switchVariants());
  });

  it('exposes a ref-capable button API without children, asChild or variants', () => {
    expectTypeOf<SwitchProps['checked']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<SwitchProps['onCheckedChange']>().toEqualTypeOf<((checked: boolean) => void) | undefined>();
    expectTypeOf<SwitchProps['value']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<Extract<keyof SwitchProps, 'children' | 'asChild' | 'onChange' | 'type'>>().toEqualTypeOf<never>();
    expectTypeOf<SwitchSize>().toEqualTypeOf<'sm' | 'md' | 'lg'>();
    expectTypeOf<SwitchProps['size']>().toEqualTypeOf<SwitchSize | undefined>();
  });
});

// #553. Forced colors drops box-shadow and this recipe removes the outline, so the focus ring alone left no
// indicator. A system-color outline stands in for it behind `forced-colors:`.
describe('Switch forced-colors focus (#553)', () => {
  const focus = {
    style: 'forced-colors:focus-visible:outline-solid',
    width: 'forced-colors:focus-visible:outline-(length:--focus-width)',
    offset: 'forced-colors:focus-visible:outline-offset-(--focus-offset)',
    color: 'forced-colors:focus-visible:outline-[color:Highlight]'
  } as const;
  const indicator = Object.values(focus);
  const normalOutline = (element: Element) =>
    [...element.classList].filter((name) => /(?:^|[:\]])-?outline-/.test(name) && !name.startsWith('forced-colors:'));

  it('draws a system-color outline on the switch in both checked states', () => {
    stubResizeObserver();
    const { rerender } = render(<Switch aria-label='Alerts' checked={false} onCheckedChange={vi.fn()} />);
    expect(screen.getByRole('switch', { name: 'Alerts' })).toHaveClass(...indicator);
    rerender(<Switch aria-label='Alerts' checked={true} onCheckedChange={vi.fn()} />);
    expect(screen.getByRole('switch', { name: 'Alerts' })).toHaveClass(...indicator);
  });

  it('adds no normal-mode outline utility: the ring stays the only focus paint', () => {
    stubResizeObserver();
    render(<Switch aria-label='Alerts' />);
    const control = screen.getByRole('switch', { name: 'Alerts' });
    expect(control).toHaveClass('focus-visible:outline-none', 'focus-visible:shadow-[var(--shadow-focus)]');
    expect(normalOutline(control)).toEqual(['focus-visible:outline-none']);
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
        ['focus-visible:shadow-[var(--shadow-focus)]', '--shadow-focus']
      ] as const) {
        const emitted = findEmitted(css, candidate);
        expect(emitted?.conditions, candidate).toEqual([]);
        expect(emitted?.declarations, candidate).toContain(declaration);
      }
    });
  });
});
