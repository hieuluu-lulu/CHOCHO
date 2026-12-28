import { FIRST_KID, isKid, KID_COUNT, type HideState } from '../../../../shared/hideAndSeek';
import { createRandom } from '../../../utils/createRandom';
import { GUISES, HIDE_CONFIG as CONFIG } from '../../../data/hiding';
import type { Spot } from '../../navigation/Spot';
import type { WalkPaths } from '../group/WalkPaths';
import type { Stand } from '../group/Stand';
import type { HidePlace } from './HidePlace';
import { HidingKid } from './HidingKid';

/** Where a child hides, and as whom. */
export interface Hideout {
  readonly stand: Stand;
  readonly guise: number;
}

/**
 * Where the children hide in a round and as whom: by its seed alone, so that every window of a
 * room has them in the same places. No two share a place or a guise.
 */
export function chooseHideouts(place: HidePlace, seed: number): readonly Hideout[] {
  const random = createRandom(seed + 17);
  const draw = <T>(from: T[]): T | undefined =>
    from.splice(Math.floor(random() * from.length), 1)[0];
  const stands = [...place.hideouts];
  const guises = GUISES.map((_, index) => index + 1);
  return Array.from({ length: KID_COUNT }, () => ({
    stand: draw(stands) ?? place.counting,
    guise: draw(guises) ?? 1,
  }));
}

export interface TeamSources {
  readonly place: HidePlace;
  readonly paths: () => WalkPaths;
  /** A child has dressed up, or has thrown it all off again, here. */
  readonly onPuff: (spot: Spot) => void;
  readonly onToot: (spot: Spot) => void;
}

/**
 * The children of the village in a game of trốn tìm. They do as the state of the game says, and
 * the same in every window: nobody has to be told where they are.
 */
export class KidTeam {
  readonly kids: readonly HidingKid[];
  readonly #sources: TeamSources;
  #round = 0;
  #phase: HideState['phase'] | null = null;
  #hideouts: readonly Hideout[] = [];
  /** Seconds that they have been looked for. */
  #sought = 0;

  constructor(sources: TeamSources) {
    this.#sources = sources;
    const { place } = sources;
    this.kids = Array.from({ length: KID_COUNT }, (_, index) => {
      const home = place.kids[index] ?? place.counting;
      return new HidingKid(FIRST_KID + index, home);
    });
  }

  at(who: number): HidingKid | null {
    return isKid(who) ? (this.kids[who - FIRST_KID] ?? null) : null;
  }

  /** Whoever of them seeks in this round; null for none. */
  seeker(state: HideState | null): HidingKid | null {
    const who = state?.players.find(({ who: one, role }) => isKid(one) && role === 'seeks')?.who;
    return who === undefined || state?.phase === 'gather' ? null : this.at(who);
  }

  step(dt: number, state: HideState | null): void {
    this.#follow(state);
    if (state?.phase === 'seek') this.#sought += dt;
    for (const [index, kid] of this.kids.entries()) {
      kid.step(dt);
      if (kid.mood === 'hidden') {
        this.#dressUp(kid, index);
        if (state?.phase === 'seek') this.#fidget(kid, index, dt);
      } else if (kid.mood === 'joy' && kid.since > CONFIG.kid.joy) this.#goHome(kid);
    }
  }

  /** Everybody is back at the arch, as if nobody had ever played. */
  reset(): void {
    this.#round = 0;
    this.#phase = null;
    for (const kid of this.kids) {
      kid.guise = 0;
      kid.put(kid.home, 'idle');
    }
  }

  #follow(state: HideState | null): void {
    const phase = state?.phase ?? null;
    const begins = state !== null && phase !== 'gather' && state.round !== this.#round;
    const turns = phase !== this.#phase;
    this.#phase = phase;
    if (begins) this.#begin(state);
    if (phase === 'seek') {
      if (turns) this.#sought = 0;
      for (const { who, role } of state?.players ?? []) {
        const kid = this.at(who);
        if (!kid) continue;
        if (role === 'found') this.#reveal(kid);
        // Whoever has not got there in time is there now: the eyes are open.
        else if (role === 'hides' && turns && kid.mood === 'running') kid.put(kid.goal, 'hidden');
      }
    } else if (turns && phase !== 'count') {
      // The round is over: out they come, and back to the arch.
      for (const kid of this.kids) {
        if (kid.guise > 0) this.#reveal(kid);
        else if (kid.mood !== 'idle' && kid.mood !== 'joy') this.#goHome(kid);
      }
      if (phase === null) this.#round = 0;
    }
  }

  #begin(state: HideState): void {
    this.#round = state.round;
    const { place, paths } = this.#sources;
    this.#hideouts = chooseHideouts(place, state.seed);
    for (const { who, role } of state.players) {
      const kid = this.at(who);
      if (!kid) continue;
      kid.guise = 0;
      const seeks = role === 'seeks';
      const goal = seeks ? place.counting : this.#hideouts[who - FIRST_KID]?.stand;
      if (goal) kid.go(paths().lead(kid.body, goal), goal, seeks ? 'counting' : 'hidden');
    }
  }

  #dressUp(kid: HidingKid, index: number): void {
    const guise = this.#hideouts[index]?.guise ?? 0;
    if (kid.guise === guise) return;
    kid.guise = guise;
    this.#sources.onPuff(kid.body);
  }

  /** They giggle, peep round, and now and then somebody cannot help but toot. */
  #fidget(kid: HidingKid, index: number, dt: number): void {
    const { every, time, toot } = CONFIG.tell;
    // Each at a time of their own, and the same time in every window.
    const own = this.#sought + index * 2.9;
    const at = own % every;
    kid.tell = at < time ? Math.sin((at / time) * Math.PI) : 0;
    const turn = this.#sought + index * (toot / KID_COUNT) + 6;
    if (Math.floor(turn / toot) !== Math.floor((turn - dt) / toot)) this.#sources.onToot(kid.body);
  }

  #reveal(kid: HidingKid): void {
    if (kid.guise === 0) return;
    kid.guise = 0;
    this.#sources.onPuff(kid.body);
    kid.stay('joy');
  }

  #goHome(kid: HidingKid): void {
    kid.go(this.#sources.paths().lead(kid.body, kid.home), kid.home, 'idle');
  }
}
