import type { DogRow } from '../../shared/village';

export type { DogRow };

/** A dog of which nothing is told yet. */
export const createRow = (dog: number): DogRow => ({
  ...{ dog, x: 0, z: 0, facing: 0, speed: 0, turnSpeed: 0, state: 0, watches: 0, attention: 0 },
  ...{ trophy: 0, loose: 0, ran: 0, spent: 0 },
});
