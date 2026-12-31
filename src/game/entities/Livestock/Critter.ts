import { MathUtils } from 'three';
import type { AnimalLook, StockId } from '../../../data/livestock';
import type { Spot } from '../../navigation/Spot';
import {
  wrapAngle,
  yawTowards,
  type AnimalCall,
  type OnCall,
  type Visitor,
} from '../Fauna/AnimalBody';
import type { BarnGround, Goer, MutableSpot } from './BarnGround';
import { shapeOf, type StockBody, type StockShape } from './StockBody';

/** What one of them is about. */
export type Doing =
  /** Looks about; pecks; scratches the ground; goes somewhere; and runs out of somebody's way. */
  | ('stands' | 'pecks' | 'scratches' | 'goes' | 'dashes')
  /** Lies in the dust and throws it about; sees to its feathers; lies about; crows. */
  | ('bathes' | 'preens' | 'rests' | 'crows')
  /** At its grain or its trough; and complains to somebody that there is none. */
  | ('eats' | 'begs')
  /** On its way to its den, in it, and out of the cage in which it has come. */
  | ('homes' | 'den' | 'arrives')
  /** Head under water; and shakes itself. */
  | ('dips' | 'shakes')
  /** A pig: snout in the straw, up at the wall, washed, scratched. */
  | ('roots' | 'rears' | 'washed' | 'scratched');

/** What sets a shape apart as it goes about. Meters, seconds, radians. */
interface Gait {
  readonly walk: number;
  readonly run: number;
  readonly turn: number;
  readonly stride: number;
  /** How much room it takes, by its middle, against the others. */
  readonly radius: number;
}

export const GAITS: Readonly<Record<StockShape, Gait>> = {
  chick: { walk: 0.5, run: 1.7, turn: 11, stride: 0.09, radius: 0.055 },
  pullet: { walk: 0.55, run: 2.3, turn: 7, stride: 0.26, radius: 0.12 },
  hen: { walk: 0.55, run: 2.6, turn: 6, stride: 0.34, radius: 0.16 },
  duckling: { walk: 0.42, run: 1.3, turn: 9, stride: 0.1, radius: 0.065 },
  youngDuck: { walk: 0.45, run: 1.5, turn: 6, stride: 0.2, radius: 0.13 },
  duck: { walk: 0.45, run: 1.6, turn: 5, stride: 0.24, radius: 0.17 },
  piglet: { walk: 0.45, run: 1.6, turn: 6, stride: 0.3, radius: 0.17 },
  shoat: { walk: 0.45, run: 1.7, turn: 4, stride: 0.55, radius: 0.26 },
  pig: { walk: 0.4, run: 1.5, turn: 3.2, stride: 0.6, radius: 0.33 },
};

/** The next corner on the way is looked for so often. */
const LOOKS_AHEAD = 0.35;
/** Somebody who gets nowhere for so long goes somewhere else. */
const PATIENCE = 1.4;
/** Straight on, or round something, by the cosine and sine of the angle, each time a little slower. */
const ASIDE = [0, 0.7, -0.7, 1.25, -1.25].map(
  (angle) => [Math.cos(angle) * Math.cos(angle), Math.sin(angle) * Math.cos(angle)] as const,
);
/** Nobody treads on one of them: they are this much farther from one's feet than they are wide. */
const UNDERFOOT = 0.27;
/** Less than that much of it, and it is cornered. Slipping past somebody they come this close. */
const CORNERED = 0.6;
const PAST = 0.05;
/** Somebody on the run does not think of another way before that. */
const THINKS = 0.35;

/** One animal behind a house: what it is about, and how it gets from one spot to another. */
export class Critter {
  readonly id: StockId;
  readonly slot: number;
  readonly body: StockBody;
  /** What its owner says of it. It is drawn like that from the next time that nobody looks. */
  look: AnimalLook;
  doing: Doing = 'stands';
  /** For how much longer, in seconds, and for how long already. */
  left = 0;
  done = 0;
  /** Where it goes. */
  readonly goal: MutableSpot = { x: 0, z: 0 };
  /** How far along the way into its den it is, in meters; 0 outside. */
  along = 0;
  /** How long it is still going to wait: in the cage, or in its den in the morning. */
  delay = 0;
  /** Whether it has just been driven in, and stays there although it is day. */
  kept = 0;
  /** For how much longer it slips past somebody who has cornered it. */
  slips = 0;
  /** Its own time, for whatever comes again and again. */
  clock: number;
  untilCall: number;
  untilCrow: number;
  readonly #next: MutableSpot = { x: 0, z: 0 };
  readonly #was: MutableSpot = { x: 0, z: 0 };
  readonly #kind: Goer;
  #untilLook = 0;
  #still = 0;

  constructor(id: StockId, slot: number, look: AnimalLook, body: StockBody, clock: number) {
    [this.id, this.slot, this.look, this.body, this.clock] = [id, slot, look, body, clock];
    this.#kind = id === 'chicken' ? 'fowl' : id;
    this.untilCall = 2 + clock;
    this.untilCrow = 6 + clock * 3;
  }

  /** Where it can go: a duck that slips past somebody takes the bank as it comes. */
  get goer(): Goer {
    return this.slips > 0 && this.#kind === 'duck' ? 'splash' : this.#kind;
  }

  /** Whether it has to be drawn in another shape than before. */
  get hasGrown(): boolean {
    return this.body.shape !== shapeOf(this.id, this.look.growth);
  }

  get gait(): Gait {
    return GAITS[this.body.shape];
  }

  get isYoung(): boolean {
    return this.body.shape === 'chick' || this.body.shape === 'duckling';
  }

  get isCock(): boolean {
    return this.look.cock && this.body.shape === 'hen';
  }

  begin(doing: Doing, seconds: number): void {
    [this.doing, this.left, this.done] = [doing, seconds, 0];
    this.#still = 0;
  }

  /** Sets off to a spot. */
  head(doing: Doing, x: number, z: number, seconds = 20): void {
    [this.goal.x, this.goal.z] = [x, z];
    this.#untilLook = 0;
    this.begin(doing, seconds);
  }

  /** It goes somewhere that moves, without having to make up its mind again. */
  track(x: number, z: number): void {
    [this.goal.x, this.goal.z] = [x, z];
  }

  /** One step on the way there. Returns whether it is there, or gives up. */
  walk(dt: number, ground: BarnGround, speed: number, near = 0.07): boolean {
    const { body, goal, goer } = this;
    if (body.distanceTo(goal.x, goal.z) <= near) return true;
    this.#untilLook -= dt;
    const next = this.#next;
    if (this.#untilLook <= 0 || body.distanceTo(next.x, next.z) < 0.06) {
      this.#untilLook = LOOKS_AHEAD;
      if (!ground.aim(goer, body, goal, next)) return true;
    }
    // Whatever somebody else has pushed it back by since does not count.
    const moved = body.distanceTo(this.#was.x, this.#was.z);
    this.#still = moved > speed * dt * 0.12 ? 0 : this.#still + dt;
    [this.#was.x, this.#was.z] = [body.x, body.z];
    this.stride(dt, ground, yawTowards(next.x - body.x, next.z - body.z), speed);
    if (this.#still < PATIENCE) return false;
    this.#still = 0;
    return true;
  }

  /** One step in a direction, as far as there is room. Returns how far it got. */
  stride(dt: number, ground: BarnGround, yaw: number, speed: number): number {
    const { body, goer, gait } = this;
    // At a run it gets round faster.
    body.turn(yaw, gait.turn * (speed > gait.walk * 1.6 ? 1.7 : 1) * dt);
    const ahead = Math.max(Math.cos(wrapAngle(yaw - body.yaw)), 0) ** 2;
    const step = speed * ahead * dt;
    const [dx, dz] = [-Math.sin(body.yaw) * step, -Math.cos(body.yaw) * step];
    return this.#shift(ground, goer, dx, dz);
  }

  /** Straight on over the water. Returns whether there is anything in the way. */
  paddle(dt: number, ground: BarnGround, speed: number): boolean {
    const { yaw } = this.body;
    const [dx, dz] = [-Math.sin(yaw) * speed * dt, -Math.cos(yaw) * speed * dt];
    return this.#shift(ground, this.goer, dx, dz) === 0;
  }

  /** Moved aside: past a corner or along a wall if there is one. Returns how far. */
  #shift(ground: BarnGround, goer: Goer, dx: number, dz: number): number {
    const { body } = this;
    for (const [cos, sin] of ASIDE) {
      const x = body.x + dx * cos - dz * sin;
      const z = body.z + dx * sin + dz * cos;
      if (!ground.fits(goer, x, z)) continue;
      const moved = Math.hypot(x - body.x, z - body.z);
      [body.x, body.z] = [x, z];
      return moved;
    }
    // Where there is no room for it at all it has been pushed: back out of there.
    const out = this.#next;
    if (ground.fits(goer, body.x, body.z) || !ground.nearest(goer, body, out)) return 0;
    const away = body.distanceTo(out.x, out.z);
    const step = Math.min(Math.hypot(dx, dz), away);
    if (away < 1e-4) return 0;
    body.x += ((out.x - body.x) / away) * step;
    body.z += ((out.z - body.z) / away) * step;
    this.#untilLook = 0;
    return step;
  }

  /** Two of them do not stand in one another: this one gives way by half. */
  makeRoom(other: Critter, ground: BarnGround, dt: number): void {
    const { body } = this;
    const [dx, dz] = [body.x - other.body.x, body.z - other.body.z];
    const least = this.gait.radius + other.gait.radius;
    const away = Math.hypot(dx, dz);
    if (away >= least) return;
    const push = ((least - away) * Math.min(dt * 7, 0.5)) / Math.max(away, 1e-3);
    // Exactly on top of one another: they part to whichever side they are numbered for.
    if (away < 1e-3) this.#shift(ground, this.goer, (this.slot % 2 ? 1 : -1) * 0.004, 0.003);
    else this.#shift(ground, this.goer, dx * push, dz * push);
  }

  /** Keeps from under the feet of whoever comes. Returns whether it is cornered. */
  dodge({ x, z, speed }: Visitor, ground: BarnGround): boolean {
    const { body, goer } = this;
    const { goal } = this;
    // Once they are behind it, it keeps away from them again.
    const slips =
      this.slips > 0 && (goal.x - body.x) * (x - body.x) + (goal.z - body.z) * (z - body.z) > 0;
    const clear = this.gait.radius + (slips ? PAST : UNDERFOOT);
    const away = body.distanceTo(x, z);
    if (away >= clear) return false;
    const isSurprised = this.doing !== 'dashes' || this.done > THINKS;
    const isCornered = !slips && isSurprised && away < clear * CORNERED;
    const [dx, dz] = away > 1e-3 ? [(body.x - x) / away, (body.z - z) / away] : [1, 0];
    const out = Math.min(clear - away, 0.06 + speed * 0.008);
    if (this.#shift(ground, goer, dx * out, dz * out) > out * 0.3) return isCornered;
    // Between a wall and a foot: along the wall, past it.
    for (const side of [1, -1])
      if (this.#shift(ground, goer, -dz * side * out, dx * side * out) > out * 0.3) break;
    return isCornered;
  }

  /** Legs, wings and neck come to where the rest of it wants them. */
  settle(dt: number, stance: Readonly<Stance>): void {
    const { body } = this;
    const to = (from: number, goal: number, rate: number): number =>
      MathUtils.damp(from, goal, rate, dt);
    body.bow = to(body.bow, stance.bow, stance.quick ? 30 : 11);
    body.look = to(body.look, stance.look, 7);
    body.lie = to(body.lie, stance.lie, 6);
    body.fluff = to(body.fluff, stance.fluff, 5);
    body.shake = to(body.shake, stance.shake, 12);
    body.wag = to(body.wag, stance.wag, 9);
    body.wings = to(body.wings, stance.wings, 14);
    body.dip = to(body.dip, stance.dip, 5);
    body.shut = stance.shut;
  }

  /** Calls out once its time has come, and thinks of when to do so again. */
  speak(dt: number, call: AnimalCall, every: number, random: () => number, say: OnCall): void {
    this.untilCall -= dt;
    if (this.untilCall > 0) return;
    this.untilCall = every * (0.5 + random());
    say(call, this.body);
  }

  distanceTo({ x, z }: Spot): number {
    return this.body.distanceTo(x, z);
  }
}

/** How one of them holds itself. */
export interface Stance {
  bow: number;
  look: number;
  lie: number;
  fluff: number;
  shake: number;
  wag: number;
  wings: number;
  dip: number;
  shut: boolean;
  /** Whether its head follows at once, as it does when it pecks. */
  quick: boolean;
}

/** Up on its feet, looking ahead. */
export const createStance = (): Stance => ({
  ...{ bow: 0, look: 0, lie: 0, fluff: 0, shake: 0, wag: 0, wings: 0, dip: 0 },
  ...{ shut: false, quick: false },
});

export function stand(stance: Stance): void {
  stance.bow = stance.look = stance.lie = stance.fluff = 0;
  stance.shake = stance.wag = stance.wings = stance.dip = 0;
  stance.shut = stance.quick = false;
}
