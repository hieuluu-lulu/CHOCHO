import { useEffect, useRef, type RefObject } from 'react';

const WHEEL = 0.0016;
/** A press that moves the pointer no further than this, in pixels, is a click and no drag. */
const CLICK = 5;

interface GestureHandlers {
  /** The picture was pushed by so many pixels. */
  readonly onPan: (right: number, down: number) => void;
  /** It was made larger by a factor, about a spot of the window. */
  readonly onZoom: (by: number, x: number, y: number) => void;
}

/**
 * Listens to a window onto a picture being dragged, pinched and turned the wheel over. Tells
 * whether the pointer has moved so far since it was pressed that what follows is no click.
 */
export function useGestures(
  frame: RefObject<HTMLElement | null>,
  handlers: GestureHandlers,
): () => boolean {
  const moved = useRef(0);
  const told = useRef(handlers);
  useEffect(() => {
    told.current = handlers;
  });

  useEffect(() => {
    const { current } = frame;
    if (!current) return undefined;
    const pointers = new Map<number, { readonly x: number; readonly y: number }>();
    const at = ({ clientX, clientY }: MouseEvent): { x: number; y: number } => {
      const { left, top } = current.getBoundingClientRect();
      return { x: clientX - left, y: clientY - top };
    };
    const press = (event: PointerEvent): void => {
      if (event.button !== 0) return;
      if (pointers.size === 0) moved.current = 0;
      pointers.set(event.pointerId, at(event));
    };
    const move = (event: PointerEvent): void => {
      const before = pointers.get(event.pointerId);
      if (!before) return;
      const now = at(event);
      const [other] = [...pointers]
        .filter(([id]) => id !== event.pointerId)
        .map(([, each]) => each);
      pointers.set(event.pointerId, now);
      moved.current += Math.hypot(now.x - before.x, now.y - before.y);
      if (!other) {
        told.current.onPan(now.x - before.x, now.y - before.y);
        return;
      }
      const [was, is] = [before, now].map(({ x, y }) => Math.hypot(x - other.x, y - other.y));
      if (was && is) told.current.onZoom(is / was, (now.x + other.x) / 2, (now.y + other.y) / 2);
    };
    const release = ({ pointerId }: PointerEvent): void => {
      pointers.delete(pointerId);
    };
    const turn = (event: WheelEvent): void => {
      event.preventDefault();
      const { x, y } = at(event);
      told.current.onZoom(Math.exp(-event.deltaY * WHEEL), x, y);
    };
    current.addEventListener('pointerdown', press);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    current.addEventListener('wheel', turn, { passive: false });
    return () => {
      current.removeEventListener('pointerdown', press);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      current.removeEventListener('wheel', turn);
    };
  }, [frame]);

  return () => moved.current > CLICK;
}
