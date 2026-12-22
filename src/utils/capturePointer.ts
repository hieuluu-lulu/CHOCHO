/** Routes further events of a pointer to `element`, even when it moves outside. */
export function capturePointer(element: Element, pointerId: number): void {
  try {
    element.setPointerCapture(pointerId);
  } catch {
    // The pointer was already released before this handler ran; there is nothing left to capture.
  }
}
