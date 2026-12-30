import { MathUtils, Vector3 } from 'three';
import {
  BOM,
  isFieldKid,
  MATCH_SIDES,
  NO,
  otherSide,
  TEO,
  type MatchSide,
} from '../../../../shared/footballMatch';
import { BALL, FOOTBALL_CONFIG as CONFIG } from '../../../data/football';
import type { Spot } from '../../navigation/Spot';
import { Ball, type Bystander } from './Ball';
import type { BallWish, Fielder } from './Fielder';
import { kickOffPlace, middleOf, type FootballPlacement } from './FootballField';
import { GoalFrame } from './GoalFrame';
import { Keeper } from './Keeper';
import type { Kid } from './Kid';
import { aimKick, aimPass, mateAhead, type Mate } from './kicks';
import { Striker, type StrikersPitch } from './Striker';

/** Behind a goal line the ball may get this far: behind the goal, but not onto the path. */
const BEHIND = 2.2;
/** Faster than this nobody brings a ball under control: it bounces off them. */
export const TOO_FAST = 7.5;
/** Tèo begins his practice so far north of the middle. */
const PRACTICE = 3.4;
/** The longest step in which it is worked out where a ball has got to in the meantime. */
const STEP = 1 / 60;

/**
 * What happens to the ball: somebody has it, or it has come off them; it is kicked; it has met a
 * post or a keeper's hands; or it has left the field.
 */
export type PitchEvent = 'touch' | 'kick' | 'post' | 'save' | 'out';

/** The last ball in a net: how many there have been, which goal, where and how hard. */
export interface NetHit {
  readonly count: number;
  readonly goal: 0 | 1;
  readonly x: number;
  readonly y: number;
  readonly hard: number;
}

/**
 * The football field with whoever is on it, however many a side: who has the ball, how it is led,
 * taken off somebody, kicked, passed, held by the keepers and brought back in. When a match begins,
 * what the score is and when it is over others decide. The reds have the southern goal, which Nô
 * keeps, and the blues the northern one, which Bờm keeps.
 */
export class Pitch implements StrikersPitch {
  readonly field: FootballPlacement;
  readonly ball: Ball;
  readonly striker: Striker;
  /** Bờm in the northern goal, and Nô in the southern. */
  readonly keepers: readonly [Keeper, Keeper];
  /** Tèo, Bờm and Nô. */
  readonly kids: readonly [Kid, Kid, Kid];
  /** Everybody else who plays. */
  people: readonly Fielder[] = [];
  teo: MatchSide | null = 1;
  practice = true;
  clock = 0;
  readonly #random: () => number;
  readonly #emit: (event: PitchEvent, who: number | null) => void;
  #holder: number | null = null;
  #last: number | null = null;
  #flight = 0;
  /** Seconds the ball has been off the field, and until a keeper throws it out. */
  #gone = 0;
  #keeps = 0;
  #scored: MatchSide | null = null;
  readonly #hit = { count: 0, goal: 0 as 0 | 1, x: 0, y: 0, hard: 0 };
  readonly #kick = new Vector3();

  constructor(
    field: FootballPlacement,
    animals: readonly Bystander[],
    random: () => number,
    emit: (event: PitchEvent, who: number | null) => void,
  ) {
    const { x, north, south } = field;
    const goals = [new GoalFrame(x, north, -1), new GoalFrame(x, south, 1)] as const;
    this.field = field;
    this.#random = random;
    this.#emit = emit;
    this.ball = new Ball(goals, animals);
    this.keepers = [new Keeper(goals[0], random), new Keeper(goals[1], random)];
    this.striker = new Striker(field, random);
    this.kids = [this.striker.kid, this.keepers[0].kid, this.keepers[1].kid];
  }

  /** Who has the ball, by their number; null for nobody. */
  get holder(): number | null {
    return this.#holder;
  }

  /** Who has kicked it, or lost it, last. */
  get last(): number | null {
    return this.#last;
  }

  /** Goes up whenever somebody else has it, or it is kicked. */
  get flight(): number {
    return this.#flight;
  }

  get hit(): NetHit {
    return this.#hit;
  }

  /** The goal that a side has to keep the ball out of. */
  goalOf(side: MatchSide): GoalFrame {
    return this.keepers[side === 1 ? 0 : 1].goal;
  }

  sideOf(who: number | null): MatchSide | null {
    if (who === BOM) return 1;
    if (who === NO) return 0;
    if (who === TEO) return this.practice ? 1 : this.teo;
    return this.people.find((person) => person.who === who)?.side ?? null;
  }

  /** Which side has just scored; null for none. Asked once for every goal. */
  takeGoal(): MatchSide | null {
    const scored = this.#scored;
    this.#scored = null;
    return scored;
  }

  /** Somebody else has the ball from now on, or nobody. */
  give(who: number | null): void {
    if (who === this.#holder) return;
    if (this.#holder !== null) this.#last = this.#holder;
    this.#holder = who;
    this.#flight += 1;
    this.striker.pressed = 0;
    for (const person of this.people) person.pressed = 0;
  }

  /** Somebody has got to a ball that nobody had. */
  take(who: number): void {
    this.give(who);
    this.#emit('touch', who);
  }

  /** As another window has told it: who has the ball, who had it, and in which flight it is. */
  adopt(holder: number | null, last: number | null, flight: number): void {
    [this.#holder, this.#last, this.#flight] = [holder, last, flight];
  }

  /** A keeper has the ball in their arms, and throws it out in a moment. */
  giveKeeper(who: typeof BOM | typeof NO): void {
    this.give(who);
    this.#keeps = CONFIG.keeper.keep;
  }

  /** Time passes for whoever has to wait for something. */
  settle(dt: number): void {
    this.clock += dt;
    this.striker.settle(dt);
    for (const person of this.people) person.settle(dt);
    for (const kid of this.kids) kid.settle(dt);
  }

  /** Before the kick-off: the ball in the middle, and the children to their places. */
  lineUp(dt: number): void {
    const [x, middle] = [this.field.x, middleOf(this.field)];
    this.ball.put(x, middle);
    if (this.teo === null) this.striker.step(dt, this);
    else {
      const { kid } = this.striker;
      const place = this.placeOf(0);
      if (kid.runTo(place.x, place.z, CONFIG.striker.speed, dt) < 0.3) kid.turnTo(x, middle, dt);
    }
    for (const keeper of this.keepers) keeper.update(dt, this.ball, false);
  }

  /** The ball goes to the middle, and nobody has it. */
  kickOff(): void {
    this.clear();
    this.ball.put(this.field.x, middleOf(this.field));
  }

  /** Whistled: Tèo needs a moment to get going. */
  start(): void {
    this.striker.rest = 0.4;
  }

  clear(): void {
    this.give(null);
    this.#gone = 0;
    this.#scored = null;
    this.striker.rest = 0;
    this.striker.pressed = 0;
    for (const person of this.people) [person.rest, person.wished] = [0, 0];
  }

  /** Where Tèo, Bờm or Nô begins; Tèo behind all of his side who are people. */
  placeOf(index: number): Spot {
    const keeper = this.keepers[index - 1];
    if (keeper) return keeper.place;
    const { field, practice } = this;
    if (practice) return { x: field.x, z: middleOf(field) - PRACTICE };
    const side = this.teo ?? 1;
    return kickOffPlace(field, side, this.people.filter((person) => person.side === side).length);
  }

  /** One step with the ball in play. */
  play(dt: number): void {
    this.#contest(dt);
    for (const person of this.people) if (person.wished > 0) this.#fulfil(person);
    this.striker.step(dt, this);
    this.#runKeepers(dt);
    const holder = this.#holder;
    const body = this.bodyOf(holder);
    if (body) this.#lead(dt, body);
    else if (holder !== null && !isFieldKid(holder)) this.give(null);
    this.#fly(dt);
  }

  /**
   * One step for a window that only shows what another one has worked out: the ball goes on, but
   * nobody gets to it, and nothing counts.
   */
  coast(dt: number): void {
    const body = this.bodyOf(this.#holder);
    if (body) this.#lead(dt, body);
    if (this.#isHeld) {
      this.#carry();
      return;
    }
    const fast = this.ball.speed;
    const met = this.ball.update(dt);
    if (met === 'post') this.#emit('post', null);
    if (met === 'net') this.#shakeNet(fast);
  }

  /** Whoever runs with the ball at their feet; null for a keeper, and for nobody. */
  bodyOf(who: number | null): Mate | null {
    if (who === TEO) return this.striker.kid;
    return this.people.find((person) => person.who === who) ?? null;
  }

  /** The ball goes on by itself, after a goal: nobody is after it any more. */
  roll(dt: number): void {
    this.ball.update(dt);
    for (const kid of this.kids) kid.speed = 0;
  }

  /** Somebody asks for a kick, or a pass, which still counts if the ball comes a moment later. */
  want(person: Fielder, wish: BallWish): void {
    person.want(wish);
    this.#fulfil(person);
  }

  /** Whether somebody has the ball, or can reach it with a foot. */
  canKick(person: Fielder): boolean {
    if (this.#holder === person.who) return true;
    const { x, y, z } = this.ball.position;
    const away = Math.hypot(person.x - x, person.z - z);
    if (this.#holder !== null || away >= CONFIG.touch * 1.5 || y >= 1.1) return false;
    return person.rest <= CONFIG.rest * 0.6;
  }

  /** The ball flies off from somebody's foot. */
  send(who: number, velocity: Vector3): void {
    this.give(null);
    this.#flight += 1;
    this.#last = who;
    this.ball.kick(velocity.x, velocity.y, velocity.z);
    this.#emit('kick', who);
  }

  /** Tèo has got to the ball: it is his, if it is not too fast. */
  seize(): void {
    const { kid } = this.striker;
    if (this.#holder === null) {
      if (this.ball.speed > TOO_FAST) this.#block(kid, TEO);
      else this.give(TEO);
      return;
    }
    const robbed = this.people.find(({ who }) => who === this.#holder);
    this.give(TEO);
    if (robbed) robbed.rest = CONFIG.rest;
    this.#emit('touch', TEO);
  }

  /**
   * Somebody has done this with the ball in their own window, `ago` seconds ago: it is where it has
   * got to since then.
   */
  overtake(ago: number): void {
    for (let left = ago; left > 1e-6 && this.#scored === null; left -= STEP) {
      const dt = Math.min(left, STEP);
      this.#runKeepers(dt);
      this.#fly(dt);
    }
  }

  /** The ball stays just ahead of whoever runs with it. */
  #lead(dt: number, { x, z, facing, speed }: Mate): void {
    const { position, velocity } = this.ball;
    const [dx, dz] = [-Math.sin(facing), -Math.cos(facing)];
    const ahead = MathUtils.lerp(CONFIG.ahead[0], CONFIG.ahead[1], Math.min(speed / 6, 1));
    // Tapped forward with every step, it runs a little away and is caught up with again.
    const tap = 1 + Math.sin(this.clock * 9) * 0.12 * Math.min(speed, 1);
    const [toX, toZ] = [x + dx * ahead * tap - position.x, z + dz * ahead * tap - position.z];
    velocity.x = MathUtils.damp(velocity.x, dx * speed + toX * 9, 16, dt);
    velocity.z = MathUtils.damp(velocity.z, dz * speed + toZ * 9, 16, dt);
  }

  #shakeNet(hard: number): void {
    const { position } = this.ball;
    const hit = this.#hit;
    hit.count += 1;
    hit.goal = position.z < middleOf(this.field) ? 0 : 1;
    [hit.x, hit.y, hit.hard] = [position.x - this.field.x, position.y, hard];
  }

  /** What a shot or a pass of theirs would do to the ball now; null if there is nobody to pass to. */
  aim(person: Fielder, wish: BallWish): Vector3 | null {
    const { position } = this.ball;
    if (wish === 'kick') {
      const goal = this.goalOf(otherSide(person.side));
      return aimKick(goal, position, person.facing, person.speed, this.#random(), this.#kick);
    }
    const mate = mateAhead(this.#matesOf(person.side, person), position, person.facing);
    return mate && aimPass(position, mate, this.#kick);
  }

  /** Those of a side who can be passed to, but for one of them: people, Tèo, and the keeper. */
  #matesOf(side: MatchSide, but: Fielder): readonly Mate[] {
    const mates: Mate[] = this.people.filter((one) => one.side === side && one !== but);
    if (this.sideOf(TEO) === side) mates.push(this.striker.kid);
    mates.push(this.keepers[side === 1 ? 0 : 1].kid);
    return mates;
  }

  #fulfil(person: Fielder): void {
    if (!this.canKick(person)) return;
    const flies = this.aim(person, person.wish);
    if (!flies) return;
    this.send(person.who, flies);
    person.rest = CONFIG.rest;
    person.wished = 0;
  }

  /** Who has the ball: whoever gets to it, or presses long enough whoever of the others has it. */
  #contest(dt: number): void {
    const holder = this.#holder;
    const { x, y, z } = this.ball.position;
    const has = this.people.find(({ who }) => who === holder);
    if (has && Math.hypot(has.x - x, has.z - z) > CONFIG.lose) {
      this.give(null);
      return;
    }
    if (y >= 1 || this.#isHeld) return;
    const side = this.sideOf(holder);
    let [next, nearest]: [Fielder | null, number] = [null, CONFIG.touch];
    for (const person of this.people) {
      if (person === has || person.side === side || person.rest > 0) continue;
      const away = Math.hypot(person.x - x, person.z - z);
      if (person.position.y > 0.7 || away > nearest) continue;
      [next, nearest] = [person, away];
    }
    if (!next) return;
    if (holder === null) this.#reach(next);
    else this.#press(dt, next, has ?? null);
  }

  #reach(person: Fielder): void {
    if (this.ball.speed > TOO_FAST) {
      this.#block(person.position, person.who);
      return;
    }
    // Their own window knows better, and says so.
    if (!person.distant) this.take(person.who);
  }

  #press(dt: number, person: Fielder, has: Fielder | null): void {
    person.pressed += dt;
    if (person.pressed < (has ? CONFIG.steal.person : CONFIG.steal.player)) return;
    if (has) has.rest = CONFIG.rest;
    else {
      this.striker.rest = CONFIG.rest * 1.6;
      this.striker.kid.speed *= 0.3;
    }
    this.take(person.who);
  }

  /** The ball comes off somebody's body. */
  #block({ x, z }: Spot, who: number): void {
    const { position, velocity } = this.ball;
    const [dx, dz] = [position.x - x, position.z - z];
    const away = Math.max(Math.hypot(dx, dz), 1e-6);
    const into = (velocity.x * dx + velocity.z * dz) / away;
    if (into >= 0) return;
    velocity.x = (velocity.x - (dx / away) * into * 2) * BALL.block;
    velocity.z = (velocity.z - (dz / away) * into * 2) * BALL.block;
    this.#flight += 1;
    this.#emit('touch', who);
  }

  #runKeepers(dt: number): void {
    this.#keeps = Math.max(this.#keeps - dt, 0);
    for (const side of [1, 0] as const) {
      const who = side === 1 ? BOM : NO;
      const keeper = this.keepers[side === 1 ? 0 : 1];
      const holds = this.#holder === who;
      keeper.update(dt, this.ball, this.#holder === null);
      if (holds) {
        if (this.#keeps <= 0) this.#throwOut(keeper, who, side);
        continue;
      }
      if (this.#isHeld || !keeper.reaches(this.ball)) continue;
      // Whoever plays on this keeper's side is not robbed of the ball.
      if (this.#holder !== null && this.sideOf(this.#holder) === side) continue;
      const robbed = this.people.find((person) => person.who === this.#holder);
      if (robbed) robbed.rest = CONFIG.rest;
      if (this.ball.speed > CONFIG.keeper.hold) {
        this.give(null);
        this.#flight += 1;
        keeper.punch(this.ball);
      } else {
        for (const person of this.people)
          if (person.side !== side) person.rest = Math.max(person.rest, CONFIG.rest);
        this.giveKeeper(who);
      }
      this.#emit('save', who);
    }
  }

  /** To whoever of the side is nearest, but not to somebody who stands right in front. */
  #throwOut(keeper: Keeper, who: number, side: MatchSide): void {
    const { kid } = keeper;
    const mates: Spot[] = this.people.filter((person) => person.side === side);
    if (this.sideOf(TEO) === side) mates.push(this.striker.kid);
    let spot: Spot = { x: this.field.x + 1.6, z: middleOf(this.field) - (side === 1 ? 3 : 0) };
    let nearest = Infinity;
    for (const mate of mates) {
      const away = kid.awayFrom(mate.x, mate.z);
      if (away <= 2.5 || away >= nearest) continue;
      [spot, nearest] = [mate, away];
    }
    kid.turnTo(spot.x, spot.z, 1);
    this.give(null);
    this.#last = who;
    keeper.throwTo(this.ball, spot.x, spot.z);
  }

  /** Whether one of the keepers has the ball in their arms. */
  get #isHeld(): boolean {
    return this.#holder === BOM || this.#holder === NO;
  }

  #carry(): void {
    this.keepers[this.#holder === BOM ? 0 : 1].carry(this.ball);
  }

  /** The ball, wherever it is: in a keeper's arms, or on its way across the field. */
  #fly(dt: number): void {
    if (this.#isHeld) {
      this.#carry();
      return;
    }
    const { ball } = this;
    const fast = ball.speed;
    const met = ball.update(dt);
    if (met === 'post') this.#emit('post', null);
    const side = MATCH_SIDES.find((one) => this.goalOf(one).holds(ball.position));
    if (met === 'net' || side !== undefined) this.#shakeNet(fast);
    if (side === undefined) this.#watchLines(dt);
    else {
      this.give(null);
      this.#scored = otherSide(side);
    }
  }

  /** A ball that left the field comes back in from where it went out. */
  #watchLines(dt: number): void {
    const { position, velocity } = this.ball;
    const { x, north, south, halfWidth } = this.field;
    const wide = Math.abs(position.x - x) - halfWidth - BALL.radius;
    const behindNorth = north - position.z - BALL.radius;
    const behindSouth = position.z - south - BALL.radius;
    if (Math.max(wide, behindNorth, behindSouth) <= 0) {
      this.#gone = 0;
      return;
    }
    this.give(null);
    // The long grass holds it before it gets to the path.
    const side = halfWidth + CONFIG.beyond;
    const clamped = MathUtils.clamp(position.x, x - side, x + side);
    if (clamped !== position.x) velocity.x = 0;
    position.x = clamped;
    const along = MathUtils.clamp(position.z, north - BEHIND, south + BEHIND);
    if (along !== position.z) velocity.z = 0;
    position.z = along;
    if (this.#gone === 0) this.#emit('out', this.#last);
    this.#gone += dt;
    if (this.#gone < CONFIG.out) return;
    this.#gone = 0;
    if (behindNorth > 0 || behindSouth > 0) {
      this.giveKeeper(behindNorth > 0 ? BOM : NO);
      return;
    }
    this.#flight += 1;
    this.ball.put(
      x + Math.sign(position.x - x) * (halfWidth - 0.3),
      MathUtils.clamp(position.z, north + 1.5, south - 1.5),
    );
  }
}
