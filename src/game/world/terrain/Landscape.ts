import type { Bounds } from '../../physics/CollisionWorld';
import { MIRE_DEPTH, type Terrain } from '../../physics/Terrain';
import { bedAt, CANAL_LEVEL, crestAt, depthInBounds, insideOf, type Channel } from './Channel';
import type { Coast } from './Coast';
import { stationsOf, type Station, type Way } from './Way';

/** A piece of higher ground: a mound, an island, or the dry ground that a farm stands on. */
export interface Rise {
  readonly id: string;
  readonly shape: 'round' | 'square';
  readonly x: number;
  readonly z: number;
  /** Half its extent along X and along Z. */
  readonly halfX: number;
  readonly halfZ: number;
  readonly height: number;
  /** Its edge climbs to that height over this many meters. */
  readonly run: number;
  /** Colour of its edge, if that is not grass: the sand of an island. */
  readonly edge?: string;
  /** A hill swells and flattens out in curves, and ways are cut into its sides. */
  readonly hill?: boolean;
}

/** Ground that one sinks into: a paddy, or shallow water. A round one fills its bounds as an oval. */
export interface Hollow extends Bounds {
  readonly depth: number;
  readonly round?: boolean;
}

/** A bridge, by its middle and its length. */
export interface Span {
  readonly x: number;
  readonly z: number;
  readonly length: number;
}

export interface LandscapePlan {
  readonly ways: readonly Way[];
  readonly rises: readonly Rise[];
  readonly hollows: readonly Hollow[];
  /** Canals and ditches, with their banks. */
  readonly channels?: readonly Channel[];
  /** Where a bridge crosses one: the earth at its ends falls off steeply there, clear of the water. */
  readonly bridges?: readonly Span[];
  /** The shore of the sea, if the land ends at one. */
  readonly coast?: Coast;
}

/** One straight piece of a way's middle line, with what it takes to measure it. */
interface Stretch {
  readonly x: number;
  readonly z: number;
  readonly y: number;
  readonly toX: number;
  readonly toZ: number;
  readonly climb: number;
  readonly squared: number;
  readonly half: number;
  readonly bank: number;
}

/** Side of the squares by which the ways are looked up, in meters. */
const CELL = 8;
const OFFSET = 4096;
/** How steeply the sides of a hollow fall off, in meters per meter. */
const HOLLOW_SIDE = 0.8;
/** So far off its edge a way has the bank of a canal levelled that it crosses. */
const LEVELLED = 1;
/** So high the earth at the end of a bridge may stand at the edge of a canal, and so it falls off. */
const ABUTMENT = { height: 1, fall: 2.7 } as const;
/** How steeply the ground may rise beside a way that is cut into a hill. */
const CUTTING = 0.9;
const cellOf = (x: number, z: number): number =>
  (Math.floor(x / CELL) + OFFSET) * OFFSET * 2 + Math.floor(z / CELL) + OFFSET;

/**
 * The lie of the land out in the fields: ways and mounds that rise from it, paddies and ditches
 * that one sinks into. Everything that needs to know a height asks here, those who walk as well
 * as those who draw, so that what is seen is what is stood on. Queries do not allocate.
 */
export class Landscape implements Terrain {
  readonly plan: LandscapePlan;
  /** The middle line of every way, in the order of the plan. */
  readonly stations: readonly (readonly Station[])[];
  readonly #cells = new Map<number, Stretch[]>();
  readonly #hollows = new Map<number, Hollow[]>();
  readonly #channels = new Map<number, Channel[]>();
  readonly #rises = new Map<number, Rise[]>();

  constructor(plan: LandscapePlan) {
    this.plan = plan;
    this.stations = plan.ways.map(stationsOf);
    plan.ways.forEach((way, index) => {
      this.#lay(way, this.stations[index] ?? []);
    });
    for (const hollow of plan.hollows) file(this.#hollows, hollow, hollow);
    for (const rise of plan.rises) {
      const { x, z, halfX, halfZ } = rise;
      file(this.#rises, rise, {
        ...{ minX: x - halfX, maxX: x + halfX },
        ...{ minZ: z - halfZ, maxZ: z + halfZ },
      });
    }
    for (const channel of plan.channels ?? []) {
      const { minX, maxX, minZ, maxZ, bank } = channel;
      file(this.#channels, channel, {
        minX: minX - bank.out,
        maxX: maxX + bank.out,
        minZ: minZ - bank.out,
        maxZ: maxZ + bank.out,
      });
    }
  }

  heightAt(x: number, z: number): number {
    const { coast } = this.plan;
    // From the foot of the dune on there is nothing but the coast, down to the bed of the sea.
    if (coast && x > coast.plan.foot) return coast.heightAt(x, z);
    let height = 0;
    const cell = cellOf(x, z);
    for (const hollow of this.#hollows.get(cell) ?? NO_HOLLOWS) {
      const inside = depthInHollow(hollow, x, z);
      if (inside > 0) height = Math.min(height, -Math.min(hollow.depth, inside * HOLLOW_SIDE));
    }
    const dug = this.dugAt(x, z);
    height = dug > 0 ? Math.max(height, dug) : Math.min(height, dug);
    const stretches = this.#cells.get(cell) ?? NOTHING;
    for (const rise of this.#rises.get(cell) ?? NO_RISES) {
      let top = riseAt(rise, x, z);
      if (top <= height) continue;
      if (rise.hill) {
        for (const stretch of stretches) top = Math.min(top, cutAt(stretch, x, z));
      }
      height = Math.max(height, top);
    }
    let way = -Infinity;
    for (const stretch of stretches) way = Math.max(way, wayAt(stretch, x, z));
    if (way <= height) return height;
    return Math.max(height, Math.min(way, this.#abutmentAt(cell, x, z)));
  }

  /** Height of the sea where one wades in it. */
  waterAt(x: number, z: number): number | null {
    const { coast } = this.plan;
    return coast?.isSea(x, z) ? coast.plan.level : null;
  }

  /** What canals and ditches make of level ground: a bank beside them, and a bed below it. */
  dugAt(x: number, z: number): number {
    const channels = this.#channels.get(cellOf(x, z));
    if (!channels) return 0;
    let [crest, bed] = [0, Infinity];
    for (const channel of channels) {
      const inside = insideOf(channel, x, z);
      if (inside <= -channel.bank.out) continue;
      crest = Math.max(crest, crestAt(channel, inside, x, z));
      bed = Math.min(bed, bedAt(channel, inside));
    }
    if (crest === 0) return Math.min(bed, 0);
    const levelled = Math.min(Math.max(this.distanceToWay(x, z) / LEVELLED, 0), 1);
    return Math.min(crest * levelled, bed);
  }

  /** How high a way may stand at most beside the water under a bridge. */
  #abutmentAt(cell: number, x: number, z: number): number {
    const channels = this.#channels.get(cell);
    if (!channels || !this.isAtBridge(x, z)) return Infinity;
    let highest = Infinity;
    for (const channel of channels) {
      const inside = insideOf(channel, x, z);
      if (inside > 0) highest = Math.min(highest, ABUTMENT.height - inside * ABUTMENT.fall);
    }
    return highest;
  }

  isAtBridge(x: number, z: number): boolean {
    for (const bridge of this.plan.bridges ?? NO_BRIDGES)
      if (Math.hypot(x - bridge.x, z - bridge.z) < bridge.length) return true;
    return false;
  }

  /** Height of the ground without the ways that run over it. */
  riseHeight(x: number, z: number): number {
    let height = 0;
    for (const rise of this.#rises.get(cellOf(x, z)) ?? NO_RISES)
      height = Math.max(height, riseAt(rise, x, z));
    return height;
  }

  /** Distance to the edge of the nearest way: negative on it, and Infinity if none is near. */
  distanceToWay(x: number, z: number): number {
    let nearest = Infinity;
    for (const stretch of this.#cells.get(cellOf(x, z)) ?? NOTHING) {
      nearest = Math.min(nearest, distanceTo(stretch, x, z) - stretch.half);
    }
    return nearest;
  }

  /** Whether a spot lies on the surface of a way, not on its banks. */
  isOnWay(x: number, z: number): boolean {
    for (const stretch of this.#cells.get(cellOf(x, z)) ?? NOTHING) {
      if (distanceTo(stretch, x, z) <= stretch.half) return true;
    }
    return false;
  }

  /** Lower than this one stands in mud or water; the sides of a canal are dry down to that. */
  mireAt(x: number, z: number): number {
    return this.dugAt(x, z) < MIRE_DEPTH ? CANAL_LEVEL + MIRE_DEPTH : MIRE_DEPTH;
  }

  /** Whether one sinks in here. */
  isMire(x: number, z: number): boolean {
    return this.waterAt(x, z) !== null || this.heightAt(x, z) < this.mireAt(x, z);
  }

  #lay({ width, bank }: Way, stations: readonly Station[]): void {
    const half = width / 2;
    for (let index = 0; index + 1 < stations.length; index += 1) {
      const [from, to] = [stations[index], stations[index + 1]];
      if (!from || !to) continue;
      const [toX, toZ] = [to.x - from.x, to.z - from.z];
      const stretch: Stretch = {
        x: from.x,
        z: from.z,
        y: from.y,
        toX,
        toZ,
        climb: to.y - from.y,
        squared: Math.max(toX * toX + toZ * toZ, 1e-9),
        half,
        bank,
      };
      // As far as its banks can reach, down into the deepest ditch or up the side of a hill.
      const reach = half + Math.max((Math.max(from.y, to.y) + 0.6) / bank, WAYSIDE);
      file(this.#cells, stretch, {
        minX: Math.min(from.x, to.x) - reach,
        maxX: Math.max(from.x, to.x) + reach,
        minZ: Math.min(from.z, to.z) - reach,
        maxZ: Math.max(from.z, to.z) + reach,
      });
    }
  }
}

/** Whatever asks about the ground beside a way finds the way up to so many meters off its edge. */
const WAYSIDE = 4;
const NOTHING: readonly Stretch[] = [];
const NO_HOLLOWS: readonly Hollow[] = [];
const NO_RISES: readonly Rise[] = [];
const NO_BRIDGES: readonly Span[] = [];

/** Enters something into every square that its bounds touch. */
function file<T>(cells: Map<number, T[]>, item: T, { minX, maxX, minZ, maxZ }: Bounds): void {
  for (let i = Math.floor(minX / CELL); i <= Math.floor(maxX / CELL); i += 1) {
    for (let j = Math.floor(minZ / CELL); j <= Math.floor(maxZ / CELL); j += 1) {
      const key = cellOf((i + 0.5) * CELL, (j + 0.5) * CELL);
      const cell = cells.get(key);
      if (cell) cell.push(item);
      else cells.set(key, [item]);
    }
  }
}

/** How far inside the outline of a rise a spot lies; negative outside of it. */
export function depthInside({ shape, x, z, halfX, halfZ }: Rise, atX: number, atZ: number): number {
  const dx = Math.abs(atX - x);
  const dz = Math.abs(atZ - z);
  if (shape === 'square') return Math.min(halfX - dx, halfZ - dz);
  return (1 - Math.hypot(dx / halfX, dz / halfZ)) * Math.min(halfX, halfZ);
}

/** Height of a rise at a spot, as if nothing else were there; -Infinity outside of it. */
export function riseAt(rise: Rise, x: number, z: number): number {
  const inside = depthInside(rise, x, z);
  if (inside <= 0) return -Infinity;
  const share = Math.min(inside / rise.run, 1);
  return (rise.hill ? share * share * (3 - 2 * share) : share) * rise.height;
}

function depthInHollow(hollow: Hollow, x: number, z: number): number {
  const { minX, maxX, minZ, maxZ, round } = hollow;
  if (!round) return depthInBounds(hollow, x, z);
  const halfX = (maxX - minX) / 2;
  const halfZ = (maxZ - minZ) / 2;
  const away = Math.hypot((x - minX) / halfX - 1, (z - minZ) / halfZ - 1);
  return (1 - away) * Math.min(halfX, halfZ);
}

/** The highest a hill may stand beside a way that is cut into it. */
function cutAt(stretch: Stretch, x: number, z: number): number {
  const t = shareAlong(stretch, x, z);
  const away = Math.hypot(x - stretch.x - stretch.toX * t, z - stretch.z - stretch.toZ * t);
  return stretch.y + stretch.climb * t + Math.max(away - stretch.half, 0) * CUTTING;
}

function shareAlong({ x, z, toX, toZ, squared }: Stretch, atX: number, atZ: number): number {
  return Math.min(Math.max(((atX - x) * toX + (atZ - z) * toZ) / squared, 0), 1);
}

function distanceTo(stretch: Stretch, x: number, z: number): number {
  const t = shareAlong(stretch, x, z);
  return Math.hypot(x - stretch.x - stretch.toX * t, z - stretch.z - stretch.toZ * t);
}

function wayAt(stretch: Stretch, x: number, z: number): number {
  const t = shareAlong(stretch, x, z);
  const away = Math.hypot(x - stretch.x - stretch.toX * t, z - stretch.z - stretch.toZ * t);
  const top = stretch.y + stretch.climb * t;
  return away <= stretch.half ? top : top - (away - stretch.half) * stretch.bank;
}
