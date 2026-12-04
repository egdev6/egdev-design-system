import { render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { useToggle } from '@/atoms/toggle/useToggle';
import { Slot } from '@/primitives/slot';
import { beats, buildProductionCss, declared, findEmitted } from '../../test/css-output';
import { Icon } from '../icon';
import { Toggle, type ToggleProps } from './index';

describe('Toggle public contract', () => {
  it('derives defaults and separate icon geometry in the hook', () => {
    const { result } = renderHook(() => useToggle({ children: 'Show grid' }));
    expect(result.current.rootProps.className).toContain('eg-toggle');
    expect(result.current.rootProps.defaultPressed).toBe(false);
    expect(result.current.rootProps.className).toContain('h-10');
    expect(result.current.iconProps.className).toContain('size-5');
    expect(result.current.iconOnly).toBe(false);
  });

  it('renders an off button and toggles with click, Enter and Space', async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(<Toggle onPressedChange={change}>Show grid</Toggle>);
    const button = screen.getByRole('button', { name: 'Show grid' });
    expect(button).toHaveClass('eg-toggle', 'box-border', 'border-solid', 'm-0', 'py-0');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).toHaveAttribute('data-state', 'off');
    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveAttribute('data-state', 'on');
    await user.keyboard('{Enter}');
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await user.keyboard(' ');
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(change.mock.calls).toEqual([[true], [false], [true]]);
  });

  it('keeps controlled state until incoming props change without emitting for prop updates', async () => {
    const change = vi.fn();
    const { rerender } = render(
      <Toggle pressed={false} onPressedChange={change}>
        Pin
      </Toggle>
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Pin' }));
    expect(change).toHaveBeenCalledExactlyOnceWith(true);
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'false');
    rerender(
      <Toggle pressed={true} onPressedChange={change}>
        Pin
      </Toggle>
    );
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
    expect(change).toHaveBeenCalledTimes(1);
  });

  it('initializes defaultPressed and retains the name while toggling', async () => {
    render(
      <Toggle defaultPressed={true} icon={<Icon name='bookmark' />}>
        Pin
      </Toggle>
    );
    const button = screen.getByRole('button', { name: 'Pin' });
    expect(button).toHaveAttribute('data-state', 'on');
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    await userEvent.setup().click(button);
    expect(button).toHaveAccessibleName('Pin');
    expect(button).toHaveAttribute('data-state', 'off');
  });

  it('names icon-only content with AccessibleIcon and hides the glyph', () => {
    render(
      <Toggle
        icon={
          <svg>
            <title>Decorative pin</title>
          </svg>
        }
        label='Pin'
      />
    );
    const button = screen.getByRole('button', { name: 'Pin' });
    expect(button).toHaveClass('size-10', 'p-0');
    expect(button.querySelector('svg')?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it.each(['sm', 'md', 'lg'] as const)('uses the approved %s dimensions for both content forms', (size) => {
    const dimension = { sm: '8', md: '10', lg: '12' }[size];
    const { rerender } = render(<Toggle size={size}>Pin</Toggle>);
    expect(screen.getByRole('button')).toHaveClass(`h-${dimension}`);
    rerender(<Toggle size={size} icon={<Icon name='bookmark' />} label='Pin' />);
    expect(screen.getByRole('button')).toHaveClass(`size-${dimension}`);
    expect(screen.getByRole('button').querySelector('span')).toHaveClass(size === 'sm' ? 'size-4' : 'size-5');
  });

  it.each([false, true])('blocks disabled activation and keyboard focus with pressed=%s', async (pressed) => {
    const change = vi.fn();
    render(
      <>
        <Toggle disabled={true} defaultPressed={pressed} onPressedChange={change}>
          Pin
        </Toggle>
        <button type='button'>Next</button>
      </>
    );
    const button = screen.getByRole('button', { name: 'Pin' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('data-disabled');
    const user = userEvent.setup();
    await user.click(button);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    expect(button).toHaveAttribute('aria-pressed', String(pressed));
    expect(change).not.toHaveBeenCalled();
  });

  it('forwards native attributes, handlers and button refs; merges root layout last', async () => {
    const ref = createRef<HTMLButtonElement>();
    const click = vi.fn();
    render(
      <Toggle ref={ref} id='pin' title='Pin layer' data-layer='one' className='self-start m-2' onClick={click}>
        Pin
      </Toggle>
    );
    const button = screen.getByRole('button');
    expect(ref.current === button).toBe(true);
    expect(button).toHaveAttribute('id', 'pin');
    expect(button).toHaveAttribute('data-layer', 'one');
    expect(button).toHaveClass('eg-toggle', 'self-start', 'm-2');
    expect(button).not.toHaveClass('m-0');
    await userEvent.setup().click(button);
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('supports an outer Slot trigger forwarding props and ref to the native button', async () => {
    const ref = createRef<HTMLButtonElement>();
    const click = vi.fn();
    render(
      <Slot ref={ref} onClick={click} aria-describedby='pin-help'>
        <Toggle>Pin</Toggle>
      </Slot>
    );
    const button = screen.getByRole('button', { name: 'Pin' });
    expect(ref.current === button).toBe(true);
    expect(button).toHaveAttribute('aria-describedby', 'pin-help');
    await userEvent.setup().click(button);
    expect(click).toHaveBeenCalledTimes(1);
    expect(button).toHaveAttribute('aria-pressed', 'true');
  });

  it('respects prevented native activation without emitting a change or submitting its form', async () => {
    const change = vi.fn();
    const submit = vi.fn((event: React.SubmitEvent<HTMLFormElement>) => event.preventDefault());
    render(
      <form onSubmit={submit}>
        <Toggle onClick={(event) => event.preventDefault()} onPressedChange={change}>
          Pin
        </Toggle>
      </form>
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Pin' }));
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'false');
    expect(change).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
  });

  it('protects Radix-owned state and always renders a button at the runtime boundary', () => {
    const unsafe = {
      children: 'Pin',
      asChild: true,
      'aria-pressed': 'mixed',
      'data-state': 'invented'
    } as unknown as ToggleProps;
    render(<Toggle {...unsafe} />);
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button')).toHaveAttribute('data-state', 'off');
  });
});

// #553. Forced colors drops box-shadow and this recipe removes the outline, so the focus ring alone left no
// indicator. A system-color outline stands in for it behind `forced-colors:`, over its unconditional outline
// removal.
describe('Toggle forced-colors focus (#553)', () => {
  const focus = {
    style: 'forced-colors:focus-visible:outline-solid',
    width: 'forced-colors:focus-visible:outline-(length:--focus-width)',
    offset: 'forced-colors:focus-visible:outline-offset-(--focus-offset)',
    color: 'forced-colors:focus-visible:outline-[color:Highlight]'
  } as const;
  const indicator = Object.values(focus);
  const normalOutline = (element: Element) =>
    [...element.classList].filter((name) => /(?:^|[:\]])-?outline-/.test(name) && !name.startsWith('forced-colors:'));

  it('draws a system-color outline on the button while off and while pressed', () => {
    const { rerender } = render(<Toggle pressed={false}>Show grid</Toggle>);
    expect(screen.getByRole('button', { name: 'Show grid' })).toHaveClass(...indicator);
    rerender(<Toggle pressed={true}>Show grid</Toggle>);
    expect(screen.getByRole('button', { name: 'Show grid' })).toHaveClass(...indicator);
  });

  it('adds no normal-mode outline utility: the ring stays the only focus paint', () => {
    render(<Toggle>Show grid</Toggle>);
    const button = screen.getByRole('button', { name: 'Show grid' });
    // Toggle removes the outline unconditionally, not only on focus-visible.
    expect(button).toHaveClass('outline-none', 'focus-visible:[box-shadow:var(--shadow-focus)]');
    expect(normalOutline(button)).toEqual(['outline-none']);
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
        [focus.style, 'outline-none'],
        [focus.width, 'outline-none'],
        [focus.style, focus.width]
      ] as const) {
        expect(beats(css, winner, loser), `${winner} over ${loser}`).toBe(true);
        // Negative control: the ranking helper must also say no.
        expect(beats(css, loser, winner), `${loser} over ${winner}`).toBe(false);
      }
      for (const [candidate, declaration] of [
        ['outline-none', 'outline-style: none'],
        ['focus-visible:[box-shadow:var(--shadow-focus)]', '--shadow-focus']
      ] as const) {
        const emitted = findEmitted(css, candidate);
        expect(emitted?.conditions, candidate).toEqual([]);
        expect(emitted?.declarations, candidate).toContain(declaration);
      }
    });
  });
});
