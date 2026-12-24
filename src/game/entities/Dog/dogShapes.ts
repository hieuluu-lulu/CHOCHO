import {
  Color,
  Float32BufferAttribute,
  MathUtils,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { loft, type LoftOptions, type Ring } from '../../world/kit/loft';
import type { DogBoneName } from './dogRig';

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

/** From 0 to 1 as a value goes from one edge to the other, whichever is the greater. */
export function between(value: number, from: number, to: number): number {
  const share = MathUtils.clamp((value - from) / (to - from), 0, 1);
  return share * share * (3 - 2 * share);
}

/**
 * Grows the coat of a shape in its colours: `paint` is given every corner and its normal, and
 * mixes what grows there into `coat`. The part itself is then white.
 */
export function dyed(
  geometry: BufferGeometry,
  coat: string,
  paint: (mixed: Color, at: Vector3, normal: Vector3) => void,
): BufferGeometry {
  const [positions, normals] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
  const colors = new Float32Array(positions.count * 3);
  const [color, at, normal] = [new Color(), new Vector3(), new Vector3()];
  for (let i = 0; i < positions.count; i += 1) {
    color.set(coat);
    paint(color, at.fromBufferAttribute(positions, i), normal.fromBufferAttribute(normals, i));
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}
