import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { LanguageSwitcherItem, LanguageSwitcherProps } from '../../index';
import { LanguageSwitcher, TopBar, TopBarBrand, TopBarEnd, TopBarUserMenu } from '../../index';

const english = { href: '#english', label: 'English', lang: 'en-GB' } as const;
const spanish = { href: '#spanish', label: 'Español', lang: 'es', hrefLang: 'es-MX' } as const;
const pair = [english, spanish] as const;
const groupName = 'Language';
const group = () => screen.getByRole('group', { name: groupName });
const current = (item: LanguageSwitcherItem): LanguageSwitcherItem => ({ ...item, 'aria-current': 'true' });
const check = (link: HTMLElement) => link.querySelector('svg');

const missingFields = [undefined, ' \t '].flatMap((value) =>
  (['href', 'label', 'lang'] as const).map(
    (key) => [`${key} = ${JSON.stringify(value)}`, [{ ...english, [key]: value }, spanish]] as const
  )
);

const invalidPairs: readonly (readonly [string, unknown])[] = [
  ['missing items', undefined],
  ['not an array', { first: english, second: spanish }],
  ['zero items', []],
  ['one item', [english]],
  ['three items', [...pair, { href: '#third', label: 'Français', lang: 'fr' }]],
  ['missing item', [english, undefined]],
  ...missingFields,
  ['blank target language', [english, { ...spanish, hrefLang: ' \t ' }]],
  ['case-insensitive duplicate derived target language', [english, { ...spanish, hrefLang: 'EN-gb' }]],
  ['duplicate explicit target languages', [{ ...english, hrefLang: 'es-MX' }, spanish]],
  ['duplicate URLs', [english, { ...spanish, href: english.href }]]
];

function expectPair(root: HTMLElement) {
  expect(within(root).getByRole('list').tagName).toBe('UL');
  const rowLinks = within(root)
    .getAllByRole('listitem')
    .map((row) => within(row).getByRole('link'));
  expect(rowLinks).toHaveLength(2);
  for (const [index, item] of pair.entries()) {
    const link = within(root).getByRole('link', { name: item.label });
    expect(link).toBe(rowLinks[index]);
    expect(link.tagName).toBe('A');
    expect(link).toHaveTextContent(item.label);
    expect(link).toBeVisible();
    expect(link).toHaveAttribute('href', item.href);
    expect(link).toHaveAttribute('lang', item.lang);
    expect(link).toHaveAttribute('hreflang', 'hrefLang' in item ? item.hrefLang : item.lang);
  }
}

describe('LanguageSwitcher v0.1 public contract', () => {
  it('LS-AC01 exposes a named pair of authored native destinations in order', () => {
    render(<LanguageSwitcher label={groupName} items={pair} />);
    expectPair(group());
    expect(screen.getAllByRole('link')).toHaveLength(2);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('LS-AC02 marks only the host-selected link, with a decorative check independent of artwork', () => {
    const icon = (
      <span role='img' aria-label='Decorative artwork'>
        ✦
      </span>
    );
    const { rerender } = render(
      <LanguageSwitcher label={groupName} items={[current(english), { ...spanish, icon }]} />
    );
    const first = within(group()).getByRole('link', { name: english.label });
    const second = within(group()).getByRole('link', { name: spanish.label });
    const artwork = within(second).getByText('✦');
    expect(artwork.parentElement).toHaveAttribute('aria-hidden', 'true');
    expect(first).toHaveAttribute('aria-current', 'true');
    expect(check(first)).toHaveAttribute('aria-hidden', 'true');
    expect(check(first)).toHaveAttribute('focusable', 'false');
    expect(check(second)).toBeNull();
    expectPair(group());
    first.focus();
    rerender(<LanguageSwitcher label={groupName} items={[english, current(spanish)]} />);
    expect(first).toHaveFocus();
    expect(first).not.toHaveAttribute('aria-current');
    expect(second).toHaveAttribute('aria-current', 'true');
    expect(check(first)).toBeNull();
    expect(check(second)).toHaveAttribute('aria-hidden', 'true');
    expect(artwork).not.toBeInTheDocument();
    expectPair(group());
    for (const items of [pair, [current(english), current(spanish)] as const]) {
      rerender(<LanguageSwitcher label={groupName} items={items} />);
      expect(first).toHaveFocus();
      expectPair(group());
      expect(group().querySelector('[aria-current], svg')).toBeNull();
    }
  });

  it('LS-AC02 renders nothing without a nonblank group name', () => {
    const { container, rerender } = render(<LanguageSwitcher label={groupName} items={pair} />);
    expect(group()).toBeInTheDocument();
    for (const label of [undefined, ' \t ']) {
      rerender(<LanguageSwitcher label={label as string} items={pair} />);
      expect(container).toBeEmptyDOMElement();
    }
  });

  it.each(invalidPairs)('LS-AC02 renders no group for %s', (_reason, invalid) => {
    const { container, rerender } = render(<LanguageSwitcher label={groupName} items={pair} />);
    expectPair(group());
    rerender(<LanguageSwitcher label={groupName} items={invalid as LanguageSwitcherProps['items']} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('LS-AC03 keeps native link activation and Tab order without selection or storage', async () => {
    const user = userEvent.setup();
    const initialUrl = window.location.href;
    const storageSizes = [localStorage.length, sessionStorage.length];
    render(
      <>
        <button type='button'>Before</button>
        <LanguageSwitcher label={groupName} items={[current(english), spanish]} />
        <button type='button'>After</button>
      </>
    );
    const first = within(group()).getByRole('link', { name: english.label });
    const second = within(group()).getByRole('link', { name: spanish.label });
    const click = vi.fn((event: MouseEvent) => ({ target: event.target, cancelled: event.defaultPrevented }));
    document.addEventListener('click', click);
    try {
      expect(within(group()).queryAllByRole('button')).toHaveLength(0);
      expect(
        group().querySelector('[role="switch"], [aria-selected], [aria-checked], [aria-pressed], [tabindex]')
      ).toBeNull();
      await user.tab();
      expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus();
      await user.tab();
      expect(first).toHaveFocus();
      await user.tab();
      expect(second).toHaveFocus();
      await user.tab();
      expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
      await user.tab({ shift: true });
      expect(second).toHaveFocus();
      await user.keyboard('{Enter}');
      await waitFor(() => expect(window.location.hash).toBe(spanish.href));
      expect(click.mock.results[0]?.value).toEqual({ target: second, cancelled: false });
      await user.click(first);
      await waitFor(() => expect(window.location.hash).toBe(english.href));
      expect(click.mock.results[1]?.value).toEqual({ target: first, cancelled: false });
      for (const link of [first, second]) {
        expect(link).not.toHaveAttribute('target');
        expect(link).not.toHaveAttribute('download');
        expect(fireEvent.click(link, { ctrlKey: true })).toBe(true);
        expect(fireEvent.click(link, { metaKey: true })).toBe(true);
        expect(fireEvent(link, new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true }))).toBe(true);
        expect(fireEvent.contextMenu(link)).toBe(true);
      }
      // Let jsdom finish the fragment navigation it schedules for the modifier-click events.
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(first).toHaveAttribute('aria-current', 'true');
      expect(second).not.toHaveAttribute('aria-current');
      expect(first).toHaveFocus();
      expect([localStorage.length, sessionStorage.length]).toEqual(storageSizes);
    } finally {
      document.removeEventListener('click', click);
      window.history.replaceState(null, '', initialUrl);
    }
  });

  it('LS-AC04 places a single pair in TopBar End or after the compact destination nav', async () => {
    let reportSize: ((width: number) => void) | undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly callback: ResizeObserverCallback) {}
        observe(target: Element) {
          reportSize = (width) => this.callback([{ target, contentRect: { width } } as ResizeObserverEntry], this);
        }
        unobserve() {
          this.disconnect();
        }
        disconnect() {
          reportSize = undefined;
        }
      }
    );
    try {
      const user = userEvent.setup();
      render(
        <TopBar
          label='Main'
          items={[{ id: 'guide', href: '#guide', label: 'Guide' }]}
          mobileNavigation={{
            label: 'Open site menu',
            title: 'Site menu',
            dismissLabel: 'Close site menu',
            endPlacement: 'sheet'
          }}
        >
          <TopBarBrand>
            <a href='#home'>Brand</a>
          </TopBarBrand>
          <TopBarEnd>
            <LanguageSwitcher label={groupName} items={pair} />
          </TopBarEnd>
          <TopBarUserMenu>
            <button type='button'>Account</button>
          </TopBarUserMenu>
        </TopBar>
      );
      const banner = screen.getByRole('banner');
      const size = (width: number) => act(() => reportSize?.(width));
      size(901);
      expect(banner).toContainElement(group());
      expectPair(group());
      expect(within(banner).getByRole('navigation', { name: 'Main' })).not.toContainElement(group());
      for (const width of [900, 899]) {
        size(width);
        expect(screen.queryByText(english.label)).not.toBeInTheDocument();
        const launcher = screen.getByRole('button', { name: 'Open site menu' });
        await user.click(launcher);
        const sheet = screen.getByRole('dialog', { name: 'Site menu' });
        const nav = within(sheet).getByRole('navigation', { name: 'Main' });
        const destination = within(nav).getByRole('link', { name: 'Guide' });
        expect(sheet).toContainElement(group());
        expect(banner).not.toContainElement(group());
        expect(nav).not.toContainElement(group());
        expect(nav.compareDocumentPosition(group()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.getAllByText(english.label)).toHaveLength(1);
        expectPair(group());
        expect(destination).toHaveFocus();
        await user.tab();
        expect(within(group()).getByRole('link', { name: english.label })).toHaveFocus();
        await user.tab();
        expect(within(group()).getByRole('link', { name: spanish.label })).toHaveFocus();
        await user.keyboard('{Escape}');
        expect(screen.queryByText(english.label)).not.toBeInTheDocument();
        await waitFor(() => expect(launcher).toHaveFocus());
      }
      size(901);
      expect(banner).toContainElement(group());
      expectPair(group());
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('LS-AC06 composes the well and layout while protecting group semantics from untyped props', () => {
    const injected = {
      role: 'switch',
      'aria-label': 'Wrong name',
      'aria-labelledby': 'wrong',
      children: 'Injected child',
      tabIndex: 0,
      style: { display: 'none' },
      contentEditable: true,
      dangerouslySetInnerHTML: { __html: 'Injected HTML' },
      asChild: true,
      ref: vi.fn(),
      tone: 'overlay',
      padding: 'lg',
      radius: 'none'
    };
    render(
      <LanguageSwitcher
        {...(injected as unknown as Partial<LanguageSwitcherProps>)}
        label={groupName}
        items={pair}
        id='languages'
        dir='rtl'
        data-owner='host'
        className='mt-1 mt-4 self-end'
      />
    );
    const root = group();
    expect(root.tagName).toBe('DIV');
    expect(root).toHaveClass(
      'eg-language-switcher',
      'eg-surface',
      'p-0',
      'rounded-full',
      'shadow-[var(--shadow-well)]',
      'mt-4',
      'self-end'
    );
    expect(root).not.toHaveClass('mt-1');
    expect(root).toHaveAttribute('id', 'languages');
    expect(root).toHaveAttribute('dir', 'rtl');
    expect(root).toHaveAttribute('data-owner', 'host');
    for (const attr of ['tabindex', 'style', 'contenteditable', 'aria-labelledby', 'aschild']) {
      expect(root).not.toHaveAttribute(attr);
    }
    expect(injected.ref).not.toHaveBeenCalled();
    expect(root).not.toHaveTextContent('Injected');
    expect(within(root).getByRole('list')).toHaveClass('eg-cluster', 'p-1', 'gap-1', 'flex-wrap');
    const link = within(root).getByRole('link', { name: english.label });
    expect(link).toHaveClass('eg-chip', 'pointer-coarse:min-h-14');
    expect(within(link).getByText(english.label)).toHaveClass('whitespace-normal', 'wrap-anywhere');
    expect(within(link).getByText(english.label).parentElement).toHaveClass('min-w-14');
  });

  it('LS-AC07 exports the component, its required readonly pair and no ref or asChild', () => {
    expect(typeof LanguageSwitcher).toBe('function');
    expectTypeOf<LanguageSwitcherProps['items']>().toEqualTypeOf<
      readonly [LanguageSwitcherItem, LanguageSwitcherItem]
    >();
    expectTypeOf<LanguageSwitcherProps['label']>().toEqualTypeOf<string>();
    expectTypeOf<
      Extract<keyof LanguageSwitcherProps, 'ref' | 'asChild' | 'onChange' | 'defaultValue'>
    >().toEqualTypeOf<never>();
  });
});

describe('LanguageSwitcher flags-only mode (#729)', () => {
  const flags = ['🇬🇧', '🇪🇸'] as const;
  const items = [
    {
      ...current(english),
      icon: (
        <span role='img' aria-label='UK flag'>
          {flags[0]}
        </span>
      )
    },
    {
      ...spanish,
      icon: (
        <span role='img' aria-label='Spain flag'>
          {flags[1]}
        </span>
      )
    }
  ] as const;

  it('LS3-01 preserves exactly the labelled markup when hideLabel is omitted or false', () => {
    expectTypeOf<LanguageSwitcherProps['hideLabel']>().toEqualTypeOf<boolean | undefined>();
    const { container, rerender } = render(<LanguageSwitcher label={groupName} items={items} />);
    const markup = container.innerHTML;
    expectPair(group());
    for (const index of [0, 1] as const) {
      const item = items[index];
      const link = within(group()).getByRole('link', { name: item.label });
      expect(within(link).getByText(item.label)).not.toHaveClass('sr-only');
      expect(within(link).getByText(item.label).parentElement).toHaveClass('min-w-14');
      expect(within(link).getByText(flags[index]).parentElement).toHaveAttribute('aria-hidden', 'true');
    }
    const active = within(group()).getByRole('link', { name: english.label });
    expect(check(active)).toHaveAttribute('aria-hidden', 'true');
    rerender(<LanguageSwitcher label={groupName} items={items} hideLabel={false} />);
    expect(container.innerHTML).toBe(markup);
  });

  it('LS3-02 hides both names without altering link semantics and removes the current check', () => {
    render(<LanguageSwitcher label={groupName} items={items} hideLabel={true} />);
    const root = group();
    expectPair(root);
    expect(root).not.toHaveAttribute('hidelabel');
    expect(within(root).queryByRole('img')).not.toBeInTheDocument();
    for (const index of [0, 1] as const) {
      const item = items[index];
      const link = within(root).getByRole('link', { name: item.label });
      const label = within(link).getByText(item.label);
      expect.soft(label).toHaveClass('sr-only');
      expect(label).not.toHaveAttribute('aria-hidden');
      expect(within(link).getByText(flags[index]).parentElement).toHaveAttribute('aria-hidden', 'true');
      expect.soft(check(link)).toBeNull();
      expect.soft(link).toHaveClass('min-h-8', 'pointer-coarse:min-h-14', 'min-w-14', 'justify-center');
    }
    expect(within(root).getByRole('link', { name: english.label, current: true })).toBeInTheDocument();
    expect(within(root).getByRole('link', { name: spanish.label })).not.toHaveAttribute('aria-current');
  });
});
