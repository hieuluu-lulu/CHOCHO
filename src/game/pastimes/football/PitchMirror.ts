import { MathUtils, Vector3 } from 'three';
import { BOM, NO } from '../../../../shared/footballMatch';
import { BOOT_ACTS, KID_DOES, type BootAct, type PitchFrame } from '../../../../shared/pitch';
import { wrapAngle } from '../../../../shared/table';
import { BALL, FOOTBALL_CONFIG as CONFIG } from '../../../data/football';
import type { BallWish, Fielder } from './Fielder';
import { outside } from './FootballField';
import type { Kid } from './Kid';
import { TOO_FAST, type Pitch, type PitchEvent } from './Pitch';
import { KID_FIELDS, type PitchWire } from './PitchTeller';
import { KICK_TIME } from './Striker';

/** For so long the player's own view of the ball stands, if nobody answers. */
const PATIENCE = 0.8;
/** Whoever was too late does not reach for the same ball again at once. */
const DENIED = 0.25;
/** The way there and back is measured this often; on top of it an answer waits for so long. */
const PING = 1;
const WAITS = 0.03;
/** Nobody is thought to be farther off than this, in seconds one way. */
const FARTHEST = 0.3;
/** Longer than this without a word, a child stands still. */
const SILENT = 0.25;
const STEP = 1 / 60;
/** A ball that leaves faster than this was kicked; else it has only come off somebody. */
const KICKED = 3.5;
/** How quickly the children have caught up with where they are, and turned. */
const FOLLOW = 15;
const FASTEST = 7;

/** One of the children as last told, and where that leads. */
interface ToldKid {
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  speed: number;
  does: number;
}

/**
 * For the windows that are told what the ball does: it shows that, as far on as it must have got
 * in the meantime. What their own player does with the ball is shown at once, and stands until the
 * window that works it out has heard of it; then what that says is right.
 */
export class PitchMirror {
  readonly #pitch: Pitch;
  readonly #wire: PitchWire;
  readonly #emit: (event: PitchEvent, who: number | null) => void;
  readonly #kids: ToldKid[] = KID_FIELDS.map(() => ({
    ...{ x: 0, z: 0, vx: 0, vz: 0, facing: 0, speed: 0, does: 0 },
  }));
  readonly #nothing = new Vector3();
  #time = 0;
  /** Seconds one way, as far as is known. */
  #lag = 0.03;
  #number = 0;
  /** What was asked for last and is not answered yet; and what the way is measured by. */
  #claim: { readonly number: number; readonly at: number } | null = null;
  #probe: { readonly number: number; readonly at: number } | null = null;
  #asked = -PING;
  /** The time of the last frame, in the window that has sent it; and how long ago that was. */
  #told: number | null = null;
  #since = 0;
  #isOut = false;

  constructor(
    pitch: Pitch,
    wire: PitchWire,
    emit: (event: PitchEvent, who: number | null) => void,
  ) {
    this.#pitch = pitch;
    this.#wire = wire;
    this.#emit = emit;
  }

  get lag(): number {
    return this.#lag;
  }

  /** Another match, or this window has worked it out itself until now. */
  clear(): void {
    this.#claim = null;
    this.#probe = null;
    this.#told = null;
    this.#isOut = false;
  }

  /** One step. `me` is the player, if they are on the field. */
  step(dt: number, me: Fielder | null): void {
    this.#time += dt;
    this.#since += dt;
    const frame = this.#wire.nextFrame();
    if (frame) this.#adopt(frame, me);
    if (me) this.#act(me);
    this.#pitch.coast(dt);
    this.#pitch.kids.forEach((kid, index) => {
      this.#follow(dt, kid, this.#kids[index]);
    });
    this.#watchLines();
  }

  /** The player asks for a kick, or a pass. */
  want(me: Fielder, wish: BallWish): void {
    me.want(wish);
    this.#fulfil(me);
  }

  /** The player calls for the ball: only whoever moves Tèo can have him listen. */
  call(): void {
    this.#tell('call', this.#nothing);
  }

  /** The player has the ball as soon as they have got to it. */
  #act(me: Fielder): void {
    if (me.wished > 0) this.#fulfil(me);
    const pitch = this.#pitch;
    const { position, speed } = pitch.ball;
    const loose = pitch.holder === null && position.y < 1 && speed <= TOO_FAST;
    const near = Math.hypot(me.x - position.x, me.z - position.z) <= CONFIG.touch;
    if (loose && near && me.rest <= 0 && me.position.y <= 0.7) {
      this.#tell('touch', this.#nothing);
      pitch.take(me.who);
    }
    if (this.#time - this.#asked >= PING) this.#tell('ping', this.#nothing);
  }

  /** And it flies as soon as they kick, if they can. */
  #fulfil(me: Fielder): void {
    const pitch = this.#pitch;
    const flies = pitch.canKick(me) ? pitch.aim(me, me.wish) : null;
    if (!flies) return;
    // Told first: from here on it is on its way.
    this.#tell('kick', flies);
    pitch.send(me.who, flies);
    me.rest = CONFIG.rest;
    me.wished = 0;
  }

  #tell(act: BootAct, velocity: Vector3): void {
    this.#number += 1;
    const { x, y, z } = this.#pitch.ball.position;
    const sent = { number: this.#number, at: this.#time };
    this.#asked = this.#time;
    this.#probe ??= sent;
    if (act === 'touch' || act === 'kick') this.#claim = sent;
    this.#wire.tellBoot({
      ...{ act: BOOT_ACTS.indexOf(act), number: this.#number, x, y, z },
      ...{ vx: velocity.x, vy: velocity.y, vz: velocity.z, lag: this.#lag },
    });
  }

  #adopt({ row, heard }: PitchFrame, me: Fielder | null): void {
    const number = me ? (heard.get(me.who) ?? 0) : 0;
    this.#measure(number);
    this.#noteKids(row);
    this.#told = row.time;
    this.#since = 0;
    const claim = this.#claim;
    if (claim && number < claim.number && this.#time - claim.at < PATIENCE) return;
    this.#claim = null;

    const pitch = this.#pitch;
    const { ball } = pitch;
    const before = { holder: pitch.holder, flight: pitch.flight };
    const holder = row.holder === 0 ? null : row.holder - 1;
    pitch.adopt(holder, row.last === 0 ? null : row.last - 1, row.flight);
    if (holder === null) {
      ball.position.set(row.x, row.y, row.z);
      ball.velocity.set(row.vx, row.vy, row.vz);
      // It has rolled on while this was on its way.
      for (let left = this.#lag; left > 1e-6; left -= STEP) ball.update(Math.min(left, STEP));
    } else if (holder !== before.holder) {
      const body = pitch.bodyOf(holder);
      if (body) {
        const [ahead] = CONFIG.ahead;
        ball.put(body.x - Math.sin(body.facing) * ahead, body.z - Math.cos(body.facing) * ahead);
      }
    }
    if (me?.who === before.holder && holder !== me.who)
      me.rest = Math.max(me.rest, claim ? DENIED : CONFIG.rest);
    if (row.flight !== before.flight) this.#sound(before.holder, me);
  }

  /** What others have done with the ball can be heard: who has it now, or has kicked it. */
  #sound(before: number | null, me: Fielder | null): void {
    const { holder, last, ball } = this.#pitch;
    if (holder === BOM || holder === NO) {
      if (holder !== before) this.#emit('save', holder);
    } else if (holder !== null) {
      if (holder !== before) this.#emit('touch', holder);
    } else if (last !== me?.who) this.#emit(ball.speed > KICKED ? 'kick' : 'touch', last);
  }

  /** How long it takes there and back, by the first answer to what was sent. */
  #measure(number: number): void {
    const probe = this.#probe;
    if (!probe) return;
    if (number < probe.number) {
      // Nobody has heard it: another window has the ball by now.
      if (this.#time - probe.at > PATIENCE) this.#probe = null;
      return;
    }
    this.#probe = null;
    const oneWay = Math.max(this.#time - probe.at - WAITS, 0) / 2;
    this.#lag += (Math.min(oneWay, FARTHEST) - this.#lag) * 0.4;
  }

  #noteKids(row: PitchFrame['row']): void {
    const pause = this.#told === null ? 0 : row.time - this.#told;
    KID_FIELDS.forEach((fields, index) => {
      const kid = this.#kids[index];
      if (!kid) return;
      const [x, z] = [row[fields.x], row[fields.z]];
      const way = (from: number, to: number): number =>
        pause > 1e-3 && pause < SILENT
          ? MathUtils.clamp((to - from) / pause, -FASTEST, FASTEST)
          : 0;
      // From where they were told to be then, not from where they were thought to have got to.
      const [vx, vz] = [way(this.#was(index, 0), x), way(this.#was(index, 1), z)];
      this.#before[index * 2] = x;
      this.#before[index * 2 + 1] = z;
      Object.assign(kid, { x: x + vx * this.#lag, z: z + vz * this.#lag, vx, vz });
      const kicks = (kid.does & KID_DOES.kicks) === 0 && (row[fields.does] & KID_DOES.kicks) !== 0;
      [kid.facing, kid.speed, kid.does] = [row[fields.facing], row[fields.speed], row[fields.does]];
      const body = this.#pitch.kids[index];
      if (kicks && body) body.kicking = KICK_TIME;
    });
  }

  /** Where each of the children was in the last frame: x and z, one after the other. */
  readonly #before: number[] = KID_FIELDS.flatMap(() => [0, 0]);
  #was(index: number, axis: 0 | 1): number {
    return this.#before[index * 2 + axis] ?? 0;
  }

  #follow(dt: number, kid: Kid, told: ToldKid | undefined): void {
    if (!told || this.#told === null) return;
    const goes = this.#since < SILENT;
    if (goes) {
      told.x += told.vx * dt;
      told.z += told.vz * dt;
    }
    const share = 1 - Math.exp(-FOLLOW * dt);
    kid.x += (told.x - kid.x) * share;
    kid.z += (told.z - kid.z) * share;
    kid.facing += wrapAngle(told.facing - kid.facing) * share;
    kid.speed = goes ? told.speed : 0;
    const { left, right, calls } = KID_DOES;
    kid.leaning = (told.does & left) !== 0 ? -1 : (told.does & right) !== 0 ? 1 : 0;
    kid.calls = (told.does & calls) !== 0;
  }

  #watchLines(): void {
    const { field, ball, holder, last } = this.#pitch;
    const isOut = holder === null && outside(field, ball.position) > BALL.radius;
    if (isOut && !this.#isOut) this.#emit('out', last);
    this.#isOut = isOut;
  }
}
