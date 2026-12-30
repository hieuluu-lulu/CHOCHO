import { HEIST_RULES, type HeistState } from '../../../../shared/sandalHeist';
import type { Spot } from '../../navigation/Spot';
import type { PackScene, PackWatch } from '../../systems/PackWatch';
import type { HeistPlace } from './HeistPlace';

export interface PackNewsSources {
  readonly place: HeistPlace;
  readonly pack: Pick<PackWatch, 'whistle' | 'bolt' | 'treat'> | null;
  /** Where whoever has this number stands; null if nobody knows. */
  readonly spotOf: (who: number) => Spot | null;
  /** Whether this window does what whoever has this number does: for the player, or for a child. */
  readonly speaksFor: (who: number) => boolean;
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };
const NOBODY: readonly Spot[] = [];

/** The middle of where the dogs come to: there the fish is theirs in the end. */
export function treatSpot({ begging }: HeistPlace): Spot {
  const spots = Object.values(begging);
  const sum = (of: (spot: Spot) => number): number =>
    spots.reduce((all, spot) => all + of(spot), 0) / spots.length;
  return { x: sum(({ x }) => x), z: sum(({ z }) => z) };
}

/**
 * What the dogs are told of a round, in every window of a room: how it stands, a step at a time, and
 * once each what somebody has just done. Whoever joins in the middle hears only of what comes next.
 */
export class PackNews {
  readonly #sources: PackNewsSources;
  readonly #treat: Spot;
  /** The same in every step. */
  readonly #scene: Mutable<PackScene> = {
    ...{ round: 0, time: 0, plays: false, appetite: 0, lurer: null, thieves: NOBODY },
  };
  /** How long ago the state was told, and how much they wanted the fish by then. */
  #told: HeistState | null = null;
  #since = 0;

  constructor(sources: PackNewsSources) {
    this.#sources = sources;
    this.#treat = treatSpot(sources.place);
  }

  /** How much they want the fish by now: it fades from what was told. */
  get appetite(): number {
    const { appetite = 0, phase } = this.#told ?? {};
    if (phase !== 'heist') return 0;
    return Math.max(appetite - HEIST_RULES.fish.fades * this.#since, 0);
  }

  step(dt: number): void {
    this.#since += dt;
  }

  /** The game stands otherwise than a moment ago: `before` is null for whoever has just come. */
  hear(state: HeistState | null): void {
    const before = this.#told;
    this.#told = state;
    this.#since = 0;
    if (!state || !before) return;
    const { pack, spotOf, speaksFor, place } = this.#sources;
    if (before.phase === 'heist' && state.phase === 'gather' && state.ending === 'full')
      pack?.treat(this.#treat);
    if (state.round !== before.round) return;
    const { whistles, bolts } = state;
    if (whistles.count > before.whistles.count && whistles.by !== null)
      pack?.whistle(spotOf(whistles.by) ?? place.lookout);
    if (bolts.count > before.bolts.count && bolts.by !== null && speaksFor(bolts.by))
      pack?.bolt(spotOf(bolts.by) ?? place.lure);
  }

  /** What they have to know now; null while no round goes on. `left` is until its phase is over. */
  sceneOf(left: number, plays: boolean, thieves: readonly Spot[]): PackScene | null {
    const state = this.#told;
    if (!state || state.phase === 'gather') return null;
    const scene = this.#scene;
    scene.round = state.round;
    scene.time = state.phase === 'heist' ? Math.max(HEIST_RULES.heist - left, 0) : 0;
    scene.plays = plays;
    scene.appetite = this.appetite;
    scene.lurer = this.#lurerOf(state);
    scene.thieves = plays ? thieves : NOBODY;
    return scene;
  }

  /** Whoever has waved it last, if they are still at the gate, or else whoever is. */
  #lurerOf({ players, waves }: HeistState): Spot | null {
    let who: number | null = null;
    for (const player of players)
      if (player.role === 'lures' && (who === null || player.who === waves.by)) who = player.who;
    return who === null ? null : this.#sources.spotOf(who);
  }
}
