import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { STEP, type Size } from '../flows/usePanZoom';
import { useGestures } from '../flows/useGestures';
import { kept, zoomedOn, type MapView } from './view';

interface Handle {
  readonly frame: RefObject<HTMLDivElement | null>;
  /** Null until it is known how large the window is. */
  readonly view: MapView | null;
  readonly size: Size;
  readonly dragged: () => boolean;
  /** Goes and looks at something else. */
  readonly look: (next: (window: Size, view: MapView) => MapView) => void;
  readonly closer: () => void;
  readonly farther: () => void;
}

const NOWHERE: Size = { width: 0, height: 0 };

interface Views {
  /** What is seen at first. */
  readonly begin: (window: Size) => MapView;
  /** What is seen when the window has become larger or smaller. */
  readonly resized: (window: Size, view: MapView) => MapView;
  /** Somebody has moved the map with their own hands. */
  readonly onGesture: () => void;
}

/** Moves the map about. */
export function useMapView(views: Views): Handle {
  const frame = useRef<HTMLDivElement>(null);
  const told = useRef(views);
  useLayoutEffect(() => {
    told.current = views;
  });
  const [{ view, size }, setSeen] = useState<{ view: MapView | null; size: Size }>({
    view: null,
    size: NOWHERE,
  });

  const look = useCallback((next: (window: Size, view: MapView) => MapView): void => {
    setSeen((last) => (last.view ? { ...last, view: next(last.size, last.view) } : last));
  }, []);

  useEffect(() => {
    const { current } = frame;
    if (!current) return undefined;
    const resizing = new ResizeObserver(() => {
      const now = { width: current.clientWidth, height: current.clientHeight };
      if (now.width === 0 || now.height === 0) return;
      setSeen((last) => {
        if (!last.view) return { view: told.current.begin(now), size: now };
        // The panel beside the map has come or gone.
        return { view: told.current.resized(now, last.view), size: now };
      });
    });
    resizing.observe(current);
    return () => {
      resizing.disconnect();
    };
  }, []);

  const dragged = useGestures(frame, {
    onPan: (right, down) => {
      views.onGesture();
      look((window, last) => kept({ ...last, x: last.x + right, y: last.y + down }, window));
    },
    onZoom: (by, x, y) => {
      views.onGesture();
      look((window, last) => zoomedOn(last, by, x, y, window));
    },
  });
  const step = (by: number): void => {
    views.onGesture();
    look((window, last) => zoomedOn(last, by, window.width / 2, window.height / 2, window));
  };
  return {
    ...{ frame, view, size, dragged, look },
    closer: () => {
      step(STEP * STEP);
    },
    farther: () => {
      step(1 / (STEP * STEP));
    },
  };
}
