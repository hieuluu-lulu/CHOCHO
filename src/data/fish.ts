import type { Bounds } from '../game/physics/CollisionWorld';

/** Water with fish in it that can be seen from its edge. */
export interface FishWater {
  readonly id: string;
  readonly bounds: Bounds;
  /** Height of its surface. */
  readonly level: number;
  readonly count: number;
  /** Nothing swims here: under a jetty, or where a walk leads across. */
  readonly closed?: readonly Bounds[];
}

/** Lengths in meters, times in seconds, speeds in meters per second. */
export const FISH_CONFIG = {
  /** Farther from the player than this no fish moves: nobody could see it. */
  reach: 55,
  size: { least: 0.75, spread: 0.6 },
  speed: { least: 0.22, spread: 0.32 },
  /** How far from the edge they turn round, and how quickly they turn at all. */
  shore: 0.55,
  turnRate: 1.7,
  wander: 0.9,
  /** Whoever walks up to the water makes those near them dart away. */
  shy: { distance: 1.9, speed: 1.7, time: 0.7 },
  /** One of them jumps every so often: so high, so far, and for so long. */
  jump: { least: 2.6, spread: 5.5, height: 0.72, length: 1.15, time: 0.78, room: 1.35 },
  /** A float draws the nearest one, from this far; it nibbles from this close. */
  bait: { distance: 6, speed: 0.75, close: 0.2 },
  /** Rings on the water: how long they last and how wide they get. */
  ring: { time: 1.5, size: 0.85 },
} as const;
