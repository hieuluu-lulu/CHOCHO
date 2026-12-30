import { SphereGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { tube, type Point } from './shapes';
import { seedAt } from './variation';

/** What the village sets up on the river for a boat race: a raft to board from, poles and flags. */

const WATER_BARRIER = 6;
const RAIL = 0.14;
/** A culm of the raft is so thick, and they lie side by side. */
const CULM = 0.088;

/** A part of the raft: its middle, and how far it reaches along X and Z. */
export interface RaftPart {
  readonly x: number;
  readonly z: number;
  readonly sizeX: number;
  readonly sizeZ: number;
}

/**
 * Bè tre: culms of bamboo laid side by side the long way, lashed to beams that lie across below
 * them. One walks on it `height` above the ground; the river is just under it.
 */
export function addRaft(world: WorldBuilder, part: RaftPart, height: number): void {
  const { x, z, sizeX, sizeZ } = part;
  const random = createRandom(seedAt(x, z));
  world.place({ x, z }, (prop) => {
    prop.solidBox(sizeX, height, sizeZ);
    const lengthways = sizeX > sizeZ;
    const [long, wide] = lengthways ? [sizeX, sizeZ] : [sizeZ, sizeX];
    const at = (along: number, y: number, across: number): Point =>
      lengthways ? [along, y, across] : [across, y, along];
    const culms = Math.round(wide / (CULM * 1.96));
    for (let culm = 0; culm < culms; culm += 1) {
      const across = ((culm + 0.5) / culms - 0.5) * wide;
      const color =
        culm % 7 === 3 ? PALETTE.bamboo : culm % 5 === 2 ? PALETTE.sunlitCream : PALETTE.bambooOld;
      const y = height - CULM - random() * 0.012;
      // Each is of two or three pieces, with their joints where they happen to be.
      let from = -long / 2 - random() * 0.12;
      const end = long / 2 + random() * 0.12;
      while (from < end - 0.05) {
        const to = Math.min(from + 2.6 + random() * 1.6, end);
        prop.shape(tube(at(from, y, across), at(to, y, across), CULM, 7, CULM * 0.93), color);
        prop.shape(
          tube(at(to - 0.03, y, across), at(to + 0.03, y, across), CULM * 1.07, 6),
          PALETTE.strawShade,
        );
        from = to;
      }
    }
    // Beams below, what it floats on, and the lashings over it.
    const ties = Math.max(2, Math.round(long / 1.9));
    for (let tie = 0; tie <= ties; tie += 1) {
      const along = (tie / ties - 0.5) * (long - 0.36);
      const half = wide / 2 + 0.07;
      prop.shape(
        tube(at(along, height - CULM * 3, -half), at(along, height - CULM * 3, half), CULM, 7),
        PALETTE.bambooOld,
      );
      for (let culm = 0; culm < culms; culm += 2) {
        const across = ((culm + 0.5) / culms - 0.5) * wide;
        // Only as much of it as shows: over the top, and into the gaps on either side.
        const ring = new TorusGeometry(CULM * 1.12, 0.014, 3, 4, Math.PI);
        if (lengthways) ring.rotateY(Math.PI / 2);
        const [dx, dy, dz] = at(along, height - CULM, across);
        prop.shape(ring.translate(dx, dy, dz), PALETTE.straw);
      }
    }
    for (const side of [-1, 1])
      prop.shape(
        tube(
          at(-long / 2, height - CULM * 4.4, side * wide * 0.34),
          at(long / 2, height - CULM * 4.4, side * wide * 0.34),
          CULM * 1.5,
          8,
        ),
        PALETTE.bamboo,
      );
  });
}

/** Unseen, along an edge of the raft: whoever walks there does not fall into the river. */
export function addRaftEdge(
  world: WorldBuilder,
  from: readonly [x: number, z: number],
  to: readonly [x: number, z: number],
): void {
  const [x, z] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  const sizeX = Math.abs(to[0] - from[0]) + RAIL;
  const sizeZ = Math.abs(to[1] - from[1]) + RAIL;
  world.place({ x, z }, (prop) => prop.barrierBox(sizeX, WATER_BARRIER, sizeZ));
}

/** A long triangle of cloth that has just been caught by the wind; it flies along +X. */
function streamer(
  prop: PropBuilder,
  y: number,
  long: number,
  high: number,
  color: string,
  x = 0,
): void {
  const cloth = new Facets();
  const pieces = 5;
  const edge = (index: number, up: number): Point => {
    const share = index / pieces;
    const half = (high / 2) * (1 - share * 0.94);
    return [
      0.03 + share * long,
      y - share * share * long * 0.16 + up * half,
      Math.sin(share * 5.2) * 0.07 * long,
    ];
  };
  for (let index = 0; index < pieces; index += 1)
    for (const behind of [-9, 9])
      cloth.quad(edge(index, -1), edge(index, 1), edge(index + 1, 1), edge(index + 1, -1), [
        0,
        y,
        behind,
      ]);
  prop.shape(cloth.build(), color, { x });
}

/** A bamboo pole that stands in the river between two lanes, with a streamer at its top. */
export function addLanePole(
  world: WorldBuilder,
  { color, ...origin }: Offset & { readonly color: string },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0));
  const [lean, high] = [(random() - 0.5) * 0.16, 2.3 + random() * 0.3];
  world.place(origin, (prop) => {
    prop.shape(tube([0, -0.5, 0], [lean, high, lean * 0.6], 0.042, 6, 0.024), PALETTE.bambooOld);
    for (const y of [0.55, 1.15, 1.75])
      prop.shape(
        tube([(lean * y) / high, y, 0], [(lean * y) / high, y + 0.035, 0], 0.046, 6),
        PALETTE.strawShade,
      );
    streamer(prop, high - 0.2, 0.78, 0.34, color, lean * 0.9);
  });
}

/**
 * Tiêu: the post that a boat goes round. A thick pole banded in the colour of its lane, on a small
 * float of bamboo that keeps it upright, with a long streamer and a ball of straw at the top.
 */
export function addTurningPost(
  world: WorldBuilder,
  { color, ...origin }: Offset & { readonly color: string },
): void {
  world.place(origin, (prop) => {
    const high = 4.6;
    prop.shape(tube([0, -0.5, 0], [0, high, 0], 0.075, 9, 0.05), PALETTE.sunlitCream);
    for (let band = 0; band < 5; band += 1) {
      const y = 0.45 + band * 0.78;
      prop.shape(tube([0, y, 0], [0, y + 0.39, 0], 0.079 - band * 0.004, 9), color);
    }
    // The float: a triangle of culms, tied at the corners.
    const corners = [0, 1, 2].map((corner): Point => {
      const angle = (corner / 3) * Math.PI * 2 + 0.4;
      return [Math.cos(angle) * 0.72, 0.09, Math.sin(angle) * 0.72];
    });
    corners.forEach((from, index) => {
      const to = corners[(index + 1) % 3] ?? from;
      const [dx, dz] = [(to[0] - from[0]) * 0.16, (to[2] - from[2]) * 0.16];
      prop.shape(
        tube([from[0] - dx, from[1], from[2] - dz], [to[0] + dx, to[1], to[2] + dz], 0.085, 7),
        PALETTE.bambooOld,
      );
      prop.shape(tube(from, [0, 1.15, 0], 0.028, 5), PALETTE.bamboo);
    });
    prop.shape(new SphereGeometry(0.13, 10, 7).scale(1, 1.15, 1), PALETTE.straw, {
      y: high + 0.08,
    });
    streamer(prop, high - 0.42, 1.7, 0.62, color);
    streamer(prop, high - 1.0, 1.15, 0.36, PALETTE.gold);
  });
}

/** A rope from pole to pole across the river, with pennants of all colours: where it is won. */
export function addPennantLine(
  world: WorldBuilder,
  poles: readonly (readonly [x: number, z: number])[],
  height: number,
  colors: readonly string[],
): void {
  poles.forEach(([x, z], index) => {
    world.place({ x, z }, (prop) => {
      prop.shape(tube([0, -0.5, 0], [0, height + 0.5, 0], 0.062, 7, 0.036), PALETTE.bambooOld);
      prop.shape(new SphereGeometry(0.07, 8, 6), PALETTE.gold, { y: height + 0.54 });
      const next = poles[index + 1];
      if (!next) return;
      const [dx, dz] = [next[0] - x, next[1] - z];
      const long = Math.hypot(dx, dz);
      const spot = (share: number): Point => [
        dx * share,
        height - Math.sin(share * Math.PI) * long * 0.045,
        dz * share,
      ];
      const pieces = Math.round(long / 0.62);
      const flags = new Map<string, Facets>();
      for (let piece = 0; piece < pieces; piece += 1) {
        const [from, to] = [spot(piece / pieces), spot((piece + 1) / pieces)];
        prop.shape(tube(from, to, 0.012, 4), PALETTE.straw);
        const color = colors[piece % colors.length] ?? PALETTE.gold;
        const cloth = flags.get(color) ?? new Facets();
        flags.set(color, cloth);
        const middle: Point = [
          (from[0] + to[0]) / 2,
          (from[1] + to[1]) / 2 - 0.46,
          (from[2] + to[2]) / 2 + 0.05 * (piece % 2 === 0 ? 1 : -1),
        ];
        const [left, right] = [spot((piece + 0.14) / pieces), spot((piece + 0.86) / pieces)];
        for (const behind of [-9, 9])
          cloth.triangle(left, right, middle, [middle[0], middle[1], middle[2] + behind]);
      }
      for (const [color, cloth] of flags) prop.shape(cloth.build(), color);
    });
  });
}
