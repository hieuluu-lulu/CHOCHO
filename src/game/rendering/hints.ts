import type { Camera, Object3D } from 'three';

/**
 * What only the player is to see and nobody in the village would: names over heads, speech
 * bubbles, golden rings on the ground. A camera shows them unless it is told not to, as for a
 * photo. `SHADOW_LAYER` is another layer.
 */
const HINTS = 2;

/** Such a thing, with all of its parts. Returns it. */
export function asHint<T extends Object3D>(object: T): T {
  object.traverse((part) => {
    part.layers.set(HINTS);
  });
  return object;
}

/** Whether a camera is to show them. */
export function showHints(camera: Camera, shown = true): void {
  if (shown) camera.layers.enable(HINTS);
  else camera.layers.disable(HINTS);
}
