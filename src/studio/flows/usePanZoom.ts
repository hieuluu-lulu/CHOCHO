import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useGestures } from './useGestures';

/** What of a picture is seen: its corner is at `x`, `y` in the window, and so large it is. */
export interface PanZoom {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

const LARGEST = 1.8;
const SMALLEST = 0.2;
/** To begin with nothing is shown larger than this, nor so small that it cannot be read. */
const FITS = { most: 1.1, least: 0.62 } as const;
const MARGIN = 14;
/** Over the picture are the buttons, and below it stands the legend. */
const BUTTONS = 34;
const LEGEND = 44;
/** One click on + or −. */
export const STEP = 1.25;

const limited = (scale: number): number => Math.min(Math.max(scale, SMALLEST), LARGEST);

/** All of a picture, in the middle; one that would get too small begins at its top instead. */
export function fitted(picture: Size, window: Size, whole = false): PanZoom {
  const room = {
    width: window.width - MARGIN * 2,
    height: window.height - MARGIN * 2 - BUTTONS - LEGEND,
  };
  const all = Math.min(room.width / picture.width, room.height / picture.height, FITS.most);
  const wide = Math.min(room.width / picture.width, FITS.most);
  const scale = limited(whole ? all : Math.max(all, Math.min(wide, FITS.least)));
  return {
    x: (window.width - picture.width * scale) / 2,
    y: MARGIN + BUTTONS + Math.max((room.height - picture.height * scale) / 2, 0),
    scale,
  };
}

/** Larger or smaller by a factor, with whatever is at a spot of the window staying there. */
export function zoomed(
  view: PanZoom,
  by: number,
  x: number,
  y: number,
  limit: (scale: number) => number = limited,
): PanZoom {
  const scale = limit(view.scale * by);
  const share = scale / view.scale;
  return { x: x - (x - view.x) * share, y: y - (y - view.y) * share, scale };
}

interface Handle {
  readonly frame: RefObject<HTMLDivElement | null>;
  readonly view: PanZoom;
  /** Whether the pointer has moved so far since it was pressed that this is no click. */
  readonly dragged: () => boolean;
  readonly fit: () => void;
  readonly closer: () => void;
  readonly farther: () => void;
}

/** Moves a picture about with the pointer, and makes it larger with the wheel. */
export function usePanZoom(picture: Size): Handle {
  const frame = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<PanZoom>({ x: 0, y: 0, scale: 1 });
  const { width, height } = picture;

  const fit = useCallback(
    (whole: boolean) => {
      const { current } = frame;
      if (!current) return;
      const { clientWidth, clientHeight } = current;
      setView(fitted({ width, height }, { width: clientWidth, height: clientHeight }, whole));
    },
    [width, height],
  );
  useEffect(() => {
    const { current } = frame;
    if (!current) return undefined;
    const resizing = new ResizeObserver(() => {
      fit(false);
    });
    resizing.observe(current);
    return () => {
      resizing.disconnect();
    };
  }, [fit]);

  const dragged = useGestures(frame, {
    onPan: (right, down) => {
      setView((last) => ({ ...last, x: last.x + right, y: last.y + down }));
    },
    onZoom: (by, x, y) => {
      setView((last) => zoomed(last, by, x, y));
    },
  });
  const step = (by: number): void => {
    const { current } = frame;
    if (!current) return;
    setView((last) => zoomed(last, by, current.clientWidth / 2, current.clientHeight / 2));
  };
  return {
    frame,
    view,
    dragged,
    fit: () => {
      fit(true);
    },
    closer: () => {
      step(STEP);
    },
    farther: () => {
      step(1 / STEP);
    },
  };
}
