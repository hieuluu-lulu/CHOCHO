import { Vector3, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { Leaves } from '../foliage/Leaves';
import type { PropBuilder, WorldBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { tube, type Point } from './shapes';
import { seedAt } from './variation';
import type { WallFootprint } from './walls';

/** The hedge changes height about this often. */
const HEDGE_STATION = 0.8;
/** The dark inside of a hedge is this much narrower than its leaves. */
const HEART = 0.84;
/** …and ends so far before them, or it would show between them there. */
const HEART_INSET = 0.05;
/** Flowers per meter on each face. */
const FLOWER_DENSITY = 1.1;
const FLOWER_SIZE = 0.085;
/** A bunch of leaves this often along each face and the top, and how far each reaches. */
const LEAF_SPACING = 0.5;
const LEAF_REACH = 0.42;

/**
 * Hàng rào dâm bụt: a clipped hibiscus hedge that fills its footprint, a little uneven along the
 * top and never higher than `height`, with red flowers on both faces. At the default height it
 * can be jumped onto.
 */
export function addHedge(
  world: WorldBuilder,
  {
    x,
    z,
    sizeX,
    sizeZ,
    height = 1,
    flowers = true,
  }: WallFootprint & { readonly height?: number; readonly flowers?: boolean },
): void {
  const alongX = sizeX >= sizeZ;
  const [length, thickness] = alongX ? [sizeX, sizeZ] : [sizeZ, sizeX];
  const half = thickness / 2;
  const random = createRandom(seedAt(x, z, sizeX, sizeZ));
  const spot = (along: number, y: number, across: number): Point =>
    alongX ? [along, y, across] : [across, y, along];

  world.place({ x, z }, (prop) => {
    prop.solidBox(sizeX, height, sizeZ);
    const bays = Math.max(Math.round(length / HEDGE_STATION), 1);
    // Upright faces up to a shoulder, then bevelled in to a flat top.
    const sections = Array.from({ length: bays + 1 }, (_, index): Point[] => {
      const reach = length / 2 - HEART_INSET;
      const along = -reach + (index / bays) * reach * 2;
      const top = (): number => height * (0.8 + random() * 0.08);
      const shoulder = (): number => height * (0.66 + random() * 0.1);
      return [
        spot(along, 0, -half * HEART),
        spot(along, shoulder(), -half * HEART),
        spot(along, top(), -half * 0.55),
        spot(along, top(), half * 0.55),
        spot(along, shoulder(), half * HEART),
        spot(along, 0, half * HEART),
      ];
    });
    // Dark in the shade of its own faces, lighter where the top catches the sun.
    const [faces, top] = [new Facets(), new Facets()];
    for (let bay = 0; bay < bays; bay += 1) {
      const [near, far] = [sections[bay], sections[bay + 1]];
      if (!near || !far) continue;
      const inside = spot(-length / 2 + ((bay + 0.5) / bays) * length, height * 0.3, 0);
      faces.band(near.slice(0, 2), far.slice(0, 2), inside, false);
      faces.band(near.slice(4), far.slice(4), inside, false);
      top.band(near.slice(1, 5), far.slice(1, 5), inside, false);
      for (const end of [bay === 0 ? near : undefined, bay === bays - 1 ? far : undefined]) {
        const [corner, ...rest] = end ?? [];
        if (corner) faces.fan(corner, rest, inside, false);
      }
    }
    prop.shape(faces.build(), PALETTE.hedgeHeart);
    prop.shape(top.build(), PALETTE.hedgeHeart);
    addHedgeLeaves(prop, random, { length, half, height }, spot);

    if (!flowers) return;
    const perFace = Math.floor(length * FLOWER_DENSITY);
    for (const face of [-1, 1]) {
      for (let index = 0; index < perFace; index += 1) {
        const along = -length / 2 + ((index + 0.2 + random() * 0.6) / perFace) * length;
        const [fx, fy, fz] = spot(along, height * (0.28 + random() * 0.34), face * (half + 0.015));
        prop.shape(createFlower(alongX, face, random() * 2), PALETTE.hibiscus, {
          x: fx,
          y: fy,
          z: fz,
        });
      }
    }
  });
}

/**
 * The leaves of a hedge: ragged along both faces and over the top, inside its footprint and never
 * above its height, darker towards the foot.
 */
function addHedgeLeaves(
  prop: PropBuilder,
  random: () => number,
  {
    length,
    half,
    height,
  }: { readonly length: number; readonly half: number; readonly height: number },
  spot: (along: number, y: number, across: number) => Point,
): void {
  const leaves = new Leaves();
  const cards = Math.max(Math.round(length / LEAF_SPACING), 1);
  const reach = Math.min(LEAF_REACH, length / 2);
  const place = (card: number): number => {
    const along = ((card + 0.3 + random() * 0.4) / cards - 0.5) * length;
    return Math.min(Math.max(along, reach - length / 2), length / 2 - reach);
  };
  for (const face of [-1, 1]) {
    for (let card = 0; card < cards; card += 1) {
      const tall = (height / 2) * (0.92 + random() * 0.08);
      const [x, , z] = spot(0, 0, face);
      leaves.card(
        CELLS.hedge,
        new Vector3(...spot(place(card), tall, face * half * (0.96 + random() * 0.04))),
        new Vector3(...spot(reach, 0, 0)),
        new Vector3(0, tall, 0),
        new Vector3(x * 0.75, 0.65, z * 0.75).normalize(),
        { shade: 1.2 + random() * 0.3, warm: random() * 0.1 },
        { shade: 0.72 },
      );
    }
  }
  // Both ends, so that the hedge does not look sawn off.
  for (const end of [-1, 1]) {
    const tall = height / 2;
    const [x, , z] = spot(end, 0, 0);
    leaves.card(
      CELLS.hedge,
      new Vector3(...spot(end * (length / 2 - 0.005), tall * 0.98, 0)),
      new Vector3(...spot(0, 0, half)),
      new Vector3(0, tall * 0.96, 0),
      new Vector3(x * 0.75, 0.65, z * 0.75).normalize(),
      { shade: 1.25, warm: random() * 0.1 },
      { shade: 0.72 },
    );
  }
  for (let card = 0; card < cards; card += 1) {
    const tilt = (random() - 0.5) * 0.1;
    leaves.card(
      CELLS.hedge,
      new Vector3(...spot(place(card), height * 0.94 - Math.abs(tilt), 0)),
      new Vector3(...spot(reach, tilt, 0)),
      new Vector3(...spot(0, 0, half)),
      new Vector3(0, 1, 0),
      { shade: 1.35 + random() * 0.3, warm: random() * 0.12 },
    );
  }
  prop.sheet(leaves.build(), PALETTE.leafGreen);
}

/** A hibiscus flower on a face of the hedge: five petals open to whoever walks past. */
export function createFlower(alongX: boolean, face: number, turn: number): BufferGeometry {
  const at = (angle: number, radius: number, out: number): Point => {
    const [aside, y] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    return alongX ? [aside, y, out * face] : [out * face, y, aside];
  };
  const petals = new Facets();
  const rim = Array.from({ length: 10 }, (_, corner): Point => {
    const angle = turn + (corner / 10) * Math.PI * 2;
    return corner % 2 === 0 ? at(angle, FLOWER_SIZE, 0.02) : at(angle, FLOWER_SIZE * 0.6, 0.008);
  });
  return petals.fan([0, 0, 0], rim, at(0, 0, -1)).build();
}

const POST_SPACING = 1.3;
const POST = 0.08;
const RAIL_RADIUS = 0.028;
/** Distance between two slats of the lattice, and the width of one. */
const SLAT_PITCH = 0.4;
const SLAT_WIDTH = 0.045;
/** The two layers of slats stand this far either side of the middle. */
const SLAT_OFFSET = 0.03;
/** A slat cut shorter than this by the end of the fence is left out. */
const SHORTEST_SLAT = 0.16;

/**
 * Hàng rào tre: a bamboo fence, slats woven into a diamond lattice between posts and two rails.
 * It stands in the middle of its footprint, which blocks the way as a whole; at the default height
 * it can be jumped onto.
 */
export function addBambooFence(
  world: WorldBuilder,
  { x, z, sizeX, sizeZ, height = 1 }: WallFootprint & { readonly height?: number },
): void {
  const alongX = sizeX >= sizeZ;
  const length = Math.max(sizeX, sizeZ);
  // Everything is laid out along X and, for a fence along Z, turned as a whole.
  const yaw = alongX ? 0 : Math.PI / 2;
  const at = (along: number): { x: number; z: number } =>
    alongX ? { x: along, z: 0 } : { x: 0, z: -along };

  world.place({ x, z }, (prop) => {
    prop.solidBox(sizeX, height, sizeZ);
    const bays = Math.max(Math.ceil(length / POST_SPACING), 1);
    const end = (length - POST) / 2;
    for (let post = 0; post <= bays; post += 1) {
      prop.box(PALETTE.bambooOld, POST, height, POST, at(-end + (post / bays) * end * 2));
    }
    for (const part of [0.24, 0.8]) {
      const rail = tube([-end, height * part, 0], [end, height * part, 0], RAIL_RADIUS, 3);
      prop.shape(rail, PALETTE.bamboo, { yaw });
    }

    // Slats at 45 degrees: one layer rising to the right, the other, behind it, to the left.
    const [bottom, top] = [0.07, height - 0.07];
    const run = top - bottom;
    const reach = end - POST / 2;
    for (const [layer, color] of [
      [-1, PALETTE.bambooOld],
      [1, PALETTE.bamboo],
    ] as const) {
      const slats = new Facets();
      for (let start = -reach - run + SLAT_PITCH / 2; start < reach; start += SLAT_PITCH) {
        const [from, to] = [Math.max(start, -reach), Math.min(start + run, reach)];
        if (to - from < SHORTEST_SLAT) continue;
        const rise = (along: number): number =>
          layer < 0 ? bottom + (along - start) : top - (along - start);
        addSlat(slats, [from, rise(from)], [to, rise(to)], layer * SLAT_OFFSET);
      }
      if (!slats.isEmpty) prop.shape(slats.build(), color, { yaw });
    }
  });
}

/** A flat strip in the plane z = `z`, seen from both sides. */
function addSlat(
  slats: Facets,
  from: readonly [x: number, y: number],
  to: readonly [x: number, y: number],
  z: number,
): void {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const scale = SLAT_WIDTH / 2 / Math.hypot(dx, dy);
  const [sideX, sideY] = [-dy * scale, dx * scale];
  const corners: [Point, Point, Point, Point] = [
    [from[0] - sideX, from[1] - sideY, z],
    [from[0] + sideX, from[1] + sideY, z],
    [to[0] + sideX, to[1] + sideY, z],
    [to[0] - sideX, to[1] - sideY, z],
  ];
  for (const behind of [-1, 1]) slats.quad(...corners, [from[0], from[1], z + behind]);
}
