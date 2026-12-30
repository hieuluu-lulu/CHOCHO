import type { PastimeAction } from '../../../data/pastimes';
import type { FootballLine } from '../../../data/football';
import type { GameBoard } from '../../GameplayHud';
import type { Pastime, PastimeEvent, Performer } from '../Pastime';
import type { PitchEvent } from './Pitch';

/**
 * One way of playing on the field: alone against Tèo and Bờm, or with everybody in the room. It
 * says when the ball is in play and for whom a goal counts; what happens to the ball is the same
 * for both, and up to the `Pitch`.
 */
export interface Match {
  /** Whether the player is in it. */
  readonly active: boolean;
  /** Whether anybody is: then the children have no time to go home. */
  readonly busy: boolean;
  readonly attended: boolean;
  readonly carries: Pastime['carries'];
  readonly action: PastimeAction | null;
  readonly other: PastimeAction | null;
  readonly line: FootballLine;
  readonly subject: string | null;
  readonly count: number | null;
  readonly total: number | null;
  readonly board: GameBoard | null;
  /** Which way the camera looks by itself; null for no way. */
  readonly outlook: number | null;
  interact(player: Performer): void;
  interactOther(player: Performer): void;
  /** Something has happened to the ball. */
  heard(event: PitchEvent, who: number | null): void;
  step(dt: number, player: Performer): void;
  leave(): void;
  reset(): void;
}

export type OnMatch = (event: PastimeEvent) => void;
