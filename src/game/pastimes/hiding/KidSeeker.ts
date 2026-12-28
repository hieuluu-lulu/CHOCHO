import { HIDE_CONFIG as CONFIG } from '../../../data/hiding';
import type { Folk } from '../../entities/Folk/Folk';
import { wrapAngle, yawTowards } from '../../entities/Fauna/AnimalBody';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import type { WalkPaths } from '../group/WalkPaths';
import type { HidePlace } from './HidePlace';
import type { HidingKid } from './HidingKid';

/** Whom a child looks for: the player. */
export interface Prey extends Spot {
  readonly who: number;
  readonly speed: number;
  /** Whether they pass themselves off as somebody else. */
  readonly disguised: boolean;
}

export interface SeekerSources {
  readonly place: HidePlace;
  readonly paths: WalkPaths;
  readonly world: CollisionWorld;
  /** The people of the market, whom one must not take for a player. */
  readonly crowd: readonly Folk[];
  readonly random: () => number;
  /** It says: that is one of them. Null for somebody of the market. */
  readonly claim: (whom: number | null) => void;
}

const EYES = 1.1;
/** So long it points before everybody has understood. */
const POINTING = 0.7;
/** Once in a while it goes and has a look where the player is, and more often later on. */
const HUNCH = { from: 0.25, to: 0.75, over: 60 } as const;

type Mark =
  | { readonly kind: 'kid'; readonly kid: HidingKid }
  | { readonly kind: 'folk'; readonly folk: Folk }
  | { readonly kind: 'prey' };

/**
 * A child of the village that seeks: it goes from place to place, looks about, finds one of its
 * friends or takes a stranger for one, and grows suspicious of a player who gives it reason to.
 */
export class KidSeeker {
  readonly #sources: SeekerSources;
  /** How sure it is of the player, 0 to 1: at 1 they are found. */
  doubt = 0;
  /** Whether it sees the player at this moment. */
  watches = false;
  #mark: Mark | null = null;
  #lookout = -1;
  #stay = 0;
  #time = 0;
  /** The yaw it had when it began to look about. */
  #ahead = 0;
  #heard: Spot | null = null;

  constructor(sources: SeekerSources) {
    this.#sources = sources;
  }

  /** It opens its eyes. */
  begin(kid: HidingKid): void {
    this.doubt = 0;
    this.watches = false;
    this.#mark = null;
    this.#lookout = -1;
    this.#time = 0;
    this.#heard = null;
    this.#moveOn(kid, null);
  }

  /** Somebody has tooted over there. */
  hear(spot: Spot, kid: HidingKid): void {
    const { hears, adds } = CONFIG.doubt.toot;
    if (Math.hypot(spot.x - kid.body.x, spot.z - kid.body.z) > hears) return;
    this.#heard = { x: spot.x, z: spot.z };
    if (this.watches) this.doubt = Math.min(this.doubt + adds, 1);
  }

  step(dt: number, kid: HidingKid, prey: Prey | null, hidden: readonly HidingKid[]): void {
    this.#time += dt;
    this.#watch(dt, kid, prey);
    if (prey && this.doubt >= 1 && this.#mark?.kind !== 'prey') {
      this.#mark = { kind: 'prey' };
      kid.stay('pointing');
    }
    if (kid.mood === 'pointing') this.#point(dt, kid, prey);
    else if (kid.mood === 'looking') this.#lookAbout(kid, prey, hidden);
  }

  /** How suspicious the player makes it in this step. */
  #watch(dt: number, kid: HidingKid, prey: Prey | null): void {
    const { plain, moving, alone, still, forget, company } = CONFIG.doubt;
    this.watches = prey !== null && this.#sees(kid, prey);
    if (!prey || !this.watches) {
      this.doubt = Math.max(this.doubt - forget * dt, 0);
      return;
    }
    const away = Math.hypot(prey.x - kid.body.x, prey.z - kid.body.z);
    const closeness = 1 - away / CONFIG.sight.reach;
    let rate: number = still;
    if (!prey.disguised) rate = plain;
    else {
      if (prey.speed > 0.25) rate += moving;
      const near = (folk: Folk): boolean =>
        !folk.home && Math.hypot(folk.x - prey.x, folk.z - prey.z) < company;
      if (!this.#sources.crowd.some(near)) rate += alone;
    }
    this.doubt = Math.min(this.doubt + rate * (0.35 + closeness) * dt, 1);
  }

  #sees({ body, mood }: HidingKid, { x, z }: Spot): boolean {
    if (mood === 'pointing' && this.#mark?.kind !== 'prey') return false;
    const { reach, angle, near } = CONFIG.sight;
    const [dx, dz] = [x - body.x, z - body.z];
    const away = Math.hypot(dx, dz);
    if (away > reach) return false;
    if (away > near && Math.abs(wrapAngle(yawTowards(dx, dz) - body.facing)) > angle) return false;
    return this.#sources.world.hasLineOfSight({ x: body.x, y: EYES, z: body.z }, { x, y: EYES, z });
  }

  /** The arm goes out, and once everybody has seen whom it means it is said. */
  #point(dt: number, kid: HidingKid, prey: Prey | null): void {
    const mark = this.#mark;
    const spot =
      mark?.kind === 'kid' ? mark.kid.body : mark?.kind === 'folk' ? mark.folk : (prey ?? null);
    if (spot) kid.turnTo(spot.x, spot.z, dt);
    if (kid.since < POINTING) return;
    this.#mark = null;
    const { claim } = this.#sources;
    if (mark?.kind === 'kid') claim(mark.kid.who);
    else if (mark?.kind === 'folk') {
      mark.folk.deplore();
      claim(null);
    } else if (prey) claim(prey.who);
    // Whoever was found may have been the last: then it is told to do something else.
    if (kid.mood === 'pointing') this.#moveOn(kid, prey);
  }

  /** Turns to this side and to that; then it goes up to somebody, or on to the next place. */
  #lookAbout(kid: HidingKid, prey: Prey | null, hidden: readonly HidingKid[]): void {
    if (this.#stay <= 0) {
      // It has walked up to somebody it means.
      if (this.#mark) {
        kid.stay('pointing');
        return;
      }
      const { least, spread } = CONFIG.search;
      this.#stay = least + this.#sources.random() * spread;
      this.#ahead = kid.body.facing;
    }
    const turn = Math.sin((kid.since / this.#stay) * Math.PI * 2) * 1.5;
    kid.body.facing = this.#ahead + turn * Math.min(kid.since * 3, 1);
    if (kid.since < this.#stay) return;
    this.#stay = 0;
    const mark = this.#choose(kid, hidden);
    if (!mark) {
      this.#moveOn(kid, prey);
      return;
    }
    this.#mark = mark;
    this.#approach(kid, mark.kind === 'kid' ? mark.kid.body : mark.folk);
  }

  /** Somebody close by whom it has a mind to point at. */
  #choose(
    { body }: HidingKid,
    hidden: readonly HidingKid[],
  ): Exclude<Mark, { readonly kind: 'prey' }> | null {
    const { random, crowd } = this.#sources;
    const { chance, accuse } = CONFIG.search;
    const { reach } = CONFIG.sight;
    const kid = hidden.find(
      (one) =>
        one.mood === 'hidden' && Math.hypot(one.body.x - body.x, one.body.z - body.z) < reach * 0.6,
    );
    if (kid && random() < chance) return { kind: 'kid', kid };
    if (random() >= accuse) return null;
    const folk = crowd.find(
      (one) =>
        !one.home &&
        !one.walking &&
        !one.seated &&
        !one.sells &&
        Math.hypot(one.x - body.x, one.z - body.z) < reach * 0.5,
    );
    return folk ? { kind: 'folk', folk } : null;
  }

  /** Up to somebody, and no closer than it has to be. */
  #approach(kid: HidingKid, { x, z }: Spot): void {
    const { body } = kid;
    const away = Math.hypot(x - body.x, z - body.z);
    const { reach } = CONFIG.search;
    if (away <= reach) {
      kid.stay('pointing');
      return;
    }
    const share = 1 - reach / away;
    const goal = { x: body.x + (x - body.x) * share, z: body.z + (z - body.z) * share };
    this.#walk(kid, goal);
  }

  /** To another place, where it has not been a moment ago; or to where it has heard something. */
  #moveOn(kid: HidingKid, prey: Prey | null): void {
    const { place, random } = this.#sources;
    const heard = this.#heard;
    this.#heard = null;
    const { from, to, over } = HUNCH;
    const hunch = from + (to - from) * Math.min(this.#time / over, 1);
    const drawn = heard ?? (prey && random() < hunch ? prey : null);
    const { lookouts } = place;
    let next = Math.floor(random() * lookouts.length);
    if (drawn) {
      const far = (spot: Spot): number => Math.hypot(spot.x - drawn.x, spot.z - drawn.z);
      const closest = Math.min(...lookouts.map(far));
      next = lookouts.findIndex((spot) => far(spot) === closest);
    }
    if (next === this.#lookout) next = (next + 1) % lookouts.length;
    this.#lookout = next;
    const goal = lookouts[next];
    if (goal) this.#walk(kid, goal);
  }

  #walk(kid: HidingKid, goal: Spot): void {
    const { paths } = this.#sources;
    this.#stay = 0;
    const way = paths.lead(kid.body, goal);
    const [before = kid.body] = way.slice(-2, -1);
    const yaw = yawTowards(goal.x - before.x, goal.z - before.z);
    kid.go(way, { ...goal, yaw }, 'looking', CONFIG.kid.walk * 1.35);
  }
}
