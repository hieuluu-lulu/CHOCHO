import { MathUtils, Vector3 } from 'three';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld, Point3 } from '../../physics/CollisionWorld';
import { DogBody } from '../Dog/DogBody';
import { Trail } from '../Puppy/Trail';
import type { BarnGround, MutableSpot } from './BarnGround';
import type { StockBody } from './StockBody';
import { WayBack } from './WayBack';

/** What it is for whoever moves it over the ground: stout, and no jumper. */
const FRAME = { radius: 0.24, height: 0.6, acceleration: 5.5, turnRate: 4.2 } as const;
const CLIMB = 0.34;
/** Crumbs along the way of whoever leads it, and how many of them it remembers. */
const CRUMB = 0.35;
const CRUMBS = 400;
/** Moved farther than this in one step, whoever leads it has been put somewhere else. */
const LEAP = 1.2;
/**
 * It keeps this far behind whoever walks, comes this close to whoever stands there with a bucket, and
 * to a spot that it is sent to; and it is as fast as it takes, within limits.
 */
const KEEPS = { walking: 1.55, standing: 1.15, spot: 0.5 } as const;
const PACE = { least: 0.9, most: 4.4, eager: 1.5, alone: 1.35 } as const;
/**
 * Every so often it stops, and has its snout in the ground: until it has had enough, or until the rope
 * is as tight as that and it is pulled on.
 */
const ROOTS = { least: 9, spread: 10, lasts: 1.7, more: 1.6, tight: 2.35 } as const;
/** So long it may get nowhere before it is helped over whatever is in its way, and so fast. */
const STUCK = { after: 0.8, progress: 0.1, glide: 2.2 } as const;
/** So far within its yard it knows its way; and elsewhere it goes straight to what is this near. */
const AT_HOME = 0.8;
const SEES = 5;
/** Ways round something, against the straight one, and how far it looks along them. */
const ROUND = [0, 0.45, 0.9, 1.35, 1.8, 2.3] as const;
const LOOKS = 1.1;
/** Deeper water than this it swims in, with its back out of it. */
const SWIMS = 0.3;

/** How a pig goes after somebody: along the way that they went, round corners and through gates. */
export class PigLead {
  readonly #world: CollisionWorld;
  readonly #ground: BarnGround;
  readonly #random: () => number;
  readonly #legs: DogBody;
  readonly #trail = new Trail(CRUMBS);
  readonly #back = new WayBack((spot) => this.#isClear(this.#legs.position, spot));
  readonly #last = { x: 0, z: 0 };
  readonly #crumb = new Vector3();
  readonly #next: MutableSpot = { x: 0, z: 0 };
  #leader: Spot | null = null;
  /** Whether they walk; a spot never does. */
  #walks = false;
  #pace = 0;
  /** How long it is until it roots, and for how much longer it does. */
  #untilRoot = 0;
  #roots = 0;
  #tight = 0;
  #still = 0;
  readonly #stillAt = { x: 0, z: 0 };
  /** Which way round something it went last: it does not change its mind before it is past. */
  #side = 1;
  #untilLook = 0;
  /** While it is helped over something. */
  #glides = 0;

  constructor(world: CollisionWorld, ground: BarnGround, random: () => number) {
    [this.#world, this.#ground, this.#random] = [world, ground, random];
    this.#legs = new DogBody(world, FRAME, 0, 0, 0, CLIMB);
  }

  get speed(): number {
    return this.#legs.speed;
  }

  /** Whether it has its snout in the ground instead of coming along. */
  get isRooting(): boolean {
    return this.#roots > 0;
  }

  /** How hard it is being pulled, from 0 to 1. */
  get pulled(): number {
    return Math.min(this.#tight / 0.5, 1);
  }

  begin(body: StockBody, leader: Spot | null): void {
    this.#legs.placeAt(body, body.yaw);
    this.#leader = leader;
    this.#trail.clear();
    this.#walks = false;
    this.#pace = this.#still = this.#roots = this.#tight = this.#glides = 0;
    this.#untilLook = 0;
    this.#untilRoot = ROOTS.least * 0.6 + this.#random() * ROOTS.spread;
    if (leader) [this.#last.x, this.#last.z] = [leader.x, leader.z];
  }

  step(dt: number, body: StockBody): void {
    const leader = this.#leader;
    if (!leader) this.#stray(dt, body);
    else {
      this.#note(dt, leader, body);
      this.#follow(dt, leader, body);
    }
    const { position, facing } = this.#legs;
    if (this.#isInYard(position, AT_HOME)) this.#back.startAt(position);
    else if (this.#walks || !leader) this.#back.note(position);
    [body.x, body.z, body.yaw] = [position.x, position.z, facing];
    const floor = position.y + Math.max(this.#world.depthOver(position) - SWIMS, 0);
    // Up a curb it steps, one pair of legs after the other.
    const isFar = Math.abs(floor - body.y) > CLIMB * 2;
    body.y = isFar ? floor : MathUtils.damp(body.y, floor, 15, dt);
  }

  /** Lays the next crumb of the way that they go. */
  #note(dt: number, { x, z }: Spot, body: StockBody): void {
    const last = this.#last;
    const moved = Math.hypot(x - last.x, z - last.z);
    [last.x, last.z] = [x, z];
    if (moved > LEAP) {
      this.#trail.clear();
      this.#walks = false;
      this.#pace = 0;
      return;
    }
    if (moved > 1e-4) this.#walks = true;
    this.#pace = MathUtils.damp(this.#pace, moved / dt, 8, dt);
    if (!this.#walks) return;
    const from = this.#trail.last ?? body;
    if (Math.hypot(x - from.x, z - from.z) < CRUMB) return;
    const reach = from.y + CLIMB * 2;
    this.#crumb.set(x, this.#world.groundHeight(x, z, FRAME.radius, reach), z);
    this.#trail.add(this.#crumb);
  }

  #follow(dt: number, leader: Spot, body: StockBody): void {
    const legs = this.#legs;
    const trail = this.#trail;
    const { x, z } = legs.position;
    const away = Math.hypot(leader.x - x, leader.z - z);
    trail.pass(x, z, 0.4);
    const way = Math.max(away, trail.length * CRUMB);
    const stands = this.#pace < 0.25;
    const keeps = !this.#walks ? KEEPS.spot : stands ? KEEPS.standing : KEEPS.walking;
    if (this.#root(dt, away, stands)) {
      legs.halt(dt);
      return;
    }
    if (away <= keeps && (stands || way < keeps * 2.5)) {
      if (stands) trail.clear();
      this.#still = 0;
      if (away > 0.75 || !stands) legs.turnTowards(dt, leader.x, leader.z);
      else legs.halt(dt);
      return;
    }
    const behind = way - keeps;
    const eager = this.#walks
      ? Math.max(this.#pace, PACE.least) + behind * PACE.eager
      : PACE.alone + Math.min(behind, 1) * 0.3;
    const speed = MathUtils.clamp(eager, 0, PACE.most);
    const crumb = trail.at(0);
    const isDirect = crumb !== null && Math.hypot(crumb.x - x, crumb.z - z) < CRUMB * 3;
    if (this.#glides > 0) {
      this.#glide(dt, crumb ?? { x: this.#next.x, y: body.y, z: this.#next.z });
      return;
    }
    if (isDirect) legs.moveTowards(dt, crumb.x, crumb.z, speed);
    else {
      this.#findWay(dt, crumb ?? leader);
      legs.moveTowards(dt, this.#next.x, this.#next.z, speed, crumb ? null : keeps * 0.5);
    }
    if (this.#isStuck(dt)) this.#glides = 0.6;
  }

  /** Nobody has the rope, and it is not at home: it trots about, a little this way and that. */
  #stray(dt: number, body: StockBody): void {
    const legs = this.#legs;
    this.#untilLook -= dt;
    const next = this.#next;
    const isThere = Math.hypot(next.x - body.x, next.z - body.z) < 0.5;
    if (this.#roots > 0) {
      this.#roots -= dt;
      legs.halt(dt);
      return;
    }
    if (this.#untilLook <= 0 || isThere || this.#isStuck(dt)) {
      this.#untilLook = 5;
      if (isThere) this.#roots = 1.5 + this.#random() * 3;
      const yaw = legs.facing + (this.#random() - 0.5) * 2.4;
      const heading = this.#wayRound(legs.position, yaw);
      const far = 1.2 + this.#random() * 2;
      [next.x, next.z] = [body.x - Math.sin(heading) * far, body.z - Math.cos(heading) * far];
    }
    legs.moveTowards(dt, next.x, next.z, PACE.least, 0.2);
  }

  /** Returns whether it would rather root now than come along. */
  #root(dt: number, away: number, stands: boolean): boolean {
    const isPulled = away > ROOTS.tight;
    this.#tight = isPulled ? this.#tight + dt : Math.max(this.#tight - dt * 2, 0);
    if (this.#roots > 0) {
      this.#roots -= dt;
      if (this.#tight > 0.55) this.#roots = 0;
      if (this.#roots <= 0) this.#untilRoot = ROOTS.least + this.#random() * ROOTS.spread;
      return this.#roots > 0;
    }
    if (!this.#walks) return false;
    // While they wait for it to come along it has all the time in the world.
    this.#untilRoot -= stands ? dt * 2 : dt;
    if (this.#untilRoot > 0 || isPulled || this.#legs.speed > 2.4) return false;
    this.#roots = ROOTS.lasts + this.#random() * ROOTS.more;
    return true;
  }

  /**
   * The next corner on the way to a spot that nobody has shown it the way to: straight there, or back
   * the way that it has come.
   */
  #findWay(dt: number, to: Spot): void {
    this.#untilLook -= dt;
    if (this.#untilLook > 0) return;
    this.#untilLook = 0.15;
    const { position } = this.#legs;
    const next = this.#next;
    if (this.#isInYard(position) && this.#isInYard(to)) {
      this.#ground.aim('pig', position, to, next);
      return;
    }
    const away = Math.hypot(to.x - position.x, to.z - position.z);
    if (away < SEES && this.#isClear(position, to)) {
      [next.x, next.z] = [to.x, to.z];
      return;
    }
    if (!this.#walks && this.#back.next(position, next)) return;
    const yaw = Math.atan2(position.x - to.x, position.z - to.z);
    const heading = this.#wayRound(position, yaw);
    [next.x, next.z] = [
      position.x - Math.sin(heading) * LOOKS,
      position.z - Math.cos(heading) * LOOKS,
    ];
  }

  /** The way closest to one that it would like to go which leads past everything. */
  #wayRound(position: Point3, yaw: number): number {
    const { x, z } = position;
    for (const off of ROUND)
      for (const side of off === 0 ? [1] : [this.#side, -this.#side]) {
        const heading = yaw + off * side;
        const to = { x: x - Math.sin(heading) * LOOKS, z: z - Math.cos(heading) * LOOKS };
        if (!this.#isClear(position, to)) continue;
        if (off > 0) this.#side = side;
        return heading;
      }
    return yaw + Math.PI;
  }

  /** Whether nothing stands between it and a spot. */
  #isClear({ x, y, z }: Point3, to: Spot): boolean {
    const [low, high] = [y + CLIMB, y + FRAME.height];
    return this.#world.isSegmentClear(x, z, to.x, to.z, FRAME.radius, low, high);
  }

  #isInYard({ x, z }: Spot, within = 0): boolean {
    const { minX, maxX, minZ, maxZ } = this.#ground.place.bounds;
    const [low, high] = [z > minZ + within, z < maxZ - within];
    return x > minX + within && x < maxX - within && low && high;
  }

  #isStuck(dt: number): boolean {
    const { x, z } = this.#legs.position;
    const at = this.#stillAt;
    this.#still += dt;
    if (Math.hypot(x - at.x, z - at.z) > STUCK.progress) {
      this.#still = 0;
      [at.x, at.z] = [x, z];
    }
    return this.#still > STUCK.after;
  }

  /** Lifted over whatever holds it up, by the rope and with a push, to where they have walked. */
  #glide(dt: number, to: Point3): void {
    const { position } = this.#legs;
    this.#glides -= dt;
    this.#still = 0;
    const away = Math.hypot(to.x - position.x, to.z - position.z);
    const share = Math.min((STUCK.glide * dt) / Math.max(away, 1e-3), 1);
    if (share >= 1) this.#glides = 0;
    const spot = this.#crumb.copy(position);
    spot.x += (to.x - position.x) * share;
    spot.z += (to.z - position.z) * share;
    spot.y += (to.y - position.y) * share;
    const facing = Math.atan2(position.x - to.x, position.z - to.z);
    this.#legs.glideTo(spot, facing, STUCK.glide);
  }
}
