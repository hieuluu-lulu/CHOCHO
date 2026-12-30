import type { SpeakerId } from '../../../data/story';
import { Obstacle } from '../../physics/Obstacle';
import type { Solid } from '../../physics/Solid';
import { VILLAGER_SOLID, type VillagerPlacement } from './Villager';

/** Where somebody of the village can be. */
export type Whereabouts = 'home' | 'gathering' | 'bed';

/**
 * What is in the way of whoever walks, or runs, into the people who stand in the open. The people
 * of the village stand in one of two places, and only the one they are in is taken: `move` says
 * which. Whoever is in bed is in nobody's way.
 */
export class VillagerBodies {
  readonly solids: readonly Solid[];
  readonly #home: Map<SpeakerId, Obstacle>;
  readonly #gathered: ReadonlyMap<SpeakerId, Obstacle>;

  constructor(home: readonly VillagerPlacement[], gathering: readonly VillagerPlacement[]) {
    this.#home = bodiesOf(home);
    this.#gathered = bodiesOf(gathering);
    for (const body of this.#gathered.values()) body.stands = false;
    this.solids = [...this.#home.values(), ...this.#gathered.values()].map(({ solid }) => solid);
  }

  /** Somebody has gone to where everybody gathers, back to their place, or to bed. */
  move(id: SpeakerId, to: Whereabouts): void {
    const [home, gathered] = [this.#home.get(id), this.#gathered.get(id)];
    if (home) home.stands = to === 'home';
    if (gathered) gathered.stands = to === 'gathering';
  }

  /** What is in the way at somebody's place; null for whoever is in nobody's. */
  at(id: SpeakerId): Obstacle | null {
    return this.#home.get(id) ?? null;
  }

  /** Somebody has another place from now on, and `body` is what is in the way there. */
  rehouse(id: SpeakerId, body: Obstacle): void {
    const before = this.#home.get(id);
    if (!before || before === body) return;
    body.stands = before.stands;
    before.stands = false;
    this.#home.set(id, body);
  }
}

/** Somebody who stands in the open, as what one bumps into. */
export function bodyOf({ x, y = 0, z }: VillagerPlacement): Obstacle {
  const { height, radius } = VILLAGER_SOLID;
  return new Obstacle({ kind: 'cylinder', x, z, minY: y, maxY: y + height, radius });
}

function bodiesOf(places: readonly VillagerPlacement[]): Map<SpeakerId, Obstacle> {
  return new Map(places.filter(({ solid }) => solid).map((place) => [place.id, bodyOf(place)]));
}
