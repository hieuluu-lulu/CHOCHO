import type { SceneOptions } from '../scenes/NeighborhoodScene';

/**
 * Reads the debugging switches from the page address. All of them need `?debug`:
 * - `spawn=<junction>` starts at a junction of the neighborhood instead of the forecourt;
 * - `view=x,y,z,yaw,pitch` looks at the world from a fixed camera, angles in degrees.
 */
export function readDebugOptions(search: string): { enabled: boolean; scene: SceneOptions } {
  const params = new URLSearchParams(search);
  if (!params.has('debug')) return { enabled: false, scene: {} };

  const view = (params.get('view') ?? '').split(',').map(Number);
  const [x, y, z, yaw = 0, pitch = 0] = view;
  const valid =
    x !== undefined && y !== undefined && z !== undefined && view.every(Number.isFinite);
  const radians = Math.PI / 180;
  return {
    enabled: true,
    scene: {
      spawn: params.get('spawn') ?? undefined,
      view: valid ? { x, y, z, yaw: yaw * radians, pitch: pitch * radians } : undefined,
    },
  };
}
