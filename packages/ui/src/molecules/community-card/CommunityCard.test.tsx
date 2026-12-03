import { fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import { Button } from '../../atoms/button';
import { Link } from '../../atoms/link';
import type { CommunityCardMarkImageProps } from '../../index';
import * as ui from '../../index';
import { useCommunityCard } from './useCommunityCard';

const { CommunityCard, CommunityCardAction, CommunityCardMark } = ui;
const body = <p>A community for people who build the web together.</p>;
const injected = (props: Record<string, unknown>) => props as unknown as Parameters<typeof useCommunityCard>[0];

describe('CommunityCard public contract', () => {
  it('normalizes the hook: default rank, data-level, heading id and protected-prop stripping (CC-01)', () => {
    const { result } = renderHook(() =>
      useCommunityCard(
        injected({ title: 'Pulso', role: 'button', 'aria-label': 'hijack', tabIndex: 0, 'aria-labelledby': 'other' }),
        CommunityCardMark
      )
    );
    expect(result.current.valid).toBe(true);
    expect(result.current.headingElement).toBe('h3');
    expect(result.current.rootProps['aria-labelledby']).toBe(result.current.headingProps.id);
    expect(result.current.rootProps.role).toBeUndefined();
    expect(result.current.rootProps['aria-label']).toBeUndefined();
    expect(result.current.rootProps['aria-labelledby']).not.toBe('other');
    expect(result.current.rootProps.tabIndex).toBeUndefined();
    expect(result.current.rootProps['data-level']).toBe(3);
  });

  it('renders a passive article named by its generated heading and honours every rank (CC-01)', () => {
    render(<CommunityCard title='Pulso'>{body}</CommunityCard>);
    const article = screen.getByRole('article', { name: 'Pulso' });
    expect(article).toHaveClass('eg-community-card');
    expect(article.tagName).toBe('ARTICLE');
    const heading = within(article).getByRole('heading', { name: 'Pulso', level: 3 });
    expect(heading).toHaveClass('text-title-section');
    // Spec §4: the name uses the display family in uppercase; the token sets only size and weight.
    expect(heading).toHaveClass('font-display', 'uppercase');
    expect(article).toHaveAttribute('aria-labelledby', heading.id);
  });

  it('gives both passive Pulso cards one surface with a structural header (CC5-01)', () => {
    render(
      <div data-eg-pulso-glass='bounded'>
        <CommunityCard title='Open Studio' eyebrow='Learn together'>
          {body}
        </CommunityCard>
        <CommunityCard title='Open Forum'>{body}</CommunityCard>
      </div>
    );
    const pulso = '[:root[data-eg-register=pulso]_&]';
    for (const article of screen.getAllByRole('article')) {
      const band = article.firstElementChild;
      expect(article).toHaveClass(
        'bg-surface-1',
        `${pulso}:bg-primitive-neutral-950`,
        `${pulso}:bg-none`,
        `${pulso}:shadow-none`
      );
      const glass = [...article.classList].filter((utility) => utility.includes('data-eg-pulso-glass=bounded'));
      for (const effect of [':bg-bg-glass', ':backdrop-blur-[var(--blur-glass)]', ':shadow-[var(--shadow-card)]']) {
        expect(
          glass.some((utility) => utility.endsWith(effect)),
          effect
        ).toBe(true);
      }
      expect(article.className).not.toMatch(/shadow-pulso-glow|(?:^|:)hover:/);
      expect(article).not.toHaveAttribute('tabindex');
      expect(band).toHaveClass('eg-community-card__band', 'bg-surface-2', 'border-b');
      expect(band).toHaveClass(
        `${pulso}:bg-transparent`,
        `${pulso}:bg-none`,
        `${pulso}:border-0`,
        `${pulso}:shadow-none`
      );
      expect(band?.className).not.toContain('data-eg-pulso-glass');
    }
    expect(screen.getByRole('article', { name: 'Open Forum' }).firstElementChild).toHaveClass(
      '[:root[data-eg-register=pulso]_&:empty]:hidden'
    );
  });

  it('scopes the Pulso row, title and standard prose measure without narrowing rich children or actions (CC5-02)', () => {
    render(
      <CommunityCard title='A community with a long display title' eyebrow='Open community'>
        {body}
        <div>
          <p>Nested rich content.</p>
        </div>
        <CommunityCardAction>
          <Link href='#join'>Join the community</Link>
        </CommunityCardAction>
      </CommunityCard>
    );
    const article = screen.getByRole('article', { name: 'A community with a long display title' });
    const heading = within(article).getByRole('heading', { level: 3 });
    const copy = within(article).getByText('A community for people who build the web together.');
    const rich = within(article).getByText('Nested rich content.');
    const action = within(article).getByRole('link', { name: 'Join the community' });
    const pulso = '[:root[data-eg-register=pulso]_&]';
    const wide = `[@media(width>760px)]:${pulso}`;
    const prose = '[:root[data-eg-register=pulso]_&>p]';

    expect(article).toHaveClass(`${pulso}:gap-4`, `${pulso}:p-6`, `${wide}:p-8`);
    expect(article.firstElementChild).toHaveClass(`${pulso}:h-auto`);
    expect(article.firstElementChild?.firstElementChild).toHaveClass(
      `${pulso}:gap-4`,
      `${pulso}:p-0`,
      `${wide}:min-h-[calc(var(--space-16)+var(--space-2))]`
    );
    expect(heading).toHaveClass('text-title-section', 'font-display', 'uppercase', 'wrap-anywhere');
    expect(heading).toHaveClass(`${pulso}:text-heading-section`, `${pulso}:leading-(--leading-pulso-community-title)`);
    expect(heading.parentElement).toBe(copy.parentElement);
    expect(copy.parentElement).toHaveClass(
      'text-body-default',
      'text-fg-secondary',
      `${pulso}:p-0`,
      `${prose}:max-w-(--measure-pulso-community-copy)`,
      `${prose}:font-sans`,
      `${prose}:font-(weight:--text-body-muted--font-weight)`,
      `${prose}:leading-(--leading-pulso-community-copy)`
    );
    expect(rich.parentElement).not.toBe(copy.parentElement);
    expect(action.parentElement).toHaveClass('eg-community-card__action', 'mt-auto');
  });

  it('keeps the default native output when the document opts into Pulso (CC5-03)', () => {
    const card = <CommunityCard title='Open Studio' />;
    const { rerender } = render(card);
    const article = screen.getByRole('article', { name: 'Open Studio' });
    const heading = within(article).getByRole('heading', { name: 'Open Studio', level: 3 });
    expect(article.getAttributeNames().sort()).toEqual(['aria-labelledby', 'class', 'data-level']);
    expect(article).toHaveClass('eg-community-card', 'bg-surface-1');
    expect(article.firstElementChild).toHaveClass('eg-community-card__band', 'bg-surface-2', 'border-b');
    expect(article.firstElementChild).toBeEmptyDOMElement();
    expect(heading).toHaveClass('text-title-section', 'wrap-anywhere');
    expect(heading.id).toBe(article.getAttribute('aria-labelledby'));
    const defaultOutput = article.outerHTML;
    const root = document.documentElement;
    const register = root.getAttribute('data-eg-register');
    root.setAttribute('data-eg-register', 'pulso');
    try {
      rerender(<CommunityCard title='Open Studio' />);
      expect(article.outerHTML).toBe(defaultOutput);
    } finally {
      if (register === null) {
        root.removeAttribute('data-eg-register');
      } else {
        root.setAttribute('data-eg-register', register);
      }
    }
  });

  it.each([2, 4, 5, 6] as const)('renders the heading as h%s when level=%s (CC-01)', (level) => {
    render(
      <CommunityCard title='Pulso' level={level}>
        {body}
      </CommunityCard>
    );
    const article = screen.getByRole('article', { name: 'Pulso' });
    expect(article).toHaveAttribute('data-level', String(level));
    expect(within(article).getByRole('heading', { name: 'Pulso', level })).toBeInTheDocument();
  });

  it('warns and renders nothing for a blank title, then recovers (CC-02)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { container, rerender } = render(<CommunityCard title='   '>{body}</CommunityCard>);
    expect(container.querySelector('article')).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    rerender(<CommunityCard title='Recovered'>{body}</CommunityCard>);
    expect(screen.getByRole('article', { name: 'Recovered' })).toBeInTheDocument();
    warn.mockRestore();
  });

  it('renders the local fixed-size eyebrow recipe and preserves its diamond (A4)', () => {
    render(
      <CommunityCard title='Pulso' eyebrow='Open community'>
        {body}
      </CommunityCard>
    );
    const article = screen.getByRole('article', { name: 'Pulso' });
    const eyebrow = within(article).getByText('Open community').parentElement;
    expect(eyebrow).toHaveClass('text-body-default', 'inline-flex', 'items-center', 'gap-2.5');
    expect(eyebrow).not.toHaveClass('eg-text', 'text-label-eyebrow');
    expect(eyebrow).toHaveClass(
      "before:content-['']",
      'before:size-2',
      'before:shrink-0',
      'before:rotate-45',
      'before:bg-fg-brand-default'
    );
    const band = article.querySelector('.eg-community-card__band');
    expect(band).toContainElement(eyebrow);
    expect(within(band as HTMLElement).getByText('Open community')).toBeInTheDocument();
  });

  it('reserves the same band recipe with or without header content (A4)', () => {
    render(
      <>
        <CommunityCard title='Empty' />
        <CommunityCard title='Filled' eyebrow='Open community'>
          <CommunityCardMark>
            <img src='/mark.svg' alt='Mark' />
          </CommunityCardMark>
        </CommunityCard>
      </>
    );
    for (const name of ['Empty', 'Filled']) {
      const band = screen.getByRole('article', { name }).querySelector('.eg-community-card__band');
      expect(band).toHaveClass('h-[var(--space-24)]', 'min-[48rem]:h-[calc(var(--space-16)+var(--space-10))]');
    }
    const image = screen.getByRole('img', { name: 'Mark' });
    expect(image.parentElement).toHaveClass('max-h-16', 'max-w-[calc(var(--space-24)*2)]');
    expect(image.parentElement).toHaveClass('[&>img]:object-contain');
  });

  it('retains the full long eyebrow in a shrinkable two-line region (A4)', () => {
    const label = 'A very long relationship label with an exceptionallylongunbrokenword that remains accessible';
    render(
      <CommunityCard title='Pulso' eyebrow={label}>
        <CommunityCardMark>
          <img src='/mark.svg' alt='Mark' />
        </CommunityCardMark>
      </CommunityCard>
    );
    const text = screen.getByText(label);
    expect(text).toHaveTextContent(label);
    expect(text.parentElement).toHaveClass('min-w-0');
    expect(text).toHaveClass('line-clamp-2', 'wrap-anywhere');
  });

  it('preserves body and action recipes and order with and without a mark (A4)', () => {
    render(
      <>
        {[false, true].map((withMark) => (
          <CommunityCard key={String(withMark)} title={withMark ? 'With mark' : 'Without mark'} eyebrow='Open'>
            {withMark && (
              <CommunityCardMark>
                <span role='img' aria-label='Mark'>
                  M
                </span>
              </CommunityCardMark>
            )}
            <p>Untruncated body copy</p>
            <CommunityCardAction>
              <Button>Join</Button>
            </CommunityCardAction>
          </CommunityCard>
        ))}
      </>
    );
    for (const name of ['With mark', 'Without mark']) {
      const article = screen.getByRole('article', { name });
      const heading = within(article).getByRole('heading', { name });
      const content = within(article).getByText('Untruncated body copy');
      const action = within(article).getByRole('button', { name: 'Join' }).parentElement;
      expect(heading).toHaveClass('font-display', 'uppercase', 'text-title-section', 'wrap-anywhere');
      expect(heading.parentElement).toHaveClass('p-6', 'min-[48rem]:p-8', 'flex-1');
      expect(action).toHaveClass('mt-auto');
      expect(content.previousElementSibling).toBe(heading);
      expect(content.nextElementSibling).toBe(action);
      expect(heading).not.toHaveClass('line-clamp-2', 'truncate');
      expect(content).not.toHaveClass('line-clamp-2', 'truncate');
    }
  });

  it('renders no top row without eyebrow or mark, while the band still exists (CC-03)', () => {
    render(<CommunityCard title='Pulso'>{body}</CommunityCard>);
    const article = screen.getByRole('article', { name: 'Pulso' });
    const band = article.querySelector('.eg-community-card__band');
    expect(band).not.toBeNull();
    expect(band?.children).toHaveLength(0);
  });

  it('renders a whitespace-only eyebrow as nothing, with no top row (CC-03)', () => {
    render(
      <CommunityCard title='Pulso' eyebrow='   '>
        {body}
      </CommunityCard>
    );
    const article = screen.getByRole('article', { name: 'Pulso' });
    expect(article.querySelector('.eg-community-card__band')?.children).toHaveLength(0);
  });

  it('paints the surface-2 band with top radius and bottom hairline over the surface-1 frame (CC-04)', () => {
    render(
      <CommunityCard title='Pulso'>
        <CommunityCardMark>
          <span role='img' aria-label='Stack and Flow mark'>
            SF
          </span>
        </CommunityCardMark>
        {body}
      </CommunityCard>
    );
    const article = screen.getByRole('article', { name: 'Pulso' });
    const band = article.querySelector('.eg-community-card__band');
    expect(band).toHaveClass('bg-surface-2', 'border-b', 'border-border-hairline', 'rounded-t-xl');
    expect(band).not.toHaveClass('bg-surface-1');
    expect(article).toHaveClass('bg-surface-1');
    expect(article).not.toHaveClass('bg-surface-2');
  });

  it('hoists the mark into the band top row after the eyebrow and keeps it out of the body flow (CC-05)', () => {
    render(
      <CommunityCard title='Pulso' eyebrow='Open community'>
        {body}
        <CommunityCardMark>
          <span role='img' aria-label='Stack and Flow mark'>
            SF
          </span>
        </CommunityCardMark>
      </CommunityCard>
    );
    const article = screen.getByRole('article', { name: 'Pulso' });
    const band = article.querySelector('.eg-community-card__band') as HTMLElement;
    const slot = band.querySelector('.eg-community-card__mark');
    expect(slot).not.toBeNull();
    const mark = within(slot as HTMLElement).getByRole('img', { name: 'Stack and Flow mark' });
    expect(slot).toContainElement(mark);
    const eyebrow = within(band).getByText('Open community');
    // DOM order equals visual order: role line first, mark trailing.
    expect(eyebrow.compareDocumentPosition(slot as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The mark never renders inside the body flow.
    const bodyZone = article.querySelector('p');
    expect((bodyZone?.compareDocumentPosition(slot as Node) ?? 0) & Node.DOCUMENT_POSITION_CONTAINED_BY).toBeFalsy();
  });

  it('renders a named mark as content and a decorative mark outside the accessible name (CC-05)', () => {
    const { unmount } = render(
      <CommunityCard title='Pulso'>
        <CommunityCardMark>
          <img src='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg"/%3E' alt='Gentleman Programming' />
        </CommunityCardMark>
        {body}
      </CommunityCard>
    );
    const article = screen.getByRole('article', { name: 'Pulso' });
    expect(within(article).getByRole('img', { name: 'Gentleman Programming' })).toBeInTheDocument();
    unmount();

    render(
      <CommunityCard title='Pulso'>
        <CommunityCardMark>
          <img src='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg"/%3E' alt='' />
        </CommunityCardMark>
        {body}
      </CommunityCard>
    );
    const articleTwo = screen.getByRole('article', { name: 'Pulso' });
    // A decorative image never takes the img role and never joins the card name.
    expect(within(articleTwo).queryAllByRole('img')).toHaveLength(0);
    expect(screen.getByRole('article', { name: 'Pulso' })).toBeInTheDocument();
  });

  it('renders the top row with the single supplied child, mark only or eyebrow only (CC-05)', () => {
    const { unmount } = render(
      <CommunityCard title='Pulso'>
        <CommunityCardMark>
          <span role='img' aria-label='Stack and Flow mark'>
            SF
          </span>
        </CommunityCardMark>
        {body}
      </CommunityCard>
    );
    const article = screen.getByRole('article', { name: 'Pulso' });
    const topRow = article.querySelector('.eg-community-card__band')?.children[0] as HTMLElement;
    expect(topRow.children).toHaveLength(1);
    expect(topRow.querySelector('.eg-community-card__mark')).not.toBeNull();
    unmount();

    render(
      <CommunityCard title='Pulso' eyebrow='Open community'>
        {body}
      </CommunityCard>
    );
    const articleTwo = screen.getByRole('article', { name: 'Pulso' });
    const topRowTwo = articleTwo.querySelector('.eg-community-card__band')?.children[0] as HTMLElement;
    expect(topRowTwo.children).toHaveLength(1);
    expect(topRowTwo.querySelector('.eg-community-card__mark')).toBeNull();
  });

  it('keeps a non-interactive mark out of the tab order (CC-05, CC-07)', async () => {
    const user = userEvent.setup();
    render(
      <CommunityCard title='Pulso'>
        <CommunityCardMark>
          <span role='img' aria-label='Stack and Flow mark'>
            SF
          </span>
        </CommunityCardMark>
        {body}
        <CommunityCardAction>
          <Button>Join the Discord</Button>
        </CommunityCardAction>
      </CommunityCard>
    );
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Join the Discord' }));
    await user.tab();
    expect(document.activeElement).toBe(document.body);
  });

  it('wraps long content at a narrow host with no truncation classes (CC-06)', () => {
    const longTitle = 'A very long community name that must wrap across several lines inside a narrow card';
    render(
      <div className='w-48'>
        <CommunityCard title={longTitle} eyebrow='Open community'>
          <p>
            A long body paragraph describing the community, its weekly calls and how new members join, written so every
            line wraps at word boundaries without ever being clamped.
          </p>
          <CommunityCardAction>
            <Button>Join the Discord</Button>
          </CommunityCardAction>
        </CommunityCard>
      </div>
    );
    const article = screen.getByRole('article', { name: longTitle });
    const action = article.querySelector('.eg-community-card__action') as HTMLElement;
    // Consumer-supplied action content keeps its own approved recipes (e.g. the Button atom's nowrap).
    const ownParts = [article, ...article.querySelectorAll('*')].filter(
      (element) =>
        (!action.contains(element) || element === action) &&
        !article.querySelector('.eg-community-card__band')?.contains(element)
    );
    for (const element of ownParts) {
      for (const cls of element.classList) {
        expect(cls.startsWith('truncate')).toBe(false);
        expect(cls.startsWith('line-clamp')).toBe(false);
        expect(cls.startsWith('whitespace-nowrap')).toBe(false);
      }
    }
    const bodyZone = article.children[1];
    expect(bodyZone?.children[0]?.tagName).toBe('H3');
    expect(bodyZone?.children[1]?.tagName).toBe('P');
    expect(bodyZone?.children[2]?.classList.contains('eg-community-card__action')).toBe(true);
  });

  it('hosts exactly one supplied action pinned to the bottom edge as the only tab stop (CC-07)', async () => {
    const user = userEvent.setup();
    render(
      <CommunityCard title='Pulso'>
        {body}
        <CommunityCardAction>
          <Link href='#pulso'>Join the Discord</Link>
        </CommunityCardAction>
      </CommunityCard>
    );
    const article = screen.getByRole('article', { name: 'Pulso' });
    const action = article.querySelector('.eg-community-card__action');
    expect(action).toHaveClass('mt-auto');
    // mt-auto only pins when the body zone grows to fill a stretched card (browser finding).
    expect(action?.parentElement).toHaveClass('flex-1');
    expect(action).toContainElement(screen.getByRole('link', { name: 'Join the Discord' }));
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Join the Discord' }));
    await user.tab();
    expect(document.activeElement).toBe(document.body);
  });

  it('has no hover paint, no pointer cursor and no built-in width, and merges className last (CC-08)', () => {
    const { unmount } = render(<CommunityCard title='Pulso'>{body}</CommunityCard>);
    const plain = screen.getByRole('article', { name: 'Pulso' });
    for (const cls of plain.classList) {
      expect(cls.startsWith('w-')).toBe(false);
    }
    unmount();

    render(
      <CommunityCard title='Pulso' className='w-96'>
        {body}
      </CommunityCard>
    );
    const article = screen.getByRole('article', { name: 'Pulso' });
    expect(article).toHaveClass('w-96');
    const ownParts = [article, ...article.querySelectorAll('*')];
    for (const element of ownParts) {
      for (const cls of element.classList) {
        expect(cls.startsWith('hover:')).toBe(false);
        expect(cls).not.toBe('cursor-pointer');
        if (cls.startsWith('transition')) {
          expect(cls).toBe('transition-none');
        }
      }
    }
  });

  it('keeps the root border-box so the consumer width contains the band (G7a)', () => {
    render(<CommunityCard title='Pulso'>{body}</CommunityCard>);
    const article = screen.getByRole('article', { name: 'Pulso' });
    expect(article).toHaveClass('box-border');
    // The band stays inside the rounded frame.
    expect(article).toHaveClass('overflow-hidden');
  });

  it('applies the authorized static 48rem responsive padding variants (responsive amendment)', () => {
    render(
      <CommunityCard title='Pulso' eyebrow='Open community'>
        {body}
      </CommunityCard>
    );
    const article = screen.getByRole('article', { name: 'Pulso' });
    const topRow = article.querySelector('.eg-community-card__band')?.children[0] as HTMLElement;
    expect(topRow).toHaveClass('px-6', 'py-4', 'min-[48rem]:px-8', 'min-[48rem]:py-5');
    expect(topRow.className).not.toContain('md:');
    const bodyZone = article.children[1] as HTMLElement;
    expect(bodyZone).toHaveClass('p-6', 'min-[48rem]:p-8');
    expect(bodyZone.className).not.toContain('md:');
  });

  it('partitions children once: the first hoisted marks are the mark parts, the rest stay in order (CC-05)', () => {
    render(
      <CommunityCard title='Pulso' eyebrow='Open community'>
        <>
          {body}
          <CommunityCardMark>
            <span role='img' aria-label='First mark'>
              A
            </span>
          </CommunityCardMark>
        </>
      </CommunityCard>
    );
    const article = screen.getByRole('article', { name: 'Pulso' });
    const band = article.querySelector('.eg-community-card__band') as HTMLElement;
    expect(band.querySelectorAll('.eg-community-card__mark')).toHaveLength(1);
    expect(within(band).getByRole('img', { name: 'First mark' })).toBeInTheDocument();
  });

  it.each(['raw image', 'wordmark', 'decorative wordmark', 'no mark'] as const)(
    'preserves %s (CCM-05)',
    async (kind) => {
      const onJoin = vi.fn();
      const user = userEvent.setup();
      const mark = {
        'raw image': <img src='/consumer-mark.svg' alt='Original mark' className='h-16' />,
        wordmark: (
          <span role='img' aria-label='Original mark'>
            Original
          </span>
        ),
        'decorative wordmark': <span aria-hidden='true'>Original</span>,
        'no mark': null
      }[kind];
      render(
        <CommunityCard title='Original community' level={2} className='w-72 w-96' id='original-card'>
          <>
            {body}
            {mark && <CommunityCardMark className='ms-2 w-full'>{mark}</CommunityCardMark>}
          </>
          <CommunityCardAction className='mt-2 w-full'>
            <Button onClick={onJoin}>Join</Button>
          </CommunityCardAction>
        </CommunityCard>
      );
      const card = screen.getByRole('article', { name: 'Original community' });
      expect(card).toHaveAttribute('id', 'original-card');
      expect(card).toHaveClass('w-96');
      expect(card).not.toHaveClass('w-72');
      const heading = within(card).getByRole('heading', { name: 'Original community', level: 2 });
      const band = card.querySelector('.eg-community-card__band');
      const slot = band?.querySelector('.eg-community-card__mark');
      const action = within(card).getByRole('button', { name: 'Join' });
      const copy = within(card).getByText('A community for people who build the web together.');
      expect(card).toHaveAttribute('aria-labelledby', heading.id);
      expect(card.firstElementChild).toBe(band);
      expect(heading.nextElementSibling).toBe(copy);
      expect(copy.nextElementSibling).toBe(action.parentElement);
      expect(action.parentElement).toHaveClass('mt-2', 'w-full');
      expect(action.parentElement).not.toHaveClass('mt-auto');
      if (mark) {
        expect(slot).toHaveClass('ms-2', 'w-full', '[&>img]:object-contain');
        expect(slot).not.toHaveClass('ms-auto');
        expect(slot?.children).toHaveLength(1);
        if (kind === 'raw image') {
          const image = within(card).getByRole('img', { name: 'Original mark' });
          expect(image.parentElement).toBe(slot);
          expect(image).toHaveAttribute('src', '/consumer-mark.svg');
          expect(image).toHaveClass('h-16');
        } else {
          expect(slot?.firstElementChild).toHaveTextContent('Original');
          if (kind === 'wordmark') {
            expect(within(card).getByRole('img', { name: 'Original mark' }).parentElement).toBe(slot);
          } else {
            expect(within(card).queryByRole('img')).toBeNull();
          }
        }
      } else {
        expect(band?.children).toHaveLength(0);
      }
      await user.tab();
      expect(action).toHaveFocus();
      await user.keyboard('{Enter}');
      expect(onJoin).toHaveBeenCalledOnce();
      await user.tab();
      expect(document.body).toHaveFocus();
    }
  );
});

const imageProps = {
  src: '/diagnostic-mark.svg',
  alt: 'Sample logo',
  width: 120,
  height: 60
} satisfies CommunityCardMarkImageProps;

function markImage(props: CommunityCardMarkImageProps) {
  const Image = ui.CommunityCardMarkImage;
  expect(Image, 'public CommunityCardMarkImage export').toBeTypeOf('function');
  return <Image {...props} />;
}

function imageCard(props: CommunityCardMarkImageProps) {
  return (
    <CommunityCard title='Example community' eyebrow='Community of makers'>
      <CommunityCardMark>{markImage(props)}</CommunityCardMark>
      {body}
      <CommunityCardAction>
        <Link href='#join'>Join</Link>
      </CommunityCardAction>
    </CommunityCard>
  );
}

const invalidInputs = [
  ['missing source', { src: undefined }],
  ['empty source', { src: '' }],
  ['blank source', { src: ' \t\n' }],
  ['non-string source', { src: 123 }],
  ['missing alt', { alt: undefined }],
  ['blank alt', { alt: ' \t\n' }],
  ['non-string alt', { alt: false }],
  ...(['width', 'height'] as const).flatMap((key) =>
    [undefined, '120', 1.5, 0, -1, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1].map(
      (value) => [`${key}: ${String(value)}`, { [key]: value }] as const
    )
  )
] as const;

describe('CommunityCardMarkImage public contract', () => {
  it.each([undefined, 'Community of makers'])('renders a native img in the mark slot (CCM-01: %s)', (eyebrow) => {
    expectTypeOf<CommunityCardMarkImageProps>().toEqualTypeOf<{
      src: string;
      alt: string;
      width: number;
      height: number;
    }>();
    const injectedCallback = vi.fn();
    const injectedProps = {
      ...imageProps,
      children: 'Unsupported',
      className: 'injected',
      style: { width: 10 },
      role: 'button',
      'aria-label': 'Injected name',
      tabIndex: 0,
      srcSet: '/other.svg 2x',
      onError: injectedCallback,
      ref: injectedCallback,
      asChild: true
    };
    render(
      <CommunityCard title='Example community' {...(eyebrow ? { eyebrow } : {})}>
        <>
          {body}
          <CommunityCardMark>{markImage(injectedProps)}</CommunityCardMark>
        </>
      </CommunityCard>
    );
    const card = screen.getByRole('article', { name: 'Example community' });
    const image = within(card).getByRole('img', { name: imageProps.alt });
    const row = card.querySelector('.eg-community-card__band')?.firstElementChild;
    const slot = row?.lastElementChild;
    expect(row?.children).toHaveLength(eyebrow ? 2 : 1);
    expect(slot).toHaveClass('eg-community-card__mark');
    expect(slot?.children).toHaveLength(1);
    expect(image.parentElement).toBe(slot);
    expect(card.querySelectorAll('img')).toHaveLength(1);
    expect(image.tagName).toBe('IMG');
    expect(image).toHaveClass('eg-community-card__mark-image');
    expect(image).not.toHaveClass('injected');
    expect(image.getAttributeNames().sort()).toEqual(['alt', 'class', 'height', 'src', 'width']);
    for (const [attribute, value] of Object.entries(imageProps)) {
      expect(image).toHaveAttribute(attribute, String(value));
    }
    fireEvent.error(image);
    expect(injectedCallback).not.toHaveBeenCalled();
  });

  it('does not hoist an image used directly rather than through the mark slot (CCM-01)', () => {
    render(<CommunityCard title='Example community'>{markImage(imageProps)}</CommunityCard>);
    const card = screen.getByRole('article', { name: 'Example community' });
    const image = within(card).getByRole('img', { name: imageProps.alt });
    expect(card.querySelector('.eg-community-card__band')?.children).toHaveLength(0);
    expect(image.parentElement).toBe(card.lastElementChild);
  });

  it.each(invalidInputs)('suppresses only the image for invalid %s (CCM-02)', (_case, partial) => {
    const { rerender } = render(imageCard(imageProps));
    const card = screen.getByRole('article', { name: 'Example community' });
    const mark = card.querySelector('.eg-community-card__mark');
    const band = card.querySelector('.eg-community-card__band');
    const heading = within(card).getByRole('heading', { name: 'Example community' });
    const action = within(card).getByRole('link', { name: 'Join' });
    expect(mark).toContainElement(within(card).getByRole('img', { name: imageProps.alt }));
    rerender(imageCard({ ...imageProps, ...partial } as CommunityCardMarkImageProps));
    expect(card.querySelector('img')).toBeNull();
    expect(card.querySelector('.eg-community-card__mark')).toBe(mark);
    expect(mark?.children).toHaveLength(0);
    expect(card.firstElementChild).toBe(band);
    expect(within(card).getByRole('heading', { name: 'Example community' })).toBe(heading);
    expect(heading.nextElementSibling).toHaveTextContent('A community for people who build the web together.');
    expect(within(card).getByRole('link', { name: 'Join' })).toBe(action);
  });

  it('retains the same source and alternative on a native error (CCM-02)', () => {
    render(imageCard(imageProps));
    const card = screen.getByRole('article', { name: 'Example community' });
    const image = within(card).getByRole('img', { name: imageProps.alt });
    fireEvent.error(image);
    expect([...card.querySelectorAll('img')]).toEqual([image]);
    expect(image).toHaveAttribute('src', imageProps.src);
    expect(image).toHaveAttribute('alt', imageProps.alt);
    expect(within(card).getByRole('link', { name: 'Join' })).toHaveAttribute('href', '#join');
  });

  it('uses native named or decorative semantics without adding a tab stop (CCM-03)', async () => {
    const user = userEvent.setup();
    const { rerender } = render(imageCard(imageProps));
    for (const alt of [imageProps.alt, '']) {
      rerender(imageCard({ ...imageProps, alt }));
      const card = screen.getByRole('article', { name: 'Example community' });
      const heading = within(card).getByRole('heading', { name: 'Example community' });
      expect(card).toHaveAttribute('aria-labelledby', heading.id);
      if (alt) {
        expect(within(card).getByRole('img', { name: alt })).toBe(card.querySelector('img'));
      } else {
        expect(within(card).queryByRole('img')).toBeNull();
      }
      expect(card.querySelector('img')).toHaveAttribute('alt', alt);
      await user.tab();
      expect(within(card).getByRole('link', { name: 'Join' })).toHaveFocus();
      await user.tab();
      expect(document.body).toHaveFocus();
    }
  });

  it('adds a contained shrinkable image without changing the band, eyebrow or action recipes (CCM-04)', () => {
    render(imageCard(imageProps));
    const card = screen.getByRole('article', { name: 'Example community' });
    const image = within(card).getByRole('img', { name: imageProps.alt });
    expect(image).toHaveClass('w-auto', 'h-auto', 'min-w-0', 'max-w-full', 'max-h-16', 'shrink', 'object-contain');
    expect(image.parentElement).toHaveClass('max-h-16', 'max-w-[calc(var(--space-24)*2)]');
    expect(card).toHaveClass('bg-surface-1');
    expect(card.firstElementChild).toHaveClass(
      'bg-surface-2',
      'h-[var(--space-24)]',
      'min-[48rem]:h-[calc(var(--space-16)+var(--space-10))]'
    );
    expect(within(card).getByText('Community of makers')).toHaveClass('line-clamp-2', 'wrap-anywhere');
    expect(within(card).getByRole('heading')).toHaveClass('wrap-anywhere');
    expect(within(card).getByRole('link').parentElement).toHaveClass('mt-auto');
  });

  it('composes a redundant square diagnostic image in place of a wordmark (CCM-07)', () => {
    const src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"/%3E';
    render(imageCard({ src, alt: '', width: 64, height: 64 }));
    const card = screen.getByRole('article', { name: 'Example community' });
    const image = card.querySelector('.eg-community-card__mark > img');
    expect(image).toHaveClass('eg-community-card__mark-image');
    expect(image).toHaveAttribute('src', src);
    expect(image).toHaveAttribute('width', '64');
    expect(image).toHaveAttribute('height', '64');
    expect(image).toHaveAttribute('alt', '');
    expect(within(card).queryByRole('img')).toBeNull();
    expect(within(card).getByRole('link', { name: 'Join' })).toHaveAttribute('href', '#join');
  });
});
