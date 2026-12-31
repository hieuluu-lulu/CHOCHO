import { Vector3 } from 'three';
import { icosahedron } from '../../../utils/ellipsoid';
import { createRandom } from '../../../utils/createRandom';
import type { Offset, PropBuilder } from '../WorldBuilder';
import { shaded } from '../kit/loft';
import { CELLS, type Cell } from './atlas';
import { Leaves } from './Leaves';

export interface ClumpOptions {
  /** What grows on it: broad leaves unless told. */
  readonly cell?: Cell;
  /** How many bunches of leaves; more for a larger clump unless told. */
  readonly bunches?: number;
  /** Its height as a share of its width. */
  readonly flat?: number;
  /** No leaf hangs lower than this. */
  readonly floor?: number;
  /** Brightens or darkens the whole clump. */
  readonly light?: number;
}

/** A small clump, as in a pot or on a clipped bush, has small leaves. */
const SMALL = 0.5;
/** How far the bunches reach, and how large the dark heart between them is, for a radius of 1. */
const BUNCH = 0.6;
const OUT = 0.68;
const HEART = 0.72;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const outward = new Vector3();
const facing = new Vector3();
const right = new Vector3();
const up = new Vector3();
const light = new Vector3();

/**
 * A clump of leaves: bunches from the sheet all round, each tilted its own way, over a dark heart
 * that keeps the sky from showing through. All of them are lit as one round shape, bright at the
 * top and dim below, so a few clumps together make a crown. No two are alike.
 */
export function addClump(
  prop: PropBuilder,
  color: string,
  radius: number,
  { x = 0, y = 0, z = 0 }: Offset,
  { cell, bunches, flat = 1, floor = -Infinity, light: glow = 1 }: ClumpOptions = {},
): void {
  const random = createRandom(
    Math.abs(Math.round((x * 7.1 + y * 13.3 + z * 17.7 + radius * 31) * 1000)) + 1,
  );
  const picture = cell ?? (radius < SMALL ? CELLS.hedge : CELLS.broad);
  const count = bunches ?? Math.round(Math.min(10 + radius * 3.5, 18));
  const leaves = new Leaves();
  const turn = random() * Math.PI * 2;
  for (let index = 0; index < count; index += 1) {
    // Evenly round a ball, then a little out of place.
    const height = 1 - ((index + 0.5) / count) * 2;
    const angle = turn + index * GOLDEN_ANGLE;
    const level = Math.sqrt(1 - height * height);
    outward.set(Math.cos(angle) * level, height, Math.sin(angle) * level);
    facing
      .set(random() - 0.5, random() - 0.5, random() - 0.5)
      .multiplyScalar(1.7)
      .add(outward)
      .normalize();
    right
      .set(random() - 0.5, random() - 0.5, random() - 0.5)
      .cross(facing)
      .normalize();
    up.crossVectors(facing, right);
    const size = radius * BUNCH * (0.85 + random() * 0.3);
    right.multiplyScalar(size);
    up.multiplyScalar(size);
    // Pressed flat as a whole: where the bunches are, and how they lie.
    right.y *= flat;
    up.y *= flat;
    const reach = radius * OUT * (0.9 + random() * 0.24);
    const at = new Vector3(outward.x * reach, outward.y * reach * flat, outward.z * reach);
    const lowest = y + at.y - Math.abs(right.y) - Math.abs(up.y);
    at.y += Math.max(floor - lowest, 0);
    light.copy(outward).multiplyScalar(0.85);
    light.y += 0.4;
    light.normalize();
    const shade = glow * (1.12 + 0.55 * (height * 0.5 + 0.5) + (random() - 0.5) * 0.3);
    leaves.card(picture, at, right, up, light.clone(), { shade, warm: (random() - 0.4) * 0.16 });
  }
  prop.sheet(leaves.build(), color, { x, y, z });

  const heart = radius * HEART;
  const core = icosahedron(heart, 0).rotateY(turn).scale(1, flat, 1);
  const lift = Math.max(floor - (y - heart * flat), 0);
  prop.shape(
    shaded(core, (spot) => glow * (0.42 + 0.2 * (spot.y / (heart * flat)))),
    color,
    { x, y: y + lift, z },
  );
}
