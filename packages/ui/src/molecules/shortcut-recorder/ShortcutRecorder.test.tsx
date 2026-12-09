import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ShortcutRecorder, type ShortcutRecorderValue } from '../../index';

const existing = { modifiers: ['ctrl', 'shift'], key: 'k' } satisfies ShortcutRecorderValue;
const invalid = 'Use at least one modifier and one other key.';
const recordButton = () => screen.getByRole('button', { name: 'Record shortcut' });
const status = () => screen.getByRole('status');
const stateRoot = () => recordButton().closest('.eg-shortcut-recorder');
const keycaps = () => Array.from(status().querySelectorAll('kbd'), (keycap) => keycap.textContent);

describe('ShortcutRecorder public contract', () => {
  it('displays the initial value as one Kbd per key; later defaultValue props are inert', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <ShortcutRecorder defaultValue={existing} onValueChange={onValueChange} className='mt-1 mt-2 self-end' />
    );
    expect(stateRoot()).toHaveAttribute('data-state', 'idle');
    expect(stateRoot()).toHaveClass('eg-shortcut-recorder', 'mt-2', 'self-end');
    expect(stateRoot()).not.toHaveClass('mt-1');
    expect(keycaps()).toEqual(['Ctrl', 'Shift', 'K']);
    expect(within(status()).getByText('K', { selector: 'kbd' })).toHaveClass('eg-kbd');
    expect(recordButton()).toHaveAccessibleDescription('Ctrl Shift K');
    expect(screen.getByRole('button', { name: 'Clear shortcut' })).toBeVisible();
    rerender(<ShortcutRecorder defaultValue={null} onValueChange={onValueChange} />);
    expect(keycaps()).toEqual(['Ctrl', 'Shift', 'K']);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('composes the small record button, clear button and keycaps without changing the saved chord', () => {
    const onValueChange = vi.fn();
    render(<ShortcutRecorder defaultValue={existing} onValueChange={onValueChange} size='sm' />);
    const record = recordButton();
    const clear = screen.getByRole('button', { name: 'Clear shortcut' });
    expect(record).toHaveClass('size-8', 'rounded-full');
    expect(record).not.toHaveClass('size-12');
    expect(clear).toHaveClass('min-h-10');
    expect(clear).not.toHaveClass('min-h-14');
    expect(record.parentElement).toHaveClass('gap-4');
    expect(clear.parentElement).toBe(record.parentElement);
    expect(keycaps()).toEqual(['Ctrl', 'Shift', 'K']);
    for (const text of ['Ctrl', 'Shift', 'K']) {
      const keycap = within(status()).getByText(text, { selector: 'kbd' });
      expect(keycap).toHaveClass('eg-kbd', 'px-1', 'py-0');
      expect(keycap).not.toHaveClass('px-1.5');
      expect(keycap).not.toHaveClass('py-0.5');
    }
    expect(record).toHaveAccessibleDescription('Ctrl Shift K');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('keeps the existing record and clear sizes and keycap padding for the default and explicit md', () => {
    const { rerender } = render(<ShortcutRecorder defaultValue={existing} />);
    const expectOriginalSizes = () => {
      expect(recordButton()).toHaveClass('size-12');
      expect(recordButton().parentElement).toHaveClass('gap-3');
      expect(screen.getByRole('button', { name: 'Clear shortcut' })).toHaveClass('min-h-14');
      expect(within(status()).getByText('Ctrl', { selector: 'kbd' })).toHaveClass('px-1.5', 'py-0.5');
    };
    expectOriginalSizes();
    rerender(<ShortcutRecorder defaultValue={existing} size='md' />);
    expectOriginalSizes();
  });

  it('announces empty and starts only on a native keyboard activation', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<ShortcutRecorder onValueChange={onValueChange} />);
    const live = status();
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).toHaveAttribute('aria-atomic', 'true');
    expect(within(live).getByText('No shortcut')).toBeVisible();
    expect(keycaps()).toEqual([]);
    expect(stateRoot()).toHaveAttribute('data-state', 'empty');
    expect(screen.queryByRole('button', { name: 'Clear shortcut' })).not.toBeInTheDocument();

    await user.tab();
    expect(recordButton()).toHaveFocus();
    expect(recordButton()).toHaveClass('focus-visible:shadow-focus');
    await user.keyboard('{Control>}k{/Control}');
    expect(stateRoot()).toHaveAttribute('data-state', 'empty');
    expect(screen.queryByText('Press the keys…')).not.toBeInTheDocument();
    expect(onValueChange).not.toHaveBeenCalled();

    await user.keyboard('{Enter}');
    expect(stateRoot()).toHaveAttribute('data-state', 'recording');
    expect(status()).toBe(live);
    expect(within(live).getByText('Press the keys…')).toBeVisible();
    expect(recordButton()).toHaveAccessibleDescription('No shortcut Press the keys…');
    expect(recordButton()).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('captures one key, normalizing modifier order and letter case regardless of press order', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<ShortcutRecorder onValueChange={onValueChange} />);
    await user.click(recordButton());
    await user.keyboard('{Meta>}{Shift>}{Alt>}{Control>}K{/Control}{/Alt}{/Shift}{/Meta}');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ modifiers: ['ctrl', 'alt', 'shift', 'meta'], key: 'k' });
    expect(stateRoot()).toHaveAttribute('data-state', 'idle');
    expect(keycaps()).toEqual(['Ctrl', 'Alt', 'Shift', 'Meta', 'K']);
    expect(status()).toHaveTextContent('Shortcut captured.');
    expect(screen.queryByText('Press the keys…')).not.toBeInTheDocument();
    expect(screen.queryByText(invalid)).not.toBeInTheDocument();
    expect(recordButton()).toHaveFocus();
    await user.keyboard('{Control>}p{/Control}');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(keycaps()).toEqual(['Ctrl', 'Alt', 'Shift', 'Meta', 'K']);
  });

  it.each([
    ['modifier-only', '{Control}{Alt}{Shift}{Meta}'],
    ['modifier-less', 'x'],
    ['unidentified', '{Control>}{Unidentified}{/Control}']
  ])('rejects %s input inline without changing the saved value, then accepts a chord', async (_kind, keys) => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<ShortcutRecorder defaultValue={existing} onValueChange={onValueChange} />);
    await user.click(recordButton());
    await user.keyboard(keys);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(keycaps()).toEqual(['Ctrl', 'Shift', 'K']);
    expect(stateRoot()).toHaveAttribute('data-state', 'recording');
    expect(within(status()).getByText(invalid)).toBeVisible();
    expect(within(status()).getByText('Press the keys…')).toBeVisible();
    expect(recordButton()).not.toHaveAttribute('aria-invalid');
    expect(recordButton()).toHaveFocus();

    await user.keyboard('{Meta>}{ArrowLeft}{/Meta}');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ modifiers: ['meta'], key: 'ArrowLeft' });
    expect(keycaps()).toEqual(['Meta', 'ArrowLeft']);
    expect(stateRoot()).toHaveAttribute('data-state', 'idle');
    expect(screen.queryByText(invalid)).not.toBeInTheDocument();
    expect(screen.queryByText('Press the keys…')).not.toBeInTheDocument();
  });

  it('does not capture repeat or composition events as the next key', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<ShortcutRecorder onValueChange={onValueChange} />);
    await user.click(recordButton());
    fireEvent.keyDown(recordButton(), { key: 'k', ctrlKey: true, repeat: true });
    expect(stateRoot()).toHaveAttribute('data-state', 'recording');
    expect(screen.queryByText(invalid)).not.toBeInTheDocument();
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.keyDown(recordButton(), { key: 'k', ctrlKey: true, isComposing: true });
    expect(within(status()).getByText(invalid)).toBeVisible();
    expect(stateRoot()).toHaveAttribute('data-state', 'recording');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(keycaps()).toEqual([]);
  });

  it('cancels on Escape with no emission, retaining focus and the previous value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<ShortcutRecorder defaultValue={existing} onValueChange={onValueChange} />);
    await user.click(recordButton());
    await user.keyboard('x{Control>}{Escape}{/Control}');
    expect(stateRoot()).toHaveAttribute('data-state', 'idle');
    expect(keycaps()).toEqual(['Ctrl', 'Shift', 'K']);
    expect(status()).toHaveTextContent('Recording canceled.');
    expect(screen.queryByText('Press the keys…')).not.toBeInTheDocument();
    expect(screen.queryByText(invalid)).not.toBeInTheDocument();
    expect(recordButton()).toHaveFocus();
    await user.keyboard('{Control>}j{/Control}');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it.each([false, true])('lets Tab navigation blur and cancel; backward: %s', async (shift) => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <>
        <button type='button'>Before</button>
        <ShortcutRecorder onValueChange={onValueChange} />
        <button type='button'>After</button>
      </>
    );
    await user.click(recordButton());
    await user.keyboard('x');
    await user.tab({ shift });
    expect(screen.getByRole('button', { name: shift ? 'Before' : 'After' })).toHaveFocus();
    expect(stateRoot()).toHaveAttribute('data-state', 'empty');
    expect(status()).toHaveTextContent('No shortcut');
    expect(status()).toHaveTextContent('Recording canceled.');
    expect(screen.queryByText('Press the keys…')).not.toBeInTheDocument();
    expect(screen.queryByText(invalid)).not.toBeInTheDocument();
    await user.keyboard('{Alt>}p{/Alt}');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('clears via keyboard without submitting the form or losing focus to the document', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onSubmit = vi.fn();
    render(
      <form onSubmit={onSubmit}>
        <ShortcutRecorder defaultValue={existing} onValueChange={onValueChange} />
      </form>
    );
    const clear = screen.getByRole('button', { name: 'Clear shortcut' });
    expect(recordButton()).toHaveAttribute('type', 'button');
    expect(clear).toHaveAttribute('type', 'button');
    await user.tab();
    expect(recordButton()).toHaveFocus();
    await user.tab();
    expect(clear).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(clear).not.toBeInTheDocument();
    expect(recordButton()).toHaveFocus();
    expect(stateRoot()).toHaveAttribute('data-state', 'empty');
    expect(keycaps()).toEqual([]);
    expect(within(status()).getByText('No shortcut')).toBeVisible();
  });

  it('shows and describes the consumer error independently of capture feedback', async () => {
    const user = userEvent.setup();
    const error = 'Another program already owns this shortcut.';
    const { rerender } = render(<ShortcutRecorder value={existing} error={error} />);
    expect(within(status()).getByText(error)).toBeVisible();
    expect(recordButton()).toHaveAttribute('aria-invalid', 'true');
    expect(recordButton()).toHaveAccessibleDescription(`Ctrl Shift K ${error}`);
    await user.click(recordButton());
    await user.keyboard('x');
    expect(within(status()).getByText(error)).toBeVisible();
    expect(within(status()).getByText(invalid)).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.queryByText(invalid)).not.toBeInTheDocument();
    expect(within(status()).getByText(error)).toBeVisible();
    expect(recordButton()).toHaveAttribute('aria-invalid', 'true');
    rerender(<ShortcutRecorder value={existing} error='' />);
    expect(screen.queryByText(error)).not.toBeInTheDocument();
    expect(recordButton()).not.toHaveAttribute('aria-invalid');
    expect(keycaps()).toEqual(['Ctrl', 'Shift', 'K']);
  });

  it('proposes capture and clear in controlled mode; only the consumer updates the display', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <ShortcutRecorder value={null} defaultValue={existing} onValueChange={onValueChange} />
    );
    expect(within(status()).getByText('No shortcut')).toBeVisible();
    await user.click(recordButton());
    await user.keyboard('{Alt>}[Space]{/Alt}');
    const next = { modifiers: ['alt'], key: 'Space' } satisfies ShortcutRecorderValue;
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(next);
    expect(stateRoot()).toHaveAttribute('data-state', 'empty');
    expect(keycaps()).toEqual([]);
    expect(status()).toHaveTextContent('No shortcut');

    rerender(<ShortcutRecorder value={next} onValueChange={onValueChange} />);
    expect(keycaps()).toEqual(['Alt', 'Space']);
    await user.click(screen.getByRole('button', { name: 'Clear shortcut' }));
    expect(onValueChange).toHaveBeenNthCalledWith(2, null);
    expect(keycaps()).toEqual(['Alt', 'Space']);
    expect(screen.getByRole('button', { name: 'Clear shortcut' })).toBeVisible();

    rerender(<ShortcutRecorder value={null} onValueChange={onValueChange} />);
    expect(onValueChange).toHaveBeenCalledTimes(2);
    expect(stateRoot()).toHaveAttribute('data-state', 'empty');
    expect(within(status()).getByText('No shortcut')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Clear shortcut' })).not.toBeInTheDocument();
  });

  it('uses localized labels, prompts, feedback and keycaps without changing the payload', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <ShortcutRecorder
        onValueChange={onValueChange}
        messages={{
          record: 'Set hotkey',
          clear: 'Remove hotkey',
          empty: 'Not assigned',
          recording: 'Waiting for a chord…',
          invalid: 'Hold a modifier and try again.',
          canceled: 'Stopped listening.',
          captured: 'Hotkey captured.',
          modifierLabel: (modifier) => modifier.toUpperCase(),
          keyLabel: (key) => `Key ${key}`
        }}
      />
    );
    const record = screen.getByRole('button', { name: 'Set hotkey' });
    expect(within(status()).getByText('Not assigned')).toBeVisible();
    await user.click(record);
    expect(within(status()).getByText('Waiting for a chord…')).toBeVisible();
    await user.keyboard('x');
    expect(within(status()).getByText('Hold a modifier and try again.')).toBeVisible();
    await user.keyboard('{Escape}');
    expect(status()).toHaveTextContent('Stopped listening.');
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(record);
    await user.keyboard('{Control>}k{/Control}');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith({ modifiers: ['ctrl'], key: 'k' });
    expect(keycaps()).toEqual(['CTRL', 'Key k']);
    expect(status()).toHaveTextContent('Hotkey captured.');
    expect(screen.getByRole('button', { name: 'Remove hotkey' })).toBeVisible();
  });

  it('keeps status ids instance-specific, preserving a consumer-provided accessible name and description', () => {
    render(
      <>
        <p id='command-name'>Launcher hotkey</p>
        <p id='command-help'>Opens the launcher</p>
        <ShortcutRecorder aria-labelledby='command-name' aria-describedby='command-help' />
        <ShortcutRecorder messages={{ record: 'Record a second shortcut' }} />
      </>
    );
    const first = screen.getByRole('button', { name: 'Launcher hotkey' });
    const second = screen.getByRole('button', { name: 'Record a second shortcut' });
    const [firstStatus, secondStatus] = screen.getAllByRole('status');
    expect(firstStatus?.id).toBeTruthy();
    expect(secondStatus?.id).toBeTruthy();
    expect(firstStatus?.id).not.toBe(secondStatus?.id);
    expect(first).toHaveAttribute('aria-describedby', `command-help ${firstStatus?.id}`);
    expect(first).toHaveAccessibleDescription('Opens the launcher No shortcut');
    expect(second).toHaveAttribute('aria-describedby', secondStatus?.id);
    expect(second).toHaveAccessibleDescription('No shortcut');
  });
});
