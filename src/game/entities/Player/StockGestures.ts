import { MathUtils } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import type { YardMoment } from '../../pastimes/stock/yardDeeds';
import {
  hugPig,
  leadPig,
  lunge,
  pushIn,
  scratch,
  SPRAWL,
  sprawl,
  tieRope,
  wash,
  WASHING,
} from '../Figure/pigPoses';
import {
  brood,
  carryBucket,
  carryCage,
  drive,
  gather,
  intoCage,
  ladle,
  pourOut,
  strew,
  uncage,
} from '../Figure/stockPoses';
import type { PlayerPose } from './PlayerAnimator';

export type YardDeed = YardMoment['deed'];

/** What somebody has in their hands, and does with them, for the animals behind a house. */
export interface StockActing {
  /** What they are in the middle of, and how far it is, from 0 to 1; null for nothing. */
  readonly deed: YardDeed | null;
  readonly at: number;
  /** How high the straw lies into which they reach. */
  readonly high: number;
  /** On which side of them whoever looks on stands: 1 for the left, -1 for the right. */
  readonly aside: number;
  /** Whether the bamboo cage hangs from their left hand. */
  readonly caged?: boolean;
  readonly carries: 'bucket' | 'empty-bucket' | 'pole' | 'rope' | null;
  /** How tight the rope is: 0 while the pig comes along, 1 once it will not. */
  readonly taut: number;
}

/** How fast a gesture comes, and goes; what one falls into comes at once. */
const DAMPING = 13;
const SUDDEN = 30;
const FULL_STEP = 1.2;
/** One after the other: no pose of flight in between. */
const ABRUPT: ReadonlySet<YardDeed> = new Set<YardDeed>(['lunge', 'sprawl']);

/** The face that goes with each, from so far on. */
const FACES: Readonly<Record<YardDeed, readonly (readonly [from: number, face: ExpressionId])[]>> =
  {
    uncage: [
      [0, 'curious'],
      [0.4, 'happy'],
    ],
    strew: [[0, 'happy']],
    ladle: [[0, 'focused']],
    pour: [
      [0, 'straining'],
      [0.3, 'happy'],
    ],
    gather: [
      [0, 'curious'],
      [0.48, 'proud'],
    ],
    brood: [
      [0, 'focused'],
      [0.5, 'tender'],
    ],
    wash: [
      [0, 'happy'],
      [WASHING.shakes, 'yelping'],
      [0.92, 'laughing'],
    ],
    scratch: [
      [0, 'tender'],
      [0.35, 'laughing'],
    ],
    cage: [
      [0, 'cheeky'],
      [0.4, 'happy'],
    ],
    tie: [[0, 'focused']],
    lunge: [
      [0, 'determined'],
      [0.75, 'yelping'],
    ],
    hold: [[0, 'straining']],
    sprawl: [
      [0, 'yelping'],
      [SPRAWL.looks, 'embarrassed'],
      [SPRAWL.stands, 'laughing'],
    ],
    push: [
      [0, 'straining'],
      [0.78, 'proud'],
    ],
  };

/** What somebody does with their whole body for the animals behind a house. */
export class StockGestures {
  #time = 0;
  #moves = 0;
  /** What they did last, as far as they got with it, and how much of it is to be seen. */
  #deed: YardDeed = 'strew';
  #at = 0;
  #high = 0.5;
  #aside = 1;
  #share = 0;
  /** What they turned to it from, which is still fading out. */
  #before: YardDeed = 'strew';
  #beforeAt = 0;
  #left = 0;
  #cage = 0;
  #bucket = 0;
  #heavy = 0;
  #pole = 0;
  #rope = 0;
  #taut = 0;

  /** What of it shows in the face; null for nothing. */
  get face(): ExpressionId | null {
    if (this.#share > 0.5) {
      let now: ExpressionId = 'focused';
      for (const [from, face] of FACES[this.#deed]) if (this.#at >= from) now = face;
      return now;
    }
    if (this.#rope > 0.5 && this.#taut > 0.4) return 'straining';
    if (this.#pole > 0.5) return 'cheeky';
    return this.#bucket > 0.5 && this.#heavy > 0.5 && this.#moves > 0.2 ? 'straining' : null;
  }

  step(dt: number, acting: StockActing | null, speed: number): void {
    this.#time += dt;
    const to = (from: number, goal: number, damping = DAMPING): number =>
      MathUtils.damp(from, goal, damping, dt);
    const deed = acting?.deed ?? null;
    if (acting && deed !== null) {
      if (deed !== this.#deed) {
        [this.#before, this.#beforeAt, this.#left] = [this.#deed, this.#at, this.#share];
        this.#deed = deed;
        this.#share = 0;
      }
      this.#at = acting.at;
      this.#high = acting.high;
      this.#aside = acting.aside;
    }
    const sudden = ABRUPT.has(this.#deed);
    this.#share = to(this.#share, deed === null ? 0 : 1, sudden ? SUDDEN : DAMPING);
    this.#left = to(this.#left, 0, sudden ? SUDDEN : DAMPING);
    const carries = deed === null ? (acting?.carries ?? null) : null;
    this.#cage = to(this.#cage, deed === null && acting?.caged === true ? 1 : 0);
    const pails = carries === 'bucket' || carries === 'empty-bucket';
    this.#bucket = to(this.#bucket, pails ? 1 : 0);
    if (pails) this.#heavy = to(this.#heavy, carries === 'bucket' ? 1 : 0);
    this.#pole = to(this.#pole, carries === 'pole' ? 1 : 0);
    this.#rope = to(this.#rope, carries === 'rope' ? 1 : 0);
    this.#taut = to(this.#taut, acting?.taut ?? 0, 8);
    this.#moves = to(this.#moves, Math.min(speed / FULL_STEP, 1));
  }

  /** Lays it over a pose; `stride` is how far the legs have swung. */
  pose(pose: PlayerPose, stride: number): void {
    const [time, moves] = [this.#time, this.#moves];
    if (this.#bucket > 1e-3) carryBucket(pose, stride, moves, this.#heavy, this.#bucket);
    if (this.#pole > 1e-3) drive(pose, time, moves, this.#pole);
    if (this.#rope > 1e-3) leadPig(pose, time, this.#taut, this.#rope);
    if (this.#cage > 1e-3) carryCage(pose, stride, moves, this.#cage);
    if (this.#left > 1e-3) this.#act(pose, this.#before, this.#beforeAt, this.#left);
    if (this.#share > 1e-3) this.#act(pose, this.#deed, this.#at, this.#share);
  }

  #act(pose: PlayerPose, deed: YardDeed, at: number, share: number): void {
    const time = this.#time;
    switch (deed) {
      case 'uncage':
        uncage(pose, at, time, share);
        break;
      case 'strew':
        strew(pose, at, share);
        break;
      case 'ladle':
        ladle(pose, at, share);
        break;
      case 'pour':
        pourOut(pose, at, share);
        break;
      case 'gather':
        gather(pose, at, this.#high, this.#aside, share);
        break;
      case 'brood':
        brood(pose, at, this.#high, this.#aside, share);
        break;
      case 'wash':
        wash(pose, at, time, share);
        break;
      case 'scratch':
        scratch(pose, at, time, share);
        break;
      case 'cage':
        intoCage(pose, at, time, share);
        break;
      case 'tie':
        tieRope(pose, at, time, share);
        break;
      case 'lunge':
        lunge(pose, at, share);
        break;
      case 'hold':
        hugPig(pose, time, this.#moves, share);
        break;
      case 'sprawl':
        sprawl(pose, at, share);
        break;
      case 'push':
        pushIn(pose, at, time, share);
        break;
    }
  }
}
