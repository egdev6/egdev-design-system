import { act, fireEvent, render } from '@testing-library/react';
import { cloneElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isotipoCreateScene } from '../atoms/isotipo3d/isotipoScene';
import { HomeTemplate } from './HomeTemplate';
import { HomeTemplateAnchor } from './HomeTemplateAnchor';
import type { HomeTemplateZone } from './types';

// Frame budget of the two HomeTemplate loops (#585, phase 2, S9 to S12). The frame clock is a manual rAF queue, so
// every interval below is exact; the ambient layer runs on the real engine behind a recording 2D context, and the
// isotipo scene is a double that records what the loop asks of it. The two loops never run at the same time (a zone
// owns one of the two layers), so the zones decide which loop a frame belongs to: zone `a` (scroll 0) is the isotipo,
// zone `c` (scroll 1800) is the ambient layer.
vi.mock('../ambient-background/particleStreaks', async (original) => ({
  ...(await original<typeof import('../ambient-background/particleStreaks')>()),
  resolveAmbientColors: vi.fn(() => ({
    backgroundColor: '#101010',
    backgroundGlowColor: '#336699',
    lineColor: '#ffffff',
    lineGlowColor: '#ff0000',
    squareColor: '#00ff00',
    squareGlowColor: '#0000ff'
  }))
}));
vi.mock('../atoms/isotipo3d/isotipoScene', async (original) => ({
  ...(await original<typeof import('../atoms/isotipo3d/isotipoScene')>()),
  isotipoCreateScene: vi.fn()
}));

type Scene = Awaited<ReturnType<typeof isotipoCreateScene>>;
type Op = unknown[];
const scene = () => ({ resize: vi.fn(), render: vi.fn(), dispose: vi.fn(), stepDown: vi.fn() }) as unknown as Scene;
const table: HomeTemplateZone[] = [
  { id: 'a', isotipo: true, scene: 'chapter' },
  { id: 'b', isotipo: true, scene: 'outro' },
  { id: 'c' }
];
const page = (zones = table) => (
  <HomeTemplate zoneTable={zones}>
    <section data-zone='a'>
      <HomeTemplateAnchor zone='a'>A fallback</HomeTemplateAnchor>
    </section>
    <section data-zone='b'>
      <HomeTemplateAnchor zone='b'>B fallback</HomeTemplateAnchor>
    </section>
    <section data-zone='c'>C</section>
  </HomeTemplate>
);
const tokens: Record<string, string> = {
  '--logo-red': '#123',
  '--logo-red-shade': '#123456',
  '--color-primitive-red-neon': '#abc',
  '--color-primitive-red-light': '#abcdef'
};

let clock = 0;
let queue = new Map<number, FrameRequestCallback>();
let scroll = 0;
let hidden = false;
let anchorTop: number | undefined;
let scenes: Scene[] = [];
let recorders = new Map<HTMLCanvasElement, ReturnType<typeof recorder>>();

function recorder() {
  const ops: Op[] = [];
  const record =
    (name: string) =>
    (...args: unknown[]) => {
      ops.push([name, ...args]);
    };
  const state: Record<string, unknown> = { globalAlpha: 1, globalCompositeOperation: 'source-over' };
  const context = {
    clearRect: () => undefined,
    beginPath: () => undefined,
    arc: () => undefined,
    fill: () => undefined,
    rect: () => undefined,
    ellipse: () => undefined,
    createLinearGradient: () => ({ addColorStop: () => undefined }),
    createRadialGradient: () => ({ addColorStop: () => undefined }),
    save: record('save'),
    restore: record('restore'),
    translate: record('translate'),
    rotate: record('rotate'),
    scale: record('scale'),
    drawImage: (...args: unknown[]) => {
      ops.push(['drawImage', state.globalAlpha, ...args.slice(1)]);
    },
    fillRect: record('fillRect'),
    setTransform: record('setTransform'),
    get globalAlpha() {
      return state.globalAlpha;
    },
    set globalAlpha(value: unknown) {
      state.globalAlpha = value;
    },
    get globalCompositeOperation() {
      return state.globalCompositeOperation;
    },
    set globalCompositeOperation(value: unknown) {
      state.globalCompositeOperation = value;
    },
    set fillStyle(value: unknown) {
      ops.push(['fillStyle', typeof value === 'string' ? value : 'gradient']);
    }
  };
  return { ops, context: context as unknown as CanvasRenderingContext2D };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.clearAllMocks();
  clock = 100_000;
  scroll = 0;
  hidden = false;
  anchorTop = undefined;
  scenes = [];
  queue = new Map();
  recorders = new Map();
  let handle = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    queue.set(++handle, callback);
    return handle;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    queue.delete(id);
  });
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  let seed = 7;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  });
  vi.stubGlobal('innerHeight', 900);
  vi.stubGlobal('innerWidth', 1000);
  vi.stubGlobal('devicePixelRatio', 2);
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scroll });
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 2700 });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const anchor = this.classList.contains('eg-home-template-anchor');
    const id = anchor ? this.closest('[data-zone]')?.getAttribute('data-zone') : this.getAttribute('data-zone');
    const top = anchor ? (anchorTop ?? 100) : (id === 'a' ? 0 : id === 'b' ? 900 : 1800) - scroll;
    const left = anchor && id === 'b' ? 500 : 100;
    const width = anchor ? 200 : 1000;
    const height = anchor ? 200 : 900;
    return { top, left, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) };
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
      unobserve() {
        /* No resources. */
      }
      disconnect() {
        /* No resources. */
      }
    }
  );
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
    type: string
  ) {
    if (type !== '2d') {
      return {} as never;
    }
    let found = recorders.get(this);
    if (!found) {
      found = recorder();
      recorders.set(this, found);
    }
    return found.context as never;
  });
  const original = window.getComputedStyle;
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = original(element, pseudo);
    if (element.classList.contains('eg-home-template')) {
      const get = style.getPropertyValue.bind(style);
      vi.spyOn(style, 'getPropertyValue').mockImplementation((name) =>
        name in tokens ? (tokens[name] ?? '') : get(name)
      );
    }
    return style;
  });
  vi.mocked(isotipoCreateScene).mockImplementation(async () => {
    const created = scene();
    scenes.push(created);
    return created;
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** One animation frame: the clock moves by `interval` and every callback queued before it runs at that time. */
const frame = (interval: number) =>
  act(() => {
    clock += interval;
    for (const handle of [...queue.keys()]) {
      const callback = queue.get(handle);
      if (callback) {
        queue.delete(handle);
        callback(clock);
      }
    }
  });
const frames = (intervals: number[]) => {
  for (const interval of intervals) {
    frame(interval);
  }
};
const slow = 80;
const fast = 16;
const repeat = (interval: number, count: number) => new Array<number>(count).fill(interval);
/** Sets the scroll position and measures at once, so the zone changes without waiting for an animation frame. */
const jump = (value: number) => {
  scroll = value;
  fireEvent.load(window);
};
const visibility = (value: boolean) => {
  hidden = value;
  fireEvent(document, new Event('visibilitychange'));
};
const mount = async (zones = table) => {
  const view = render(page(zones));
  await act(async () => {
    /* Resolve the scene. */
  });
  return { view, created: scenes.at(-1) as Scene };
};
const steps = (created: Scene) => vi.mocked(created.stepDown).mock.calls.map(([step]) => step);
const renders = (created: Scene) => vi.mocked(created.render).mock.calls;
const ambientCanvas = (view: ReturnType<typeof render>) =>
  view.container.querySelectorAll('canvas')[0] as HTMLCanvasElement;
const store = (view: ReturnType<typeof render>) => [ambientCanvas(view).width, ambientCanvas(view).height];
const ambientFrames = (view: ReturnType<typeof render>) =>
  (recorders.get(ambientCanvas(view))?.ops ?? []).filter((op) => op[0] === 'fillStyle' && op[1] === '#101010').length;
// The ambient store of a 1000 × 900 viewport at device pixel ratio 2 is held by the area cap at the ratio
// sqrt(1920 × 1080 / (1000 × 900)); step 1 lowers it to 1.
const uncapped = [1517, 1366];
const capped = [1000, 900];

describe('S9: slow runs, measured by each loop on its own frames', () => {
  it('takes no isotipo step for four slow frames and a fast one, one step for five, and none for exactly 50 ms', async () => {
    const { created } = await mount();
    frames([fast, slow, slow, slow, slow, fast]);
    expect(created.stepDown).not.toHaveBeenCalled();
    frames(repeat(50, 8));
    expect(created.stepDown).not.toHaveBeenCalled();
    frames([slow, slow, slow, slow]);
    expect(created.stepDown).not.toHaveBeenCalled();
    frames([slow]);
    expect(steps(created)).toEqual([1]);
  });

  it('takes no ambient step for four slow frames and a fast one, one step for five, and none for exactly 50 ms', async () => {
    const { view } = await mount();
    jump(1800);
    expect(store(view)).toEqual(uncapped);
    frames([fast, slow, slow, slow, slow, fast, ...repeat(50, 8), slow, slow, slow, slow]);
    expect(store(view)).toEqual(uncapped);
    frames([slow]);
    expect(store(view)).toEqual(capped);
  });

  describe('excluded frames never count, even when their interval is huge', () => {
    it('isotipo: the first frame after the loop starts', async () => {
      const { created } = await mount();
      frames([1_000_000, slow, slow, slow, slow]);
      expect(created.stepDown).not.toHaveBeenCalled();
      frames([slow]);
      expect(steps(created)).toEqual([1]);
    });

    it('isotipo: the first frame after a hidden tab resumes, and the run before the stop is forgotten', async () => {
      const { created } = await mount();
      frames([fast, slow, slow, slow, slow]);
      visibility(true);
      frames([slow, slow]);
      clock += 3_600_000;
      visibility(false);
      frames([fast, slow, slow, slow, slow]);
      expect(created.stepDown).not.toHaveBeenCalled();
      frames([slow]);
      expect(steps(created)).toEqual([1]);
    });

    it('isotipo: the first frame after an offscreen pause (S4), and the run before the pause is forgotten', async () => {
      const { created } = await mount();
      frames([fast, slow, slow, slow]);
      // The anchors leave the viewport: one more frame draws the blank canvas, then the loop pauses.
      anchorTop = 5000;
      fireEvent.load(window);
      frames([slow]);
      expect(queue.size).toBe(0);
      expect(created.stepDown).not.toHaveBeenCalled();
      clock += 3_600_000;
      anchorTop = 100;
      fireEvent.load(window);
      frames([fast, slow, slow, slow, slow]);
      expect(created.stepDown).not.toHaveBeenCalled();
      frames([slow]);
      expect(steps(created)).toEqual([1]);
    });

    it('isotipo: the first frame after a zero-target stop, and the run before the stop is forgotten', async () => {
      const { created } = await mount();
      frames([fast, slow, slow, slow]);
      jump(1800);
      // The zone no longer owns the 3D layer: the loop stopped, so no isotipo frame renders.
      const rendered = renders(created).length;
      frames([fast, fast]);
      expect(renders(created).length).toBe(rendered);
      clock += 3_600_000;
      jump(0);
      frames([fast, slow, slow, slow, slow]);
      expect(created.stepDown).not.toHaveBeenCalled();
      frames([slow]);
      expect(steps(created)).toEqual([1]);
    });

    it('ambient: the first frame after the loop starts', async () => {
      const { view } = await mount();
      jump(1800);
      frames([1_000_000, slow, slow, slow, slow]);
      expect(store(view)).toEqual(uncapped);
      frames([slow]);
      expect(store(view)).toEqual(capped);
    });

    it('ambient: the first frame after a hidden tab resumes, and the run before the stop is forgotten', async () => {
      const { view } = await mount();
      jump(1800);
      frames([fast, slow, slow, slow, slow]);
      visibility(true);
      frames([slow, slow]);
      clock += 3_600_000;
      visibility(false);
      frames([fast, slow, slow, slow, slow]);
      expect(store(view)).toEqual(uncapped);
      frames([slow]);
      expect(store(view)).toEqual(capped);
    });

    it('ambient: the first frame after a zero-target stop, and the run before the stop is forgotten', async () => {
      const { view } = await mount();
      jump(1800);
      frames([fast, slow, slow, slow, slow]);
      jump(0);
      clock += 3_600_000;
      jump(1800);
      frames([fast, slow, slow, slow, slow]);
      expect(store(view)).toEqual(uncapped);
      frames([slow]);
      expect(store(view)).toEqual(capped);
    });
  });
});

describe('S10: the isotipo ladder', () => {
  it('takes one step per slow run, in order, and nothing more after the last one', async () => {
    const { created } = await mount();
    frames([fast]);
    for (const expected of [[1], [1, 2], [1, 2, 3]]) {
      frames(repeat(slow, 5));
      expect(steps(created)).toEqual(expected);
    }
    frames(repeat(slow, 60));
    expect(steps(created)).toEqual([1, 2, 3]);
  });

  it('applies a step to the frame that completes the slow run, before that frame renders', async () => {
    const { created } = await mount();
    frames([fast, slow, slow, slow, slow]);
    const rendered = renders(created).length;
    frames([slow]);
    expect(renders(created).length).toBe(rendered + 1);
    expect(vi.mocked(created.stepDown).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(created.render).mock.invocationCallOrder[rendered] ?? Number.NaN
    );
  });

  it('renders every frame through steps 1 and 2', async () => {
    const { created } = await mount();
    frames([fast, ...repeat(slow, 10)]);
    expect(steps(created)).toEqual([1, 2]);
    const rendered = renders(created).length;
    frames(repeat(fast, 12));
    expect(renders(created).length - rendered).toBe(12);
  });

  it('renders every second frame from step 3, starting with the frame that took the step', async () => {
    const { created } = await mount();
    frames([fast, ...repeat(slow, 10), ...repeat(slow, 4)]);
    const rendered = renders(created).length;
    frames([slow]);
    expect(steps(created)).toEqual([1, 2, 3]);
    expect(renders(created).length).toBe(rendered + 1);
    const cadence: boolean[] = [];
    for (let index = 0; index < 8; index++) {
      const before = renders(created).length;
      frames([fast]);
      cadence.push(renders(created).length > before);
    }
    expect(cadence).toEqual([false, true, false, true, false, true, false, true]);
  });

  it('renders the first frame after a restart, whatever the cadence it was throttled to', async () => {
    const { created } = await mount();
    frames([fast, ...repeat(slow, 15)]);
    expect(steps(created)).toEqual([1, 2, 3]);
    // The frame that took step 3 rendered, so the next one would be skipped; the tab is hidden before it comes.
    visibility(true);
    clock += 60_000;
    visibility(false);
    const rendered = renders(created).length;
    frames([fast]);
    expect(renders(created).length).toBe(rendered + 1);
    frames([fast]);
    expect(renders(created).length).toBe(rendered + 1);
    frames([fast]);
    expect(renders(created).length).toBe(rendered + 2);
    expect(steps(created)).toEqual([1, 2, 3]);
  });

  it('keeps the animation time advancing by real elapsed time through the frames it skips', async () => {
    const { created } = await mount();
    // Steps 1, 2 and 3 are taken on the 5th, 10th and 15th slow frame; the last one still renders.
    frames([fast, ...repeat(slow, 15)]);
    expect(steps(created)).toEqual([1, 2, 3]);
    const times = () => renders(created).map((call) => (call[3] as { time: number }).time);
    const intros = () => renders(created).map((call) => (call[3] as { intro: number }).intro);
    const gaps = (values: number[]) => values.slice(1).map((value, index) => value - (values[index] as number));
    // 20 ms callbacks: one is skipped, the next renders, and it moves the time by both.
    let from = times().length - 1;
    frames(repeat(20, 9));
    const fine = times().slice(from);
    expect(fine).toHaveLength(5);
    for (const gap of gaps(fine)) {
      expect(gap).toBeCloseTo(0.04, 9);
    }
    expect((fine.at(-1) as number) - (fine[0] as number)).toBeCloseTo(0.16, 9);
    // 80 ms callbacks: each callback counts for at most 50 ms, as it does without the throttle.
    from = times().length - 1;
    frames(repeat(slow, 9));
    const [straddle, ...steady] = gaps(times().slice(from));
    // The first gap covers the skipped 20 ms callback (0.02 s) and the 80 ms callback that renders (capped at 0.05 s).
    expect(straddle).toBeCloseTo(0.07, 9);
    expect(steady.length).toBeGreaterThan(2);
    for (const gap of steady) {
      expect(gap).toBeCloseTo(0.1, 9);
    }
    // The intro accumulated over the skipped callbacks too, and is clamped at 1.
    expect(Math.max(...intros())).toBe(1);
    expect(intros().at(-1)).toBe(1);
  });

  it('keeps the pose of the travel: the throttled frame renders the pose of its own scroll position', async () => {
    const { created } = await mount();
    frames([fast, ...repeat(slow, 15), fast]);
    const rendered = renders(created).length;
    scroll = 337.5;
    fireEvent.scroll(window);
    frames(repeat(fast, 6));
    const last = renders(created).at(-1);
    expect(renders(created).length).toBeGreaterThan(rendered);
    expect((last?.[4] as { anchor: { left: number } }).anchor.left).toBeCloseTo(300);
  });
});

describe('S10: the ambient ladder', () => {
  it('keeps the store until a slow run completes, then caps the ratio at 1 on that frame', async () => {
    const { view } = await mount();
    jump(1800);
    expect(store(view)).toEqual(uncapped);
    frames([fast, slow, slow, slow, slow]);
    expect(store(view)).toEqual(uncapped);
    frames([slow]);
    expect(store(view)).toEqual(capped);
  });

  it('draws every frame through step 1, and every second frame from step 2', async () => {
    const { view } = await mount();
    jump(1800);
    frames([fast, ...repeat(slow, 5)]);
    const drawn = ambientFrames(view);
    frames(repeat(fast, 6));
    expect(ambientFrames(view) - drawn).toBe(6);
    frames(repeat(slow, 4));
    expect(store(view)).toEqual(capped);
    const stepped = ambientFrames(view);
    frames([slow]);
    expect(ambientFrames(view)).toBe(stepped + 1);
    const cadence: boolean[] = [];
    for (let index = 0; index < 8; index++) {
      const before = ambientFrames(view);
      frames([fast]);
      cadence.push(ambientFrames(view) > before);
    }
    expect(cadence).toEqual([false, true, false, true, false, true, false, true]);
  });

  it('takes nothing after the last step', async () => {
    const { view } = await mount();
    jump(1800);
    frames([fast, ...repeat(slow, 10)]);
    frames(repeat(slow, 60));
    expect(store(view)).toEqual(capped);
    const drawn = ambientFrames(view);
    frames(repeat(fast, 10));
    expect(ambientFrames(view) - drawn).toBe(5);
  });
});

describe('S11: monotonic per mount, independent per loop', () => {
  it('never steps up while mounted: fast frames undo nothing', async () => {
    const { created } = await mount();
    frames([fast, ...repeat(slow, 5)]);
    frames(repeat(fast, 200));
    expect(steps(created)).toEqual([1]);
    frames(repeat(slow, 10));
    expect(steps(created)).toEqual([1, 2, 3]);
    const rendered = renders(created).length;
    frames(repeat(fast, 60));
    expect(steps(created)).toEqual([1, 2, 3]);
    expect(renders(created).length - rendered).toBe(30);
  });

  it('never lowers the ambient step either', async () => {
    const { view } = await mount();
    jump(1800);
    frames([fast, ...repeat(slow, 10)]);
    frames(repeat(fast, 200));
    expect(store(view)).toEqual(capped);
    const drawn = ambientFrames(view);
    frames(repeat(fast, 60));
    expect(ambientFrames(view) - drawn).toBe(30);
  });

  it('starts a remounted template at full quality for both loops', async () => {
    const first = await mount();
    frames([fast, ...repeat(slow, 15)]);
    expect(steps(first.created)).toEqual([1, 2, 3]);
    jump(1800);
    frames([fast, ...repeat(slow, 10)]);
    expect(store(first.view)).toEqual(capped);
    first.view.unmount();
    scroll = 0;
    const second = await mount();
    expect(steps(second.created)).toEqual([]);
    const rendered = renders(second.created).length;
    frames([fast, fast, fast, fast, fast, fast]);
    expect(renders(second.created).length - rendered).toBe(6);
    // The ladder starts again: the first slow run takes step 1, not step 4.
    frames(repeat(slow, 5));
    expect(steps(second.created)).toEqual([1]);
    jump(1800);
    expect(store(second.view)).toEqual(uncapped);
  });

  it('keeps the isotipo step when the zone table changes and the scene is rebuilt', async () => {
    const { view, created } = await mount();
    frames([fast, ...repeat(slow, 10)]);
    expect(steps(created)).toEqual([1, 2]);
    view.rerender(page([...table]));
    await act(async () => {
      /* Resolve the rebuilt scene. */
    });
    const rebuilt = scenes.at(-1) as Scene;
    expect(rebuilt).not.toBe(created);
    // The new scene is brought to the reached step before its first frame.
    expect(steps(rebuilt)).toEqual([2]);
    frames([fast, fast, fast, fast]);
    expect(renders(rebuilt).length).toBeGreaterThan(0);
    expect(vi.mocked(rebuilt.stepDown).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(rebuilt.render).mock.invocationCallOrder[0] ?? Number.NaN
    );
    // Only a new slow run goes further, and the throttle of step 3 is still its own.
    frames(repeat(slow, 5));
    expect(steps(rebuilt)).toEqual([2, 3]);
    const rendered = renders(rebuilt).length;
    frames(repeat(fast, 10));
    expect(renders(rebuilt).length - rendered).toBe(5);
  });

  it('keeps fixed placement on one scene and one quality ladder across a mode switch and suspension', async () => {
    const travel = page();
    const fixed = cloneElement(travel, { isotipoPlacement: 'fixed' });
    const view = render(fixed);
    await act(async () => {
      /* Resolve the scene. */
    });
    const created = scenes.at(-1) as Scene;
    frames([fast, ...repeat(slow, 15)]);
    expect(steps(created)).toEqual([1, 2, 3]);
    expect(view.getByText('B fallback')).not.toHaveAttribute('data-state');
    view.rerender(travel);
    frames(repeat(fast, 4));
    expect(view.getByText('B fallback')).toHaveAttribute('data-state', 'painted');
    visibility(true);
    expect(queue.size).toBe(0);
    view.rerender(fixed);
    expect(queue.size).toBe(0);
    visibility(false);
    const rendered = renders(created).length;
    frames(repeat(fast, 10));
    expect(renders(created).length - rendered).toBe(5);
    expect(queue.size).toBe(1);
    expect(steps(created)).toEqual([1, 2, 3]);
    expect(isotipoCreateScene).toHaveBeenCalledOnce();
  });

  it('keeps the steps of both loops on a viewport resize', async () => {
    const { view, created } = await mount();
    frames([fast, ...repeat(slow, 15)]);
    expect(steps(created)).toEqual([1, 2, 3]);
    jump(1800);
    frames([fast, ...repeat(slow, 10)]);
    expect(store(view)).toEqual(capped);
    vi.stubGlobal('innerWidth', 1200);
    fireEvent(window, new Event('resize'));
    act(() => {
      vi.advanceTimersByTime(150);
    });
    // 1200 × 900 at ratio 2 is held by the area cap, and the step caps it at 1: the new store is 1200 × 900.
    expect(store(view)).toEqual([1200, 900]);
    const drawn = ambientFrames(view);
    frames(repeat(fast, 10));
    expect(ambientFrames(view) - drawn).toBe(5);
    jump(0);
    expect(vi.mocked(created.resize).mock.calls.at(-1)).toEqual([1200, 900, 2, false]);
    const rendered = renders(created).length;
    frames(repeat(fast, 10));
    expect(steps(created)).toEqual([1, 2, 3]);
    expect(renders(created).length - rendered).toBe(5);
  });

  it('steps the two loops independently, each from its own frames and on its own ladder', async () => {
    const { view, created } = await mount();
    frames([fast, ...repeat(slow, 5)]);
    expect(steps(created)).toEqual([1]);
    // The ambient layer starts at full quality although the isotipo already stepped.
    jump(1800);
    expect(store(view)).toEqual(uncapped);
    frames([fast, ...repeat(slow, 5)]);
    expect(store(view)).toEqual(capped);
    expect(steps(created)).toEqual([1]);
    // The isotipo goes on from its own step, and the ambient step stays where it was.
    jump(0);
    frames([fast, ...repeat(slow, 5)]);
    expect(steps(created)).toEqual([1, 2]);
    expect(store(view)).toEqual(capped);
    const rendered = renders(created).length;
    frames(repeat(fast, 6));
    expect(renders(created).length - rendered).toBe(6);
    jump(1800);
    const drawn = ambientFrames(view);
    frames([fast, fast, fast, fast]);
    expect(ambientFrames(view) - drawn).toBe(4);
    frames(repeat(slow, 5));
    expect(steps(created)).toEqual([1, 2]);
    const stepped = ambientFrames(view);
    frames(repeat(fast, 6));
    expect(ambientFrames(view) - stepped).toBe(3);
  });
});

describe('S12: a machine whose frames stay at or below 50 ms is unchanged', () => {
  // Frames that never exceed 50 ms, with frames of exactly 50 ms among them.
  const cycle = [16, 17, 33, 50, 16, 20, 49, 50, 12, 16];
  const fastRun = (count: number) =>
    frames(Array.from({ length: count }, (_, index) => cycle[index % cycle.length] as number));
  const digest = (value: unknown) => {
    let hash = 0x811c9dc5;
    for (const char of JSON.stringify(value)) {
      hash ^= char.charCodeAt(0);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash.toString(16);
  };

  it('takes no isotipo step and renders the inputs it rendered before over a long run', async () => {
    const { created } = await mount();
    fastRun(300);
    expect(created.stepDown).not.toHaveBeenCalled();
    const calls = renders(created);
    expect(calls).toHaveLength(300);
    // Pinned with the code of 0.2.15 (the frame loop before the budget), same frames and same positions.
    const animation = (index: number) => (calls[index]?.[3] as { time: number; intro: number }) ?? null;
    expect([0, 1, 2, 10, 150, 299].map((index) => [animation(index).time, animation(index).intro])).toEqual([
      [0, 0],
      [0.017, 0.014166666666666668],
      [0.05, 0.04166666666666667],
      [0.279, 0.23250000000000004],
      [4.184999999999996, 1],
      [8.353999999999996, 1]
    ]);
    expect(digest(calls)).toBe('f83f71ff');
  });

  it('keeps the ambient store and draws every frame over a long run, with the operations it drew before', async () => {
    const { view } = await mount();
    jump(1800);
    const before = store(view);
    fastRun(300);
    expect(store(view)).toEqual(before);
    expect(store(view)).toEqual(uncapped);
    expect(ambientFrames(view)).toBe(300);
    // Pinned with the code of 0.2.15: the digest of every operation drawn, with the same frames and random sequence.
    expect(digest(recorders.get(ambientCanvas(view))?.ops)).toBe('6e99d91');
  });

  it('takes no step in either loop across zone changes while the frames stay fast', async () => {
    const { view, created } = await mount();
    for (const position of [0, 337.5, 675, 1800, 0]) {
      jump(position);
      fastRun(40);
    }
    expect(created.stepDown).not.toHaveBeenCalled();
    expect(store(view)).toEqual(uncapped);
  });
});

describe('S6: reduced motion keeps both loops stopped', () => {
  it('schedules no frame, so nothing can step, however slow the clock', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    );
    const { created } = await mount();
    expect(queue.size).toBe(0);
    frames(repeat(slow, 12));
    jump(1800);
    frames(repeat(slow, 12));
    expect(created.stepDown).not.toHaveBeenCalled();
    expect(queue.size).toBe(0);
    expect(renders(created).length).toBeGreaterThan(0);
    expect(renders(created).every((call) => call[2] === true)).toBe(true);
  });
});

describe('verifier probes', () => {
  it('S9/S12: four slow frames then a fast one, repeated, never steps', async () => {
    const { view, created } = await mount();
    for (let i = 0; i < 130; i++) {
      frames([...repeat(slow, 4), fast]);
    }
    jump(1800);
    for (let i = 0; i < 130; i++) {
      frames([...repeat(slow, 4), fast]);
    }
    expect(created.stepDown).not.toHaveBeenCalled();
    expect(store(view)).toEqual(uncapped);
  });

  it('S10: after the last step a loop never queues more than one frame and a long gap stays bounded', async () => {
    const { created } = await mount();
    frame(fast);
    frames(repeat(slow, 15));
    expect(steps(created)).toEqual([1, 2, 3]);
    let max = 0;
    for (let i = 0; i < 200; i++) {
      frame(i % 7 === 0 ? 10_000 : fast);
      max = Math.max(max, queue.size);
    }
    const times = renders(created).map((call) => (call[3] as { time: number }).time);
    expect(max).toBeLessThanOrEqual(1);
    expect(Math.max(...times.slice(1).map((time, i) => time - (times[i] as number)))).toBeLessThanOrEqual(0.1 + 1e-9);
  });
});
