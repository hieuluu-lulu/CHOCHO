import { MathUtils } from 'three';
import { STOCK_CONFIG } from '../../../data/livestock';
import type { Spot } from '../../navigation/Spot';
import { wrapAngle, yawTowards, type Visitor } from '../Fauna/AnimalBody';
import type { BarnGround, MutableSpot } from './BarnGround';
import type { StockBody } from './StockBody';

const { tires, grab, speed: FRESH, tired: SPENT } = STOCK_CONFIG.escape;

/** It minds somebody who runs from farther off than somebody who only stands there. */
const MINDS = { fast: 3.3, slow: 1.5 } as const;
/** How it runs: it gets up speed at once, comes round badly, and slips on in the old direction. */
const LEGS = { starts: 11, turn: 5.4, hurried: 3.1, grip: 6.5, inMud: 2.6 } as const;
/** It thinks of where to go so often, in so many directions, and looks so far. */
const THINKS = { every: 0.09, ways: 20, far: 3.3 } as const;
/** For a while it would rather go one way than any other, for no reason; and so much rather. */
const WHIM = { least: 0.6, spread: 1.6, strong: 0.9 } as const;
/** Left alone it gets its breath back in so many seconds; and it sits down for so long. */
const RESTS = { back: 48, sits: 2.4, then: 0.84 } as const;
/** Once it is out it runs whether anybody is after it or not, for so long. */
const FIRST_RUN = 2.6;
/** Out of somebody's arms it is off with a leap, and nobody gets hold of it for so long. */
const SLIP = { lasts: 0.8, speed: 4.4, costs: 0.07 } as const;

/** What it is about while nobody holds it. */
export type RunMood = 'bolts' | 'slips' | 'sits' | 'stands' | 'roots' | 'walks' | 'wallows';

/**
 * A pig that has got out: off at a gallop from whoever comes, to where there is the most room, in
 * curves that it does not always get round. It has less and less breath, sits down, and goes on.
 */
export class PigRun {
  mood: RunMood = 'stands';
  /** From 0 to 1. */
  tired = 0;
  readonly #ground: BarnGround;
  readonly #random: () => number;
  readonly #spot: MutableSpot = { x: 0, z: 0 };
  readonly #aim: MutableSpot = { x: 0, z: 0 };
  #velocityX = 0;
  #velocityZ = 0;
  #speed = 0;
  /** The way it wants to go, and when it thinks of that again. */
  #heading = 0;
  #untilThought = 0;
  #whim = 0;
  #untilWhim = 0;
  #left = 0;
  #clock = 0;
  #bump = 0;

  constructor(ground: BarnGround, random: () => number) {
    [this.#ground, this.#random] = [ground, random];
  }

  get speed(): number {
    return this.#speed;
  }

  start(body: StockBody, tired: number): void {
    this.tired = tired;
    this.#heading = body.yaw;
    this.#speed = this.#velocityX = this.#velocityZ = 0;
    this.#begin('bolts', FIRST_RUN);
  }

  /** Left to itself, with nobody after it. */
  calm(body: StockBody): void {
    this.#heading = body.yaw;
    this.#begin('stands', 1);
  }

  /** Whether somebody at a spot gets it, and keeps it. */
  grab(body: StockBody, by: Spot): 'held' | 'slips' | 'missed' {
    if (this.mood === 'slips' || body.distanceTo(by.x, by.z) > grab) {
      this.#begin('bolts', 1);
      return 'missed';
    }
    // A fresh one is a wet bar of soap; one that has sat down can only be carried off.
    const chance =
      this.mood === 'sits' ? 0.97 : 0.05 + 0.85 * MathUtils.smoothstep(this.tired, 0.2, 0.9);
    if (this.#random() < chance) return 'held';
    this.slip(body, by);
    return 'slips';
  }

  /** Out from between somebody's arms. */
  slip(body: StockBody, from: Spot): void {
    this.tired = Math.min(this.tired + SLIP.costs, 1);
    this.#heading = yawTowards(body.x - from.x, body.z - from.z);
    this.#speed = SLIP.speed * (1 - this.tired * 0.5);
    this.#velocityX = -Math.sin(this.#heading) * this.#speed;
    this.#velocityZ = -Math.cos(this.#heading) * this.#speed;
    this.#begin('slips', SLIP.lasts);
  }

  step(dt: number, body: StockBody, chasers: readonly Visitor[]): void {
    this.#clock += dt;
    this.#left -= dt;
    this.#bump = Math.max(this.#bump - dt, 0);
    const runs = this.mood === 'bolts' || this.mood === 'slips';
    const isMinded = this.#isMinded(body, chasers, runs);
    if (runs && (isMinded || this.#left > 0)) this.tired = Math.min(this.tired + dt / tires, 1);
    else this.tired = Math.max(this.tired - dt / RESTS.back, 0);
    this.#feel(body, isMinded);
    if (this.mood === 'bolts' || this.mood === 'slips') this.#bolt(dt, body, chasers);
    else this.#idle(dt, body);
  }

  #begin(mood: RunMood, seconds: number): void {
    [this.mood, this.#left] = [mood, seconds];
    this.#untilThought = 0;
  }

  #isMinded(body: StockBody, chasers: readonly Visitor[], runs: boolean): boolean {
    for (const { x, z, speed } of chasers) {
      const away = body.distanceTo(x, z);
      const reach = speed > 1.6 ? MINDS.fast : MINDS.slow;
      if (away < reach * (runs ? 1.25 : 1)) return true;
    }
    return false;
  }

  #feel(body: StockBody, isMinded: boolean): void {
    const { mood } = this;
    const isOver = this.#left <= 0;
    if (mood === 'sits') {
      if (!isOver) return;
      this.tired = Math.min(this.tired, RESTS.then);
      this.#begin(isMinded ? 'bolts' : 'stands', 1);
      return;
    }
    if (mood === 'slips') {
      if (isOver) this.#begin('bolts', 0.5);
      return;
    }
    if (mood === 'bolts') {
      if (this.tired >= 1) this.#begin('sits', RESTS.sits);
      else if (!isMinded && isOver) this.#begin('stands', 1.2 + this.#random());
      return;
    }
    if (isMinded) {
      this.#begin('bolts', 0.7);
      return;
    }
    if (isOver) this.#next(body);
  }

  /** Nobody minds it: it has a look round, roots, trots on, and finds the mud. */
  #next(body: StockBody): void {
    const random = this.#random;
    const { mud } = this.#ground.place;
    const spot = this.#spot;
    const isAtMud = body.distanceTo(mud.x, mud.z) < 0.25;
    if (this.mood === 'walks' && isAtMud) {
      this.#begin('wallows', 5 + random() * 4);
      return;
    }
    const chance = random();
    if (chance < 0.4) {
      this.#begin('roots', 2.5 + random() * 4);
      return;
    }
    if (chance < 0.55) {
      this.#begin('stands', 1 + random() * 1.5);
      return;
    }
    [spot.x, spot.z] = [mud.x, mud.z];
    const wallows = chance > 0.86 && this.mood !== 'wallows';
    for (let attempt = 0; attempt < 6 && !wallows; attempt += 1) {
      const angle = random() * Math.PI * 2;
      const out = 0.7 + random() * 1.6;
      [spot.x, spot.z] = [body.x + Math.cos(angle) * out, body.z + Math.sin(angle) * out];
      if (this.#ground.open('pig', body.x, body.z, spot.x, spot.z)) break;
    }
    this.#begin('walks', 6);
  }

  #idle(dt: number, body: StockBody): void {
    let wanted = 0;
    if (this.mood === 'walks') {
      const spot = this.#spot;
      this.#untilThought -= dt;
      if (this.#untilThought <= 0) {
        this.#untilThought = 0.3;
        const next = this.#aim;
        this.#ground.aim('pig', body, spot, next);
        this.#heading = yawTowards(next.x - body.x, next.z - body.z);
      }
      wanted = 0.7;
      if (body.distanceTo(spot.x, spot.z) < 0.15) this.#left = 0;
    } else if (this.mood === 'roots') wanted = 0.12;
    this.#move(dt, body, wanted);
  }

  #bolt(dt: number, body: StockBody, chasers: readonly Visitor[]): void {
    this.#untilThought -= dt;
    this.#untilWhim -= dt;
    if (this.#untilWhim <= 0) {
      this.#untilWhim = WHIM.least + this.#random() * WHIM.spread;
      this.#whim = this.#random() * Math.PI * 2;
    }
    if (this.#untilThought <= 0) {
      this.#untilThought = THINKS.every;
      this.#heading = this.#bestWay(body, chasers);
    }
    // It has a burst in it when somebody is right behind, and lets go a little when nobody is.
    let nearest = Infinity;
    for (const { x, z } of chasers) nearest = Math.min(nearest, body.distanceTo(x, z));
    const eager = MathUtils.lerp(1, 0.8, MathUtils.smoothstep(nearest, 1.2, 3.6));
    this.#move(dt, body, MathUtils.lerp(FRESH, SPENT, this.tired ** 1.2) * eager);
  }

  /** Where there is room, away from everybody, and not straight back: with a curve in it. */
  #bestWay(body: StockBody, chasers: readonly Visitor[]): number {
    const { x, z } = body;
    const { ways, far } = THINKS;
    let best = body.yaw;
    let most = -Infinity;
    const sways = Math.sin(this.#clock * 1.9) * 0.5;
    for (let way = 0; way < ways; way += 1) {
      const yaw = (way / ways) * Math.PI * 2;
      const [dx, dz] = [-Math.sin(yaw), -Math.cos(yaw)];
      const room = this.#ground.roomAhead('pig', x, z, dx, dz, far);
      const off = wrapAngle(yaw - body.yaw);
      let score = room * 1.1 + Math.cos(off + sways) * 0.9;
      score += Math.cos(yaw - this.#whim) * WHIM.strong;
      if (room < 0.7) score -= 2.4;
      const on = Math.min(room, 2);
      for (const chaser of chasers) {
        // Where they will be in a moment, and how close to that this way leads.
        const lead = Math.min(chaser.speed * 0.3, 1.2);
        const chaserX = chaser.x - Math.sin(chaser.facing) * lead - x;
        const chaserZ = chaser.z - Math.cos(chaser.facing) * lead - z;
        const along = MathUtils.clamp(chaserX * dx + chaserZ * dz, 0, on);
        const passes = Math.hypot(chaserX - dx * along, chaserZ - dz * along);
        const ends = Math.hypot(chaserX - dx * on, chaserZ - dz * on);
        // Close past somebody it does go, if there is no other way: right between their legs.
        score += Math.min(ends, 4) * 1.15 - Math.max(1.15 - passes, 0) * 3.2;
      }
      if (score > most) [best, most] = [yaw, score];
    }
    return best;
  }

  /** One step the way it wants to go, as well as its legs can manage. */
  #move(dt: number, body: StockBody, wanted: number): void {
    const { mud } = this.#ground.place;
    const isMuddy = body.distanceTo(mud.x, mud.z) < mud.radius;
    const off = Math.abs(wrapAngle(this.#heading - body.yaw));
    const hurried = MathUtils.clamp(this.#speed / FRESH, 0, 1);
    body.turn(this.#heading, MathUtils.lerp(LEGS.turn, LEGS.hurried, hurried) * dt);
    const goal = wanted * MathUtils.lerp(1, 0.3, MathUtils.smoothstep(off, 0.7, 2.2));
    const change = LEGS.starts * dt;
    this.#speed += MathUtils.clamp(goal - this.#speed, -change, change);
    // Its legs already go the new way while the rest of it still slides on in the old one.
    const grip = Math.min((isMuddy ? LEGS.inMud : LEGS.grip) * dt, 1);
    this.#velocityX += (-Math.sin(body.yaw) * this.#speed - this.#velocityX) * grip;
    this.#velocityZ += (-Math.cos(body.yaw) * this.#speed - this.#velocityZ) * grip;
    const [toX, toZ] = [body.x + this.#velocityX * dt, body.z + this.#velocityZ * dt];
    const ground = this.#ground;
    if (ground.fits('pig', toX, toZ)) [body.x, body.z] = [toX, toZ];
    else {
      if (Math.hypot(this.#velocityX, this.#velocityZ) > 2 && this.#bump === 0) this.#bump = 0.35;
      const [slidesX, slidesZ] = [ground.fits('pig', toX, body.z), ground.fits('pig', body.x, toZ)];
      if (slidesX) body.x = toX;
      else this.#velocityX = 0;
      if (slidesZ && !slidesX) body.z = toZ;
      else this.#velocityZ = 0;
      this.#speed *= 1 - Math.min(6 * dt, 1);
      // Wedged in, by whatever has pushed it there: out to where there is room.
      if (!ground.fits('pig', body.x, body.z) && ground.nearest('pig', body, this.#spot)) {
        const away = body.distanceTo(this.#spot.x, this.#spot.z);
        const step = Math.min((2.5 * dt) / Math.max(away, 1e-3), 1);
        body.x += (this.#spot.x - body.x) * step;
        body.z += (this.#spot.z - body.z) * step;
      }
    }
  }

  /** How hard it has just run into something, from 1 to 0. */
  get bump(): number {
    return this.#bump / 0.35;
  }

  /** How much it slides sideways, in meters per second: to its left for more than 0. */
  slide(yaw: number): number {
    return -this.#velocityX * Math.cos(yaw) + this.#velocityZ * Math.sin(yaw);
  }
}
