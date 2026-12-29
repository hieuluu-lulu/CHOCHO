import { FOOTBALL_CONFIG } from '../../../data/football';
import type { Spot } from '../../navigation/Spot';
import type { Bounds } from '../../physics/CollisionWorld';
import { Homegoers, type Drenchable, type Heavens, type WaysHome } from '../group/Homegoers';
import type { Ball } from './Ball';
import { BodyHome } from '../group/BodyHome';
import type { Kid } from './Kid';

/** Tells the children of the field from those of other games: it says who lives where. */
const HOMES = 4101;
/** This close to the ball Tèo stoops for it; it comes up with his hands, and then he is off. */
const PICK = { reach: 0.55, up: 0.32, done: 0.8 } as const;
/** The ball in his arms: so far before him, and above the ground. */
const HUG = { ahead: 0.27, height: 0.7 } as const;
const ROOM = 0.6;

export interface FootballNightSources {
  readonly ball: Ball;
  /** Tèo first. */
  readonly kids: readonly Kid[];
  /** The field without its goals: nobody runs into a net after the ball. */
  readonly field: Bounds;
  readonly hush: Heavens;
  /** How they get home; null where no way is laid out. */
  readonly ways: WaysHome | null;
  /** Where one of them stands when they come to play. */
  readonly placeOf: (index: number) => Spot;
  /** One of them is there again in the morning. */
  readonly onBack: (index: number) => void;
}

/**
 * How the children leave the field when it gets dark: Tèo runs after the ball and picks it up, the
 * others wait until he has it, and each walks home on a way of their own. In the morning they are
 * back, and so is the ball.
 */
export class FootballNight {
  readonly #sources: FootballNightSources;
  readonly #people: readonly BodyHome[];
  readonly #homegoers: Homegoers;
  /** Seconds since Tèo has bent down for the ball; 0 before he does. */
  #picking = 0;

  constructor(sources: FootballNightSources) {
    this.#sources = sources;
    const { kids, hush, ways } = sources;
    this.#people = kids.map(
      (body, index) =>
        new BodyHome(body, {
          home: () => sources.placeOf(index),
          prepare: (dt) => (index === 0 ? this.#fetch(dt) : this.#wait(body, dt)),
          back: () => {
            if (index === 0) this.#picking = 0;
            sources.onBack(index);
          },
          // From under a roof they walk back onto the field, and Tèo lets the ball drop.
          settle: () => {
            if (index === 0) this.#picking = 0;
          },
        }),
    );
    this.#homegoers = new Homegoers(this.#people, hush, ways, HOMES);
  }

  /** Whether anybody has left the field. */
  get left(): boolean {
    return this.#homegoers.left;
  }

  /** Whether Tèo stoops for the ball, or has it in his arms; and how much of a hug that is yet. */
  get picks(): boolean {
    return this.#picking > 0;
  }

  get hug(): number {
    const { up, done } = PICK;
    return Math.min(Math.max((this.#picking - up) / (done - up), 0), 1);
  }

  /** Whether one of them is behind their door, and whether they are on the way there. */
  isGone(index: number): boolean {
    return this.#homegoers.isGone(index);
  }

  isLeaving(index: number): boolean {
    return this.#homegoers.isLeaving(index);
  }

  /** What a storm has them do. */
  get drenched(): Drenchable {
    return this.#homegoers;
  }

  /** One step; `late` once it is too dark to see the ball. */
  step(dt: number, late: boolean): void {
    const { ball } = this.#sources;
    if (late && this.#picking <= PICK.up) ball.update(dt);
    this.#homegoers.step(dt, late);
    this.#people.forEach((person, index) => {
      if (this.isLeaving(index)) person.step(dt);
    });
    if (this.#picking > PICK.up) this.#carry(dt);
  }

  #fetch(dt: number): boolean {
    const [teo, ...others] = this.#sources.kids;
    if (!teo) return true;
    if (this.#picking > 0) {
      teo.speed = 0;
      this.#picking += dt;
      return this.#picking >= PICK.done;
    }
    const { ball, field } = this.#sources;
    const x = Math.min(Math.max(ball.position.x, field.minX), field.maxX);
    const z = Math.min(Math.max(ball.position.z, field.minZ), field.maxZ);
    const away = teo.runTo(x, z, FOOTBALL_CONFIG.striker.speed, dt);
    for (const other of others) teo.giveRoom(other.x, other.z, ROOM);
    if (away < PICK.reach) this.#picking = dt;
    return false;
  }

  /** The others look on until he has it; when it storms they are off without him. */
  #wait(kid: Kid, dt: number): boolean {
    if (this.#sources.hush.storm) return true;
    const [teo] = this.#sources.kids;
    kid.speed = 0;
    if (teo) kid.turnTo(teo.x, teo.z, dt);
    return this.#picking >= PICK.done;
  }

  #carry(dt: number): void {
    const [teo] = this.#sources.kids;
    if (!teo) return;
    const { ball } = this.#sources;
    const { position } = ball;
    const share = this.#picking < PICK.done ? 1 - Math.exp(-14 * dt) : 1;
    const towards = (from: number, to: number): number => from + (to - from) * share;
    ball.put(
      towards(position.x, teo.x - Math.sin(teo.facing) * HUG.ahead),
      towards(position.z, teo.z - Math.cos(teo.facing) * HUG.ahead),
      towards(position.y, HUG.height),
    );
  }
}
