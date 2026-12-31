import { MathUtils } from 'three';
import type { Spot } from '../../navigation/Spot';
import { wrapAngle, yawTowards, type Visitor } from '../Fauna/AnimalBody';
import type { MutableSpot } from './BarnGround';
import { createStance, stand, type Critter, type Stance } from './Critter';
import type { BarnScene } from './BarnScene';
import { PigTreat, type TreatKind } from './PigTreat';
import { StyFloor } from './StyFloor';

/** They notice somebody at the wall from here; hungry ones come to it for whoever is in the yard. */
const SEES = { stand: 1.5, hungry: 3.4 } as const;
/** So much mud there is on one that has not been washed, and on one that has lain in the hole. */
const MUDDY = { sty: 0.4, hole: 0.95 } as const;
/** It looks for its place in the straw for so long at most. */
const SETTLES = 7;
/** This close to the gap it goes straight through; before that it has to go round things. */
const ROUND_GAP = 0.65;

/** Con heo in its sty: roots in the straw, eats with all its might, and loves to be scratched. */
export class StyMind {
  readonly flock: Critter[] = [];
  hungry = false;
  /** Whether they have been washed today, by whoever keeps them. */
  clean = false;
  /** The one that is out, by its place; null while all are in. */
  out: number | null = null;
  readonly #scene: BarnScene;
  readonly #stance: Stance = createStance();
  readonly #treats = new Map<Critter, PigTreat>();
  /** Those that have lain in the mud and not been washed since. */
  readonly #soiled = new Set<number>();
  /** On its way in by the gap, from wherever it was let go of. */
  readonly #entering = new Set<Critter>();
  readonly #floor: StyFloor;
  readonly #spot: MutableSpot = { x: 0, z: 0 };
  #meal = 0;

  constructor(scene: BarnScene) {
    this.#scene = scene;
    this.#floor = new StyFloor(scene.ground);
  }

  fill(seconds: number): void {
    this.#meal = seconds;
  }

  tend(slot: number, how: TreatKind, seconds: number): void {
    const critter = this.flock.find((each) => each.slot === slot);
    if (!critter || slot === this.out) return;
    this.#treats.set(critter, new PigTreat(how, seconds));
    critter.begin(how === 'wash' ? 'washed' : 'scratched', seconds);
    if (how === 'wash') this.#soiled.delete(slot);
  }

  /** It has been out, and in the mud as well. */
  soil(slot: number): void {
    this.#soiled.add(slot);
  }

  /** It is let in by the gap: from where it stands it trots there, and in through the middle of that. */
  letIn(critter: Critter): void {
    const { bounds } = this.#scene.ground.place;
    const { body } = critter;
    const { x, z } = body;
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) {
      this.settle(critter);
      return;
    }
    this.#entering.add(critter);
    critter.begin('goes', 14);
  }

  /** It has been in here all along. */
  settle(critter: Critter): void {
    const { random, asleep, home } = this.#scene;
    const bed = this.#floor.bedOf(critter);
    const { body } = critter;
    this.#entering.delete(critter);
    body.put(bed.x, this.#floor.height, bed.z, this.#floor.yawAcross(critter));
    [body.kick, body.gallop, body.sit, body.pitch, body.bank] = [0, 0, 0, 0, 0];
    const lies = asleep || home || random() < 0.5;
    body.lie = lies ? 1 : 0;
    body.flop = 0;
    critter.begin(lies ? 'rests' : 'roots', 4 + random() * 8);
  }

  step(): void {
    const { dt } = this.#scene;
    this.#meal = Math.max(this.#meal - dt, 0);
    for (const critter of this.flock) {
      const { body } = critter;
      if (critter.slot === this.out) continue;
      if (critter.doing !== 'washed' && critter.doing !== 'scratched') this.#comeDown(critter);
      critter.clock += dt;
      critter.done += dt;
      critter.left -= dt;
      stand(this.#stance);
      if (this.#entering.has(critter)) this.#enter(critter);
      else {
        this.#act(critter);
        this.#floor.keepIn(critter, this.flock, this.out, dt);
      }
      critter.settle(dt, this.#stance);
      this.#smear(critter);
      const moved = Math.hypot(body.x - body.previousX, body.z - body.previousZ);
      body.walk(moved, critter.gait.stride, dt);
    }
  }

  #act(critter: Critter): void {
    const { dt, home, asleep, random, call } = this.#scene;
    const { doing } = critter;
    if (doing === 'washed' || doing === 'scratched') {
      this.#enjoy(critter);
      return;
    }
    if (this.#meal > 0) {
      if (doing !== 'eats') {
        critter.begin('eats', Infinity);
        call('squeal', critter.body);
      }
      this.#eat(critter);
      return;
    }
    if (doing === 'eats') critter.begin('stands', 1.5);
    if (home) {
      this.#lieDown(critter, asleep);
      return;
    }
    const visitor = this.#atWall();
    if (visitor && doing !== 'rears') critter.begin('rears', 1);
    else if (!visitor && doing === 'rears') critter.begin('stands', 0.6);
    if (visitor) this.#greet(critter, visitor);
    else this.#potter(critter);
    critter.speak(dt, 'grunt', this.hungry ? 9 : 17, random, call);
  }

  /** Whoever stands by the trough; or, when they are hungry, whoever comes anywhere near. */
  #atWall(): Visitor | null {
    const { stand: before } = this.#scene.ground.place.sty;
    const reach = this.hungry ? SEES.hungry : SEES.stand;
    for (const visitor of this.#scene.visitors)
      if (Math.hypot(visitor.x - before.x, visitor.z - before.z) < reach && visitor.speed < 4)
        return visitor;
    return null;
  }

  /** Up at the wall with its forefeet on the trough: is there anything for a pig? */
  #greet(critter: Critter, visitor: Visitor): void {
    const { dt, random, call } = this.#scene;
    const { body } = critter;
    if (!this.#toTrough(critter, critter.gait.run * 0.6) && body.rear < 0.1) return;
    body.turn(this.#floor.yawOut, critter.gait.turn * dt);
    const beat = critter.clock % (this.hungry ? 5 : 8);
    this.#stance.look = MathUtils.clamp(
      wrapAngle(yawTowards(visitor.x - body.x, visitor.z - body.z) - body.yaw),
      -0.6,
      0.6,
    );
    // Now up, now down again; a hungry one is up most of the time and says so.
    const isUp = beat < (this.hungry ? 3.8 : 4.4);
    this.#rear(critter, isUp ? 1 : 0);
    this.#stance.wag = isUp ? 0.9 : 0.3;
    if (this.hungry) critter.speak(dt, isUp ? 'squeal' : 'grunt', 3.4, random, call);
  }

  #eat(critter: Critter): void {
    const { dt, random, call } = this.#scene;
    const { body, gait } = critter;
    this.#rear(critter, 0);
    if (!this.#toTrough(critter, gait.run)) return;
    body.turn(this.#floor.yawOut, gait.turn * dt);
    this.#stance.quick = true;
    // Snout down in the bran, up to swallow, and down again.
    this.#stance.bow = critter.clock % 3.1 < 2.6 ? 0.74 + Math.sin(critter.clock * 14) * 0.07 : 0.3;
    this.#stance.wag = 1;
    critter.speak(dt, 'guzzle', 2.2, random, call);
  }

  /** Washed: it holds still, and then shakes itself. Scratched: over it goes, all legs out. */
  #enjoy(critter: Critter): void {
    const { dt, call } = this.#scene;
    const treat = this.#treats.get(critter);
    if (!treat || critter.left <= 0) {
      this.#treats.delete(critter);
      critter.begin('stands', 1.4);
      return;
    }
    this.#rear(critter, 0);
    // It comes to the wall for it, if it was not there.
    treat.isThere ||=
      critter.done > treat.seconds * 0.35 ||
      this.#toTrough(critter, critter.gait.run * 0.8, treat.how === 'scratch' ? 0.1 : 0);
    if (treat.isThere) treat.step(dt, critter, this.#floor, this.#stance, call);
  }

  /** On its four feet again, after a scratch or a gallop, or out of somebody's arms. */
  #comeDown({ body }: Critter): void {
    const { dt } = this.#scene;
    const down = (from: number): number => MathUtils.damp(from, 0, 10, dt);
    [body.kick, body.bank, body.pitch] = [down(body.kick), down(body.bank), down(body.pitch)];
    [body.gallop, body.sit] = [down(body.gallop), down(body.sit)];
  }

  /** In the straw for the night, or until the storm is over: on its belly, and then on its side. */
  #lieDown(critter: Critter, asleep: boolean): void {
    const { dt } = this.#scene;
    const { body, gait, goal } = critter;
    this.#rear(critter, 0);
    if (critter.doing !== 'rests') {
      const { x, z } = this.#floor.bedFor(critter, this.flock, this.out);
      critter.head('rests', x, z, Infinity);
    }
    // Whoever cannot get past the other one lies down where it is.
    const isThere = body.lie >= 0.3 || critter.done > SETTLES;
    if (!isThere && !this.#go(critter, goal, gait.walk, 0.12)) return;
    if (body.lie < 0.3) body.turn(this.#floor.yawAcross(critter), gait.turn * dt);
    this.#stance.lie = 1;
    const onSide = asleep && critter.done > 4 + critter.slot * 2;
    body.flop = MathUtils.damp(body.flop, onSide ? this.#floor.sideOf(critter) : 0, 3, dt);
    this.#stance.shut = asleep ? critter.done > 2 : critter.clock % 7 < 4;
  }

  /** A while of whatever a pig does all day. */
  #potter(critter: Critter): void {
    const { dt, random } = this.#scene;
    const { body, clock, gait } = critter;
    this.#rear(critter, 0);
    const { doing } = critter;
    if (doing === 'roots') {
      // Snout in the straw, and on it goes, a step at a time.
      this.#stance.quick = true;
      this.#stance.bow = 0.86 + Math.sin(clock * 9) * 0.08;
      this.#stance.wag = clock % 4 < 1.5 ? 0.6 : 0;
      if (this.#go(critter, critter.goal, gait.walk * 0.35, 0.1)) critter.left = 0;
    } else if (doing === 'goes') {
      if (this.#go(critter, critter.goal, gait.walk, 0.1)) critter.left = 0;
    } else if (doing === 'rests') {
      const onSide = critter.done > 1.6 && critter.left > 1.2;
      body.flop = MathUtils.damp(body.flop, onSide ? this.#floor.sideOf(critter) : 0, 4, dt);
      this.#stance.lie = 1;
      this.#stance.shut = onSide && clock % 8 < 6;
      this.#stance.wag = clock % 6 < 0.8 ? 0.7 : 0;
    } else {
      this.#stance.look = Math.sin(clock * 1.1) * 0.4;
      this.#stance.wag = clock % 3 < 1 ? 0.8 : 0;
    }
    if (doing !== 'rests') body.flop = MathUtils.damp(body.flop, 0, 8, dt);
    if (critter.left > 0) return;
    const chance = random();
    this.#floor.anywhere(critter, random, critter.goal);
    if (chance < 0.5) critter.begin('roots', 4 + random() * 6);
    else if (chance < 0.66) critter.begin('goes', 5);
    else if (chance < 0.84 && !this.hungry) critter.begin('rests', 9 + random() * 12);
    else critter.begin('stands', 1.2 + random() * 2.5);
  }

  /** From outside through the middle of the gap: walls are nothing to it until it is through. */
  #enter(critter: Critter): void {
    const { dt, ground, call } = this.#scene;
    const { gap } = ground.place.sty;
    const { body, gait } = critter;
    body.flop = MathUtils.damp(body.flop, 0, 8, dt);
    if (critter.distanceTo(gap) > ROUND_GAP && critter.left > 0 && !this.#floor.holds(body)) {
      critter.track(gap.x, gap.z);
      critter.walk(dt, ground, gait.run * 0.7, ROUND_GAP);
      body.y = MathUtils.damp(body.y, ground.heightAt(body.x, body.z), 14, dt);
      return;
    }
    const inside = this.#spot;
    this.#floor.behindGap(inside);
    const { inX, inZ } = this.#floor;
    const past = (body.x - gap.x) * inX + (body.z - gap.z) * inZ;
    const off = Math.abs((body.x - gap.x) * inZ) + Math.abs((body.z - gap.z) * inX);
    const to = past < 0.1 && off > 0.14 ? gap : inside;
    body.turn(yawTowards(to.x - body.x, to.z - body.z), gait.turn * 1.6 * dt);
    const away = critter.distanceTo(to);
    const step = Math.min(gait.run * 0.7 * dt, away);
    if (away > 1e-3) {
      body.x += ((to.x - body.x) / away) * step;
      body.z += ((to.z - body.z) / away) * step;
    }
    body.y = MathUtils.damp(body.y, this.#floor.holds(body) ? this.#floor.height : body.y, 12, dt);
    if (to !== inside || (away > 0.08 && critter.left > 0)) return;
    this.#entering.delete(critter);
    critter.begin('stands', 1.2);
    call('grunt', body);
  }

  /** To its place at the trough. Returns whether it is there. */
  #toTrough(critter: Critter, speed: number, back = 0): boolean {
    const alone = this.flock.length - (this.out === null ? 0 : 1) < 2;
    const spot = this.#spot;
    this.#floor.atTrough(critter, alone, back, spot);
    return this.#go(critter, spot, speed, 0.07, true);
  }

  /** One step towards a spot of the sty. Returns whether it is there. */
  #go(critter: Critter, { x, z }: Spot, speed: number, near: number, backs = false): boolean {
    const { dt } = this.#scene;
    const { body, gait } = critter;
    // Nobody walks lying down.
    if (body.lie > 0.35 || Math.abs(body.flop) > 0.2) {
      body.flop = MathUtils.damp(body.flop, 0, 8, dt);
      return false;
    }
    const [dx, dz] = [x - body.x, z - body.z];
    const away = Math.hypot(dx, dz);
    if (away <= near) return true;
    const yaw = yawTowards(dx, dz);
    // Over a short way it steps aside, or back, rather than turn round.
    const short = backs && away < 0.45;
    if (!short) body.turn(yaw, gait.turn * dt);
    const ahead = short ? 0.55 : Math.max(Math.cos(wrapAngle(yaw - body.yaw)), 0) ** 2;
    const step = Math.min(speed * ahead * dt, away);
    body.x += (dx / away) * step;
    body.z += (dz / away) * step;
    return false;
  }

  #rear(critter: Critter, goal: number): void {
    critter.body.rear = MathUtils.damp(critter.body.rear, goal, 6, this.#scene.dt);
  }

  /** Mud comes and goes slowly enough that nobody sees it happen, but for a wash. */
  #smear({ slot, body, doing }: Critter): void {
    const goal = this.#soiled.has(slot) ? MUDDY.hole : this.clean ? 0 : MUDDY.sty;
    const rate = doing === 'washed' ? 1.8 : 0.05;
    body.mud = MathUtils.damp(body.mud, doing === 'washed' ? 0 : goal, rate, this.#scene.dt);
    if (doing !== 'washed') body.foam = MathUtils.damp(body.foam, 0, 5, this.#scene.dt);
  }

  /** As muddy as it is by now, at once: nobody has been there to see. */
  weather({ slot, body }: Critter): void {
    body.mud = this.#soiled.has(slot) ? MUDDY.hole : this.clean ? 0 : MUDDY.sty;
    body.foam = 0;
  }
}
