import { useEffect, useLayoutEffect, useRef } from 'react';
import type { Size } from '../flows/usePanZoom';
import type { Country } from './Country';
import { OVERVIEW_SCALE, seenIn, type MapView } from './view';

/** A picture that took longer than this, in milliseconds, waits until the map stands still. */
const QUICK = 26;
const STILL = 110;

interface GroundProps {
  readonly country: Country;
  readonly view: MapView;
  readonly size: Size;
  /** Whether the picture of the whole country is done: both are drawn by the same brush. */
  readonly surveyed: boolean;
}

const moved = (x: number, y: number, scale: number): string =>
  `translate(${String(x)}px, ${String(y)}px) scale(${String(scale)})`;

/**
 * The country under the signs. The picture of all of it goes along with every move at once; over
 * it lies a sharp one of what is in the window, drawn anew whenever there is time.
 */
export function Ground({ country, view, size, surveyed }: GroundProps) {
  const far = useRef<HTMLDivElement>(null);
  const near = useRef<HTMLDivElement>(null);
  /** What the sharp picture shows, and how long it took to draw. */
  const drawn = useRef<{ readonly view: MapView; readonly took: number } | null>(null);

  useLayoutEffect(() => {
    const frames = [far.current, near.current];
    frames[0]?.replaceChildren(country.overview);
    frames[1]?.replaceChildren(country.canvas);
    if (frames[1]) frames[1].hidden = true;
    return () => {
      drawn.current = null;
      for (const frame of frames) frame?.replaceChildren();
    };
  }, [country]);

  useLayoutEffect(() => {
    const last = drawn.current?.view;
    if (!last || !near.current) return;
    const share = view.scale / last.scale;
    near.current.style.transform = moved(view.x - last.x * share, view.y - last.y * share, share);
  }, [view]);

  useEffect(() => {
    if (!surveyed || size.width === 0 || size.height === 0) return undefined;
    const draw = (): void => {
      const start = performance.now();
      country.draw(seenIn(view, size), size.width, size.height);
      drawn.current = { view, took: performance.now() - start };
      if (!near.current) return;
      near.current.style.transform = '';
      near.current.hidden = false;
    };
    if ((drawn.current?.took ?? Infinity) < QUICK) {
      const next = requestAnimationFrame(draw);
      return () => {
        cancelAnimationFrame(next);
      };
    }
    const later = setTimeout(draw, STILL);
    return () => {
      clearTimeout(later);
    };
  }, [country, view, size, surveyed]);

  return (
    <div className="ground" aria-hidden="true">
      <div ref={far} style={{ transform: moved(view.x, view.y, view.scale / OVERVIEW_SCALE) }} />
      <div ref={near} />
    </div>
  );
}
