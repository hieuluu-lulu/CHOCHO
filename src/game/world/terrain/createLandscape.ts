import { Group, Mesh } from 'three';
import { PALETTE } from '../../../data/palette';
import { createGroundMaterial } from '../ground/groundMaterial';
import { Soil, type Corner, type Lay } from '../ground/Soil';
import type { Landscape, Rise } from './Landscape';
import type { Spot } from './Patches';
import type { Station, Way } from './Way';

/** The surface of a way lies this far above the ground it is stood on, clear of what it crosses. */
const LIFT = 0.025;
/** The foot of a bank reaches this far below the fields, so that no gap opens under it. */
const FOOT = -0.12;
/** That of a dyke may stand in a canal that runs under it, and goes down to its bed. */
const DEEP_FOOT = -0.9;
const footUnder = (height: number): number => (height > TRACK_HEIGHT ? DEEP_FOOT : FOOT);
/** Where wheels run and where grass grows again between them, in from the edge of a way to its middle. */
const RUTS = 0.5;
const BETWEEN = 0.76;
/** Lower than this a way is a track with grass between its ruts; higher up it is trodden all over. */
const TRACK_HEIGHT = 1;
/** Bare earth without ruts, this far in from its edge. */
const BARE: Lay = [3, 0, 0];
const EDGE_OF_BARE: Lay = [0, 0, 0];
/** So many stretches of a way are one mesh, so that what is out of sight is not drawn. */
const STRETCHES = 24;
/** Nobody drives where a way is no wider than this: it is trodden bare in the middle. */
const FOOTPATH = 1.3;
/** On a hill the bank of a way is this wide, on ground at least this high. */
const HILL_BANK = 2.4;
const ON_HILL = 0.4;
/** The patches of a hill are about this wide; those this near to a way are sunk this deep. */
const HILL_PATCH = 2.4;
/** More patches than a hill has from end to end, to number them. */
const GRID = 1 << 12;
const SUNK_BESIDE = 1.2;
const SINK = 0.7;
/** To tell how far in tilled earth lies one looks at a spot, and at so many round it. */
const TILL = Array.from({ length: 9 }, (_, index) => {
  const [turn, away] = [(index / 8) * Math.PI * 2, index === 8 ? 0 : HILL_PATCH / 2];
  return [Math.cos(turn) * away, Math.sin(turn) * away] as const;
});
/** A way that ends higher than this gets a round end, of so many sides. */
const CAPPED = 0.5;
const CAP_SIDES = 8;
/** At a bridge it falls off into the canal, and is cut into so many rings to follow that. */
const CAP_RINGS = 8;
/** The top of a rise is cut into rings about this wide. */
const RING = 3.4;
/** The level ground of a yard is cut into patches of about this size. */
const PATCH = 4;
/** A round rise broader than this to either side has such a top as well, its patches reaching a
 * little over the edge of the slope. */
const BROAD = 20;
const OVERLAP = 1.004;
/** A bank is cut across about this often, so that a high one does not fall into long stripes. */
const BANK_STEP = 2.6;

/** The spot that lies so far on the way from one to another. */
const mix = (a: Spot, b: Spot, share: number): Spot => [
  a[0] + (b[0] - a[0]) * share,
  a[1] + (b[1] - a[1]) * share,
  a[2] + (b[2] - a[2]) * share,
];

const grass = (at: Spot): Corner => ({ at });

/**
 * Ways, mounds and islands as one mesh each, all of the same grass and earth as the ground. A hill
 * is bare wherever something `isTilled` on it.
 */
export function createLandscape(
  landscape: Landscape,
  isTilled: (x: number, z: number) => boolean = () => false,
): Group {
  const object = new Group();
  object.name = 'landscape';
  const material = createGroundMaterial();
  const add = (name: string, soil: Soil): void => {
    const mesh = new Mesh(soil.build(), material);
    mesh.name = name;
    mesh.receiveShadow = true;
    object.add(mesh);
  };
  for (const rise of landscape.plan.rises) {
    if (rise.hill) {
      heap(rise, landscape, isTilled).forEach((soil, index) => {
        add(`rise-${rise.id}-${String(index)}`, soil);
      });
    } else {
      add(`rise-${rise.id}`, raise(rise));
    }
  }
  landscape.plan.ways.forEach((way, index) => {
    const stations = landscape.stations[index] ?? [];
    for (let start = 0; start + 1 < stations.length; start += STRETCHES) {
      const stretch = stations.slice(start, start + STRETCHES + 1);
      add(`way-${way.id}-${String(start / STRETCHES)}`, pave(way, stretch, landscape));
    }
    const ends = new Soil();
    capEnds(ends, way, stations, landscape);
    if (!ends.isEmpty) add(`way-${way.id}-ends`, ends);
  });
  return object;
}

/** A way: trodden from edge to edge, and its banks down to the fields. */
function pave(way: Way, stations: readonly Station[], landscape: Landscape): Soil {
  const soil = new Soil();
  const half = way.width / 2;
  const at = ({ x, y, z, alongX, alongZ }: Station, side: number, height = y + LIFT): Spot => [
    x - alongZ * side,
    height,
    z + alongX * side,
  ];
  const foot = (station: Station, side: number): Spot => {
    // On the side of a hill the bank ends on the hill, above the way or below it.
    const beside = at(station, side * (half + HILL_BANK));
    if (landscape.riseHeight(beside[0], beside[2]) > ON_HILL)
      return [beside[0], landscape.heightAt(beside[0], beside[2]) + LIFT, beside[2]];
    const low = footUnder(station.y);
    return at(station, side * (half + (station.y + LIFT - low) / way.bank), low);
  };

  for (let index = 0; index + 1 < stations.length; index += 1) {
    const [from, to] = [stations[index], stations[index + 1]];
    if (!from || !to) continue;
    const driven = way.width > FOOTPATH;
    const middle = driven && from.y < TRACK_HEIGHT ? half * BETWEEN : 0;
    const ruts = driven ? half * RUTS : 0;
    const on = (station: Station, side: number): Corner => ({
      at: at(station, side * half),
      lay: [half * (1 - Math.abs(side)), ruts, middle],
    });
    for (const side of [-1, 1]) {
      soil.quad(on(from, 0), on(from, side), on(to, side), on(to, 0));
      const bands = Math.max(1, Math.round((from.y - footUnder(from.y)) / way.bank / BANK_STEP));
      for (let band = 0; band < bands; band += 1) {
        const down = (station: Station, share: number): Corner => {
          const [top, low] = [at(station, side * half), foot(station, side)];
          const spot = mix(top, low, share);
          const away = Math.hypot(spot[0] - top[0], spot[2] - top[2]);
          return { at: spot, lay: [-away, ruts, middle] };
        };
        const [upper, lower] = [band / bands, (band + 1) / bands];
        soil.quad(down(from, upper), down(from, lower), down(to, lower), down(to, upper));
      }
    }
  }
  return soil;
}

/** The round end of a way that stops high above the fields, as at the foot of a bridge. */
function capEnds(soil: Soil, way: Way, stations: readonly Station[], landscape: Landscape): void {
  const half = way.width / 2;
  for (const [station, out] of [
    [stations[0], -1],
    [stations.at(-1), 1],
  ] as const) {
    if (!station || station.y < CAPPED) continue;
    const { x, y, z, alongX, alongZ } = station;
    const top = y + LIFT;
    const spot = (turn: number, reach: number, height: number): Spot => {
      const [ahead, aside] = [Math.cos(turn) * reach * out, Math.sin(turn) * reach];
      return [x + alongX * ahead - alongZ * aside, height, z + alongZ * ahead + alongX * aside];
    };
    const low = half + (top - FOOT) / way.bank;
    const atBridge = landscape.isAtBridge(x, z);
    const rings = atBridge ? CAP_RINGS : 1;
    /** A corner of the slope, so far out from the rim, 0, to its foot, 1. */
    const down = (turn: number, share: number): Corner => {
      const reach = half + (low - half) * share;
      const level = top + (FOOT - top) * share;
      const [atX, , atZ] = spot(turn, reach, 0);
      const height = atBridge ? Math.min(level, landscape.heightAt(atX, atZ) + LIFT) : level;
      return { at: [atX, height, atZ], lay: share === 0 ? EDGE_OF_BARE : [half - reach, 0, 0] };
    };
    for (let step = 0; step < CAP_SIDES; step += 1) {
      const [from, to] = [step, step + 1].map((at) => (at / CAP_SIDES - 0.5) * Math.PI) as [
        number,
        number,
      ];
      soil.triangle({ at: [x, top, z], lay: [half, 0, 0] }, down(from, 0), down(to, 0));
      for (let ring = 0; ring < rings; ring += 1) {
        const [upper, lower] = [ring / rings, (ring + 1) / rings];
        soil.quad(down(from, upper), down(from, lower), down(to, lower), down(to, upper));
      }
    }
  }
}

/**
 * A hill as a grid of patches that follow its curves, in quarters. Along the ways it is sunk a
 * little, out of sight under their surface and their banks.
 */
function heap(
  rise: Rise,
  landscape: Landscape,
  isTilled: (x: number, z: number) => boolean,
): Soil[] {
  const [columns, rows] = [rise.halfX, rise.halfZ].map((half) => Math.ceil(half / HILL_PATCH)) as [
    number,
    number,
  ];
  const spot = (column: number, row: number): Spot => {
    const x = rise.x + (column / columns) * rise.halfX;
    const z = rise.z + (row / rows) * rise.halfZ;
    const height = landscape.heightAt(x, z);
    if (landscape.riseHeight(x, z) <= 0) return [x, FOOT, z];
    return [x, landscape.distanceToWay(x, z) < SUNK_BESIDE ? height - SINK : height, z];
  };
  /** How far in from the edge of what is tilled a spot lies, as nearly as a few looks tell. */
  const ground = (at: Spot): Corner => {
    const tilled = TILL.reduce(
      (count, [x, z]) => count + (isTilled(at[0] + x, at[2] + z) ? 1 : 0),
      0,
    );
    if (tilled === 0) return grass(at);
    return { at, lay: [(tilled / TILL.length - 0.4) * HILL_PATCH, 0, 0], tint: PALETTE.earthTea };
  };
  // Every corner is one of four patches, and each looks at the land in a dozen places.
  const spots = new Map<number, Spot>();
  const corners = new Map<number, Corner>();
  const spotAt = (column: number, row: number): Spot =>
    remember(spots, column, row, () => spot(column, row));
  const cornerAt = (column: number, row: number): Corner =>
    remember(corners, column, row, () => ground(spotAt(column, row)));
  const quarters: Soil[] = [];
  for (const [fromColumn, fromRow] of [
    [-columns, -rows],
    [0, -rows],
    [-columns, 0],
    [0, 0],
  ] as const) {
    const soil = new Soil();
    for (let i = fromColumn; i < fromColumn + columns; i += 1) {
      for (let j = fromRow; j < fromRow + rows; j += 1) {
        const patch = [spotAt(i, j), spotAt(i + 1, j), spotAt(i + 1, j + 1), spotAt(i, j + 1)];
        if (patch.every(([, y]) => y <= FOOT)) continue;
        soil.quad(cornerAt(i, j), cornerAt(i + 1, j), cornerAt(i + 1, j + 1), cornerAt(i, j + 1));
      }
    }
    quarters.push(soil);
  }
  return quarters;
}

/** What has been worked out for a corner of a grid; it is only worked out once. */
function remember<T>(known: Map<number, T>, column: number, row: number, make: () => T): T {
  const key = column * GRID + row;
  const found = known.get(key);
  if (found !== undefined) return found;
  const made = make();
  known.set(key, made);
  return made;
}

/** A mound, an island or the ground of a farm: its edge, and its top ring by ring. */
function raise(rise: Rise): Soil {
  const soil = new Soil();
  const inner = Math.min(rise.halfX, rise.halfZ);
  const slope = rise.height / rise.run;
  const rings: { readonly inside: number; readonly y: number }[] = [
    { inside: FOOT / slope, y: FOOT },
  ];
  // A long edge is cut up as well, so that its slope does not look like a tent.
  const steps = Math.max(1, Math.round(rise.run / RING));
  for (let step = 1; step <= steps; step += 1) {
    const inside = (rise.run * step) / steps;
    rings.push({ inside, y: inside * slope });
  }
  // The level top of a mound goes on in rings, that of a yard or a whole island is a patchwork
  // like the grass.
  const patchwork = rise.shape === 'square' || inner > BROAD;
  for (let inside = rise.run + RING; !patchwork && inside < inner - RING / 2; inside += RING)
    rings.push({ inside, y: rise.height });

  const outline = rings.map(({ inside, y }) => outlineOf(rise, inside, y));
  outline.forEach((ring, index) => {
    const next = outline[index + 1];
    /** The rim of an island is sand, which the grass runs out into. */
    const { edge } = rise;
    const outer = (at: Spot): Corner =>
      edge === undefined || index > 1
        ? grass(at)
        : { at, lay: index === 0 ? BARE : EDGE_OF_BARE, tint: edge };
    const inner = (at: Spot): Corner =>
      edge === undefined || index > 0 ? grass(at) : { at, lay: EDGE_OF_BARE, tint: edge };
    ring.forEach((spot, corner) => {
      const beside = ring[(corner + 1) % ring.length];
      if (!beside) return;
      if (!next && patchwork) return;
      if (!next) {
        soil.triangle(grass(spot), grass(beside), grass([rise.x, rise.height, rise.z]));
        return;
      }
      const [above, aboveBeside] = [next[corner], next[(corner + 1) % next.length]];
      if (above && aboveBeside)
        soil.quad(outer(spot), outer(beside), inner(aboveBeside), inner(above));
    });
  });
  if (patchwork) {
    const round = rise.shape === 'round';
    const share = round ? 1 - rise.run / inner : 0;
    const [halfX, halfZ] = round
      ? [rise.halfX * share, rise.halfZ * share]
      : [rise.halfX - rise.run, rise.halfZ - rise.run];
    const [columns, rows] = [halfX, halfZ].map((half) => Math.ceil((half * 2) / PATCH));
    const at = (column: number, row: number): Spot => {
      const [across, along] = [(column / (columns ?? 1) - 0.5) * 2, (row / (rows ?? 1) - 0.5) * 2];
      // On a round one the patches along the edge end on its outline, a little over the slope.
      const out = round ? Math.min(1, OVERLAP / Math.max(Math.hypot(across, along), 1e-6)) : 1;
      return [rise.x + across * out * halfX, rise.height, rise.z + along * out * halfZ];
    };
    const isOut = (column: number, row: number): boolean =>
      round && Math.hypot((column / (columns ?? 1) - 0.5) * 2, (row / (rows ?? 1) - 0.5) * 2) >= 1;
    for (let i = 0; i < (columns ?? 1); i += 1) {
      for (let j = 0; j < (rows ?? 1); j += 1) {
        if (isOut(i, j) && isOut(i + 1, j) && isOut(i + 1, j + 1) && isOut(i, j + 1)) continue;
        const corners = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)] as const;
        const [a, b, c, d] = corners;
        soil.quad(grass(a), grass(b), grass(c), grass(d));
      }
    }
  }
  return soil;
}

/** Corners of the line that lies this far inside the edge of a rise, all rises with as many. */
function outlineOf(
  { shape, x, z, halfX, halfZ }: Rise,
  inside: number,
  y: number,
): readonly Spot[] {
  const inner = Math.min(halfX, halfZ);
  const spacing = shape === 'round' && inner > BROAD ? 0.45 : 0.8;
  const corners = Math.max(16, Math.round((halfX + halfZ) * spacing) * 4);
  return Array.from({ length: corners }, (_, corner): Spot => {
    if (shape === 'round') {
      const angle = (corner / corners) * Math.PI * 2;
      const scale = 1 - inside / inner;
      return [x + Math.cos(angle) * halfX * scale, y, z + Math.sin(angle) * halfZ * scale];
    }
    // Round the four sides of the rectangle, a quarter of the corners on each.
    const side = Math.floor((corner / corners) * 4);
    const along = ((corner / corners) * 4 - side) * 2 - 1;
    const [reachX, reachZ] = [halfX - inside, halfZ - inside];
    const [dx, dz] = (
      [
        [reachX, along * reachZ],
        [-along * reachX, reachZ],
        [-reachX, -along * reachZ],
        [along * reachX, -reachZ],
      ] as const
    )[side] ?? [0, 0];
    return [x + dx, y, z + dz];
  });
}
