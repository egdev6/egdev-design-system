import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ComponentPropsWithoutRef, createRef, type FormEvent, forwardRef } from 'react';
import { compile } from 'tailwindcss';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import { GaugeGroup } from '../../molecules/gauge-group';
import { findEmitted } from '../../test/css-output';
import { Pressable, type PressableProps, type PressableRadius } from './index';
import { usePressable } from './usePressable';

const focusRing = 'focus-visible:[box-shadow:var(--shadow-focus)]';
const forcedOutline = [
  'forced-colors:focus-visible:outline-solid',
  'forced-colors:focus-visible:outline-(length:--focus-width)',
  'forced-colors:focus-visible:outline-offset-(--focus-offset)',
  'forced-colors:focus-visible:outline-[color:Highlight]'
] as const;
const hover = 'motion-safe:[&:not(:disabled):not([data-disabled]):not(:active)]:hover:-translate-y-(--border-width)';
const press = 'motion-safe:[&:not(:disabled):not([data-disabled])]:active:translate-y-(--border-width)';

const RoutedLink = forwardRef<HTMLAnchorElement, ComponentPropsWithoutRef<'a'>>((props, ref) => (
  <a {...props} ref={ref} />
));
RoutedLink.displayName = 'RoutedLink';

describe('Pressable', () => {
  it('uses a named native non-submit button with keyboard activation and a DOM ref', async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLButtonElement>();
    const click = vi.fn();
    const submit = vi.fn((event: FormEvent<HTMLFormElement>) => event.preventDefault());
    const { unmount } = render(
      <form onSubmit={submit}>
        <Pressable label='Show settings' onClick={click} ref={ref}>
          <span aria-hidden='true'>Settings artwork</span>
        </Pressable>
      </form>
    );
    const button = screen.getByRole('button', { name: 'Show settings' });
    expect(button).toBeInstanceOf(HTMLButtonElement);
    expect(button).toHaveAttribute('type', 'button');
    expect(button).not.toHaveAttribute('role');
    expect(button).toHaveAttribute('aria-label', 'Show settings');
    expect(button).toHaveClass('eg-pressable');
    expect(button).toBeEnabled();
    expect(ref.current).toBe(button);

    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter} ');
    await user.click(button);
    expect(click).toHaveBeenCalledTimes(3);
    expect(submit).not.toHaveBeenCalled();
    unmount();
    expect(ref.current).toBeNull();
  });

  it('honors explicit native submit and form attributes', async () => {
    const user = userEvent.setup();
    const submit = vi.fn((event: FormEvent<HTMLFormElement>) => event.preventDefault());
    render(
      <>
        <form id='settings-form' onSubmit={submit} />
        <Pressable label='Save' type='submit' form='settings-form' name='intent' value='save'>
          Save
        </Pressable>
      </>
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveAttribute('type', 'submit');
    expect(button).toHaveAttribute('form', 'settings-form');
    expect(button).toHaveAttribute('name', 'intent');
    expect(button).toHaveAttribute('value', 'save');
    await user.click(button);
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('passes native naming overrides, disclosure state, pressed state and pointer events through', () => {
    const down = vi.fn();
    const move = vi.fn();
    const up = vi.fn();
    const cancel = vi.fn();
    render(
      <>
        <span id='readings-label'>Live readings</span>
        <Pressable
          label='Readings'
          aria-label='Show readings'
          aria-labelledby='readings-label'
          aria-expanded={false}
          aria-controls='readings-panel'
          aria-pressed={true}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={cancel}
          data-widget='readings'
        />
        <div id='readings-panel' hidden={true} />
      </>
    );
    const button = screen.getByRole('button', { name: 'Live readings', expanded: false, pressed: true });
    expect(button).toHaveAttribute('aria-label', 'Show readings');
    expect(button).toHaveAttribute('aria-labelledby', 'readings-label');
    expect(button).toHaveAttribute('aria-controls', 'readings-panel');
    expect(button).toHaveAttribute('data-widget', 'readings');
    expect(button).not.toHaveAttribute('label');
    fireEvent.pointerDown(button, { pointerId: 7 });
    fireEvent.pointerMove(button, { pointerId: 7 });
    fireEvent.pointerUp(button, { pointerId: 7 });
    fireEvent.pointerCancel(button, { pointerId: 7 });
    for (const [handler, type] of [
      [down, 'pointerdown'],
      [move, 'pointermove'],
      [up, 'pointerup'],
      [cancel, 'pointercancel']
    ] as const) {
      expect(handler).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ type, pointerId: 7, target: button }));
    }
  });

  it('can enclose a decorative compact GaugeGroup in a native disclosure orb', async () => {
    const user = userEvent.setup();
    const toggle = vi.fn();
    render(
      <Pressable label='Performance readings' radius='full' aria-expanded={false} onClick={toggle}>
        <svg aria-hidden='true' focusable='false'>
          <foreignObject width='100%' height='100%'>
            <GaugeGroup
              label='Performance levels'
              density='compact'
              size={48}
              hideList={true}
              center='IO'
              items={[
                { label: 'Processor', value: 68 },
                { label: 'Memory', value: 52 },
                { label: 'Disk', value: 29 }
              ]}
            />
          </foreignObject>
        </svg>
      </Pressable>
    );
    const orb = screen.getByRole('button', { name: 'Performance readings', expanded: false });
    expect(orb.children).toHaveLength(1);
    expect(orb.firstElementChild).toBeInstanceOf(SVGElement);
    expect(orb.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(within(orb).getAllByRole('meter', { hidden: true })).toHaveLength(3);
    expect(within(orb).queryByRole('meter')).not.toBeInTheDocument();
    expect(orb).toHaveClass('size-fit', 'rounded-full');
    await user.click(orb);
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(orb).toHaveAttribute('aria-expanded', 'false');
  });

  it('slots onto a link without a wrapper and composes handlers, root classes and both refs', async () => {
    const calls: string[] = [];
    const ref = createRef<HTMLElement>();
    const childRef = createRef<HTMLAnchorElement>();
    const user = userEvent.setup();
    const { container, unmount } = render(
      <Pressable
        asChild={true}
        label='Read notes'
        title='Release notes'
        ref={ref}
        className='ms-1 ms-2'
        onClick={() => calls.push('pressable')}
      >
        <RoutedLink
          href='#notes'
          ref={childRef}
          className='justify-self-start'
          onClick={(event) => {
            event.preventDefault();
            calls.push('child');
          }}
        >
          Read notes
        </RoutedLink>
      </Pressable>
    );
    const link = screen.getByRole('link', { name: 'Read notes' });
    expect(container.children).toHaveLength(1);
    expect(container.firstElementChild).toBe(link);
    expect(link).toHaveAttribute('href', '#notes');
    expect(link).toHaveAttribute('title', 'Release notes');
    expect(link).not.toHaveAttribute('type');
    expect(link).not.toHaveAttribute('aschild');
    expect(link).toHaveClass('eg-pressable', 'rounded-md', 'ms-2', 'justify-self-start');
    expect(link).not.toHaveClass('ms-1');
    expect(ref.current).toBe(link);
    expect(childRef.current).toBe(link);
    await user.tab();
    expect(link).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(calls).toEqual(['child', 'pressable']);
    unmount();
    expect(ref.current).toBeNull();
    expect(childRef.current).toBeNull();
  });

  it('skips and does not activate a disabled native button', async () => {
    const click = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        <Pressable label='Unavailable' disabled={true} onClick={click} />
        <button type='button'>Next</button>
      </>
    );
    const disabled = screen.getByRole('button', { name: 'Unavailable' });
    expect(disabled).toBeDisabled();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    await user.click(disabled);
    expect(click).not.toHaveBeenCalled();
  });

  it('skips a disabled slotted link and cancels its own and the child activation handlers', async () => {
    const click = vi.fn();
    const childClick = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        <Pressable asChild={true} label='Unavailable' disabled={true} onClick={click} onAuxClick={click}>
          <a href='#details' onClick={childClick} onAuxClick={childClick}>
            Unavailable
          </a>
        </Pressable>
        <button type='button'>Next</button>
      </>
    );
    const disabled = screen.getByRole('link', { name: 'Unavailable' });
    expect(disabled).toHaveAttribute('aria-disabled', 'true');
    expect(disabled).toHaveAttribute('tabindex', '-1');
    expect(disabled).not.toHaveAttribute('disabled');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    expect(fireEvent.click(disabled)).toBe(false);
    expect(fireEvent(disabled, new MouseEvent('auxclick', { bubbles: true, cancelable: true }))).toBe(false);
    expect(click).not.toHaveBeenCalled();
    expect(childClick).not.toHaveBeenCalled();
  });

  it('uses the md and full radius presets without changing size or adding material paint', () => {
    render(
      <>
        <Pressable label='Default tile'>Tile</Pressable>
        <Pressable label='Tile' radius='md'>
          Tile
        </Pressable>
        <Pressable label='Orb' radius='full'>
          Orb
        </Pressable>
      </>
    );
    for (const [name, selected, excluded] of [
      ['Default tile', 'rounded-md', 'rounded-full'],
      ['Tile', 'rounded-md', 'rounded-full'],
      ['Orb', 'rounded-full', 'rounded-md']
    ] as const) {
      const root = screen.getByRole('button', { name });
      expect(root).toHaveClass(selected);
      expect(root).not.toHaveClass(excluded);
      const resets = ['bg-transparent', 'bg-none', 'border-0', 'p-0', 'shadow-none', focusRing];
      expect(root).toHaveClass('inline-flex', 'size-fit', 'appearance-none', ...resets);
      expect(root).not.toHaveAttribute('radius');
      expect(root).not.toHaveAttribute('style');
      const paint =
        /(^|:)(?:bg-|border(?:-|$)|p[xytrblse]?-|shadow-|ring(?:-|$)|eg-surface|\[(?:background[^:]*|border[^:]*|box-shadow|padding[^:]*):)/;
      expect([...root.classList].filter((utility) => paint.test(utility) && !resets.includes(utility))).toEqual([]);
    }
  });

  it('emits token motion only under no-preference and the Button focus ring with a forced-colors twin', async () => {
    render(<Pressable label='Inspect' />);
    const button = screen.getByRole('button', { name: 'Inspect' });
    expect(button).toHaveClass('focus-visible:outline-none', focusRing, ...forcedOutline, hover, press);
    const theme = readFileSync(resolve(import.meta.dirname, '../../../../tokens/src/theme.css'), 'utf8');
    const { build } = await compile(`${theme}\n@tailwind utilities;`);
    const css = build([...button.classList]);
    expect(findEmitted(css, focusRing)?.declarations).toContain('box-shadow: var(--shadow-focus);');
    for (const [outline, declaration] of [
      [forcedOutline[0], 'outline-style: solid;'],
      [forcedOutline[1], 'outline-width: var(--focus-width);'],
      [forcedOutline[2], 'outline-offset: var(--focus-offset);'],
      [forcedOutline[3], 'outline-color: Highlight;']
    ] as const) {
      const emitted = findEmitted(css, outline);
      expect(emitted?.conditions).toEqual(['@media(forced-colors:active)']);
      expect(emitted?.declarations).toContain(declaration);
    }
    for (const [feedback, conditions] of [
      [hover, ['@media(prefers-reduced-motion:no-preference)', '@media(hover:hover)']],
      [press, ['@media(prefers-reduced-motion:no-preference)']]
    ] as const) {
      const emitted = findEmitted(css, feedback);
      expect(emitted?.conditions).toEqual(conditions);
      expect(emitted?.declarations).toContain('var(--border-width)');
      expect(emitted?.declarations).toContain('translate:');
    }
  });

  it('derives native defaults and keeps a non-blank explicit ARIA label when provided', () => {
    const { result, rerender } = renderHook(
      ({ ariaLabel }: { ariaLabel: string }) => usePressable({ label: 'Fallback', 'aria-label': ariaLabel }),
      { initialProps: { ariaLabel: '  ' } }
    );
    expect(result.current.asChild).toBe(false);
    expect(result.current.rootProps).toMatchObject({ type: 'button', 'aria-label': 'Fallback' });
    expect(result.current.rootProps).not.toHaveProperty('label');
    rerender({ ariaLabel: 'Explicit' });
    expect(result.current.rootProps).toHaveProperty('aria-label', 'Explicit');
  });

  it('requires an accessible label, offers only md and full radius, and has no size prop', () => {
    expectTypeOf<PressableProps['label']>().toEqualTypeOf<string>();
    expectTypeOf<PressableProps>().not.toHaveProperty('size');
    expectTypeOf<PressableProps>().not.toHaveProperty('shape');
    expectTypeOf<PressableProps['radius']>().toEqualTypeOf<PressableRadius | undefined>();
    expectTypeOf<PressableRadius>().toEqualTypeOf<'md' | 'full'>();
    // @ts-expect-error Even with visible or decorative content, the label is required.
    const unnamed = <Pressable>Artwork</Pressable>;
    // @ts-expect-error Slot needs a single React element target, not text.
    const missingHost: PressableProps = { asChild: true, label: 'Open', children: 'No element' };
    expect([unnamed, missingHost]).toHaveLength(2);
  });
});
