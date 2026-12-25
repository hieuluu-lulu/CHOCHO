import { Group, Mesh, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Bounds } from '../../physics/CollisionWorld';
import { createGroundMaterial } from '../ground/groundMaterial';
import { GRASS, Soil, type Corner, type Lay } from '../ground/Soil';
import { CANAL_LEVEL, waterlineOf, type Channel } from './Channel';
import type { Landscape } from './Landscape';

/** Banks this long are one mesh, so that what is out of sight is not drawn. */
const REACH = 110;
/** A bank is looked at this often, and cut across where it changes, or at least this often. */
const LOOK = 0.5;
const ROW = 1.9;
const CHANGE = 0.025;
/** Its foot lies a little under the grass, and so does whatever is level outside of the canal. */
const FOOT = -0.04;
/** How much its normals are bent upwards. */
const UPWARD = 0.9;
/** Whatever lies deeper than this is never seen: the water covers it. */
const COVERED = CANAL_LEVEL - 0.05;

/** One line that runs along a bank. */
interface Line {
  /** How far inside of what was dug it lies. */
  readonly inside: number;
  /** How far it strays from there to either side, and up and down. */
  readonly strays: number;
  readonly heaves: number;
  readonly lay: Lay;
  /** Colour of the earth that shows there. */
  readonly tint?: string;
}

/** From the foot of a bank over its crest and down into the water: grass on top, mud below. */
function linesOf({ bank }: Channel): readonly Line[] {
  const { out, lip } = bank;
  const waterline = waterlineOf(bank);
  // The grass is cut off along a straight line: the crest never strays outside of that.
  const stray = lip - 0.02;
  return [
    { inside: -out, strays: 0, heaves: 0, lay: GRASS },
    { inside: -out * 0.62, strays: stray * 0.4, heaves: 0.02, lay: GRASS },
    { inside: -out * 0.2, strays: stray * 0.5, heaves: 0.06, lay: [-0.6, 0, 0] },
    { inside: lip, strays: stray, heaves: 0.05, lay: [-0.08, 0, 0] },
    {
      inside: (lip + waterline) / 2,
      strays: stray * 1.3,
      heaves: 0,
      lay: [0.3, 0, 0],
      tint: PALETTE.bankMud,
    },
    { inside: waterline + 0.1, strays: stray, heaves: 0, lay: [0.8, 0, 0], tint: PALETTE.bankMud },
  ];
}

/** Smooth noise along a line, between -1 and 1. */
function wander(at: number, seed: number): number {
  return (
    Math.sin(at * 0.83 + seed) * 0.5 +
    Math.sin(at * 1.97 + seed * 2.3) * 0.3 +
    Math.sin(at * 4.1 + seed * 4.7) * 0.2
  );
}

/**
 * The banks of canals and ditches, as the landscape has them: `dugAt` gives their height, so where
 * two canals meet or a way crosses one there is none.
 */
export function createBanks(landscape: Landscape, channels: readonly Channel[]): Group {
  const object = new Group();
  object.name = 'banks';
  const material = createGroundMaterial();
  channels.forEach((channel, index) => {
    const alongX = channel.maxX - channel.minX >= channel.maxZ - channel.minZ;
    const parts = cutUp(channel, alongX);
    parts.forEach((part, piece) => {
      const soil = new Soil();
      for (const side of sidesOf(part, channel, alongX)) heap(soil, side, landscape);
      if (soil.isEmpty) return;
      const mesh = new Mesh(softened(soil.build()), material);
      mesh.name = `bank-${String(index + 1)}-${String(piece)}`;
      mesh.receiveShadow = true;
      object.add(mesh);
    });
  });
  return object;
}

/** A bank is overgrown, and its blades catch the light from above: neither side lies in the dark. */
function softened(geometry: BufferGeometry): BufferGeometry {
  const normal = geometry.getAttribute('normal');
  for (let corner = 0; corner < normal.count; corner += 1) {
    const [x, y, z] = [normal.getX(corner), normal.getY(corner) + UPWARD, normal.getZ(corner)];
    const length = Math.hypot(x, y, z);
    normal.setXYZ(corner, x / length, y / length, z / length);
  }
  return geometry;
}

function cutUp(channel: Channel, alongX: boolean): Bounds[] {
  const { minX, maxX, minZ, maxZ } = channel;
  const length = alongX ? maxX - minX : maxZ - minZ;
  const count = Math.max(1, Math.round(length / REACH));
  return Array.from({ length: count }, (_, piece) => {
    const [from, to] = [(piece / count) * length, ((piece + 1) / count) * length];
    return alongX
      ? { minX: minX + from, maxX: minX + to, minZ, maxZ }
      : { minX, maxX, minZ: minZ + from, maxZ: minZ + to };
  });
}

/** One side of a canal: where it runs from and to, and which way it is to the water. */
interface Side {
  readonly from: readonly [x: number, z: number];
  readonly along: readonly [x: number, z: number];
  readonly inward: readonly [x: number, z: number];
  readonly length: number;
  readonly lines: readonly Line[];
}

function sidesOf(part: Bounds, channel: Channel, alongX: boolean): Side[] {
  const lines = linesOf(channel);
  const { out } = channel.bank;
  const { minX, maxX, minZ, maxZ } = part;
  const sides: Side[] = [];
  const add = (
    from: Side['from'],
    along: Side['along'],
    inward: Side['inward'],
    length: number,
  ): void => {
    sides.push({ from, along, inward, length, lines });
  };
  // At its ends a bank goes on round the corner.
  const [first, last] = alongX
    ? [minX === channel.minX, maxX === channel.maxX]
    : [minZ === channel.minZ, maxZ === channel.maxZ];
  const [before, after] = [first ? out : 0, last ? out : 0];
  if (alongX) {
    const length = maxX - minX + before + after;
    add([minX - before, minZ], [1, 0], [0, 1], length);
    add([minX - before, maxZ], [1, 0], [0, -1], length);
    if (first) add([minX, minZ], [0, 1], [1, 0], maxZ - minZ);
    if (last) add([maxX, minZ], [0, 1], [-1, 0], maxZ - minZ);
  } else {
    const length = maxZ - minZ + before + after;
    add([minX, minZ - before], [0, 1], [1, 0], length);
    add([maxX, minZ - before], [0, 1], [-1, 0], length);
    if (first) add([minX, minZ], [1, 0], [0, 1], maxX - minX);
    if (last) add([minX, maxZ], [1, 0], [0, -1], maxX - minX);
  }
  return sides;
}

/** Heaps up one side, row by row. */
function heap(soil: Soil, side: Side, landscape: Landscape): void {
  const { from, along, inward, length, lines } = side;
  const spot = (t: number, inside: number): readonly [x: number, z: number] => [
    from[0] + along[0] * t + inward[0] * inside,
    from[1] + along[1] * t + inward[1] * inside,
  ];
  const seed = from[0] * 0.37 + from[1] * 0.71 + inward[0] * 2 + inward[1];
  const heightsAt = (t: number): number[] =>
    lines.map(({ inside }) => landscape.dugAt(...spot(t, inside)));
  const rowAt = (t: number, heights: readonly number[]): Corner[] =>
    lines.map(({ inside, strays, heaves, ...look }, line) => {
      const [x, z] = spot(t, inside + wander(t, seed) * strays);
      const height = heights[line] ?? 0;
      // Where nothing is heaped up, nothing heaves either.
      const heave = height > 0.04 ? wander(t * 0.7, seed + 9) * heaves : 0;
      return {
        at: [x, inside < 0 && Math.abs(height) < 0.01 ? FOOT : height + heave, z],
        ...look,
      };
    });

  let kept = { t: 0, heights: heightsAt(0) };
  let row = rowAt(0, kept.heights);
  const close = (t: number, heights: readonly number[]): void => {
    const next = rowAt(t, heights);
    for (let line = 0; line + 1 < lines.length; line += 1) {
      const [a, b, c, d] = [row[line], row[line + 1], next[line + 1], next[line]];
      if (!a || !b || !c || !d) continue;
      if ([a, b, c, d].every(({ at }) => at[1] < COVERED)) continue;
      soil.quad(a, b, c, d);
    }
    row = next;
    kept = { t, heights: [...heights] };
  };
  const looks = Math.max(1, Math.ceil(length / LOOK));
  let before = kept;
  for (let look = 1; look <= looks; look += 1) {
    const t = (look / looks) * length;
    const heights = heightsAt(t);
    const changes = heights.some(
      (height, line) => Math.abs(height - (kept.heights[line] ?? 0)) > CHANGE,
    );
    if (changes && before.t > kept.t) close(before.t, before.heights);
    if (changes || look === looks || t - kept.t >= ROW) close(t, heights);
    before = { t, heights };
  }
}
