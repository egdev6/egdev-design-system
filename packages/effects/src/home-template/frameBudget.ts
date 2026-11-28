/**
 * Frame-time budget of a HomeTemplate loop (#585, phase 2). A pure detector driven by the timestamps of one loop's
 * animation frames: it owns no timer, no requestAnimationFrame and no DOM, so it is deterministic to test. The loop
 * that owns it applies the ladder steps it announces. Internal: it is not exported from the package.
 */

/** A frame whose interval exceeds this many milliseconds is slow; a frame of exactly this length is not. */
export const slowFrameMs = 50;
/** Consecutive slow frames that make one slow run, and one slow run takes one step. */
export const slowRunFrames = 5;
/** Steps of the isotipo loop: no render-target samples, pixel ratio cap 1, every second frame. */
export const isotipoSteps = 3;
/** Steps of the ambient loop: backing ratio cap 1, every second frame. */
export const ambientSteps = 2;

export type FrameBudget = {
  /** Steps taken so far, from 0 (full quality) up to the length of the ladder. It never decreases. */
  readonly step: number;
  /**
   * Records the timestamp of one animation frame of the loop. Returns true when this frame completes a slow run and a
   * step was taken (read it from `step`). The first frame after a start or a `reset()` has no interval: it is not
   * measured.
   */
  frame(now: number): boolean;
  /**
   * Forgets the previous timestamp and ends the run in progress, so the next frame is not measured: call it whenever
   * the loop stops (hidden tab, offscreen pause, zero target). The step is kept.
   */
  reset(): void;
};

/** A detector for a ladder of `steps` steps, starting at full quality. */
export function createFrameBudget(steps: number): FrameBudget {
  let step = 0;
  let previous: number | null = null;
  let run = 0;
  return {
    get step() {
      return step;
    },
    frame(now) {
      if (step >= steps) {
        return false;
      }
      if (!Number.isFinite(now)) {
        previous = null;
        run = 0;
        return false;
      }
      const before = previous;
      previous = now;
      if (before === null) {
        return false;
      }
      if (now - before <= slowFrameMs) {
        run = 0;
        return false;
      }
      run++;
      if (run < slowRunFrames) {
        return false;
      }
      run = 0;
      step++;
      return true;
    },
    reset() {
      previous = null;
      run = 0;
    }
  };
}
