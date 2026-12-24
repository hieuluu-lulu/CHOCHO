import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  type MeshLambertMaterial,
} from 'three';
import { createRandom } from '../../../utils/createRandom';
import { createBushMaterial } from '../foliage/bushMaterial';
import type { Landscape } from '../terrain/Landscape';
import {
  endShare,
  ROW_HALF,
  ROW_OUTLINE,
  ROW_SPACING,
  spotOnRow,
  type RowRun,
  type TeaHill,
  type TeaRows,
} from './teaRows';

/** Fixes how the bushes swell and how fresh each row is. */
const TEA_SEED = 411;
/** A row is cut across about this often, more often at its ends, which are round. */
const STATION = 0.9;
const NEAR_END = [0.02, 0.2, 0.6] as const;
/** The rows of a hill are cut into so many wedges, each a mesh, so that few are out of sight. */
const WEDGES = { large: 8, small: 2, from: 9 } as const;
/** Bare earth reaches from under a row to under the next, this far over the painted ground. */
const EARTH = { from: ROW_HALF - 0.12, to: ROW_SPACING / 2 + 0.1, lift: 0.045 } as const;

/** The leaves of a row from its middle down to the ground; tea is pale where it is young. */
const YOUNG = ['#A9C94A', '#8DB83E'].map((color) => new Color(color));
const LEAF = ['#8FBB3F', '#6FA136', '#4A7F2E', '#2F5F27', '#1E4320'].map(
  (color) => new Color(color),
);
const SOIL = [new Color('#8A5A38'), new Color('#6E4630')] as const;

/** Collects lines of corners across a row, each joined to the one before. */
class Strip {
  readonly positions: number[] = [];
  readonly colors: number[] = [];
  readonly index: number[] = [];

  get corners(): number {
    return this.positions.length / 3;
  }

  corner(x: number, y: number, z: number, { r, g, b }: Color): void {
    this.positions.push(x, y, z);
    this.colors.push(r, g, b);
  }

  /** Joins two lines of so many corners each, the later one added last. */
  join(before: number, after: number, count: number): void {
    for (let at = 0; at + 1 < count; at += 1) {
      const [a, b, c, d] = [before + at, before + at + 1, after + at, after + at + 1];
      this.index.push(a, c, b, b, c, d);
    }
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.index);
    // Corners are shared, so that a hedge is as round as it is meant to be.
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** The outline from one side to the other: how far across, how high, and which leaf. */
const PROFILE = [
  ...ROW_OUTLINE.map(([across, height], leaf) => ({ across: -across, height, leaf })).reverse(),
  ...ROW_OUTLINE.slice(1).map(([across, height], index) => ({ across, height, leaf: index + 1 })),
];

/**
 * Đồi chè: hedges of tea along the curves of the hills, as round as they are clipped, with bare
 * red earth between them. Their leaves close by are the `TeaShoots`.
 */
export function createTea(landscape: Landscape, tea: TeaRows): Group {
  const random = createRandom(TEA_SEED);
  const group = new Group();
  group.name = 'tea';
  const material: MeshLambertMaterial = createBushMaterial();
  tea.hills.forEach((hill, number) => {
    const count = hill.rise.height > WEDGES.from ? WEDGES.large : WEDGES.small;
    const wedges = Array.from({ length: count }, () => new Strip());
    for (const row of hill.rows) {
      // Some rows have just been picked, others are full of young leaves.
      const fresh = random();
      for (const run of row.runs) {
        for (const piece of cut(run, count)) {
          const strip = wedges[wedgeOf(piece, count)];
          if (strip) grow(strip, landscape, { hill, out: row.out, run, piece, fresh });
        }
      }
    }
    wedges.forEach((strip, index) => {
      if (strip.corners === 0) return;
      const mesh = new Mesh(strip.build(), material);
      mesh.name = `tea-${String(number)}-${String(index)}`;
      mesh.receiveShadow = true;
      group.add(mesh);
    });
  });
  return group;
}

/** Cuts a run where one wedge of the hill ends and the next begins. */
function cut({ from, to }: RowRun, count: number): RowRun[] {
  const size = (Math.PI * 2) / count;
  const pieces: RowRun[] = [];
  let start = from;
  while (start < to - 1e-6) {
    const end = Math.min((Math.floor(start / size + 1e-6) + 1) * size, to);
    pieces.push({ from: start, to: end });
    start = end;
  }
  return pieces;
}

function wedgeOf({ from, to }: RowRun, count: number): number {
  const middle = (from + to) / 2 / (Math.PI * 2);
  return Math.floor((middle - Math.floor(middle)) * count) % count;
}

/** Chance that is the same for the same spot of a row, wherever the wedges are cut. */
function vary(out: number, angle: number, salt: number): number {
  const value = Math.sin(out * 12.9898 + Math.round(angle * out * 4) * 78.233 + salt) * 43758.5453;
  return value - Math.floor(value) - 0.5;
}

const shade = new Color();

/** What is grown at once: a piece of a run of a row. */
interface Planting {
  readonly hill: TeaHill;
  readonly out: number;
  readonly run: RowRun;
  readonly piece: RowRun;
  /** How much of it are young leaves, 0 to 1. */
  readonly fresh: number;
}

/** Where a piece is cut across: every so often, and more often where the run ends. */
function stationsOf({ out, run, piece }: Planting, closed: boolean): readonly number[] {
  const angles = [piece.from, piece.to];
  const add = (angle: number): void => {
    if (angle > piece.from && angle < piece.to) angles.push(angle);
  };
  const end = closed ? 0 : (NEAR_END.at(-1) ?? 0) / out;
  for (const inside of closed ? [] : NEAR_END) {
    add(run.from + inside / out);
    add(run.to - inside / out);
  }
  const [first, last] = [run.from + end, run.to - end];
  const steps = Math.max(Math.round(((last - first) * out) / STATION), closed ? 9 : 1);
  for (let step = 1; step < steps; step += 1) add(first + ((last - first) * step) / steps);
  angles.sort((a, b) => a - b);
  return angles.filter((angle, index) => {
    const before = angles[index - 1];
    return before === undefined || (angle - before) * out > 0.01;
  });
}

/** A hedge, and the earth to either side of it. */
function grow(strip: Strip, landscape: Landscape, planting: Planting): void {
  const { hill, out, run, fresh } = planting;
  const closed = run.to - run.from >= Math.PI * 2 - 1e-6;
  /** The hedge itself and both strips of earth: so many corners across, and the last line of each. */
  const widths = [PROFILE.length, 2, 2];
  let before: readonly number[] = [];
  for (const angle of stationsOf(planting, closed)) {
    const inside = closed ? Infinity : Math.min(angle - run.from, run.to - angle) * out;
    const share = Math.max(endShare(inside), 0.12);
    const [x, z] = spotOnRow(hill, out, angle);
    const [aheadX, aheadZ] = spotOnRow(hill, out, angle + 0.02 / Math.max(out, 1));
    const length = Math.hypot(aheadX - x, aheadZ - z) || 1;
    // Away from the middle of the hill, square to the row.
    const [outX, outZ] = [(aheadZ - z) / length, -(aheadX - x) / length];
    const swell = (1 + vary(out, angle, 1) * 0.13) * share;
    const high = (1 + vary(out, angle, 2) * 0.16) * share;
    const tone = 0.9 + vary(out, angle, 3) * 0.16 + fresh * 0.16;
    const put = (across: number, height: number, color: Color): void => {
      const [atX, atZ] = [x + outX * across, z + outZ * across];
      strip.corner(atX, landscape.heightAt(atX, atZ) + height, atZ, color);
    };

    const starts = [strip.corners];
    for (const { across, height, leaf } of PROFILE) {
      shade.copy(LEAF[leaf] ?? SOIL[0]).multiplyScalar(tone);
      const young = YOUNG[leaf];
      if (young) shade.lerp(young, fresh * 0.7);
      put(across * swell, height > 0 ? height * high : height, shade);
    }
    for (const side of [-1, 1]) {
      starts.push(strip.corners);
      // Seen from above, both of them run the same way across.
      const [near, far] = side < 0 ? [EARTH.to, EARTH.from] : [EARTH.from, EARTH.to];
      put(side * near, EARTH.lift, side < 0 ? SOIL[0] : SOIL[1]);
      put(side * far, EARTH.lift, side < 0 ? SOIL[1] : SOIL[0]);
    }
    before.forEach((line, index) => {
      strip.join(line, starts[index] ?? 0, widths[index] ?? 0);
    });
    before = starts;
  }
}
