import { act, fireEvent, render } from '@testing-library/react';
import { cloneElement, StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { compile } from 'tailwindcss';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createParticleStreaks } from '../ambient-background/particleStreaks';
import { Isotipo3D } from '../atoms/isotipo3d';
import { isotipoCreateScene, isotipoPose } from '../atoms/isotipo3d/isotipoScene';
import { HomeTemplate } from './HomeTemplate';
import { HomeTemplateAnchor } from './HomeTemplateAnchor';
import type { HomeTemplateProps, HomeTemplateZone } from './types';

const ambient = vi.hoisted(() => ({
  ready: vi.fn(() => true),
  set: vi.fn(),
  setDirections: vi.fn(),
  resize: vi.fn(() => true),
  start: vi.fn(),
  stop: vi.fn(),
  renderOnce: vi.fn(),
  dispose: vi.fn()
}));
vi.mock('../ambient-background/particleStreaks', async (original) => ({
  ...(await original<typeof import('../ambient-background/particleStreaks')>()),
  createParticleStreaks: vi.fn(() => ambient)
}));
vi.mock('../atoms/isotipo3d/isotipoScene', async (original) => ({
  ...(await original<typeof import('../atoms/isotipo3d/isotipoScene')>()),
  isotipoCreateScene: vi.fn()
}));

type Scene = Awaited<ReturnType<typeof isotipoCreateScene>>;
const scene = () => ({ resize: vi.fn(), render: vi.fn(), dispose: vi.fn() }) as unknown as Scene;
const table: HomeTemplateZone[] = [{ id: 'a' }, { id: 'b', isotipo: true, scene: 'hero' }, { id: 'c' }];
const page = (zones: HomeTemplateZone[] = table) => (
  <HomeTemplate zoneTable={zones}>
    <section data-zone='a'>Content A</section>
    <section data-zone='b'>
      <HomeTemplateAnchor zone='b'>Fallback</HomeTemplateAnchor>
    </section>
    <section data-zone='c'>Content C</section>
  </HomeTemplate>
);
const tokens: Record<string, string> = {
  '--logo-red': '#123',
  '--logo-red-shade': '#123456',
  '--color-primitive-red-neon': '#abc',
  '--color-primitive-red-light': '#abcdef'
};
const ambientTokens: Record<string, string> = {
  '--color-ambient-bg': '#000',
  '--color-ambient-glow': '#b40a1e',
  '--color-ambient-line': '#950e20',
  '--color-ambient-line-glow': '#4d000d',
  '--color-ambient-square': '#e6001a',
  '--color-ambient-square-glow': '#f24'
};
const tokenOverrides = new Map<string, () => string>();
const registerHost = (register?: string, nested = false) => {
  const host = document.implementation.createHTMLDocument();
  // The detached preview uses this fixture's mocked browser services but has its own document element.
  Object.defineProperty(host, 'defaultView', { value: window });
  const container = host.body.appendChild(host.createElement('div'));
  if (register !== undefined) {
    host.documentElement.setAttribute('data-eg-register', register);
  }
  if (nested) {
    container.setAttribute('data-eg-register', 'pulso');
  }
  return { container };
};
let valid = true;
let webgl = true;
beforeEach(() => {
  vi.clearAllMocks();
  tokenOverrides.clear();
  vi.mocked(createParticleStreaks).mockReturnValue(ambient);
  valid = true;
  webgl = true;
  vi.stubGlobal('innerHeight', 900);
  vi.stubGlobal('innerWidth', 1000);
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 2700 });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const id = this.getAttribute('data-zone');
    const top = (id === 'a' ? 0 : id === 'b' ? 1 : 2) * 900;
    return { top, left: 0, right: 1000, bottom: top + 900, width: 1000, height: 900, x: 0, y: top, toJSON: () => ({}) };
  });
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {
        /* No layout observer. */
      }
      disconnect() {
        /* No resources. */
      }
    }
  );
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => (webgl ? {} : null) as never);
  const original = window.getComputedStyle;
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = original(element, pseudo);
    if (element.matches('.eg-home-template, .eg-isotipo-3d')) {
      const get = style.getPropertyValue.bind(style);
      vi.spyOn(style, 'getPropertyValue').mockImplementation((name) => {
        const color = tokens[name];
        const fallback = color === undefined ? (ambientTokens[name] ?? get(name)) : valid ? color : 'invalid';
        return tokenOverrides.get(name)?.() ?? fallback;
      });
    }
    return style;
  });
  vi.mocked(isotipoCreateScene).mockImplementation(async () => scene());
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const startups = [
  { layer: 'ambient color', token: '--color-ambient-bg', create: createParticleStreaks },
  { layer: 'isotipo palette', token: '--logo-red-shade', create: isotipoCreateScene }
];
const nextFrame = () => act(() => vi.advanceTimersToNextFrame());

it.each(startups.flatMap((startup) => (['frame', 'load'] as const).map((trigger) => ({ ...startup, trigger }))))(
  'recovers $layer startup on $trigger without creating twice',
  async ({ token, create, trigger }) => {
    vi.useFakeTimers();
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
    const read = vi.fn(() => 'var(--not-ready)');
    tokenOverrides.set(token, read);
    const view = render(page());
    expect(create).not.toHaveBeenCalled();
    expect(read).toHaveBeenCalledOnce();
    expect(console.warn).not.toHaveBeenCalled();

    if (trigger === 'load') {
      nextFrame();
      expect(read).toHaveBeenCalledTimes(2);
      expect(create).not.toHaveBeenCalled();
      expect(console.warn).not.toHaveBeenCalled();
    }
    read.mockReturnValue('#f24');
    if (trigger === 'frame') {
      nextFrame();
    } else {
      fireEvent.load(window);
    }
    await act(async () => {
      /* Resolve any asynchronous scene creation. */
    });
    fireEvent.load(window);
    nextFrame();
    expect(create).toHaveBeenCalledOnce();
    expect(read).toHaveBeenCalledTimes(trigger === 'frame' ? 2 : 3);
    expect(ambient.start).toHaveBeenCalledOnce();
    expect(view.getByText('Content A')).toBeVisible();
    expect(console.warn).not.toHaveBeenCalled();
  }
);

it.each(startups)(
  'warns once for unreadable $layer after both retries, even in production',
  ({ layer, token, create }) => {
    vi.useFakeTimers();
    vi.stubEnv('NODE_ENV', 'production');
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
    const read = vi.fn(() => '#ff003680');
    tokenOverrides.set(token, read);
    const view = render(page());

    // A load that precedes the scheduled frame does not consume that frame's attempt.
    fireEvent.load(window);
    expect(read).toHaveBeenCalledTimes(2);
    expect(console.warn).not.toHaveBeenCalled();
    nextFrame();
    fireEvent.load(window);
    nextFrame();
    expect(read).toHaveBeenCalledTimes(3);
    expect(create).not.toHaveBeenCalled();
    expect(view.getByText('Fallback')).toBeVisible();
    expect(console.warn).toHaveBeenCalledExactlyOnceWith(
      `HomeTemplate: ${layer} tokens are unreadable (expected 3- or 6-digit hex).`
    );
  }
);

it.each(startups)('cancels the frame and load retry for $layer on unmount', ({ token, create }) => {
  vi.useFakeTimers();
  vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
  const read = vi.fn(() => '');
  tokenOverrides.set(token, read);
  const add = vi.spyOn(window, 'addEventListener');
  const remove = vi.spyOn(window, 'removeEventListener');
  const request = vi.spyOn(window, 'requestAnimationFrame');
  const cancel = vi.spyOn(window, 'cancelAnimationFrame');
  const view = render(page());
  const listeners = add.mock.calls.filter(([name]) => name === 'load').map(([, listener]) => listener);
  expect(listeners).toHaveLength(2); // Geometry and the pending token read.
  expect(request).toHaveBeenCalledOnce();
  const id = request.mock.results[0]?.value;
  const stale = request.mock.calls[0]?.[0];

  view.unmount();
  expect(cancel).toHaveBeenCalledWith(id);
  for (const listener of listeners) {
    expect(remove).toHaveBeenCalledWith('load', listener);
  }
  read.mockReturnValue('#f24');
  fireEvent.load(window);
  nextFrame();
  act(() => stale?.(16));
  expect(read).toHaveBeenCalledOnce();
  expect(create).not.toHaveBeenCalled();
  expect(console.warn).not.toHaveBeenCalled();
});

it('reports ambient engine construction failure without retrying construction or hiding content', () => {
  const cause = new Error('2D context construction');
  vi.mocked(createParticleStreaks).mockImplementationOnce(() => {
    throw cause;
  });
  const view = render(page());
  fireEvent.load(window);
  expect(createParticleStreaks).toHaveBeenCalledOnce();
  expect(ambient.start).not.toHaveBeenCalled();
  expect(view.getByText('Content A')).toBeVisible();
  expect(console.warn).toHaveBeenCalledExactlyOnceWith('HomeTemplate: ambient engine construction failed.', cause);
});

it.each([
  ['default', undefined, false],
  ['unknown register', 'future', false],
  ['nested register', undefined, true]
] as const)(
  'ISO7-03 keeps the original scene arguments, opacity and fallback (%s)',
  async (_label, register, nested) => {
    const created = scene();
    vi.mocked(isotipoCreateScene).mockResolvedValue(created);
    const view = render(page(), registerHost(register, nested));
    await act(async () => {
      /* Flush initialization. */
    });
    const canvas = view.container.querySelectorAll('canvas')[1];
    expect(isotipoCreateScene).toHaveBeenCalledOnce();
    expect(isotipoCreateScene).toHaveBeenCalledWith(
      canvas,
      { light: '#123', shade: '#123456', neon: '#abc', redLight: '#abcdef' },
      expect.any(AbortSignal)
    );
    expect(canvas?.style.getPropertyValue('--eg-home-isotipo-opacity')).toBe('0');
    expect(view.getByText('Fallback')).toBeVisible();
    expect(created.render).not.toHaveBeenCalled();
    view.unmount();
    expect(created.dispose).toHaveBeenCalledOnce();
  }
);

it('preserves ambient-only behavior and rejects invalid colors or unavailable WebGL', async () => {
  const view = render(page(table.map(({ id }) => ({ id }))));
  await act(async () => {
    /* Flush initialization. */
  });
  expect(isotipoCreateScene).not.toHaveBeenCalled();
  expect(ambient.start).toHaveBeenCalled();
  valid = false;
  view.rerender(page([...table]));
  await act(async () => {
    /* Flush initialization. */
  });
  expect(isotipoCreateScene).not.toHaveBeenCalled();
  valid = true;
  webgl = false;
  view.rerender(page([...table]));
  await act(async () => {
    /* Flush initialization. */
  });
  expect(isotipoCreateScene).not.toHaveBeenCalled();
});

it('reports scene construction rejection once without disturbing ambient or fallback', async () => {
  const cause = new Error('creation');
  vi.mocked(isotipoCreateScene).mockRejectedValue(cause);
  const view = render(page());
  await act(async () => {
    /* Flush initialization. */
  });
  expect(isotipoCreateScene).toHaveBeenCalledOnce();
  expect(ambient.start).toHaveBeenCalled();
  expect(view.getByText('Content A')).toBeVisible();
  expect(view.getByText('Fallback')).toBeVisible();
  expect(view.container.querySelectorAll('canvas')[1]?.style.getPropertyValue('--eg-home-isotipo-opacity')).toBe('0');
  fireEvent.load(window);
  expect(console.warn).toHaveBeenCalledExactlyOnceWith('HomeTemplate: isotipo scene construction failed.', cause);
});

it('disposes on context loss without affecting ambient', async () => {
  const created = scene();
  vi.mocked(isotipoCreateScene).mockResolvedValue(created);
  const view = render(page());
  await act(async () => {
    /* Flush initialization. */
  });
  const canvas = view.container.querySelectorAll('canvas')[1] as HTMLCanvasElement;
  fireEvent(canvas, new Event('webglcontextlost', { cancelable: true }));
  expect(created.dispose).toHaveBeenCalledOnce();
  expect(ambient.start).toHaveBeenCalled();
  expect(canvas.style.getPropertyValue('--eg-home-isotipo-opacity')).toBe('0');
  view.unmount();
  expect(created.dispose).toHaveBeenCalledOnce();
});

it('disposes a scene resolved after unmount', async () => {
  const created = scene();
  let resolve!: (value: Scene) => void;
  vi.mocked(isotipoCreateScene).mockReturnValue(
    new Promise((done) => {
      resolve = done;
    })
  );
  const view = render(page());
  expect(isotipoCreateScene).toHaveBeenCalledOnce();
  const signal = vi.mocked(isotipoCreateScene).mock.calls[0]?.[2];
  view.unmount();
  expect(signal?.aborted).toBe(true);
  await act(async () => {
    resolve(created);
  });
  expect(created.dispose).toHaveBeenCalledOnce();
});

const travelTable: HomeTemplateZone[] = [
  { id: 'a', isotipo: true, scene: 'chapter' },
  { id: 'b', isotipo: true, scene: 'outro' },
  { id: 'c' }
];
type PlacementProps = Pick<HomeTemplateProps, 'isotipoPlacement' | 'onZoneChange'>;
const travelPage = (zones = travelTable, missing = false, props: PlacementProps = {}) => (
  <HomeTemplate zoneTable={zones} {...props}>
    <section data-zone='a'>
      <HomeTemplateAnchor zone='a'>A fallback</HomeTemplateAnchor>
    </section>
    <section data-zone='b'>{!missing && <HomeTemplateAnchor zone='b'>B fallback</HomeTemplateAnchor>}</section>
    <section data-zone='c'>C</section>
  </HomeTemplate>
);
const travelFixture = (initiallyReduced = false) => {
  vi.useFakeTimers();
  let scroll = 0;
  let hidden = false;
  let reduced = initiallyReduced;
  const motion = new EventTarget();
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scroll });
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) =>
      query === '(prefers-reduced-motion: reduce)'
        ? {
            get matches() {
              return reduced;
            },
            addEventListener: motion.addEventListener.bind(motion),
            removeEventListener: motion.removeEventListener.bind(motion)
          }
        : { matches: initiallyReduced, addEventListener: vi.fn(), removeEventListener: vi.fn() }
    )
  );
  vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
    const anchor = this.classList.contains('eg-home-template-anchor');
    const id = anchor ? this.closest('[data-zone]')?.getAttribute('data-zone') : this.getAttribute('data-zone');
    const top = anchor ? 100 : (id === 'a' ? 0 : id === 'b' ? 900 : 1800) - scroll;
    const left = anchor && id === 'b' ? 500 : 100;
    const width = anchor ? 200 : 1000;
    const height = anchor ? 200 : 900;
    return { top, left, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) };
  });
  const tick = () =>
    act(() => {
      vi.advanceTimersByTime(20);
    });
  const queueScroll = (value: number) => {
    scroll = value;
    fireEvent.scroll(window);
  };
  return {
    tick,
    queueScroll,
    nextFrame: () =>
      act(() => {
        vi.advanceTimersToNextFrame();
      }),
    scrollTo: (value: number) => {
      queueScroll(value);
      tick();
    },
    reduceMotion: (value: boolean) =>
      act(() => {
        reduced = value;
        motion.dispatchEvent(new Event('change'));
      }),
    visibility: (value: boolean) => {
      hidden = value;
      fireEvent(document, new Event('visibilitychange'));
    }
  };
};

it('paints a Pulso-only radial light behind the measured mark without filtering either canvas', async () => {
  const fixture = travelFixture();
  const view = render(travelPage(), registerHost('pulso'));
  await act(async () => {
    /* Resolve the scene. */
  });
  fixture.tick();

  const [ambientCanvas, projected] = view.container.querySelectorAll('canvas');
  expect.soft(ambientCanvas?.className).not.toMatch(/filter:|drop-shadow/);
  expect.soft(projected?.className).not.toMatch(/filter:|drop-shadow/);
  const layer = view.container.querySelector('svg');
  const light = layer?.querySelector('foreignObject');
  expect(layer).toHaveAttribute('aria-hidden', 'true');
  expect(layer).toHaveAttribute('focusable', 'false');
  expect(layer).toHaveClass('pointer-events-none');
  expect(projected).toHaveClass('z-[1]');
  expect(layer?.parentElement).toHaveClass('z-0');
  expect(view.getByText('A fallback')).toHaveAttribute('data-state', 'painted');
  expect(light).toHaveAttribute('x', '100');
  expect(light).toHaveAttribute('y', '100');
  expect(light).toHaveAttribute('width', '200');
  expect(light).toHaveAttribute('height', '200');
  expect(light).toHaveAttribute('opacity', projected?.style.getPropertyValue('--eg-home-isotipo-opacity'));
  expect(light).not.toHaveAttribute('opacity', '0');
  expect(view.container.querySelectorAll('canvas')).toHaveLength(2);

  const css = (await compile('@tailwind utilities;')).build([
    ...(layer?.classList ?? []),
    ...(light?.firstElementChild?.classList ?? [])
  ]);
  expect(css).toContain('radial-gradient(');
  expect(css).toContain('--tw-gradient-position: closest-side');
  expect(css).toMatch(/var\(--color-alpha-red-22,\s*transparent\)/);
  expect(css).toContain(':root[data-eg-register=pulso]');
  expect(css).toContain('forced-colors: active');
  expect(css).toContain('prefers-reduced-transparency:reduce');
  expect(css).not.toMatch(/\bfilter:/);

  fixture.scrollTo(337.5);
  fixture.tick();
  expect(light).toHaveAttribute('x', '300');
  expect(light).toHaveAttribute('width', '200');
});

it('preserves the Grafito draw and does not light a slot under a nested Pulso register', async () => {
  const fixture = travelFixture();
  const created = scene();
  vi.mocked(isotipoCreateScene).mockResolvedValue(created);
  const view = render(travelPage(), registerHost('grafito', true));
  await act(async () => {
    /* Resolve the scene. */
  });
  fixture.tick();

  const projected = view.container.querySelectorAll('canvas')[1];
  expect(isotipoCreateScene).toHaveBeenCalledExactlyOnceWith(
    projected,
    { light: '#123', shade: '#123456', neon: '#abc', redLight: '#abcdef' },
    expect.any(AbortSignal)
  );
  expect(projected?.style.getPropertyValue('--eg-home-isotipo-opacity')).toBe('1');
  expect(view.getByText('A fallback')).toHaveAttribute('data-state', 'painted');
  expect(view.container.querySelector('foreignObject')?.getAttribute('opacity') ?? '0').toBe('0');
});

it('keeps the static Pulso light in reduced motion and blanks it for zero target and context loss', async () => {
  const fixture = travelFixture(true);
  const created = scene();
  vi.mocked(isotipoCreateScene).mockResolvedValue(created);
  const view = render(
    travelPage([{ id: 'a', isotipo: true, scene: 'chapter' }, { id: 'b' }, { id: 'c' }]),
    registerHost('pulso')
  );
  const canvas = view.container.querySelectorAll('canvas')[1] as HTMLCanvasElement;
  const light = view.container.querySelector('foreignObject');
  const fallback = view.getByText('A fallback');
  expect(fallback).not.toHaveAttribute('data-state');
  await act(async () => {
    /* Resolve the scene. */
  });

  expect(isotipoCreateScene).toHaveBeenCalledWith(
    canvas,
    { light: '#123', shade: '#123456', neon: '#abc', redLight: '#abcdef' },
    expect.any(AbortSignal),
    { legacyHalo: false }
  );
  fixture.tick();
  expect(created.render).toHaveBeenCalledOnce();
  expect(vi.mocked(created.render).mock.lastCall?.slice(2, 4)).toEqual([true, { time: 0, intro: 1 }]);
  expect(fallback).toHaveAttribute('data-state', 'painted');
  expect(light).toHaveAttribute('opacity', '1');
  fixture.scrollTo(1800);
  expect(canvas.style.getPropertyValue('--eg-home-isotipo-opacity')).toBe('0');
  expect(light).toHaveAttribute('opacity', '0');
  expect(created.render).toHaveBeenCalledOnce();
  expect(fallback).not.toHaveAttribute('data-state');
  fixture.scrollTo(0);
  expect(light).toHaveAttribute('opacity', '1');
  fireEvent(canvas, new Event('webglcontextlost', { cancelable: true }));
  expect(light).toHaveAttribute('opacity', '0');
  expect(created.dispose).toHaveBeenCalledOnce();
  expect(fallback).toBeVisible();
  expect(fallback).not.toHaveAttribute('data-state');
  expect(canvas.style.getPropertyValue('--eg-home-isotipo-opacity')).toBe('0');
});

it('ISO7-03 leaves standalone Isotipo3D on the legacy route even in the Pulso document', async () => {
  travelFixture(true);
  const created = scene();
  vi.mocked(isotipoCreateScene).mockResolvedValue(created);
  const view = render(<Isotipo3D interactive={true} label='Brand mark' />, registerHost('pulso'));
  await act(async () => {
    /* Resolve the scene. */
  });
  const image = view.getByRole('img', { name: 'Brand mark' });
  const canvas = image.querySelector('canvas');
  expect(isotipoCreateScene).toHaveBeenCalledExactlyOnceWith(
    canvas,
    { light: '#123', shade: '#123456', neon: '#abc', redLight: '#abcdef' },
    expect.any(AbortSignal)
  );
  expect(canvas?.className).not.toContain('--shadow-pulso-glow');
  expect(image).toHaveClass('eg-isotipo-3d');
  expect(image).toHaveAttribute('tabindex', '0');
  expect(created.render).toHaveBeenCalledWith('hero', 0, true, { time: 0, intro: 1 });
  view.unmount();
  expect(created.dispose).toHaveBeenCalledOnce();
});

it('travels between two 3D anchors with interpolated projection and pose', async () => {
  const fixture = travelFixture();
  const created = scene();
  vi.mocked(isotipoCreateScene).mockResolvedValue(created);
  render(travelPage());
  await act(async () => {
    /* Resolve the scene. */
  });
  for (const [scroll, t] of [
    [0, 0],
    [337.5, 0.5],
    [675, 1]
  ] as const) {
    fixture.scrollTo(scroll);
    fixture.tick();
    const call = vi.mocked(created.render).mock.lastCall;
    expect(call?.[0]).toBe('chapter');
    expect(call?.[2]).toBe(false);
    expect(call?.[4]?.anchor.left).toBeCloseTo(100 + 400 * t);
    const a = isotipoPose('chapter', (scroll + 900) / 1800, false);
    const b = isotipoPose('outro', scroll / 900, false);
    expect(call?.[3]?.pose?.az).toBeCloseTo(a.az + (b.az - a.az) * t);
  }
});

it('remeasures moving endpoints on the next scroll and restores fallback for zero-area anchors', async () => {
  const fixture = travelFixture();
  const created = scene();
  vi.mocked(isotipoCreateScene).mockResolvedValue(created);
  const view = render(travelPage());
  await act(async () => {
    /* Resolve the scene. */
  });
  fixture.tick();
  expect(vi.mocked(created.render).mock.lastCall?.[4]?.anchor.left).toBe(100);
  const original = vi.mocked(Element.prototype.getBoundingClientRect).getMockImplementation();
  let width = 200;
  vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
    const rect = original?.call(this) as DOMRect;
    return this.classList.contains('eg-home-template-anchor') &&
      this.closest('[data-zone]')?.getAttribute('data-zone') === 'a'
      ? { ...rect, left: 250, width }
      : rect;
  });
  // The anchor geometry is measured when something may have moved it, not on every frame.
  fireEvent.scroll(window);
  fixture.tick();
  expect(vi.mocked(created.render).mock.lastCall?.[4]?.anchor.left).toBe(250);
  expect(view.getByText('A fallback')).toHaveAttribute('data-state', 'painted');
  width = 0;
  const count = vi.mocked(created.render).mock.calls.length;
  fireEvent.scroll(window);
  fixture.tick();
  expect(created.render).toHaveBeenCalledTimes(count);
  expect(view.getByText('A fallback')).not.toHaveAttribute('data-state');
  expect(view.container.querySelectorAll('canvas')[1]?.style.getPropertyValue('--eg-home-isotipo-opacity')).toBe('0');
});

it('recovers a zero-area endpoint on its own resize notification', async () => {
  const fixture = travelFixture();
  const observed = new Set<Element>();
  const unobserve = vi.fn((node: Element) => observed.delete(node));
  const disconnect = vi.fn();
  let notify!: ResizeObserverCallback;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        notify = callback;
      }
      observe(node: Element) {
        observed.add(node);
      }
      unobserve = unobserve;
      disconnect = disconnect;
    }
  );
  const created = scene();
  vi.mocked(isotipoCreateScene).mockResolvedValue(created);
  const view = render(travelPage());
  await act(async () => {
    /* Resolve the scene. */
  });
  fixture.tick();
  const fallback = view.getByText('A fallback');
  const anchor = fallback.parentElement as HTMLDivElement;
  expect(fallback).toHaveAttribute('data-state', 'painted');
  const original = vi.mocked(Element.prototype.getBoundingClientRect).getMockImplementation();
  let width = 0;
  vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
    const rect = original?.call(this) as DOMRect;
    return this === anchor ? { ...rect, left: 250, width } : rect;
  });
  const count = vi.mocked(created.render).mock.calls.length;
  act(() => {
    if (observed.has(anchor)) {
      notify([{ target: anchor } as unknown as ResizeObserverEntry], {} as ResizeObserver);
    }
  });
  fixture.tick();
  expect(created.render).toHaveBeenCalledTimes(count);
  expect(fallback).not.toHaveAttribute('data-state');
  const canvas = view.container.querySelectorAll('canvas')[1];
  expect(canvas?.style.getPropertyValue('--eg-home-isotipo-opacity')).toBe('0');
  width = 200;
  act(() => {
    if (observed.has(anchor)) {
      notify([{ target: anchor } as unknown as ResizeObserverEntry], {} as ResizeObserver);
    }
  });
  expect(fallback).not.toHaveAttribute('data-state');
  fixture.tick();
  expect(fallback).not.toHaveAttribute('data-state');
  fixture.tick();
  expect(created.render).toHaveBeenCalledTimes(count + 2);
  expect(vi.mocked(created.render).mock.lastCall?.[4]?.anchor.left).toBe(250);
  expect(fallback).toHaveAttribute('data-state', 'painted');
  expect(canvas?.style.getPropertyValue('--eg-home-isotipo-opacity')).not.toBe('0');
  const otherAnchor = view.getByText('B fallback').parentElement;
  view.rerender(travelPage(travelTable, true));
  expect(unobserve).toHaveBeenCalledWith(otherAnchor);
  view.unmount();
  expect(disconnect).toHaveBeenCalled();
});

it('holds the 3D anchor across a one-sided band and suppresses missing travel', async () => {
  const fixture = travelFixture();
  const created = scene();
  vi.mocked(isotipoCreateScene).mockResolvedValue(created);
  const view = render(travelPage([{ id: 'a' }, travelTable[1] as HomeTemplateZone, { id: 'c' }]));
  await act(async () => {
    /* Resolve the scene. */
  });
  fixture.scrollTo(500);
  fixture.tick();
  expect(vi.mocked(created.render).mock.lastCall?.[4]?.anchor.left).toBe(500);
  view.rerender(travelPage(travelTable, true));
  fixture.scrollTo(337.5);
  const count = vi.mocked(created.render).mock.calls.length;
  fixture.tick();
  expect(vi.mocked(created.render)).toHaveBeenCalledTimes(count);
  expect(view.container.querySelectorAll('canvas')[1]?.style.getPropertyValue('--eg-home-isotipo-opacity')).toBe('0');
});

it('suppresses mobile-disabled zones', async () => {
  const fixture = travelFixture();
  vi.stubGlobal('innerWidth', 760);
  const created = scene();
  vi.mocked(isotipoCreateScene).mockResolvedValue(created);
  const view = render(
    travelPage([{ id: 'a', isotipo: true, scene: 'chapter', mobileIsotipo: false }, { id: 'b' }, { id: 'c' }])
  );
  await act(async () => {
    /* Resolve the scene. */
  });
  fixture.tick();
  expect(created.render).not.toHaveBeenCalled();
  expect(view.container.querySelectorAll('canvas')[1]?.style.getPropertyValue('--eg-home-isotipo-opacity')).toBe('0');
});

it('renders reduced motion once per effective change without pose override', async () => {
  const fixture = travelFixture(true);
  const created = scene();
  vi.mocked(isotipoCreateScene).mockResolvedValue(created);
  render(travelPage());
  await act(async () => {
    /* Resolve the scene. */
  });
  fixture.scrollTo(500);
  const call = vi.mocked(created.render).mock.lastCall;
  expect(call?.[0]).toBe('outro');
  expect(call?.[2]).toBe(true);
  expect(call?.[3]).toEqual({ time: 0, intro: 1 });
  const count = vi.mocked(created.render).mock.calls.length;
  fixture.tick();
  fixture.tick();
  expect(created.render).toHaveBeenCalledTimes(count);
});

it('stops when hidden and resumes with one animation loop', async () => {
  const fixture = travelFixture();
  const created = scene();
  vi.mocked(isotipoCreateScene).mockResolvedValue(created);
  render(travelPage());
  await act(async () => {
    /* Resolve the scene. */
  });
  fixture.tick();
  fixture.visibility(true);
  const count = vi.mocked(created.render).mock.calls.length;
  fixture.tick();
  expect(created.render).toHaveBeenCalledTimes(count);
  fixture.visibility(false);
  fixture.visibility(false);
  fixture.tick();
  expect(created.render).toHaveBeenCalledTimes(count + 1);
});

it('paints only rendered anchors, including reduced motion, and never in SSR', async () => {
  expect(renderToString(travelPage())).not.toContain('data-state="painted"');
  const fixture = travelFixture();
  let resolve!: (value: Scene) => void;
  vi.mocked(isotipoCreateScene).mockReturnValue(
    new Promise((done) => {
      resolve = done;
    })
  );
  const view = render(travelPage());
  expect(view.getByText('A fallback')).not.toHaveAttribute('data-state');
  await act(async () => {
    resolve(scene());
  });
  expect(view.getByText('A fallback')).not.toHaveAttribute('data-state');
  fixture.tick();
  expect(view.getByText('A fallback')).toHaveAttribute('data-state', 'painted');
  expect(view.getByText('B fallback')).toHaveAttribute('data-state', 'painted');
  view.unmount();
  travelFixture(true);
  vi.mocked(isotipoCreateScene).mockResolvedValue(scene());
  const reducedView = render(travelPage());
  await act(async () => {
    /* Resolve static render. */
  });
  expect(reducedView.getByText('A fallback')).toHaveAttribute('data-state', 'painted');
});

it('clears paint on geometry invalidation and new measurement, then repaints only after a frame', async () => {
  const fixture = travelFixture();
  const view = render(travelPage());
  await act(async () => {
    /* Resolve the scene. */
  });
  fixture.tick();
  const fallback = view.getByText('A fallback');
  expect(fallback).toHaveAttribute('data-state', 'painted');
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 900 });
  fireEvent.load(window);
  expect(fallback).not.toHaveAttribute('data-state');
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 2700 });
  fireEvent.load(window);
  expect(fallback).not.toHaveAttribute('data-state');
  fixture.tick();
  expect(fallback).toHaveAttribute('data-state', 'painted');
  fireEvent.load(window);
  expect(fallback).not.toHaveAttribute('data-state');
  fixture.tick();
  expect(fallback).toHaveAttribute('data-state', 'painted');
});

it('clears painted anchors on missing travel, mobile suppression, zone change and context loss', async () => {
  const fixture = travelFixture();
  const view = render(travelPage());
  await act(async () => {
    /* Resolve the scene. */
  });
  fixture.tick();
  const fallback = view.getByText('A fallback');
  expect(fallback).toHaveAttribute('data-state', 'painted');
  view.rerender(travelPage(travelTable, true));
  expect(fallback).not.toHaveAttribute('data-state');
  view.rerender(travelPage());
  fixture.tick();
  expect(fallback).toHaveAttribute('data-state', 'painted');
  const mobile: HomeTemplateZone[] = [
    { id: 'a', isotipo: true, scene: 'chapter', mobileIsotipo: false },
    { id: 'b' },
    { id: 'c' }
  ];
  vi.stubGlobal('innerWidth', 760);
  view.rerender(travelPage(mobile));
  await act(async () => {
    /* Resolve regeneration. */
  });
  fixture.tick();
  expect(fallback).not.toHaveAttribute('data-state');
  vi.stubGlobal('innerWidth', 1000);
  view.rerender(travelPage());
  await act(async () => {
    /* Resolve regeneration. */
  });
  fixture.tick();
  expect(fallback).toHaveAttribute('data-state', 'painted');
  fireEvent(
    view.container.querySelectorAll('canvas')[1] as HTMLCanvasElement,
    new Event('webglcontextlost', { cancelable: true })
  );
  expect(fallback).not.toHaveAttribute('data-state');
});

it('clears zero-sized anchor paint and requires a successful new frame after recovery', async () => {
  const fixture = travelFixture();
  const view = render(travelPage());
  await act(async () => {
    /* Resolve the scene. */
  });
  fixture.tick();
  const fallback = view.getByText('A fallback');
  expect(fallback).toHaveAttribute('data-state', 'painted');
  const original = vi.mocked(Element.prototype.getBoundingClientRect).getMockImplementation();
  vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
    const rect = original?.call(this) as DOMRect;
    return this.classList.contains('eg-home-template-anchor') ? { ...rect, width: 0 } : rect;
  });
  fireEvent.load(window);
  expect(fallback).not.toHaveAttribute('data-state');
  fixture.tick();
  expect(fallback).not.toHaveAttribute('data-state');
  if (original) {
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(original);
  }
  fireEvent.load(window);
  expect(fallback).not.toHaveAttribute('data-state');
  fixture.tick();
  expect(fallback).toHaveAttribute('data-state', 'painted');
});

it('clears old paint on scene rejection and zone changes', async () => {
  const fixture = travelFixture();
  const view = render(travelPage());
  await act(async () => {
    /* Resolve the scene. */
  });
  fixture.tick();
  const fallback = view.getByText('A fallback');
  expect(fallback).toHaveAttribute('data-state', 'painted');
  vi.mocked(isotipoCreateScene).mockRejectedValueOnce(new Error('import'));
  view.rerender(travelPage([...travelTable]));
  await act(async () => {
    /* Reject the regenerated scene. */
  });
  expect(fallback).not.toHaveAttribute('data-state');
  view.rerender(travelPage([...travelTable]));
  await act(async () => {
    /* Resolve the next scene. */
  });
  fixture.tick();
  expect(fallback).toHaveAttribute('data-state', 'painted');
  view.rerender(
    <HomeTemplate zoneTable={travelTable}>
      <section data-zone='a'>
        <HomeTemplateAnchor zone='c'>A fallback</HomeTemplateAnchor>
      </section>
      <section data-zone='b'>
        <HomeTemplateAnchor zone='b'>B fallback</HomeTemplateAnchor>
      </section>
      <section data-zone='c'>C</section>
    </HomeTemplate>
  );
  expect(fallback).not.toHaveAttribute('data-state');
});

it('clears paint on render failure while ambient remains operational', async () => {
  const fixture = travelFixture();
  const created = scene();
  vi.mocked(isotipoCreateScene).mockResolvedValue(created);
  const view = render(travelPage());
  await act(async () => {
    /* Resolve the scene. */
  });
  fixture.tick();
  expect(view.getByText('A fallback')).toHaveAttribute('data-state', 'painted');
  vi.mocked(created.render).mockImplementation(() => {
    throw new Error('render');
  });
  fixture.tick();
  expect(view.getByText('A fallback')).not.toHaveAttribute('data-state');
  expect(created.dispose).toHaveBeenCalledOnce();
  expect(ambient.dispose).not.toHaveBeenCalled();
});

it('leaves exactly one live scene in StrictMode', async () => {
  const created: Scene[] = [];
  vi.mocked(isotipoCreateScene).mockImplementation(async () => {
    const item = scene();
    created.push(item);
    return item;
  });
  const view = render(<StrictMode>{page()}</StrictMode>);
  await act(async () => {
    /* Flush initialization. */
  });
  expect(created.length - created.filter((item) => vi.mocked(item.dispose).mock.calls.length > 0).length).toBe(1);
  view.unmount();
  expect(created.every((item) => vi.mocked(item.dispose).mock.calls.length === 1)).toBe(true);
});

// Frame loop cost: anchor geometry is measured when something may have moved it, not on every frame, and the loop
// does not run while its anchors cannot be seen.
const movableAnchors = () => {
  const measure = vi.mocked(Element.prototype.getBoundingClientRect).getMockImplementation();
  const box: { left?: number; top?: number; width?: number } = {};
  vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
    const rect = measure?.call(this) as DOMRect;
    if (!this.classList.contains('eg-home-template-anchor')) {
      return rect;
    }
    const left = box.left ?? rect.left;
    const top = box.top ?? rect.top;
    const width = box.width ?? rect.width;
    return { ...rect, left, top, width, right: left + width, bottom: top + rect.height, x: left, y: top };
  });
  return box;
};
const layoutReads = () => ({
  rect: vi.mocked(Element.prototype.getBoundingClientRect),
  style: vi.mocked(window.getComputedStyle)
});
const lastAnchor = (created: Scene) => vi.mocked(created.render).mock.lastCall?.[4]?.anchor;
const settle = async (
  created: Scene,
  fixture: ReturnType<typeof travelFixture>,
  host?: ReturnType<typeof registerHost>
) => {
  vi.mocked(isotipoCreateScene).mockResolvedValue(created);
  const view = render(travelPage(), host);
  await act(async () => {
    /* Resolve the scene. */
  });
  fixture.tick();
  fixture.tick();
  return view;
};
const idle = (fixture: ReturnType<typeof travelFixture>, frames: number) => {
  for (let frame = 0; frame < frames; frame++) {
    fixture.tick();
  }
};

const fixedZones: HomeTemplateZone[] = [
  { id: 'a', isotipo: true, scene: 'hero', mobileIsotipo: false },
  { id: 'b', isotipo: true, scene: 'outro' },
  { id: 'c' }
];
const fixedPage = (onZoneChange = vi.fn(), missing = false) =>
  travelPage(fixedZones, missing, { isotipoPlacement: 'fixed', onZoneChange });
const mountPlacement = async (page: ReturnType<typeof travelPage>) => {
  const created = scene();
  vi.mocked(isotipoCreateScene).mockResolvedValue(created);
  const view = render(page);
  await act(async () => {
    /* Resolve the scene; animated paint is still queued. */
  });
  return { view, created, draws: vi.mocked(created.render).mock.calls };
};
const layerOpacity = (view: ReturnType<typeof render>, layer: 'ambient' | 'isotipo') => {
  const canvas = view.container.querySelectorAll('canvas')[layer === 'isotipo' ? 1 : 0];
  return canvas?.style.getPropertyValue(`--eg-home-${layer}-opacity`);
};
const painted = (view: ReturnType<typeof render>) =>
  ['A fallback', 'B fallback'].map((text) => view.queryByText(text)?.getAttribute('data-state') === 'painted');

it('HT3-01: keeps the signed slot box and equal-time hero rest pose as the page scrolls', async () => {
  const fixture = travelFixture();
  const box = movableAnchors();
  for (const scroll of [0, 150]) {
    fixture.queueScroll(scroll);
    box.top = 120 - scroll;
    const { view, draws } = await mountPlacement(fixedPage());
    expect(layerOpacity(view, 'isotipo')).toBe('0');
    fixture.nextFrame();
    const pose = isotipoPose('hero', 0, true);
    expect(draws[0]).toEqual([
      'hero',
      0,
      false,
      { time: 0, intro: 0, pose },
      {
        viewport: { width: 1000, height: 900 },
        anchor: { left: 100, top: 120 - scroll, width: 200, height: 200 },
        pad: 28,
        feather: 40
      }
    ]);
    const { rect, style } = layoutReads();
    rect.mockClear();
    style.mockClear();
    fixture.nextFrame();
    expect(draws[1]?.[3]).toMatchObject({ time: 0.016, pose });
    expect(draws[1]?.[3]?.intro).toBeGreaterThan(0);
    expect(rect).not.toHaveBeenCalled();
    expect(style).not.toHaveBeenCalled();
    view.unmount();
  }
});

it('HT3-02: cuts at the ordered midpoint both ways and keeps the one-sided ambient handoff', async () => {
  const fixture = travelFixture();
  const change = vi.fn();
  const { view, draws } = await mountPlacement(fixedPage(change));
  fixture.nextFrame();
  expect(painted(view)).toEqual([true, false]);
  for (const [scroll, side, switched] of [
    [337, 'a', false],
    [337.5, 'b', true],
    [338, 'b', false],
    [337.5, 'b', false],
    [337, 'a', true],
    [1046.25, 'b', true]
  ] as const) {
    fixture.queueScroll(scroll);
    fixture.nextFrame();
    if (switched) {
      expect(painted(view)).toEqual([false, false]);
      expect(layerOpacity(view, 'isotipo')).toBe('0');
    }
    fixture.nextFrame();
    const name = side === 'a' ? 'hero' : 'outro';
    expect(draws.at(-1)?.[4]?.anchor.left).toBe(side === 'a' ? 100 : 500);
    expect(draws.at(-1)?.[3]?.pose).toEqual(isotipoPose(name, 0, true));
    expect(painted(view)).toEqual([side === 'a', side === 'b']);
    expect(layerOpacity(view, 'isotipo')).toBe(scroll === 1046.25 ? '0.5' : '1');
    expect(layerOpacity(view, 'ambient')).toBe('0');
  }
  expect(draws.every((draw) => [100, 500].includes(draw[4]?.anchor.left ?? -1))).toBe(true);
  fixture.queueScroll(1383.75);
  fixture.nextFrame();
  expect(layerOpacity(view, 'ambient')).toBe('0.5');
  expect(layerOpacity(view, 'isotipo')).toBe('0');
  expect(painted(view)).toEqual([false, false]);
  expect(change.mock.calls).toEqual([
    [{ zone: 'a', previous: null }],
    [{ zone: 'b', previous: 'a' }],
    [{ zone: 'a', previous: 'b' }],
    [{ zone: 'b', previous: 'a' }],
    [{ zone: 'c', previous: 'b' }]
  ]);
});

it.each(['missing', 'zero area', 'invalid', 'offscreen'] as const)(
  'HT3-03: never borrows or paints the other slot when the selected box is %s',
  async (problem) => {
    const fixture = travelFixture();
    const original = vi.mocked(Element.prototype.getBoundingClientRect).getMockImplementation();
    let invalid = true;
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
      const rect = original?.call(this) as DOMRect;
      if (!invalid || !this.classList.contains('eg-home-template-anchor') || rect.left !== 500) {
        return rect;
      }
      if (problem === 'zero area') {
        return { ...rect, width: 0 };
      }
      if (problem === 'invalid') {
        return { ...rect, top: NaN };
      }
      return { ...rect, top: 5000 };
    });
    const change = vi.fn();
    const { view, draws } = await mountPlacement(fixedPage(change, problem === 'missing'));
    fixture.nextFrame();
    expect(painted(view)).toEqual([true, false]);
    fixture.queueScroll(337.5);
    fixture.nextFrame();
    const count = draws.length;
    fixture.nextFrame();
    expect(draws).toHaveLength(count);
    expect(painted(view)).toEqual([false, false]);
    expect(layerOpacity(view, 'isotipo')).toBe('0');
    expect(vi.getTimerCount()).toBe(0);
    invalid = false;
    if (problem === 'missing') {
      view.rerender(fixedPage(change));
    } else {
      fixture.queueScroll(337.5);
      fixture.nextFrame();
    }
    expect(painted(view)).toEqual([false, false]);
    fixture.nextFrame();
    expect(draws.at(-1)?.[4]?.anchor.left).toBe(500);
    expect(painted(view)).toEqual([false, true]);
    expect(change.mock.calls).toEqual([[{ zone: 'a', previous: null }], [{ zone: 'b', previous: 'a' }]]);
  }
);

it('HT3-03: recovers mobile and invalid bands, and fails open on lost or unavailable WebGL', async () => {
  const fixture = travelFixture();
  vi.stubGlobal('innerWidth', 760);
  const change = vi.fn();
  const { view, created } = await mountPlacement(fixedPage(change));
  fixture.nextFrame();
  expect(painted(view)).toEqual([false, false]);
  expect(layerOpacity(view, 'ambient')).toBe('1');
  expect(layerOpacity(view, 'isotipo')).toBe('0');
  vi.stubGlobal('innerWidth', 761);
  fireEvent.load(window);
  fixture.nextFrame();
  expect(painted(view)).toEqual([true, false]);
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 900 });
  fireEvent.load(window);
  expect(console.warn).toHaveBeenLastCalledWith('HomeTemplate: invalid geometry or section order');
  expect(view.container.firstElementChild).not.toHaveAttribute('data-state');
  expect(painted(view)).toEqual([false, false]);
  expect(layerOpacity(view, 'ambient')).toBe('0');
  expect(layerOpacity(view, 'isotipo')).toBe('0');
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 2700 });
  fireEvent.load(window);
  expect(layerOpacity(view, 'isotipo')).toBe('0');
  fixture.nextFrame();
  const canvas = view.container.querySelectorAll('canvas')[1] as HTMLCanvasElement;
  vi.mocked(created.render).mockImplementationOnce(() => {
    fireEvent(canvas, new Event('webglcontextlost', { cancelable: true }));
  });
  fixture.nextFrame();
  expect(painted(view)).toEqual([false, false]);
  expect(layerOpacity(view, 'isotipo')).toBe('0');
  expect(created.dispose).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
  expect(change.mock.calls).toEqual([[{ zone: 'a', previous: null }]]);
  view.unmount();
  webgl = false;
  const unavailable = await mountPlacement(fixedPage());
  expect(unavailable.view.getByText('C')).toBeVisible();
  expect(painted(unavailable.view)).toEqual([false, false]);
  expect(unavailable.draws).toHaveLength(0);
});

it('HT3-04: uses one static draw and discards old readiness when preference or placement changes', async () => {
  const fixture = travelFixture(true);
  fixture.queueScroll(400);
  const change = vi.fn();
  const page = fixedPage(change);
  const { view, created, draws } = await mountPlacement(page);
  expect(draws.at(-1)?.slice(0, 4)).toEqual(['outro', 0, true, { time: 0, intro: 1 }]);
  expect(painted(view)).toEqual([false, true]);
  const count = draws.length;
  fixture.scrollTo(500);
  expect(draws).toHaveLength(count);
  expect(vi.getTimerCount()).toBe(0);
  fixture.reduceMotion(false);
  expect(painted(view)).toEqual([false, false]);
  expect(layerOpacity(view, 'isotipo')).toBe('0');
  fixture.nextFrame();
  expect(draws.at(-1)?.[2]).toBe(false);
  fixture.reduceMotion(true);
  expect(draws.at(-1)?.slice(0, 4)).toEqual(['outro', 0, true, { time: 0, intro: 1 }]);
  expect(vi.getTimerCount()).toBe(0);
  fixture.reduceMotion(false);
  view.rerender(cloneElement(page, { isotipoPlacement: 'travel' }));
  expect(painted(view)).toEqual([false, false]);
  expect(layerOpacity(view, 'isotipo')).toBe('0');
  fixture.nextFrame();
  expect(lastAnchor(created)?.left).toBeCloseTo(100 + (400 * 500) / 675);
  expect(painted(view)).toEqual([true, true]);
  view.rerender(page);
  expect(painted(view)).toEqual([false, false]);
  expect(layerOpacity(view, 'isotipo')).toBe('0');
  fixture.nextFrame();
  expect(lastAnchor(created)?.left).toBe(500);
  expect(painted(view)).toEqual([false, true]);
  expect(isotipoCreateScene).toHaveBeenCalledOnce();
  expect(change.mock.calls).toEqual([[{ zone: 'b', previous: null }]]);
});

it.each([undefined, 'travel', 'unrecognized' as HomeTemplateProps['isotipoPlacement']] as const)(
  'HT3-05: placement %s keeps travel parallax, interpolation, fallback readiness and markers',
  async (isotipoPlacement) => {
    const fixture = travelFixture();
    fixture.queueScroll(337.5);
    const onZoneChange = vi.fn();
    const { view, draws } = await mountPlacement(
      travelPage(fixedZones, false, { ...(isotipoPlacement === undefined ? {} : { isotipoPlacement }), onZoneChange })
    );
    fixture.nextFrame();
    const a = isotipoPose('hero', 0.375, false);
    const b = isotipoPose('outro', 0.375, false);
    expect(draws[0]?.[3]?.pose?.az).toBeCloseTo((a.az + b.az) / 2);
    expect(draws[0]?.[4]?.anchor).toEqual({ left: 300, top: 150.625, width: 200, height: 200 });
    expect(painted(view)).toEqual([true, true]);
    expect(onZoneChange.mock.calls).toEqual([[{ zone: 'b', previous: null }]]);
    expect(view.container.firstElementChild).toHaveClass('eg-home-template');
    expect(view.container.firstElementChild).not.toHaveAttribute('isotipoPlacement');
    expect(view.getByText('A fallback').parentElement).toHaveClass('eg-home-template-anchor');
  }
);

it.each([undefined, 'pulso'])(
  'ISO7-04 idle frames reuse measured anchors and do not read the register (%s)',
  async (register) => {
    const fixture = travelFixture();
    const created = scene();
    const host = registerHost(register);
    const scope = vi.spyOn(host.container.ownerDocument.documentElement, 'getAttribute');
    await settle(created, fixture, host);
    if (register === 'pulso') {
      expect(scope.mock.calls.filter(([name]) => name === 'data-eg-register')).toHaveLength(1);
    }
    scope.mockClear();
    const { rect, style } = layoutReads();
    rect.mockClear();
    style.mockClear();
    const rendered = vi.mocked(created.render).mock.calls.length;
    idle(fixture, 12);
    expect(vi.mocked(created.render).mock.calls.length - rendered).toBeGreaterThanOrEqual(12);
    expect(rect).not.toHaveBeenCalled();
    expect(style).not.toHaveBeenCalled();
    expect(scope).not.toHaveBeenCalledWith('data-eg-register');
    expect(lastAnchor(created)).toEqual({ left: 100, top: 100, width: 200, height: 200 });
  }
);

it.each([
  ['scroll', () => fireEvent.scroll(window)],
  ['resize', () => fireEvent(window, new Event('resize'))]
])('refreshes the cached anchors on %s and the next frame uses them', async (_name, notify) => {
  const fixture = travelFixture();
  const box = movableAnchors();
  const created = scene();
  await settle(created, fixture);
  expect(lastAnchor(created)).toEqual({ left: 100, top: 100, width: 200, height: 200 });
  const { rect, style } = layoutReads();
  rect.mockClear();
  box.left = 250;
  box.top = 120;
  box.width = 240;
  notify();
  // Two frames are 40 ms: the resize event refreshes the cache before the debounced measurement (150 ms) runs.
  idle(fixture, 2);
  expect(rect).toHaveBeenCalled();
  expect(lastAnchor(created)).toEqual({ left: 250, top: 120, width: 240, height: 200 });
  idle(fixture, 12);
  rect.mockClear();
  style.mockClear();
  idle(fixture, 12);
  expect(rect).not.toHaveBeenCalled();
  expect(style).not.toHaveBeenCalled();
  expect(lastAnchor(created)).toEqual({ left: 250, top: 120, width: 240, height: 200 });
});

it('refreshes the cached anchors on every measurement', async () => {
  const fixture = travelFixture();
  const box = movableAnchors();
  const created = scene();
  await settle(created, fixture);
  box.top = 130;
  fireEvent.load(window);
  idle(fixture, 3);
  expect(lastAnchor(created)).toEqual({ left: 100, top: 130, width: 200, height: 200 });
  const { rect } = layoutReads();
  rect.mockClear();
  idle(fixture, 12);
  expect(rect).not.toHaveBeenCalled();
});

it('refreshes the cached anchors when an anchor reports a resize', async () => {
  const fixture = travelFixture();
  const box = movableAnchors();
  const observed = new Set<Element>();
  let notify!: ResizeObserverCallback;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        notify = callback;
      }
      observe(node: Element) {
        observed.add(node);
      }
      unobserve(node: Element) {
        observed.delete(node);
      }
      disconnect() {
        observed.clear();
      }
    }
  );
  const created = scene();
  const view = await settle(created, fixture);
  const anchor = view.getByText('A fallback').parentElement as HTMLDivElement;
  expect(observed.has(anchor)).toBe(true);
  const { rect, style } = layoutReads();
  rect.mockClear();
  box.width = 260;
  act(() => {
    notify([{ target: anchor } as unknown as ResizeObserverEntry], {} as ResizeObserver);
  });
  idle(fixture, 3);
  expect(rect).toHaveBeenCalled();
  expect(lastAnchor(created)).toEqual({ left: 100, top: 100, width: 260, height: 200 });
  rect.mockClear();
  style.mockClear();
  idle(fixture, 12);
  expect(rect).not.toHaveBeenCalled();
  expect(style).not.toHaveBeenCalled();
});

it('measures the sticky ancestors once per measurement, not on scroll or on frames', async () => {
  const fixture = travelFixture();
  const created = scene();
  await settle(created, fixture);
  const { style } = layoutReads();
  style.mockClear();
  fixture.scrollTo(10);
  idle(fixture, 6);
  expect(style).not.toHaveBeenCalled();
  fireEvent.load(window);
  idle(fixture, 3);
  expect(style).toHaveBeenCalled();
  style.mockClear();
  idle(fixture, 12);
  expect(style).not.toHaveBeenCalled();
});

it('stops scheduling frames while the anchors are outside the viewport and resumes when they re-enter', async () => {
  const fixture = travelFixture();
  const box = movableAnchors();
  const created = scene();
  const view = await settle(created, fixture);
  expect(vi.getTimerCount()).toBeGreaterThan(0);
  box.top = 5000;
  fireEvent.scroll(window);
  idle(fixture, 3);
  // One last frame draws through the confinement mask, which clears the canvas; then no frame is scheduled.
  expect(lastAnchor(created)?.top).toBe(5000);
  expect(vi.getTimerCount()).toBe(0);
  const count = vi.mocked(created.render).mock.calls.length;
  idle(fixture, 12);
  expect(created.render).toHaveBeenCalledTimes(count);
  expect(vi.getTimerCount()).toBe(0);
  // Scrolling while the anchors stay outside draws nothing and schedules nothing.
  fixture.scrollTo(20);
  fixture.scrollTo(40);
  idle(fixture, 3);
  expect(created.render).toHaveBeenCalledTimes(count);
  expect(vi.getTimerCount()).toBe(0);
  expect(view.getByText('A fallback')).toHaveAttribute('data-state', 'painted');
  box.top = 100;
  fixture.scrollTo(40);
  idle(fixture, 3);
  expect(vi.mocked(created.render).mock.calls.length).toBeGreaterThan(count);
  expect(lastAnchor(created)?.top).toBe(100);
  expect(vi.getTimerCount()).toBeGreaterThan(0);
  expect(view.getByText('A fallback')).toHaveAttribute('data-state', 'painted');
});

it.each([
  ['above', -400],
  ['to the left', -900]
])('keeps the loop alive while the mask still reaches the viewport (anchor %s)', async (side, offset) => {
  const fixture = travelFixture();
  const box = movableAnchors();
  const created = scene();
  await settle(created, fixture);
  // The anchor is 200 px tall and wide, so its padding is 28 px: 27 px beyond the edge still reaches in.
  if (side === 'above') {
    box.top = -200 - 27;
  } else {
    box.left = -200 - 27;
  }
  fireEvent.scroll(window);
  idle(fixture, 3);
  const count = vi.mocked(created.render).mock.calls.length;
  idle(fixture, 6);
  expect(vi.mocked(created.render).mock.calls.length).toBeGreaterThan(count);
  expect(vi.getTimerCount()).toBeGreaterThan(0);
  if (side === 'above') {
    box.top = offset;
  } else {
    box.left = offset;
  }
  fireEvent.scroll(window);
  idle(fixture, 3);
  expect(vi.getTimerCount()).toBe(0);
});

it('paints one frame for an anchor that starts outside the viewport, then stays paused', async () => {
  const fixture = travelFixture();
  const box = movableAnchors();
  box.top = 5000;
  const created = scene();
  const view = await settle(created, fixture);
  expect(created.render).toHaveBeenCalledOnce();
  expect(view.getByText('A fallback')).toHaveAttribute('data-state', 'painted');
  expect(vi.getTimerCount()).toBe(0);
  idle(fixture, 12);
  expect(created.render).toHaveBeenCalledOnce();
  box.top = 100;
  fixture.scrollTo(10);
  idle(fixture, 3);
  expect(vi.mocked(created.render).mock.calls.length).toBeGreaterThan(1);
  expect(lastAnchor(created)?.top).toBe(100);
});

it('clears the canvas once when an update finds the anchors outside before the pending frame runs', async () => {
  const fixture = travelFixture();
  const listeners = new Map<string, () => void>();
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: false,
      addEventListener: (_: string, listener: () => void) => listeners.set(query, listener),
      removeEventListener: vi.fn()
    }))
  );
  const box = movableAnchors();
  const created = scene();
  await settle(created, fixture);
  expect(vi.getTimerCount()).toBeGreaterThan(0);
  box.top = 5000;
  fireEvent.scroll(window);
  // An update that runs ahead of the pending frame must not drop it: the canvas still shows the last visible frame.
  act(() => listeners.get('(prefers-reduced-motion: reduce)')?.());
  idle(fixture, 3);
  expect(lastAnchor(created)?.top).toBe(5000);
  expect(vi.getTimerCount()).toBe(0);
});

it('keeps measuring and drawing while a transition runs on an ancestor of an anchor', async () => {
  const fixture = travelFixture();
  const box = movableAnchors();
  const created = scene();
  const view = await settle(created, fixture);
  const section = view.getByText('A fallback').closest('[data-zone]') as HTMLElement;
  fireEvent(section, new Event('transitionrun', { bubbles: true }));
  // Nothing reports each step of a CSS motion, so the frames measure while it runs.
  box.top = 140;
  idle(fixture, 2);
  expect(lastAnchor(created)?.top).toBe(140);
  box.top = 5000;
  idle(fixture, 4);
  expect(lastAnchor(created)?.top).toBe(5000);
  const count = vi.mocked(created.render).mock.calls.length;
  idle(fixture, 4);
  expect(vi.mocked(created.render).mock.calls.length).toBeGreaterThan(count);
  fireEvent(section, new Event('transitionend', { bubbles: true }));
  idle(fixture, 3);
  const after = vi.mocked(created.render).mock.calls.length;
  idle(fixture, 6);
  expect(created.render).toHaveBeenCalledTimes(after);
  expect(vi.getTimerCount()).toBe(0);
  const { rect } = layoutReads();
  rect.mockClear();
  idle(fixture, 6);
  expect(rect).not.toHaveBeenCalled();
});

it('wakes a resting loop when a transition starts above an anchor and rests again when it ends', async () => {
  const fixture = travelFixture();
  const box = movableAnchors();
  const created = scene();
  const view = await settle(created, fixture);
  box.top = 5000;
  fireEvent.scroll(window);
  idle(fixture, 3);
  expect(vi.getTimerCount()).toBe(0);
  const section = view.getByText('A fallback').closest('[data-zone]') as HTMLElement;
  // The transition slides the anchor into the viewport without any other event.
  fireEvent(section, new Event('transitionrun', { bubbles: true }));
  idle(fixture, 2);
  expect(vi.getTimerCount()).toBeGreaterThan(0);
  box.top = 100;
  idle(fixture, 2);
  expect(lastAnchor(created)?.top).toBe(100);
  fireEvent(section, new Event('transitionend', { bubbles: true }));
  idle(fixture, 2);
  expect(lastAnchor(created)?.top).toBe(100);
  expect(vi.getTimerCount()).toBeGreaterThan(0);
  box.top = 5000;
  fireEvent.scroll(window);
  idle(fixture, 3);
  expect(vi.getTimerCount()).toBe(0);
});

it('measures once more when a transition or animation on an ancestor ends or is cancelled', async () => {
  const fixture = travelFixture();
  const box = movableAnchors();
  const created = scene();
  const view = await settle(created, fixture);
  const section = view.getByText('A fallback').closest('[data-zone]') as HTMLElement;
  for (const [start, end] of [
    ['transitionrun', 'transitionend'],
    ['transitionrun', 'transitioncancel'],
    ['animationstart', 'animationend'],
    ['animationstart', 'animationcancel']
  ] as const) {
    fireEvent(section, new Event(start, { bubbles: true }));
    box.top = (box.top ?? 100) + 7;
    fireEvent(section, new Event(end, { bubbles: true }));
    idle(fixture, 3);
    expect(lastAnchor(created)?.top).toBe(box.top);
    const { rect } = layoutReads();
    rect.mockClear();
    idle(fixture, 6);
    expect(rect).not.toHaveBeenCalled();
  }
});

it('ignores motion that cannot move an anchor', async () => {
  const fixture = travelFixture();
  const created = scene();
  const view = await settle(created, fixture);
  const other = view.getByText('C').closest('[data-zone]') as HTMLElement;
  fireEvent(other, new Event('animationstart', { bubbles: true }));
  const { rect } = layoutReads();
  rect.mockClear();
  idle(fixture, 12);
  expect(rect).not.toHaveBeenCalled();
});

// Pinned with the implementation that measured every anchor on every frame: the same position draws the same inputs.
it('draws the same inputs as before at the same scroll positions', async () => {
  const fixture = travelFixture();
  const created = scene();
  await settle(created, fixture);
  const viewport = { width: 1000, height: 900 };
  const expected = [
    {
      scroll: 0,
      frames: 6,
      progress: 0.5,
      animation: {
        time: 0.08,
        intro: 0.06666666666666667,
        pose: { az: 45, el: 35.264, fov: 10, ex: 0, halo: 0.2 }
      },
      left: 100
    },
    {
      scroll: 150,
      frames: 10,
      progress: 0.5833333333333334,
      animation: {
        time: 0.14400000000000002,
        intro: 0.12000000000000001,
        pose: {
          az: 32.111111111111114,
          el: 30.094222222222225,
          fov: 13.555555555555555,
          ex: 0.19999999999999998,
          halo: 0.17333333333333334
        }
      },
      left: 188.88888888888889
    },
    {
      scroll: 337.5,
      frames: 13,
      progress: 0.6875,
      animation: {
        time: 0.19200000000000006,
        intro: 0.16,
        pose: {
          az: 20.54881656804734,
          el: 25.707441055985438,
          fov: 16.751024123805188,
          ex: 0.36970869367319065,
          halo: 0.15784251251706874
        }
      },
      left: 300
    },
    {
      scroll: 500,
      frames: 17,
      progress: 0.7777777777777778,
      animation: {
        time: 0.2560000000000001,
        intro: 0.21333333333333335,
        pose: {
          az: 26.0393794903661,
          el: 27.85924218073581,
          fov: 15.937577143005669,
          ex: 0.28646329252655495,
          halo: 0.19560074980891373
        }
      },
      left: 396.2962962962963
    },
    {
      scroll: 675,
      frames: 21,
      progress: 0.875,
      animation: {
        time: 0.3200000000000002,
        intro: 0.26666666666666666,
        pose: {
          az: 40.85798816568048,
          el: 33.781542102867554,
          fov: 12.892125625853435,
          ex: 0.05735093309057792,
          halo: 0.2672553482020938
        }
      },
      left: 500
    }
  ];
  for (const { scroll, frames, progress, animation, left } of expected) {
    fixture.scrollTo(scroll);
    idle(fixture, 2);
    expect(vi.mocked(created.render).mock.calls.length).toBe(frames);
    expect(vi.mocked(created.render).mock.lastCall).toEqual([
      'chapter',
      progress,
      false,
      animation,
      { viewport, anchor: { left, top: 100, width: 200, height: 200 }, pad: 28, feather: 40 }
    ]);
  }
});

it.each([
  [false, 0.52],
  [true, 0.45454545454545453]
])(
  'measures a sticky ancestor of a lab anchor once and keeps its scene progress (sticky %s)',
  async (sticky, progress) => {
    const fixture = travelFixture();
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 3800 });
    const tops: Record<string, number> = { a: 0, b: 2000, c: 2900 };
    const heights: Record<string, number> = { a: 2000, b: 900, c: 900 };
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
      if (this.classList.contains('eg-home-template-anchor')) {
        return {
          top: 100,
          left: 100,
          width: 200,
          height: 200,
          right: 300,
          bottom: 300,
          x: 100,
          y: 100,
          toJSON: () => ({})
        };
      }
      const id = this.getAttribute('data-zone') ?? 'a';
      const top = (tops[id] ?? 0) - window.scrollY;
      const height = heights[id] ?? 900;
      return { top, left: 0, width: 1000, height, right: 1000, bottom: top + height, x: 0, y: top, toJSON: () => ({}) };
    });
    const created = scene();
    vi.mocked(isotipoCreateScene).mockResolvedValue(created);
    render(
      <HomeTemplate zoneTable={[{ id: 'a', isotipo: true, scene: 'lab' }, { id: 'b' }, { id: 'c' }]}>
        <section data-zone='a'>
          <div style={sticky ? { position: 'sticky' } : undefined}>
            <HomeTemplateAnchor zone='a'>A</HomeTemplateAnchor>
          </div>
        </section>
        <section data-zone='b'>B</section>
        <section data-zone='c'>C</section>
      </HomeTemplate>
    );
    await act(async () => {
      /* Resolve the scene. */
    });
    fixture.scrollTo(500);
    idle(fixture, 2);
    expect(vi.mocked(created.render).mock.lastCall?.slice(0, 3)).toEqual(['lab', progress, false]);
  }
);

const motion = (type: string, name: Record<string, string>) => Object.assign(new Event(type, { bubbles: true }), name);

it('removes every CSS motion listener it added when the template unmounts', async () => {
  const types = [
    'transitionrun',
    'transitionstart',
    'animationstart',
    'transitionend',
    'transitioncancel',
    'animationend',
    'animationcancel'
  ];
  const add = vi.spyOn(HTMLElement.prototype, 'addEventListener');
  const remove = vi.spyOn(HTMLElement.prototype, 'removeEventListener');
  const fixture = travelFixture();
  const created = scene();
  const view = await settle(created, fixture);
  const root = view.container.querySelector('.eg-home-template') as HTMLElement;
  const ours = add.mock.calls
    .map((call, i) => [add.mock.contexts[i], call[0], call[1]] as const)
    .filter(([target, type]) => types.includes(String(type)) && target instanceof Node && root.contains(target));
  expect(new Set(ours.map(([, type]) => type)).size).toBe(7);
  view.unmount();
  const removed = remove.mock.calls.map((call, i) => [remove.mock.contexts[i], call[0], call[1]] as const);
  for (const [target, type, listener] of ours) {
    expect(removed.some(([t, ty, l]) => t === target && ty === type && l === listener)).toBe(true);
  }
  add.mockRestore();
  remove.mockRestore();
});

it.each([
  ['two transitions', 'transitionrun', 'transitionend', 'propertyName', ['opacity', 'translate']],
  ['two animations', 'animationstart', 'animationend', 'animationName', ['fade', 'slide']]
] as const)(
  'keeps measuring while the second of %s on the same element still runs',
  async (_, start, end, key, names) => {
    const fixture = travelFixture();
    const box = movableAnchors();
    const created = scene();
    const view = await settle(created, fixture);
    const section = view.getByText('A fallback').closest('[data-zone]') as HTMLElement;
    fireEvent(section, motion(start, { [key]: names[0] }));
    fireEvent(section, motion(start, { [key]: names[1] }));
    fireEvent(section, motion(end, { [key]: names[0] }));
    idle(fixture, 2);
    box.top = 333;
    idle(fixture, 3);
    expect(lastAnchor(created)?.top).toBe(333);
    fireEvent(section, motion(end, { [key]: names[1] }));
    idle(fixture, 2);
    box.top = 444;
    idle(fixture, 3);
    expect(lastAnchor(created)?.top).toBe(333);
  }
);
