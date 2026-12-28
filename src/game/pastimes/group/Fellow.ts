import type { Spot } from '../../navigation/Spot';

/** Somebody else in the room, as far as a game goes that is played on one's feet. */
export interface Fellow {
  readonly seat: number;
  readonly name: string;
  readonly feet: Spot;
  readonly yaw: number;
}
