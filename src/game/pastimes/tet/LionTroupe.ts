import { MathUtils } from 'three';
import { LION_HOURS, TET_CONFIG, TROUPE } from '../../../data/tet';
import { wrapAngle } from '../../entities/Fauna/AnimalBody';
import { SideStep } from '../../entities/Folk/SideStep';
import type { Spot } from '../../navigation/Spot';
import { Kid } from '../football/Kid';
import { beatAt, type Beat } from './drumTune';
import { danceAt, DRUM_BEATS, stillLion, strut, treatAt, type LionMoves } from './lionDance';
import { paradeAt, spotAlong, type ParadeRoute, type ParadeSpot, type ParadeTime } from './parade';

const CONFIG = TET_CONFIG.lion;
/** From the front feet to the hind feet; and how far the two behind and before it may be off. */
const LENGTH = 1.5;
/** Farther from where it should be than this, it is there at once, if nobody looks. */
const LOST = 9;
/** How quickly the lion gets where it is meant to be, and how fast at most. */
const FOLLOW = { rate: 7, fastest: 3.2 } as const;
const MOVES = Object.keys(stillLion()) as readonly (keyof LionMoves)[];

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };
/** The front feet, or the hind feet, now and a step ago. */
export interface LionFeet {
  readonly x: number;
  readonly z: number;
  readonly previousX: number;
  readonly previousZ: number;
}
const feetAt = (x: number, z: number): Mutable<LionFeet> => ({
  ...{ x, z, previousX: x, previousZ: z },
});

export interface TroupeSources {
  readonly route: ParadeRoute;
  /** Whether the player would see it if somebody came or went there. */
  readonly sees: (x: number, z: number) => boolean;
  /** The drum, its rim or the cymbals, over there. */
  readonly onBeat: (what: Beat, spot: Spot) => void;
}

/**
 * The lion troupe: the lion with the two in it, ông Địa who fans it on, the drum, the cymbals, and
 * the children who run along. Where it is goes by the hour, so that it is in the same place for
 * all who live through the same day.
 */
export class LionTroupe {
  readonly front: LionFeet;
  readonly rear: LionFeet;
  /** What the lion does, eased from one thing to the next. */
  readonly moves = stillLion();
  readonly people: readonly Kid[];
  /** How far the lion is out of the way of a bicycle that rings; its people see to themselves. */
  readonly aside = new SideStep();
  readonly #sources: TroupeSources;
  readonly #front: Mutable<LionFeet>;
  readonly #rear: Mutable<LionFeet>;
  readonly #goal = stillLion();
  readonly #time: ParadeTime = { meters: 0, dance: null };
  readonly #way: ParadeSpot = { x: 0, z: 0, yaw: 0 };
  readonly #own: ParadeSpot = { x: 0, z: 0, yaw: 0 };
  /** Who holds out an envelope to it, and for how long they have. */
  #host: Spot | null = null;
  #hosted = 0;
  #out = false;
  #beat = 0;
  #clock = 0;
  /** How far its feet have gone. */
  #trod = 0;

  constructor(sources: TroupeSources) {
    this.#sources = sources;
    const { x, z, yaw } = spotAlong(sources.route, 0, this.#way);
    this.front = this.#front = feetAt(x, z);
    this.rear = this.#rear = feetAt(x + Math.sin(yaw) * LENGTH, z + Math.cos(yaw) * LENGTH);
    this.people = TROUPE.map(() => new Kid(x, z, yaw));
  }

  /** Whether they are out on the road; before and after that nobody sees them. */
  get out(): boolean {
    return this.#out;
  }

  /** Whether it dances, or walks on. */
  get dancing(): boolean {
    return this.#time.dance !== null;
  }

  /** How long the dance here still goes on. */
  get left(): number {
    const { dance } = this.#time;
    return dance === null ? 0 : CONFIG.dance - dance;
  }

  get trod(): number {
    return this.#trod;
  }

  /** Beats of the drum so far: every whole number is one. */
  get beat(): number {
    return this.#beat;
  }

  /** Seconds that somebody has held an envelope out to it; null while nobody does. */
  get treated(): number | null {
    return this.#host ? this.#hosted : null;
  }

  /** Somebody at this spot holds out an envelope. */
  treat(host: Spot): void {
    this.#host = { x: host.x, z: host.z };
    this.#hosted = 0;
  }

  /** They are gone, or it has thanked them. */
  dismiss(): void {
    this.#host = null;
  }

  /** One step; `hour` is what time it is, in seconds since sunrise. */
  step(dt: number, hour: number): void {
    this.#clock += dt;
    this.#hosted += dt;
    const [from, to] = LION_HOURS;
    const { route } = this.#sources;
    // It comes out wherever it would be by now.
    spotAlong(route, paradeAt(route, hour - from, this.#time).meters, this.#way);
    this.#appear(hour >= from && hour < to);
    if (!this.#out) return;
    this.#lead(dt);
    this.#accompany(dt);
    this.#drum(dt);
  }

  /** Nobody comes or goes before the player's eyes. */
  #appear(open: boolean): void {
    if (open === this.#out) return;
    const { x, z } = open ? this.#way : this.#front;
    if (this.#sources.sees(x, z)) return;
    this.#out = open;
    if (open) this.#gather();
  }

  /** Everybody is where they should be at once. */
  #gather(): void {
    const { x, z, yaw } = this.#way;
    Object.assign(this.#front, feetAt(x, z));
    Object.assign(this.#rear, feetAt(x + Math.sin(yaw) * LENGTH, z + Math.cos(yaw) * LENGTH));
    this.people.forEach((person, index) => {
      const spot = this.#spotOf(index);
      [person.x, person.z, person.facing] = [spot.x, spot.z, spot.yaw];
      person.remember();
    });
  }

  #lead(dt: number): void {
    const front = this.#front;
    const { dance } = this.#time;
    const way = this.#way;
    const lost = Math.hypot(way.x - front.x, way.z - front.z) > LOST;
    if (lost && !this.#sources.sees(front.x, front.z)) this.#gather();
    const goal = this.#goal;
    let { x, z, yaw } = way;
    if (this.#host) {
      treatAt(this.#hosted, CONFIG.snap, CONFIG.bows, goal);
      // Up to whoever holds it out, from where it is.
      const [dx, dz] = [front.x - this.#host.x, front.z - this.#host.z];
      const away = Math.max(Math.hypot(dx, dz), 1e-3);
      const near = CONFIG.near - goal.ahead;
      [x, z] = [this.#host.x + (dx / away) * near, this.#host.z + (dz / away) * near];
      yaw = Math.atan2(dx, dz);
    } else {
      if (dance === null) strut(this.#clock, goal);
      else danceAt(dance, goal);
      x += -Math.sin(yaw) * goal.ahead - Math.cos(yaw) * goal.aside;
      z += -Math.cos(yaw) * goal.ahead + Math.sin(yaw) * goal.aside;
    }
    const { aside } = this;
    if (aside.active) {
      [aside.fromX, aside.fromZ] = [x, z];
      [x, z] = [aside.atX, aside.atZ];
    }
    this.#tread(dt, x, z, yaw);
    const { moves } = this;
    for (const move of MOVES) moves[move] = MathUtils.damp(moves[move], goal[move], 16, dt);
  }

  /** The front goes there, and the one behind is taken along. */
  #tread(dt: number, x: number, z: number, yaw: number): void {
    const [front, rear] = [this.#front, this.#rear];
    [front.previousX, front.previousZ] = [front.x, front.z];
    [rear.previousX, rear.previousZ] = [rear.x, rear.z];
    const [dx, dz] = [x - front.x, z - front.z];
    const away = Math.hypot(dx, dz);
    const step = Math.min(away * (1 - Math.exp(-FOLLOW.rate * dt)), FOLLOW.fastest * dt);
    if (away > 1e-4) {
      front.x += (dx / away) * step;
      front.z += (dz / away) * step;
    }
    this.#trod += step;
    // On the way it follows; while the front one goes from side to side it only turns a little.
    const [toX, toZ] = [rear.x - front.x, rear.z - front.z];
    const now = Math.atan2(toX, toZ);
    // Out of the way of a bicycle it goes as a whole, and not with the hind feet in the road.
    const whole = this.dancing || this.#host !== null || this.aside.active;
    const wanted = whole ? this.#slew(now, yaw) : now;
    const turned = now + MathUtils.clamp(wrapAngle(wanted - now), -2.6 * dt, 2.6 * dt);
    const length = LENGTH - this.moves.lift * 0.62;
    const [goalX, goalZ] = [
      front.x + Math.sin(turned) * length,
      front.z + Math.cos(turned) * length,
    ];
    rear.x = MathUtils.damp(rear.x, goalX, 18, dt);
    rear.z = MathUtils.damp(rear.z, goalZ, 18, dt);
  }

  /** Which way it looks in a dance: along the road, but for the moment in which it goes round. */
  #slew(now: number, yaw: number): number {
    const { dance } = this.#time;
    const rounds = dance !== null && dance > 12.2 && dance < 16.8 && !this.#host;
    return rounds ? now : yaw;
  }

  /** The others go behind it, or stand round it while it dances. */
  #accompany(dt: number): void {
    this.people.forEach((person, index) => {
      person.remember();
      const { x, z, yaw } = this.#spotOf(index);
      const left = person.runTo(x, z, 2.7, dt);
      if (left > LOST && !this.#sources.sees(person.x, person.z)) {
        [person.x, person.z] = [x, z];
        person.remember();
      }
      if (left < 0.25) {
        const { front } = this;
        if (this.dancing) person.turnTo(front.x, front.z, dt);
        else person.turnTo(person.x - Math.sin(yaw), person.z - Math.cos(yaw), dt);
      }
      person.settle(dt);
    });
  }

  /** Where one of them should be. */
  #spotOf(index: number): ParadeSpot {
    const own = this.#own;
    const { behind = 0, aside = 0, ring } = TROUPE[index] ?? {};
    const { meters } = this.#time;
    spotAlong(this.#sources.route, meters - behind, own);
    if (!this.dancing) {
      own.x -= Math.cos(own.yaw) * aside;
      own.z += Math.sin(own.yaw) * aside;
      return own;
    }
    const { x, z, yaw } = this.#way;
    const [ahead, left] = ring ?? [0, 0];
    // Ông Địa is never in the same place for long.
    const roam = index === 0 ? Math.sin(this.#clock * 0.8) * 1.05 : 0;
    own.x = x - Math.sin(yaw) * ahead - Math.cos(yaw) * (left + roam);
    own.z = z - Math.cos(yaw) * ahead + Math.sin(yaw) * (left + roam);
    own.yaw = yaw;
    return own;
  }

  #drum(dt: number): void {
    const rate = this.dancing ? DRUM_BEATS.dance : DRUM_BEATS.walk;
    const before = Math.floor(this.#beat);
    this.#beat += rate * dt;
    const now = Math.floor(this.#beat);
    if (now === before) return;
    const what = beatAt(now);
    const player = this.people[what === 'cymbals' ? AT_CYMBALS : AT_DRUM];
    if (player) this.#sources.onBeat(what, player);
  }
}

/** The one with the drum, and the one with the cymbals. */
const AT_DRUM = TROUPE.findIndex(({ role }) => role === 'drum');
const AT_CYMBALS = TROUPE.findIndex(({ role }) => role === 'cymbals');
