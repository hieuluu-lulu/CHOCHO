import { MathUtils } from 'three';
import {
  BOAT_SEATS,
  RACE_RULES,
  RACE_SIDES,
  rowerAt,
  type RaceSide,
} from '../../../../shared/boatRace';
import { RACE_BOAT, RACE_CONFIG as CONFIG, seatAt } from '../../../data/race';
import type { Spot } from '../../navigation/Spot';
import type { Homegoer } from '../group/Homegoers';
import type { Stand } from '../group/Stand';
import { Walker } from '../group/Walker';
import { stepTo, wayAboard, wayAshore, type Inside } from './Boarding';
import type { RacePlace } from './RacePlace';

/** At the paddles, at the drum, and at the steering oar. */
export type RaceTask = 'rows' | 'calls' | 'steers';

/** Everybody walks to the boat and back without any hurry, unless the drum waits for them. */
const STROLL = 1.9;
const HURRY = 3.6;

/**
 * One of the village in a boat. They sit there while they wait for a race, get up when somebody
 * else is to have their seat, and go ashore along the pier; and over its side they go only while
 * the boat lies there.
 */
export class RaceHand {
  readonly side: RaceSide;
  readonly task: RaceTask;
  /** Which seat is theirs; null for whoever beats the drum or steers. */
  readonly seat: number | null;
  /** Where they have their place in the boat. */
  readonly inside: Inside;
  /** While they are ashore, or on the pier. */
  readonly walker: Walker<never>;
  /** From 0, on the pier, to 1, in their place in the boat. */
  aboard = 1;
  previousAboard = 1;
  readonly #place: RacePlace;
  readonly #step: Spot;
  /** Whether they are on their way over the side, and to which. */
  #crosses: 'in' | 'out' | null = null;
  #comes = false;
  /** It is time to go home, or to get out of the rain. */
  #leaves = false;
  #pace = STROLL;

  constructor(place: RacePlace, side: RaceSide, task: RaceTask, index: number) {
    this.#place = place;
    this.side = side;
    this.task = task;
    const { caller, helm } = RACE_BOAT;
    this.seat = task === 'rows' ? index : null;
    this.inside = task === 'rows' ? seatAt(index) : { x: 0, z: task === 'calls' ? caller : helm };
    this.#step = stepTo(place, side, this.inside);
    const at = task === 'rows' ? index : BOAT_SEATS + (task === 'calls' ? 0 : 1);
    const { ashore } = place.lanes[side];
    const home: Stand = ashore[at] ?? { ...place.meeting, yaw: 0 };
    const who = task === 'rows' ? rowerAt(side, index) : rowerAt(1, BOAT_SEATS + side * 2 + at);
    this.walker = new Walker<never>(who, home);
    this.walker.put({ ...this.#step, yaw: Math.PI / 2 }, 'idle');
  }

  /** Whether they are in their place, and not on their way over the side. */
  get seated(): boolean {
    return this.aboard >= 1;
  }

  get crossing(): boolean {
    return this.#crosses !== null;
  }

  /** On the pier, on the way there, or on the bank. */
  get afoot(): boolean {
    return this.aboard <= 0;
  }

  /** `wanted`: there is a place for them in the boat, which lies at the pier while it is `moored`. */
  step(dt: number, wanted: boolean, moored: boolean, hurry: boolean): void {
    this.previousAboard = this.aboard;
    const { walker } = this;
    this.#pace = hurry ? HURRY : STROLL;
    const stays = wanted && !this.#leaves;
    if (this.#crosses) {
      const way = this.#crosses === 'in' ? 1 : -1;
      this.aboard = MathUtils.clamp(this.aboard + (way * dt) / CONFIG.hop, 0, 1);
      walker.body.remember();
      if (this.aboard > 0 && this.aboard < 1) return;
      const out = this.#crosses === 'out';
      this.#crosses = null;
      if (out) this.#goAshore();
      return;
    }
    if (this.seated) {
      walker.body.remember();
      if (!stays && moored) this.#crosses = 'out';
      return;
    }
    walker.step(dt);
    if (stays && moored) {
      const there = walker.body.awayFrom(this.#step.x, this.#step.z) < 0.12;
      if (there) [this.#crosses, this.#comes] = ['in', false];
      else if (!this.#comes || walker.mood === 'idle') {
        this.#comes = true;
        const way = wayAboard(this.#place, walker.body, this.#step);
        walker.go(way, { ...this.#step, yaw: Math.PI / 2 }, 'idle', this.#pace);
      }
    } else if (this.#comes) this.#goAshore();
  }

  /** The rain is over before they had left, or it was no more than a cloud: they stay. */
  stay(): void {
    this.#leaves = false;
  }

  /** In the boat again, all at once: nobody has seen it. */
  settle(): void {
    [this.aboard, this.previousAboard, this.#crosses] = [1, 1, null];
    this.#comes = this.#leaves = false;
    this.walker.put({ ...this.#step, yaw: Math.PI / 2 }, 'idle');
  }

  /** As somebody who goes home in the evening: first out of the boat, and off the pier. */
  goesHome(): Homegoer {
    const { walker } = this;
    const { home } = walker;
    return {
      body: walker.body,
      home,
      getReady: () => {
        this.#leaves = true;
        return this.afoot && walker.mood === 'idle' && walker.body.awayFrom(home.x, home.z) < 0.4;
      },
      setOut: (way, pace, yaw = walker.body.facing) => {
        walker.go(way, { ...(way.at(-1) ?? walker.body), yaw }, 'idle', pace);
      },
      get arrived() {
        return walker.mood === 'idle';
      },
      comeBack: () => {
        this.settle();
      },
      settle: () => {
        this.#comes = this.#leaves = false;
      },
    };
  }

  #goAshore(): void {
    this.#comes = false;
    const { walker } = this;
    const { home } = walker;
    walker.go(wayAshore(this.#place, walker.body, home), home, 'idle', this.#pace);
  }
}

/** Both crews, boat by boat: eight at the paddles, one at the drum and one at the oar. */
export function createHands(place: RacePlace): readonly RaceHand[] {
  return RACE_SIDES.flatMap((side) => [
    ...Array.from({ length: BOAT_SEATS }, (_, seat) => new RaceHand(place, side, 'rows', seat)),
    new RaceHand(place, side, 'calls', 0),
    new RaceHand(place, side, 'steers', 0),
  ]);
}

/** So long before the race the boats leave the pier, whoever is not on board. */
export const LEAVES_WITH = RACE_RULES.ready - 2.2;
