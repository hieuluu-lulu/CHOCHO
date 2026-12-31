import { MathUtils } from 'three';
import type { FowlId } from '../../../data/livestock';
import type { Spot } from '../../navigation/Spot';
import { yawTowards, type AnimalCall, type Visitor } from '../Fauna/AnimalBody';
import { arrive } from './arrival';
import type { MutableSpot } from './BarnGround';
import type { BarnScene } from './BarnScene';
import { createStance, stand, type Critter, type Stance } from './Critter';
import type { Den } from './Den';
import { Grain } from './Grain';
import { drive, flee, KEPT } from './herding';

/** From here somebody who comes fast frightens them; and they calm down for so long. */
const FRIGHT = { near: 1.5, fast: 3.6, calm: 1.6 } as const;
/** They come to whoever is as near as this, if they are hungry, and stand round their feet. */
const BEG = { from: 5, ring: 0.62, slow: 2.6, lasts: 9 } as const;
/** Before the way in the others wait at this distance until it is free. */
const QUEUE = 0.5;
/** They come out in the morning one after the other. */
const RISES = { first: 0.6, each: 1.5 } as const;

/** One kind of fowls behind a house, and what they do in common: they eat, beg, sleep and come home. */
export abstract class FlockMind {
  readonly id: FowlId;
  readonly flock: Critter[] = [];
  readonly den: Den;
  protected readonly scene: BarnScene;
  /** How the one whose turn it is holds itself; written anew for each. */
  protected readonly stance: Stance = createStance();
  protected readonly spot: MutableSpot = { x: 0, z: 0 };
  hungry = false;
  readonly #grain = new Grain();
  #wasHome = false;

  constructor(id: FowlId, scene: BarnScene, den: Den) {
    [this.id, this.scene, this.den] = [id, scene, den];
  }

  /** So many are not in yet. One on the ladder is as good as in. */
  get strays(): number {
    let count = 0;
    for (const { along } of this.flock) if (along <= 0) count += 1;
    return count;
  }

  /** What one of them does with a while of its own. */
  protected abstract idle(critter: Critter): void;
  /** What it says for itself, and when it complains or has been frightened. */
  protected abstract voiceOf(critter: Critter): AnimalCall;
  protected abstract cryOf(critter: Critter): AnimalCall;
  /** Whether it stays in, whatever the others do. */
  protected abstract broods(critter: Critter): boolean;
  /** Whether one of them has already begun with the day, up in the den. */
  protected abstract wakes(critter: Critter): boolean;
  /** Its feet go through the dust although it stays where it is. */
  protected abstract rake(critter: Critter): void;
  protected abstract readonly goesInWater: boolean;

  strew(at: Spot, seconds: number): void {
    this.#grain.strew(at, seconds);
    for (const critter of this.flock)
      if (critter.along <= 0 && critter.doing !== 'arrives')
        this.#grain.gather(critter, this.flock, this.scene);
  }

  step(): void {
    const { dt, home, ground, visitors, call } = this.scene;
    this.#grain.step(dt);
    if (home !== this.#wasHome) this.#turnOfDay(home);
    const { den, flock } = this;
    if (den.guest && !flock.some((each) => each === den.guest && this.#isGoingIn(each)))
      den.guest = null;
    for (const critter of flock) {
      const { body } = critter;
      critter.clock += dt;
      critter.done += dt;
      critter.left -= dt;
      critter.slips = critter.doing === 'dashes' ? Math.max(critter.slips - dt, 0) : 0;
      stand(this.stance);
      if (critter.doing === 'arrives')
        arrive(critter, this.scene, this.stance, this.voiceOf(critter));
      else if (critter.along > 0) this.#within(critter);
      else {
        this.#decide(critter);
        this.#act(critter);
        if (critter.along <= 0) {
          for (const other of flock)
            if (other !== critter && other.along <= 0 && other.doing !== 'arrives')
              critter.makeRoom(other, ground, dt);
          for (const visitor of visitors)
            if (critter.dodge(visitor, ground) && flee(critter, visitor, this.scene))
              call(this.cryOf(critter), body);
          this.#stand(critter);
        }
      }
      critter.settle(dt, this.stance);
      body.afloat = this.goesInWater && critter.along <= 0 && ground.isAfloat(body.x, body.z);
      const moved = Math.hypot(body.x - body.previousX, body.z - body.previousZ);
      body.walk(body.afloat ? 0 : moved, critter.gait.stride, dt);
      if (critter.doing === 'scratches') this.rake(critter);
    }
  }

  /** In its place in the den at once, or out of it. */
  tuck(critter: Critter): void {
    const broods = this.broods(critter);
    critter.along = this.den.depth(critter.slot, broods);
    const { body } = critter;
    body.yaw = this.den.place(body, critter.slot, broods, critter.along, true);
    body.lie = 1;
    body.wings = 0;
    critter.begin('den', 0);
  }

  protected get feasts(): boolean {
    return this.#grain.lies;
  }

  /** The visitor who is closest to one of them; null without any. */
  protected closest(critter: Critter): Visitor | null {
    let best: Visitor | null = null;
    let least = Infinity;
    for (const visitor of this.scene.visitors) {
      const away = critter.distanceTo(visitor);
      if (away < least) [best, least] = [visitor, away];
    }
    return best;
  }

  /** Sets off to somewhere near a spot, if there is room. */
  protected wander(critter: Critter, x: number, z: number, reach: number): boolean {
    const { random, ground } = this.scene;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const angle = random() * Math.PI * 2;
      const out = reach * (0.3 + random() * 0.7);
      const [toX, toZ] = [x + Math.cos(angle) * out, z + Math.sin(angle) * out];
      if (!ground.fits(critter.goer, toX, toZ)) continue;
      critter.head('goes', toX, toZ, 9);
      return true;
    }
    return false;
  }

  /** What there is to be done before anything that one likes to do. */
  #decide(critter: Critter): void {
    const { scene, den } = this;
    const { doing, body } = critter;
    const visitor = this.closest(critter);
    const away = visitor ? critter.distanceTo(visitor) : Infinity;
    const frightful =
      visitor !== null && visitor.speed > FRIGHT.fast && away < FRIGHT.near && !this.feasts;
    if (frightful && doing !== 'dashes') {
      if (flee(critter, visitor, scene)) scene.call(this.cryOf(critter), body);
      return;
    }
    if (doing === 'dashes') return;
    const isDrivenIn = doing === 'homes' && critter.kept > 0;
    if (scene.home || isDrivenIn || this.broods(critter)) {
      if (doing !== 'homes') critter.head('homes', den.hatch.x, den.hatch.z, Infinity);
      return;
    }
    if (doing === 'homes') critter.begin('stands', 0.4);
    if (scene.driver && drive(critter, scene.driver, this.flock, den, scene, this.stance)) return;
    if (this.feasts) {
      if (doing !== 'eats') this.#grain.gather(critter, this.flock, this.scene);
      return;
    }
    if (doing === 'eats') critter.begin('preens', 1.6 + scene.random());
    const begs = this.hungry && visitor !== null && visitor.speed < BEG.slow && away < BEG.from;
    const isFree = critter.left <= 0 || doing === 'goes' || doing === 'stands';
    if (begs && isFree && doing !== 'begs')
      critter.begin('begs', BEG.lasts * (0.7 + scene.random() * 0.6));
    if (doing === 'begs' && !begs) critter.begin('stands', 0.5);
    // Whoever is asleep on its feet wakes up when somebody walks into it.
    if (doing === 'rests' && away < 0.7 && body.lie > 0.5) critter.begin('stands', 1);
  }

  #act(critter: Critter): void {
    const { scene, stance } = this;
    const { dt, ground, random, call } = scene;
    const { gait, clock } = critter;
    const { doing } = critter;
    if (doing === 'homes') this.#goHome(critter);
    else if (doing === 'begs') this.#beg(critter);
    else if (doing === 'dashes') {
      stance.wings = 1;
      const arrived = critter.walk(dt, ground, gait.run);
      if (arrived || critter.left <= 0) critter.begin('stands', FRIGHT.calm);
    } else if (doing === 'eats') {
      if (critter.walk(dt, ground, gait.run * 0.85, 0.09)) {
        stance.quick = true;
        stance.bow = Math.abs(Math.sin(clock * 9));
        if (critter.left <= 0) this.#grain.gather(critter, this.flock, scene);
      } else stance.wings = critter.isYoung ? 0.7 : critter.done < 1.2 ? 0.6 : 0;
      critter.speak(dt, this.voiceOf(critter), 3, random, call);
    } else {
      this.idle(critter);
      critter.speak(dt, this.voiceOf(critter), this.hungry ? 11 : 24, random, call);
    }
  }

  /** Round somebody's feet, up on its toes, telling them about it. */
  #beg(critter: Critter): void {
    const { stance, scene } = this;
    const { dt, ground, random, call } = scene;
    const visitor = this.closest(critter);
    if (!visitor || critter.left <= 0) {
      critter.begin('pecks', 5 + random() * 5);
      return;
    }
    const angle = critter.slot * 2.4 + (critter.goer === 'duck' ? 1.2 : 0);
    const ring = BEG.ring + critter.gait.radius;
    critter.track(visitor.x + Math.cos(angle) * ring, visitor.z + Math.sin(angle) * ring);
    const { body, gait } = critter;
    const pace = Math.max(gait.walk * 2, Math.min(visitor.speed * 1.15, gait.run));
    if (critter.walk(dt, ground, pace, 0.2)) {
      body.turn(yawTowards(visitor.x - body.x, visitor.z - body.z), gait.turn * dt);
      // Looks up, pecks at a shoe, looks up again.
      const beat = (critter.clock * 1.3) % 3;
      stance.quick = true;
      stance.bow = beat < 1 ? Math.abs(Math.sin(beat * Math.PI * 2)) * 0.8 : -0.22;
      stance.look = Math.sin(critter.clock * 2.1) * 0.3;
    }
    critter.speak(dt, this.cryOf(critter), 3.2, random, call);
  }

  #turnOfDay(home: boolean): void {
    this.#wasHome = home;
    const { random } = this.scene;
    let turn = 0;
    for (const critter of this.flock) {
      critter.kept = 0;
      critter.delay = home ? 0 : RISES.first + turn * RISES.each + random();
      turn += 1;
    }
  }

  #isGoingIn(critter: Critter): boolean {
    if (critter.doing === 'homes') return critter.done < 9;
    return critter.along > 0 && critter.along < QUEUE;
  }

  /** To the way in; one of them after the other, while the others stand about before it. */
  #goHome(critter: Critter): void {
    const { den, scene, stance } = this;
    const { dt, ground } = scene;
    const { hatch } = den;
    const { gait, body } = critter;
    const speed = gait.walk * (scene.asleep ? 1.6 : 2.1);
    if (!den.guest && critter.distanceTo(hatch) < QUEUE + 0.5) {
      den.guest = critter;
      critter.done = 0;
    }
    if (den.guest === critter) {
      critter.track(hatch.x, hatch.z);
      if (!critter.walk(dt, ground, speed, 0.08) && critter.distanceTo(hatch) > 0.2) return;
      if (!den.isClear(critter, this.flock, 1)) return;
      critter.along = 0.01;
      critter.begin('den', 0);
      return;
    }
    if (critter.distanceTo(hatch) > QUEUE) {
      critter.track(hatch.x, hatch.z);
      critter.walk(dt, ground, speed, QUEUE);
      return;
    }
    body.turn(yawTowards(hatch.x - body.x, hatch.z - body.z), gait.turn * 0.5 * dt);
    stance.look = Math.sin(critter.clock * 1.7) * 0.6;
  }

  /** On the ladder or in the straw: up and in, or down and out. */
  #within(critter: Critter): void {
    const { den, scene, stance, flock } = this;
    const { dt, asleep, home, random, call } = scene;
    const { body, slot, gait } = critter;
    const broods = this.broods(critter);
    critter.kept = scene.driver ? KEPT : Math.max(critter.kept - dt, 0);
    const stays = home || broods || critter.kept > 0;
    if (!stays) critter.delay = Math.max(critter.delay - dt, 0);
    const inwards = stays || critter.delay > 0;
    const deep = den.depth(slot, broods);
    const way = inwards ? 1 : -1;
    const settled = inwards && critter.along >= deep;
    if (!settled && den.isClear(critter, flock, way)) {
      const onLadder = critter.along < den.door;
      critter.along += way * gait.walk * (onLadder ? 0.85 : 1) * dt;
    }
    if (critter.along <= 0) {
      // Down on the ground: it stretches, and there is a new day.
      critter.along = 0;
      critter.begin('shakes', 0.8);
      return;
    }
    critter.along = Math.min(critter.along, deep);
    const { x, y, z } = body;
    const yaw = den.place(body, slot, broods, critter.along, inwards);
    // Told to sit somewhere else in there, it walks over to that.
    const [dx, dy, dz] = [body.x - x, body.y - y, body.z - z];
    const share = Math.min((gait.walk * 2 * dt) / Math.max(Math.hypot(dx, dy, dz), 1e-4), 1);
    [body.x, body.y, body.z] = [x + dx * share, y + dy * share, z + dz * share];
    body.turn(yaw, gait.turn * (settled ? 0.5 : 1) * dt);
    if (!settled) {
      // Up the rungs one by one, with a flap of the wings where it is steep.
      if (critter.along < den.door) stance.wings = this.id === 'chicken' ? 0.3 : 0;
      return;
    }
    stance.lie = 1;
    stance.fluff = broods ? 0.9 : asleep ? 0.8 : 0.35;
    stance.shut = asleep;
    if (asleep) {
      // The bill in the feathers of its back, each on a side of its own.
      stance.look = slot % 2 ? 2.6 : -2.6;
      stance.bow = 0.12;
    } else if (this.wakes(critter)) stance.lie = stance.fluff = 0;
    else {
      stance.look = Math.sin(critter.clock * 0.6 + slot) * 0.8;
      if (broods && critter.clock % 11 < 1.4) stance.bow = 0.35;
      critter.speak(dt, this.voiceOf(critter), 22, random, call);
    }
  }

  /** Down on the ground, and as high up as it is in a flutter. */
  #stand(critter: Critter): void {
    const { body, doing, done } = critter;
    const { dt, ground } = this.scene;
    const flutter =
      doing === 'dashes' && !critter.isYoung && this.id === 'chicken'
        ? Math.max(Math.sin(Math.min(done / 0.8, 1) * Math.PI), 0) * 0.22
        : 0;
    const floor = ground.heightAt(body.x, body.z);
    const goal = floor + flutter;
    body.y = Math.abs(goal - body.y) > 0.6 ? goal : MathUtils.damp(body.y, goal, 16, dt);
    if (body.y < floor - 0.05) body.y = floor - 0.05;
  }
}
