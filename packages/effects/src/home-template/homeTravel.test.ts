import { describe, expect, it } from 'vitest';
import { isotipoPose } from '../atoms/isotipo3d/isotipoScene';
import { computeTravel, projectionVisible, sceneProgress } from './homeTravel';

const viewport = { width: 1000, height: 500 };
const a = {
  scene: 'chapter' as const,
  geometry: { top: 100, height: 1000 },
  anchor: { left: -100, top: 20, width: 101, height: 201 },
  sticky: false
};
const b = {
  scene: 'outro' as const,
  geometry: { top: 1200, height: 1000 },
  anchor: { left: 1100, top: -200, width: 301, height: 401 },
  sticky: false
};

describe('home travel', () => {
  it('calculates and clamps all scene progress formulas', () => {
    const g = { top: 100, height: 1000 };
    expect(sceneProgress('hero', g, 250, 500, false)).toBe(0.25);
    expect(sceneProgress('chapter', g, 250, 500, false)).toBe(650 / 1500);
    expect(sceneProgress('lab', g, 250, 500, true)).toBe(0.3);
    expect(sceneProgress('lab', g, 250, 500, false)).toBe(0.45);
    expect(sceneProgress('lab', { top: 100, height: 650 }, 250, 500, true)).toBe(450 / 650);
    expect(sceneProgress('lab', { top: 100, height: 500 }, 250, 500, true)).toBe(0.9);
    expect(sceneProgress('outro', g, 250, 500, false)).toBe(0.65);
    expect(sceneProgress('hero', g, -100, 500, false)).toBe(0);
    expect(sceneProgress('hero', g, 2000, 500, false)).toBe(1);
  });
  it('mixes all pose and signed rectangle fields with the director t in either direction', () => {
    const pa = isotipoPose('chapter', sceneProgress('chapter', a.geometry, 250, 500, false), false);
    const pb = isotipoPose('outro', sceneProgress('outro', b.geometry, 250, 500, false), false);
    for (const t of [0, 0.5, 1]) {
      const result = computeTravel(a, b, t, 250, viewport, false);
      expect(result).not.toBeNull();
      for (const key of ['az', 'el', 'fov', 'ex', 'halo'] as const) {
        expect(result?.pose[key]).toBeCloseTo(pa[key] + (pb[key] - pa[key]) * t);
      }
      for (const key of ['left', 'top', 'width', 'height'] as const) {
        expect(result?.projection.anchor[key]).toBeCloseTo(a.anchor[key] + (b.anchor[key] - a.anchor[key]) * t);
      }
      expect(computeTravel(b, a, 1 - t, 250, viewport, false)).toEqual(result);
    }
    const middle = computeTravel(a, b, 0.5, 250, viewport, false);
    expect(middle?.projection).toEqual({
      viewport,
      anchor: { left: 500, top: -90, width: 201, height: 301 },
      pad: 28,
      feather: 40
    });
  });
  it('uses reduced-motion poses and already snapped t', () => {
    for (const t of [0, 1]) {
      const selected = t === 0 ? a : b;
      const result = computeTravel(a, b, t, 250, viewport, true);
      expect(result?.pose).toEqual(
        isotipoPose(selected.scene, sceneProgress(selected.scene, selected.geometry, 250, 500, false), true)
      );
      expect(result?.projection.anchor).toEqual(selected.anchor);
    }
  });
  it('adds hero parallax to anchor top only outside reduced motion', () => {
    const hero = { ...a, scene: 'hero' as const };
    expect(computeTravel(hero, hero, 0, 1000, viewport, false)?.projection.anchor).toEqual({
      ...hero.anchor,
      top: 170
    });
    expect(computeTravel(hero, hero, 0, 1000, viewport, true)?.projection.anchor).toEqual(hero.anchor);
  });
  it('suppresses missing, zero-area, negative and non-finite anchors', () => {
    for (const anchor of [
      null,
      { ...a.anchor, width: 0 },
      { ...a.anchor, height: -1 },
      { ...a.anchor, left: Infinity },
      { ...a.anchor, top: NaN }
    ]) {
      expect(computeTravel({ ...a, anchor }, b, 0.5, 250, viewport, false)).toBeNull();
      expect(computeTravel(b, { ...a, anchor }, 0.5, 250, viewport, false)).toBeNull();
    }
  });
});

describe('projection visibility', () => {
  // The mask the scene draws through is the anchor grown by the padding and rounded, as the composite pass rounds it.
  const projection = (left: number, top: number) => ({
    viewport: { width: 800, height: 600 },
    anchor: { left, top, width: 200, height: 100 },
    pad: 14,
    feather: 20
  });
  it.each([
    ['inside the viewport', 300, 250],
    ['filling the viewport', 0, 0],
    ['crossing the top edge', 300, -50],
    ['crossing the left edge', -150, 250],
    ['crossing the bottom edge', 300, 550],
    ['crossing the right edge', 750, 250],
    ['reached only by the padding above', 300, -113.4],
    ['reached only by the padding below', 300, 613.4],
    ['reached only by the padding on the left', -213.4, 250],
    ['reached only by the padding on the right', 813.4, 250]
  ])('is visible when %s', (_name, left, top) => {
    expect(projectionVisible(projection(left, top))).toBe(true);
  });
  it.each([
    ['far above', 300, -700],
    ['far below', 300, 5000],
    ['far to the left', -900, 250],
    ['far to the right', 5000, 250],
    ['above, the padding ending on the edge', 300, -114],
    ['above, the padding rounding to the edge', 300, -113.6],
    ['below, the padding starting on the edge', 300, 614],
    ['below, the padding rounding to the edge', 300, 613.6],
    ['right, the padding rounding to the edge', 813.6, 250],
    ['left, the padding ending on the edge', -214, 250],
    ['right, the padding starting on the edge', 814, 250]
  ])('is not visible when %s', (_name, left, top) => {
    expect(projectionVisible(projection(left, top))).toBe(false);
  });
  it('follows the viewport it is projected into', () => {
    expect(projectionVisible({ ...projection(300, 700), viewport: { width: 800, height: 900 } })).toBe(true);
    expect(projectionVisible({ ...projection(300, 700), viewport: { width: 800, height: 600 } })).toBe(false);
  });
  it('treats a zero padding as the anchor box itself', () => {
    expect(projectionVisible({ ...projection(300, -100), pad: 0 })).toBe(false);
    expect(projectionVisible({ ...projection(300, -99), pad: 0 })).toBe(true);
  });
});
