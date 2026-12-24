import type { Bounds } from '../../physics/CollisionWorld';
import { MIRE_DEPTH, type Terrain } from '../../physics/Terrain';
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

export interface LandscapePlan {
  readonly ways: readonly Way[];
  readonly rises: readonly Rise[];
  readonly hollows: readonly Hollow[];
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

  constructor(plan: LandscapePlan) {
    this.plan = plan;
    this.stations = plan.ways.map(stationsOf);
    plan.ways.forEach((way, index) => {
      this.#lay(way, this.stations[index] ?? []);
    });
    for (const hollow of plan.hollows) file(this.#hollows, hollow, hollow);
  }

  heightAt(x: number, z: number): number {
    let height = 0;
    const cell = cellOf(x, z);
    for (const hollow of this.#hollows.get(cell) ?? NO_HOLLOWS) {
      const inside = depthInHollow(hollow, x, z);
      if (inside > 0) height = Math.min(height, -Math.min(hollow.depth, inside * HOLLOW_SIDE));
    }
    const stretches = this.#cells.get(cell) ?? NOTHING;
    for (const rise of this.plan.rises) {
      let top = riseAt(rise, x, z);
      if (top <= height) continue;
      if (rise.hill) {
        for (const stretch of stretches) top = Math.min(top, cutAt(stretch, x, z));
      }
      height = Math.max(height, top);
    }
    for (const stretch of stretches) {
      const top = wayAt(stretch, x, z);
      if (top > height) height = top;
    }
    return height;
  }

  /** Height of the ground without the ways that run over it. */
  riseHeight(x: number, z: number): number {
    let height = 0;
    for (const rise of this.plan.rises) height = Math.max(height, riseAt(rise, x, z));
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

  /** Whether one sinks in here. */
  isMire(x: number, z: number): boolean {
    return this.heightAt(x, z) < MIRE_DEPTH;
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
  const [dx, dz] = [Math.abs(atX - x), Math.abs(atZ - z)];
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

function depthInHollow({ minX, maxX, minZ, maxZ, round }: Hollow, x: number, z: number): number {
  if (!round) return Math.min(x - minX, maxX - x, z - minZ, maxZ - z);
  const [halfX, halfZ] = [(maxX - minX) / 2, (maxZ - minZ) / 2];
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
