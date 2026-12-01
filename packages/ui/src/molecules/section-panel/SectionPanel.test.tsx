import { render, renderHook, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, expectTypeOf, it, vi } from 'vitest';
import { SectionPanel, type SectionPanelLevel, type SectionPanelProps, type SectionPanelVariant } from './index';
import { useSectionPanel } from './useSectionPanel';

const part = (root: HTMLElement, name: 'head' | 'body') => root.querySelector(`.eg-section-panel__${name}`);
const body = <p id='hint'>Manage your preferences.</p>;
const panel = (props: Partial<SectionPanelProps> = {}) => (
  <SectionPanel title='Preferences' {...props}>
    {props.children ?? body}
  </SectionPanel>
);
const protectedProps = {
  role: 'button',
  tabIndex: 0,
  contentEditable: true,
  dangerouslySetInnerHTML: { __html: '<b>Wrong</b>' },
  'aria-label': 'Wrong',
  'aria-labelledby': 'wrong',
  'aria-disabled': true,
  'aria-selected': true,
  'aria-pressed': true,
  'aria-live': 'assertive',
  ref: vi.fn()
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it('names each native section by a unique visible heading, independent of the root id (AC-01)', () => {
  render(
    <>
      {panel({ id: 'settings' })}
      {panel({ title: 'Privacy', children: 'Private options' })}
    </>
  );
  const ids = ['Preferences', 'Privacy'].map((name) => {
    const region = screen.getByRole('region', { name });
    const heading = within(region).getByRole('heading', { name });
    expect(region.tagName).toBe('SECTION');
    expect(heading.textContent).toBe(name);
    expect(region).toHaveAttribute('aria-labelledby', heading.id);
    expect(heading.id).not.toBe('');
    return heading.id;
  });
  expect(new Set([...ids, 'settings']).size).toBe(3);
  expect(screen.getByRole('region', { name: 'Preferences' })).toHaveAttribute('id', 'settings');
});

it('derives the passive default render model (AC-02/04/06)', () => {
  const { result } = renderHook(() => useSectionPanel({ title: 'Preferences', children: body }));
  expect(result.current?.rootProps['data-variant']).toBe('default');
  expect(result.current).toMatchObject({ headingProps: { level: 2 }, eyebrow: undefined });
});

it.each([1, 2, 3, 4, 5, 6, undefined, '3'] as const)(
  'uses the native rank %j without changing typography (AC-02)',
  (input) => {
    const level = input as SectionPanelLevel | undefined;
    const { rerender } = render(panel({ level }));
    for (const variant of ['default', 'banded'] as const) {
      rerender(panel({ level, variant }));
      const rank = typeof input === 'number' ? input : 2;
      const heading = screen.getByRole('heading', { name: 'Preferences', level: rank });
      expect(heading.tagName).toBe(`H${rank}`);
      expect(heading).toHaveClass('eg-heading', 'font-display', 'text-heading-small');
    }
  }
);

it.each([
  ['', 'development'],
  [' \n\t', 'development'],
  ['', 'production']
])('rejects blank title %j in %s (AC-03)', (title, env) => {
  vi.stubEnv('NODE_ENV', env);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const { container, rerender } = render(panel({ title }));
  expect(container).toBeEmptyDOMElement();
  const calls = env === 'development' ? [['SectionPanel requires a non-empty title. Nothing was rendered.']] : [];
  expect(warn.mock.calls).toEqual(calls);
  rerender(panel({ title: 'Recovered' }));
  expect(screen.getByRole('region', { name: 'Recovered' })).toBeVisible();
  expect(warn.mock.calls).toEqual(calls);
});

it('puts a non-blank eyebrow before the heading without naming the region (AC-04)', () => {
  const { rerender } = render(panel({ eyebrow: 'Account' }));
  const region = screen.getByRole('region', { name: 'Preferences' });
  const heading = within(region).getByRole('heading', { name: 'Preferences' });
  const eyebrow = within(region).getByText('Account');
  expect(eyebrow.tagName).toBe('P');
  expect(eyebrow).toHaveClass('eg-text', 'text-label-eyebrow');
  expect(Array.from(part(region, 'head')?.children ?? [])).toEqual([eyebrow, heading]);
  for (const invalid of [undefined, '', ' \n\t', 42] as const) {
    rerender(panel({ eyebrow: invalid as string | undefined }));
    expect(Array.from(part(region, 'head')?.children ?? [])).toEqual([heading]);
  }
});

it('keeps the approved public types and native boundary (AC-05/09)', () => {
  expectTypeOf<SectionPanelLevel>().toEqualTypeOf<1 | 2 | 3 | 4 | 5 | 6>();
  expectTypeOf<SectionPanelVariant>().toEqualTypeOf<'default' | 'banded'>();
  expectTypeOf<{ children: string }>().not.toExtend<SectionPanelProps>();
  expectTypeOf<{ title: string }>().not.toExtend<SectionPanelProps>();
  type NonPublic = keyof typeof protectedProps | 'asChild' | 'tone' | 'status' | 'actions' | 'icon' | 'footer';
  expectTypeOf<Extract<keyof SectionPanelProps, NonPublic>>().toEqualTypeOf<never>();
  const safe = {
    id: 'settings',
    dir: 'rtl',
    lang: 'en',
    'aria-describedby': 'hint',
    'aria-busy': true,
    'data-owner': 'host'
  };
  const injected = { ...safe, ...protectedProps, 'data-variant': 'wrong', className: 'w-full w-auto col-span-full' };
  render(panel(injected));
  const region = screen.getByRole('region', { name: 'Preferences' });
  for (const [attribute, value] of Object.entries(safe)) {
    expect(region).toHaveAttribute(attribute, String(value));
    expect(region.querySelector(`[${attribute}="${value}"]`)).toBeNull();
  }
  expect(
    region.matches(
      '[role],[tabindex],[contenteditable],[aria-label],[aria-disabled],[aria-selected],[aria-pressed],[aria-live],[title]'
    )
  ).toBe(false);
  expect(region).toHaveAttribute('aria-labelledby', screen.getByRole('heading').id);
  expect(region).toHaveAttribute('data-variant', 'default');
  expect(region).toHaveClass('eg-section-panel', 'eg-surface', 'bg-surface-1');
  expect([...region.classList].slice(-2)).toEqual(['w-auto', 'col-span-full']);
  expect(region).not.toHaveClass('w-full');
  expect(region.querySelector('b')).toBeNull();
  expect(protectedProps.ref).not.toHaveBeenCalled();
});

it.each([undefined, 'default', 'banded', 'invalid'])('uses variant %j geometry (AC-06)', (variant) => {
  render(panel({ variant: variant as SectionPanelVariant }));
  const region = screen.getByRole('region', { name: 'Preferences' });
  const head = part(region, 'head');
  const content = part(region, 'body');
  expect(region).toHaveClass('eg-section-panel flex-col bg-surface-1 rounded-xl');
  expect(region).toHaveClass('shadow-[var(--shadow-edge),var(--shadow-elev-1)]');
  expect(region).not.toHaveClass('bg-surface-overlay');
  expect(region.querySelector('[class*="module-card"]')).toBeNull();
  if (variant === 'banded') {
    expect(region).toHaveAttribute('data-variant', 'banded');
    expect(region).not.toHaveClass('p-5');
    expect(head).toHaveClass('eg-surface bg-surface-2 shadow-edge', 'border-x-0 border-t-0 border-b rounded-t-xl');
    expect(head).toHaveClass('py-3.5 px-6');
    expect(content).toHaveClass('flex-col', 'gap-4', 'pt-5', 'px-6', 'pb-6');
  } else {
    expect(region).toHaveAttribute('data-variant', 'default');
    expect(region).toHaveClass('gap-4', 'p-5');
    expect(head).not.toHaveClass('eg-surface');
    expect(content).not.toHaveClass('pt-5');
  }
});

it('adds only head and body and lets Tab reach the native body control (AC-07)', async () => {
  const user = userEvent.setup();
  render(panel({ children: <button type='button'>Save</button> }));
  const region = screen.getByRole('region', { name: 'Preferences' });
  const save = within(region).getByRole('button', { name: 'Save' });
  expect(Array.from(region.children)).toEqual([part(region, 'head'), part(region, 'body')]);
  expect(Array.from(part(region, 'head')?.children ?? [])).toEqual([screen.getByRole('heading')]);
  expect(Array.from(part(region, 'body')?.children ?? [])).toEqual([save]);
  expect(region).not.toHaveAttribute('aria-live');
  expect(region).not.toHaveAttribute('tabindex');
  await user.tab();
  expect(save).toHaveFocus();
});
