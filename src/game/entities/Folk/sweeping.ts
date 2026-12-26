import type { Folk } from './Folk';

/** Whoever sweeps turns this far to either side, and their broom is this far in front of them. */
export const SWEEP = { twist: 0.44, ahead: 0.8 } as const;

/** Where a stroke is, from one side, -1, to the other, 1: slowly out, quickly across. */
export function strokeOf(clock: number): number {
  const at = clock * 2.1;
  return Math.sin(at + 0.45 * Math.sin(at));
}

/** Whether somebody is sweeping at this moment, and not greeting or getting out of the way. */
export function isSweeping(person: Folk): boolean {
  const { placement, atWork, attending, aside } = person;
  return placement.task === 'sweep' && atWork && !attending && !aside.active;
}
