import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ambientProfiles, createParticleStreaks, resolveAmbientColors } from './particleStreaks';

const names = [
  '--color-ambient-bg',
  '--color-ambient-glow',
  '--color-ambient-line',
  '--color-ambient-line-glow',
  '--color-ambient-square',
  '--color-ambient-square-glow'
];

function styleWith(values: string[]) {
  const getPropertyValue = vi.fn((name: string) => values[names.indexOf(name)] ?? '');
  return { style: { getPropertyValue } as unknown as CSSStyleDeclaration, getPropertyValue };
}

describe('private ambient reuse', () => {
  it('exposes the exact existing profiles', () => {
    expect(ambientProfiles).toEqual({
      base: { lineCount: 70, squareCount: 90, speedMultiplier: 1, backgroundGlowOpacity: 0.1 },
      read: { lineCount: 20, squareCount: 25, speedMultiplier: 0.6, backgroundGlowOpacity: 0.1 },
      live: { lineCount: 110, squareCount: 120, speedMultiplier: 1.4, backgroundGlowOpacity: 0.18 }
    });
  });

  it('resolves trimmed three- and six-digit hex from only the supplied style', () => {
    const { style, getPropertyValue } = styleWith([' #AbC ', '#123456', '#abc', '#ABCDEF', '#012', '#fedcba']);
    const computed = vi.spyOn(window, 'getComputedStyle');
    expect(resolveAmbientColors(style)).toEqual({
      backgroundColor: '#AbC',
      backgroundGlowColor: '#123456',
      lineColor: '#abc',
      lineGlowColor: '#ABCDEF',
      squareColor: '#012',
      squareGlowColor: '#fedcba'
    });
    expect(getPropertyValue.mock.calls.map(([name]) => name)).toEqual(names);
    expect(computed).not.toHaveBeenCalled();
    computed.mockRestore();
  });

  it.each(['', '   ', '#12', '#1234', '#12345678', 'red', '#xyz', 'rgb(0, 0, 0)'])(
    'returns no colors when a token is invalid or absent: %s',
    (invalid) => {
      for (let index = 0; index < names.length; index++) {
        const values = names.map(() => '#123');
        values[index] = invalid;
        expect(resolveAmbientColors(styleWith(values).style)).toBeUndefined();
      }
    }
  );
});

describe('ambient engine backing store and glow gradient', () => {
  const colors = {
    backgroundColor: '#101010',
    backgroundGlowColor: '#336699',
    lineColor: '#ffffff',
    lineGlowColor: '#ff0000',
    squareColor: '#00ff00',
    squareGlowColor: '#0000ff'
  };
  const pixelCap = 1920 * 1080;
  type Gradient = { args: number[]; stops: [number, string][]; addColorStop: (offset: number, color: string) => void };
  let gradients: Gradient[];
  let operations: unknown[][];
  let transform: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    gradients = [];
    operations = [];
    transform = vi.fn();
    const noop = vi.fn();
    const context = {
      clearRect: noop,
      beginPath: noop,
      arc: noop,
      fill: noop,
      save: noop,
      restore: noop,
      translate: noop,
      rect: noop,
      ellipse: noop,
      rotate: noop,
      scale: noop,
      drawImage: noop,
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: (...args: number[]) => {
        const gradient: Gradient = {
          args,
          stops: [],
          addColorStop: (offset, color) => {
            gradient.stops.push([offset, color]);
          }
        };
        gradients.push(gradient);
        return gradient;
      },
      fillRect: (...args: number[]) => operations.push(['fillRect', ...args]),
      setTransform: transform,
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      set fillStyle(value: unknown) {
        operations.push(['fillStyle', value]);
      }
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D);
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const engineFor = (profile = ambientProfiles.base) => {
    const canvas = document.createElement('canvas');
    const engine = createParticleStreaks(canvas, colors, profile, vi.fn());
    if (!engine) {
      throw new Error('Missing engine');
    }
    return { canvas, engine };
  };
  // The sprite gradient starts at radius 6; the background glow starts at radius 10.
  const glows = () => gradients.filter((gradient) => gradient.args[2] === 10);

  it('keeps the backing store of a full-HD viewport at device pixel ratio 1', () => {
    const { canvas, engine } = engineFor();
    expect(engine.resize(1920, 1080, 1)).toBe(true);
    expect([canvas.width, canvas.height]).toEqual([1920, 1080]);
    expect(transform).toHaveBeenLastCalledWith(1, 0, 0, 1, 0, 0);
  });

  it.each([
    [800, 600, 1, 800, 600, 1],
    [800, 600, 2, 1600, 1200, 2],
    [800, 600, 3, 1600, 1200, 2],
    [390, 844, 3, 780, 1688, 2],
    [1280, 720, 1.5, 1920, 1080, 1.5],
    [1024, 768, 0, 1024, 768, 1]
  ])(
    'keeps the device pixel ratio cap of 2 below the area cap: %i×%i at %f',
    (width, height, ratio, backingWidth, backingHeight, scale) => {
      const { canvas, engine } = engineFor();
      engine.resize(width, height, ratio);
      expect([canvas.width, canvas.height]).toEqual([backingWidth, backingHeight]);
      expect(transform).toHaveBeenLastCalledWith(scale, 0, 0, scale, 0, 0);
    }
  );

  it.each([
    [2560, 1440, 1],
    [2560, 1440, 2],
    [3840, 2160, 1],
    [3840, 2160, 2],
    [5120, 2880, 2],
    [1440, 900, 2],
    [1920, 1200, 2],
    [7680, 4320, 1]
  ])('bounds the backing store of a large viewport by area: %i×%i at %f', (width, height, ratio) => {
    const { canvas, engine } = engineFor();
    engine.resize(width, height, ratio);
    expect(canvas.width * canvas.height).toBeLessThanOrEqual(pixelCap);
    // A smaller store is not a smaller canvas: the transform keeps drawing in CSS pixels, the
    // host keeps the CSS size, and the store still spans the whole viewport.
    const scale = transform.mock.lastCall?.[0] as number;
    expect(transform).toHaveBeenLastCalledWith(scale, 0, 0, scale, 0, 0);
    expect(scale).toBeLessThanOrEqual(Math.min(ratio, 2));
    expect(width * scale - canvas.width).toBeGreaterThanOrEqual(0);
    expect(width * scale - canvas.width).toBeLessThan(1);
    expect(height * scale - canvas.height).toBeGreaterThanOrEqual(0);
    expect(height * scale - canvas.height).toBeLessThan(1);
    expect(canvas.style.width).toBe('');
    expect(canvas.style.height).toBe('');
  });

  it('scales a large viewport down to exactly the cap and keeps its proportions', () => {
    const { canvas, engine } = engineFor();
    engine.resize(3840, 2160, 1);
    expect([canvas.width, canvas.height]).toEqual([1920, 1080]);
    expect(transform).toHaveBeenLastCalledWith(0.5, 0, 0, 0.5, 0, 0);
  });

  it('reports a notification only for a real change of the effective size', () => {
    const { engine } = engineFor();
    expect(engine.resize(3840, 2160, 1)).toBe(true);
    expect(engine.resize(3840, 2160, 1)).toBe(false);
    expect(engine.resize(3840, 2160, 2)).toBe(false);
    expect(engine.resize(3840, 2161, 2)).toBe(true);
    expect(engine.resize(800, 600, 3)).toBe(true);
    expect(engine.resize(800, 600, 2)).toBe(false);
  });

  it('creates the glow gradient once per resize and once per glow opacity change, not per frame', () => {
    const { engine } = engineFor();
    engine.resize(800, 600, 1);
    expect(engine.ready()).toBe(true);
    for (let frame = 0; frame < 6; frame++) {
      engine.renderOnce();
    }
    expect(glows()).toHaveLength(1);
    engine.resize(801, 600, 1);
    engine.renderOnce();
    engine.renderOnce();
    expect(glows()).toHaveLength(2);
    engine.resize(801, 600, 1);
    engine.renderOnce();
    expect(glows()).toHaveLength(2);
    engine.set({ ...ambientProfiles.base, backgroundGlowOpacity: 0.2 });
    engine.renderOnce();
    engine.renderOnce();
    expect(glows()).toHaveLength(3);
    engine.set({ ...ambientProfiles.base, backgroundGlowOpacity: 0.2, lineCount: 10, speedMultiplier: 2 });
    engine.renderOnce();
    expect(glows()).toHaveLength(3);
    engine.set({ ...ambientProfiles.base, backgroundGlowOpacity: 0 });
    operations.length = 0;
    engine.renderOnce();
    expect(glows()).toHaveLength(3);
    expect(operations).toEqual([
      ['fillStyle', colors.backgroundColor],
      ['fillRect', 0, 0, 801, 600]
    ]);
  });

  it('creates no gradient per animation frame while the loop runs', () => {
    vi.useFakeTimers();
    const { engine } = engineFor();
    engine.resize(800, 600, 1);
    engine.start();
    for (let frame = 0; frame < 10; frame++) {
      vi.advanceTimersByTime(17);
    }
    engine.stop();
    expect(glows()).toHaveLength(1);
    expect(operations.filter(([name]) => name === 'fillRect').length).toBeGreaterThanOrEqual(20);
  });

  it('draws the same background and glow as before for an unchanged size', () => {
    const { engine } = engineFor();
    engine.resize(800, 600, 1);
    engine.renderOnce();
    const glow = {
      args: [400, 300, 10, 400, 300, 480],
      stops: [
        [0, 'rgba(51, 102, 153, 0.1)'],
        [0.4, 'rgba(51, 102, 153, 0.04000000000000001)'],
        [0.75, 'rgba(51, 102, 153, 0.010000000000000002)'],
        [1, 'rgba(51, 102, 153, 0)']
      ]
    };
    const fills = (frames: number) => {
      operations.length = 0;
      for (let frame = 0; frame < frames; frame++) {
        engine.renderOnce();
      }
      return operations.filter(([name]) => name === 'fillStyle' || name === 'fillRect');
    };
    const steady = fills(3);
    for (const start of [0, steady.length / 3, (steady.length / 3) * 2]) {
      expect(steady.slice(start, start + 4)).toEqual([
        ['fillStyle', colors.backgroundColor],
        ['fillRect', 0, 0, 800, 600],
        ['fillStyle', expect.objectContaining(glow)],
        ['fillRect', 0, 0, 800, 600]
      ]);
    }
  });

  it('keeps the glow centred and sized by the larger side after a resize to a large viewport', () => {
    const { engine } = engineFor();
    engine.resize(3840, 2160, 2);
    engine.renderOnce();
    const [glow] = glows();
    expect(glow?.args).toEqual([1920, 1080, 10, 1920, 1080, 2304]);
  });
});
