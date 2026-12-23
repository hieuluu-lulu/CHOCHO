// @vitest-environment jsdom
import { MathUtils } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitVerticalFov } from '../../src/game/camera/fitVerticalFov';
import { createRenderer, WebGLUnavailableError } from '../../src/game/rendering/createRenderer';
import { observeViewport } from '../../src/game/rendering/observeViewport';

describe('fitVerticalFov', () => {
  const horizontalFov = (verticalFov: number, aspect: number): number =>
    MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(verticalFov) / 2) * aspect));

  it('keeps the base field of view on wide screens', () => {
    expect(fitVerticalFov(16 / 9, 45, 48)).toBe(45);
  });

  it('widens on portrait screens to keep the horizontal view', () => {
    const aspect = 9 / 16;
    expect(horizontalFov(fitVerticalFov(aspect, 45, 48), aspect)).toBeCloseTo(48);
  });

  it('never exceeds a sane maximum', () => {
    expect(fitVerticalFov(0.1, 45, 48)).toBe(100);
  });
});

describe('createRenderer', () => {
  it('throws a typed error when WebGL 2 is unavailable', () => {
    const canvas = document.createElement('canvas');
    vi.spyOn(canvas, 'getContext').mockReturnValue(null);
    expect(() => createRenderer(canvas)).toThrow(WebGLUnavailableError);
  });
});

describe('observeViewport', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports real changes only, skips collapsed layouts and stops cleanly', () => {
    let notify = (): void => undefined;
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        disconnect = disconnect;
        constructor(callback: () => void) {
          notify = callback;
        }
      },
    );
    vi.stubGlobal('devicePixelRatio', 1);
    const element = document.createElement('div');
    const width = vi.spyOn(element, 'clientWidth', 'get').mockReturnValue(300);
    vi.spyOn(element, 'clientHeight', 'get').mockReturnValue(200);
    const onChange = vi.fn();

    const stop = observeViewport(element, onChange);
    notify();
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ width: 300, height: 200, pixelRatio: 1 });

    width.mockReturnValue(0);
    notify();
    expect(onChange).toHaveBeenCalledTimes(1);

    width.mockReturnValue(500);
    notify();
    expect(onChange).toHaveBeenLastCalledWith({ width: 500, height: 200, pixelRatio: 1 });

    stop();
    expect(disconnect).toHaveBeenCalledOnce();
    vi.stubGlobal('devicePixelRatio', 2);
    window.dispatchEvent(new Event('resize'));
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
