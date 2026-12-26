import { SphereGeometry, type BufferGeometry, type Vector3 } from 'three';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { loft, type LoftOptions, type Ring } from '../../world/kit/loft';
import type { DogBoneName } from './dogRig';

export { between, dyed } from '../coat';

/** One shape of a dog, placed against the origin of the bone that it follows. */
export interface DogPart extends ColoredPart {
  readonly bone: DogBoneName;
  /** Skin over a joint: how much of it, from 0 to 1, follows the next bone instead. */
  readonly bend?: { readonly to: DogBoneName; readonly share: (at: Vector3) => number };
  /** How long its hair is; none on eyes, nose and collar. */
  readonly fur?: number;
}

/** A shape along Z from its cross-sections. */
export type Section = readonly [z: number, y: number, wide: number, up: number, down: number];

export function hull(sections: readonly Section[], options: LoftOptions = {}): BufferGeometry {
  return loft(
    sections.map(([z, y, wide, up, down]): Ring => ({ at: [0, y, z], wide, up, down })),
    options,
  );
}

/** A limb along its middle line: `[x, y, z, across, along]`. */
export type Station = readonly [number, number, number, number, number];

export function limb(stations: readonly Station[], sides = 8): BufferGeometry {
  return loft(
    stations.map(([x, y, z, wide, deep]): Ring => ({ at: [x, y, z], wide, up: deep })),
    { sides, up: [0, 0, -1] },
  );
}

/** Unit sphere to be scaled into shape; the segment counts fit how large it is on screen. */
export function ball(segments: number, rings: number): SphereGeometry {
  return new SphereGeometry(1, segments, rings);
}
