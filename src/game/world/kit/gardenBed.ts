import { createRandom } from '../../../utils/createRandom';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { growTomatoes } from './trellis';
import { LOW_CROPS, type LowCrop } from './vegetables';

export type Vegetable = LowCrop | 'tomato';

/** How wide a bed is at its foot and how high its top lies above the furrows. */
export const BED = { width: 1.24, height: 0.15 } as const;

export interface GardenBedOptions extends Offset {
  /** How long it is, along X. */
  readonly length: number;
  /** What grows on it; left out it has only just been dug. */
  readonly crop?: Vegetable | undefined;
  readonly seed?: number;
}

/**
 * Luống rau: rows of one vegetable on a long low bed that one can step onto. Its earth is part of
 * the ground, and painted with it.
 */
export function addGardenBed(
  world: WorldBuilder,
  { length, crop, seed = 1, ...origin }: GardenBedOptions,
): void {
  const random = createRandom(seed);
  world.place(origin, (prop) => {
    prop.solidBox(length - 0.24, BED.height, BED.width - 0.24);
    const patch = { length, top: BED.height };
    if (crop === 'tomato') growTomatoes(prop, patch, random);
    else if (crop !== undefined) LOW_CROPS[crop](prop, patch, random);
  });
}
