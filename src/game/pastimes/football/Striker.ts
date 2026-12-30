import { MathUtils, Vector3 } from 'three';
import { BOM, NO, otherSide, TEO, type MatchSide } from '../../../../shared/footballMatch';
import { FOOTBALL_CONFIG as CONFIG } from '../../../data/football';
import type { Ball } from './Ball';
import type { Fielder } from './Fielder';
import { homeward, middleOf, sideline, type FootballPlacement } from './FootballField';
import type { GoalFrame } from './GoalFrame';
import { Kid } from './Kid';
import { aimPass } from './kicks';

/** For so long the leg swings. */
export const KICK_TIME = 0.36;
/** He looks so far ahead of a ball that rolls. */
const LEAD = 0.22;
/** This close to where he waits for a pass he calls for it. */
const CALLS = 1.6;
/** Somebody who calls is heard for so long, and gets the ball if they are not next to him. */
const HEARD = 1.2;
const BESIDE = 1.5;

/** What Tèo has to know of the match, and does to the ball. */
export interface StrikersPitch {
  readonly field: FootballPlacement;
  readonly ball: Ball;
  readonly holder: number | null;
  readonly people: readonly Fielder[];
  /** For whom he plays; null while the sides are even without him. */
  readonly teo: MatchSide | null;
  /** Whether he is only shooting at Bờm, for want of anybody to play against. */
  readonly practice: boolean;
  readonly clock: number;
  goalOf(side: MatchSide): GoalFrame;
  send(who: number, velocity: Vector3): void;
  /** Where a pass of his went, or a shot, so fast. */
  seize(): void;
}

/** Tèo: after the ball, off with it to the other goal, and a shot; or he runs free for a pass. */
export class Striker {
  readonly kid: Kid;
  /** Seconds until he may have the ball again; and how long he has pressed whoever has it. */
  rest = 0;
  pressed = 0;
  readonly #random: () => number;
  readonly #shot = new Vector3();
  /** Who has called for the ball, and for how long that still counts. */
  #caller: Fielder | null = null;
  #heard = 0;

  constructor(field: FootballPlacement, random: () => number) {
    this.kid = new Kid(field.x, middleOf(field) - 3, Math.PI);
    this.#random = random;
  }

  /** Somebody calls for the ball. */
  hear(caller: Fielder): void {
    this.#caller = caller;
    this.#heard = HEARD;
  }

  settle(dt: number): void {
    this.rest = Math.max(this.rest - dt, 0);
    this.#heard = Math.max(this.#heard - dt, 0);
    if (this.#heard === 0) this.#caller = null;
    this.kid.calls = false;
  }

  step(dt: number, pitch: StrikersPitch): void {
    const { kid } = this;
    const { ball, holder, practice, teo } = pitch;
    const side = practice ? 1 : teo;
    if (side === null) {
      this.#lookOn(dt, pitch);
      return;
    }
    const { speed, alone } = CONFIG.striker;
    const { x, z } = ball.position;
    const fast = practice ? alone : speed;
    if (holder === TEO) {
      this.#dribble(dt, pitch, side);
      return;
    }
    if (holder === BOM || holder === NO) {
      // Out for the throw, or back to where it will come down.
      const own = pitch.goalOf(side);
      const mine = (holder === BOM) === (side === 1);
      const back = mine ? own.z - own.out * 8 : middleOf(pitch.field) + own.out;
      kid.runTo(pitch.field.x + 1.6, back, fast * 0.8, dt);
      if (kid.speed < 0.3) kid.turnTo(x, z, dt);
      return;
    }
    if (this.rest > 0) {
      kid.speed = MathUtils.damp(kid.speed, 0, 8, dt);
      kid.turnTo(x, z, dt);
      return;
    }
    const mate = holder === null ? undefined : pitch.people.find(({ who }) => who === holder);
    if (mate?.side === side) this.#support(dt, pitch, mate, fast);
    else this.#chase(dt, pitch, fast);
  }

  /** The sides are even: he stands beside the field, and follows the ball with his eyes. */
  #lookOn(dt: number, { field, ball }: StrikersPitch): void {
    const spot = sideline(field);
    if (this.kid.runTo(spot.x, spot.z, CONFIG.striker.speed, dt) < 0.3)
      this.kid.turnTo(ball.position.x, ball.position.z, dt);
  }

  #chase(dt: number, pitch: StrikersPitch, fast: number): void {
    const { kid } = this;
    const { ball, holder } = pitch;
    const { x, y, z } = ball.position;
    const { velocity } = ball;
    const away = kid.runTo(x + velocity.x * LEAD, z + velocity.z * LEAD, fast, dt);
    if (kid.awayFrom(x, z) > CONFIG.touch || y > 1) {
      if (away > 0.1 && holder !== null) this.pressed = 0;
      return;
    }
    // Whoever has it has to be pressed for a while.
    if (holder !== null) {
      this.pressed += dt;
      if (this.pressed < CONFIG.steal.striker) return;
    }
    pitch.seize();
  }

  /** Off with it, round whoever comes at him, and a shot from close by. */
  #dribble(dt: number, pitch: StrikersPitch, side: MatchSide): void {
    const { kid } = this;
    const { practice, people, field } = pitch;
    const { dribble, shoots, alone, crowded } = CONFIG.striker;
    const goal = pitch.goalOf(practice ? 1 : otherSide(side));
    const [dx, dz] = [goal.x - kid.x, goal.z - kid.z];
    if (this.rest <= 0 && this.#answer(pitch, side)) return;
    if (Math.hypot(dx, dz) < shoots && this.rest <= 0) {
      this.#shoot(pitch, goal);
      return;
    }
    let aside = Math.sin(pitch.clock * 1.1) * 1.4;
    let nearest = Infinity;
    for (const person of people) {
      if (person.side === side) continue;
      const near = kid.awayFrom(person.x, person.z);
      const ahead = (person.z - kid.z) * Math.sign(dz) > 0;
      if (near >= Math.min(nearest, 3) || !ahead) continue;
      nearest = near;
      aside = (kid.x < person.x ? -1 : 1) * 2.6;
    }
    if (nearest < crowded && this.rest <= 0 && this.#pass(pitch, side)) return;
    const { halfWidth, x: middle } = field;
    const toX = MathUtils.clamp(goal.x + aside, middle - halfWidth + 0.8, middle + halfWidth - 0.8);
    kid.runTo(toX, kid.z + Math.sign(dz) * 3, practice ? alone * 0.9 : dribble, dt);
  }

  #shoot(pitch: StrikersPitch, goal: GoalFrame): void {
    const { kid } = this;
    const { x, z } = pitch.ball.position;
    const corner = (this.#random() < 0.5 ? -1 : 1) * (0.7 + this.#random() * 1.15);
    const aim = goal.x + corner - x;
    const length = Math.hypot(aim, goal.z - z);
    const hard = CONFIG.striker.power * (pitch.practice ? 0.86 : 1);
    this.#shot.set(
      (aim / length) * hard,
      1.8 + this.#random() * 2.6,
      ((goal.z - z) / length) * hard,
    );
    kid.turnTo(goal.x + corner, goal.z, 1);
    this.#kick(pitch);
  }

  /** To whoever of his side stands free, and no farther back than he does. */
  #pass(pitch: StrikersPitch, side: MatchSide): boolean {
    const { kid } = this;
    const forward = -homeward(side);
    const mate = pitch.people.find(
      (one) =>
        one.side === side &&
        (one.z - kid.z) * forward > -1 &&
        kid.awayFrom(one.x, one.z) > 2.5 &&
        pitch.people.every(
          (other) => other.side === side || Math.hypot(other.x - one.x, other.z - one.z) > 1.6,
        ),
    );
    if (!mate) return false;
    this.#passTo(pitch, mate);
    return true;
  }

  /** One of his own calls: they get it. */
  #answer(pitch: StrikersPitch, side: MatchSide): boolean {
    const caller = this.#caller;
    if (caller?.side !== side || !pitch.people.includes(caller)) return false;
    if (this.kid.awayFrom(caller.x, caller.z) < BESIDE) return false;
    this.#caller = null;
    this.#passTo(pitch, caller);
    return true;
  }

  #passTo(pitch: StrikersPitch, mate: Fielder): void {
    aimPass(pitch.ball.position, mate, this.#shot);
    this.kid.turnTo(mate.x, mate.z, 1);
    this.#kick(pitch);
  }

  #kick(pitch: StrikersPitch): void {
    this.kid.kicking = KICK_TIME;
    this.rest = CONFIG.rest * 1.8;
    pitch.send(TEO, this.#shot);
  }

  /** A mate has the ball: ahead of them, on the free side, with an arm up. Here! */
  #support(dt: number, pitch: StrikersPitch, mate: Fielder, fast: number): void {
    const { kid } = this;
    const { field, ball } = pitch;
    const { ahead, aside } = CONFIG.striker.support;
    const goal = pitch.goalOf(otherSide(mate.side));
    const x = field.x + (mate.x > field.x ? -aside : aside);
    const near = goal.z - goal.out * 3.4;
    const z = mate.z + goal.out * ahead;
    const left = kid.runTo(x, goal.out > 0 ? Math.min(z, near) : Math.max(z, near), fast, dt);
    kid.calls = left < CALLS;
    if (kid.speed < 0.6) kid.turnTo(ball.position.x, ball.position.z, dt);
  }
}
