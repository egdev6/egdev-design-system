import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TipCard } from '../tip-card';
import { Carousel, type CarouselItem, type CarouselProps } from './index';
import { useCarousel } from './useCarousel.js';

const items: [CarouselItem, CarouselItem, CarouselItem] = [
  { value: 'a', label: 'Alpha', children: <p>First information</p> },
  { value: 'b', label: 'Beta', children: <p>Second information</p> },
  { value: 'c', label: 'Gamma', children: <p>Third information</p> }
];
const slides = () =>
  screen.getAllByRole('group').filter((node) => node.getAttribute('aria-roledescription') === 'slide');
const current = () => slides().find((node) => node.getAttribute('aria-current') === 'true');
const counterWith = (text: string) =>
  screen.getByText((_, node) => node?.getAttribute('aria-hidden') === 'true' && node.textContent === text);
const track = () =>
  document.getElementById(
    screen.getByRole('button', { name: 'Next slide' }).getAttribute('aria-controls') ?? ''
  ) as HTMLDivElement;

function geometry(rtl = false, initialPitch = 100) {
  const viewport = track();
  let offset = 0;
  let pitch = initialPitch;
  const rect = (left: number) => ({
    left,
    right: left + 100,
    width: 100,
    top: 0,
    bottom: 100,
    height: 100,
    x: left,
    y: 0,
    toJSON: () => ({})
  });
  vi.spyOn(viewport, 'getBoundingClientRect').mockImplementation(() => rect(0));
  slides().forEach((slide, index) => {
    vi.spyOn(slide, 'getBoundingClientRect').mockImplementation(() => rect((rtl ? -index : index) * pitch - offset));
  });
  const scrollBy = vi.fn((options: ScrollToOptions) => {
    offset += options.left ?? 0;
  });
  const scrollTo = vi.fn((options: ScrollToOptions) => {
    offset = options.left ?? offset;
  });
  Object.defineProperty(viewport, 'scrollBy', { configurable: true, value: scrollBy });
  Object.defineProperty(viewport, 'scrollTo', { configurable: true, value: scrollTo });
  Object.defineProperty(viewport, 'scrollLeft', { configurable: true, get: () => offset });
  return {
    viewport,
    scrollBy,
    scrollTo,
    setOffset: (value: number) => {
      offset = value;
    },
    setPitch: (value: number) => {
      pitch = value;
    }
  };
}

function animatedGeometry() {
  const result = geometry();
  const move = result.scrollTo.getMockImplementation();
  result.scrollTo.mockImplementation((options: ScrollToOptions) => {
    if (options.behavior !== 'smooth') {
      move?.(options);
    }
  });
  return result;
}

function mockReducedMotion() {
  const matchMedia = vi.fn(() => ({ matches: false }));
  vi.stubGlobal('matchMedia', matchMedia);
  return matchMedia;
}

const mouseDown = { pointerType: 'mouse', button: 0, isPrimary: true, pointerId: 1, clientX: 100, clientY: 0 };
const mouseMove = { pointerType: 'mouse', pointerId: 1, clientX: 0, clientY: 0 };

/**
 * One stable wrapper per call, so a block can run once per variant without edits to its bodies and a
 * `rerender` never sees a new component type (which would remount the Carousel).
 */
function withVariant(variant: CarouselProps['variant']) {
  return function CarouselWithVariant(props: CarouselProps) {
    return <Carousel variant={variant} {...props} />;
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('Carousel public contract v0.1', () => {
  it.each(['default', 'full-width'] as const)(
    'reserves target spacing between native controls with the %s track',
    (trackLayout) => {
      render(<Carousel label='Highlights' items={items} defaultValue='b' trackLayout={trackLayout} />);
      const previous = screen.getByRole('button', { name: 'Previous slide' });
      const next = screen.getByRole('button', { name: 'Next slide' });
      const controls = previous.parentElement;
      expect(controls).toBe(next.parentElement);
      expect(controls).toHaveClass('gap-3');
      expect(controls).not.toHaveClass('gap-2');
      expect(previous).toBeEnabled();
      expect(next).toBeEnabled();
      expect(previous).toHaveClass('after:size-14');
      expect(next).toHaveClass('after:size-14');
    }
  );

  it('preserves one request from each native control in the controlled middle state', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Carousel label='Highlights' items={items} value='b' onValueChange={onValueChange} />);
    await user.click(screen.getByRole('button', { name: 'Previous slide' }));
    await user.click(screen.getByRole('button', { name: 'Next slide' }));
    expect(onValueChange.mock.calls).toEqual([['a'], ['c']]);
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
  });

  it('derives hook defaults without a fabricated initial identity', () => {
    const { result } = renderHook(() => useCarousel({ label: 'Highlights', items }));
    expect(result.current.rootProps['data-state']).toBe('idle');
    expect(result.current.progress).toBeCloseTo(100 / 3);
    expect(result.current.counter).toBe('01 / 03');
  });

  it('names the collection and slides, composes atoms, and keeps all content readable', () => {
    render(
      <Carousel
        label='Highlights'
        items={items}
        className='w-full mt-4'
        data-example='pass'
        aria-describedby='external'
      />
    );
    const root = screen.getByRole('group', { name: 'Highlights' });
    expect(root).toHaveClass('eg-carousel', 'w-full', 'mt-4');
    expect(root).toHaveAttribute('data-example', 'pass');
    expect(root.getAttribute('aria-describedby')).toContain('external');
    expect(root).toHaveAttribute('aria-roledescription', 'carousel');
    expect(slides()).toHaveLength(3);
    expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    expect(slides().map((slide) => slide.tabIndex)).toEqual([0, -1, -1]);
    expect(screen.getByText('Third information')).toBeVisible();
    expect(counterWith('01 / 03')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(root.querySelector('.eg-progress')).toHaveAttribute('aria-hidden', 'true');
    for (const button of screen.getAllByRole('button')) {
      expect(button).toHaveClass('eg-icon-btn', 'size-12');
    }
    expect(screen.getByRole('button', { name: 'Previous slide' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next slide' })).toBeEnabled();
    expect(track()).not.toHaveAttribute('tabindex');
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('uses a valid defaultValue only initially and falls back silently for unknown identities', () => {
    const onValueChange = vi.fn();
    const { rerender, unmount } = render(
      <Carousel label='Highlights' items={items} defaultValue='b' onValueChange={onValueChange} />
    );
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    rerender(<Carousel label='Highlights' items={items} defaultValue='c' onValueChange={onValueChange} />);
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    unmount();
    render(<Carousel label='Highlights' items={items} value='missing' onValueChange={onValueChange} />);
    expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('navigates native controls once and repairs focus only when a control becomes disabled', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Carousel label='Highlights' items={items} onValueChange={onValueChange} />);
    const next = screen.getByRole('button', { name: 'Next slide' });
    await user.click(next);
    expect(next).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('2 of 3: Beta');
    await user.keyboard('{Enter}');
    expect(current()).toHaveFocus();
    expect(next).toBeDisabled();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    const previous = screen.getByRole('button', { name: 'Previous slide' });
    await user.click(previous);
    await user.keyboard(' ');
    expect(current()).toHaveFocus();
    expect(previous).toBeDisabled();
    expect(onValueChange.mock.calls).toEqual([['b'], ['c'], ['b'], ['a']]);
  });

  it.each(['ltr', 'rtl'] as const)('bounds slide keyboard navigation and native Tab order in %s', async (dir) => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <>
        <Carousel label='Highlights' items={items} dir={dir} onValueChange={onValueChange} />
        <button type='button'>After</button>
      </>
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next slide' })).toHaveFocus();
    await user.tab();
    expect(current()).toHaveFocus();
    await user.keyboard(dir === 'ltr' ? '{ArrowLeft}' : '{ArrowRight}');
    expect(onValueChange).not.toHaveBeenCalled();
    await user.keyboard(dir === 'ltr' ? '{ArrowRight}' : '{ArrowLeft}');
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    expect(current()).toHaveFocus();
    await user.keyboard('{End}{End}');
    expect(current()).toHaveAccessibleName('3 of 3: Gamma');
    await user.keyboard('{Home}{Home}');
    expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    await user.keyboard(' {Enter}');
    expect(onValueChange.mock.calls).toEqual([['b'], ['c'], ['a']]);
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('respects prevented native events and leaves descendant keyboard events alone', () => {
    const onValueChange = vi.fn();
    const onKeyDown = vi.fn((event: React.KeyboardEvent<HTMLDivElement>) => event.preventDefault());
    const { rerender } = render(
      <Carousel label='Highlights' items={items} onValueChange={onValueChange} onKeyDown={onKeyDown} />
    );
    fireEvent.keyDown(current() as HTMLElement, { key: 'ArrowRight' });
    expect(onKeyDown).toHaveBeenCalledOnce();
    expect(onValueChange).not.toHaveBeenCalled();
    rerender(<Carousel label='Highlights' items={items} onValueChange={onValueChange} />);
    fireEvent.keyDown(screen.getByText('First information'), { key: 'ArrowRight' });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('waits for controlled acceptance before committing counter, focus and status', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(<Carousel label='Highlights' items={items} value='a' onValueChange={onValueChange} />);
    (current() as HTMLElement).focus();
    await user.keyboard('{ArrowRight}');
    expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    expect(current()).toHaveFocus();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
    rerender(<Carousel label='Highlights' items={items} value='b' onValueChange={onValueChange} />);
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    expect(current()).toHaveFocus();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('preserves the initial fallback identity across reorder and forgets removed uncontrolled identities', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Carousel label='Highlights' items={items} onValueChange={onValueChange} />);
    rerender(<Carousel label='Highlights' items={[items[1], items[0], items[2]]} onValueChange={onValueChange} />);
    expect(current()).toHaveAccessibleName('2 of 3: Alpha');
    rerender(<Carousel label='Highlights' items={[items[1], items[2]]} onValueChange={onValueChange} />);
    expect(current()).toHaveAccessibleName('1 of 2: Beta');
    rerender(<Carousel label='Highlights' items={items} onValueChange={onValueChange} />);
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('preserves identity across reorder; removal repairs stranded focus including the empty root', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <Carousel label='Highlights' items={items} defaultValue='b' onValueChange={onValueChange} />
    );
    (current() as HTMLElement).focus();
    rerender(<Carousel label='Highlights' items={[items[1], items[0], items[2]]} onValueChange={onValueChange} />);
    expect(current()).toHaveAccessibleName('1 of 3: Beta');
    expect(current()).toHaveFocus();
    rerender(<Carousel label='Highlights' items={[items[0]]} onValueChange={onValueChange} />);
    expect(current()).toHaveFocus();
    expect(current()).toHaveAccessibleName('1 of 1: Alpha');
    rerender(<Carousel label='Highlights' items={[]} onValueChange={onValueChange} />);
    expect(screen.getByRole('group', { name: 'Highlights' })).toHaveFocus();
    expect(screen.getByRole('group', { name: 'Highlights' })).toHaveAttribute('tabindex', '-1');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('does not steal focus after a delayed controlled request if the user has moved to another control', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Carousel label='Highlights' items={items} value='a' />);
    (current() as HTMLElement).focus();
    await user.keyboard('{ArrowRight}');
    const next = screen.getByRole('button', { name: 'Next slide' });
    next.focus();
    rerender(<Carousel label='Highlights' items={items} value='b' />);
    expect(next).toHaveFocus();
  });

  it('repairs focus when the browser blurs a newly disabled navigation button to the body', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Carousel label='Highlights' items={items} value='b' />);
    const next = screen.getByRole('button', { name: 'Next slide' }) as HTMLButtonElement;
    await user.click(next);
    // Model browsers that blur the button as soon as React applies its disabled attribute.
    next.disabled = true;
    document.body.tabIndex = -1;
    document.body.focus();
    document.body.removeAttribute('tabindex');
    expect(document.body).toHaveFocus();
    rerender(<Carousel label='Highlights' items={items} value='c' />);
    expect(current()).toHaveFocus();
  });

  it('repairs focus without relying on a global HTMLButtonElement constructor', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Carousel label='Highlights' items={items} value='b' />);
    const next = screen.getByRole('button', { name: 'Next slide' }) as HTMLButtonElement;
    await user.click(next);
    next.disabled = true;
    document.body.tabIndex = -1;
    document.body.focus();
    document.body.removeAttribute('tabindex');
    // Consumers may run in realms (packed SSR/CSR harnesses, iframes) without this global.
    vi.stubGlobal('HTMLButtonElement', undefined);
    try {
      rerender(<Carousel label='Highlights' items={items} value='c' />);
      expect(current()).toHaveFocus();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('does not repair intentionally blurred slide focus when that slide is later removed', () => {
    const { rerender } = render(<Carousel label='Highlights' items={items} />);
    const slide = current() as HTMLElement;
    slide.focus();
    slide.blur();
    rerender(<Carousel label='Highlights' items={items.slice(1)} />);
    expect(document.body).toHaveFocus();
  });

  it('protects owned semantics from untyped props and composes root focus handlers', () => {
    const onFocusCapture = vi.fn();
    const onBlurCapture = vi.fn();
    const injected = {
      role: 'tablist',
      'aria-label': 'Override',
      'aria-labelledby': 'override',
      'aria-roledescription': 'tabs',
      tabIndex: 7,
      'data-state': 'broken'
    };
    render(
      <Carousel
        {...injected}
        label='Highlights'
        items={items}
        onFocusCapture={onFocusCapture}
        onBlurCapture={onBlurCapture}
      />
    );
    const root = screen.getByRole('group', { name: 'Highlights' });
    expect(root).toHaveAttribute('data-state', 'idle');
    expect(root).toHaveAttribute('aria-roledescription', 'carousel');
    expect(root).not.toHaveAttribute('aria-label');
    expect(root).not.toHaveAttribute('tabindex');
    (current() as HTMLElement).focus();
    expect(onFocusCapture).toHaveBeenCalledOnce();
    screen.getByRole('button', { name: 'Next slide' }).focus();
    expect(onBlurCapture).toHaveBeenCalledOnce();
  });

  it('does not steal outside focus or announce prop updates, and silently realigns on resize', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <>
        <button type='button'>Outside</button>
        <Carousel label='Highlights' items={items} value='a' onValueChange={onValueChange} />
      </>
    );
    screen.getByRole('button', { name: 'Outside' }).focus();
    const { scrollTo } = geometry();
    rerender(
      <>
        <button type='button'>Outside</button>
        <Carousel label='Highlights' items={items} value='c' onValueChange={onValueChange} />
      </>
    );
    expect(screen.getByRole('button', { name: 'Outside' })).toHaveFocus();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(scrollTo).toHaveBeenCalledWith({ left: 200, behavior: 'instant' });
    fireEvent(window, new Event('resize'));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it.each([
    { input: [] },
    { input: [{ ...items[0], value: '' }] },
    { input: [{ ...items[0], value: '  ' }] },
    { input: [{ ...items[0], label: '  ' }] },
    { input: [items[0], items[0]] }
  ])('renders safe empty state for empty or invalid collections %#', ({ input }) => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(<Carousel label='Highlights' items={input} />);
    expect(counterWith('00 / 00')).toBeVisible();
    expect(screen.getByText('No slides')).toBeVisible();
    expect(screen.getAllByRole('button').every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
    expect(slides()).toHaveLength(0);
    expect(screen.getByRole('group', { name: 'Highlights' })).toHaveAttribute('data-state', 'empty');
    expect(warning).toHaveBeenCalledTimes(input.length ? 1 : 0);
  });

  it('handles a single item and totals wider than two digits', () => {
    const { rerender } = render(<Carousel label='Highlights' items={[items[0]]} />);
    expect(counterWith('01 / 01')).toBeVisible();
    expect(current()).toHaveAttribute('tabindex', '0');
    expect(screen.getAllByRole('button').every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
    const manyItems = Array.from({ length: 101 }, (_, index) => ({
      value: String(index),
      label: `Item ${index}`,
      children: 'Information'
    }));
    rerender(<Carousel label='Highlights' items={manyItems} />);
    expect(counterWith('01 / 101')).toBeVisible();
  });

  it('merges localization, validates text and formatter results, and generates unique ids', () => {
    render(
      <>
        <Carousel
          label='One'
          items={items}
          messages={{
            nextSlide: 'Continue',
            previousSlide: ' ',
            carousel: 'sequence',
            position: (index: number, total: number, name: string) => `${name}: ${index}/${total}`
          }}
        />
        <Carousel label='Two' items={items} messages={{ position: () => ' ' }} />
      </>
    );
    const one = screen.getByRole('group', { name: 'One' });
    const two = screen.getByRole('group', { name: 'Two' });
    expect(one).toHaveAttribute('aria-roledescription', 'sequence');
    expect(within(one).getByRole('button', { name: 'Continue' })).toBeEnabled();
    expect(within(one).getByRole('button', { name: 'Previous slide' })).toBeDisabled();
    expect(within(one).getByRole('group', { name: 'Alpha: 1/3' })).toBeVisible();
    expect(within(two).getByRole('group', { name: '1 of 3: Alpha' })).toBeVisible();
    expect(one.getAttribute('aria-labelledby')).not.toBe(two.getAttribute('aria-labelledby'));
    const description = one.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(description)).toHaveTextContent('Use Left and Right Arrow keys');
    expect(within(one).getByRole('group', { name: 'Alpha: 1/3' })).toHaveAttribute('aria-describedby', description);
  });

  it.each([false, true])('settles native scrolling once using physical geometry (RTL %s)', (rtl) => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    render(<Carousel label='Highlights' items={items} dir={rtl ? 'rtl' : 'ltr'} onValueChange={onValueChange} />);
    const { viewport, setOffset } = geometry(rtl);
    setOffset(rtl ? -100 : 100);
    fireEvent.scroll(viewport);
    expect(onValueChange).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    expect(screen.getByRole('status')).toHaveTextContent('2 of 3: Beta');
    fireEvent(viewport, new Event('scrollend'));
    expect(onValueChange).toHaveBeenCalledOnce();
  });

  it('restores a rejected controlled scroll and follows slide focus without duplicate live announcements', () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    const { rerender } = render(<Carousel label='Highlights' items={items} value='a' onValueChange={onValueChange} />);
    const { viewport, scrollTo, setOffset } = geometry();
    (current() as HTMLElement).focus();
    setOffset(100);
    fireEvent.scroll(viewport);
    fireEvent(viewport, new Event('scrollend'));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'instant' });
    expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    rerender(<Carousel label='Highlights' items={items} value='b' onValueChange={onValueChange} />);
    expect(current()).toHaveFocus();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('does not request a change for a hidden viewport or an unsolicited scrollend after resize', () => {
    const onValueChange = vi.fn();
    render(<Carousel label='Highlights' items={items} value='b' onValueChange={onValueChange} />);
    fireEvent(window, new Event('resize'));
    fireEvent(track(), new Event('scrollend'));
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.scroll(track());
    fireEvent(track(), new Event('scrollend'));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it.each([
    { pointerType: 'touch', button: 0 },
    { pointerType: 'pen', button: 0 },
    { pointerType: 'mouse', button: 2 }
  ])('does not capture native $pointerType input with button $button', (input) => {
    render(<Carousel label='Highlights' items={items} />);
    const { viewport } = geometry();
    const capture = vi.fn();
    Object.assign(viewport, { setPointerCapture: capture });
    fireEvent.pointerDown(viewport, { ...mouseDown, ...input });
    fireEvent.pointerMove(viewport, mouseMove);
    expect(capture).not.toHaveBeenCalled();
  });

  it('allows background dragging without taking text selection and never steals outside focus', () => {
    const onValueChange = vi.fn();
    render(
      <>
        <button type='button'>Outside</button>
        <Carousel label='Highlights' items={items} onValueChange={onValueChange} />
      </>
    );
    screen.getByRole('button', { name: 'Outside' }).focus();
    const { viewport } = geometry();
    const capture = vi.fn();
    Object.assign(viewport, {
      setPointerCapture: capture,
      releasePointerCapture: vi.fn(),
      hasPointerCapture: () => true
    });
    const selection = window.getSelection();
    selection?.removeAllRanges();
    const range = document.createRange();
    range.selectNodeContents(screen.getByText('First information'));
    selection?.addRange(range);
    expect(selection?.isCollapsed).toBe(false);
    fireEvent.pointerDown(viewport, mouseDown);
    fireEvent.pointerMove(viewport, mouseMove);
    expect(capture).not.toHaveBeenCalled();
    selection?.removeAllRanges();
    fireEvent.pointerDown(viewport, mouseDown);
    fireEvent.pointerMove(viewport, mouseMove);
    fireEvent.pointerUp(viewport, { pointerId: 1 });
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
    expect(screen.getByRole('button', { name: 'Outside' })).toHaveFocus();
  });

  it('captures mouse media drag only after threshold, suppresses frame callbacks, and releases on cancellation', () => {
    const onValueChange = vi.fn();
    const mediaItems = items.map((item) => ({ ...item, children: <img alt={item.label} src='data:,' /> }));
    render(<Carousel label='Highlights' items={mediaItems} onValueChange={onValueChange} />);
    const { viewport, scrollBy } = geometry();
    const capture = vi.fn();
    const release = vi.fn();
    Object.assign(viewport, {
      setPointerCapture: capture,
      releasePointerCapture: release,
      hasPointerCapture: () => true
    });
    fireEvent.pointerDown(screen.getByRole('img', { name: 'Alpha' }), mouseDown);
    fireEvent.pointerMove(viewport, { ...mouseMove, clientX: 97 });
    expect(capture).not.toHaveBeenCalled();
    fireEvent.pointerMove(viewport, { ...mouseMove, clientX: 40 });
    expect(capture).toHaveBeenCalledWith(1);
    expect(screen.getByRole('group', { name: 'Highlights' })).toHaveAttribute('data-state', 'dragging');
    expect(scrollBy).toHaveBeenCalledWith({ left: 60, behavior: 'instant' });
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.pointerCancel(viewport, { pointerId: 1 });
    expect(release).toHaveBeenCalledWith(1);
    expect(screen.getByRole('group', { name: 'Highlights' })).toHaveAttribute('data-state', 'idle');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('commits a completed drag once and releases captured pointers on unmount', () => {
    const onValueChange = vi.fn();
    const mediaItems = items.map((item) => ({ ...item, children: <img alt={item.label} src='data:,' /> }));
    const { unmount } = render(<Carousel label='Highlights' items={mediaItems} onValueChange={onValueChange} />);
    const { viewport } = geometry();
    const release = vi.fn();
    Object.assign(viewport, {
      setPointerCapture: vi.fn(),
      releasePointerCapture: release,
      hasPointerCapture: () => true
    });
    const down = () => fireEvent.pointerDown(screen.getByRole('img', { name: 'Alpha' }), mouseDown);
    down();
    fireEvent.pointerMove(viewport, mouseMove);
    fireEvent.pointerUp(viewport, { pointerId: 1 });
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
    down();
    fireEvent.pointerMove(viewport, mouseMove);
    unmount();
    expect(release).toHaveBeenCalledTimes(2);
  });

  it('does not drag selectable text and never advances on idle, hover, focus or visibility changes', () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    const { unmount } = render(<Carousel label='Highlights' items={items} onValueChange={onValueChange} />);
    const { viewport } = geometry();
    const capture = vi.fn();
    Object.assign(viewport, { setPointerCapture: capture });
    fireEvent.pointerDown(screen.getByText('First information'), mouseDown);
    fireEvent.pointerMove(viewport, mouseMove);
    fireEvent.pointerUp(viewport, { pointerId: 1 });
    fireEvent.mouseEnter(viewport);
    (current() as HTMLElement).focus();
    fireEvent(document, new Event('visibilitychange'));
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(capture).not.toHaveBeenCalled();
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.scroll(viewport);
    unmount();
    act(() => {
      vi.runAllTimers();
    });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('keeps a controlled selection when native scroll events arrive before passive effects re-run', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onValueChange = vi.fn();
    function Controlled() {
      const [value, setValue] = useState('c');
      return (
        <Carousel
          label='Highlights'
          items={items}
          value={value}
          onValueChange={(next) => {
            onValueChange(next);
            setValue(next);
          }}
        />
      );
    }
    render(<Controlled />);
    const { viewport, scrollBy, scrollTo } = geometry();
    act(() => {
      fireEvent(window, new Event('resize'));
    });
    // Emulate WebView2: the programmatic scroll dispatches scroll and scrollend synchronously,
    // before React re-runs the passive effect that registers the native listeners.
    let dispatching = false;
    scrollTo.mockClear();
    const move = scrollTo.getMockImplementation();
    scrollTo.mockImplementation((options: ScrollToOptions) => {
      move?.(options);
      if (dispatching) {
        return;
      }
      dispatching = true;
      fireEvent.scroll(viewport);
      fireEvent(viewport, new Event('scrollend'));
      dispatching = false;
    });
    await userEvent
      .setup({ advanceTimers: vi.advanceTimersByTime })
      .click(screen.getByRole('button', { name: 'Previous slide' }));
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(onValueChange).not.toHaveBeenCalledWith('c');
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    // Only the centering toward Beta; a stale listener used to bounce the track back to Gamma.
    expect(scrollTo.mock.calls).toEqual([[{ left: 100, behavior: 'instant' }]]);
    expect(scrollBy).not.toHaveBeenCalled();
  });

  it('ignores sub-pixel alignment drift instead of nudging a mandatory snap track', () => {
    const onValueChange = vi.fn();
    render(<Carousel label='Highlights' items={items} value='a' onValueChange={onValueChange} />);
    const { scrollBy, scrollTo, setOffset } = geometry();
    // WebView2 measured a +0.0000057 px drift at 125 % scale; a relative scrollBy that small
    // made the snap track jump to the next slide.
    setOffset(-0.0000057);
    scrollBy.mockImplementation((options: ScrollToOptions) => {
      setOffset(Math.sign(options.left ?? 0) * 100);
    });
    act(() => {
      fireEvent(window, new Event('resize'));
    });
    expect(scrollBy).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('Carousel v0.2 track layout', () => {
  it.each([undefined, 'default'] as const)('preserves the padded default track and outward focus with %s', (layout) => {
    render(<Carousel label='Highlights' items={items} trackLayout={layout} />);
    expect(track()).toHaveClass('gap-7', 'p-2', 'overflow-x-auto', 'snap-x', 'snap-mandatory');
    expect(track()).not.toHaveClass('gap-0', 'p-0', '[scrollbar-width:none]', '[&::-webkit-scrollbar]:hidden');
    for (const slide of slides()) {
      expect(slide).toHaveClass('basis-full', 'snap-center', 'focus-visible:shadow-[var(--shadow-focus)]');
      expect(slide).not.toHaveClass('focus-visible:-outline-offset-(--focus-width)');
    }
  });

  it('uses a scrollable edge-to-edge viewport with hidden scrollbars and an inset slide focus indicator', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<Carousel label='Highlights' items={items} trackLayout='full-width' data-example='retained' />);
    const root = screen.getByRole('group', { name: 'Highlights' });
    expect(root).not.toHaveAttribute('tracklayout');
    expect(root).toHaveAttribute('data-example', 'retained');
    expect(errors).not.toHaveBeenCalled();
    expect(track()).toHaveClass(
      'gap-0',
      'p-0',
      'overflow-x-auto',
      'snap-x',
      'snap-mandatory',
      '[scrollbar-width:none]',
      '[&::-webkit-scrollbar]:hidden'
    );
    expect(track()).not.toHaveClass('gap-7', 'p-2');
    for (const slide of slides()) {
      expect(slide).toHaveClass(
        'basis-full',
        'snap-center',
        'focus-visible:outline-solid',
        'focus-visible:outline-(length:--focus-width)',
        'focus-visible:outline-focus-ring',
        'focus-visible:-outline-offset-(--focus-width)'
      );
      expect(slide).not.toHaveClass('focus-visible:shadow-[var(--shadow-focus)]');
    }
  });

  it('updates both parts when the layout changes without changing the accepted slide', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Carousel label='Highlights' items={items} value='b' onValueChange={onValueChange} />);
    rerender(
      <Carousel label='Highlights' items={items} value='b' trackLayout='full-width' onValueChange={onValueChange} />
    );
    expect(track()).toHaveClass('gap-0', 'p-0');
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    expect(current()).toHaveClass('focus-visible:-outline-offset-(--focus-width)');
    expect(onValueChange).not.toHaveBeenCalled();
    rerender(
      <Carousel label='Highlights' items={items} value='b' trackLayout='default' onValueChange={onValueChange} />
    );
    expect(track()).toHaveClass('gap-7', 'p-2');
    expect(current()).toHaveClass('focus-visible:shadow-[var(--shadow-focus)]');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  describe.each(
    (['default', 'full-width'] as const).flatMap((layout) => [
      { layout, name: 'omitted', variant: undefined },
      { layout, name: 'current-emphasis', variant: 'current-emphasis' as const }
    ])
  )('$layout interaction preservation with variant $name', ({ layout, variant }) => {
    // Shadows the import so every render below goes through the wrapper; the bodies stay as they were.
    const Carousel = withVariant(variant);
    it.each(['ltr', 'rtl'] as const)('keeps bounded directional keys, focus and Tab order in %s', async (dir) => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(
        <>
          <Carousel label='Highlights' items={items} trackLayout={layout} dir={dir} onValueChange={onValueChange} />
          <button type='button'>After</button>
        </>
      );
      await user.tab();
      expect(screen.getByRole('button', { name: 'Next slide' })).toHaveFocus();
      await user.tab();
      expect(current()).toHaveFocus();
      await user.keyboard(dir === 'ltr' ? '{ArrowLeft}' : '{ArrowRight}');
      expect(onValueChange).not.toHaveBeenCalled();
      await user.keyboard(dir === 'ltr' ? '{ArrowRight}' : '{ArrowLeft}');
      expect(current()).toHaveAccessibleName('2 of 3: Beta');
      expect(current()).toHaveFocus();
      await user.keyboard('{End}{End}{Home}{Home}');
      expect(current()).toHaveAccessibleName('1 of 3: Alpha');
      expect(onValueChange.mock.calls).toEqual([['b'], ['c'], ['a']]);
      await user.tab();
      expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    });

    it.each([false, true])('settles physical scrolling once in RTL %s', (rtl) => {
      vi.useFakeTimers();
      const onValueChange = vi.fn();
      render(
        <Carousel
          label='Highlights'
          items={items}
          trackLayout={layout}
          dir={rtl ? 'rtl' : 'ltr'}
          onValueChange={onValueChange}
        />
      );
      const { viewport, setOffset } = geometry(rtl);
      setOffset(rtl ? -100 : 100);
      fireEvent.scroll(viewport);
      act(() => vi.advanceTimersByTime(200));
      fireEvent(viewport, new Event('scrollend'));
      expect(current()).toHaveAccessibleName('2 of 3: Beta');
      expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
    });

    it('realigns a rejected controlled scroll without duplicate requests or focus changes', () => {
      const onValueChange = vi.fn();
      render(
        <Carousel label='Highlights' items={items} trackLayout={layout} value='a' onValueChange={onValueChange} />
      );
      const { viewport, scrollTo, setOffset } = geometry();
      (current() as HTMLElement).focus();
      setOffset(100);
      fireEvent.scroll(viewport);
      fireEvent(viewport, new Event('scrollend'));
      expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
      expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'instant' });
      expect(current()).toHaveAccessibleName('1 of 3: Alpha');
      expect(current()).toHaveFocus();
      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    it('cancels and commits mouse drags without extra requests', () => {
      const onValueChange = vi.fn();
      render(<Carousel label='Highlights' items={items} trackLayout={layout} onValueChange={onValueChange} />);
      const { viewport, scrollBy, scrollTo } = geometry();
      const release = vi.fn();
      Object.assign(viewport, {
        setPointerCapture: vi.fn(),
        releasePointerCapture: release,
        hasPointerCapture: () => true
      });
      fireEvent.pointerDown(viewport, mouseDown);
      fireEvent.pointerMove(viewport, mouseMove);
      fireEvent.pointerCancel(viewport, { pointerId: 1 });
      expect(scrollBy).toHaveBeenCalledWith({ left: 100, behavior: 'instant' });
      expect(scrollTo).toHaveBeenCalledWith({ left: 0, behavior: 'instant' });
      expect(onValueChange).not.toHaveBeenCalled();
      expect(current()).toHaveAccessibleName('1 of 3: Alpha');
      fireEvent.pointerDown(viewport, mouseDown);
      fireEvent.pointerMove(viewport, mouseMove);
      fireEvent.pointerUp(viewport, { pointerId: 1 });
      expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
      expect(current()).toHaveAccessibleName('2 of 3: Beta');
      expect(release).toHaveBeenCalledTimes(2);
    });

    it('retains safe empty, invalid and single-item boundaries', () => {
      const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const onValueChange = vi.fn();
      const { rerender } = render(
        <Carousel label='Highlights' items={[]} trackLayout={layout} onValueChange={onValueChange} />
      );
      expect(counterWith('00 / 00')).toBeVisible();
      expect(screen.getByText('No slides')).toBeVisible();
      expect(screen.getAllByRole('button').every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
      rerender(
        <Carousel label='Highlights' items={[items[0], items[0]]} trackLayout={layout} onValueChange={onValueChange} />
      );
      expect(screen.getByText('No slides')).toBeVisible();
      expect(warning).toHaveBeenCalledOnce();
      rerender(<Carousel label='Highlights' items={[items[0]]} trackLayout={layout} onValueChange={onValueChange} />);
      expect(counterWith('01 / 01')).toBeVisible();
      expect(current()).toHaveAttribute('tabindex', '0');
      expect(screen.getAllByRole('button').every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('preserves identity on reorder and repairs focus when the selected item is removed', () => {
      const onValueChange = vi.fn();
      const { rerender } = render(
        <Carousel
          label='Highlights'
          items={items}
          defaultValue='b'
          trackLayout={layout}
          onValueChange={onValueChange}
        />
      );
      (current() as HTMLElement).focus();
      rerender(
        <Carousel
          label='Highlights'
          items={[items[1], items[0], items[2]]}
          trackLayout={layout}
          onValueChange={onValueChange}
        />
      );
      expect(current()).toHaveAccessibleName('1 of 3: Beta');
      expect(current()).toHaveFocus();
      rerender(<Carousel label='Highlights' items={[items[0]]} trackLayout={layout} onValueChange={onValueChange} />);
      expect(current()).toHaveAccessibleName('1 of 1: Alpha');
      expect(current()).toHaveFocus();
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it.each(['touch', 'pen'] as const)('leaves native %s input uncaptured', (pointerType) => {
      render(<Carousel label='Highlights' items={items} trackLayout={layout} />);
      const { viewport } = geometry();
      const capture = vi.fn();
      Object.assign(viewport, { setPointerCapture: capture });
      fireEvent.pointerDown(viewport, { ...mouseDown, pointerType });
      fireEvent.pointerMove(viewport, { ...mouseMove, pointerType });
      expect(capture).not.toHaveBeenCalled();
      expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    });

    it('never advances on idle, hover, focus or visibility changes', () => {
      vi.useFakeTimers();
      const onValueChange = vi.fn();
      render(<Carousel label='Highlights' items={items} trackLayout={layout} onValueChange={onValueChange} />);
      fireEvent.mouseEnter(track());
      (current() as HTMLElement).focus();
      fireEvent(document, new Event('visibilitychange'));
      act(() => vi.advanceTimersByTime(60_000));
      expect(current()).toHaveAccessibleName('1 of 3: Alpha');
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('silently realigns accepted geometry on resize', () => {
      const onValueChange = vi.fn();
      render(
        <Carousel label='Highlights' items={items} trackLayout={layout} value='b' onValueChange={onValueChange} />
      );
      const { scrollTo } = geometry();
      fireEvent(window, new Event('resize'));
      expect(scrollTo).toHaveBeenCalledWith({ left: 100, behavior: 'instant' });
      expect(current()).toHaveAccessibleName('2 of 3: Beta');
      expect(onValueChange).not.toHaveBeenCalled();
    });
  });

  it('keeps a full-width controlled selection with synchronous WebView2 scroll listeners', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onValueChange = vi.fn();
    function Controlled() {
      const [value, setValue] = useState('c');
      return (
        <Carousel
          label='Highlights'
          items={items}
          trackLayout='full-width'
          value={value}
          onValueChange={(next) => {
            onValueChange(next);
            setValue(next);
          }}
        />
      );
    }
    render(<Controlled />);
    const { viewport, scrollBy, scrollTo } = geometry();
    act(() => {
      fireEvent(window, new Event('resize'));
    });
    let dispatching = false;
    scrollTo.mockClear();
    const move = scrollTo.getMockImplementation();
    scrollTo.mockImplementation((options: ScrollToOptions) => {
      move?.(options);
      if (dispatching) {
        return;
      }
      dispatching = true;
      fireEvent.scroll(viewport);
      fireEvent(viewport, new Event('scrollend'));
      dispatching = false;
    });
    await userEvent
      .setup({ advanceTimers: vi.advanceTimersByTime })
      .click(screen.getByRole('button', { name: 'Previous slide' }));
    act(() => vi.advanceTimersByTime(500));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    expect(scrollTo.mock.calls).toEqual([[{ left: 100, behavior: 'instant' }]]);
    expect(scrollBy).not.toHaveBeenCalled();
  });

  it('ignores full-width sub-pixel WebView2 alignment drift', () => {
    const onValueChange = vi.fn();
    render(
      <Carousel label='Highlights' items={items} trackLayout='full-width' value='a' onValueChange={onValueChange} />
    );
    const { scrollBy, scrollTo, setOffset } = geometry();
    setOffset(-0.0000057);
    scrollBy.mockImplementation((options: ScrollToOptions) => setOffset(Math.sign(options.left ?? 0) * 100));
    act(() => {
      fireEvent(window, new Event('resize'));
    });
    expect(scrollBy).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('Carousel v0.4 current-slide emphasis', () => {
  // The approved recipe R1 (spec §6). Every entry is a static, token-backed utility.
  const slideUtilities = [
    'rounded-xl',
    'border',
    'border-solid',
    'border-transparent',
    'transition-[border-color,box-shadow]',
    'duration-[var(--duration-base)]',
    'ease-[var(--ease-out)]',
    'focus-visible:transition-none',
    'motion-reduce:transition-none',
    'aria-[current=true]:border-border-brand',
    'aria-[current=true]:shadow-[var(--shadow-glow-base)]',
    'aria-[current=true]:focus-visible:shadow-[var(--shadow-focus),var(--shadow-glow-base)]',
    'forced-colors:aria-[current=true]:outline-solid',
    'forced-colors:aria-[current=true]:outline-(length:--focus-width)',
    'forced-colors:aria-[current=true]:outline-[color:Highlight]'
  ];
  const trackUtilities = ['px-6', 'pt-5', 'pb-7'];
  const classes = (node: Element) => node.className.split(/\s+/).filter(Boolean);
  const attributes = (node: Element) =>
    Object.fromEntries([...node.attributes].map(({ name, value }) => [name, value]));
  // Class lists of one render, captured so two renders can be compared after the first unmounts.
  function capture(props: Partial<CarouselProps>) {
    const view = render(<Carousel label='Highlights' items={items} {...props} />);
    const result = {
      root: classes(screen.getByRole('group', { name: 'Highlights' })),
      track: classes(track()),
      slides: slides().map(classes)
    };
    view.unmount();
    return result;
  }

  it.each(['default', 'current-emphasis'] as const)(
    'consumes variant=%s and never forwards it to the DOM',
    (variant) => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      render(<Carousel label='Highlights' items={items} variant={variant} data-example='retained' />);
      const root = screen.getByRole('group', { name: 'Highlights' });
      expect(root).not.toHaveAttribute('variant');
      expect(root.querySelector('[variant]')).toBeNull();
      expect(root).toHaveAttribute('data-example', 'retained');
      expect(errors).not.toHaveBeenCalled();
    }
  );

  it('puts one identical static class list on every slide and moves only aria-current and tabindex', async () => {
    const user = userEvent.setup();
    render(<Carousel label='Highlights' items={items} variant='current-emphasis' />);
    const [first, ...others] = slides();
    for (const slide of slides()) {
      expect(slide).toHaveClass(
        'border-transparent',
        'aria-[current=true]:border-border-brand',
        'aria-[current=true]:shadow-[var(--shadow-glow-base)]'
      );
      expect(slide).not.toHaveAttribute('style');
      expect([...slide.attributes].filter(({ name }) => name.startsWith('data-'))).toEqual([]);
    }
    for (const slide of others) {
      expect(slide.className).toBe(first?.className);
    }
    const snapshot = () => slides().map(attributes);
    const changed = (before: Record<string, string>[], after: Record<string, string>[]) =>
      new Set(
        before.flatMap((attrs, index) =>
          [...new Set([...Object.keys(attrs), ...Object.keys(after[index] ?? {})])].filter(
            (name) => attrs[name] !== after[index]?.[name]
          )
        )
      );
    const initial = snapshot();
    await user.click(screen.getByRole('button', { name: 'Next slide' }));
    const afterNext = snapshot();
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    expect(changed(initial, afterNext)).toEqual(new Set(['aria-current', 'tabindex']));
    (current() as HTMLElement).focus();
    await user.keyboard('{ArrowRight}');
    const afterKey = snapshot();
    expect(current()).toHaveAccessibleName('3 of 3: Gamma');
    expect(changed(afterNext, afterKey)).toEqual(new Set(['aria-current', 'tabindex']));
    expect(slides().filter((slide) => slide.getAttribute('aria-current') === 'true')).toHaveLength(1);
  });

  it('keeps exactly one current slide equal to the accepted identity across the identity scenarios', async () => {
    const user = userEvent.setup();
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const emphasised = () =>
      slides().every((slide) => slide.classList.contains('aria-[current=true]:border-border-brand'));
    const currents = () => slides().filter((slide) => slide.getAttribute('aria-current') === 'true');
    const onValueChange = vi.fn();
    const props = { label: 'Highlights', variant: 'current-emphasis' } as const;

    // Initial fallback and uncontrolled defaults.
    const first = render(<Carousel {...props} items={items} />);
    expect(currents()).toHaveLength(1);
    expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    expect(emphasised()).toBe(true);
    first.rerender(<Carousel {...props} items={items} defaultValue='c' />);
    expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    first.unmount();
    const defaulted = render(<Carousel {...props} items={items} defaultValue='b' />);
    expect(currents()).toHaveLength(1);
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    expect(emphasised()).toBe(true);

    // Reorder keeps the identity; removal falls back; reintroduction keeps the fallback.
    defaulted.rerender(<Carousel {...props} items={[items[1], items[0], items[2]]} />);
    expect(currents()).toHaveLength(1);
    expect(current()).toHaveAccessibleName('1 of 3: Beta');
    defaulted.rerender(<Carousel {...props} items={[items[0], items[2]]} />);
    expect(currents()).toHaveLength(1);
    expect(current()).toHaveAccessibleName('1 of 2: Alpha');
    defaulted.unmount();

    // Controlled: unknown identity falls back, a request is accepted only through the owner.
    const controlled = render(<Carousel {...props} items={items} value='missing' onValueChange={onValueChange} />);
    expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    controlled.rerender(<Carousel {...props} items={items} value='a' onValueChange={onValueChange} />);
    await user.click(screen.getByRole('button', { name: 'Next slide' }));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
    expect(currents()).toHaveLength(1);
    expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    controlled.rerender(<Carousel {...props} items={items} value='b' onValueChange={onValueChange} />);
    expect(currents()).toHaveLength(1);
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    expect(emphasised()).toBe(true);
    controlled.unmount();

    // A single item is current and therefore emphasised; empty and invalid collections have none.
    const single = render(<Carousel {...props} items={[items[0]]} />);
    expect(currents()).toHaveLength(1);
    expect(current()).toHaveAccessibleName('1 of 1: Alpha');
    expect(emphasised()).toBe(true);
    single.rerender(<Carousel {...props} items={[]} />);
    expect(slides()).toHaveLength(0);
    single.rerender(<Carousel {...props} items={[items[0], items[0]]} />);
    expect(slides()).toHaveLength(0);
    expect(warning).toHaveBeenCalledOnce();
  });

  it('adds exactly the approved token utilities and nothing superseded or forbidden', () => {
    const base = capture({});
    const emphasised = capture({ variant: 'current-emphasis' });
    const sorted = (names: string[]) => [...names].sort();
    const missing = (from: string[], within: string[]) => from.filter((name) => !within.includes(name));
    expect(sorted(missing(emphasised.slides[0] ?? [], base.slides[0] ?? []))).toEqual(sorted(slideUtilities));
    expect(missing(base.slides[0] ?? [], emphasised.slides[0] ?? [])).toEqual(['rounded-lg']);
    expect(sorted(missing(emphasised.track, base.track))).toEqual(sorted(trackUtilities));
    expect(missing(base.track, emphasised.track)).toEqual(['p-2']);
    expect(missing(base.root, emphasised.root)).toEqual([]);
    expect(missing(emphasised.root, base.root)).toEqual([]);
    for (const name of [...emphasised.track, ...(emphasised.slides[0] ?? [])]) {
      expect(name).not.toMatch(/(^|:)(opacity|blur|brightness|contrast|scale|translate|rotate|skew|animate)-/);
      expect(name).not.toMatch(/^(transform|filter)$/);
      expect(name).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(|lab\(|shadow-hot|--ad|--d\b/i);
    }
    render(<Carousel label='Highlights' items={items} variant='current-emphasis' />);
    expect(track()).not.toHaveAttribute('style');
    for (const slide of slides()) {
      expect(slide).not.toHaveAttribute('style');
    }
  });

  it('keeps the focus ring above the glow and instant on the current slide, and leaves it alone when off', () => {
    const { rerender } = render(<Carousel label='Highlights' items={items} variant='current-emphasis' />);
    for (const slide of slides()) {
      expect(slide).toHaveClass(
        'aria-[current=true]:focus-visible:shadow-[var(--shadow-focus),var(--shadow-glow-base)]',
        'focus-visible:transition-none',
        'focus-visible:shadow-[var(--shadow-focus)]'
      );
    }
    rerender(<Carousel label='Highlights' items={items} variant='default' />);
    for (const slide of slides()) {
      expect(slide).toHaveClass('focus-visible:shadow-[var(--shadow-focus)]');
      expect(slide).not.toHaveClass(
        'aria-[current=true]:focus-visible:shadow-[var(--shadow-focus),var(--shadow-glow-base)]',
        'focus-visible:transition-none'
      );
    }
  });

  it('limits motion to a tokenised border and shadow transition that reduced motion removes', () => {
    render(<Carousel label='Highlights' items={items} variant='current-emphasis' />);
    for (const slide of slides()) {
      expect(slide).toHaveClass(
        'transition-[border-color,box-shadow]',
        'duration-[var(--duration-base)]',
        'ease-[var(--ease-out)]',
        'motion-reduce:transition-none'
      );
      for (const name of classes(slide)) {
        expect(name).not.toMatch(/(^|:)(animate|translate|scale|rotate|skew)-/);
        expect(name).not.toBe('transform');
      }
    }
  });

  it('shows a system-colour outline on the current slide in forced colours without disabling adjustment', () => {
    render(<Carousel label='Highlights' items={items} variant='current-emphasis' />);
    for (const slide of slides()) {
      expect(slide).toHaveClass(
        'forced-colors:aria-[current=true]:outline-solid',
        'forced-colors:aria-[current=true]:outline-(length:--focus-width)',
        'forced-colors:aria-[current=true]:outline-[color:Highlight]',
        'border',
        'border-transparent'
      );
      expect(classes(slide).some((name) => name.includes('forced-color-adjust'))).toBe(false);
    }
  });

  it.each([
    [undefined, 'default'],
    ['default', 'default'],
    [undefined, 'full-width'],
    ['default', 'full-width']
  ] as const)('keeps the v0.3 class contract with variant=%s on the %s track', (variant, layout) => {
    render(<Carousel label='Highlights' items={items} variant={variant} trackLayout={layout} />);
    if (layout === 'default') {
      expect(track()).toHaveClass('gap-7', 'p-2');
      for (const slide of slides()) {
        expect(slide).toHaveClass('rounded-lg', 'focus-visible:shadow-[var(--shadow-focus)]');
      }
    } else {
      expect(track()).toHaveClass('gap-0', 'p-0');
      expect(track()).not.toHaveClass('gap-7', 'p-2');
      for (const slide of slides()) {
        expect(slide).toHaveClass('rounded-lg', 'focus-visible:-outline-offset-(--focus-width)');
      }
    }
    for (const name of [...slideUtilities, ...trackUtilities]) {
      expect(track(), name).not.toHaveClass(name);
      for (const slide of slides()) {
        expect(slide, name).not.toHaveClass(name);
      }
    }
  });

  it('renders full-width with the variant as plain full-width, and an unknown runtime value as default', () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(capture({ trackLayout: 'full-width', variant: 'current-emphasis' })).toEqual(
      capture({ trackLayout: 'full-width' })
    );
    expect(capture({ variant: 'bogus' as never })).toEqual(capture({}));
    expect(warning).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
  });

  it('toggles the recipe at runtime without changing identity, focus or requests, and realigns', () => {
    const onValueChange = vi.fn();
    const props = { label: 'Highlights', items, value: 'b', onValueChange } as const;
    const { rerender } = render(<Carousel {...props} />);
    const { scrollTo, setOffset } = geometry();
    (current() as HTMLElement).focus();
    const expectEmphasis = (on: boolean) => {
      for (const name of trackUtilities) {
        expect(classes(track()).includes(name)).toBe(on);
      }
      expect(classes(track()).includes('p-2')).toBe(!on);
      for (const slide of slides()) {
        expect(slide.classList.contains('aria-[current=true]:border-border-brand')).toBe(on);
        expect(slide.classList.contains('rounded-xl')).toBe(on);
        expect(slide.classList.contains('rounded-lg')).toBe(!on);
      }
      expect(current()).toHaveAccessibleName('2 of 3: Beta');
      expect(current()).toHaveFocus();
    };
    for (const [variant, layout, on] of [
      ['current-emphasis', 'default', true],
      ['current-emphasis', 'full-width', false],
      ['current-emphasis', 'default', true],
      ['default', 'default', false]
    ] as const) {
      setOffset(0);
      scrollTo.mockClear();
      rerender(<Carousel {...props} variant={variant} trackLayout={layout} />);
      if (layout === 'default') {
        expectEmphasis(on);
      } else {
        expect(track()).toHaveClass('gap-0', 'p-0');
        expect(slides().every((slide) => !slide.classList.contains('aria-[current=true]:border-border-brand'))).toBe(
          true
        );
      }
      expect(scrollTo).toHaveBeenCalledWith({ left: 100, behavior: 'instant' });
    }
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('adds no attribute, role or id: only classes differ between the variants, and the tab order is the same', async () => {
    const serialize = (container: Element) => {
      const ids = new Map<string, string>();
      const alias = (value: string) =>
        value
          .split(/\s+/)
          .map((id) => ids.get(id) ?? ids.set(id, `id-${ids.size}`).get(id))
          .join(' ');
      return [...container.querySelectorAll('*')].map((element) => ({
        tag: element.tagName,
        attributes: [...element.attributes]
          .filter(({ name }) => name !== 'class')
          .map(({ name, value }): [string, string] => [
            name,
            ['id', 'aria-labelledby', 'aria-describedby', 'aria-controls'].includes(name) ? alias(value) : value
          ])
          .sort(([left], [right]) => left.localeCompare(right))
      }));
    };
    const tabOrder = async (variant: CarouselProps['variant']) => {
      const user = userEvent.setup();
      const view = render(
        <>
          <Carousel label='Highlights' items={items} defaultValue='b' variant={variant} />
          <button type='button'>After</button>
        </>
      );
      const markup = serialize(view.container);
      const order: string[] = [];
      for (let step = 0; step < 4; step += 1) {
        await user.tab();
        order.push(document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '');
      }
      view.unmount();
      return { markup, order };
    };
    const plain = await tabOrder(undefined);
    const emphasised = await tabOrder('current-emphasis');
    expect(emphasised.markup).toEqual(plain.markup);
    expect(emphasised.order).toEqual(plain.order);
    expect(plain.order).toEqual(['Previous slide', 'Next slide', '2 of 3: Beta', 'After']);
  });

  it('leaves a TipCard inside a slide unchanged and adds no tab stop', async () => {
    const user = userEvent.setup();
    const tip = <TipCard title='Ship faster' badge='Tip' src='data:,' alt='Cover' />;
    const standalone = render(tip);
    const tipClasses = (standalone.container.querySelector('.eg-tip-card') as Element).className;
    standalone.unmount();
    render(
      <>
        <Carousel
          label='Highlights'
          items={items.map((item) => ({ ...item, children: tip }))}
          variant='current-emphasis'
        />
        <button type='button'>After</button>
      </>
    );
    for (const card of document.querySelectorAll('.eg-tip-card')) {
      expect(card.className).toBe(tipClasses);
    }
    const order: string[] = [];
    for (let step = 0; step < 3; step += 1) {
      await user.tab();
      order.push(document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '');
    }
    expect(order).toEqual(['Next slide', '1 of 3: Alpha', 'After']);
  });
});

describe('Carousel Pulso rail (v0.6)', () => {
  it('scopes the poster sizing and usable row to rail while keeping the same track and accepted slide', () => {
    const props = { label: 'Highlights', items, defaultValue: 'b' };
    const view = render(<Carousel {...props} trackLayout='rail' variant='current-emphasis' />);
    const rail = track();
    const accepted = current();
    const header = screen.getByText('Highlights').parentElement;
    const progress = screen.getByRole('progressbar', { hidden: true }).parentElement;
    expect(header?.className).toContain('[:root[data-eg-register=pulso]_&]:max-w-(--content-max)');
    expect(progress?.className).toMatch(/\[data-eg-register=pulso\].*--content-max/);
    expect(rail.className).toContain('var(--size-pulso-rail-poster)');
    expect(rail).toHaveClass('overflow-x-auto', 'snap-mandatory');
    expect(accepted).toHaveAccessibleName('2 of 3: Beta');
    expect(accepted).toHaveClass(
      'aria-[current=true]:focus-visible:shadow-[var(--shadow-focus),var(--shadow-glow-base)]'
    );
    expect(accepted?.className).toContain('--number-pulso-rail-dim-strength');
    expect(rail.className).not.toContain('mask-');
    expect(screen.getByText('First information')).toBeVisible();

    view.rerender(<Carousel {...props} trackLayout='rail' />);
    expect(track()).toBe(rail);
    expect(current()).toBe(accepted);
    expect(accepted?.className).not.toContain('--number-pulso-rail-dim-strength');

    for (const trackLayout of ['default', 'full-width'] as const) {
      view.rerender(<Carousel {...props} trackLayout={trackLayout} variant='current-emphasis' />);
      expect(track()).toBe(rail);
      expect(current()).toBe(accepted);
      expect(accepted?.className).not.toContain('--number-pulso-rail-dim-strength');
      expect(rail.className).not.toContain('data-eg-register');
      expect(header?.className).not.toContain('data-eg-register');
      expect(progress?.className).not.toContain('data-eg-register');
    }
  });
});

describe('Carousel v0.7 rail edge presentation', () => {
  const fadeUtilities = [
    'mask-[var(--mask-pulso-rail-edge,linear-gradient(90deg,transparent,var(--color-primitive-black)_12%,var(--color-primitive-black)_88%,transparent))]',
    'focus-within:mask-none',
    '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]:mask-none'
  ];
  const scrollbarUtilities = ['[scrollbar-width:none]', '[&::-webkit-scrollbar]:hidden'];

  it.each(['grafito', 'pulso'] as const)('adds each opt-in independently and only to the %s scrollport', (register) => {
    const documentRoot = document.documentElement;
    const priorRegister = documentRoot.getAttribute('data-eg-register');
    if (register === 'pulso') {
      documentRoot.setAttribute('data-eg-register', register);
    } else {
      documentRoot.removeAttribute('data-eg-register');
    }
    try {
      const props = { label: 'Highlights', items, trackLayout: 'rail', variant: 'current-emphasis' } as const;
      const { rerender } = render(<Carousel {...props} />);
      const root = screen.getByRole('group', { name: 'Highlights' });
      const baseline = root.outerHTML;
      const viewport = track();
      expect(viewport).toHaveClass('overflow-x-auto', 'snap-mandatory');
      for (const utility of [...fadeUtilities, ...scrollbarUtilities]) {
        expect(viewport).not.toHaveClass(utility);
      }
      rerender(<Carousel {...props} fadeEdges={false} hideScrollbar={false} />);
      expect(root.outerHTML).toBe(baseline);

      for (const [fadeEdges, hideScrollbar, utilities] of [
        [true, false, fadeUtilities],
        [false, true, scrollbarUtilities],
        [true, true, [...fadeUtilities, ...scrollbarUtilities]]
      ] as const) {
        rerender(<Carousel {...props} fadeEdges={fadeEdges} hideScrollbar={hideScrollbar} />);
        expect(track()).toBe(viewport);
        expect(viewport).toHaveClass(...utilities);
        const copy = root.cloneNode(true) as HTMLElement;
        copy.querySelector(`[id="${viewport.id}"]`)?.classList.remove(...utilities);
        expect(copy.outerHTML).toBe(baseline);
      }
      rerender(<Carousel {...props} />);
      expect(root.outerHTML).toBe(baseline);
    } finally {
      if (priorRegister === null) {
        documentRoot.removeAttribute('data-eg-register');
      } else {
        documentRoot.setAttribute('data-eg-register', priorRegister);
      }
    }
  });

  it.each([undefined, 'default', 'full-width'] as const)('ignores both flags on the %s layout', (trackLayout) => {
    const props = { label: 'Highlights', items, trackLayout };
    const { rerender } = render(<Carousel {...props} />);
    const root = screen.getByRole('group', { name: 'Highlights' });
    const baseline = root.outerHTML;
    rerender(<Carousel {...props} fadeEdges={true} hideScrollbar={true} />);
    expect(root.outerHTML).toBe(baseline);
    for (const utility of scrollbarUtilities) {
      expect(track().classList.contains(utility)).toBe(trackLayout === 'full-width');
    }
  });

  it('retains native settlement, keyboard focus, controls and progress with both flags enabled', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Carousel
        label='Highlights'
        items={items}
        trackLayout='rail'
        fadeEdges={true}
        hideScrollbar={true}
        onValueChange={onValueChange}
      />
    );
    const { viewport, setOffset } = geometry();
    expect(viewport).toHaveClass('overflow-x-auto', 'snap-x', 'snap-mandatory', 'focus-within:mask-none');
    const previous = screen.getByRole('button', { name: 'Previous slide' });
    const next = screen.getByRole('button', { name: 'Next slide' });
    const progress = screen.getByRole('progressbar', { hidden: true });
    expect(viewport).not.toContainElement(progress);
    expect(previous).toBeDisabled();
    expect(next).toBeEnabled();
    expect(Number(progress.getAttribute('aria-valuenow'))).toBeCloseTo(100 / 3);
    await user.click(next);
    expect(next).toHaveFocus();
    expect(previous).toBeEnabled();
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    expect(counterWith('02 / 03')).toBeVisible();
    expect(Number(progress.getAttribute('aria-valuenow'))).toBeCloseTo(200 / 3);

    await user.tab();
    expect(current()).toHaveFocus();
    await user.keyboard('{End}');
    expect(current()).toHaveFocus();
    expect(current()).toHaveAccessibleName('3 of 3: Gamma');
    expect(next).toBeDisabled();
    expect(progress).toHaveAttribute('aria-valuenow', '100');

    setOffset(0);
    fireEvent.scroll(viewport);
    fireEvent(viewport, new Event('scrollend'));
    expect(current()).toHaveFocus();
    expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    expect(previous).toBeDisabled();
    expect(next).toBeEnabled();
    expect(counterWith('01 / 03')).toBeVisible();
    expect(Number(progress.getAttribute('aria-valuenow'))).toBeCloseTo(100 / 3);
    expect(onValueChange.mock.calls).toEqual([['b'], ['c'], ['a']]);
  });
});

describe('Carousel v0.8 rail navigation', () => {
  const rail = { label: 'Highlights', items, trackLayout: 'rail' } as const;

  it.each([
    { trackLayout: 'rail', behavior: 'smooth' },
    { trackLayout: 'default', behavior: 'instant' },
    { trackLayout: 'full-width', behavior: 'instant' }
  ] as const)('uses $behavior absolute alignment for controls and slide keys on the $trackLayout', (options) => {
    const matchMedia = mockReducedMotion();
    const onValueChange = vi.fn();
    const { trackLayout, behavior } = options;
    render(<Carousel {...rail} trackLayout={trackLayout} onValueChange={onValueChange} />);
    const { viewport, scrollTo, scrollBy } = geometry();
    const move = scrollTo.getMockImplementation();
    // WebView2 can dispatch both events before the accepting render's passive effects run.
    scrollTo.mockImplementation((position: ScrollToOptions) => {
      move?.(position);
      fireEvent.scroll(viewport);
      fireEvent(viewport, new Event('scrollend'));
    });

    const next = screen.getByRole('button', { name: 'Next slide' });
    next.focus();
    fireEvent.click(next);
    expect(next).toHaveFocus();
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    const previous = screen.getByRole('button', { name: 'Previous slide' });
    previous.focus();
    fireEvent.click(previous);
    expect(current()).toHaveFocus();

    for (const [key, name] of [
      ['ArrowRight', '2 of 3: Beta'],
      ['ArrowLeft', '1 of 3: Alpha'],
      ['End', '3 of 3: Gamma'],
      ['Home', '1 of 3: Alpha']
    ]) {
      fireEvent.keyDown(document.activeElement as Element, { key });
      expect(current()).toHaveAccessibleName(name);
      expect(current()).toHaveFocus();
    }
    expect(scrollTo.mock.calls).toEqual([100, 0, 100, 0, 200, 0].map((left) => [{ left, behavior }]));
    expect(scrollBy).not.toHaveBeenCalled();
    expect(onValueChange.mock.calls).toEqual(['b', 'a', 'b', 'a', 'c', 'a'].map((value) => [value]));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(matchMedia.mock.calls).toEqual(
      Array.from({ length: trackLayout === 'rail' ? 6 : 0 }, () => ['(prefers-reduced-motion: reduce)'])
    );
  });

  it('reads a changed motion preference when aligning a rail control or key request', () => {
    const matchMedia = mockReducedMotion();
    const onValueChange = vi.fn();
    render(<Carousel {...rail} onValueChange={onValueChange} />);
    const { scrollTo, scrollBy } = geometry();
    expect(matchMedia).not.toHaveBeenCalled();
    matchMedia.mockReturnValue({ matches: true });

    fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    current()?.focus();
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowLeft' });
    expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    expect(current()).toHaveFocus();
    expect(scrollTo.mock.calls).toEqual([[{ left: 100, behavior: 'instant' }], [{ left: 0, behavior: 'instant' }]]);
    expect(matchMedia.mock.calls).toEqual([['(prefers-reduced-motion: reduce)'], ['(prefers-reduced-motion: reduce)']]);
    expect(scrollBy).not.toHaveBeenCalled();
    expect(onValueChange.mock.calls).toEqual([['b'], ['a']]);
  });

  it('moves only on controlled acceptance and keeps unrelated value changes instant', () => {
    mockReducedMotion();
    const onValueChange = vi.fn();
    const { rerender } = render(<Carousel {...rail} value='a' onValueChange={onValueChange} />);
    const { scrollTo, scrollBy, viewport } = animatedGeometry();
    current()?.focus();
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowRight' });
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
    expect(counterWith('01 / 03')).toBeVisible();
    expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    expect(current()).toHaveFocus();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(scrollTo).not.toHaveBeenCalled();

    rerender(<Carousel {...rail} value='b' onValueChange={onValueChange} />);
    expect(scrollTo.mock.calls).toEqual([[{ left: 100, behavior: 'smooth' }]]);
    expect(viewport.scrollLeft).toBe(0);
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    expect(current()).toHaveFocus();
    rerender(<Carousel {...rail} value='c' onValueChange={onValueChange} />);
    expect(scrollTo.mock.calls).toEqual([[{ left: 100, behavior: 'smooth' }], [{ left: 200, behavior: 'instant' }]]);
    expect(current()).toHaveAccessibleName('3 of 3: Gamma');
    expect(current()).toHaveFocus();
    expect(onValueChange).toHaveBeenCalledOnce();
    expect(scrollBy).not.toHaveBeenCalled();
  });

  it.each(['scrollend', 'quiet timeout'] as const)('settles smooth navigation only on %s', (completion) => {
    vi.useFakeTimers();
    mockReducedMotion();
    const onValueChange = vi.fn();
    const props = { ...rail, onValueChange };
    const { rerender } = render(<Carousel {...props} />);
    const { viewport, scrollTo, scrollBy, setOffset } = animatedGeometry();
    const focus = vi.spyOn(screen.getByRole('group', { name: '3 of 3: Gamma' }), 'focus');
    current()?.focus();
    fireEvent.keyDown(document.activeElement as Element, { key: 'End' });
    expect(current()).toHaveAccessibleName('3 of 3: Gamma');
    expect(current()).toHaveFocus();
    expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
    expect(viewport.scrollLeft).toBe(0);
    expect(scrollTo.mock.calls).toEqual([[{ left: 200, behavior: 'smooth' }]]);

    for (const offset of [55, 112]) {
      setOffset(offset);
      fireEvent.scroll(viewport);
      // An earlier scroll can finish while the new navigation's target is still off center.
      fireEvent(viewport, new Event('scrollend'));
      rerender(<Carousel {...props} data-offset={offset} />);
      act(() => vi.advanceTimersByTime(75));
      expect(viewport.scrollLeft).toBe(offset);
      expect(scrollTo).toHaveBeenCalledOnce();
      expect(onValueChange).toHaveBeenCalledExactlyOnceWith('c');
    }

    setOffset(completion === 'scrollend' ? 199.75 : 199.25);
    fireEvent.scroll(viewport);
    expect(scrollTo).toHaveBeenCalledOnce();
    if (completion === 'scrollend') {
      fireEvent(viewport, new Event('scrollend'));
      expect(scrollTo).toHaveBeenCalledOnce(); // Within the alignment tolerance.
    } else {
      act(() => vi.advanceTimersByTime(119));
      expect(scrollTo).toHaveBeenCalledOnce();
      act(() => vi.advanceTimersByTime(1));
      expect(scrollTo.mock.calls).toEqual([[{ left: 200, behavior: 'smooth' }], [{ left: 200, behavior: 'instant' }]]);
    }
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('c');

    setOffset(100);
    fireEvent.scroll(viewport);
    fireEvent(viewport, new Event('scrollend'));
    act(() => vi.runOnlyPendingTimers());
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    expect(current()).toHaveFocus();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(onValueChange.mock.calls).toEqual([['c'], ['b']]);
    expect(scrollBy).not.toHaveBeenCalled();
  });

  it('realigns instantly on resize instead of resuming a stale animation target', () => {
    const matchMedia = mockReducedMotion();
    const onValueChange = vi.fn();
    render(<Carousel {...rail} defaultValue='b' onValueChange={onValueChange} />);
    const { viewport, scrollTo, scrollBy, setOffset, setPitch } = animatedGeometry();
    fireEvent(window, new Event('resize'));
    expect(scrollTo.mock.calls).toEqual([[{ left: 100, behavior: 'instant' }]]);
    expect(matchMedia).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
    setOffset(140);
    fireEvent.scroll(viewport);
    setPitch(130);
    fireEvent(window, new Event('resize'));
    expect(scrollTo.mock.calls).toEqual([
      [{ left: 100, behavior: 'instant' }],
      [{ left: 200, behavior: 'smooth' }],
      [{ left: 260, behavior: 'instant' }]
    ]);
    expect(viewport.scrollLeft).toBe(260);
    expect(current()).toHaveAccessibleName('3 of 3: Gamma');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('c');
    expect(scrollBy).not.toHaveBeenCalled();
  });

  it('cancels a superseded trip without nudging an already centered target', () => {
    mockReducedMotion();
    const onValueChange = vi.fn();
    render(<Carousel {...rail} onValueChange={onValueChange} />);
    const { viewport, scrollTo, scrollBy } = animatedGeometry();
    fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous slide' }));
    expect(scrollTo.mock.calls).toEqual([[{ left: 100, behavior: 'smooth' }], [{ left: 0, behavior: 'instant' }]]);
    expect(viewport.scrollLeft).toBe(0);
    expect(current()).toHaveAccessibleName('1 of 3: Alpha');
    expect(onValueChange.mock.calls).toEqual([['b'], ['a']]);
    expect(scrollBy).not.toHaveBeenCalled();
  });

  it.each(['wheel', 'touch pan'] as const)(
    'leaves %s settlement native when it interrupts a rail animation',
    (input) => {
      vi.useFakeTimers();
      mockReducedMotion();
      const onValueChange = vi.fn();
      render(<Carousel {...rail} onValueChange={onValueChange} />);
      const { viewport, scrollTo, scrollBy, setOffset } = animatedGeometry();
      fireEvent.keyDown(current() as HTMLElement, { key: 'End' });
      expect(scrollTo.mock.calls).toEqual([[{ left: 200, behavior: 'smooth' }]]);
      setOffset(60);
      fireEvent.scroll(viewport);
      if (input === 'wheel') {
        fireEvent.wheel(viewport, { deltaX: 40 });
      } else {
        fireEvent.pointerCancel(viewport, { pointerType: 'touch', pointerId: 2 });
      }
      setOffset(100);
      fireEvent.scroll(viewport);
      expect(onValueChange).toHaveBeenCalledExactlyOnceWith('c');
      fireEvent(viewport, new Event('scrollend'));
      act(() => vi.runOnlyPendingTimers());
      expect(current()).toHaveAccessibleName('2 of 3: Beta');
      expect(onValueChange.mock.calls).toEqual([['c'], ['b']]);
      expect(scrollTo).toHaveBeenCalledOnce();
      expect(scrollBy).not.toHaveBeenCalled();
    }
  );

  it('lets a captured mouse drag take over smooth navigation and settle normally', () => {
    vi.useFakeTimers();
    mockReducedMotion();
    const onValueChange = vi.fn();
    render(<Carousel {...rail} onValueChange={onValueChange} />);
    const { viewport, scrollTo, scrollBy, setOffset } = animatedGeometry();
    fireEvent.keyDown(current() as HTMLElement, { key: 'End' });
    expect(scrollTo.mock.calls).toEqual([[{ left: 200, behavior: 'smooth' }]]);
    setOffset(60);
    fireEvent.scroll(viewport);
    fireEvent.pointerDown(viewport, mouseDown);
    fireEvent.pointerMove(viewport, { ...mouseMove, clientX: 60 });
    expect(scrollBy.mock.calls).toEqual([[{ left: 40, behavior: 'instant' }]]);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('c');
    fireEvent.pointerUp(viewport, { pointerId: 1 });
    act(() => vi.runOnlyPendingTimers());
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    expect(onValueChange.mock.calls).toEqual([['c'], ['b']]);
    expect(scrollTo).toHaveBeenCalledOnce();
  });
});

describe('Carousel v0.7 rail coverflow', () => {
  const options = { label: 'Highlights', items, trackLayout: 'rail', variant: 'current-emphasis' } as const;

  const offsets = (nodes: HTMLElement[]) =>
    nodes.map((node) => ['--eg-rail-d', '--eg-rail-ad'].map((property) => node.style.getPropertyValue(property)));

  function captureFrames() {
    const pending = new Map<number, FrameRequestCallback>();
    let id = 0;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      pending.set(++id, callback);
      return id;
    });
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((handle) => {
      pending.delete(handle);
    });
    return {
      pending,
      cancel,
      flush() {
        const callbacks = [...pending.values()];
        pending.clear();
        act(() => {
          for (const callback of callbacks) {
            callback(0);
          }
        });
      }
    };
  }

  it('renders neutral server values and the existing frame for the defaulted middle slide', () => {
    const markup = renderToString(<Carousel {...options} coverflow={true} defaultValue='b' />);
    const section = document.createElement('div');
    section.innerHTML = markup;
    const rendered = within(section).getAllByRole('group').slice(1);
    expect(offsets(rendered)).toEqual([
      ['0', '0'],
      ['0', '0'],
      ['0', '0']
    ]);
    expect(rendered[1]).toHaveAccessibleName('2 of 3: Beta');
    expect(rendered[1]).toHaveAttribute('aria-current', 'true');
    expect(rendered[1]).toHaveAttribute('tabindex', '0');
    expect(rendered[1]).toHaveClass('aria-[current=true]:border-border-brand', 'transform-3d');
    expect(section.firstElementChild).not.toHaveAttribute('coverflow');
  });

  it.each([undefined, 'default', 'full-width'] as const)(
    'leaves markup and frames alone on %s layout',
    (trackLayout) => {
      const frames = captureFrames();
      const props = { ...options, trackLayout };
      const { rerender } = render(<Carousel {...props} />);
      const baseline = track().parentElement?.outerHTML;
      rerender(<Carousel {...props} coverflow={true} />);
      expect(track().parentElement?.outerHTML).toBe(baseline);
      expect(frames.pending.size).toBe(0);
    }
  );

  it.each(['ltr', 'rtl'] as const)('measures %s pitch once per frame and clamps both offsets', (dir) => {
    const frames = captureFrames();
    const onValueChange = vi.fn();
    const posters = Array.from({ length: 7 }, (_, index) => ({
      value: String(index),
      label: `Poster ${index}`,
      children: `Information ${index}`
    }));
    render(
      <Carousel
        {...options}
        items={posters}
        coverflow={true}
        dir={dir}
        defaultValue='3'
        onValueChange={onValueChange}
      />
    );
    const { viewport, setOffset, setPitch } = geometry(dir === 'rtl', 130);
    const sign = dir === 'rtl' ? -1 : 1;
    setOffset(sign * 325);
    fireEvent.scroll(viewport);
    fireEvent.scroll(viewport);
    expect(frames.pending.size).toBe(1);
    expect(offsets(slides())).toEqual(posters.map(() => ['0', '0']));
    frames.flush();
    const expected = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 2.5];
    expect(offsets(slides())).toEqual(expected.map((d) => [String(sign * d), String(Math.min(1.6, Math.abs(d)))]));
    expect(viewport.getBoundingClientRect).toHaveBeenCalledOnce();
    for (const slide of slides()) {
      expect(slide.getBoundingClientRect).toHaveBeenCalledOnce();
    }
    expect(onValueChange).not.toHaveBeenCalled();

    setPitch(160);
    fireEvent(window, new Event('resize'));
    expect(frames.pending.size).toBe(1);
    frames.flush();
    expect(offsets(slides())[3]).toEqual(['0', '0']);
    expect(offsets(slides())[4]).toEqual([String(sign), '1']);
    expect(onValueChange).not.toHaveBeenCalled();

    setOffset(Number.NaN);
    fireEvent.scroll(viewport);
    frames.flush();
    expect(offsets(slides())).toEqual(posters.map(() => ['0', '0']));
    expect(current()).toHaveAccessibleName('4 of 7: Poster 3');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('cancels a queued frame on opt-out and unmount and removes owned inline values', () => {
    const frames = captureFrames();
    const { rerender, unmount } = render(<Carousel {...options} />);
    const before = screen.getByRole('group', { name: 'Highlights' }).outerHTML;
    expect(frames.pending.size).toBe(0);
    rerender(<Carousel {...options} coverflow={true} />);
    expect(frames.pending.size).toBe(1);
    rerender(<Carousel {...options} coverflow={false} />);
    expect(frames.pending.size).toBe(0);
    expect(frames.cancel).toHaveBeenCalledOnce();
    expect(screen.getByRole('group', { name: 'Highlights' }).outerHTML).toBe(before);
    rerender(<Carousel {...options} coverflow={true} />);
    expect(frames.pending.size).toBe(1);
    unmount();
    expect(frames.pending.size).toBe(0);
    expect(frames.cancel).toHaveBeenCalledTimes(2);
  });

  it('tracks successive coverflow frames while a smooth command is in flight', () => {
    vi.useFakeTimers();
    mockReducedMotion();
    const frames = captureFrames();
    const onValueChange = vi.fn();
    render(<Carousel {...options} coverflow={true} onValueChange={onValueChange} />);
    const { viewport, scrollTo, setOffset } = animatedGeometry();
    frames.flush();
    fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
    expect(scrollTo.mock.calls).toEqual([[{ left: 100, behavior: 'smooth' }]]);
    for (const [offset, d] of [
      [25, '-0.25'],
      [75, '-0.75'],
      [100, '-1']
    ] as const) {
      setOffset(offset);
      fireEvent.scroll(viewport);
      fireEvent.scroll(viewport);
      expect(frames.pending.size).toBe(1);
      frames.flush();
      expect(offsets(slides())[0]).toEqual([d, String(Math.abs(Number(d)))]);
      expect(current()).toHaveAccessibleName('2 of 3: Beta');
    }
    fireEvent(viewport, new Event('scrollend'));
    expect(scrollTo).toHaveBeenCalledOnce();
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
  });

  it('keeps the mask outside the perspective, avoids double dimming and preserves slide focus and centering', async () => {
    mockReducedMotion();
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Carousel
        {...options}
        coverflow={true}
        fadeEdges={true}
        hideScrollbar={true}
        defaultValue='b'
        onValueChange={onValueChange}
      />
    );
    const { viewport, scrollTo } = geometry(false, 130);
    expect(viewport).toHaveClass(
      'perspective-[1400px]',
      'perspective-origin-center',
      'overflow-x-auto',
      '[scrollbar-width:none]'
    );
    expect(viewport.className).not.toContain('mask-');
    expect(viewport.parentElement?.className).toContain('--mask-pulso-rail-edge');
    expect(viewport.parentElement).toHaveClass('focus-within:mask-none');
    for (const slide of slides()) {
      expect(slide.className).not.toContain('--number-pulso-rail-dim-strength');
      expect(slide).toHaveClass('transform-3d', 'focus-visible:shadow-[var(--shadow-focus)]');
      expect(slide.firstElementChild).toHaveClass('transform-3d', 'backface-hidden');
    }
    await user.tab();
    expect(screen.getByRole('button', { name: 'Previous slide' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next slide' })).toHaveFocus();
    await user.tab();
    expect(current()).toHaveFocus();
    expect(current()).toHaveAccessibleName('2 of 3: Beta');
    await user.keyboard('{End}');
    expect(current()).toHaveAccessibleName('3 of 3: Gamma');
    expect(current()).toHaveFocus();
    expect(current()).toHaveClass(
      'aria-[current=true]:focus-visible:shadow-[var(--shadow-focus),var(--shadow-glow-base)]'
    );
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 260, behavior: 'smooth' });
    expect(screen.getByRole('progressbar', { hidden: true })).toHaveAttribute('aria-valuenow', '100');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('c');
  });
});

describe('Carousel v0.5 rail and header action', () => {
  const props = { label: 'Highlights', items, trackLayout: 'rail', variant: 'current-emphasis' } as const;
  const assertCurrent = (position: number, total: number, label: string) => {
    expect(slides().filter((slide) => slide.hasAttribute('aria-current'))).toEqual([current()]);
    expect(current()).toHaveAccessibleName(`${position} of ${total}: ${label}`);
    expect(slides().map((slide) => slide.tabIndex)).toEqual(
      Array.from({ length: total }, (_, index) => (index === position - 1 ? 0 : -1))
    );
    expect(counterWith(`0${position} / 0${total}`)).toBeVisible();
  };

  it('opts into centered poster geometry without forwarding appearance options or adding slide groups', () => {
    const { rerender } = render(<Carousel label='Highlights' items={items} defaultValue='b' />);
    const root = screen.getByRole('group', { name: 'Highlights' });
    expect(track()).toHaveClass('p-2', 'gap-7');
    expect(slides()[1]).toHaveClass('basis-full', 'focus-visible:shadow-[var(--shadow-focus)]');
    expect(track().parentElement?.querySelectorAll('button')).toHaveLength(2);
    const accepted = current();
    rerender(<Carousel {...props} defaultValue='b' data-example='native' />);
    expect(root).toHaveAttribute('data-example', 'native');
    expect(root.querySelector('[trackLayout], [variant], [actions]')).toBeNull();
    expect(root).not.toHaveAttribute('trackLayout');
    expect(root).not.toHaveAttribute('variant');
    expect(root).not.toHaveAttribute('actions');
    expect(track()).toHaveClass('overflow-x-auto', 'snap-mandatory');
    expect(track()).not.toHaveClass('[scrollbar-width:none]');
    expect([...track().children]).toEqual(slides());
    for (const slide of slides()) {
      expect(slide).toHaveClass('snap-center', 'basis-(--eg-carousel-rail-basis)');
      expect(slide).not.toHaveClass('basis-full');
      expect(slide).not.toHaveAttribute('style');
      expect(slide).not.toHaveAttribute('aria-hidden');
    }
    expect(current()).toBe(accepted);
    assertCurrent(2, 3, 'Beta');
  });

  it('keeps focus and paint on the accepted rail item through scroll rejection, layout change and keyboard acceptance', () => {
    const onValueChange = vi.fn();
    const controlled = { ...props, value: 'a', onValueChange };
    const { rerender } = render(<Carousel {...controlled} />);
    const { viewport, scrollTo, setOffset } = geometry();
    current()?.focus();
    setOffset(100);
    fireEvent.scroll(viewport);
    assertCurrent(1, 3, 'Alpha');
    expect(onValueChange).not.toHaveBeenCalled();
    for (const slide of slides()) {
      expect(slide).toHaveClass(
        'border-transparent',
        'aria-[current=true]:shadow-[var(--shadow-glow-base)]',
        'aria-[current=true]:focus-visible:shadow-[var(--shadow-focus),var(--shadow-glow-base)]'
      );
    }
    fireEvent(viewport, new Event('scrollend'));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'instant' });
    assertCurrent(1, 3, 'Alpha');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    rerender(<Carousel {...controlled} trackLayout='full-width' />);
    expect(current()).toHaveFocus();
    expect(current()).not.toHaveClass('aria-[current=true]:shadow-[var(--shadow-glow-base)]');
    rerender(<Carousel {...controlled} />);
    expect(current()).toHaveFocus();
    expect(current()).toHaveClass('aria-[current=true]:shadow-[var(--shadow-glow-base)]');
    expect(onValueChange).toHaveBeenCalledOnce();
    fireEvent.keyDown(document.activeElement as Element, { key: 'End' });
    expect(onValueChange.mock.calls).toEqual([['b'], ['c']]);
    assertCurrent(1, 3, 'Alpha');
    rerender(<Carousel {...controlled} value='c' />);
    assertCurrent(3, 3, 'Gamma');
    expect(current()).toHaveFocus();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('keeps one current frame through drag, reorder and fallback down to an empty track', () => {
    const onValueChange = vi.fn();
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const view = render(<Carousel {...props} onValueChange={onValueChange} messages={{ empty: 'Nothing to read' }} />);
    const { viewport } = geometry();
    fireEvent.pointerDown(viewport, mouseDown);
    fireEvent.pointerMove(viewport, mouseMove);
    assertCurrent(1, 3, 'Alpha');
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(viewport, { pointerId: 1 });
    assertCurrent(2, 3, 'Beta');
    expect(screen.getByRole('status')).toHaveTextContent('2 of 3: Beta');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
    for (const collection of [[items[1], items[2], items[0]], [items[2]], [items[2], items[2]], []]) {
      view.rerender(
        <Carousel {...props} items={collection} onValueChange={onValueChange} messages={{ empty: 'Nothing to read' }} />
      );
      if (collection.length === 3) {
        assertCurrent(1, 3, 'Beta');
        // Reorder retains the existing live message instead of announcing the new position.
        expect(screen.getByRole('status')).toHaveTextContent(/^2 of 3: Beta$/);
      } else if (collection.length === 1) {
        assertCurrent(1, 1, 'Gamma');
        expect(screen.getByRole('status')).toBeEmptyDOMElement();
        expect(current()).toHaveClass('forced-colors:focus-visible:outline-offset-(--focus-width)');
      } else {
        expect(viewport).toBeEmptyDOMElement();
        expect(screen.getByRole('status')).toBeEmptyDOMElement();
        expect(screen.getByText('Nothing to read')).toBeVisible();
        expect(counterWith('00 / 00')).toBeVisible();
      }
      if (collection.length <= 1 || collection[0] === collection[1]) {
        expect(screen.getByRole('button', { name: 'Previous slide' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Next slide' })).toBeDisabled();
      }
    }
    expect(warning).toHaveBeenCalledExactlyOnceWith(
      'Carousel: items require non-empty unique values and non-empty labels; rendering an empty collection.'
    );
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b');
  });

  it('places a single native link after stable controls and before the slide, with no navigation side effects', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onAction = vi.fn();
    const example = { ...props, defaultValue: 'b', onValueChange };
    const { rerender } = render(<Carousel {...example} />);
    const previous = screen.getByRole('button', { name: 'Previous slide' });
    const next = screen.getByRole('button', { name: 'Next slide' });
    const header = next.parentElement?.parentElement;
    const absentChildren = header?.childElementCount;
    expect(absentChildren).toBe(2);
    next.focus();
    rerender(
      <Carousel
        {...example}
        actions={
          <a href='#details' onClick={onAction}>
            All highlights
          </a>
        }
      />
    );
    const link = screen.getByRole('link', { name: 'All highlights' });
    expect(link).toHaveAttribute('href', '#details');
    expect(screen.getAllByRole('link')).toEqual([link]);
    expect(track()).not.toContainElement(link);
    expect(next).toHaveFocus();
    await user.tab({ shift: true });
    expect(previous).toHaveFocus();
    await user.tab();
    expect(next).toHaveFocus();
    await user.tab();
    expect(link).toHaveFocus();
    await user.keyboard('{Enter}{ArrowRight}{Home}');
    expect(onAction).toHaveBeenCalledOnce();
    await user.tab();
    expect(current()).toHaveFocus();
    for (const actions of [null, false, undefined] as const) {
      rerender(<Carousel {...example} actions={actions} />);
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
      expect(header?.childElementCount).toBe(absentChildren);
      expect(screen.getByRole('button', { name: 'Previous slide' })).toBe(previous);
      expect(screen.getByRole('button', { name: 'Next slide' })).toBe(next);
      expect(current()).toHaveFocus();
    }
    assertCurrent(2, 3, 'Beta');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it.each(['rail', 'default', 'full-width'] as const)(
    'keeps consumer action focus independent on the %s track, even when empty',
    async (trackLayout) => {
      const user = userEvent.setup();
      const onAction = vi.fn();
      const onValueChange = vi.fn();
      const example = { ...props, trackLayout, value: 'b', onValueChange };
      const action = (disabled = false) => (
        <button type='button' disabled={disabled} onClick={onAction}>
          Save highlights
        </button>
      );
      const view = render(<Carousel {...example} actions={action()} />);
      const button = screen.getByRole('button', { name: 'Save highlights' });
      button.focus();
      await user.keyboard(' ');
      expect(onAction).toHaveBeenCalledOnce();
      view.rerender(<Carousel {...example} actions={action(true)} />);
      expect(button).toBeDisabled();
      expect(current()).not.toHaveFocus();
      await user.click(button);
      expect(onAction).toHaveBeenCalledOnce();
      view.rerender(<Carousel {...example} actions={action()} />);
      button.focus();
      view.rerender(<Carousel {...example} />);
      expect(document.body).toHaveFocus();
      expect(current()).not.toHaveFocus();
      view.rerender(<Carousel {...example} actions={action()} />);
      current()?.focus();
      view.rerender(<Carousel {...example} actions={action()} items={[]} />);
      const root = screen.getByRole('group', { name: 'Highlights' });
      const available = screen.getByRole('button', { name: 'Save highlights' });
      expect(available).toBeEnabled();
      expect(available).not.toHaveFocus();
      expect(root).toHaveFocus();
      expect(counterWith('00 / 00')).toBeVisible();
      expect(screen.getByRole('status')).toBeEmptyDOMElement();
      expect(onValueChange).not.toHaveBeenCalled();
    }
  );
});
