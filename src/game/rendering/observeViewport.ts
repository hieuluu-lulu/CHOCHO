export interface ViewportSize {
  readonly width: number;
  readonly height: number;
  readonly pixelRatio: number;
}

/**
 * Reports the element's size now and whenever it changes. ResizeObserver covers layout and
 * orientation changes; the window event additionally covers zoom, which only alters the pixel ratio.
 * Returns a function that stops observing.
 */
export function observeViewport(
  element: HTMLElement,
  onChange: (size: ViewportSize) => void,
): () => void {
  let last: ViewportSize | null = null;

  const measure = (): void => {
    const width = element.clientWidth;
    const height = element.clientHeight;
    const pixelRatio = window.devicePixelRatio;
    // A collapsed element has no usable aspect ratio; wait for the next change.
    if (width === 0 || height === 0) return;
    if (last?.width === width && last.height === height && last.pixelRatio === pixelRatio) return;
    last = { width, height, pixelRatio };
    onChange(last);
  };

  const observer = new ResizeObserver(measure);
  observer.observe(element);
  window.addEventListener('resize', measure);
  measure();

  return () => {
    observer.disconnect();
    window.removeEventListener('resize', measure);
  };
}
