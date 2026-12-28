import { FIRST_PULLER, PULLER_COUNT, type TugState } from '../../../../shared/tugOfWar';
import { TUG_CONFIG as CONFIG } from '../../../data/tug';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import { Walker } from '../group/Walker';
import { WalkPaths } from '../group/WalkPaths';
import { placeOnRope, type TugPlace } from './TugPlace';

/** `holding`: on the rope. `joy`: has won. `toppled`: sits there with their legs in the air. */
export type PullerMood = 'holding' | 'joy' | 'toppled';
export type Puller = Walker<PullerMood>;

/** Back to where they stood about, without any hurry. */
const HOMEWARD = 1.9;
/** This close to their place they have hold of the rope. */
const THERE = 0.12;

/**
 * The children who fill up both sides of the rope. The referee says who of them pulls, and how
 * hard; here they only run to their places, go with the rope, fall down or jump for joy, and so
 * they do the same in every window of a room.
 */
export class TugTeam {
  readonly kids: readonly Puller[];
  /** Whoever gives the beat. */
  readonly drummer: Walker<never>;
  readonly #place: TugPlace;
  readonly #paths: () => WalkPaths;
  #held = false;

  constructor(place: TugPlace, world: CollisionWorld) {
    this.#place = place;
    let laid: WalkPaths | null = null;
    this.#paths = () => (laid ??= new WalkPaths(world, place.ground, place.meeting, 'tug'));
    this.drummer = new Walker<never>(FIRST_PULLER + PULLER_COUNT, place.drummer);
    this.kids = Array.from({ length: PULLER_COUNT }, (_, index) => {
      const home = place.kids[index] ?? { ...place.meeting, yaw: 0 };
      return new Walker<PullerMood>(FIRST_PULLER + index, home, ['holding']);
    });
  }

  /** `rope` is where its middle is now. */
  step(dt: number, state: TugState | null, rope: number): void {
    this.drummer.step(dt);
    const holds = state !== null && state.phase !== 'gather';
    for (const kid of this.kids) {
      kid.step(dt);
      const place = holds ? placeOnRope(this.#place, state.players, kid.who, rope) : null;
      if (place) this.#hold(kid, place, dt);
      else if (kid.mood === 'holding' || (this.#held && kid.goal !== kid.home))
        this.#let(kid, state);
      else if (kid.mood === 'joy' && kid.since > CONFIG.joy) this.#goHome(kid);
      else if (kid.mood === 'toppled' && kid.since > CONFIG.fall) this.#goHome(kid);
    }
    this.#held = holds;
  }

  reset(): void {
    this.#held = false;
    for (const kid of this.kids) kid.put(kid.home, 'idle');
  }

  /** To their place on the rope, and from then on along with it. */
  #hold(kid: Puller, place: { x: number; z: number; yaw: number }, dt: number): void {
    const { body } = kid;
    if (kid.mood === 'holding') {
      [body.x, body.z] = [place.x, place.z];
      body.turnTo(body.x - Math.sin(place.yaw), body.z - Math.cos(place.yaw), dt);
      return;
    }
    if (body.awayFrom(place.x, place.z) < THERE) kid.put(place, 'holding');
    else if (kid.mood !== 'running' || kid.goal === kid.home)
      kid.go(this.#paths().lead(body, place), place, 'holding', CONFIG.pace);
  }

  /** The round is over, for the winners, for the losers, or for nobody. */
  #let(kid: Puller, state: TugState | null): void {
    const side = kid.who - FIRST_PULLER < PULLER_COUNT / 2 ? 0 : 1;
    if (!state || state.won === null || state.phase !== 'gather') this.#goHome(kid);
    else kid.stay(state.won === side ? 'joy' : 'toppled');
  }

  #goHome(kid: Puller): void {
    kid.go(this.#paths().lead(kid.body, kid.home), kid.home, 'idle', HOMEWARD);
  }
}
