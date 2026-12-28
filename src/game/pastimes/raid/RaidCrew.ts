import {
  FIRST_RAIDER,
  GRANNY,
  isVillager,
  type RaidRequest,
  type RaidState,
} from '../../../../shared/gardenRaid';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import { WalkPaths } from '../group/WalkPaths';
import { Granny, type Picker } from './Granny';
import { Raider } from './Raider';
import type { RaidPlace } from './RaidPlace';

export interface CrewSources {
  readonly place: RaidPlace;
  readonly world: CollisionWorld;
  readonly random: () => number;
  /** One of them does something in the game. */
  readonly ask: (request: RaidRequest) => void;
  /** Bà Tám has seen somebody, from here. */
  readonly onAlarm: (who: number, spot: Spot) => void;
}

/** A child on tiptoe is not noticed as quickly as a player: they know the garden by heart. */
const SMALL = 0.7;

export const isInside = (
  { minX, maxX, minZ, maxZ }: RaidPlace['garden'],
  { x, z }: Spot,
): boolean => x > minX && x < maxX && z > minZ && z < maxZ;

/**
 * Bà Tám and the three children, for somebody who plays without anybody else. The window of
 * whoever does thinks for them and asks for what they do. In any other window of the room they do
 * much the same for the looks of it, and ask for nothing: there `ask` is never heard.
 */
export class RaidCrew {
  readonly granny: Granny;
  readonly kids: readonly Raider[];
  readonly #sources: CrewSources;
  readonly #paths: () => WalkPaths;
  #state: RaidState | null = null;
  #round = 0;
  readonly #pickers: Picker[] = [];

  constructor(sources: CrewSources) {
    this.#sources = sources;
    const { place, world, random, ask, onAlarm } = sources;
    // Laid out when it is needed first.
    let laid: WalkPaths | null = null;
    const paths = (): WalkPaths =>
      (laid ??= new WalkPaths(world, place.ground, place.meeting, 'raid'));
    this.#paths = paths;
    this.granny = new Granny({
      ...{ place, paths, world, random, onAlarm },
      grab: (who) => {
        ask({ act: 'catch', by: GRANNY, what: who });
      },
    });
    this.kids = place.kids.map(
      (home, index) =>
        new Raider(FIRST_RAIDER + index, home, {
          ...{ paths, random, ripe: place.ripe, basket: place.basket, granny: this.granny },
          isTaken: (spot) =>
            this.#state?.bare.includes(spot) === true ||
            this.kids.some(({ target }) => target === spot),
          pick: (who, spot) => {
            ask({ act: 'pick', by: who, what: spot });
          },
          unload: (who) => {
            ask({ act: 'unload', by: who, what: 0 });
          },
        }),
    );
  }

  /** Whether they play in this round: not where people watch over each other. */
  get plays(): boolean {
    const { phase, players = [] } = this.#state ?? {};
    return phase !== 'gather' && players.some(({ who }) => who === GRANNY);
  }

  /** `person` is whoever plays with them, in this window or in another one. */
  step(dt: number, state: RaidState | null, person: Picker | null): void {
    this.#state = state;
    const { granny, kids } = this;
    if (state && this.plays && state.round !== this.#round) {
      this.#round = state.round;
      granny.begin();
      kids.forEach((kid, index) => {
        kid.begin(index);
      });
    } else if (!this.plays && this.#round > 0) {
      this.#round = 0;
      granny.end();
      for (const kid of kids) kid.end();
    }
    const open = state?.phase === 'raid';
    const of = (who: number): RaidState['players'][number] | null =>
      state?.players.find((player) => player.who === who) ?? null;
    for (const kid of kids) kid.think(dt, of(kid.who), open);
    const pickers = this.#pickers;
    pickers.length = 0;
    if (person) pickers.push(person);
    const { garden } = this.#sources.place;
    for (const { who, body, mood } of kids)
      pickers.push({
        ...{ who, x: body.x, z: body.z, speed: body.speed * SMALL, picking: mood === 'picking' },
        fair: of(who)?.role === 'picks' && isInside(garden, body),
      });
    granny.think(dt, pickers, open);
  }

  /** The corners of the way from one spot of the garden to another. */
  lead(from: Spot, to: Spot): Spot[] {
    return this.#paths().lead(from, to);
  }

  /** Whoever of the village has this number. */
  at(who: number): Granny | Raider | null {
    if (!isVillager(who)) return null;
    return who === GRANNY ? this.granny : (this.kids[who - FIRST_RAIDER] ?? null);
  }

  reset(): void {
    this.#round = 0;
    this.#state = null;
    this.granny.reset();
    for (const kid of this.kids) kid.reset();
  }
}
