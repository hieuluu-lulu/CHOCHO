import type { SignRegions } from '../../assets/signAtlas';
import type { LevelBuilder } from '../Level';

/** What every part of the neighborhood is built with. */
export interface BuildContext {
  readonly level: LevelBuilder;
  readonly signs: SignRegions;
  /** Seeded, so the neighborhood is the same on every visit. */
  readonly random: () => number;
}

/** Yaw of something whose front (-Z) should face a compass direction. North is -Z. */
export const FACING = {
  north: 0,
  south: Math.PI,
  east: -Math.PI / 2,
  west: Math.PI / 2,
} as const;
