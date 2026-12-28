import { RAID_RULES, type RaidPlayer } from '../../../../shared/gardenRaid';
import { RAID_CONFIG as CONFIG } from '../../../data/raid';
import type { Spot } from '../../navigation/Spot';
import type { Stand } from '../group/Stand';
import { Walker } from '../group/Walker';
import type { WalkPaths } from '../group/WalkPaths';
import type { Granny } from './Granny';
import type { RipeSpot } from './RaidPlace';

/** `peeking`: waits at the road for a chance. `picking`: bent over a bed. `sorry`: was caught. */
export type RaiderMood = 'peeking' | 'picking' | 'sorry' | 'joy';

/** What a child has to know of the garden to go in. */
export interface RaiderSources {
  readonly paths: () => WalkPaths;
  readonly random: () => number;
  readonly ripe: readonly RipeSpot[];
  readonly basket: Spot;
  readonly granny: Granny;
  /** Whether somebody has been there already, or is on the way there. */
  readonly isTaken: (spot: number) => boolean;
  /** They pull something out of the earth, or are back at the basket with it. */
  readonly pick: (who: number, spot: number) => void;
  readonly unload: (who: number) => void;
}

const { kid: KID } = CONFIG;
/** Something this near to her is left where it is, as long as she is awake. */
const TOO_NEAR = 8;
const JOY = 2.4;
/** What the server has not answered yet is said again after so long. */
const SAY_AGAIN = 0.5;

/** One of the children of the village who come along: in on tiptoe, and out again as fast as can be. */
export class Raider extends Walker<RaiderMood> {
  readonly #sources: RaiderSources;
  /** What they are after now; null while they are after nothing. */
  target: number | null = null;
  #rest = 0;
  #picked = false;
  #playing = false;
  #flees = false;
  #caught = false;
  #sinceDrop = Infinity;

  constructor(who: number, home: Stand, sources: RaiderSources) {
    super(who, home, ['peeking']);
    this.#sources = sources;
  }

  /** Whether they run for it, for whoever shows how they move. */
  get flees(): boolean {
    return this.mood === 'running' && this.#flees;
  }

  /** The round begins: they wait their turn, the first of them not for long. */
  begin(order: number): void {
    this.#playing = true;
    this.#picked = false;
    this.target = null;
    this.#rest = 1.5 + order * 3.5;
    this.#goHome(false);
  }

  /** The round is over: a cheer, wherever they are, and home. */
  end(): void {
    if (!this.#playing) return;
    this.#playing = false;
    this.target = null;
    this.stay('joy');
  }

  reset(): void {
    this.#playing = false;
    this.target = null;
    this.put(this.home, 'idle');
  }

  /** One step. `state` is how the game has them; before anybody may go in it is `ready` or so. */
  think(dt: number, state: RaidPlayer | null, open: boolean): void {
    this.step(dt);
    if (this.mood === 'joy' && this.since > JOY) this.#goHome(false);
    if (!this.#playing || !state || !open) return;
    const caught = state.role === 'sorry';
    if (caught && !this.#caught) {
      this.target = null;
      this.#picked = false;
      this.stay('sorry');
    }
    this.#caught = caught;
    if (caught) {
      this.#beSorry(dt);
      return;
    }
    if (this.mood === 'picking') {
      if (this.since < RAID_RULES.pick || this.target === null) return;
      this.#sources.pick(this.who, this.target);
      this.target = null;
      this.#picked = true;
      this.#goHome(false);
      return;
    }
    if (this.#isAfraid) {
      this.target = null;
      this.#goHome(true);
      return;
    }
    if (this.mood !== 'peeking' && this.mood !== 'idle') return;
    if (state.load.length > 0) {
      this.#drop(dt);
      return;
    }
    if (this.#picked) {
      this.#picked = false;
      const { least, spread } = KID.rest;
      this.#rest = least + this.#sources.random() * spread;
    }
    this.#rest -= dt;
    if (this.#rest <= 0) this.#setOut();
  }

  /** She is awake and near, and they are still in the garden: better to run. */
  get #isAfraid(): boolean {
    if (this.mood !== 'running' || this.#flees || this.target === null) return false;
    const { granny } = this.#sources;
    if (granny.quarry === this.who) return true;
    if (!granny.awake || granny.busy) return false;
    return Math.hypot(granny.body.x - this.body.x, granny.body.z - this.body.z) < KID.fear;
  }

  /** Caught: stands there with folded arms for a while, and then has to go back to the basket. */
  #beSorry(dt: number): void {
    if (this.mood === 'sorry') {
      if (this.since > CONFIG.sorry) this.#goHome(false);
    } else if (this.mood !== 'running') this.#drop(dt);
  }

  /** At the basket: into it with what they have. Said again until it has been heard. */
  #drop(dt: number): void {
    this.#sinceDrop += dt;
    if (this.#sinceDrop < SAY_AGAIN) return;
    this.#sinceDrop = 0;
    this.#sources.unload(this.who);
  }

  /** In, to something that nobody else is after: rather near than far, and not beside her. */
  #setOut(): void {
    const { ripe, isTaken, granny, random, paths } = this.#sources;
    const { body } = granny;
    const free = ripe
      .map(({ stand }, index) => ({ index, stand, by: stand.z - random() * 9 }))
      .filter(({ index, stand }) => {
        const beside = Math.hypot(stand.x - body.x, stand.z - body.z) < TOO_NEAR;
        return !isTaken(index) && !(granny.awake && beside);
      })
      .sort((one, two) => two.by - one.by);
    const [next] = free;
    if (!next) {
      this.#rest = 2;
      return;
    }
    this.target = next.index;
    const goal = { ...next.stand, yaw: 0 };
    this.#flees = false;
    this.go(paths().lead(this.body, goal), goal, 'picking', KID.creep);
  }

  #goHome(inFear: boolean): void {
    this.#flees = inFear;
    const { paths } = this.#sources;
    const { body, home } = this;
    const then = this.#playing ? 'peeking' : 'idle';
    const loaded = this.#picked;
    // On tiptoe until they are caught at it; with something in their arms a little faster.
    const pace = inFear ? KID.run : loaded ? KID.creep * 1.3 : KID.creep;
    this.go(paths().lead(body, home), home, then, pace);
  }
}
