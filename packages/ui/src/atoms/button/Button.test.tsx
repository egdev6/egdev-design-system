import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, type FormEvent, type MouseEvent, type ReactElement } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { beats, buildProductionCss, declared, findEmitted } from '../../test/css-output';
import { Icon } from '../icon';
import { Link } from '../link';
import { Button } from './Button';
import { useButton } from './useButton';

describe('Button contract', () => {
  it('renders the large recipe and md-sized icon, including while loading', () => {
    const { rerender } = render(
      <Button size='lg' icon={<Icon name='check' />}>
        Save
      </Button>
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveClass('min-h-14', 'py-3', 'px-5.5', 'gap-2.5', 'text-cta-label');
    expect(button.querySelector('.eg-btn__icon')).toHaveClass('size-(--icon-size)');
    rerender(
      <Button size='lg' loading={true}>
        Save
      </Button>
    );
    expect(button.querySelector('.eg-btn__icon')).toHaveClass('size-(--icon-size)');
    expect(button.querySelector('.eg-spinner')).not.toBeNull();
  });

  it.each([
    ['md', ['min-h-12', 'py-3', 'px-5.5', 'gap-2.5', 'text-cta-label'], 'size-(--icon-size)'],
    [
      'sm',
      ['min-h-10', 'py-2', 'px-4', 'gap-2', 'text-label-default', '[font-weight:var(--text-cta-label--font-weight)]'],
      'size-4'
    ]
  ] as const)('preserves the %s size recipe and icon', (size, classes, iconClass) => {
    render(
      <Button size={size} icon={<Icon name='check' />}>
        Save
      </Button>
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveClass(...classes);
    expect(button.querySelector('.eg-btn__icon')).toHaveClass(iconClass);
  });
  it.each(['primary', 'secondary', 'neutral', 'dark'] as const)(
    'supports the %s treatment in both sizes without legacy modifiers',
    (variant) => {
      const { rerender } = render(
        <Button variant={variant} size='md'>
          Action
        </Button>
      );
      const button = screen.getByRole('button', { name: 'Action' });
      expect(button).toHaveClass('eg-btn', 'min-h-12', 'text-cta-label');
      expect(button.className.split(' ').some((name) => name.startsWith('eg-btn--') || name.startsWith('is-'))).toBe(
        false
      );
      rerender(
        <Button variant={variant} size='sm'>
          Action
        </Button>
      );
      expect(button).toHaveClass('min-h-10', 'text-label-default');
      expect(button).not.toHaveClass('text-cta-label');
    }
  );

  it.each(['primary', 'secondary'] as const)(
    'keeps the %s resting Material image and shadow free of competing resets after merging',
    (variant) => {
      const { rerender } = render(<Button variant={variant}>Save</Button>);
      const button = screen.getByRole('button', { name: 'Save' });
      for (const size of ['md', 'sm'] as const) {
        rerender(
          <Button variant={variant} size={size} className='w-full ms-1 ms-2'>
            Save
          </Button>
        );
        expect(button).toHaveClass(`[background-image:var(--gradient-btn-${variant})]`);
        expect(button).toHaveClass(
          variant === 'primary'
            ? '[box-shadow:var(--shadow-btn-primary)]'
            : '[box-shadow:var(--shadow-edge-strong),var(--shadow-elev-1)]'
        );
        expect(button).not.toHaveClass('bg-none');
        expect(button).not.toHaveClass('shadow-none');
        expect(button).toHaveClass('w-full', 'ms-2', 'focus-visible:[box-shadow:var(--shadow-focus)]');
        expect(button).toHaveClass('data-disabled:shadow-none');
        expect(button).toHaveClass('[&:not([aria-disabled=true]):active]:bg-none');
      }
    }
  );

  it('keeps explicit no-image and no-shadow resets for dark at rest', () => {
    render(<Button variant='dark'>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveClass('bg-none', 'shadow-none');
    expect(button).toHaveClass('bg-primitive-black');
  });

  it('styles the neutral treatment as a visible grey surface with opacity-only hover feedback', () => {
    render(<Button variant='neutral'>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveClass(
      'bg-surface-2',
      'bg-[image:var(--gradient-sheen)]',
      'border-border-hairline',
      'shadow-(--shadow-edge)',
      'text-fg-default'
    );
    expect(button).not.toHaveClass('bg-transparent');
    expect(button).toHaveClass('[&:not([aria-disabled=true]):hover]:opacity-80');
    expect(button).toHaveClass('[&:not([aria-disabled=true]):active]:opacity-70');
    expect(button).toHaveClass('focus-visible:[box-shadow:var(--shadow-focus)]');
  });

  it.each(['start', 'end'] as const)('centers the %s icon without an inline SVG line box', (iconPosition) => {
    render(
      <Button icon={<Icon name='check' />} iconPosition={iconPosition}>
        Save
      </Button>
    );
    const button = screen.getByRole('button', { name: 'Save' });
    const slot = button.querySelector('.eg-btn__icon');
    expect(slot).toHaveClass('inline-flex', 'items-center', 'justify-center', '[&>svg]:block', '[&>svg]:size-full');
    expect(slot).toHaveAttribute('aria-hidden', 'true');
    expect(slot?.querySelector('svg')).toHaveClass('eg-icon');
    expect(iconPosition === 'start' ? button.firstChild === slot : button.lastChild === slot).toBe(true);
  });

  it('preserves capture handlers when enabled and blocks them during pending activation', async () => {
    const user = userEvent.setup();
    const capture = vi.fn();
    const click = vi.fn();
    const { rerender } = render(
      <Button onClickCapture={capture} onClick={click}>
        Save
      </Button>
    );
    await user.click(screen.getByRole('button'));
    expect(capture).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    rerender(
      <Button loading={true} onClickCapture={capture} onClick={click}>
        Save
      </Button>
    );
    await user.click(screen.getByRole('button'));
    expect(capture).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('removes disabled Slot links from keyboard navigation and restores loading links', async () => {
    const user = userEvent.setup();
    const rootClick = vi.fn((event: React.MouseEvent<HTMLButtonElement>) => event.preventDefault());
    const childClick = vi.fn();
    const childRef = createRef<HTMLAnchorElement>();
    const props = {
      asChild: true,
      onClick: rootClick,
      children: (
        <a ref={childRef} href='#save' onClick={childClick}>
          Save
        </a>
      )
    };
    const { rerender } = render(
      <>
        <Button {...props} disabled={true} />
        <button type='button'>Next</button>
      </>
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    rerender(
      <>
        <Button {...props} loading={true} />
        <button type='button'>Next</button>
      </>
    );
    const link = screen.getByRole('link');
    expect(childRef.current === link).toBe(true);
    expect(link).not.toHaveAttribute('tabindex');
    link.focus();
    await user.keyboard('{Enter}');
    expect(rootClick).not.toHaveBeenCalled();
    expect(childClick).not.toHaveBeenCalled();
    rerender(
      <>
        <Button {...props} />
        <button type='button'>Next</button>
      </>
    );
    expect(link).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(rootClick).toHaveBeenCalledTimes(1);
    expect(childClick).toHaveBeenCalledTimes(1);
  });

  it('defaults to a named native non-submit action and derives idle hook state', () => {
    const { result } = renderHook(() => useButton({ children: 'Save draft' }));
    expect(result.current.rootProps.type).toBe('button');
    expect(result.current.rootProps['data-state']).toBe('idle');
    render(<Button>Save draft</Button>);
    const button = screen.getByRole('button', { name: 'Save draft' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('eg-btn', 'box-border', 'border-solid', 'min-h-12');
    expect(button).not.toHaveAttribute('aria-disabled');
  });

  it('activates by click, Enter and Space, without submitting by default', async () => {
    const user = userEvent.setup();
    const click = vi.fn();
    const submit = vi.fn((event: FormEvent<HTMLFormElement>) => event.preventDefault());
    const { rerender } = render(
      <form onSubmit={submit}>
        <Button onClick={click}>Save</Button>
      </form>
    );
    await user.click(screen.getByRole('button'));
    await user.keyboard('{Enter} ');
    expect(click).toHaveBeenCalledTimes(3);
    expect(submit).not.toHaveBeenCalled();
    rerender(
      <form onSubmit={submit}>
        <Button type='submit'>Save</Button>
      </form>
    );
    await user.click(screen.getByRole('button'));
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('removes native disabled actions from tab order and suppresses activation', async () => {
    const user = userEvent.setup();
    const click = vi.fn();
    render(
      <>
        <Button disabled={true} onClick={click}>
          Unavailable
        </Button>
        <button type='button'>Next</button>
      </>
    );
    const button = screen.getByRole('button', { name: 'Unavailable' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('data-disabled');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    fireEvent.click(button);
    expect(click).not.toHaveBeenCalled();
  });

  it('retains focus while loading, replaces the icon decoratively and recovers', async () => {
    const user = userEvent.setup();
    const click = vi.fn();
    const icon = <Icon name='check' />;
    const { rerender } = render(
      <Button icon={icon} onClick={click}>
        Save
      </Button>
    );
    const button = screen.getByRole('button', { name: 'Save' });
    await user.tab();
    rerender(
      <Button icon={icon} loading={true} onClick={click}>
        Save
      </Button>
    );
    expect(button).toHaveFocus();
    expect(button).not.toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('data-state', 'loading');
    expect(button.querySelector('.eg-spinner')).not.toBeNull();
    expect(button.querySelector('.eg-icon')).toBeNull();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await user.click(button);
    await user.keyboard('{Enter} ');
    expect(click).not.toHaveBeenCalled();
    rerender(
      <Button icon={icon} onClick={click}>
        Save
      </Button>
    );
    expect(button.querySelector('.eg-spinner')).toBeNull();
    expect(button.querySelector('.eg-icon')).not.toBeNull();
    expect(button).not.toHaveAttribute('aria-busy');
    await user.keyboard('{Enter}');
    expect(click).toHaveBeenCalledTimes(1);
  });

  it.each(['start', 'end'] as const)('inserts the %s icon inside a slotted anchor', (iconPosition) => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <Button asChild={true} icon={<Icon name='arrow-right' />} iconPosition={iconPosition} ref={ref}>
        <a href='#projects'>Projects</a>
      </Button>
    );
    const link = screen.getByRole('link', { name: 'Projects' });
    expect(link).toHaveClass('eg-btn');
    expect(link).not.toHaveAttribute('type');
    expect(ref.current === link).toBe(true);
    const slot = link.querySelector('.eg-btn__icon');
    expect(slot).toHaveAttribute('aria-hidden', 'true');
    expect(iconPosition === 'start' ? link.firstChild === slot : link.lastChild === slot).toBe(true);
  });

  it.each([{ disabled: true }, { loading: true }])('blocks both slotted and root activation with %j', async (state) => {
    const user = userEvent.setup();
    const rootClick = vi.fn();
    const childClick = vi.fn();
    render(
      <Button asChild={true} {...state} onClick={rootClick}>
        <a href='#save' onClick={childClick}>
          Save
        </a>
      </Button>
    );
    const link = screen.getByRole('link');
    expect(link).not.toHaveAttribute('disabled');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    if (state.disabled) {
      expect(link).toHaveAttribute('tabindex', '-1');
    } else {
      await user.tab();
      expect(link).toHaveFocus();
      await user.keyboard('{Enter}');
    }
    expect(fireEvent.click(link)).toBe(false);
    expect(childClick).not.toHaveBeenCalled();
    expect(rootClick).not.toHaveBeenCalled();
  });

  it('composes enabled child handlers, native attributes, layout classes and button refs', async () => {
    const user = userEvent.setup();
    const rootClick = vi.fn();
    const childClick = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    const { rerender } = render(
      <Button ref={ref} className='w-full ms-1 ms-2' name='save' data-purpose='draft'>
        Save
      </Button>
    );
    const button = screen.getByRole('button');
    expect(ref.current === button).toBe(true);
    expect(button).toHaveClass('eg-btn', 'w-full', 'ms-2');
    expect(button).not.toHaveClass('ms-1');
    expect(button).toHaveAttribute('name', 'save');
    expect(button).toHaveAttribute('data-purpose', 'draft');
    rerender(
      <Button asChild={true} onClick={rootClick}>
        <a href='#save' onClick={childClick}>
          Save
        </a>
      </Button>
    );
    await user.click(screen.getByRole('link'));
    expect(rootClick).toHaveBeenCalledTimes(1);
    expect(childClick).toHaveBeenCalledTimes(1);
  });

  it('uses the small slot scale, end placement by default and disabled precedence', () => {
    const { rerender } = render(
      <Button size='sm' icon={<Icon name='check' />}>
        Save
      </Button>
    );
    const button = screen.getByRole('button');
    expect(button).toHaveClass('min-h-10', 'text-label-default');
    expect(button.lastChild).toHaveClass('eg-btn__icon', 'size-4');
    rerender(
      <Button disabled={true} loading={true}>
        Save
      </Button>
    );
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('data-disabled');
  });
});

describe('Pulso CTA paint', () => {
  const pulso = '[:root[data-eg-register=pulso]_&]';
  const bounded = '[:root[data-eg-register=pulso]_&:is([data-eg-pulso-glass=bounded],[data-eg-pulso-glass=bounded]_*)]';
  // #698 S1: no preference wrapper; reduced transparency and forced colors override on the same chain.
  const reduced = '[@media(prefers-reduced-transparency:reduce)]';
  const preferences = '[@media(prefers-reduced-transparency:reduce),(forced-colors:active)]';
  const support = '[@supports_((backdrop-filter:blur(0px))_or_(-webkit-backdrop-filter:blur(0px)))]';
  const enabled = '[&:not([aria-disabled=true]):not(:disabled):not(:active)]';
  const glow = '[&:not([aria-disabled=true]):not(:disabled):not(:active):not(:focus-visible)]';

  it('paints the primary flat with a separate eligible-hover glow and keyboard focus', () => {
    render(<Button>Explore</Button>);
    const button = screen.getByRole('button', { name: 'Explore' });
    expect(button).toHaveClass(
      `${pulso}:bg-action-primary-solid-bg`,
      `${pulso}:border-transparent`,
      `${pulso}:bg-none`,
      `${pulso}:[box-shadow:none]`,
      `${pulso}:${enabled}:hover:bg-action-primary-solid-bg-hover`,
      `${pulso}:${glow}:hover:[box-shadow:var(--shadow-cta-hover)]`,
      `${preferences}:${pulso}:${glow}:hover:[box-shadow:none]`,
      `${pulso}:focus-visible:[box-shadow:var(--shadow-focus)]`
    );
    expect(button.className).not.toContain('not_(prefers-reduced-transparency');
    expect(button).toHaveClass('text-action-primary-solid-fg');
    expect(button.className.split(/\s+/).filter((value) => value.includes('--shadow-cta-hover'))).toHaveLength(1);
  });

  it('resets the competing gradient and decorative shadows during hover and press', () => {
    render(<Button>Continue</Button>);
    const button = screen.getByRole('button');
    expect(button).toHaveClass(
      `${pulso}:[&:is(:hover,:active):not([aria-disabled=true])]:bg-none`,
      `${pulso}:[&:is(:hover,:active):not([aria-disabled=true]):not(:focus-visible)]:[box-shadow:none]`,
      'motion-reduce:transition-none'
    );
  });

  it('paints the slotted secondary over a certified backdrop without filtering, otherwise opaque', () => {
    render(
      <Button variant='secondary' asChild={true}>
        <a href='#details'>Details</a>
      </Button>
    );
    const link = screen.getByRole('link', { name: 'Details' });
    const glass = `${support}:${bounded}`;
    expect(link).toHaveAttribute('href', '#details');
    expect(link).toHaveClass(
      `${pulso}:bg-primitive-neutral-950`,
      `${pulso}:border-border-brand`,
      'text-action-primary-fg',
      `${glass}:bg-alpha-red-12`,
      `${glass}:[&:not([aria-disabled=true]):active]:bg-alpha-red-15`,
      `${glass}:${enabled}:hover:bg-alpha-red-22`,
      `${pulso}:${enabled}:hover:border-primitive-red-neon`,
      `${glass}:${glow}:hover:[box-shadow:var(--shadow-glow-base)]`
    );
    // Reduced transparency restores the opaque fill and drops the glow; forced colors restore system paint,
    // and both at once keep system paint. Hover border neon is unchanged by reduced transparency.
    expect(link).toHaveClass(
      `${reduced}:${glass}:bg-primitive-neutral-950`,
      `forced-colors:${glass}:bg-[color:ButtonFace]`,
      `forced-colors:${reduced}:${glass}:bg-[color:ButtonFace]`,
      `${reduced}:${glass}:[&:not([aria-disabled=true]):active]:bg-primitive-neutral-950`,
      `forced-colors:${glass}:[&:not([aria-disabled=true]):active]:bg-[color:ButtonFace]`,
      `forced-colors:${reduced}:${glass}:[&:not([aria-disabled=true]):active]:bg-[color:ButtonFace]`,
      `${reduced}:${glass}:${enabled}:hover:bg-primitive-neutral-950`,
      `forced-colors:${glass}:${enabled}:hover:bg-[color:ButtonFace]`,
      `forced-colors:${reduced}:${glass}:${enabled}:hover:bg-[color:ButtonFace]`,
      `forced-colors:${pulso}:${enabled}:hover:border-[color:ButtonText]`,
      `${preferences}:${glass}:${glow}:hover:[box-shadow:none]`
    );
    expect(link.className).not.toContain('not_(prefers-reduced-transparency');
    expect(link.className).not.toContain(':backdrop-');
  });

  it('keeps focus and state semantics independent of Pulso paint in forced colors', () => {
    const { rerender } = render(<Button loading={true}>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('data-state', 'loading');
    expect(button).toHaveClass(
      `forced-colors:${pulso}:bg-[color:ButtonFace]`,
      `forced-colors:${pulso}:border-[color:ButtonText]`,
      `forced-colors:${pulso}:focus-visible:outline-[color:Highlight]`,
      `forced-colors:${pulso}:focus-visible:[box-shadow:none]`
    );
    rerender(<Button disabled={true}>Save</Button>);
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-disabled', 'true');
  });

  it.each(['neutral', 'dark'] as const)('does not attach the CTA recipe to %s', (variant) => {
    render(<Button variant={variant}>Stay here</Button>);
    const button = screen.getByRole('button', { name: 'Stay here' });
    expect(button.className).not.toContain('data-eg-register');
    expect(button).toHaveClass(variant === 'neutral' ? 'bg-surface-2' : 'bg-primitive-black');
  });
});

describe('Button label wrapping', () => {
  it.each(
    (['primary', 'secondary', 'neutral', 'dark'] as const).flatMap((variant) =>
      (['sm', 'md', 'lg'] as const).map((size) => [variant, size] as const)
    )
  )('keeps omitted and false classes identical for %s / %s', (variant, size) => {
    const { rerender } = render(
      <Button variant={variant} size={size}>
        Save draft
      </Button>
    );
    const button = screen.getByRole('button', { name: 'Save draft' });
    const omitted = button.className;
    rerender(
      <Button variant={variant} size={size} labelWrap={false}>
        Save draft
      </Button>
    );
    expect(button.className).toBe(omitted);
    expect(button).toHaveClass('whitespace-nowrap');
    for (const utility of ['whitespace-normal', 'wrap-anywhere', 'text-center']) {
      expect(button).not.toHaveClass(utility);
    }
    expect(button).not.toHaveAttribute('labelwrap');
  });

  it.each([
    ['sm', 'min-h-10', 'py-2'],
    ['md', 'min-h-12', 'py-3'],
    ['lg', 'min-h-14', 'py-3']
  ] as const)('wraps long text while retaining the %s minimum and padding', (size, minHeight, padding) => {
    const label = 'Publish extraordinarilylongunbrokenlocalizedactionlabel now';
    render(
      <Button size={size} labelWrap={true}>
        {label}
      </Button>
    );
    const button = screen.getByRole('button', { name: label });
    expect(button).toHaveClass('whitespace-normal', 'wrap-anywhere', 'text-center', minHeight, padding);
    expect(button).not.toHaveClass('whitespace-nowrap');
    expect(button).not.toHaveClass('wrap-break-word');
    expect(button).not.toHaveAttribute('labelwrap');
  });

  it.each(['start', 'end'] as const)(
    'keeps the wrapped %s icon and spinner decorative and in order',
    (iconPosition) => {
      const { rerender } = render(
        <Button labelWrap={true} icon={<Icon name='check' />} iconPosition={iconPosition}>
          Save draft now
        </Button>
      );
      const button = screen.getByRole('button', { name: 'Save draft now' });
      expect(button).toHaveClass('whitespace-normal', 'wrap-anywhere', 'text-center');
      const icon = button.querySelector('.eg-btn__icon');
      expect(icon).toHaveAttribute('aria-hidden', 'true');
      expect(icon?.querySelector('.eg-icon')).not.toBeNull();
      expect(iconPosition === 'start' ? button.firstChild : button.lastChild).toBe(icon);
      rerender(
        <Button labelWrap={true} loading={true} iconPosition={iconPosition}>
          Save draft now
        </Button>
      );
      const spinner = button.querySelector('.eg-btn__icon');
      expect(spinner).toHaveAttribute('aria-hidden', 'true');
      expect(spinner?.querySelector('.eg-spinner')).not.toBeNull();
      expect(iconPosition === 'start' ? button.firstChild : button.lastChild).toBe(spinner);
      expect(button).toHaveAccessibleName('Save draft now');
    }
  );

  it('preserves native refs, activation, loading and disabled guards with wrapping', async () => {
    const user = userEvent.setup();
    const click = vi.fn();
    const capture = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    const { rerender } = render(
      <Button labelWrap={true} ref={ref} onClick={click} onClickCapture={capture} className='w-full w-auto m-2'>
        Save draft now
      </Button>
    );
    const button = screen.getByRole('button', { name: 'Save draft now' });
    expect(button).toHaveClass('whitespace-normal', 'wrap-anywhere', 'text-center', 'w-auto', 'm-2');
    expect(button).not.toHaveClass('w-full');
    expect(button).not.toHaveClass('m-0');
    expect(button).not.toHaveClass('whitespace-nowrap');
    expect(button).not.toHaveAttribute('labelwrap');
    expect(ref.current).toBe(button);
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter} ');
    await user.click(button);
    expect(click).toHaveBeenCalledTimes(3);
    expect(capture).toHaveBeenCalledTimes(3);
    rerender(
      <Button labelWrap={true} ref={ref} loading={true} onClick={click} onClickCapture={capture}>
        Save draft now
      </Button>
    );
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{Enter} ');
    await user.click(button);
    expect(click).toHaveBeenCalledTimes(3);
    expect(capture).toHaveBeenCalledTimes(3);
    rerender(
      <Button labelWrap={true} ref={ref} disabled={true} loading={true} onClick={click}>
        Save draft now
      </Button>
    );
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(click).toHaveBeenCalledTimes(3);
    rerender(
      <Button labelWrap={true} ref={ref} onClick={click}>
        Save draft now
      </Button>
    );
    expect(button).not.toHaveAttribute('aria-busy');
    await user.click(button);
    expect(click).toHaveBeenCalledTimes(4);
  });

  it('preserves slotted link refs, handlers, focus and guarded Enter activation with wrapping', async () => {
    const user = userEvent.setup();
    const rootClick = vi.fn((event: React.MouseEvent<HTMLButtonElement>) => event.preventDefault());
    const childClick = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    const link = (
      <a href='#draft' onClick={childClick}>
        Review draft details
      </a>
    );
    const view = (state: { loading?: boolean; disabled?: boolean } = {}) => (
      <Button asChild={true} labelWrap={true} ref={ref} onClick={rootClick} {...state}>
        {link}
      </Button>
    );
    const { rerender } = render(view());
    const anchor = screen.getByRole('link', { name: 'Review draft details' });
    expect(anchor).toHaveClass('whitespace-normal', 'wrap-anywhere', 'text-center');
    expect(anchor).not.toHaveClass('whitespace-nowrap');
    expect(anchor).not.toHaveAttribute('labelwrap');
    expect(ref.current === anchor).toBe(true);
    await user.tab();
    expect(anchor).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(rootClick).toHaveBeenCalledTimes(1);
    expect(childClick).toHaveBeenCalledTimes(1);
    rerender(view({ loading: true }));
    expect(anchor).toHaveFocus();
    expect(anchor).toHaveAttribute('aria-busy', 'true');
    expect(anchor).toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{Enter}');
    expect(fireEvent.click(anchor)).toBe(false);
    expect(rootClick).toHaveBeenCalledTimes(1);
    expect(childClick).toHaveBeenCalledTimes(1);
    rerender(view({ disabled: true }));
    expect(anchor).toHaveAttribute('tabindex', '-1');
    expect(anchor).toHaveAttribute('aria-disabled', 'true');
    expect(fireEvent.click(anchor)).toBe(false);
    expect(rootClick).toHaveBeenCalledTimes(1);
    expect(childClick).toHaveBeenCalledTimes(1);
    rerender(view());
    expect(anchor).not.toHaveAttribute('aria-busy');
    expect(anchor).not.toHaveAttribute('tabindex');
    anchor.focus();
    await user.keyboard('{Enter}');
    expect(rootClick).toHaveBeenCalledTimes(2);
    expect(childClick).toHaveBeenCalledTimes(2);
  });
});

describe('Button composed with Link (#607)', () => {
  it.each(['start', 'end'] as const)('keeps one external link with a %s icon', async (iconPosition) => {
    const user = userEvent.setup();
    const ref = createRef<HTMLAnchorElement>();
    const activate = vi.fn((event: MouseEvent<HTMLAnchorElement>) => event.preventDefault());
    const href = 'https://example.com/guide';
    const { container } = render(
      <>
        <Button asChild={true} icon={<Icon name='arrow-right' />} iconPosition={iconPosition}>
          <Link
            ref={ref}
            href={href}
            external={true}
            arrow={false}
            rel='author author noopener'
            newTabText='(new window)'
            onClick={activate}
          >
            <span>Read guide</span>
          </Link>
        </Button>
        <button type='button'>Next</button>
      </>
    );
    const link = screen.getByRole('link', { name: 'Read guide (new window)' });
    expect(container.querySelectorAll('a')).toHaveLength(1);
    expect(ref.current).toBe(link);
    expect(link).toHaveClass('eg-btn', 'eg-link');
    expect(link).toHaveAttribute('href', href);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'author noopener noreferrer');
    expect(link).not.toHaveAttribute('role');
    const slot = link.querySelector(':scope > .eg-btn__icon');
    expect(slot).toHaveAttribute('aria-hidden', 'true');
    const icon = slot?.querySelector('svg.eg-icon');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon).toHaveAttribute('focusable', 'false');
    expect(link.querySelectorAll('svg')).toHaveLength(1);
    const label = screen.getByText('Read guide');
    expect(iconPosition === 'start' ? label.previousElementSibling : label.nextElementSibling).toBe(slot);

    await user.tab();
    expect(link).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(link).toHaveFocus();
    await user.keyboard(' ');
    expect(activate).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');
    expect(activate).toHaveBeenCalledTimes(1);
    await user.click(link);
    expect(activate).toHaveBeenCalledTimes(2);
  });

  it.each(['disabled', 'loading'] as const)('preserves the %s activation guard and tab order', async (state) => {
    const user = userEvent.setup();
    const buttonClick = vi.fn();
    const linkClick = vi.fn();
    render(
      <>
        <Button asChild={true} disabled={state === 'disabled'} loading={state === 'loading'} onClick={buttonClick}>
          <Link href='#guide' arrow={false} onClick={linkClick}>
            Read guide
          </Link>
        </Button>
        <button type='button'>Next</button>
      </>
    );
    const link = screen.getByRole('link', { name: 'Read guide' });
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).not.toHaveAttribute('disabled');
    await user.tab();
    if (state === 'disabled') {
      expect(link).toHaveAttribute('tabindex', '-1');
      expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
      link.focus();
    } else {
      expect(link).toHaveAttribute('aria-busy', 'true');
      expect(link).toHaveFocus();
    }
    await user.keyboard('{Enter}');
    expect(fireEvent.click(link)).toBe(false);
    expect(buttonClick).not.toHaveBeenCalled();
    expect(linkClick).not.toHaveBeenCalled();
  });
});

describe('Button hover motion (#224 owner review)', () => {
  const hoverMotion = /hover\]?(?:\/button)?:-?(?:translate|scale)|hover\]:-?translate/;

  it.each(['primary', 'secondary', 'neutral', 'dark'] as const)('keeps the %s root still on hover', (variant) => {
    render(<Button variant={variant}>Save</Button>);
    const classes = screen.getByRole('button', { name: 'Save' }).className.split(/\s+/);
    expect(classes.filter((value) => hoverMotion.test(value))).toEqual([]);
  });

  it('keeps the icon still on hover while preserving the press feedback', () => {
    render(<Button icon={<Icon name='arrow-right' />}>Next</Button>);
    const button = screen.getByRole('button', { name: 'Next' });
    const icon = button.querySelector('.eg-btn__icon');
    expect(icon).not.toBeNull();
    expect(icon?.className.split(/\s+/).filter((value) => /hover.*translate/.test(value))).toEqual([]);
    expect(button.className).toContain('[&:not([aria-disabled=true]):active]:translate-y-px');
  });
});

// #553. Forced colors drops box-shadow and the base recipe removes the outline, so the Material ring alone left no
// focus indicator. A system-color outline stands in for it behind `forced-colors:`, in every register and variant.
describe('Button forced-colors focus (#553)', () => {
  const focus = {
    style: 'forced-colors:focus-visible:outline-solid',
    width: 'forced-colors:focus-visible:outline-(length:--focus-width)',
    offset: 'forced-colors:focus-visible:outline-offset-(--focus-offset)',
    color: 'forced-colors:focus-visible:outline-[color:Highlight]'
  } as const;
  const indicator = Object.values(focus);
  const variants = ['primary', 'secondary', 'neutral', 'dark'] as const;

  /** Classes the public component puts on its root, then unmounted so each rendering is isolated. */
  function rootClasses(element: ReactElement): string[] {
    const { container, unmount } = render(element);
    const classes = (container.firstElementChild?.className ?? '').split(/\s+/);
    unmount();
    return classes;
  }
  const publicRoots = (): string[][] => [
    ...variants.map((variant) => rootClasses(<Button variant={variant}>Save</Button>)),
    ...variants.map((variant) =>
      rootClasses(
        <Button variant={variant} asChild={true}>
          <a href='#save'>Save</a>
        </Button>
      )
    )
  ];

  it.each(variants)('draws a system-color focus outline on the native %s button', (variant) => {
    render(<Button variant={variant}>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toHaveClass(...indicator);
  });

  it.each(variants)('draws it on a slotted %s link too', (variant) => {
    render(
      <Button variant={variant} asChild={true}>
        <a href='#save'>Save</a>
      </Button>
    );
    expect(screen.getByRole('link', { name: 'Save' })).toHaveClass(...indicator);
  });

  it('keeps it while loading (focus retained), at every size and with supported layout classes', () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      expect(rootClasses(<Button size={size}>Save</Button>), size).toEqual(expect.arrayContaining(indicator));
    }
    expect(rootClasses(<Button loading={true}>Save</Button>)).toEqual(expect.arrayContaining(indicator));
    expect(rootClasses(<Button className='w-full ms-1 ms-2'>Save</Button>)).toEqual(expect.arrayContaining(indicator));
  });

  it.each(variants)('adds no normal-mode outline to %s: the ring stays the only focus paint', (variant) => {
    render(<Button variant={variant}>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveClass(
      'focus-visible:outline-none',
      'focus-visible:[box-shadow:var(--shadow-focus)]',
      'focus-visible:ring-0'
    );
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
      'emits the Button utility %s for :focus-visible in forced colors only',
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

    it('leaves the normal-mode ring and outline removal unconditional and unchanged', () => {
      const none = findEmitted(css, 'focus-visible:outline-none');
      expect(none?.conditions).toEqual([]);
      expect(declared(none?.declarations ?? '', 'outline-style')).toBe('none');
      const ring = findEmitted(css, 'focus-visible:[box-shadow:var(--shadow-focus)]');
      expect(ring?.conditions).toEqual([]);
      expect(declared(ring?.declarations ?? '', 'box-shadow')).toBe('var(--shadow-focus)');
    });
  });
});
