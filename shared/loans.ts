import { SEAT_COUNT, STAND_COUNT } from './village.ts';

/**
 * Mượn xe: whose bicycle somebody has borrowed, as one number. 0 is nobody's; then come those that
 * stand about in the village, by their order there, and then those of the players, by their places
 * in the room. Who has a bicycle of the village is settled between the windows that want it; one of
 * a player is handed out by that player's own window, and by nobody else.
 */
export const LOAN_NONE = 0;
export const LOAN_COUNT = STAND_COUNT + SEAT_COUNT;

/** How it stands with a loan: still asked for, ridden, or left wherever it is. */
export const LOAN_ASKED = 0;
export const LOAN_RIDDEN = 1;
export const LOAN_LEFT = 2;

export const loanOfStand = (stand: number): number => stand + 1;
export const loanOfSeat = (seat: number): number => STAND_COUNT + seat + 1;

/** The bicycle of the village that is meant; null for one of a player, or none. */
export const standOf = (loan: number): number | null =>
  loan > LOAN_NONE && loan <= STAND_COUNT ? loan - 1 : null;

/** The player whose bicycle is meant, by their place; null for one of the village, or none. */
export const lenderOf = (loan: number): number | null =>
  loan > STAND_COUNT ? loan - STAND_COUNT - 1 : null;
