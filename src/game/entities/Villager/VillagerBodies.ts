import type { SpeakerId } from '../../../data/story';
import type { CylinderSolid, Solid } from '../../physics/Solid';
import { VILLAGER_SOLID, type VillagerPlacement } from './Villager';

/** Where somebody of the village can be. */
export type Whereabouts = 'home' | 'gathering' | 'bed';

type Body = { -readonly [Key in keyof CylinderSolid]: CylinderSolid[Key] };

/** Where a body is while its owner stands elsewhere: far below everything there is. */
const NOWHERE = -500;

/**
 * What is in the way of whoever walks, or runs, into the people who stand in the open. The people
 * of the village stand in one of two places, and only the one they are in is taken: `move` says
 * which. Whoever is in bed is in nobody's way. The solids stay the same objects, so a world that has them knows at once.
 */
export class VillagerBodies {
  readonly solids: readonly Solid[];
  readonly #home: ReadonlyMap<SpeakerId, Body>;
  readonly #gathered: ReadonlyMap<SpeakerId, Body>;

  constructor(home: readonly VillagerPlacement[], gathering: readonly VillagerPlacement[]) {
    this.#home = bodiesOf(home);
    this.#gathered = bodiesOf(gathering);
    for (const body of this.#gathered.values()) sink(body);
    this.solids = [...this.#home.values(), ...this.#gathered.values()];
  }

  /** Somebody has gone to where everybody gathers, back to their place, or to bed. */
  move(id: SpeakerId, to: Whereabouts): void {
    for (const [place, bodies] of [
      ['home', this.#home],
      ['gathering', this.#gathered],
    ] as const) {
      const body = bodies.get(id);
      if (body) (place === to ? stand : sink)(body);
    }
  }
}

function bodiesOf(places: readonly VillagerPlacement[]): ReadonlyMap<SpeakerId, Body> {
  return new Map(
    places
      .filter(({ solid }) => solid)
      .map(({ id, x, y = 0, z }) => [
        id,
        {
          kind: 'cylinder',
          x,
          z,
          minY: y,
          maxY: y + VILLAGER_SOLID.height,
          radius: VILLAGER_SOLID.radius,
        },
      ]),
  );
}

function sink(body: Body): void {
  if (body.minY > NOWHERE / 2) shift(body, NOWHERE);
}

function stand(body: Body): void {
  if (body.minY < NOWHERE / 2) shift(body, -NOWHERE);
}

function shift(body: Body, by: number): void {
  body.minY += by;
  body.maxY += by;
}
