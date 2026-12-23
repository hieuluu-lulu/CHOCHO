import { Group, Mesh, MeshLambertMaterial } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Landscape, Rise } from './Landscape';
import { Patches, type Spot } from './Patches';
import type { Station, Way } from './Way';

/** The surface of a way lies this far above the ground it is stood on, clear of what it crosses. */
const LIFT = 0.025;
/** The foot of a bank reaches this far below the fields, so that no gap opens under it. */
const FOOT = -0.12;
/** Across a way, from its middle to its edge: where one strip of it ends and the next begins. */
const STRIPS = [0, 0.26, 0.7, 1] as const;
/** Lower than this a way is a track with grass between its ruts; higher up it is trodden all over. */
const TRACK_HEIGHT = 1;
/** So many stretches of a way are one mesh, so that what is out of sight is not drawn. */
const STRETCHES = 24;
/** On a hill the bank of a way is this wide, on ground at least this high. */
const HILL_BANK = 2.4;
const ON_HILL = 0.4;
/** The patches of a hill are about this wide; those this near to a way are sunk this deep. */
const HILL_PATCH = 2.4;
const SUNK_BESIDE = 1.2;
const SINK = 0.7;
/** A way that ends higher than this gets a round end, of so many sides. */
const CAPPED = 0.5;
const CAP_SIDES = 6;
/** The top of a rise is cut into rings about this wide. */
const RING = 3.4;
/** The level ground of a yard is cut into patches of about this size. */
const PATCH = 4;
/** A bank is cut across about this often, so that a high one does not fall into long stripes. */
const BANK_STEP = 2.6;

/** The spot that lies so far on the way from one to another. */
const mix = (a: Spot, b: Spot, share: number): Spot => [
  a[0] + (b[0] - a[0]) * share,
  a[1] + (b[1] - a[1]) * share,
  a[2] + (b[2] - a[2]) * share,
];

/** Ways, mounds and islands as one mesh each, of flat triangles in slightly varying tones. */
export function createLandscape(landscape: Landscape, random: () => number): Group {
  const object = new Group();
  object.name = 'landscape';
  const material = new MeshLambertMaterial({ vertexColors: true });
  const add = (name: string, patches: Patches): void => {
    const mesh = new Mesh(patches.build(), material);
    mesh.name = name;
    mesh.receiveShadow = true;
    object.add(mesh);
  };
  for (const rise of landscape.plan.rises) {
    if (rise.hill) {
      heap(rise, landscape, random).forEach((patches, index) => {
        add(`rise-${rise.id}-${String(index)}`, patches);
      });
    } else {
      add(`rise-${rise.id}`, raise(rise, random));
    }
  }
  landscape.plan.ways.forEach((way, index) => {
    const stations = landscape.stations[index] ?? [];
    for (let start = 0; start + 1 < stations.length; start += STRETCHES) {
      const stretch = stations.slice(start, start + STRETCHES + 1);
      add(`way-${way.id}-${String(start / STRETCHES)}`, pave(way, stretch, landscape, random));
    }
    const ends = new Patches(random);
    capEnds(ends, way, stations);
    if (!ends.isEmpty) add(`way-${way.id}-ends`, ends);
  });
  return object;
}

/** A way: ruts and what lies between them, its edges, and its banks down to the fields. */
function pave(
  way: Way,
  stations: readonly Station[],
  landscape: Landscape,
  random: () => number,
): Patches {
  const patches = new Patches(random);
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
    return at(station, side * (half + (station.y + LIFT - FOOT) / way.bank), FOOT);
  };

  for (let index = 0; index + 1 < stations.length; index += 1) {
    const [from, to] = [stations[index], stations[index + 1]];
    if (!from || !to) continue;
    const middle = from.y < TRACK_HEIGHT ? PALETTE.grassLight : PALETTE.earthPath;
    /** Colours of the strips from the middle outwards. */
    const tones = [
      [middle, PALETTE.earthPath],
      [PALETTE.earthPath, PALETTE.dirt],
      [PALETTE.dirt, PALETTE.grassLight],
    ] as const;
    for (const side of [-1, 1]) {
      tones.forEach(([one, other], strip) => {
        const [inner, outer] = [(STRIPS[strip] ?? 0) * half, (STRIPS[strip + 1] ?? 1) * half];
        patches.quad(
          at(from, side * inner),
          at(from, side * outer),
          at(to, side * outer),
          at(to, side * inner),
          one,
          other,
        );
      });
      const bands = Math.max(1, Math.round((from.y - FOOT) / way.bank / BANK_STEP));
      for (let band = 0; band < bands; band += 1) {
        const on = (station: Station, share: number): Spot =>
          mix(at(station, side * half), foot(station, side), share);
        const [upper, lower] = [band / bands, (band + 1) / bands];
        patches.quad(
          on(from, upper),
          on(from, lower),
          on(to, lower),
          on(to, upper),
          PALETTE.grassDark,
          PALETTE.grassLight,
        );
      }
    }
  }
  return patches;
}

/** The round end of a way that stops high above the fields, as at the foot of a bridge. */
function capEnds(patches: Patches, way: Way, stations: readonly Station[]): void {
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
    for (let step = 0; step < CAP_SIDES; step += 1) {
      const [from, to] = [step, step + 1].map((at) => (at / CAP_SIDES - 0.5) * Math.PI) as [
        number,
        number,
      ];
      const [near, beside] = [spot(from, half, top), spot(to, half, top)];
      patches.triangle([x, top, z], near, beside, PALETTE.earthPath, PALETTE.dirt);
      patches.quad(
        near,
        spot(from, low, FOOT),
        spot(to, low, FOOT),
        beside,
        PALETTE.grassDark,
        PALETTE.grassLight,
      );
    }
  }
}

/**
 * A hill as a grid of patches that follow its curves, in quarters. Along the ways it is sunk a
 * little, out of sight under their surface and their banks.
 */
function heap(rise: Rise, landscape: Landscape, random: () => number): Patches[] {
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
  const quarters: Patches[] = [];
  for (const [fromColumn, fromRow] of [
    [-columns, -rows],
    [0, -rows],
    [-columns, 0],
    [0, 0],
  ] as const) {
    const patches = new Patches(random);
    for (let i = fromColumn; i < fromColumn + columns; i += 1) {
      for (let j = fromRow; j < fromRow + rows; j += 1) {
        const corners = [spot(i, j), spot(i + 1, j), spot(i + 1, j + 1), spot(i, j + 1)] as const;
        if (corners.every(([, y]) => y <= FOOT)) continue;
        patches.quad(...corners, PALETTE.grassDark, PALETTE.grassLight);
      }
    }
    quarters.push(patches);
  }
  return quarters;
}

/** A mound, an island or the ground of a farm: its edge, and its top ring by ring. */
function raise(rise: Rise, random: () => number): Patches {
  const patches = new Patches(random);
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
  // The level top of a mound goes on in rings, that of a yard is a patchwork like the grass.
  const square = rise.shape === 'square';
  for (let inside = rise.run + RING; !square && inside < inner - RING / 2; inside += RING)
    rings.push({ inside, y: rise.height });

  const outline = rings.map(({ inside, y }) => outlineOf(rise, inside, y));
  outline.forEach((ring, index) => {
    const next = outline[index + 1];
    const sand = index === 0 && rise.edge !== undefined;
    const [one, other] = sand
      ? [rise.edge ?? PALETTE.dirt, PALETTE.dirt]
      : [PALETTE.grassDark, PALETTE.grassLight];
    ring.forEach((spot, corner) => {
      const beside = ring[(corner + 1) % ring.length];
      if (!beside) return;
      if (!next && square) return;
      if (!next) {
        patches.triangle(spot, beside, [rise.x, rise.height, rise.z], one, other);
        return;
      }
      const [above, aboveBeside] = [next[corner], next[(corner + 1) % next.length]];
      if (above && aboveBeside) patches.quad(spot, beside, aboveBeside, above, one, other);
    });
  });
  if (square) {
    const [halfX, halfZ] = [rise.halfX - rise.run, rise.halfZ - rise.run];
    const [columns, rows] = [halfX, halfZ].map((half) => Math.ceil((half * 2) / PATCH));
    const at = (column: number, row: number): Spot => [
      rise.x + (column / (columns ?? 1) - 0.5) * 2 * halfX,
      rise.height,
      rise.z + (row / (rows ?? 1) - 0.5) * 2 * halfZ,
    ];
    for (let i = 0; i < (columns ?? 1); i += 1) {
      for (let j = 0; j < (rows ?? 1); j += 1) {
        const [one, other] = [PALETTE.grassDark, PALETTE.grassLight];
        patches.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), one, other);
      }
    }
  }
  return patches;
}

/** Corners of the line that lies this far inside the edge of a rise, all rises with as many. */
function outlineOf(
  { shape, x, z, halfX, halfZ }: Rise,
  inside: number,
  y: number,
): readonly Spot[] {
  const corners = Math.max(16, Math.round((halfX + halfZ) * 0.8) * 4);
  const inner = Math.min(halfX, halfZ);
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
