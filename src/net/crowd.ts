/**
 * How often somebody is told how another one looks. The window that keeps a room sends all of it
 * over the line of one home, so it cannot tell everybody everything: whoever is near is told at
 * the full rate, and whoever is far, or behind many others who are nearer, now and then. The more
 * there are the less often, so that the whole never becomes more than such a line carries.
 */

/**
 * By how far away somebody is, in meters: every report to whoever stands beside them, every second
 * one further off, and every sixth to those who can hardly make them out.
 */
const CLOSE = 18;
const IN_VIEW = 60;
const EVERY = { close: 1, inView: 2, beyond: 6 } as const;

/** Reports in a second that a room sends in all, whoever is in it: about half a megabyte. */
const MOST = 1500;
/** Every so many reports: what is chosen from. */
const STEPS = [1, 2, 3, 4, 6, 10, 20] as const;
/** The least that is told of those who are still drawn, and of those who are not. */
const SELDOM = 20;
const HARDLY = 60;

/** The others are drawn, the nearest first, up to so many. */
export const DRAWN = 24;

/** How many of the reports of somebody at this distance are worth telling at all. */
export function everyAt(distance: number): number {
  return distance <= CLOSE ? EVERY.close : distance <= IN_VIEW ? EVERY.inView : EVERY.beyond;
}

/**
 * For one of `size` people in a room: of every how many reports of each of the others they are
 * told one, given how far away those are, the nearest first. `rate` is how many reports in a
 * second somebody sends.
 */
export function shareOut(distances: readonly number[], size: number, rate: number): number[] {
  let left = MOST / Math.max(size, 1);
  return distances.map((distance, rank) => {
    if (rank >= DRAWN) return HARDLY;
    const others = Math.min(distances.length, DRAWN) - rank - 1;
    // Something has to remain for those who come after.
    const most = left - (others * rate) / SELDOM;
    const every = STEPS.find((step) => step >= everyAt(distance) && rate / step <= most) ?? SELDOM;
    left -= rate / every;
    return every;
  });
}
