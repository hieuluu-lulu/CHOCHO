import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import { ANIMAL_CONFIG, type DuckLinePlacement } from '../../../data/animals';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import { MIRE_DEPTH } from '../../physics/Terrain';
import type { Spot } from '../../navigation/Spot';
import { AnimalBody, wait, yawTowards, type OnCall, type Visitor } from './AnimalBody';

const CONFIG = ANIMAL_CONFIG.duck;
/** The route is looked up at points this far apart. */
const STEP = 0.2;
/** Height at which a duck floats in a paddy. */
const PADDY_WATER = -0.03;

/** The closed curve that a line of ducks follows, as evenly spaced points. */
export function duckRoute(corners: DuckLinePlacement['route']): readonly Spot[] {
  const points = corners.map(([x, z]) => new Vector3(x, 0, z));
  const curve = new CatmullRomCurve3(points, true, 'centripetal');
  curve.arcLengthDivisions = corners.length * 24;
  const count = Math.max(8, Math.round(curve.getLength() / STEP));
  return curve.getSpacedPoints(count).slice(0, count);
}

/**
 * Đàn vịt: one behind the other, round and round. They hurry on when somebody comes near, step
 * aside for them, and every so often all of them stop to dabble.
 */
export class DuckLine {
  readonly bodies: readonly AnimalBody[];
  readonly #world: CollisionWorld;
  readonly #placement: DuckLinePlacement;
  readonly #route: readonly Spot[];
  readonly #random: () => number;
  readonly #call: OnCall;
  /** How far each has stepped aside of the route, to its left. */
  readonly #aside: number[];
  /** How far along the route the first one is, in meters. */
  #lead: number;
  #speed = 0;
  #untilDabble: number;
  #dabbling = 0;
  #clock = 0;
  #untilQuack: number;

  constructor(
    placement: DuckLinePlacement,
    world: CollisionWorld,
    random: () => number,
    call: OnCall,
  ) {
    this.#placement = placement;
    this.#world = world;
    this.#random = random;
    this.#call = call;
    this.#route = duckRoute(placement.route);
    this.#lead = random() * this.#route.length * STEP;
    this.#untilDabble = CONFIG.dabble.every * random();
    this.#untilQuack = wait(CONFIG.quack, random);
    this.#aside = Array.from({ length: placement.count }, () => 0);
    this.bodies = this.#aside.map((_, index) => {
      // The mother goes first; what follows her is smaller.
      const body = new AnimalBody(0, 0, 0, 0, index === 0 ? 1.15 : 0.9 + random() * 0.12, index);
      this.#place(body, index, 0);
      body.remember();
      return body;
    });
  }

  get hurrying(): boolean {
    return this.#speed > CONFIG.walkSpeed * 1.5;
  }

  update(dt: number, visitor: Visitor): void {
    let nearest = Infinity;
    for (const body of this.bodies)
      nearest = Math.min(nearest, body.distanceTo(visitor.x, visitor.z));
    const hurry = nearest < CONFIG.hurry;
    this.#clock += dt;
    this.#untilQuack -= hurry ? dt * 5 : dt;
    if (this.#untilQuack <= 0) {
      this.#untilQuack = wait(CONFIG.quack, this.#random);
      const speaker = this.bodies[Math.floor(this.#random() * this.bodies.length)];
      if (speaker) this.#call('quack', speaker);
    }

    this.#untilDabble -= dt;
    this.#dabbling = hurry ? 0 : Math.max(this.#dabbling - dt, 0);
    if (this.#untilDabble <= 0) {
      this.#untilDabble = CONFIG.dabble.every * (0.7 + this.#random() * 0.6);
      this.#dabbling = CONFIG.dabble.time;
    }
    const pace = this.bodies[0]?.afloat ? CONFIG.swimSpeed : CONFIG.walkSpeed;
    const speed = this.#dabbling > 0 ? 0 : hurry ? CONFIG.hurrySpeed : pace;
    this.#speed = MathUtils.damp(this.#speed, speed, 4, dt);
    const length = this.#route.length * STEP;
    this.#lead = (this.#lead + this.#speed * dt) % length;

    this.bodies.forEach((body, index) => {
      this.#stepAside(body, index, visitor, dt);
      const [x, z] = [body.x, body.z];
      this.#place(body, index, dt);
      this.#keepClear(body, visitor);
      body.walk(Math.min(Math.hypot(body.x - x, body.z - z), 0.06), 0.3, dt);
      const beat = Math.sin(this.#clock * 2.6 + index * 1.9);
      const down = this.#dabbling > 0 ? Math.max(beat, 0) : 0;
      body.bow = MathUtils.damp(body.bow, down, 8, dt);
      body.wings = MathUtils.damp(body.wings, hurry && !body.afloat ? 0.55 : 0, 8, dt);
    });
  }

  /** Puts one of them where it belongs on the route, and lets it turn the way it goes. */
  #place(body: AnimalBody, index: number, dt: number): void {
    const count = this.#route.length;
    const along = MathUtils.euclideanModulo(this.#lead / STEP - (index * CONFIG.gap) / STEP, count);
    const whole = Math.floor(along);
    const from = this.#route[whole];
    const to = this.#route[(whole + 1) % count];
    if (!from || !to) return;
    const [dx, dz] = [(to.x - from.x) / STEP, (to.z - from.z) / STEP];
    const aside = this.#aside[index] ?? 0;
    body.x = MathUtils.lerp(from.x, to.x, along - whole) + dz * aside;
    body.z = MathUtils.lerp(from.z, to.z, along - whole) - dx * aside;
    if (dt === 0) body.yaw = yawTowards(dx, dz);
    else body.turn(yawTowards(dx, dz), CONFIG.turnRate * dt);
    const land = this.#world.terrainHeight(body.x, body.z);
    body.afloat = this.#placement.afloat ?? land < MIRE_DEPTH;
    body.y = body.afloat ? (this.#placement.water ?? PADDY_WATER) : land;
  }

  /** Whoever comes close gets past: each duck leans away from them, and comes back afterwards. */
  #stepAside(body: AnimalBody, index: number, visitor: Visitor, dt: number): void {
    const away = body.distanceTo(visitor.x, visitor.z);
    const leftX = -Math.cos(body.yaw);
    const leftZ = Math.sin(body.yaw);
    const side = (visitor.x - body.x) * leftX + (visitor.z - body.z) * leftZ > 0 ? -1 : 1;
    const wanted = away < CONFIG.aside ? side * (CONFIG.aside - away) : 0;
    const aside = this.#aside[index] ?? 0;
    // Left of the way it goes is to its left hand: `#place` counts the same way.
    const rate = away < CONFIG.aside ? CONFIG.asideRate : 1.2;
    const next = MathUtils.damp(aside, wanted === 0 ? 0 : aside + wanted, rate, dt);
    this.#aside[index] = MathUtils.clamp(next, -CONFIG.aside, CONFIG.aside);
  }

  #keepClear(body: AnimalBody, visitor: Visitor): void {
    const away = body.distanceTo(visitor.x, visitor.z);
    if (away >= CONFIG.clearance || away < 1e-3) return;
    const push = CONFIG.clearance / away;
    body.x = visitor.x + (body.x - visitor.x) * push;
    body.z = visitor.z + (body.z - visitor.z) * push;
  }
}
