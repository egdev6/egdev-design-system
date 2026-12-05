import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLayoutEffect } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  TopBar,
  TopBarBrand,
  TopBarEnd,
  type TopBarItem,
  type TopBarMobileNavigation,
  TopBarMobileTrigger,
  type TopBarPartProps,
  type TopBarProps,
  TopBarSearchCompact,
  TopBarSearchFull,
  TopBarUserMenu
} from '../../index';

type Assert<T extends true> = T;
// @ts-expect-error Parts do not expose className.
type InvalidPart = Assert<'className' extends keyof TopBarPartProps ? true : false>;
// @ts-expect-error The root does not expose a role override.
type InvalidRole = Assert<'role' extends keyof TopBarProps ? true : false>;
// @ts-expect-error Current state is restricted to page.
type InvalidCurrent = Assert<'step' extends TopBarItem['aria-current'] ? true : false>;
type StateContract = Assert<TopBarProps extends { 'data-state'?: 'transparent' | 'glass' } ? true : false>;
// @ts-expect-error Native state accepts only transparent or glass.
type InvalidState = Assert<'open' extends TopBarProps['data-state'] ? true : false>;
/** TB-AC07: the config type and its complete localized contract are public. */
type MobileStrings = Assert<
  TopBarMobileNavigation extends Record<'label' | 'title' | 'dismissLabel', string> ? true : false
>;
// @ts-expect-error Only bar and sheet are supported End hosts.
type InvalidPlacement = Assert<'inline' extends TopBarMobileNavigation['endPlacement'] ? true : false>;
export type TypeNegatives = [
  InvalidPart,
  InvalidRole,
  InvalidCurrent,
  StateContract,
  InvalidState,
  MobileStrings,
  InvalidPlacement
];

const home: TopBarItem = { id: 'home', label: 'Home', href: '#home' };
const about: TopBarItem = { id: 'about', label: 'About', href: '#about' };
const brand = (
  <TopBarBrand>
    <a href='/'>Brand</a>
  </TopBarBrand>
);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function scrollDriver(initial = 0) {
  let position = initial;
  let next = 0;
  const frames = new Map<number, FrameRequestCallback>();
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => position);
  const request = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    const id = ++next;
    frames.set(id, callback);
    return id;
  });
  const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    frames.delete(id);
  });
  return {
    request,
    cancel,
    pending: () => frames.size,
    move(value: number) {
      position = value;
      fireEvent.scroll(window);
    },
    flush() {
      const callbacks = [...frames.values()];
      frames.clear();
      act(() => callbacks.forEach((callback) => callback(0)));
    }
  };
}

const mobileNavigation: TopBarMobileNavigation = {
  label: 'Open site menu',
  title: 'Site menu',
  dismissLabel: 'Close site menu'
};
const currentAbout: TopBarItem = { ...about, 'aria-current': 'page' };
const end = (
  <TopBarEnd>
    <button type='button'>Utilities</button>
  </TopBarEnd>
);
const mobileBar = (props: Partial<TopBarProps> = {}) => (
  <TopBar label='Main' items={[home, currentAbout]} mobileNavigation={mobileNavigation} {...props}>
    {props.children ?? brand}
  </TopBar>
);
const launcher = () => screen.getByRole('button', { name: mobileNavigation.label });
const sheet = () => screen.getByRole('dialog', { name: mobileNavigation.title });
const sheetLinks = () => within(within(sheet()).getByRole('navigation', { name: 'Main' })).getAllByRole('link');

function resizeDriver() {
  const targets = new Map<Element, ResizeObserverCallback>();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(target: Element) {
        targets.set(target, this.callback);
      }
      disconnect() {
        targets.clear();
      }
    }
  );
  return {
    targets,
    set(width: number) {
      act(() => {
        for (const [target, callback] of targets) {
          callback([{ target, contentRect: { width } } as ResizeObserverEntry], {} as ResizeObserver);
        }
      });
    }
  };
}

function partsWithEnd() {
  return (
    <>
      {brand}
      {end}
      <TopBarUserMenu>
        <button type='button'>Account</button>
      </TopBarUserMenu>
    </>
  );
}

describe('TopBar compact navigation', () => {
  it('TB-AC01 opts in without leaking a prop and falls back for omitted, empty and malformed input', async () => {
    const user = userEvent.setup();
    resizeDriver();
    const children = partsWithEnd();
    const { rerender } = render(mobileBar({ children }));
    const header = screen.getByRole('banner');
    const order = (bar: HTMLElement) => [...bar.querySelectorAll('a,button')].map((node) => node.textContent);
    expect(order(header)).toEqual(['Brand', 'Home', 'About', 'Utilities', 'Account', 'Open site menu']);
    expect(launcher()).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(launcher());
    expect(sheetLinks()).toHaveLength(2);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(launcher()).toHaveFocus());
    const badConfigs: Partial<TopBarMobileNavigation>[] = ['label', 'title', 'dismissLabel'].flatMap((key) => {
      const missing = { ...mobileNavigation, endPlacement: 'sheet' as const };
      delete (missing as Record<string, unknown>)[key];
      return [missing, { ...missing, [key]: ' \t' }];
    });
    for (const props of [
      { mobileNavigation: undefined },
      { mobileNavigation: { ...mobileNavigation, endPlacement: 'sheet' as const }, items: [] },
      ...badConfigs.map((config) => ({ mobileNavigation: config as TopBarMobileNavigation }))
    ]) {
      rerender(mobileBar({ children, ...props }));
      expect(order(header)).toEqual(['Brand', ...('items' in props ? [] : ['Home', 'About']), 'Utilities', 'Account']);
      expect(header).not.toHaveAttribute('mobilenavigation');
      expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
    }
  });

  it('TB-AC01 keeps the supplied Dialog and inline End when both paths are requested', async () => {
    const user = userEvent.setup();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(
      <Dialog>
        {mobileBar({
          mobileNavigation: { ...mobileNavigation, endPlacement: 'sheet' },
          children: (
            <>
              {brand}
              {end}
              <TopBarMobileTrigger>
                <DialogTrigger>Custom menu</DialogTrigger>
              </TopBarMobileTrigger>
            </>
          )
        })}
        <DialogContent title='Custom navigation'>Supplied destinations</DialogContent>
      </Dialog>
    );
    expect(warn).toHaveBeenCalledWith('TopBar ignores mobileNavigation when TopBarMobileTrigger is supplied.');
    expect(screen.queryByRole('button', { name: mobileNavigation.label })).toBeNull();
    expect(screen.getByRole('banner')).toContainElement(screen.getByRole('button', { name: 'Utilities' }));
    const trigger = screen.getByRole('button', { name: 'Custom menu' });
    await user.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Custom navigation' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('TB-AC02 hydrates closed without a width read and tears down the modal just above 900px', async () => {
    const driver = resizeDriver();
    const user = userEvent.setup();
    const errors = vi.fn();
    const view = mobileBar();
    const host = document.createElement('div');
    host.innerHTML = renderToString(view);
    const serverTrigger = within(host).getByRole('button', { name: mobileNavigation.label });
    expect(serverTrigger).toHaveAttribute('aria-expanded', 'false');
    expect(serverTrigger.parentElement).toHaveClass('hidden', '@max-[900px]:block', '[@container_(width=900px)]:block');
    expect(within(host).queryByRole('dialog')).toBeNull();
    expect(driver.targets.size).toBe(0);
    document.body.append(host);
    const root = hydrateRoot(host, view, { onRecoverableError: errors });
    try {
      await act(async () => undefined);
      expect(launcher()).toBe(serverTrigger);
      expect(errors).not.toHaveBeenCalled();
      expect([...driver.targets.keys()]).toEqual([screen.getByRole('banner').firstElementChild]);
      driver.set(901);
      await user.click(launcher());
      expect(screen.queryByRole('dialog')).toBeNull();
      for (const width of [899, 899.5, 900]) {
        driver.set(width);
        expect(launcher()).toHaveAttribute('aria-expanded', 'false');
        await user.click(launcher());
        expect(sheet()).toHaveAttribute('aria-modal', 'true');
        expect(document.body).toHaveAttribute('data-scroll-locked');
        driver.set(900.5);
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(document.body).not.toHaveAttribute('data-scroll-locked');
        await waitFor(() => expect(screen.getByRole('link', { name: 'About' })).toHaveFocus());
        expect(launcher()).toHaveAttribute('aria-expanded', 'false');
      }
    } finally {
      act(() => root.unmount());
      host.remove();
    }
    expect(driver.targets.size).toBe(0);
  });

  it('TB-AC03 reuses destination data and only dismisses on eligible unprevented activations', async () => {
    const driver = resizeDriver();
    const user = userEvent.setup();
    let cancel = true;
    const onNavigate = vi.fn((_item: TopBarItem, event: React.MouseEvent<HTMLAnchorElement>) => {
      if (cancel) {
        event.preventDefault();
      }
    });
    const { rerender } = render(mobileBar({ onNavigate }));
    driver.set(900);
    const desktop = within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link');
    const identity = (link: HTMLElement) => [
      link.textContent,
      link.getAttribute('href'),
      link.getAttribute('aria-current')
    ];
    const destination = (name: string) => within(sheet()).getByRole('link', { name });
    await user.click(launcher());
    expect(sheetLinks().map(identity)).toEqual(desktop.map(identity));
    const first = destination('Home');
    const second = destination('About');
    expect(fireEvent.click(first, { button: 0 })).toBe(false);
    expect(sheet()).toBeInTheDocument();
    expect(onNavigate.mock.calls[0]?.[0]).toBe(home);
    expect(onNavigate.mock.calls[0]?.[1]).toMatchObject({ type: 'click', button: 0, defaultPrevented: true });
    second.focus();
    rerender(mobileBar({ items: [home, about], onNavigate }));
    expect(sheetLinks().map(identity)).toEqual([
      ['Home', '#home', null],
      ['About', '#about', null]
    ]);
    expect(second).toHaveFocus();
    cancel = false;
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const) {
      expect(fireEvent.click(second, { [modifier]: true })).toBe(true);
      expect(onNavigate.mock.calls.at(-1)?.[0]).toBe(about);
      expect(onNavigate.mock.calls.at(-1)?.[1][modifier]).toBe(true);
      expect(sheet()).toBeInTheDocument();
    }
    expect(fireEvent(second, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }))).toBe(true);
    expect(fireEvent.contextMenu(second)).toBe(true);
    expect(onNavigate).toHaveBeenCalledTimes(5);
    expect(sheet()).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(onNavigate).toHaveBeenCalledTimes(6);
    expect(onNavigate.mock.calls[5]?.[0]).toBe(about);
    expect(onNavigate.mock.calls[5]?.[1]).toMatchObject({ type: 'click', button: 0, defaultPrevented: false });
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(launcher()).toHaveFocus());
    await user.click(launcher());
    expect(fireEvent.click(destination('Home'))).toBe(true);
    expect(onNavigate).toHaveBeenCalledTimes(7);
    expect(onNavigate.mock.calls[6]?.[0]).toBe(home);
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(launcher()).toHaveFocus());
    rerender(mobileBar());
    await user.click(launcher());
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onNavigate).toHaveBeenCalledTimes(7);
  });

  it('TB-AC04 focuses the first destination once, traps both Tab directions and returns on all dismissals', async () => {
    const driver = resizeDriver();
    const user = userEvent.setup();
    render(
      <>
        {mobileBar()}
        <button type='button'>Outside</button>
      </>
    );
    driver.set(390);
    const trigger = launcher();
    const outside = screen.getByRole('button', { name: 'Outside' });
    for (const dismiss of ['Escape', 'Close', 'Scrim']) {
      await user.click(trigger);
      const panel = sheet();
      const [first, second] = sheetLinks();
      const close = within(panel).getByRole('button', { name: mobileNavigation.dismissLabel });
      expect(panel).toBeVisible();
      expect(trigger).toHaveAttribute('aria-controls', panel.id);
      expect(first).toHaveFocus();
      await user.tab();
      expect(second).toHaveFocus();
      await user.tab();
      expect(close).toHaveFocus();
      await user.tab();
      expect(first).toHaveFocus();
      await user.tab({ shift: true });
      expect(close).toHaveFocus();
      outside.focus();
      expect(panel).toContainElement(document.activeElement as HTMLElement);
      if (dismiss === 'Escape') {
        await user.keyboard('{Escape}');
      } else if (dismiss === 'Close') {
        await user.click(close);
      } else if (panel.parentElement) {
        await user.click(panel.parentElement);
      }
      expect(screen.queryByRole('dialog')).toBeNull();
      await waitFor(() => expect(trigger).toHaveFocus());
    }
  });

  it('TB-AC04 continues from hidden targets without taking focus from another control', async () => {
    const driver = resizeDriver();
    const user = userEvent.setup();
    const view = (props: Partial<TopBarProps> = {}) => (
      <>
        {mobileBar(props)}
        <button type='button'>Outside</button>
      </>
    );
    const { rerender } = render(view({ items: [home, about] }));
    driver.set(900);
    launcher().focus();
    launcher().blur(); // CSS can hide the active branch before observation.
    driver.set(901);
    expect(screen.getByRole('link', { name: 'Home' })).toHaveFocus();
    driver.set(900);
    expect(launcher()).toHaveFocus();
    const outside = screen.getByRole('button', { name: 'Outside' });
    outside.focus();
    driver.set(901);
    driver.set(900);
    expect(outside).toHaveFocus();
    await user.click(launcher());
    rerender(view({ items: [], mobileNavigation: undefined }));
    expect(screen.queryByRole('dialog')).toBeNull();
    const row = screen.getByRole('navigation', { name: 'Main' }).parentElement;
    await waitFor(() => expect(row).toHaveFocus());
    expect(row).toHaveAttribute('tabindex', '-1');
    expect(document.body).not.toHaveAttribute('data-scroll-locked');
    rerender(view());
    driver.set(900);
    await user.click(launcher());
    fireEvent.click(within(sheet()).getByRole('link', { name: 'Home' }));
    outside.focus();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(outside).toHaveFocus();
  });

  it('TB-AC05 moves one End outside and after the sheet nav, only while enabled and open', async () => {
    const driver = resizeDriver();
    const user = userEvent.setup();
    const children = partsWithEnd();
    const { rerender } = render(mobileBar({ children }));
    driver.set(900);
    const header = screen.getByRole('banner');
    await user.click(launcher());
    expect(header).toContainElement(screen.getByText('Utilities'));
    expect(within(sheet()).queryByRole('button', { name: 'Utilities' })).toBeNull();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(launcher()).toHaveFocus());
    driver.set(902);
    rerender(mobileBar({ children, mobileNavigation: { ...mobileNavigation, endPlacement: 'sheet' } }));
    screen.getByRole('button', { name: 'Utilities' }).focus();
    driver.set(900);
    expect(screen.queryByText('Utilities')).toBeNull();
    expect(launcher()).toHaveFocus();
    await user.click(launcher());
    expect(screen.getAllByText('Utilities')).toHaveLength(1);
    const navigation = within(sheet()).getByRole('navigation', { name: 'Main' });
    const utilities = within(sheet()).getByRole('button', { name: 'Utilities' });
    expect(navigation).not.toContainElement(utilities);
    expect(navigation.compareDocumentPosition(utilities) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await user.tab();
    await user.tab();
    expect(utilities).toHaveFocus();
    driver.set(901);
    expect(header).toContainElement(screen.getByRole('button', { name: 'Utilities' }));
    await waitFor(() => expect(screen.getByRole('link', { name: 'About' })).toHaveFocus());
    driver.set(900);
    expect(screen.queryByText('Utilities')).toBeNull();
    rerender(mobileBar({ children, items: [], mobileNavigation: { ...mobileNavigation, endPlacement: 'sheet' } }));
    expect(header).toContainElement(screen.getByRole('button', { name: 'Utilities' }));
  });

  it('TB-AC06 renders independent token-sized controls and a current cue separate from the focus outline', async () => {
    const driver = resizeDriver();
    const user = userEvent.setup();
    render(mobileBar({ dir: 'rtl' }));
    driver.set(320);
    const trigger = launcher();
    await user.click(trigger);
    expect(sheet()).toHaveAttribute('dir', 'rtl');
    expect(sheet()).toHaveClass(
      'justify-self-end',
      'supports-[justify-self:self-end]:[justify-self:self-end]',
      '[:has(>_&)]:z-modal'
    );
    for (const button of [trigger, within(sheet()).getByRole('button', { name: mobileNavigation.dismissLabel })]) {
      expect(button).toHaveClass('eg-icon-btn', 'size-12', 'after:size-14');
      expect(button.querySelector('button')).toBeNull();
    }
    for (const link of sheetLinks()) {
      expect(link).toHaveClass(
        'box-border',
        'min-h-14',
        'min-w-14',
        'wrap-anywhere',
        'focus-visible:outline-focus-ring',
        'aria-[current=page]:underline'
      );
    }
  });

  it('TB-AC07 keeps the fixed header, backing, width and explicit state while the sheet is open', async () => {
    const driver = resizeDriver();
    const user = userEvent.setup();
    const scroll = scrollDriver();
    const { rerender } = render(
      mobileBar({ initialBackground: 'solid', contentWidth: 'full', 'data-state': 'transparent' })
    );
    driver.set(900);
    const header = screen.getByRole('banner');
    const row = screen.getByRole('navigation').parentElement;
    await user.click(launcher());
    expect(sheet()).toBeInTheDocument();
    scroll.move(12);
    scroll.flush();
    expect(header).toHaveClass('eg-topbar', 'eg-surface', 'fixed', 'w-full');
    expect(header).toHaveAttribute('data-state', 'transparent');
    expect(header).not.toHaveAttribute('mobilenavigation');
    expect(row).not.toHaveClass('max-w-[var(--content-max)]');
    rerender(mobileBar({ initialBackground: 'solid' }));
    expect(header).toHaveAttribute('data-state', 'glass');
    expect(row).toHaveClass('max-w-[var(--content-max)]');
    expect(sheet()).toBeInTheDocument();
  });
});

describe('TopBar under the Pulso document root', () => {
  beforeEach(() => document.documentElement.setAttribute('data-eg-register', 'pulso'));
  afterEach(() => document.documentElement.removeAttribute('data-eg-register'));

  const pulsoGlass = '[:root[data-eg-register=pulso]_&]:data-[state=glass]';
  // #698 S1: qualified glass applies by default inside the support and bound gates; no preference wrapper.
  const qualified =
    '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]:[:root[data-eg-register=pulso][data-eg-pulso-glass=bounded]_&]:data-[state=glass]';
  const reduced = '[@media(prefers-reduced-transparency:reduce)]';
  const preferences = '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]';

  it.each(['transparent', 'solid'] as const)(
    'TB6-01 connects qualified glass and its fallback to the resolved state over the %s initial backing',
    (initialBackground) => {
      const scroll = scrollDriver(32);
      const { rerender } = render(mobileBar({ initialBackground }));
      const header = screen.getByRole('banner');
      expect(header).toHaveAttribute('data-state', 'glass');
      expect(header).not.toHaveAttribute('data-eg-register');
      expect(header).toHaveClass(
        `${pulsoGlass}:bg-primitive-neutral-950`,
        `${pulsoGlass}:border-b-alpha-red-22`,
        `${pulsoGlass}:shadow-none`,
        `${pulsoGlass}:[backdrop-filter:none]`,
        `${pulsoGlass}:[-webkit-backdrop-filter:none]`,
        `${qualified}:bg-[color:var(--color-surface-pulso-topbar)]`,
        `${qualified}:[backdrop-filter:blur(var(--blur-glass))_saturate(var(--saturation-pulso-topbar))]`,
        `${qualified}:[-webkit-backdrop-filter:blur(var(--blur-glass))_saturate(var(--saturation-pulso-topbar))]`,
        `forced-colors:${pulsoGlass}:bg-[color:Canvas]`,
        `forced-colors:${pulsoGlass}:border-b-[color:CanvasText]`
      );
      // Reduced transparency restores the opaque fill and drops the filter; forced colors, alone or with it,
      // restore system paint on the qualified selector.
      expect(header).toHaveClass(
        `${reduced}:${qualified}:bg-primitive-neutral-950`,
        `forced-colors:${qualified}:bg-[color:Canvas]`,
        `forced-colors:${reduced}:${qualified}:bg-[color:Canvas]`,
        `${preferences}:${qualified}:[backdrop-filter:none]`,
        `${preferences}:${qualified}:[-webkit-backdrop-filter:none]`
      );
      expect(header.className).not.toContain('not_(prefers-reduced-transparency');
      expect(header.className).not.toContain('bg-bg-canvas/90');
      rerender(mobileBar({ initialBackground, 'data-state': 'transparent' }));
      expect(header).toHaveAttribute('data-state', 'transparent');
      scroll.move(0);
      scroll.flush();
      rerender(mobileBar({ initialBackground, 'data-state': 'glass' }));
      expect(header).toHaveAttribute('data-state', 'glass');
      rerender(mobileBar({ initialBackground }));
      expect(header).not.toHaveAttribute('data-state');
      expect(header).toHaveClass(initialBackground === 'solid' ? 'bg-surface-1' : 'bg-transparent');
      scroll.move(1);
      scroll.flush();
      expect(header).toHaveAttribute('data-state', 'glass');
      scroll.move(0);
      scroll.flush();
      expect(header).not.toHaveAttribute('data-state');
    }
  );

  it('TB6-02 keeps the transparent search/nav host safe without changing the state or brand-only header', () => {
    scrollDriver(0);
    const unsettled =
      '[@media_not_(forced-colors:active)]:[:root[data-eg-register=pulso]:not([data-eg-pulso-glass=bounded])_&';
    const initial = `${unsettled}:not([data-state=glass])]:bg-primitive-neutral-950`;
    const explicit = `${unsettled}]:data-[state=transparent]:bg-primitive-neutral-950`;
    const { rerender } = render(mobileBar());
    const header = screen.getByRole('banner');
    expect(header).not.toHaveAttribute('data-state');
    expect(header).toHaveClass('bg-transparent', initial);
    rerender(mobileBar({ initialBackground: 'solid', 'data-state': 'transparent' }));
    expect(header).toHaveAttribute('data-state', 'transparent');
    expect(header).toHaveClass(explicit);
    rerender(mobileBar({ initialBackground: 'solid' }));
    expect(header).toHaveClass('bg-surface-1');
    expect(header).not.toHaveClass(initial);
    rerender(
      <TopBar label='Main' items={[]}>
        {brand}
      </TopBar>
    );
    expect(header).not.toHaveClass(initial);
    expect(header).not.toHaveClass(explicit);
    rerender(
      <TopBar label='Main' items={[]}>
        {brand}
        <TopBarSearchFull>
          <button type='button'>Find</button>
        </TopBarSearchFull>
      </TopBar>
    );
    expect(header).toHaveClass(initial);
    expect(screen.getByRole('button', { name: 'Find' })).toBeVisible();
  });

  it('TB5-02 adds both gutters to the scoped content cap on the row, not the query container', () => {
    const cap = '[:root[data-eg-register=pulso]_&]:max-w-[calc(var(--content-max)+2*var(--gutter))]';
    const { rerender } = render(mobileBar({ dir: 'rtl' }));
    const header = screen.getByRole('banner');
    const row = screen.getByRole('navigation', { name: 'Main' }).parentElement;
    const container = row?.parentElement;
    expect(header).toHaveAttribute('dir', 'rtl');
    expect(header).toHaveClass('w-full', 'border-b');
    expect(header).not.toHaveClass(cap);
    expect(container).toHaveClass('@container', 'w-full');
    expect(container).not.toHaveClass(cap);
    expect(row).toHaveClass('box-border', 'w-full', 'px-[var(--gutter)]', 'h-[var(--nav-height)]', cap);
    rerender(mobileBar({ dir: 'rtl', contentWidth: 'full' }));
    expect(row).toHaveClass('w-full', 'px-[var(--gutter)]', 'h-[var(--nav-height)]');
    expect(row).not.toHaveClass(cap);
    expect(row).not.toHaveClass('max-w-[var(--content-max)]');
  });

  it('TB5-03 keeps glass and the v0.4 compact focus path separate', async () => {
    const driver = resizeDriver();
    scrollDriver(20);
    render(
      mobileBar({
        mobileNavigation: { ...mobileNavigation, endPlacement: 'sheet' },
        children: (
          <>
            {brand}
            {end}
          </>
        )
      })
    );
    const header = screen.getByRole('banner');
    const user = userEvent.setup();
    driver.set(900);
    expect(screen.queryByRole('button', { name: 'Utilities' })).not.toBeInTheDocument();
    await user.click(launcher());
    const dialog = sheet();
    expect(header).not.toContainElement(dialog);
    expect(header).toHaveAttribute('data-state', 'glass');
    expect(dialog).not.toHaveAttribute('data-state', 'glass');
    expect(sheetLinks()[0]).toHaveFocus();
    expect(sheetLinks()[1]).toHaveAttribute('aria-current', 'page');
    expect(screen.getAllByRole('button', { name: 'Utilities' })).toHaveLength(1);
    driver.set(900.5);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body).not.toHaveAttribute('data-scroll-locked');
    await waitFor(() => expect(screen.getByRole('link', { name: 'About' })).toHaveFocus());
    expect(header).toHaveAttribute('data-state', 'glass');
    expect(screen.getAllByRole('button', { name: 'Utilities' })).toHaveLength(1);
  });
});

describe('TopBar', () => {
  it('TB5-04 preserves the unregistered v0.4 default output', () => {
    scrollDriver();
    render(
      <TopBar label='Main' items={[home, currentAbout]}>
        {brand}
      </TopBar>
    );
    const header = screen.getByRole('banner');
    const nav = within(header).getByRole('navigation', { name: 'Main' });
    expect(document.documentElement).not.toHaveAttribute('data-eg-register');
    expect(header).not.toHaveAttribute('data-state');
    expect(header).toHaveClass(
      'eg-topbar',
      'fixed',
      'z-fixed',
      'w-full',
      'bg-transparent',
      'border-transparent',
      'shadow-none'
    );
    expect(nav.parentElement).toHaveClass('max-w-[var(--content-max)]', 'px-[var(--gutter)]', 'h-[var(--nav-height)]');
    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '#home');
    expect(within(nav).getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page');
    expect(within(header).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('partitions reordered and fragment-wrapped known parts into DOM order', () => {
    render(
      <TopBar label='Main' items={[home]}>
        <TopBarUserMenu>
          <button>Account</button>
        </TopBarUserMenu>
        <>
          <TopBarSearchFull>
            <button>Search</button>
          </TopBarSearchFull>
          {brand}
        </>
      </TopBar>
    );
    expect(Array.from(screen.getByRole('banner').querySelectorAll('a,button')).map((el) => el.textContent)).toEqual([
      'Brand',
      'Home',
      'Search',
      'Account'
    ]);
  });
  it('warns about a missing brand', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(
      <TopBar label='Main' items={[]}>
        <TopBarUserMenu>
          <button>Account</button>
        </TopBarUserMenu>
      </TopBar>
    );
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/brand/i));
    warn.mockRestore();
  });
  it('warns about duplicate parts', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(
      <TopBar label='Main' items={[]}>
        {brand}
        <TopBarBrand>
          <a href='/other'>Other</a>
        </TopBarBrand>
      </TopBar>
    );
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/duplicate/i));
    warn.mockRestore();
  });
  it('warns about non-part children', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(
      <TopBar label='Main' items={[]}>
        {brand}
        <span>Invalid</span>
      </TopBar>
    );
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/part/i));
    warn.mockRestore();
  });
  it('TB-01 renders named native landmarks, ordered links and host current state', () => {
    const { rerender } = render(
      <TopBar label='Main' items={[{ ...home, 'aria-current': 'page' }, about]} id='site' data-owner='host'>
        {brand}
      </TopBar>
    );
    const header = screen.getByRole('banner');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(header).toHaveAttribute('id', 'site');
    expect(header).toHaveAttribute('data-owner', 'host');
    expect(within(nav).getByRole('list')).toBeInTheDocument();
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Home', 'About']);
    expect(links[0]).toHaveAttribute('aria-current', 'page');
    expect(links[1]).not.toHaveAttribute('aria-current');
    expect(within(nav).queryByRole('banner')).toBeNull();
    rerender(
      <TopBar label='Main' items={[]}>
        {brand}
      </TopBar>
    );
    expect(screen.getByRole('list')).toBeEmptyDOMElement();
  });
  it('renders the v0.3 full-height link finish with a 44.8px minimum target', () => {
    const { rerender } = render(
      <TopBar label='Main' items={[{ ...home, 'aria-current': 'page' }, about]}>
        {brand}
      </TopBar>
    );
    const links = within(screen.getByRole('navigation')).getAllByRole('link');
    expect(links.filter((link) => link.getAttribute('aria-current') === 'page')).toEqual([links[0]]);
    for (const link of links) {
      expect(link).toHaveClass(
        'relative',
        'inline-flex',
        'items-center',
        'h-full',
        'min-h-14',
        'font-sans',
        'text-body-large',
        'text-fg-secondary',
        'after:absolute',
        'after:-bottom-px',
        'after:h-[calc(var(--space-1)*0.625)]',
        'after:w-full',
        'after:bg-transparent',
        'after:transition-colors',
        'motion-reduce:after:transition-none',
        'aria-[current=page]:after:bg-bg-flood',
        'aria-[current=page]:font-[var(--text-label-default--font-weight)]',
        'aria-[current=page]:text-fg-default',
        'hover:text-fg-default',
        'no-underline',
        'focus-visible:outline-2',
        'focus-visible:outline-focus-ring'
      );
      for (const removed of [
        'after:rounded-full',
        'after:inset-x-3',
        'aria-[current=page]:after:shadow-glow-base',
        'aria-[current=page]:underline'
      ]) {
        expect(link).not.toHaveClass(removed);
      }
      expect(link.parentElement).toHaveClass('h-full');
    }
    expect(screen.getByRole('navigation')).toHaveClass('h-full');
    expect(screen.getByRole('list')).toHaveClass('h-full', 'gap-8');
    rerender(
      <TopBar label='Main' items={[home, about]}>
        {brand}
      </TopBar>
    );
    expect(within(screen.getByRole('navigation')).queryByRole('link', { current: 'page' })).toBeNull();
  });
  it('S4 (#698) sets the Pulso navigation metrics beside the Grafito size, on the desktop links only', () => {
    render(
      <TopBar label='Main' items={[{ ...home, 'aria-current': 'page' }, about]}>
        {brand}
      </TopBar>
    );
    for (const link of within(screen.getByRole('navigation')).getAllByRole('link')) {
      expect(link).toHaveClass(
        'text-body-large',
        '[:root[data-eg-register=pulso]_&]:text-[length:var(--text-pulso-nav-link)]',
        '[:root[data-eg-register=pulso]_&]:[font-weight:var(--text-pulso-nav-link--font-weight)]'
      );
    }
  });
  it('A5 preserves native navigation order, tab stops and arrow-key behavior', async () => {
    const user = userEvent.setup();
    render(
      <TopBar label='Main' items={[home, about]}>
        {brand}
      </TopBar>
    );
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Home', '#home'],
      ['About', '#about']
    ]);
    expect(within(nav).queryByRole('tab')).toBeNull();
    expect(within(nav).queryByRole('menu')).toBeNull();
    for (const link of links) {
      expect(link).not.toHaveAttribute('aria-selected');
      expect(link).not.toHaveAttribute('tabindex');
    }
    await user.tab();
    expect(screen.getByRole('link', { name: 'Brand' })).toHaveFocus();
    await user.tab();
    expect(links[0]).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(links[0]).toHaveFocus();
    await user.tab();
    expect(links[1]).toHaveFocus();
  });
  it('TB-02 preserves native links and forwards click events without changing focus', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn((_item, event: React.MouseEvent<HTMLAnchorElement>) => event.preventDefault());
    const { rerender } = render(
      <TopBar label='Main' items={[home, about]} onNavigate={onNavigate}>
        {brand}
      </TopBar>
    );
    const link = screen.getByRole('link', { name: 'Home' });
    expect(fireEvent.click(link, { ctrlKey: true })).toBe(false);
    expect(onNavigate.mock.calls[0]?.[0]).toBe(home);
    expect(onNavigate.mock.calls[0]?.[1].ctrlKey).toBe(true);
    fireEvent(link, new MouseEvent('auxclick', { bubbles: true, button: 1 }));
    expect(onNavigate).toHaveBeenCalledTimes(1);
    link.focus();
    await user.keyboard('{Enter}');
    expect(onNavigate).toHaveBeenCalledTimes(2);
    rerender(
      <TopBar label='Main' items={[home, { ...about, 'aria-current': 'page' }]} onNavigate={onNavigate}>
        {brand}
      </TopBar>
    );
    expect(link).toHaveFocus();
    expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page');
  });
  it('TB-03 preserves the explicit glass state and treatment without a scroll listener', () => {
    const spy = vi.spyOn(window, 'addEventListener');
    const { rerender } = render(
      <TopBar label='Main' items={[]} data-state='transparent'>
        {brand}
      </TopBar>
    );
    const header = screen.getByRole('banner');
    expect(header).toHaveAttribute('data-state', 'transparent');
    expect(header).toHaveClass(
      'data-[state=glass]:bg-surface-overlay',
      'data-[state=glass]:border-border-hairline-strong',
      'data-[state=glass]:shadow-[var(--shadow-edge-strong),var(--shadow-elev-3)]'
    );
    expect(header.className).toContain('prefers-reduced-transparency:reduce');
    expect(header).toHaveClass('motion-reduce:transition-none');
    rerender(
      <TopBar label='Main' items={[]} data-state='glass'>
        {brand}
      </TopBar>
    );
    expect(header).toHaveAttribute('data-state', 'glass');
    expect(spy.mock.calls.filter(([name]) => name === 'scroll')).toHaveLength(0);
    spy.mockRestore();
  });
  it('TB-04 composes supplied controls and leaves absent parts out', () => {
    const { rerender } = render(
      <TopBar label='Main' items={[home]}>
        {brand}
        <TopBarSearchFull>
          <button>Full search</button>
        </TopBarSearchFull>
        <TopBarSearchCompact>
          <button>Compact search</button>
        </TopBarSearchCompact>
        <TopBarUserMenu>
          <button>Account</button>
        </TopBarUserMenu>
        <TopBarMobileTrigger>
          <button>Menu</button>
        </TopBarMobileTrigger>
      </TopBar>
    );
    const header = screen.getByRole('banner');
    expect(Array.from(header.querySelectorAll('a,button')).map((el) => el.textContent)).toEqual([
      'Brand',
      'Home',
      'Full search',
      'Compact search',
      'Account',
      'Menu'
    ]);
    rerender(
      <TopBar label='Main' items={[]}>
        {brand}
      </TopBar>
    );
    expect(header.querySelectorAll('button')).toHaveLength(0);
  });
  it('TB-05 gives desktop and compact branches exclusive and equality container variants', () => {
    render(
      <TopBar label='Main' items={[home]}>
        {brand}
        <TopBarSearchFull>
          <button>Full</button>
        </TopBarSearchFull>
        <TopBarSearchCompact>
          <button>Compact</button>
        </TopBarSearchCompact>
        <TopBarMobileTrigger>
          <button>Menu</button>
        </TopBarMobileTrigger>
      </TopBar>
    );
    for (const el of [screen.getByRole('navigation'), screen.getByText('Full').parentElement]) {
      expect(el).toHaveClass('@max-[900px]:hidden', '[@container_(width=900px)]:hidden');
    }
    for (const el of [screen.getByText('Compact').parentElement, screen.getByText('Menu').parentElement]) {
      expect(el).toHaveClass('hidden', '@max-[900px]:block', '[@container_(width=900px)]:block');
    }
  });
  it('accepts non-link brand content without a composition warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(
      <TopBar label='Main' items={[]}>
        <TopBarBrand>Product identity</TopBarBrand>
      </TopBar>
    );
    expect(screen.getByText('Product identity')).toBeInTheDocument();
    expect(warn).not.toHaveBeenCalled();
  });

  it('places an arbitrary end slot after both search branches and before the user and mobile parts', () => {
    render(
      <TopBar label='Main' items={[home]}>
        <TopBarMobileTrigger>
          <button>Menu</button>
        </TopBarMobileTrigger>
        <TopBarUserMenu>
          <button>Account</button>
        </TopBarUserMenu>
        <TopBarEnd>
          Online <span>Ready</span>
        </TopBarEnd>
        <TopBarSearchCompact>
          <button>Compact</button>
        </TopBarSearchCompact>
        <TopBarSearchFull>
          <button>Full</button>
        </TopBarSearchFull>
        {brand}
      </TopBar>
    );
    const header = screen.getByRole('banner');
    const end = screen.getByText('Ready').parentElement;
    expect(end).toHaveTextContent('Online Ready');
    expect(Array.from(header.querySelectorAll('a,button,span')).map((node) => node.textContent)).toEqual([
      'Brand',
      'Home',
      'Full',
      'Compact',
      'Ready',
      'Account',
      'Menu'
    ]);
    for (const hidden of ['hidden', '@max-[900px]:hidden', '[@container_(width=900px)]:hidden']) {
      expect(end).not.toHaveClass(hidden);
    }
    expect(screen.getByText('Full').parentElement).toHaveClass('@max-[900px]:hidden');
    expect(screen.getByText('Compact').parentElement).toHaveClass('hidden', '@max-[900px]:block');
  });

  it('accepts empty and fragment end content and keeps only the first end part', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { rerender } = render(
      <TopBar label='Main' items={[]}>
        {brand}
        <TopBarEnd>{null}</TopBarEnd>
      </TopBar>
    );
    expect(screen.getByRole('banner').querySelectorAll('nav + div')).toHaveLength(1);
    rerender(
      <TopBar label='Main' items={[]}>
        {brand}
        <TopBarEnd>
          <>
            First <span>fragment</span>
          </>
        </TopBarEnd>
        <TopBarEnd>Second</TopBarEnd>
      </TopBar>
    );
    expect(screen.getByText('fragment')).toBeInTheDocument();
    expect(screen.queryByText('Second')).toBeNull();
    expect(warn).toHaveBeenCalledWith('TopBar received a duplicate end part.');
  });

  it('uses transparent backing by default and composes the solid Surface backing only when requested', () => {
    const { rerender } = render(
      <TopBar label='Main' items={[]}>
        {brand}
      </TopBar>
    );
    const header = screen.getByRole('banner');
    expect(header).toHaveClass('bg-transparent', 'bg-none');
    expect(header).not.toHaveClass('bg-surface-1');
    expect(header).not.toHaveClass('bg-[image:var(--gradient-sheen)]');
    rerender(
      <TopBar label='Main' items={[]} initialBackground='transparent'>
        {brand}
      </TopBar>
    );
    expect(header).toHaveClass('bg-transparent', 'bg-none');
    rerender(
      <TopBar label='Main' items={[]} initialBackground='solid'>
        {brand}
      </TopBar>
    );
    expect(header).toHaveClass(
      'eg-surface',
      'bg-surface-1',
      'bg-[image:var(--gradient-sheen)]',
      'shadow-edge',
      'border-b'
    );
    expect(header).toHaveClass(
      'data-[state=glass]:bg-none',
      'data-[state=transparent]:bg-transparent',
      'data-[state=transparent]:bg-none'
    );
  });

  it('constrains the row by default or allows full width while retaining gutters and full-bleed root', () => {
    const { rerender } = render(
      <TopBar label='Main' items={[]}>
        {brand}
      </TopBar>
    );
    const header = screen.getByRole('banner');
    const row = screen.getByRole('navigation').parentElement;
    expect(header).toHaveClass('w-full', 'inset-x-0');
    expect(row).toHaveClass('w-full', 'mx-auto', 'max-w-[var(--content-max)]', 'px-[var(--gutter)]');
    rerender(
      <TopBar label='Main' items={[]} contentWidth='content'>
        {brand}
      </TopBar>
    );
    expect(row).toHaveClass('max-w-[var(--content-max)]', 'px-[var(--gutter)]');
    rerender(
      <TopBar label='Main' items={[]} contentWidth='full'>
        {brand}
      </TopBar>
    );
    expect(row).toHaveClass('w-full', 'px-[var(--gutter)]');
    expect(row).not.toHaveClass('max-w-[var(--content-max)]');
    expect(header).toHaveClass('w-full', 'inset-x-0');
  });

  it('samples scroll in one passive rAF, restores the backing at the top, and cleans up', () => {
    const driver = scrollDriver();
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(
      <TopBar label='Main' items={[]} initialBackground='solid'>
        {brand}
      </TopBar>
    );
    const header = screen.getByRole('banner');
    expect(header).not.toHaveAttribute('data-state');
    expect(
      add.mock.calls.some(
        ([type, , options]) => type === 'scroll' && typeof options === 'object' && options?.passive === true
      )
    ).toBe(true);
    driver.move(1);
    driver.move(20);
    expect(driver.pending()).toBe(1);
    expect(driver.request).toHaveBeenCalledTimes(1);
    expect(header).not.toHaveAttribute('data-state');
    driver.flush();
    expect(header).toHaveAttribute('data-state', 'glass');
    driver.move(0);
    driver.flush();
    expect(header).not.toHaveAttribute('data-state');
    driver.move(5);
    unmount();
    expect(driver.cancel).toHaveBeenCalledTimes(1);
    expect(driver.pending()).toBe(0);
    expect(remove.mock.calls.some(([type]) => type === 'scroll')).toBe(true);
  });

  it.each(['transparent', 'glass'] as const)(
    'host state %s wins at both scroll positions and removal resynchronizes',
    (state) => {
      const driver = scrollDriver();
      const add = vi.spyOn(window, 'addEventListener');
      const { rerender } = render(
        <TopBar label='Main' items={[]} initialBackground='solid' data-state={state}>
          {brand}
        </TopBar>
      );
      const header = screen.getByRole('banner');
      expect(header).toHaveAttribute('data-state', state);
      driver.move(10);
      expect(header).toHaveAttribute('data-state', state);
      driver.move(0);
      expect(header).toHaveAttribute('data-state', state);
      driver.move(10);
      expect(driver.pending()).toBe(0);
      expect(add.mock.calls.filter(([type]) => type === 'scroll')).toHaveLength(0);
      rerender(
        <TopBar label='Main' items={[]} initialBackground='solid'>
          {brand}
        </TopBar>
      );
      expect(header).toHaveAttribute('data-state', 'glass');
      driver.move(0);
      driver.flush();
      expect(header).not.toHaveAttribute('data-state');
      driver.move(5);
      expect(driver.pending()).toBe(1);
      rerender(
        <TopBar label='Main' items={[]} initialBackground='solid' data-state={state}>
          {brand}
        </TopBar>
      );
      expect(header).toHaveAttribute('data-state', state);
      expect(driver.pending()).toBe(0);
      expect(driver.cancel).toHaveBeenCalled();
    }
  );

  it('keeps a supplied Dialog in control of opening, Escape and the host-selected header state', async () => {
    const user = userEvent.setup();
    render(
      <Dialog>
        <TopBar label='Main' items={[]} data-state='transparent'>
          {brand}
          <TopBarMobileTrigger>
            <DialogTrigger asChild={true}>
              <button type='button'>Menu</button>
            </DialogTrigger>
          </TopBarMobileTrigger>
        </TopBar>
        <DialogContent title='Mobile navigation'>Destinations</DialogContent>
      </Dialog>
    );
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    expect(screen.getByRole('dialog', { name: 'Mobile navigation' })).toBeInTheDocument();
    expect(document.querySelector('header')).toHaveAttribute('data-state', 'transparent');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders unscrolled on the server and first client render, then synchronizes an already-scrolled window', () => {
    scrollDriver(12);
    let firstClientState: string | null | undefined;
    function Probe() {
      useLayoutEffect(() => {
        firstClientState = document.querySelector('header')?.getAttribute('data-state');
      }, []);
      return <span>Identity</span>;
    }
    const view = (
      <TopBar label='Main' items={[]}>
        <TopBarBrand>
          <Probe />
        </TopBarBrand>
      </TopBar>
    );
    expect(renderToString(view)).not.toContain('data-state="glass"');
    render(view);
    expect(firstClientState).toBeNull();
    expect(screen.getByRole('banner')).toHaveAttribute('data-state', 'glass');
  });

  it('TB-07 and TB-08 keep root fixed and container internal without legacy markers', () => {
    render(
      <TopBar label='Main' items={[home]} className='z-50'>
        {brand}
      </TopBar>
    );
    const header = screen.getByRole('banner');
    expect(header).toHaveClass('eg-topbar', 'fixed', 'z-50', '[container-type:normal]', '[container-name:none]');
    expect(header).not.toHaveClass('z-fixed');
    expect(header).not.toHaveClass('@container');
    expect(header.querySelector('.\\@container')).not.toBeNull();
    expect(header.innerHTML).not.toMatch(/eg-topbar__|is-scrolled|is-open/);
    expect(header.className).not.toMatch(/is-scrolled|is-open/);
  });
});
