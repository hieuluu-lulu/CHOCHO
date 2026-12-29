import { MathUtils } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import type { Cycling } from '../../entities/Figure/saddlePoses';

/** How the race stands for whoever is asked how they sit in the saddle. */
export interface OnTheWay {
  /** At the line and still; and with the flag about to fall. */
  readonly waits: boolean;
  readonly counted: boolean;
  readonly sprints: boolean;
  readonly puffed: boolean;
  /** Through the ribbon a moment ago, first of all or after others. */
  readonly rollsOut: boolean;
  readonly won: boolean;
  /** Clapped at, on the podium or beside it: seconds since that began. */
  readonly honoured: number | null;
}

/** First everybody cheers, and then there is something to drink. */
export const SERVED = 4.6;
/** One mouthful takes so long. */
const SIP = 1.9;

/** How far a glass is on its way to the mouth, so long after everybody was honoured. */
export function sipAt(since: number): number | null {
  const at = since - SERVED;
  if (at < 0) return null;
  return 0.5 - 0.5 * Math.cos((at / SIP) * Math.PI * 2);
}

/** What the player does on the bicycle in a race besides pedalling, and how they look. */
export class Manner implements Cycling {
  risen = 0;
  footed = 0;
  braced = 0;
  glance = 0;
  cheer = 0;
  spent = 0;
  clock = 0;
  /** What is to be read in their face; null while nothing is. */
  mood: ExpressionId | null = null;
  sipping: number | null = null;

  step(dt: number, way: OnTheWay, racing: boolean): void {
    this.clock += dt;
    const { damp } = MathUtils;
    const { waits, counted, sprints, puffed, rollsOut, won, honoured } = way;
    this.risen = damp(this.risen, sprints ? 1 : 0, 8, dt);
    this.footed = damp(this.footed, waits ? 1 : 0, waits ? 9 : 14, dt);
    this.braced = damp(this.braced, waits && counted ? 1 : 0, 7, dt);
    this.cheer = damp(this.cheer, rollsOut && won ? 1 : 0, 8, dt);
    this.spent = damp(this.spent, puffed || (rollsOut && !won) ? 1 : 0, 4, dt);
    this.sipping = honoured === null ? null : sipAt(honoured);
    this.mood = this.#look(way, racing);
  }

  #look(
    { waits, sprints, puffed, rollsOut, won, honoured }: OnTheWay,
    racing: boolean,
  ): ExpressionId | null {
    if (honoured !== null) return won ? 'laughing' : 'happy';
    if (!racing) return null;
    if (rollsOut) return won ? 'laughing' : 'breathless';
    if (puffed) return 'breathless';
    if (sprints) return 'straining';
    return waits ? 'eager' : 'determined';
  }
}
