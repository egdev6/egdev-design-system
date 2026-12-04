import { readdirSync } from 'node:fs';
import * as SlotPrimitive from '@radix-ui/react-slot';
import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, type ReactElement } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { beats, buildProductionCss, declared, findEmitted } from '../../test/css-output';
import { Icon } from '../icon';
import { Tooltip } from '../tooltip';
import { IconButton } from './index';
import { useIconButton } from './useIconButton.js';

const base = { label: 'Search', icon: <Icon name='search' /> };

describe('IconButton public contract', () => {
  it('keeps exactly six meaningful files and no stylesheet or public helper recipe', () => {
    expect(readdirSync(import.meta.dirname).sort()).toEqual([
      'IconButton.stories.tsx',
      'IconButton.test.tsx',
      'IconButton.tsx',
      'index.ts',
      'types.ts',
      'useIconButton.ts'
    ]);
  });
  it('derives native defaults and merges supported layout on the root', () => {
    const { result } = renderHook(() => useIconButton({ ...base, className: 'ms-1 ms-3' }));
    expect(result.current.asChild).toBe(false);
    expect(result.current.rootProps.type).toBe('button');
    expect(result.current.rootProps.disabled).toBe(false);
    expect(result.current.rootProps.className).toContain('eg-icon-btn');
    expect(result.current.rootProps.className).toContain('size-10');
    expect(result.current.rootProps.className).toContain('ms-3');
    expect(result.current.rootProps.className).not.toContain('ms-1');
  });

  it('names the button through one Radix hidden label and hides its icon', () => {
    render(<IconButton {...base} id='search-action' data-origin='toolbar' aria-describedby='hint' />);
    const button = screen.getByRole('button', { name: 'Search' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('eg-icon-btn', 'box-border', 'p-0', 'border-solid', 'size-10');
    expect(button).not.toHaveClass('eg-icon-button');
    expect(button).not.toHaveAttribute('aria-label');
    expect(button).not.toHaveAttribute('aria-pressed');
    expect(button).not.toHaveAttribute('data-state');
    expect(button).toHaveAttribute('data-origin', 'toolbar');
    expect(button).toHaveAttribute('aria-describedby', 'hint');
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(button.querySelector('svg')).toHaveAttribute('focusable', 'false');
    expect(screen.getAllByText('Search')).toHaveLength(1);
    expect(screen.getByText('Search')).toHaveStyle({ position: 'absolute' });
  });

  it('activates with click, Enter and Space using native behavior', async () => {
    const user = userEvent.setup();
    const click = vi.fn();
    render(<IconButton {...base} onClick={click} />);
    await user.tab();
    expect(screen.getByRole('button')).toHaveFocus();
    await user.keyboard('{Enter} ');
    await user.click(screen.getByRole('button'));
    expect(click).toHaveBeenCalledTimes(3);
  });

  it('does not submit a form by default and respects explicit submit', async () => {
    const user = userEvent.setup();
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={submit}>
        <IconButton {...base} />
        <IconButton {...base} label='Submit' type='submit' />
      </form>
    );
    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(submit).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(submit).toHaveBeenCalledOnce();
  });

  it('blocks activation and skips focus when natively disabled, then recovers', async () => {
    const user = userEvent.setup();
    const click = vi.fn();
    const { rerender } = render(
      <>
        <IconButton {...base} disabled={true} onClick={click} />
        <button type='button'>Next</button>
      </>
    );
    const button = screen.getByRole('button', { name: 'Search' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('data-disabled');
    fireEvent.click(button);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    expect(click).not.toHaveBeenCalled();
    rerender(<IconButton {...base} onClick={click} />);
    await user.click(screen.getByRole('button'));
    expect(click).toHaveBeenCalledOnce();
    expect(screen.getByRole('button')).not.toHaveAttribute('data-disabled');
  });

  it('forwards native refs and props through a Radix Slot trigger', () => {
    const ref = createRef<HTMLButtonElement>();
    const click = vi.fn();
    // Slot is the same props/ref bridge used by future Tooltip.Trigger asChild.
    render(
      <SlotPrimitive.Root onClick={click} aria-expanded='false' ref={ref}>
        <IconButton {...base} />
      </SlotPrimitive.Root>
    );
    const button = screen.getByRole('button');
    expect(ref.current === button).toBe(true);
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(button);
    expect(click).toHaveBeenCalledOnce();
  });

  it('slots an anchor with its icon, hidden name, native props and root ref', async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLButtonElement>();
    const rootClick = vi.fn((event: React.MouseEvent) => event.preventDefault());
    const childClick = vi.fn();
    render(
      <IconButton {...base} asChild={true} ref={ref} onClick={rootClick}>
        <a href='#search' target='_blank' rel='noreferrer' onClick={childClick} />
      </IconButton>
    );
    const link = screen.getByRole('link', { name: 'Search' });
    expect(ref.current === link).toBe(true);
    expect(link).toHaveClass('eg-icon-btn');
    expect(link).toHaveAttribute('href', '#search');
    expect(link).toHaveAttribute('rel', 'noreferrer');
    expect(link).not.toHaveAttribute('type');
    expect(link.querySelector('svg')).not.toBeNull();
    await user.tab();
    await user.keyboard('{Enter}');
    expect(childClick).toHaveBeenCalledOnce();
    expect(rootClick).toHaveBeenCalledOnce();
  });

  it('suppresses disabled slotted child and root handlers and navigation, then restores them', () => {
    const rootClick = vi.fn();
    const childClick = vi.fn();
    const keyDown = vi.fn();
    const { rerender } = render(
      <IconButton {...base} asChild={true} disabled={true} onClick={rootClick} onKeyDown={keyDown}>
        <a href='#search' tabIndex={0} onClick={childClick} onKeyDown={keyDown} />
      </IconButton>
    );
    const link = screen.getByRole('link', { name: 'Search' });
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('tabindex', '-1');
    expect(link).toHaveAttribute('data-disabled');
    expect(link).not.toHaveAttribute('disabled');
    expect(fireEvent.click(link)).toBe(false);
    expect(fireEvent.keyDown(link, { key: 'Enter' })).toBe(false);
    expect(rootClick).not.toHaveBeenCalled();
    expect(childClick).not.toHaveBeenCalled();
    expect(keyDown).not.toHaveBeenCalled();
    rerender(
      <IconButton {...base} asChild={true} onClick={rootClick}>
        <a href='#search' onClick={childClick} />
      </IconButton>
    );
    expect(screen.getByRole('link')).not.toHaveAttribute('aria-disabled');
    expect(screen.getByRole('link')).not.toHaveAttribute('tabindex');
    fireEvent.click(screen.getByRole('link'));
    expect(rootClick).toHaveBeenCalledOnce();
    expect(childClick).toHaveBeenCalledOnce();
  });

  it.each([
    ['sm', 'size-8', 'size-4'],
    ['md', 'size-10', 'size-(--icon-size)'],
    ['lg', 'size-12', 'size-(--icon-size)']
  ] as const)('uses the %s control and decorative glyph presets', (size, control, glyph) => {
    render(<IconButton {...base} size={size} icon={<Icon name='search' size='lg' className='shrink-0' />} />);
    const button = screen.getByRole('button');
    expect(button).toHaveClass(control);
    expect(button.querySelector('svg')).toHaveClass(glyph, 'shrink-0');
    expect(button.querySelector('svg')).not.toHaveClass('size-7');
  });

  it.each(['ghost', 'outline', 'primary', 'secondary'] as const)(
    'selects %s without emitting legacy modifiers',
    (variant) => {
      render(<IconButton {...base} variant={variant} />);
      const button = screen.getByRole('button');
      expect(button.className).not.toMatch(/eg-icon-btn--|is-hover|is-pressed/);
      expect(button).toHaveClass(variant === 'outline' ? 'rounded-full' : 'rounded-md');
      expect(button).toHaveClass(
        'focus-visible:shadow-focus',
        'motion-reduce:transition-none',
        'motion-reduce:transform-none'
      );
    }
  );

  it('moves the outline hover border to the brand token and keeps the rest hairline', () => {
    render(<IconButton {...base} variant='outline' />);
    const classes = screen.getByRole('button').className.split(/\s+/);
    expect(classes).toContain('[&:not([data-disabled]):hover]:border-border-brand');
    expect(classes).toContain('border-border-hairline-strong');
    expect(classes.filter((value) => value.includes('alpha-red-65'))).toEqual([]);
  });

  it.each(['sm', 'md', 'lg'] as const)('uses a centered invisible target for every %s treatment and host', (size) => {
    for (const variant of ['ghost', 'outline', 'primary', 'secondary'] as const) {
      const { rerender, unmount } = render(<IconButton {...base} size={size} variant={variant} />);
      const check = (root: HTMLElement) => {
        expect(root).toHaveClass(
          'relative',
          "after:content-['']",
          'after:absolute',
          'after:left-[calc(50%_-_var(--space-14)_/_2)]',
          'after:top-[calc(50%_-_var(--space-14)_/_2)]',
          'after:size-14',
          '[[data-icon-button-target=compact]>&]:after:content-none',
          'data-disabled:pointer-events-none',
          'focus-visible:shadow-focus',
          'transform-none',
          'translate-none',
          'scale-100',
          'motion-reduce:transition-none'
        );
        expect(root.className).not.toMatch(/active\]:scale|active:scale|after:pointer-events-auto/);
        const transition = root.className.split(/\s+/).find((value) => value.startsWith('[transition:'));
        expect(transition).toBeDefined();
        expect(transition).not.toMatch(/transform|translate|scale|ease-spring/);
      };
      check(screen.getByRole('button', { name: 'Search' }));
      rerender(
        <IconButton {...base} size={size} variant={variant} asChild={true}>
          <a href='#search' />
        </IconButton>
      );
      check(screen.getByRole('link', { name: 'Search' }));
      unmount();
    }
  });

  it.each(['ghost', 'outline', 'primary', 'secondary'] as const)(
    'keeps %s pressed paint subordinate to visible focus',
    (variant) => {
      render(<IconButton {...base} variant={variant} />);
      const button = screen.getByRole('button');
      expect(button).toHaveClass(
        '[&:not([data-disabled]):active:not(:focus-visible)]:shadow-btn-pressed',
        'focus-visible:shadow-focus'
      );
      expect(button).toHaveClass(
        variant === 'ghost' || variant === 'outline'
          ? '[&:not([data-disabled]):active]:bg-surface-3'
          : variant === 'primary'
            ? '[&:not([data-disabled]):active]:bg-action-primary-solid-bg'
            : '[&:not([data-disabled]):active]:bg-alpha-red-15'
      );
      expect(button.className).toContain('motion-safe:[&:not([data-disabled]):active]:[transition:');
    }
  );

  it('preserves a supported absolute host positioning context', () => {
    render(<IconButton {...base} className='absolute end-0' />);
    const button = screen.getByRole('button');
    expect(button).toHaveClass('absolute', 'end-0', 'after:absolute');
    expect(button).not.toHaveClass('relative');
  });

  it('preserves Tooltip description and one native focus stop', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      }
    );
    try {
      const user = userEvent.setup();
      render(
        <Tooltip content='Search the catalog'>
          <IconButton {...base} />
        </Tooltip>
      );
      await user.tab();
      const button = screen.getByRole('button', { name: 'Search' });
      expect(button).toHaveFocus();
      expect(await screen.findByRole('tooltip')).toHaveTextContent('Search the catalog');
      expect(button).toHaveAccessibleDescription('Search the catalog');
      expect(screen.getAllByRole('button')).toHaveLength(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('supports raw SVG and merges the existing icon layout class without adding a public part marker', () => {
    render(
      <IconButton
        {...base}
        size='sm'
        icon={
          <svg className='size-7 shrink-0' viewBox='0 0 24 24'>
            <path d='M1 1h2' />
          </svg>
        }
      />
    );
    const svg = screen.getByRole('button').querySelector('svg');
    expect(svg).toHaveClass('size-4', 'shrink-0');
    expect(svg).not.toHaveClass('size-7');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
  });
});

describe('IconButton hover and press motion', () => {
  it.each(['ghost', 'outline', 'primary', 'secondary'] as const)(
    'keeps the %s root still on hover and press',
    (variant) => {
      render(<IconButton {...base} variant={variant} />);
      const classes = screen.getByRole('button').className.split(/\s+/);
      expect(classes.filter((value) => /(?:hover|active)[^:]*:(?:-?translate|scale)/.test(value))).toEqual([]);
    }
  );
});

// #553. Forced colors drops box-shadow and the base recipe removes the outline, so the Material ring (and the Pulso
// outline treatment's restated ring) alone left no focus indicator. A system-color outline stands in for it behind
// `forced-colors:`, in every register and variant. The folder keeps exactly six files, so the production-stylesheet
// assertions live here instead of in a separate css test file.
describe('IconButton forced-colors focus (#553)', () => {
  const focus = {
    style: 'forced-colors:focus-visible:outline-solid',
    width: 'forced-colors:focus-visible:outline-(length:--focus-width)',
    offset: 'forced-colors:focus-visible:outline-offset-(--focus-offset)',
    color: 'forced-colors:focus-visible:outline-[color:Highlight]'
  } as const;
  const indicator = Object.values(focus);
  const variants = ['ghost', 'outline', 'primary', 'secondary'] as const;
  const pulsoRing = '[:root[data-eg-register=pulso]_&]:focus-visible:[box-shadow:var(--shadow-focus)]';

  /** Classes the public component puts on its root, then unmounted so each rendering is isolated. */
  function rootClasses(element: ReactElement): string[] {
    const { container, unmount } = render(element);
    const classes = (container.firstElementChild?.className ?? '').split(/\s+/);
    unmount();
    return classes;
  }
  const publicRoots = (): string[][] => [
    ...variants.map((variant) => rootClasses(<IconButton {...base} variant={variant} />)),
    ...variants.map((variant) =>
      rootClasses(
        <IconButton {...base} variant={variant} asChild={true}>
          <a href='#search' />
        </IconButton>
      )
    )
  ];

  it.each(variants)('draws a system-color focus outline on the native %s button', (variant) => {
    render(<IconButton {...base} variant={variant} />);
    expect(screen.getByRole('button', { name: 'Search' })).toHaveClass(...indicator);
  });

  it.each(variants)('draws it on a slotted %s anchor too', (variant) => {
    render(
      <IconButton {...base} variant={variant} asChild={true}>
        <a href='#search' />
      </IconButton>
    );
    expect(screen.getByRole('link', { name: 'Search' })).toHaveClass(...indicator);
  });

  it('keeps it at every size and with a supported host positioning class', () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      expect(rootClasses(<IconButton {...base} size={size} />), size).toEqual(expect.arrayContaining(indicator));
    }
    expect(rootClasses(<IconButton {...base} className='absolute end-0' />)).toEqual(expect.arrayContaining(indicator));
  });

  it('covers the Pulso outline treatment, whose restated focus ring is also a suppressed box-shadow', () => {
    render(<IconButton {...base} variant='outline' />);
    const button = screen.getByRole('button', { name: 'Search' });
    expect(button).toHaveClass(pulsoRing, ...indicator);
  });

  it.each(variants)('adds no normal-mode outline to %s: the ring stays the only focus paint', (variant) => {
    render(<IconButton {...base} variant={variant} />);
    const button = screen.getByRole('button', { name: 'Search' });
    expect(button).toHaveClass('focus-visible:outline-none', 'focus-visible:shadow-focus');
    // Every other outline utility sits behind forced colors; none may leak into the normal rendering.
    const unscoped = button.className
      .split(/\s+/)
      .filter((name) => /(?:^|:)outline-/.test(name) && !name.startsWith('forced-colors:'));
    expect(unscoped).toEqual(['focus-visible:outline-none']);
  });

  describe('production stylesheet', () => {
    let css = '';
    // No literal timeout: this file imports the css-output helper, so vitest.setup.ts gives it the heavy budget.
    beforeAll(async () => {
      css = await buildProductionCss();
    });

    it.each([
      [focus.style, 'outline-style', /^solid$/],
      [focus.width, 'outline-width', /^var\(--focus-width\)$/],
      [focus.offset, 'outline-offset', /^var\(--focus-offset\)$/],
      [focus.color, 'outline-color', /^highlight$/i]
    ] as const)(
      'emits the IconButton utility %s for :focus-visible in forced colors only',
      (candidate, property, value) => {
        for (const classes of publicRoots()) {
          expect(classes, candidate).toContain(candidate);
        }
        const emitted = findEmitted(css, candidate);
        expect(emitted, `Missing compiled production rule ${candidate}`).toBeDefined();
        expect(emitted?.selector).toBe('&:focus-visible');
        expect(emitted?.conditions).toEqual(['@media(forced-colors:active)']);
        expect(declared(emitted?.declarations ?? '', property)).toMatch(value);
      }
    );

    it('out-ranks the normal-mode outline removal and ends with outline-style solid', () => {
      expect(beats(css, focus.style, 'focus-visible:outline-none')).toBe(true);
      expect(beats(css, focus.width, 'focus-visible:outline-none')).toBe(true);
      // The width utility restates outline-style from --tw-outline-style, which outline-none sets to none.
      expect(beats(css, focus.style, focus.width)).toBe(true);
      // Negative control: the ranking helper must also say no.
      expect(beats(css, 'focus-visible:outline-none', focus.style)).toBe(false);
    });

    it('declares no outline in any Pulso rule, so the forced-colors outline reaches the Pulso outline too', () => {
      const scoped = rootClasses(<IconButton {...base} variant='outline' />).filter((name) =>
        name.includes('data-eg-register=pulso')
      );
      expect(scoped).toContain(pulsoRing);
      for (const candidate of scoped) {
        const emitted = findEmitted(css, candidate);
        expect(emitted, `Missing compiled production rule ${candidate}`).toBeDefined();
        for (const property of ['outline', 'outline-style', 'outline-width', 'outline-offset', 'outline-color']) {
          expect(declared(emitted?.declarations ?? '', property), `${candidate} ${property}`).toBeUndefined();
        }
      }
    });

    it('leaves the normal-mode ring and outline removal unconditional and unchanged', () => {
      const none = findEmitted(css, 'focus-visible:outline-none');
      expect(none?.conditions).toEqual([]);
      expect(declared(none?.declarations ?? '', 'outline-style')).toBe('none');
      const ring = findEmitted(css, 'focus-visible:shadow-focus');
      expect(ring?.conditions).toEqual([]);
      expect(declared(ring?.declarations ?? '', '--tw-shadow')).toContain('var(--color-focus-ring)');
      expect(declared(ring?.declarations ?? '', 'box-shadow')).toContain('var(--tw-shadow)');
    });
  });
});
