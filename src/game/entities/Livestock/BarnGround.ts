import { MathUtils } from 'three';
import type { Spot } from '../../navigation/Spot';
import type { BackyardPlace } from '../../pastimes/HomePlaces';
import type { CollisionWorld } from '../../physics/CollisionWorld';

/**
 * Who goes about: hens keep out of the pond, ducks go in by its bank, or head over heels across it
 * if they are cornered, and pigs are stout.
 */
export type Goer = Walker | 'splash';
type Walker = 'fowl' | 'duck' | 'pig';
/** So far each of them keeps from whatever stands there, by its middle. */
const ROOM: Readonly<Record<Goer, number>> = { fowl: 0.17, duck: 0.17, splash: 0.17, pig: 0.3 };

/** The ground is looked over once in squares this wide; and a straight way in steps of so much. */
const CELL = 0.25;
const STEP = 0.11;
/** So many ways to somewhere are kept; the one that nobody has asked for the longest goes first. */
const WAYS = 8;
const NOWHERE = 0xffff;
/** So many squares ahead somebody looks for a corner that can be cut. */
const AHEAD = 12;
const HEIGHT = 0.5;

/**
 * The bank round the pond, measured outwards from the edge of its water: where it begins to rise,
 * where it is highest, and where a duck swims. And how far to either side of its trodden part.
 */
const BANK = { foot: 0.44, crest: 0.12, afloat: -0.12 } as const;
const RAMP = 0.36;
/** How deep a duck lies in the water. */
const DRAUGHT = 0.045;

/** Every way to one square, for one of them: from each other one so many steps. */
interface Way {
  readonly steps: Uint16Array;
  goer: Goer;
  goal: number;
  /** When it was asked for last. */
  asked: number;
}

export interface MutableSpot {
  x: number;
  z: number;
}

/**
 * The ground behind a house as the animals know it: where there is room for one of them, how high it
 * is, and how one gets from here to there round the coop, the sty and the pond.
 */
export class BarnGround {
  readonly place: BackyardPlace;
  readonly #world: CollisionWorld;
  readonly #wide: number;
  readonly #deep: number;
  /** By square, where none of them can go, or could not come away from. */
  readonly #shut: Record<Walker, Uint8Array | null> = { fowl: null, duck: null, pig: null };
  #things: Uint8Array | null = null;
  readonly #ways: Way[] = [];
  readonly #queue: Uint16Array;
  /** Where the bank is trodden down: as an angle, and the spots before it on land and in the water. */
  readonly #ramp: number;
  readonly #ramps: readonly [ashore: Spot, afloat: Spot];
  #asked = 0;

  constructor(place: BackyardPlace, world: CollisionWorld) {
    this.place = place;
    this.#world = world;
    const { bounds, pond } = place;
    this.#wide = Math.ceil((bounds.maxX - bounds.minX) / CELL);
    this.#deep = Math.ceil((bounds.maxZ - bounds.minZ) / CELL);
    this.#queue = new Uint16Array(this.#wide * this.#deep);
    const { x, z, halfX, halfZ, bank } = pond;
    this.#ramp = Math.atan2((bank.z - z) / halfZ, (bank.x - x) / halfX);
    const [cos, sin] = [Math.cos(this.#ramp), Math.sin(this.#ramp)];
    const at = (outside: number): Spot => ({
      x: x + cos * (halfX + outside),
      z: z + sin * (halfZ + outside),
    });
    this.#ramps = [at(BANK.foot + 0.16), at(BANK.afloat - 0.25)];
  }

  /** Whether there is room for one of them at a spot. */
  fits(goer: Goer, x: number, z: number): boolean {
    const { bounds, solid } = this.place;
    const room = ROOM[goer];
    if (x < bounds.minX + room || x > bounds.maxX - room) return false;
    if (z < bounds.minZ + room || z > bounds.maxZ - room) return false;
    for (const { minX, maxX, minZ, maxZ } of solid)
      if (x > minX - room && x < maxX + room && z > minZ - room && z < maxZ + room) return false;
    const out = this.outOfPond(x, z);
    if (goer === 'fowl' || goer === 'pig') {
      if (out < BANK.foot + room * 0.6) return false;
    } else if (out < BANK.foot && goer === 'duck') {
      // Over the bank only where it is trodden down; and what stands round the pond is not for ducks.
      return out < BANK.afloat || this.#isAtRamp(x, z);
    }
    // Looked over once somebody lives there: not every yard has animals in it.
    const walker = goer === 'splash' ? 'duck' : goer;
    const shut = this.#shut[walker] ?? this.#lookOver(walker);
    return shut[this.#cellAt(x, z)] === 0;
  }

  /** Whether one of them can go straight from one spot to another. */
  open(goer: Goer, x: number, z: number, toX: number, toZ: number): boolean {
    const steps = Math.ceil(Math.hypot(toX - x, toZ - z) / STEP);
    for (let step = 1; step <= steps; step += 1) {
      const share = step / steps;
      if (!this.fits(goer, x + (toX - x) * share, z + (toZ - z) * share)) return false;
    }
    return true;
  }

  /** How far one can go in a direction, no farther than `most`. */
  roomAhead(goer: Goer, x: number, z: number, dx: number, dz: number, most: number): number {
    for (let on = STEP * 2; on < most; on += STEP * 2)
      if (!this.fits(goer, x + dx * on, z + dz * on)) return on - STEP * 2;
    return most;
  }

  /**
   * Writes down where to go next on the way from one spot to another. Returns false if there is no
   * way at all.
   */
  aim(goer: Goer, from: Spot, to: Spot, next: MutableSpot): boolean {
    if (goer !== 'duck') return this.#find(goer, from, to, next);
    if (this.open(goer, from.x, from.z, to.x, to.z)) {
      [next.x, next.z] = [to.x, to.z];
      return true;
    }
    const goesIn = this.outOfPond(to.x, to.z) < BANK.crest;
    const out = this.outOfPond(from.x, from.z);
    const isAtRamp = this.#isAtRamp(from.x, from.z);
    const [ashore, afloat] = this.#ramps;
    if (goesIn && out > BANK.afloat) {
      // In by the bank, from right before it.
      if (!isAtRamp || out > BANK.foot + 0.2) return this.#find(goer, from, ashore, next);
      [next.x, next.z] = [afloat.x, afloat.z];
      return true;
    }
    if (goesIn) return this.#find(goer, from, to, next);
    // From one spot on land to another it goes as hens do, and leaves the bank alone.
    if (this.fits('fowl', from.x, from.z)) return this.#find('fowl', from, to, next);
    if (out > BANK.foot && !isAtRamp) return this.#find(goer, from, to, next);
    // And out by it: over the water to that side first.
    const { x, z } = isAtRamp ? ashore : afloat;
    [next.x, next.z] = [x, z];
    return true;
  }

  #find(goer: Goer, from: Spot, to: Spot, next: MutableSpot): boolean {
    [next.x, next.z] = [to.x, to.z];
    const { x, z } = from;
    if (this.open(goer, x, z, to.x, to.z)) return true;
    const goal = this.#nearestCell(goer, to.x, to.z);
    if (goal < 0) return false;
    const { steps } = this.#wayTo(goer, goal);
    let cell = this.#squareOf(goer, x, z, steps);
    if (cell < 0 || steps[cell] === NOWHERE) return false;
    // At worst to the middle of its own square: from there the next one is always open.
    [next.x, next.z] = [this.#xOf(cell), this.#zOf(cell)];
    for (let ahead = 0; ahead < AHEAD && cell !== goal; ahead += 1) {
      cell = this.#downhill(steps, cell);
      const [cellX, cellZ] = [this.#xOf(cell), this.#zOf(cell)];
      // Standing in the middle of one it goes on to the next, whatever a hair's breadth says.
      const isNext = ahead === 0 && Math.hypot(next.x - x, next.z - z) < CELL * 0.3;
      if (!isNext && !this.open(goer, x, z, cellX, cellZ)) break;
      [next.x, next.z] = [cellX, cellZ];
    }
    return true;
  }

  /** Writes down the spot closest to this one where there is room. Returns false without any. */
  nearest(goer: Goer, { x, z }: Spot, spot: MutableSpot): boolean {
    [spot.x, spot.z] = [x, z];
    if (this.fits(goer, x, z)) return true;
    const cell = this.#nearestCell(goer, x, z);
    if (cell < 0) return false;
    [spot.x, spot.z] = [this.#xOf(cell), this.#zOf(cell)];
    return true;
  }

  /** How far a spot is outside the edge of the water, about; less than 0 for one in it. */
  outOfPond(x: number, z: number): number {
    const { pond } = this.place;
    const [dx, dz] = [x - pond.x, z - pond.z];
    const share = Math.hypot(dx / pond.halfX, dz / pond.halfZ);
    if (share < 1e-4) return -Math.min(pond.halfX, pond.halfZ);
    return Math.hypot(dx, dz) * (1 - 1 / share);
  }

  isAfloat(x: number, z: number): boolean {
    return this.outOfPond(x, z) < BANK.afloat;
  }

  /** How high somebody's feet are at a spot; those of a duck on its way over the bank as well. */
  heightAt(x: number, z: number): number {
    const land = this.#world.terrainHeight(x, z);
    const out = this.outOfPond(x, z);
    if (out >= BANK.foot) return land;
    const { level } = this.place.pond;
    if (out > BANK.crest)
      return land + (level + 0.015) * (1 - MathUtils.smoothstep(out, BANK.crest, BANK.foot));
    const swims = 1 - MathUtils.smoothstep(out, BANK.afloat, BANK.crest);
    return land + level + 0.015 - swims * (DRAUGHT + 0.015);
  }

  #isAtRamp(x: number, z: number): boolean {
    const { pond } = this.place;
    const angle = Math.atan2((z - pond.z) / pond.halfZ, (x - pond.x) / pond.halfX);
    const apart = angle - this.#ramp;
    return Math.abs(Math.atan2(Math.sin(apart), Math.cos(apart))) < RAMP;
  }

  /** What stands in the yard that its plan does not say: plants, jars, a ladder. */
  #thingsBy(room: number): Uint8Array {
    const things = new Uint8Array(this.#wide * this.#deep);
    const world = this.#world;
    for (let cell = 0; cell < things.length; cell += 1) {
      const [x, z] = [this.#xOf(cell), this.#zOf(cell)];
      const y = world.terrainHeight(x, z);
      if (!world.isCircleFree(x, z, room, y + 0.05, y + HEIGHT)) things[cell] = 1;
    }
    return things;
  }

  #lookOver(walker: Walker): Uint8Array {
    // A duck is as wide as a hen.
    const shut =
      walker === 'pig'
        ? this.#thingsBy(ROOM.pig)
        : (this.#things ??= this.#thingsBy(ROOM.fowl)).slice();
    this.#shut[walker] = shut;
    // Behind the pond there is a corner into which one can be pushed, and from which no way leads
    // home. Nobody gets in there.
    const { coop, hut, sty } = this.place;
    const { x, z } = walker === 'pig' ? sty.gap : (walker === 'fowl' ? coop : hut).hatch;
    const { steps } = this.#wayTo(walker, this.#nearestCell(walker, x, z));
    const lost: number[] = [];
    for (let cell = 0; cell < shut.length; cell += 1) {
      if (steps[cell] !== NOWHERE) continue;
      const isPocket = this.fits(walker, this.#xOf(cell), this.#zOf(cell));
      if (isPocket || !this.#isBeside(steps, cell)) lost.push(cell);
    }
    for (const cell of lost) shut[cell] = 1;
    return shut;
  }

  /** Whether one gets to one of the squares beside this one. */
  #isBeside(steps: Uint16Array, cell: number): boolean {
    let least = NOWHERE;
    this.#around(cell, (other) => {
      least = Math.min(least, steps[other] ?? NOWHERE);
    });
    return least !== NOWHERE;
  }

  #cellAt(x: number, z: number): number {
    const { minX, minZ } = this.place.bounds;
    const column = MathUtils.clamp(Math.floor((x - minX) / CELL), 0, this.#wide - 1);
    const row = MathUtils.clamp(Math.floor((z - minZ) / CELL), 0, this.#deep - 1);
    return row * this.#wide + column;
  }

  #xOf(cell: number): number {
    return this.place.bounds.minX + ((cell % this.#wide) + 0.5) * CELL;
  }

  #zOf(cell: number): number {
    return this.place.bounds.minZ + (Math.floor(cell / this.#wide) + 0.5) * CELL;
  }

  /** The square of a spot, or the closest one in which there is room; -1 without any. */
  #nearestCell(goer: Goer, x: number, z: number): number {
    const home = this.#cellAt(x, z);
    if (this.fits(goer, this.#xOf(home), this.#zOf(home))) return home;
    let best = -1;
    let least = Infinity;
    const [column, row] = [home % this.#wide, Math.floor(home / this.#wide)];
    for (let ring = 1; ring < 12 && best < 0; ring += 1)
      for (let down = -ring; down <= ring; down += 1)
        for (let across = -ring; across <= ring; across += 1) {
          if (Math.max(Math.abs(down), Math.abs(across)) !== ring) continue;
          const [toColumn, toRow] = [column + across, row + down];
          if (toColumn < 0 || toColumn >= this.#wide || toRow < 0 || toRow >= this.#deep) continue;
          const cell = toRow * this.#wide + toColumn;
          const [cellX, cellZ] = [this.#xOf(cell), this.#zOf(cell)];
          const away = Math.hypot(cellX - x, cellZ - z);
          if (away < least && this.fits(goer, cellX, cellZ)) [best, least] = [cell, away];
        }
    return best;
  }

  /** The square to whose middle one gets from a spot just like that: its own, or one beside it. */
  #squareOf(goer: Goer, x: number, z: number, steps: Uint16Array): number {
    const own = this.#cellAt(x, z);
    const isOpen = (cell: number): boolean =>
      steps[cell] !== NOWHERE && this.open(goer, x, z, this.#xOf(cell), this.#zOf(cell));
    if (isOpen(own)) return own;
    let best = -1;
    let least = NOWHERE;
    this.#around(own, (cell) => {
      const left = steps[cell] ?? NOWHERE;
      if (left < least && isOpen(cell)) [best, least] = [cell, left];
    });
    return best < 0 ? this.#nearestCell(goer, x, z) : best;
  }

  #downhill(steps: Uint16Array, cell: number): number {
    let best = cell;
    let least = steps[cell] ?? NOWHERE;
    this.#around(cell, (other) => {
      const left = steps[other] ?? NOWHERE;
      if (left < least) [best, least] = [other, left];
    });
    return best;
  }

  #wayTo(goer: Goer, goal: number): Way {
    this.#asked += 1;
    let oldest: Way | null = null;
    for (const way of this.#ways) {
      if (way.goer === goer && way.goal === goal) {
        way.asked = this.#asked;
        return way;
      }
      if (!oldest || way.asked < oldest.asked) oldest = way;
    }
    if (!oldest || this.#ways.length < WAYS) {
      oldest = { steps: new Uint16Array(this.#queue.length), goer, goal, asked: 0 };
      this.#ways.push(oldest);
    }
    [oldest.goer, oldest.goal, oldest.asked] = [goer, goal, this.#asked];
    this.#spread(oldest);
    return oldest;
  }

  /** From the goal to every square from which one gets there, each as many steps away as it is. */
  #spread({ steps, goer, goal }: Way): void {
    const queue = this.#queue;
    steps.fill(NOWHERE);
    steps[goal] = 0;
    queue[0] = goal;
    let end = 1;
    for (let next = 0; next < end; next += 1) {
      const cell = queue[next] ?? goal;
      const on = (steps[cell] ?? 0) + 1;
      const [x, z] = [this.#xOf(cell), this.#zOf(cell)];
      this.#around(cell, (other) => {
        if (steps[other] !== NOWHERE) return;
        if (!this.open(goer, x, z, this.#xOf(other), this.#zOf(other))) return;
        steps[other] = on;
        queue[end] = other;
        end += 1;
      });
    }
  }

  /** The squares beside one: those that share a side with it first. */
  #around(cell: number, visit: (other: number) => void): void {
    const wide = this.#wide;
    const column = cell % wide;
    const row = (cell - column) / wide;
    const [left, right] = [column > 0, column < wide - 1];
    const [up, down] = [row > 0, row < this.#deep - 1];
    if (left) visit(cell - 1);
    if (right) visit(cell + 1);
    if (up) visit(cell - wide);
    if (down) visit(cell + wide);
    if (left && up) visit(cell - wide - 1);
    if (right && up) visit(cell - wide + 1);
    if (left && down) visit(cell + wide - 1);
    if (right && down) visit(cell + wide + 1);
  }
}
