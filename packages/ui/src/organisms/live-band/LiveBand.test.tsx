import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../../atoms/button';
import { Countdown } from '../../atoms/countdown';
import { Link } from '../../atoms/link';
import { PhotoFrame } from '../../atoms/photo-frame';
import { ListItem, ListItemBody, ListItemTitle } from '../../molecules/list-item';
import type { LiveBandRowsProps } from './index';
import { LiveBandField, LiveBandList, LiveBandRow, LiveBandRows, LiveBandStreams, LiveBandVod } from './index';

// The negative examples are checked by tsc and never mounted.
const typeExamples = () => {
  // @ts-expect-error Field requires children.
  const field = <LiveBandField />;
  // @ts-expect-error Streams requires children.
  const streams = <LiveBandStreams />;
  // @ts-expect-error Vod requires a destination.
  const vod = <LiveBandVod>Watch</LiveBandVod>;
  // @ts-expect-error Vod requires children.
  const emptyVod = <LiveBandVod href='#vod' />;
  // @ts-expect-error List requires children.
  const list = <LiveBandList />;
  // @ts-expect-error Rows requires children.
  const rows = <LiveBandRows />;
  // @ts-expect-error Row requires one element.
  const row = <LiveBandRow />;
  // @ts-expect-error Field excludes a role override.
  const role = <LiveBandField role='button'>Text</LiveBandField>;
  // @ts-expect-error Streams excludes style.
  const style = <LiveBandStreams style={{ color: 'red' }}>Text</LiveBandStreams>;
  const handler = (
    // @ts-expect-error Vod excludes click handlers.
    <LiveBandVod href='#x' onClick={() => undefined}>
      Text
    </LiveBandVod>
  );
  // @ts-expect-error Rows excludes raw HTML.
  const raw: LiveBandRowsProps = { children: 'Text', dangerouslySetInnerHTML: { __html: 'x' } };
  const vodClass = (
    // @ts-expect-error Vod does not accept a className override.
    <LiveBandVod href='#x' className='mt-2'>
      Text
    </LiveBandVod>
  );
  // @ts-expect-error List has no native attributes.
  const listId = <LiveBandList id='x'>Text</LiveBandList>;
  const rowId = (
    // @ts-expect-error Row has no native attributes.
    <LiveBandRow id='x'>
      <span>Text</span>
    </LiveBandRow>
  );
  // @ts-expect-error Field does not expose a ref.
  const ref = <LiveBandField ref={createRef<HTMLDivElement>()}>Text</LiveBandField>;
  return [field, streams, vod, emptyVod, list, rows, row, role, style, handler, raw, vodClass, listId, rowId, ref];
};
void typeExamples;

describe('LiveBandVod', () => {
  const thumbnail = { src: '/recording-preview.png', alt: 'Workbench view' };

  it('LV-01 preserves the direct children, Material and native attributes without managed props', () => {
    render(
      <LiveBandVod href='#vod' target='_blank' rel='noreferrer' data-owner='host'>
        <h3>Watch the recording</h3>
        <span aria-hidden='true'>Host artwork</span>
      </LiveBandVod>
    );
    const link = screen.getByRole('link', { name: 'Watch the recording' });
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', '#vod');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noreferrer');
    expect(link).toHaveAttribute('data-owner', 'host');
    expect(link).toHaveClass('eg-surface', 'bg-surface-1', 'focus-visible:shadow-focus');
    expect(link.className).not.toContain('forced-colors:');
    expect([...link.children]).toEqual([screen.getByRole('heading'), screen.getByText('Host artwork')]);
  });

  it('LV-02 composes one informative 16:9 image, decorative play and trimmed duration before the supplied body', () => {
    render(
      <LiveBandVod
        href='#vod'
        thumbnail={thumbnail}
        durationText={'  1 hr 23 min \n'}
        title='Recording'
        lang='en'
        dir='rtl'
        data-owner='host'
      >
        <h3>Watch the recording</h3>
      </LiveBandVod>
    );
    const link = screen.getByRole('link', { name: 'Workbench view 1 hr 23 min Watch the recording' });
    const image = within(link).getByRole('img', { name: 'Workbench view' });
    const duration = within(link).getByText('1 hr 23 min');
    expect(duration.textContent).toBe('1 hr 23 min');
    expect(link.firstElementChild).toContainElement(image);
    expect(link.firstElementChild).toContainElement(duration);
    expect(link.lastElementChild).toBe(screen.getByRole('heading'));
    expect(image).toHaveAttribute('src', thumbnail.src);
    expect(image).toHaveClass('object-cover', 'object-center');
    expect(image.closest('figure')).toHaveAttribute('data-ratio', String(16 / 9));
    expect(image.closest('figure')).toHaveAttribute('data-variant', 'default');
    expect(link.querySelectorAll('img, svg')).toHaveLength(2);
    expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(link.querySelector('svg')).toHaveAttribute('focusable', 'false');
    expect(link.querySelector('svg')).toHaveClass('fill-current');
    expect(link).toHaveAttribute('href', '#vod');
    expect(link).toHaveAttribute('title', 'Recording');
    expect(link).toHaveAttribute('lang', 'en');
    expect(link).toHaveAttribute('dir', 'rtl');
    expect(link).toHaveAttribute('data-owner', 'host');
    expect(link).not.toHaveAttribute('thumbnail');
    expect(link).not.toHaveAttribute('durationText');
    expect(link).not.toHaveAttribute('aria-label');
    expect(link).not.toHaveAttribute('aria-live');
  });

  it('LV-02 accepts explicit decorative alt without adding a missing or blank duration', () => {
    render(
      <LiveBandVod href='#vod' thumbnail={{ ...thumbnail, alt: '' }} durationText='   '>
        Watch
      </LiveBandVod>
    );
    const link = screen.getByRole('link', { name: 'Watch' });
    expect(link.querySelector('img')).toHaveAttribute('alt', '');
    expect(within(link).queryByRole('img')).toBeNull();
    expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(link.textContent).toBe('Watch');
    expect(link.lastChild?.nodeValue).toBe('Watch');
    expect(link).not.toHaveAttribute('durationText');
  });

  it.each([
    undefined,
    null,
    '/wrong.png',
    { src: thumbnail.src },
    { src: 123, alt: '' },
    { src: thumbnail.src, alt: 123 },
    { src: '  \n', alt: '' },
    { src: thumbnail.src, alt: '  \n' }
  ])('LV-02 omits absent or invalid thumbnail %j and places duration after the body', (invalid) => {
    render(
      <LiveBandVod href='#vod' thumbnail={invalid as never} durationText=' 30 minutes '>
        <h3>Watch</h3>
      </LiveBandVod>
    );
    const link = screen.getByRole('link', { name: 'Watch 30 minutes' });
    expect(link.children).toHaveLength(2);
    expect(link.firstElementChild).toBe(screen.getByRole('heading'));
    expect(link.lastElementChild).toBe(within(link).getByText('30 minutes'));
    expect(link.querySelector('figure, svg')).toBeNull();
    expect(link).not.toHaveAttribute('thumbnail');
    expect(link).not.toHaveAttribute('durationText');
  });

  it.each([undefined, '', '   ', 42, {}])('LV-02 omits invalid or absent duration %j', (invalid) => {
    render(
      <LiveBandVod href='#vod' durationText={invalid as never}>
        <strong>Watch</strong>
      </LiveBandVod>
    );
    const link = screen.getByRole('link', { name: 'Watch' });
    expect(link.childNodes).toHaveLength(1);
    expect(link).not.toHaveAttribute('durationText');
  });

  it('LV-03 retains the reserved frame, play and full localized text before and after image events', () => {
    const duration = 'Una hora, veintitrés minutos y cuarenta y cinco segundos';
    render(
      <LiveBandVod href='#vod' thumbnail={thumbnail} durationText={duration} lang='es'>
        <h3>Ver la grabación</h3>
      </LiveBandVod>
    );
    const link = screen.getByRole('link', { name: `Workbench view ${duration} Ver la grabación` });
    const image = within(link).getByRole('img', { name: 'Workbench view' });
    const frame = image.closest('figure');
    const play = link.querySelector('svg');
    expect(frame).toHaveAttribute('data-ratio', String(16 / 9));
    expect(play).toHaveAttribute('aria-hidden', 'true');
    fireEvent.load(image);
    fireEvent.error(image);
    expect(screen.getByRole('img', { name: 'Workbench view' }).closest('figure')).toBe(frame);
    expect(link.querySelector('svg')).toBe(play);
    expect(within(link).getByText(duration)).toBeVisible();
    expect(link).toHaveAttribute('href', '#vod');
  });

  describe('Pulso archive', () => {
    const register = 'data-eg-register';
    const pulso = '[:root[data-eg-register=pulso]_&]';
    let previous: string | null;

    beforeEach(() => {
      previous = document.documentElement.getAttribute(register);
      document.documentElement.setAttribute(register, 'pulso');
    });

    afterEach(() => {
      if (previous === null) {
        document.documentElement.removeAttribute(register);
      } else {
        document.documentElement.setAttribute(register, previous);
      }
    });

    function renderArchive() {
      render(
        <LiveBandVod href='#vod' thumbnail={thumbnail} durationText='30 minutes'>
          <h3>Build a better workbench</h3>
          <time dateTime='2026-01-01'>January 1, 2026</time>
        </LiveBandVod>
      );
      return screen.getByRole('link', { name: /Build a better workbench/ });
    }

    it('LV3-01 opts the whole link out of frame paint without suppressing keyboard focus', () => {
      const link = renderArchive();
      expect(link).toHaveAttribute('href', '#vod');
      expect(link).toHaveClass('focus-visible:shadow-focus', 'forced-colors:focus-visible:outline-[color:Highlight]');
      expect(link).toHaveClass(
        `${pulso}:bg-transparent`,
        `${pulso}:bg-none`,
        `${pulso}:border-0`,
        '[:root[data-eg-register=pulso]_&:not(:focus-visible)]:[box-shadow:none]'
      );
    });

    it('LV3-02 boxes the thumbnail and play in a Pulso-only raised Surface', () => {
      const link = renderArchive();
      const image = within(link).getByRole('img', { name: thumbnail.alt });
      const frame = image.closest('figure')?.parentElement;
      expect(frame).toContainElement(link.querySelector('svg'));
      expect(frame).toHaveClass(
        'contents',
        'eg-surface',
        'bg-surface-1',
        'bg-[image:var(--gradient-sheen)]',
        'shadow-[var(--shadow-edge),var(--shadow-elev-1)]',
        'rounded-xl',
        'p-0',
        `${pulso}:block`,
        `${pulso}:border-alpha-red-22`
      );
    });

    it('LV3-03 supplies the gap before bare title and date children outside the media', () => {
      const link = renderArchive();
      const media = link.firstElementChild;
      const title = within(link).getByRole('heading', { name: 'Build a better workbench' });
      const date = within(link).getByText('January 1, 2026');
      expect([...link.children]).toEqual([media, title, date]);
      expect(media).toContainElement(within(link).getByText('30 minutes'));
      expect(media).toHaveClass(`${pulso}:mb-3.5`);
      expect(date).toHaveAttribute('datetime', '2026-01-01');
    });

    it('LV3-03 does not frame or space caller children when no thumbnail is usable', () => {
      render(
        <LiveBandVod href='#vod' thumbnail={{ ...thumbnail, src: ' ' }} durationText='30 minutes'>
          <h3>Watch the recording</h3>
        </LiveBandVod>
      );
      const link = screen.getByRole('link', { name: 'Watch the recording 30 minutes' });
      expect([...link.children]).toEqual([within(link).getByRole('heading'), within(link).getByText('30 minutes')]);
      expect(link).not.toContainElement(link.querySelector('figure, svg'));
      expect([...link.children].every((child) => !child.classList.contains(`${pulso}:mb-3.5`))).toBe(true);
      expect(link).toHaveClass(`${pulso}:bg-transparent`, `${pulso}:border-0`);
    });
  });

  it('LV3-04 retains the Grafito root and media layout utilities without unscoped Pulso resets', () => {
    render(
      <div data-eg-register='pulso'>
        <LiveBandVod href='#vod' thumbnail={thumbnail}>
          <h3>Watch the recording</h3>
        </LiveBandVod>
      </div>
    );
    expect(document.documentElement).not.toHaveAttribute('data-eg-register');
    const link = screen.getByRole('link', { name: 'Workbench view Watch the recording' });
    const media = link.firstElementChild;
    const play = link.querySelector('svg')?.parentElement;
    expect(link).toHaveClass(
      'eg-surface',
      'block',
      'min-w-0',
      'bg-surface-1',
      'bg-[image:var(--gradient-sheen)]',
      'border',
      'border-border-hairline',
      'shadow-[var(--shadow-edge),var(--shadow-elev-1)]',
      'rounded-xl',
      'p-0',
      'focus-visible:shadow-focus'
    );
    expect(link).not.toHaveClass('bg-transparent', 'bg-none', 'border-0', '[box-shadow:none]');
    expect(media).toHaveClass('@container', 'isolate');
    expect(media).not.toHaveClass('mb-3.5');
    expect(media?.firstElementChild?.firstElementChild).toHaveClass(
      'relative',
      'col-start-1',
      'row-start-2',
      'row-end-4',
      'min-w-0'
    );
    expect(play).toHaveClass('pointer-events-none', 'absolute', 'inset-0', 'm-auto', 'size-10');
    expect(media?.nextElementSibling).toBe(within(link).getByRole('heading'));
  });

  it('LV-04 keeps one sequential focus stop and one native navigation per Enter or media click', async () => {
    const user = userEvent.setup();
    const start = window.location.href;
    render(
      <>
        <a href='#before'>Before</a>
        <LiveBandVod href='#vod-recording' thumbnail={thumbnail}>
          <h3>Watch</h3>
        </LiveBandVod>
        <a href='#archive'>Archive</a>
        <div id='vod-recording'>Local destination</div>
      </>
    );
    const link = screen.getByRole('link', { name: 'Workbench view Watch' });
    const activation = vi.fn();
    link.addEventListener('click', activation);
    expect(link.querySelector('a, button, [tabindex], [role="button"], video')).toBeNull();
    expect(link.querySelector('[class*="eg-live-band__"]')).toBeNull();
    expect(link).toHaveClass('focus-visible:shadow-focus', 'forced-colors:focus-visible:outline-[color:Highlight]');
    try {
      await user.tab();
      expect(screen.getByRole('link', { name: 'Before' })).toHaveFocus();
      await user.tab();
      expect(link).toHaveFocus();
      await user.keyboard('{Enter}');
      await waitFor(() => expect(window.location.hash).toBe('#vod-recording'));
      expect(activation).toHaveBeenCalledTimes(1);
      await user.tab();
      expect(screen.getByRole('link', { name: 'Archive' })).toHaveFocus();
      await user.tab({ shift: true });
      expect(link).toHaveFocus();

      window.history.replaceState(null, '', start);
      await user.click(within(link).getByRole('img', { name: 'Workbench view' }));
      await waitFor(() => expect(window.location.hash).toBe('#vod-recording'));
      expect(activation).toHaveBeenCalledTimes(2);
    } finally {
      window.history.replaceState(null, '', start);
    }
  });
});

describe('LiveBand', () => {
  it('LB-01/03 preserves ordered independent links and semantic rows', () => {
    const { container } = render(
      <section aria-label='Live'>
        <LiveBandField id='field' data-owner='host' className='mt-4 mt-6'>
          <p>Upcoming</p>
        </LiveBandField>
        <LiveBandStreams id='streams'>
          <LiveBandVod href='#vod'>
            <span>Recording</span>
            <span aria-hidden='true'>Play</span>
            <time dateTime='2026-01-01'>January 1</time>
            <span>30 minutes</span>
          </LiveBandVod>
          <LiveBandList>
            <h2>Past streams</h2>
            <LiveBandRows data-rows='yes'>
              <LiveBandRow>
                <ListItem variant='editorial-divided' asChild={true}>
                  <a href='#row'>
                    <ListItemBody>
                      <ListItemTitle>First stream</ListItemTitle>
                      <time dateTime='2026-01-02'>January 2</time>
                      <span>40 minutes</span>
                    </ListItemBody>
                  </a>
                </ListItem>
              </LiveBandRow>
            </LiveBandRows>
            <a href='#archive'>Archive</a>
          </LiveBandList>
        </LiveBandStreams>
      </section>
    );
    const field = container.querySelector('#field');
    expect(field).toHaveClass(
      'eg-live-band',
      'static',
      'mt-6',
      'grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]',
      '[@media(width<=860px)]:grid-cols-1'
    );
    expect(field).not.toHaveClass('mt-4');
    expect(field).toHaveAttribute('data-owner', 'host');
    expect(container.querySelector('#streams')).toHaveClass(
      'grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]',
      '[@media(width<=1080px)]:grid-cols-1'
    );
    const list = screen.getByRole('list');
    expect(list).toHaveAttribute('data-rows', 'yes');
    expect(list).toHaveClass('m-0', 'p-0', 'list-none');
    expect(within(list).getByRole('listitem').firstElementChild).toHaveAttribute('href', '#row');
    expect(list).not.toContainElement(screen.getByRole('link', { name: 'Archive' }));
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['#vod', '#row', '#archive']);
    expect(container.querySelector('a a, a button')).toBeNull();
    expect(container.querySelector('[class*="eg-live-band__"]')).toBeNull();
    expect(screen.getAllByRole('region')).toHaveLength(1);
  });
  it('LB-04/05/06 assigns approved layout and material classes without legacy parts', () => {
    const { container } = render(
      <>
        <LiveBandField id='f'>
          <span>Field</span>
        </LiveBandField>
        <LiveBandStreams id='s'>
          <LiveBandVod href='#vod'>
            <div className='relative aspect-16/9 overflow-hidden rounded-lg bg-surface-0 shadow-well'>
              <span>Featured</span>
              <span className='bg-surface-1 text-fg-default rounded-sm px-2 py-1 font-display text-meta'>
                30 minutes
              </span>
              <span
                aria-hidden='true'
                className='bg-action-primary-solid-bg text-action-primary-solid-fg rounded-full size-16'
              >
                Play
              </span>
              <span>Recording title</span>
            </div>
            <time dateTime='2026-01-01'>January 1</time>
          </LiveBandVod>
          <LiveBandList>
            <LiveBandRows>
              <LiveBandRow>
                <span>Row</span>
              </LiveBandRow>
            </LiveBandRows>
          </LiveBandList>
        </LiveBandStreams>
      </>
    );
    expect(container.querySelector('#f')).toHaveClass(
      'static',
      'grid',
      'min-w-0',
      'items-center',
      'gap-10',
      'grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]',
      '[@media(width<=860px)]:grid-cols-1'
    );
    expect(container.querySelector('#s')).toHaveClass(
      'grid',
      'min-w-0',
      'items-start',
      'gap-7',
      'grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]',
      '[@media(width<=1080px)]:grid-cols-1'
    );
    const vod = screen.getByRole('link', { name: /Featured\s*30 minutes\s*Recording title\s*January 1/ });
    expect(vod).toHaveClass(
      'eg-surface',
      'bg-surface-1',
      'border-border-hairline',
      'shadow-[var(--shadow-edge),var(--shadow-elev-1)]',
      'p-0',
      'focus-visible:outline-none',
      'focus-visible:shadow-focus'
    );
    expect(vod.firstElementChild).toHaveClass(
      'relative',
      'aspect-16/9',
      'overflow-hidden',
      'rounded-lg',
      'bg-surface-0',
      'shadow-well'
    );
    expect(screen.getByText('30 minutes')).toHaveClass(
      'bg-surface-1',
      'text-fg-default',
      'rounded-sm',
      'px-2',
      'py-1',
      'font-display',
      'text-meta'
    );
    expect(screen.getByText('Play')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Play')).toHaveClass(
      'bg-action-primary-solid-bg',
      'text-action-primary-solid-fg',
      'rounded-full',
      'size-16'
    );
    expect(within(vod).queryByRole('button')).toBeNull();
    expect(screen.getByRole('list')).toHaveClass('m-0', 'p-0', 'list-none');
    expect(container.querySelectorAll('.eg-live-band')).toHaveLength(1);
    expect(container.querySelector('[class*="eg-live-band__"]')).toBeNull();
  });
  it('LB-01/02/04 composes the named timer, CTA and framed image in order', () => {
    const { container } = render(
      <LiveBandField>
        <div>
          <h2>Next event</h2>
          <Countdown deadline={4102444800000} deadlineText='January 1, 2100 UTC' label='Countdown' />
          <Button variant='dark' asChild={true}>
            <Link href='#event'>Join event</Link>
          </Button>
        </div>
        <PhotoFrame src='/photo.png' alt='Studio setup' variant='framed' ratio='landscape' />
      </LiveBandField>
    );
    const field = container.querySelector('.eg-live-band');
    const timer = screen.getByRole('timer', { name: 'Countdown' });
    const cta = screen.getByRole('link', { name: 'Join event' });
    const image = screen.getByRole('img', { name: 'Studio setup' });
    expect(field?.children).toHaveLength(2);
    expect(field?.firstElementChild).toContainElement(timer);
    expect(field?.firstElementChild).toContainElement(cta);
    expect(field?.lastElementChild).toContainElement(image);
    expect(timer).toHaveAttribute('aria-live', 'off');
    expect(screen.getByText('January 1, 2100 UTC')).toHaveAttribute('datetime', '2100-01-01T00:00:00.000Z');
    expect(image.closest('figure')?.firstElementChild).toHaveClass(
      'rotate-[calc(var(--tilt-max)/3)]',
      'motion-reduce:rotate-none',
      'motion-reduce:transform-none',
      'motion-reduce:transition-none'
    );
    expect(image).toHaveAttribute('src', '/photo.png');
    expect(container.querySelector('[class*="eg-live-band__pix"]')).toBeNull();
  });
  it('LB-03 native keyboard order visits only CTA, VOD, rows and archive', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <>
        <LiveBandField>
          <Button variant='dark' asChild={true}>
            <Link href='#cta'>Join</Link>
          </Button>
        </LiveBandField>
        <LiveBandStreams>
          <LiveBandVod href='#vod'>
            <span>Recording </span>
            <span aria-hidden='true'>Play</span>
            <span>30 minutes</span>
          </LiveBandVod>
          <LiveBandList>
            <h2>Past</h2>
            <LiveBandRows>
              {['First', 'Second'].map((name) => (
                <LiveBandRow key={name}>
                  <ListItem variant='editorial-divided' asChild={true}>
                    <Link href={`#${name}`}>{name}</Link>
                  </ListItem>
                </LiveBandRow>
              ))}
            </LiveBandRows>
            <Link href='#archive'>Archive</Link>
          </LiveBandList>
        </LiveBandStreams>
      </>
    );
    for (const name of ['Join', 'Recording30 minutes', 'First', 'Second', 'Archive']) {
      await user.tab();
      expect(screen.getByRole('link', { name })).toHaveFocus();
    }
    await user.tab();
    expect(document.body).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole('link', { name: 'Archive' })).toHaveFocus();
    expect(container.querySelector('a a, a button')).toBeNull();
  });
  it('LB-07 forwards native attributes and rejects protected untyped props for every part', () => {
    const onClick = vi.fn();
    const ref = createRef<HTMLElement>();
    const unsafe = {
      role: 'button',
      style: { color: 'red' },
      dangerouslySetInnerHTML: { __html: 'bad' },
      tabIndex: 0,
      contentEditable: true,
      accessKey: 'z',
      'aria-hidden': true,
      'aria-live': 'assertive',
      'aria-pressed': true,
      'aria-selected': true,
      'aria-disabled': true,
      onClick,
      ref
    };
    const { container } = render(
      <>
        <LiveBandField {...unsafe} id='field-native' title='field title' data-owner='field' className='mt-2 mt-4'>
          Field
        </LiveBandField>
        <LiveBandStreams
          {...unsafe}
          id='streams-native'
          title='streams title'
          data-owner='streams'
          className='w-full w-auto'
        >
          Streams
        </LiveBandStreams>
        <LiveBandVod
          {...unsafe}
          id='vod-native'
          title='vod title'
          data-owner='vod'
          href='#vod'
          {...{ className: 'mt-9' }}
        >
          Vod
        </LiveBandVod>
        <LiveBandList {...unsafe} {...{ id: 'list-native', className: 'mt-9' }}>
          <LiveBandRows {...unsafe} id='rows-native' title='rows title' data-owner='rows' className='mt-2 mt-4'>
            <LiveBandRow {...unsafe} {...{ id: 'row-native', className: 'mt-9' }}>
              <span>Row</span>
            </LiveBandRow>
          </LiveBandRows>
        </LiveBandList>
      </>
    );
    const field = container.querySelector('#field-native');
    const streams = container.querySelector('#streams-native');
    const vod = container.querySelector('#vod-native');
    const rows = container.querySelector('#rows-native');
    const row = screen.getByRole('listitem');
    const list = rows?.parentElement;
    for (const [node, owner] of [
      [field, 'field'],
      [streams, 'streams'],
      [vod, 'vod'],
      [rows, 'rows']
    ] as const) {
      expect(node).toHaveAttribute('title', `${owner} title`);
      expect(node).toHaveAttribute('data-owner', owner);
    }
    for (const node of [field, streams, vod, rows, row, list]) {
      for (const attr of [
        'role',
        'style',
        'tabindex',
        'contenteditable',
        'accesskey',
        'aria-hidden',
        'aria-live',
        'aria-pressed',
        'aria-selected',
        'aria-disabled'
      ]) {
        expect(node).not.toHaveAttribute(attr);
      }
      if (node) {
        fireEvent.click(node);
      }
    }
    expect(onClick).not.toHaveBeenCalled();
    expect(ref.current).toBeNull();
    expect(field).toHaveClass('mt-4');
    expect(field).not.toHaveClass('mt-2');
    expect(streams).toHaveClass('w-auto');
    expect(streams).not.toHaveClass('w-full');
    expect(rows).toHaveClass('mt-4');
    expect(rows).not.toHaveClass('mt-2');
    expect(vod).not.toHaveClass('mt-9');
    expect(row).not.toHaveAttribute('id');
    expect(list).not.toHaveAttribute('id');
    expect(container).not.toHaveTextContent('bad');
  });
  it('LB-01 omits empty rows and keeps heading and archive', () => {
    for (const children of [[], null, false, [null, false]]) {
      const { unmount } = render(
        <LiveBandList>
          <h2>Past streams</h2>
          <LiveBandRows>{children}</LiveBandRows>
          <a href='#archive'>Archive</a>
        </LiveBandList>
      );
      expect(screen.queryByRole('list')).toBeNull();
      expect(screen.getByRole('heading', { name: 'Past streams' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Archive' })).toBeInTheDocument();
      unmount();
    }
  });
  it('LB-02 composes delivered quiet timer states', () => {
    const { rerender } = render(
      <LiveBandField>
        <Countdown deadline={4102444800000} deadlineText='January 1, 2100 UTC' label='Next event' />
      </LiveBandField>
    );
    expect(screen.getByRole('timer', { name: 'Next event' })).toHaveAttribute('aria-live', 'off');
    expect(screen.getByText('January 1, 2100 UTC').tagName).toBe('TIME');
    rerender(
      <LiveBandField>
        <Countdown deadline={0} deadlineText='January 1, 1970 UTC' label='Next event' />
      </LiveBandField>
    );
    expect(screen.getByText('Time reached')).toBeInTheDocument();
    rerender(
      <LiveBandField>
        <Countdown deadline={Number.NaN} deadlineText='Unknown' label='Next event' />
      </LiveBandField>
    );
    expect(screen.getByText('Time unavailable')).toBeInTheDocument();
  });
  it('LB-06/07 protects semantics at untyped boundaries and retains focus recipe', () => {
    const unsafe = {
      role: 'button',
      style: { color: 'red' },
      dangerouslySetInnerHTML: { __html: 'bad' },
      tabIndex: 0,
      onClick: vi.fn()
    };
    const { container } = render(
      <>
        <LiveBandField {...unsafe}>
          <span>Field</span>
        </LiveBandField>
        <LiveBandStreams {...unsafe}>
          <span>Streams</span>
        </LiveBandStreams>
        <LiveBandVod {...unsafe} href='#vod'>
          Watch
        </LiveBandVod>
        <LiveBandRows {...unsafe}>
          <LiveBandRow>
            <span>Row</span>
          </LiveBandRow>
        </LiveBandRows>
      </>
    );
    for (const node of [
      screen.getByText('Field').parentElement,
      screen.getByText('Streams').parentElement,
      screen.getByRole('link', { name: 'Watch' }),
      screen.getByRole('list')
    ]) {
      expect(node).not.toHaveAttribute('role');
      expect(node).not.toHaveAttribute('style');
      expect(node).not.toHaveAttribute('tabindex');
    }
    expect(screen.getByRole('link', { name: 'Watch' })).toHaveClass(
      'focus-visible:outline-none',
      'focus-visible:shadow-focus'
    );
    expect(container).not.toHaveTextContent('bad');
  });
});
