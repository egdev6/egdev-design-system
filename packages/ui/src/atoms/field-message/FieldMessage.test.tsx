import { render, renderHook, screen } from '@testing-library/react';
import type { ComponentProps, ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { FieldMessage, type FieldMessageProps, type FieldMessageTone } from '../../index';
import { useFieldMessage } from './useFieldMessage';

const cases = [
  ['description', 'text-fg-muted', undefined],
  ['info', 'text-status-info', 'info'],
  ['warning', 'text-status-warning', 'alert'],
  ['success', 'text-status-success', 'circle-check'],
  ['error', 'text-status-danger', 'circle-alert']
] as const;

describe('FieldMessage', () => {
  it('defaults to a neutral paragraph without an icon, live region or state', () => {
    const { container } = render(
      <FieldMessage id='help' className='mt-2' data-source='consumer'>
        Additional context
      </FieldMessage>
    );
    const root = container.querySelector('p');
    expect(root).toHaveClass('eg-field-message', 'text-fg-muted', 'mt-2');
    expect(root).toHaveAttribute('id', 'help');
    expect(root).toHaveAttribute('data-source', 'consumer');
    expect(root).toHaveTextContent('Additional context');
    expect(root).not.toHaveAttribute('role');
    expect(root).not.toHaveAttribute('aria-live');
    expect(root).not.toHaveAttribute('data-state');
    expect(root?.querySelector('svg')).toBeNull();
  });

  it.each(cases)('renders %s with its token color and derived decorative glyph', (tone, color, icon) => {
    const { container } = render(<FieldMessage tone={tone}>Message in text</FieldMessage>);
    const root = container.querySelector('.eg-field-message');
    expect(root).toHaveClass(color, 'm-0', 'gap-1.5');
    const { result } = renderHook(() => useFieldMessage({ children: 'Message in text', tone }));
    expect(result.current.icon).toBe(icon);
    if (icon) {
      const svg = root?.querySelector('svg');
      expect(svg).toHaveClass('eg-icon', 'size-4', 'shrink-0');
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).toHaveAttribute('focusable', 'false');
    } else {
      expect(root?.querySelector('svg')).toBeNull();
    }
    expect(container.querySelector('[role], [aria-live], [aria-invalid], [tabindex]')).toBeNull();
  });

  it('supports explicit decorative icon overrides and native announcement opt-in', () => {
    const { container } = render(
      <FieldMessage tone='success' icon='check' role='status' aria-live='polite'>
        Saved successfully
      </FieldMessage>
    );
    const root = screen.getByRole('status');
    expect(root).toHaveTextContent('Saved successfully');
    expect(root).toHaveAttribute('aria-live', 'polite');
    expect(container.querySelectorAll('[role]')).toHaveLength(1);
    expect(container.querySelector('svg circle')).toBeNull();
  });

  it('renders the physical left arrow as an explicit decorative icon override', () => {
    const { container } = render(<FieldMessage icon='arrow-left'>Go back</FieldMessage>);
    expect(screen.getByText('Go back')).toBeInTheDocument();
    const svg = container.querySelector('svg.eg-icon');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
    expect([...(svg?.querySelectorAll('path') ?? [])].map((path) => path.getAttribute('d'))).toEqual([
      'M19 12h-14',
      'm12 5-7 7 7 7'
    ]);
  });

  it('omits empty messages and recovers without an empty live region or icon shell', () => {
    const { container, rerender } = render(
      <FieldMessage tone='error' role='alert'>
        {''}
      </FieldMessage>
    );
    expect(container).toBeEmptyDOMElement();
    rerender(<FieldMessage tone='error'>Required value</FieldMessage>);
    expect(screen.getByText('Required value')).toBeInTheDocument();
    rerender(<FieldMessage>{''}</FieldMessage>);
    expect(container).toBeEmptyDOMElement();
  });

  it('updates appearance without replacing its root or moving focus from the control', () => {
    const view = (tone: FieldMessageTone) => (
      <>
        <input aria-label='Title' aria-describedby='message' />
        <FieldMessage id='message' tone={tone}>
          Check this value
        </FieldMessage>
      </>
    );
    const { container, rerender } = render(view('description'));
    const input = screen.getByRole('textbox', { name: 'Title' });
    const root = container.querySelector('.eg-field-message');
    input.focus();
    rerender(view('error'));
    expect(container.querySelector('.eg-field-message')).toBe(root);
    expect(input).toHaveFocus();
    expect(input).toHaveAccessibleDescription('Check this value');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(root).toHaveClass('text-status-danger');
  });

  it('keeps rich content inside the description after HTML parsing', () => {
    const html = renderToStaticMarkup(
      <FieldMessage id='storage' tone='description'>
        <p>
          Use <code>~/.config/quorb</code> or see <a href='#storage-guide'>the guide</a>.
        </p>
      </FieldMessage>
    );
    const description = new DOMParser().parseFromString(html, 'text/html').getElementById('storage');
    // Parsed documents have no browsing context; inspect their DOM without jest-dom window checks.
    expect(description?.querySelector('code')?.textContent).toBe('~/.config/quorb');
    expect(description?.querySelector('a')?.getAttribute('href')).toBe('#storage-guide');
    expect(description?.className.split(' ')).toEqual(
      expect.arrayContaining(['eg-field-message', 'text-fg-muted', 'text-label-default'])
    );
    expect(description?.querySelector('svg')).toBeNull();
    expect(description?.hasAttribute('aria-live')).toBe(false);
    expect(description?.hasAttribute('tabindex')).toBe(false);
  });

  it('omits empty description nodes without dropping numeric content', () => {
    const { container, rerender } = render(
      <>
        <FieldMessage>{null}</FieldMessage>
        <FieldMessage>{undefined}</FieldMessage>
        <FieldMessage>{false}</FieldMessage>
        <FieldMessage>{true}</FieldMessage>
      </>
    );
    expect(container).toBeEmptyDOMElement();
    rerender(<FieldMessage>{0}</FieldMessage>);
    expect(screen.getByText('0')).toBeVisible();
  });

  it.each(['info', 'warning', 'success', 'error'] as const)('keeps the plain-text paragraph for %s', (tone) => {
    render(<FieldMessage tone={tone}>Message in text</FieldMessage>);
    expect(screen.getByRole('paragraph')).toHaveTextContent('Message in text');
  });

  it('accepts rich content only for default or explicit description, without exposing ref or asChild', () => {
    type Rich = { children: ReactElement };
    expectTypeOf<ComponentProps<typeof FieldMessage>>().toEqualTypeOf<FieldMessageProps>();
    expectTypeOf<Rich>().toExtend<FieldMessageProps>();
    expectTypeOf<Rich & { tone: 'description' }>().toExtend<FieldMessageProps>();
    expectTypeOf<Rich & { tone: 'info' }>().not.toExtend<FieldMessageProps>();
    expectTypeOf<Rich & { tone: 'warning' }>().not.toExtend<FieldMessageProps>();
    expectTypeOf<Rich & { tone: 'success' }>().not.toExtend<FieldMessageProps>();
    expectTypeOf<Rich & { tone: 'error' }>().not.toExtend<FieldMessageProps>();
    expectTypeOf<{ children: string; tone?: FieldMessageTone }>().toExtend<FieldMessageProps>();
    // @ts-expect-error No asChild API is exposed.
    const slotted: FieldMessageProps = { children: 'Text', asChild: true };
    // @ts-expect-error The tone enum is closed.
    const unsupported: FieldMessageTone = 'danger';
    void [slotted, unsupported];
  });
});
