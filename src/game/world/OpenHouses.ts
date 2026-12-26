import { Color } from 'three';
import type { Point3 } from '../physics/CollisionWorld';
import type { OpenHouse } from './OpenHouse';

const NO_LAMP = new Color(1, 1, 1);

/** All the houses of an area that one can go into. */
export class OpenHouses {
  readonly #houses: readonly OpenHouse[];

  constructor(houses: readonly OpenHouse[]) {
    this.#houses = houses;
  }

  /** Whether somebody who is there is within the walls of one of them. */
  holds(spot: Point3): boolean {
    for (const house of this.#houses) if (house.holds(spot)) return true;
    return false;
  }

  /** What the colours of somebody who is there are multiplied by: the lamp, or nothing. */
  readonly lightAt = (spot: Point3): Color => {
    for (const house of this.#houses) if (house.holds(spot)) return house.lamp;
    return NO_LAMP;
  };
}
