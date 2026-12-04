import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { beats, buildProductionCss, declared, findEmitted } from '../../test/css-output';
import { Checkbox } from './Checkbox.js';
import { useCheckbox } from './useCheckbox.js';

// jsdom has no layout observer; Radix uses it only to size the hidden form input.
beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {
        /* Layout is not evaluated in jsdom. */
      }
      unobserve() {
        /* No real observation was registered. */
      }
      disconnect() {
        /* No real observation was registered. */
      }
    }
  );
});
afterAll(() => vi.unstubAllGlobals());

describe('Checkbox public contract', () => {
  it('derives Radix defaults and per-part classes without owning checked state', () => {
    const { result } = renderHook(() => useCheckbox({ 'aria-label': 'Subscribe', className: 'ms-1 ms-2' }));
    expect(result.current.rootProps.defaultChecked).toBe(false);
    expect(result.current.rootProps.value).toBe('on');
    expect(result.current.rootProps.disabled).toBe(false);
    expect(result.current.rootProps.required).toBe(false);
    expect(result.current.rootProps.className).toContain('eg-checkbox');
    expect(result.current.rootProps.className).toContain('ms-2');
    expect(result.current.rootProps.className).not.toContain('ms-1');
    expect(result.current.indicatorProps.className).toContain('text-action-primary-solid-fg');
    expect(result.current.iconProps.className).toBe('size-3');
  });

  it('renders a bare unchecked checkbox button with a forwarded ref and native attributes', () => {
    const ref = createRef<HTMLButtonElement>();
    render(<Checkbox ref={ref} aria-label='Subscribe' aria-describedby='hint' data-owner='form' />);
    const checkbox = screen.getByRole('checkbox', { name: 'Subscribe' });
    expect(checkbox.tagName).toBe('BUTTON');
    expect(ref.current === checkbox).toBe(true);
    expect(checkbox).toHaveClass('eg-checkbox', 'size-4.5', 'box-border', 'p-0', 'border-solid');
    expect(checkbox).toHaveAttribute('type', 'button');
    expect(checkbox).toHaveAttribute('aria-checked', 'false');
    expect(checkbox).toHaveAttribute('data-state', 'unchecked');
    expect(checkbox).toHaveAttribute('aria-describedby', 'hint');
    expect(checkbox).toHaveAttribute('data-owner', 'form');
    expect(checkbox.querySelector('svg')).toBeNull();
    expect(checkbox).not.toHaveClass('eg-check');
  });

  it('lets Radix toggle on click and Space, but not Enter', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Checkbox aria-label='Subscribe' onCheckedChange={onCheckedChange} />);
    const checkbox = screen.getByRole('checkbox', { name: 'Subscribe' });
    await user.tab();
    expect(checkbox).toHaveFocus();
    await user.keyboard('[Space]');
    expect(checkbox).toBeChecked();
    await user.keyboard('[Enter]');
    expect(checkbox).toBeChecked();
    await user.click(checkbox);
    expect(checkbox).not.toBeChecked();
    expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
  });

  it('keeps controlled state authoritative and never notifies for incoming props', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    const { rerender } = render(<Checkbox aria-label='Subscribe' checked={false} onCheckedChange={onCheckedChange} />);
    const checkbox = screen.getByRole('checkbox');
    await user.click(checkbox);
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true);
    expect(checkbox).not.toBeChecked();
    rerender(<Checkbox aria-label='Subscribe' checked='indeterminate' onCheckedChange={onCheckedChange} />);
    expect(checkbox).toHaveAttribute('aria-checked', 'mixed');
    rerender(<Checkbox aria-label='Subscribe' checked={true} onCheckedChange={onCheckedChange} />);
    expect(checkbox).toBeChecked();
    expect(onCheckedChange).toHaveBeenCalledTimes(1);
  });

  it.each(['click', 'Space'] as const)('moves an uncontrolled mixed state to true on %s', async (action) => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Checkbox aria-label='Select all' defaultChecked='indeterminate' onCheckedChange={onCheckedChange} />);
    const checkbox = screen.getByRole('checkbox');
    expect(checkbox).toHaveAttribute('aria-checked', 'mixed');
    expect(checkbox).toHaveAttribute('data-state', 'indeterminate');
    const indicator = checkbox.querySelector('span');
    expect(indicator).toHaveAttribute('data-state', 'indeterminate');
    expect(indicator?.querySelectorAll('.eg-icon')).toHaveLength(2);
    for (const icon of checkbox.querySelectorAll('svg')) {
      expect(icon).toHaveAttribute('aria-hidden', 'true');
      expect(icon).toHaveClass('size-3');
    }
    if (action === 'click') {
      await user.click(checkbox);
    } else {
      await user.tab();
      await user.keyboard('[Space]');
    }
    expect(checkbox).toBeChecked();
    expect(indicator).toHaveAttribute('data-state', 'checked');
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('supports checked initialization without turning it into controlled state', async () => {
    const user = userEvent.setup();
    render(<Checkbox aria-label='Subscribe' defaultChecked={true} />);
    const checkbox = screen.getByRole('checkbox');
    expect(checkbox).toBeChecked();
    await user.click(checkbox);
    expect(checkbox).not.toBeChecked();
  });

  it('does not focus or activate when disabled', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(
      <>
        <Checkbox aria-label='Subscribe' disabled={true} defaultChecked={true} onCheckedChange={onCheckedChange} />
        <button type='button'>Next</button>
      </>
    );
    const checkbox = screen.getByRole('checkbox');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    fireEvent.click(checkbox);
    expect(checkbox).toBeDisabled();
    expect(checkbox).toHaveAttribute('data-disabled');
    expect(checkbox).toBeChecked();
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(checkbox).toHaveClass('disabled:opacity-45', 'disabled:pointer-events-none', 'disabled:cursor-not-allowed');
  });

  it('uses a consumer label for naming and activation', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Checkbox id='subscription' aria-describedby='subscription-hint' />
        <label htmlFor='subscription'>Notify subscribers</label>
        <p id='subscription-hint'>Saved with the form</p>
      </>
    );
    const checkbox = screen.getByRole('checkbox', { name: 'Notify subscribers' });
    expect(checkbox).toHaveAccessibleDescription('Saved with the form');
    await user.click(screen.getByText('Notify subscribers'));
    expect(checkbox).toBeChecked();
  });

  it('forwards invalid semantics with unchecked-only border and state-specific focus recipes', () => {
    render(<Checkbox aria-label='Accept terms' aria-invalid='true' />);
    const checkbox = screen.getByRole('checkbox');
    expect(checkbox).toHaveAttribute('aria-invalid', 'true');
    expect(checkbox).toHaveClass('aria-invalid:data-[state=unchecked]:border-status-danger');
    expect(checkbox).toHaveClass('aria-invalid:data-[state=unchecked]:border-(length:--border-width-invalid)');
    expect(checkbox).toHaveClass('aria-invalid:data-[state=unchecked]:bg-status-danger-bg');
    expect(checkbox).toHaveClass('focus-visible:shadow-[var(--shadow-focus)]');
    for (const state of ['checked', 'indeterminate']) {
      expect(checkbox).toHaveClass(`data-[state=${state}]:focus-visible:shadow-[var(--shadow-focus)]`);
    }
  });

  it('submits Radix form values only when checked, preserves required and resets', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <form aria-label='Preferences'>
        <Checkbox aria-label='Subscription' name='subscription' value='yes' required={true} />
        <Checkbox aria-label='Default value' name='default' defaultChecked={true} />
        <Checkbox aria-label='Disabled value' name='disabled' disabled={true} defaultChecked={true} />
      </form>
    );
    const form = screen.getByRole('form') as HTMLFormElement;
    const checkbox = screen.getByRole('checkbox', { name: 'Subscription' });
    const input = container.querySelector('input[name="subscription"]');
    expect(input).toHaveAttribute('required');
    expect(new FormData(form).get('subscription')).toBeNull();
    expect(new FormData(form).get('default')).toBe('on');
    expect(new FormData(form).get('disabled')).toBeNull();
    await user.click(checkbox);
    expect(new FormData(form).get('subscription')).toBe('yes');
    act(() => form.reset());
    expect(checkbox).not.toBeChecked();
    expect(new FormData(form).get('subscription')).toBeNull();
  });
});

// #553. Forced colors drops box-shadow and this recipe removes the outline, so the focus ring alone left no
// indicator. A system-color outline stands in for it behind `forced-colors:`.
describe('Checkbox forced-colors focus (#553)', () => {
  const focus = {
    style: 'forced-colors:focus-visible:outline-solid',
    width: 'forced-colors:focus-visible:outline-(length:--focus-width)',
    offset: 'forced-colors:focus-visible:outline-offset-(--focus-offset)',
    color: 'forced-colors:focus-visible:outline-[color:Highlight]'
  } as const;
  const indicator = Object.values(focus);
  const normalOutline = (element: Element) =>
    [...element.classList].filter((name) => /(?:^|[:\]])-?outline-/.test(name) && !name.startsWith('forced-colors:'));

  it('draws a system-color outline on the focus target while unchecked, checked and indeterminate', () => {
    const { rerender } = render(<Checkbox aria-label='Subscribe' />);
    expect(screen.getByRole('checkbox', { name: 'Subscribe' })).toHaveClass(...indicator);
    for (const checked of [true, 'indeterminate'] as const) {
      rerender(<Checkbox aria-label='Subscribe' checked={checked} onCheckedChange={vi.fn()} />);
      expect(screen.getByRole('checkbox', { name: 'Subscribe' })).toHaveClass(...indicator);
    }
  });

  it('adds no normal-mode outline utility: the ring stays the only focus paint', () => {
    render(<Checkbox aria-label='Subscribe' />);
    const checkbox = screen.getByRole('checkbox', { name: 'Subscribe' });
    expect(checkbox).toHaveClass('focus-visible:outline-none', 'focus-visible:shadow-[var(--shadow-focus)]');
    expect(normalOutline(checkbox)).toEqual(['focus-visible:outline-none']);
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
