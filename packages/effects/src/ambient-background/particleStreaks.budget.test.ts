import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import { createFrameBudget, type FrameBudget } from '../home-template/frameBudget';
import { ambientProfiles, createParticleStreaks } from './particleStreaks';

// Ambient side of the frame-budget ladder (#585, phase 2, S9 and S10): an owner that hands the engine a frame budget
// gets (1) a backing ratio capped at 1 and (2) every second frame drawn, with the motion still advancing by real
// elapsed time; an engine without a budget (AmbientBackground) never changes. The frame clock is a manual rAF queue,
// so every timestamp below is exact.
const colors = {
  backgroundColor: '#101010',
  backgroundGlowColor: '#336699',
  lineColor: '#ffffff',
  lineGlowColor: '#ff0000',
  squareColor: '#00ff00',
  squareGlowColor: '#0000ff'
};
type Op = unknown[];
type Recorder = { ops: Op[]; gradients: number[][]; context: CanvasRenderingContext2D };

describe('ambient engine frame budget', () => {
  let clock: number;
  let queue: Map<number, FrameRequestCallback>;
  let recorders: Map<HTMLCanvasElement, Recorder>;
  let random: MockInstance<() => number>;

  const recorder = (): Recorder => {
    const ops: Op[] = [];
    const gradients: number[][] = [];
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
      createRadialGradient: (...args: number[]) => {
        gradients.push(args);
        return { addColorStop: () => undefined };
      },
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
    } as unknown as CanvasRenderingContext2D;
    return { ops, gradients, context };
  };

  beforeEach(() => {
    clock = 100_000;
    queue = new Map();
    recorders = new Map();
    let id = 0;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      queue.set(++id, callback);
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (handle: number) => {
      queue.delete(handle);
    });
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
      let found = recorders.get(this);
      if (!found) {
        found = recorder();
        recorders.set(this, found);
      }
      return found.context as never;
    });
    random = vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  /** One animation frame: the clock moves by `interval` and every callback queued before it runs at that time. */
  const flush = (interval: number) => {
    clock += interval;
    for (const handle of [...queue.keys()]) {
      const callback = queue.get(handle);
      if (callback) {
        queue.delete(handle);
        callback(clock);
      }
    }
  };
  const frames = (intervals: number[]) => {
    for (const interval of intervals) {
      flush(interval);
    }
  };
  const slow = 80;
  const fast = 16;
  /** The first frame after a start has no interval; five slow frames after it complete the first slow run. */
  const slowRun = () => frames([fast, ...new Array<number>(5).fill(slow)]);

  const engineFor = (budget?: FrameBudget, size?: [number, number, number]) => {
    const canvas = document.createElement('canvas');
    const engine = createParticleStreaks(canvas, colors, ambientProfiles.base, vi.fn(), budget);
    if (!engine) {
      throw new Error('Missing engine');
    }
    if (size) {
      engine.resize(...size);
    }
    const found = () => {
      const result = recorders.get(canvas);
      if (!result) {
        throw new Error('Missing recorder');
      }
      return result;
    };
    return { canvas, engine, ops: () => found().ops, gradients: () => found().gradients };
  };
  // Every drawn frame starts by filling the background colour, then its glow: one solid fill per drawn frame.
  const drawnFrames = (ops: Op[]) =>
    ops.filter((op) => op[0] === 'fillStyle' && op[1] === colors.backgroundColor).length;
  const lastTransform = (ops: Op[]) => ops.filter((op) => op[0] === 'setTransform').at(-1);

  describe('S10 step 1: backing ratio cap 1', () => {
    it('keeps the ratio of the viewport until a slow run completes, and lowers it to 1 on that frame', () => {
      const budget = createFrameBudget(2);
      const { canvas, engine, ops } = engineFor(budget, [1280, 720, 2]);
      expect([canvas.width, canvas.height]).toEqual([1920, 1080]);
      expect(lastTransform(ops())).toEqual(['setTransform', 1.5, 0, 0, 1.5, 0, 0]);
      engine.start();
      frames([fast, slow, slow, slow, slow]);
      expect([canvas.width, canvas.height]).toEqual([1920, 1080]);
      expect(budget.step).toBe(0);
      flush(slow);
      expect(budget.step).toBe(1);
      expect([canvas.width, canvas.height]).toEqual([1280, 720]);
      expect(lastTransform(ops())).toEqual(['setTransform', 1, 0, 0, 1, 0, 0]);
      engine.dispose();
    });

    it('draws the frame that takes the step at the new ratio, in CSS pixels, and keeps the particles', () => {
      const budget = createFrameBudget(2);
      const { engine, ops } = engineFor(budget, [1280, 720, 2]);
      engine.start();
      frames([fast, slow, slow, slow, slow]);
      const randomCalls = random.mock.calls.length;
      const before = ops().length;
      flush(slow);
      const frame = ops().slice(before);
      // The transform is set before anything is drawn, and the background still covers the whole CSS viewport.
      expect(frame[0]).toEqual(['setTransform', 1, 0, 0, 1, 0, 0]);
      expect(frame.find((op) => op[0] === 'fillRect')).toEqual(['fillRect', 0, 0, 1280, 720]);
      // Lowering the store is not a restart: no particle is created, so none jumps.
      expect(random.mock.calls.length).toBe(randomCalls);
      engine.dispose();
    });

    it('creates the glow gradient once more for the new store and then reuses it', () => {
      const budget = createFrameBudget(2);
      const { engine, gradients } = engineFor(budget, [1280, 720, 2]);
      const glows = () => gradients().filter((args) => args[2] === 10);
      engine.start();
      frames([fast, slow, slow, slow, slow]);
      expect(glows()).toHaveLength(1);
      frames([slow, fast, fast, fast]);
      expect(glows()).toHaveLength(2);
      engine.dispose();
    });

    it('keeps the cap on every later resize and never raises a ratio below 1', () => {
      const budget = createFrameBudget(2);
      const { canvas, engine, ops } = engineFor(budget, [1280, 720, 2]);
      engine.start();
      slowRun();
      expect(budget.step).toBe(1);
      expect(engine.resize(800, 600, 2)).toBe(true);
      expect([canvas.width, canvas.height]).toEqual([800, 600]);
      expect(lastTransform(ops())).toEqual(['setTransform', 1, 0, 0, 1, 0, 0]);
      expect(engine.resize(800, 600, 0.75)).toBe(true);
      expect([canvas.width, canvas.height]).toEqual([600, 450]);
      expect(engine.resize(3840, 2160, 1)).toBe(true);
      expect([canvas.width, canvas.height]).toEqual([1920, 1080]);
      expect(lastTransform(ops())).toEqual(['setTransform', 0.5, 0, 0, 0.5, 0, 0]);
      // The notification still reports only a real change of the effective size.
      expect(engine.resize(3840, 2160, 2)).toBe(false);
      engine.dispose();
    });

    it('never raises a store that is already below ratio 1 when the step is taken', () => {
      const budget = createFrameBudget(2);
      const { canvas, engine, ops } = engineFor(budget, [1280, 720, 0.75]);
      expect([canvas.width, canvas.height]).toEqual([960, 540]);
      engine.start();
      slowRun();
      expect(budget.step).toBe(1);
      expect([canvas.width, canvas.height]).toEqual([960, 540]);
      expect(lastTransform(ops())).toEqual(['setTransform', 0.75, 0, 0, 0.75, 0, 0]);
      engine.dispose();
    });

    it('writes nothing when the viewport is already at ratio 1', () => {
      const budget = createFrameBudget(2);
      const { canvas, engine, ops, gradients } = engineFor(budget, [1920, 1080, 1]);
      engine.start();
      frames([fast, slow, slow, slow, slow]);
      const transforms = ops().filter((op) => op[0] === 'setTransform').length;
      const glows = gradients().filter((args) => args[2] === 10).length;
      flush(slow);
      expect(budget.step).toBe(1);
      expect([canvas.width, canvas.height]).toEqual([1920, 1080]);
      expect(ops().filter((op) => op[0] === 'setTransform')).toHaveLength(transforms);
      expect(gradients().filter((args) => args[2] === 10)).toHaveLength(glows);
      engine.dispose();
    });

    it('applies the cap to the first resize when the step comes before any resize', () => {
      const budget = createFrameBudget(2);
      const { canvas, engine } = engineFor(budget);
      engine.start();
      slowRun();
      expect(budget.step).toBe(1);
      expect([canvas.width, canvas.height]).toEqual([300, 150]);
      engine.resize(1280, 720, 2);
      expect([canvas.width, canvas.height]).toEqual([1280, 720]);
      engine.dispose();
    });
  });

  describe('S10 step 2: every second frame, motion by real elapsed time', () => {
    const steppedTwice = () => {
      const budget = createFrameBudget(2);
      const made = engineFor(budget, [1280, 720, 2]);
      made.engine.start();
      slowRun();
      frames(new Array<number>(5).fill(slow));
      return { budget, ...made };
    };

    it('draws the frame that takes the step, then every second frame', () => {
      const { budget, engine, ops } = steppedTwice();
      expect(budget.step).toBe(2);
      // The frame that completed the second run was drawn: the one after it is not, and so on.
      const drawn: boolean[] = [];
      for (let index = 0; index < 8; index++) {
        const before = drawnFrames(ops());
        flush(fast);
        drawn.push(drawnFrames(ops()) > before);
      }
      expect(drawn).toEqual([false, true, false, true, false, true, false, true]);
      engine.dispose();
    });

    it('lands where an engine that draws every frame is on each callback it draws', () => {
      const budget = createFrameBudget(2);
      const throttled = engineFor(budget, [1280, 720, 2]);
      const reference = engineFor(undefined, [1280, 720, 2]);
      throttled.engine.start();
      reference.engine.start();
      const translations = (ops: Op[]) =>
        ops.filter((op) => op[0] === 'translate').map((op) => op.slice(1) as number[]);
      const history: { throttled: number[][]; reference: number[][] }[] = [];
      // The engine under test steps twice in the first eleven slow frames; then the same frames reach both engines.
      for (const interval of [fast, ...new Array<number>(11).fill(slow), 20, 20, 20, 20, 20, 20]) {
        const before = {
          throttled: translations(throttled.ops()).length,
          reference: translations(reference.ops()).length
        };
        flush(interval);
        history.push({
          throttled: translations(throttled.ops()).slice(before.throttled),
          reference: translations(reference.ops()).slice(before.reference)
        });
      }
      expect(budget.step).toBe(2);
      const tail = history.slice(-6);
      expect(tail.map((entry) => entry.throttled.length > 0)).toEqual([true, false, true, false, true, false]);
      for (const entry of tail) {
        expect(entry.reference.length).toBeGreaterThan(0);
        if (entry.throttled.length === 0) {
          continue;
        }
        expect(entry.throttled).toHaveLength(entry.reference.length);
        entry.throttled.forEach((point, index) => {
          point.forEach((value, axis) => {
            expect(value).toBeCloseTo(entry.reference[index]?.[axis] ?? Number.NaN, 6);
          });
        });
      }
      throttled.engine.dispose();
      reference.engine.dispose();
    });

    // With Math.random fixed at 0.5 every line moves at rand(1.5, 4.5) × 60 = 180 px/s along (cos 225°, sin 225°).
    const lineStep = (before: Op[], after: Op[]) => {
      const first = (ops: Op[]) => ops.find((op) => op[0] === 'translate') as [string, number, number];
      const a = first(before);
      const b = first(after);
      return { dx: b[1] - a[1], dy: b[2] - a[2], length: Math.hypot(b[1] - a[1], b[2] - a[2]) };
    };
    /** The operations of the one frame a callback `interval` ms after the previous one draws. */
    const frameAfter = (ops: () => Op[], interval: number) => {
      const before = ops().length;
      flush(interval);
      return ops().slice(before);
    };

    it.each([
      [20, 180 * 0.04],
      [80, 180 * 0.16],
      [300, 180 * 0.2]
    ])(
      'moves a line by its speed times the elapsed time of the two callbacks a drawn frame covers (%i ms)',
      (interval, expected) => {
        const { engine, ops } = steppedTwice();
        // The callback after the step is skipped and the next one is drawn; each callback counts at most 0.1 s.
        expect(frameAfter(ops, fast)).toEqual([]);
        const a = frameAfter(ops, fast);
        expect(a.some((op) => op[0] === 'translate')).toBe(true);
        expect(frameAfter(ops, interval)).toEqual([]);
        const moved = lineStep(a, frameAfter(ops, interval));
        expect(moved.length).toBeCloseTo(expected, 6);
        expect(moved.dx).toBeCloseTo(-expected * Math.SQRT1_2, 6);
        expect(moved.dy).toBeCloseTo(-expected * Math.SQRT1_2, 6);
        engine.dispose();
      }
    );

    it('starts a restart from the frame it covers: the time of a skipped frame is not carried across it', () => {
      const { engine, ops } = steppedTwice();
      const lastDrawn = () =>
        ops().slice(
          ops()
            .map((op) => op[0] === 'fillStyle' && op[1] === colors.backgroundColor)
            .lastIndexOf(true)
        );
      const before = lastDrawn();
      // The next callback is skipped: it holds 16 ms of time that the stop below drops with the run it belonged to.
      expect(frameAfter(ops, fast)).toEqual([]);
      engine.stop();
      engine.start();
      const moved = lineStep(before, frameAfter(ops, 20));
      expect(moved.length).toBeCloseTo(180 * 0.02, 6);
      engine.dispose();
    });

    it('takes no further step after the last one: the cap and the cadence stay', () => {
      const { budget, canvas, engine, ops } = steppedTwice();
      frames(new Array<number>(30).fill(slow));
      expect(budget.step).toBe(2);
      expect([canvas.width, canvas.height]).toEqual([1280, 720]);
      const before = drawnFrames(ops());
      frames(new Array<number>(10).fill(fast));
      expect(drawnFrames(ops()) - before).toBe(5);
      engine.dispose();
    });

    it('draws the first frame after a restart, and a static render, whatever the cadence', () => {
      const { engine, ops } = steppedTwice();
      engine.stop();
      engine.start();
      const before = drawnFrames(ops());
      flush(fast);
      expect(drawnFrames(ops())).toBe(before + 1);
      flush(fast);
      expect(drawnFrames(ops())).toBe(before + 1);
      engine.stop();
      engine.renderOnce();
      expect(drawnFrames(ops())).toBe(before + 2);
      engine.dispose();
    });
  });

  describe('S9 exclusions at the engine', () => {
    it('does not measure the first frame after a start, however long after the start it comes', () => {
      const budget = createFrameBudget(2);
      const { engine } = engineFor(budget, [800, 600, 1]);
      engine.start();
      frames([600_000, slow, slow, slow, slow]);
      expect(budget.step).toBe(0);
      flush(slow);
      expect(budget.step).toBe(1);
      engine.dispose();
    });

    it('does not measure the first frame after a stop and a start, such as a hidden tab or a zero target', () => {
      const budget = createFrameBudget(2);
      const { engine } = engineFor(budget, [800, 600, 1]);
      engine.start();
      frames([fast, slow, slow, slow, slow]);
      engine.stop();
      clock += 3_600_000;
      engine.start();
      // The run in progress ended with the stop: the frames after the restart count from zero.
      frames([fast, slow, slow, slow, slow]);
      expect(budget.step).toBe(0);
      flush(slow);
      expect(budget.step).toBe(1);
      engine.dispose();
    });

    it('feeds the budget every callback timestamp once and resets it on every start and stop', () => {
      const frame = vi.fn(() => false);
      const reset = vi.fn();
      const budget: FrameBudget = { step: 0, frame, reset };
      const { engine } = engineFor(budget, [800, 600, 1]);
      engine.start();
      expect(reset).toHaveBeenCalledTimes(1);
      frames([fast, 20, 30]);
      expect(frame.mock.calls).toEqual([[100_016], [100_036], [100_066]]);
      engine.stop();
      expect(reset).toHaveBeenCalledTimes(2);
      frames([fast, fast]);
      expect(frame).toHaveBeenCalledTimes(3);
      engine.start();
      expect(reset).toHaveBeenCalledTimes(3);
      engine.dispose();
    });
  });

  describe('S12: an engine that takes no step draws what it drew before', () => {
    // 200 frames that never exceed 50 ms, including frames of exactly 50 ms.
    const cycle = [16, 17, 33, 50, 16, 20, 49, 50, 12, 16];
    const intervals = Array.from({ length: 200 }, (_, index) => cycle[index % cycle.length] as number);
    const run = (budget?: FrameBudget) => {
      let seed = 12345;
      random.mockImplementation(() => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      });
      const made = engineFor(budget, [1280, 720, 2]);
      made.engine.start();
      frames(intervals);
      made.engine.stop();
      made.engine.dispose();
      return made;
    };

    const digest = (value: unknown) => {
      let hash = 0x811c9dc5;
      for (const char of JSON.stringify(value)) {
        hash ^= char.charCodeAt(0);
        hash = Math.imul(hash, 0x01000193) >>> 0;
      }
      return hash.toString(16);
    };

    it('draws the operations it drew in 0.2.15 when it has no budget, as AmbientBackground does', () => {
      const without = run();
      expect(without.ops().length).toBeGreaterThan(0);
      // Pinned with the engine of 0.2.15: the digest of every operation of the 200 frames above.
      expect(digest(without.ops())).toBe('1945ae3c');
    });

    it('draws the same operations with a budget that never steps as without one', () => {
      const budget = createFrameBudget(2);
      const without = run();
      clock = 100_000;
      const withBudget = run(budget);
      expect(budget.step).toBe(0);
      expect(withBudget.canvas.width).toBe(without.canvas.width);
      expect(withBudget.ops().length).toBe(without.ops().length);
      expect(withBudget.ops()).toEqual(without.ops());
      expect(drawnFrames(withBudget.ops())).toBe(200);
    });

    it('never steps an engine that has no budget, however slow its frames are', () => {
      const { canvas, engine, ops } = engineFor(undefined, [1280, 720, 2]);
      engine.start();
      frames([fast, ...new Array<number>(40).fill(200)]);
      expect([canvas.width, canvas.height]).toEqual([1920, 1080]);
      expect(drawnFrames(ops())).toBe(41);
      engine.dispose();
    });
  });
});
