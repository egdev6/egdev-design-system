import { describe, expect, it } from 'vitest';
import {
  ambientSteps,
  createFrameBudget,
  type FrameBudget,
  isotipoSteps,
  slowFrameMs,
  slowRunFrames
} from './frameBudget';

// The detector is pure: it owns no timer and no rAF, so every case below is a list of frame timestamps. A timeline
// feeds a detector: `run` sends one frame per interval, the first one after a start (or a gap) being the first frame
// of the loop, whose interval does not exist; it returns, per interval, whether that frame took a step.
const timeline = (budget: FrameBudget, start = 1000) => {
  let now = start;
  let started = false;
  return {
    run(intervals: number[]) {
      if (!started) {
        budget.frame(now);
        started = true;
      }
      return intervals.map((interval) => {
        now += interval;
        return budget.frame(now);
      });
    },
    /** The loop stops, `ms` pass, and its next frame is the first one after a start. */
    gap(ms: number) {
      now += ms;
      started = false;
    }
  };
};
const slow = 80;
const fast = 16;

describe('frame budget thresholds', () => {
  it('names the S9 thresholds and the S10 ladder sizes', () => {
    expect(slowFrameMs).toBe(50);
    expect(slowRunFrames).toBe(5);
    expect(isotipoSteps).toBe(3);
    expect(ambientSteps).toBe(2);
  });
});

describe('slow-run detection (S9)', () => {
  it('takes no step for four slow frames followed by a fast one', () => {
    const budget = createFrameBudget(3);
    expect(timeline(budget).run([slow, slow, slow, slow, fast])).toEqual([false, false, false, false, false]);
    expect(budget.step).toBe(0);
  });

  it('takes one step on the fifth consecutive slow frame, and only then', () => {
    const budget = createFrameBudget(3);
    expect(timeline(budget).run([slow, slow, slow, slow, slow])).toEqual([false, false, false, false, true]);
    expect(budget.step).toBe(1);
  });

  it('treats exactly 50 ms as not slow and anything above it as slow', () => {
    const exact = createFrameBudget(3);
    expect(timeline(exact).run(new Array(12).fill(50))).toEqual(new Array(12).fill(false));
    expect(exact.step).toBe(0);
    const above = createFrameBudget(3);
    expect(timeline(above).run(new Array(5).fill(50.001))).toEqual([false, false, false, false, true]);
    // A frame of exactly 50 ms resets the run like any other fast frame.
    const reset = createFrameBudget(3);
    expect(timeline(reset).run([slow, slow, slow, slow, 50, slow, slow, slow, slow])).toEqual(new Array(9).fill(false));
    expect(reset.step).toBe(0);
  });

  it('lets a fast frame reset the run', () => {
    const budget = createFrameBudget(3);
    const frames = timeline(budget);
    expect(frames.run([slow, slow, slow, slow, fast, slow, slow, slow, slow])).toEqual(new Array(9).fill(false));
    expect(budget.step).toBe(0);
    // The run after the fast frame was at four: one more slow frame completes it.
    expect(frames.run([slow])).toEqual([true]);
    expect(budget.step).toBe(1);
  });

  it('starts a new run after each step: one step per slow run', () => {
    const budget = createFrameBudget(3);
    expect(timeline(budget).run(new Array(10).fill(slow))).toEqual([
      false,
      false,
      false,
      false,
      true,
      false,
      false,
      false,
      false,
      true
    ]);
    expect(budget.step).toBe(2);
  });

  it('does not measure the first frame after a start, however far its timestamp is', () => {
    const budget = createFrameBudget(3);
    const frames = timeline(budget, 5_000_000);
    // The first timestamp is the first frame: there is no previous frame, so it has no interval at all.
    expect(frames.run([slow, slow, slow, slow])).toEqual([false, false, false, false]);
    expect(budget.step).toBe(0);
    expect(frames.run([slow])).toEqual([true]);
  });

  it('does not count the first frame after reset() and ends the run in progress', () => {
    const budget = createFrameBudget(3);
    const frames = timeline(budget);
    frames.run([slow, slow, slow, slow]);
    // A hidden tab, an offscreen pause or a zero-target stop: the loop stops, and its next frame comes much later.
    budget.reset();
    frames.gap(900_000);
    expect(frames.run([slow, slow, slow, slow])).toEqual([false, false, false, false]);
    expect(budget.step).toBe(0);
    expect(frames.run([slow])).toEqual([true]);
  });

  it('does not count a huge interval across reset(), with fast frames before it', () => {
    const budget = createFrameBudget(3);
    budget.frame(0);
    budget.frame(16);
    budget.reset();
    // 10 minutes later: the resume frame is not measured, and the next slow frames start a fresh run of five.
    const resumed = [600_000, 600_080, 600_160, 600_240, 600_320].map((now) => budget.frame(now));
    expect(resumed).toEqual([false, false, false, false, false]);
    expect(budget.frame(600_400)).toBe(true);
  });

  it('is monotonic: the step never decreases and reset() keeps it', () => {
    const budget = createFrameBudget(3);
    const frames = timeline(budget);
    frames.run(new Array(5).fill(slow));
    expect(budget.step).toBe(1);
    budget.reset();
    expect(budget.step).toBe(1);
    frames.gap(100);
    frames.run(new Array(40).fill(fast));
    expect(budget.step).toBe(1);
    frames.run(new Array(5).fill(slow));
    expect(budget.step).toBe(2);
  });

  it('stops at the last step: no further step and no further change', () => {
    const budget = createFrameBudget(2);
    const frames = timeline(budget);
    expect(frames.run(new Array(30).fill(slow)).filter(Boolean)).toHaveLength(2);
    expect(budget.step).toBe(2);
    expect(frames.run(new Array(30).fill(slow)).includes(true)).toBe(false);
    expect(budget.step).toBe(2);
    budget.reset();
    frames.gap(1000);
    expect(frames.run(new Array(30).fill(slow)).includes(true)).toBe(false);
    expect(budget.step).toBe(2);
  });

  it('keeps independent state per detector', () => {
    const first = createFrameBudget(3);
    const second = createFrameBudget(2);
    const firstFrames = timeline(first);
    const secondFrames = timeline(second);
    firstFrames.run(new Array(5).fill(slow));
    expect(first.step).toBe(1);
    expect(second.step).toBe(0);
    secondFrames.run(new Array(4).fill(slow));
    firstFrames.run([slow]);
    expect(second.step).toBe(0);
    expect(first.step).toBe(1);
    expect(secondFrames.run([slow])).toEqual([true]);
    expect(second.step).toBe(1);
    expect(first.step).toBe(1);
  });

  it('does not measure a timestamp that is not a finite number and ends the run', () => {
    const budget = createFrameBudget(3);
    const frames = timeline(budget);
    frames.run([slow, slow, slow, slow]);
    expect(budget.frame(Number.NaN)).toBe(false);
    expect(budget.frame(Number.POSITIVE_INFINITY)).toBe(false);
    frames.gap(200_000);
    expect(frames.run([slow, slow, slow, slow])).toEqual([false, false, false, false]);
    expect(budget.step).toBe(0);
  });

  it('counts a timestamp that goes backwards as a fast frame', () => {
    const budget = createFrameBudget(3);
    budget.frame(1000);
    for (const now of [1080, 1160, 1240, 1320]) {
      expect(budget.frame(now)).toBe(false);
    }
    expect(budget.frame(1000)).toBe(false);
    for (const now of [1080, 1160, 1240, 1320]) {
      expect(budget.frame(now)).toBe(false);
    }
    expect(budget.step).toBe(0);
    expect(budget.frame(1400)).toBe(true);
  });
});
