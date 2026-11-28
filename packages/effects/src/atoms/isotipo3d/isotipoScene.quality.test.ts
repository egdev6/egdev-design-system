import type * as Three from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Scene side of the frame-budget ladder (#585, phase 2, S10): step 1 drops the multisampling of the composite render
// target, step 2 caps the pixel ratio at 1, and a step is never undone. The renderer double records what the scene
// asks of it, like the projection suite does.
const colors = { light: '#e91b35', shade: '#800c1d', neon: '#ff0036', redLight: '#ff335e' };
const state = vi.hoisted(() => ({ renderers: [] as unknown[], options: [] as unknown[] }));
vi.mock('three', async (original) => {
  const three = await original<typeof import('three')>();
  class Renderer {
    ratio = 1;
    target: Three.WebGLRenderTarget | null = null;
    viewport = new three.Vector4(3, 4, 500, 400);
    scissor = new three.Vector4(5, 6, 300, 200);
    scissorTest = false;
    calls: { scene: Three.Scene; camera: Three.Camera; target: Three.WebGLRenderTarget | null }[] = [];
    constructor(options: unknown) {
      state.renderers.push(this);
      state.options.push(options);
    }
    setClearColor = vi.fn();
    setPixelRatio = vi.fn((value: number) => {
      this.ratio = value;
    });
    getPixelRatio() {
      return this.ratio;
    }
    setSize = vi.fn();
    setRenderTarget(target: Three.WebGLRenderTarget | null) {
      this.target = target;
    }
    getRenderTarget() {
      return this.target;
    }
    getViewport(value: Three.Vector4) {
      return value.copy(this.viewport);
    }
    setViewport(value: Three.Vector4) {
      this.viewport.copy(value);
    }
    getScissor(value: Three.Vector4) {
      return value.copy(this.scissor);
    }
    setScissor(value: Three.Vector4) {
      this.scissor.copy(value);
    }
    getScissorTest() {
      return this.scissorTest;
    }
    setScissorTest(value: boolean) {
      this.scissorTest = value;
    }
    render(scene: Three.Scene, camera: Three.Camera) {
      this.calls.push({ scene, camera, target: this.target });
    }
    dispose = vi.fn();
  }
  return { ...three, ...Object.fromEntries([['WebGLRenderer', Renderer]]) };
});

type Renderer = {
  ratio: number;
  calls: { scene: Three.Scene; camera: Three.PerspectiveCamera; target: Three.WebGLRenderTarget | null }[];
  setPixelRatio: ReturnType<typeof vi.fn>;
  setSize: ReturnType<typeof vi.fn>;
  dispose: ReturnType<typeof vi.fn>;
};
type Projection = {
  viewport: { width: number; height: number };
  anchor: { left: number; top: number; width: number; height: number };
  pad: number;
  feather: number;
};
const projection = (width = 800, height = 600): Projection => ({
  viewport: { width, height },
  anchor: { left: 80, top: 120, width: 200, height: 100 },
  pad: 14,
  feather: 20
});
const heroPose = { az: -16, el: 7, fov: 24, ex: 0, halo: 0.3 };

describe('isotipo scene frame-budget steps', () => {
  beforeEach(() => {
    state.renderers.length = 0;
    state.options.length = 0;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      createRadialGradient: () => ({ addColorStop: vi.fn() }),
      fillRect: vi.fn()
    } as unknown as CanvasRenderingContext2D);
  });
  afterEach(() => vi.restoreAllMocks());

  async function setup() {
    const { isotipoCreateScene } = await import('./isotipoScene');
    const engine = await isotipoCreateScene(document.createElement('canvas'), colors);
    const renderer = state.renderers[0] as Renderer;
    const frame = (input: Projection | undefined = projection()) =>
      engine.render('hero', 0, false, { time: 1, intro: 1, pose: heroPose }, input);
    // The composite pass: the first render of a frame goes to the render target, the second one to the screen.
    const target = () => {
      const call = renderer.calls.find((item) => item.target !== null);
      if (!call?.target) {
        throw new Error('Missing composite target');
      }
      return call.target;
    };
    return { engine, renderer, frame, target };
  }

  it('renders a full-quality composite by default: four samples and the capped device pixel ratio', async () => {
    const { engine, renderer, frame, target } = await setup();
    engine.resize(800, 600, 2);
    frame();
    expect(target().samples).toBe(4);
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(1.75);
    expect([target().width, target().height]).toEqual([1400, 1050]);
    engine.dispose();
  });

  it.each([
    [800, 600, 3, false, 1.75],
    [800, 600, 1.5, false, 1.5],
    [800, 600, 1, false, 1],
    [760, 600, 3, false, 1.25],
    [800, 600, 3, true, 1.25],
    [320, 200, 0.5, false, 0.5]
  ])(
    'keeps the pixel ratio of %i×%i at %f (coarse %s) as %f while no step is taken',
    async (width, height, dpr, coarse, expected) => {
      const { engine, renderer } = await setup();
      engine.resize(width, height, dpr, coarse);
      expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(expected);
      engine.dispose();
    }
  );

  it('step 1 drops the render-target samples to 0 and reallocates the target for new frames', async () => {
    const { engine, renderer, frame, target } = await setup();
    engine.resize(800, 600, 2);
    frame();
    const composite = target();
    expect(composite.samples).toBe(4);
    const dispose = vi.spyOn(composite, 'dispose');
    const ratioCalls = renderer.setPixelRatio.mock.calls.length;
    engine.stepDown(1);
    // The GPU storage is released so the next frame allocates the target with the new sample count.
    expect(dispose).toHaveBeenCalledOnce();
    expect(composite.samples).toBe(0);
    expect(renderer.setPixelRatio.mock.calls.length).toBe(ratioCalls);
    renderer.calls.length = 0;
    frame();
    expect(renderer.calls).toHaveLength(2);
    expect(renderer.calls[0]?.target).toBe(composite);
    expect(composite.samples).toBe(0);
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(1.75);
    engine.dispose();
  });

  it('step 1 before the first projected frame creates the target without samples', async () => {
    const { engine, frame, target } = await setup();
    engine.resize(800, 600, 2);
    engine.stepDown(1);
    frame();
    expect(target().samples).toBe(0);
    engine.dispose();
  });

  it('never re-creates the renderer: its antialias is a context attribute fixed at creation', async () => {
    const { engine, renderer, frame } = await setup();
    engine.resize(800, 600, 2);
    frame();
    engine.stepDown(1);
    engine.stepDown(2);
    frame();
    engine.resize(900, 700, 2);
    frame(projection(900, 700));
    expect(state.renderers).toEqual([renderer]);
    expect(state.options[0]).toMatchObject({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    engine.dispose();
  });

  it('step 2 caps the pixel ratio at 1 now, so the next frame uses a 1× target', async () => {
    const { engine, renderer, frame, target } = await setup();
    engine.resize(800, 600, 2);
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(1.75);
    engine.stepDown(1);
    engine.stepDown(2);
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(1);
    frame();
    expect([target().width, target().height]).toEqual([800, 600]);
    engine.dispose();
  });

  it('keeps the cap on every later resize: a viewport change keeps the step', async () => {
    const { engine, renderer, frame, target } = await setup();
    engine.resize(800, 600, 2);
    engine.stepDown(2);
    engine.resize(1000, 700, 2);
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(1);
    expect(renderer.setSize).toHaveBeenLastCalledWith(1000, 700, false);
    frame(projection(1000, 700));
    expect([target().width, target().height]).toEqual([1000, 700]);
    expect(target().samples).toBe(0);
    engine.resize(400, 300, 3, false);
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(1);
    engine.resize(800, 600, 3, true);
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(1);
    engine.dispose();
  });

  it('applies the cap to the first resize when the step is taken before any resize', async () => {
    const { engine, renderer } = await setup();
    engine.stepDown(2);
    expect(renderer.setPixelRatio).not.toHaveBeenCalled();
    engine.resize(800, 600, 2);
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(1);
    engine.dispose();
  });

  it('never raises a pixel ratio that is already below the cap', async () => {
    const { engine, renderer } = await setup();
    engine.resize(800, 600, 0.75);
    engine.stepDown(2);
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(0.75);
    engine.resize(800, 600, 0.5);
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(0.5);
    engine.dispose();
  });

  it('is monotonic and idempotent: a repeated or lower step changes nothing', async () => {
    const { engine, renderer, frame, target } = await setup();
    engine.resize(800, 600, 2);
    frame();
    const composite = target();
    const dispose = vi.spyOn(composite, 'dispose');
    engine.stepDown(2);
    const ratioCalls = renderer.setPixelRatio.mock.calls.length;
    const disposals = dispose.mock.calls.length;
    for (const step of [2, 1, 0, -1, Number.NaN]) {
      engine.stepDown(step);
    }
    expect(renderer.setPixelRatio.mock.calls.length).toBe(ratioCalls);
    expect(dispose.mock.calls.length).toBe(disposals);
    expect(composite.samples).toBe(0);
    expect(renderer.ratio).toBe(1);
    engine.resize(800, 600, 2);
    expect(renderer.ratio).toBe(1);
    engine.dispose();
  });

  it('treats the loop-side throttle step as the scene ladder already applied', async () => {
    const { engine, renderer, frame, target } = await setup();
    engine.resize(800, 600, 2);
    frame();
    engine.stepDown(3);
    expect(renderer.ratio).toBe(1);
    expect(target().samples).toBe(0);
    const ratioCalls = renderer.setPixelRatio.mock.calls.length;
    engine.stepDown(3);
    expect(renderer.setPixelRatio.mock.calls.length).toBe(ratioCalls);
    engine.dispose();
  });

  it('keeps the framing and both passes through every step', async () => {
    const { engine, renderer, frame } = await setup();
    engine.resize(800, 600, 2);
    frame();
    const camera = renderer.calls[0]?.camera;
    if (!camera) {
      throw new Error('Missing camera');
    }
    const position = camera.position.toArray();
    const lens = [0, 5, 8, 9, 10, 14].map((index) => camera.projectionMatrix.elements[index]);
    for (const step of [1, 2]) {
      engine.stepDown(step);
      renderer.calls.length = 0;
      frame();
      expect(renderer.calls).toHaveLength(2);
      expect(renderer.calls[1]?.target).toBeNull();
      expect(camera.position.toArray()).toEqual(position);
      expect([0, 5, 8, 9, 10, 14].map((index) => camera.projectionMatrix.elements[index])).toEqual(lens);
    }
    engine.dispose();
  });

  it('does not create a composite for a frame without projection', async () => {
    const { engine, renderer } = await setup();
    engine.resize(800, 600, 2);
    engine.stepDown(1);
    engine.stepDown(2);
    engine.render('hero', 0, false, { time: 1, intro: 1, pose: heroPose });
    expect(renderer.calls).toHaveLength(1);
    expect(renderer.calls[0]?.target).toBeNull();
    expect(renderer.setPixelRatio).toHaveBeenLastCalledWith(1);
    engine.dispose();
  });

  it('disposes the target once after steps, and a step after disposal does nothing', async () => {
    const { engine, renderer, frame, target } = await setup();
    engine.resize(800, 600, 2);
    frame();
    const composite = target();
    engine.stepDown(1);
    const dispose = vi.spyOn(composite, 'dispose');
    engine.dispose();
    expect(dispose).toHaveBeenCalledOnce();
    const ratioCalls = renderer.setPixelRatio.mock.calls.length;
    expect(() => engine.stepDown(2)).not.toThrow();
    expect(renderer.setPixelRatio.mock.calls.length).toBe(ratioCalls);
    expect(dispose).toHaveBeenCalledOnce();
  });
});
