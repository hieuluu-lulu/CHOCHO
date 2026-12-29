/**
 * Who lives where. In a room of friends the place that somebody has in it is also that of their
 * house, so every window has them live in the same one. Whoever comes when all houses are taken
 * lives in the first one, by the gate, and so does whoever plays alone or among strangers; but
 * they have it for themselves, and nobody else is told of it.
 */

/** Which of so many houses somebody lives in. `seat` is their place among friends; null for none. */
export function houseOf(seat: number | null, houses: number): number {
  return seat !== null && seat < houses ? seat : 0;
}

/** Whether they live there for themselves: then others in that house are not to be seen. */
export function livesApart(seat: number | null, houses: number): boolean {
  return seat === null || seat >= houses;
}
