import type { CourseId } from '../../shared/bikeCourses';
import { FIRST_RIDER, type RiderId } from '../../shared/bikePack';
import type { FigureLook } from './figureLooks';
import { FIGURE_LOOKS } from './figureLooks';
import type { SpeakerId } from './story';

/**
 * Đua xe đạp on the roads of the village. Lengths in meters, times in seconds. The rules, with
 * their times, are in `shared/bikeRace`, and the courses in `shared/bikeCourses`.
 */

interface VillageRider {
  readonly id: RiderId;
  readonly name: string;
  readonly look: FigureLook;
  /** The colour of their bicycle; the player's is turquoise. */
  readonly paint: string;
  /** Who they are in the story, where they are missing meanwhile; Bờm keeps a goal instead. */
  readonly speaker: SpeakerId | null;
}

/** Those of the village who ride along, in the order of their numbers in the race. */
export const VILLAGE_RIDERS: readonly VillageRider[] = [
  {
    ...{ id: 'chu-bay', name: 'chú Bảy', look: FIGURE_LOOKS.chuBay },
    ...{ paint: '#2F4F6B', speaker: 'chu-bay' },
  },
  { id: 'ti', name: 'Tí', look: FIGURE_LOOKS.ti, paint: '#D8432F', speaker: 'ti' },
  { id: 'na', name: 'Na', look: FIGURE_LOOKS.na, paint: '#E58FB0', speaker: 'na' },
  { id: 'bom', name: 'Bờm', look: FIGURE_LOOKS.bom, paint: '#E9A52B', speaker: null },
];

export const riderName = (who: number): string => VILLAGE_RIDERS[who - FIRST_RIDER]?.name ?? '';

export const BIKE_CONFIG = {
  /** From this close to the board one can put one's name down, also from the saddle. */
  join: 2.6,
  /** Whoever goes this far away before the start does not ride. */
  far: 26,
  /** So far behind their place at the line everybody comes up from, and at this pace. */
  runUp: 7.5,
  approach: 3.4,
  /** Whoever has not got there by then is put there, so long before the start. */
  settled: 3.2,
  /** After the ribbon the bicycle rolls out by itself for so long. */
  rollOut: 1.9,
  push: {
    /** So long before the flag is too soon, and so long after it is still just right. */
    early: 0.07,
    good: 0.42,
    /** What a good push off is worth: so long at a sprint that costs no breath. */
    boost: 1.7,
    /** And what one costs that came too soon: the bicycle wobbles, and hardly moves. */
    wobble: 1.7,
  },
  breath: {
    /** So long one can sprint, and so long it takes to come back while one rolls on. */
    lasts: 6.5,
    returns: 10.5,
    /** Whoever is out of breath has to get so much of it back before the next sprint. */
    again: 0.22,
    /** What a sprint costs behind somebody's back, and how much quicker breath returns there. */
    draft: 0.4,
    rest: 1.7,
  },
  /** So far behind somebody there is no wind, and so far to the side of them. */
  draft: { from: 0.7, to: 4.2, aside: 0.75 },
  /** On a wet road it takes so many times as long to slow down. */
  wet: 2.6,
  course: {
    /** So far beyond the edge of the road one still is on it; farther off it goes slowly. */
    verge: 0.9,
    slow: 0.62,
    /** A gate counts if it is passed this close to the road, and the next one so far ahead at most. */
    gate: 2.4,
    /** Lost: so far away, or off the road for so long; and then so long until one is put back. */
    lost: 11,
    patience: 5,
    back: 0.7,
  },
  /** Two who get this close push each other apart, softly, at so many meters a second. */
  apart: { distance: 0.85, push: 1.9 },
  /** A bell moves whoever is so far ahead to the side, for so long. */
  bell: { reach: 8, lasts: 2.2, aside: 0.75 },
  /** Chú Bảy cannot keep his thumb off it. */
  thumb: { every: 2.7, of: 1.3 },
  /** Dogs run along, but nobody lets them get closer than this. */
  dogs: 2.6,
  /** Those along the road cheer for whoever comes by so near, every so often. */
  cheers: { reach: 9, every: 1.3 },
  /** The list of who is ahead of whom is looked at so often: any more and it would flicker. */
  ranked: 0.5,
  /** A gate that was told and not confirmed is told again after so long. */
  retell: 1.4,
} as const;

/** What is told of the race; the UI has the words. */
export type BikeLine =
  /** Somebody else has called for a race; the player is in it, and waits for the others. */
  | 'called'
  | 'waiting'
  /** The player has called for it, and says which course it is to be. */
  | 'choosing'
  /** Up to the line; and there, with the foot on the pedal. */
  | 'rolling'
  | 'steady'
  /** Off too soon; off just right. */
  | 'early'
  | 'pushed'
  | 'race'
  /** No wind behind somebody's back; no breath left; off the road; the last meters. */
  | 'draft'
  | 'puffed'
  | 'lost'
  | 'sprint'
  /** One more press, and they are out of it. */
  | 'giveUp'
  /** Home: the others are still on their way. */
  | 'home'
  | 'nextRace'
  /** On the podium, or beside it. */
  | 'first'
  | 'podium'
  | 'cheered'
  /** The last race is over. */
  | 'again'
  | 'called-off';

/** The best time of every course that has been ridden, in hundredths of a second. */
export type BestTimes = Readonly<Partial<Record<CourseId, number>>>;
