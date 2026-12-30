import {
  FIRST_HELPER,
  isHelper,
  type HeistPost,
  type HeistRequest,
  type HeistState,
} from '../../../../shared/sandalHeist';
import { YARD_DOGS } from '../../../data/dogs';
import { HEIST_CONFIG } from '../../../data/heist';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import type { PackWatch } from '../../systems/PackWatch';
import type { Stand } from '../group/Stand';
import { WalkPaths } from '../group/WalkPaths';
import { HeistKid, type KidView } from './HeistKid';
import type { HeistPlace } from './HeistPlace';
import { Victim } from './Victim';

export type { HeistKidMood, HeistWord } from './HeistKid';
export type { VictimMood } from './Victim';

export interface HeistCrewSources {
  readonly place: HeistPlace;
  readonly world: CollisionWorld;
  readonly random: () => number;
  readonly pack: Pick<PackWatch, 'hunting' | 'mindOf'> | null;
  /** One of the children does something in the game. */
  readonly ask: (request: HeistRequest) => void;
  /** Whether the player would see it if somebody were different there all at once. */
  readonly sees: (x: number, z: number) => boolean;
}

/** How a round stands for them, a step at a time. */
export interface CrewView {
  readonly state: HeistState | null;
  /** Whether it is a time of day, and a weather, for it. */
  readonly open: boolean;
  /** What the only person in the round is at, in this window or in another one; null without one. */
  readonly person: HeistPost | null;
  readonly appetite: number;
  /** Where the player of this window is. */
  readonly player: Spot;
  /** Whether somebody is on their way home, or gone: the children first, and then the others. */
  readonly isOut: (index: number) => boolean;
}

type SharedView = Omit<KidView, 'role' | 'load' | 'job'>;

const { kid: KID } = HEIST_CONFIG;
/** Whose post is which, by the order of the children: one on the bricks, and one at the gate. */
const POSTS = ['watches', 'lures'] as const;
/** What a dog does that has no time for anybody in the yard. */
const BUSY: readonly string[] = ['begs', 'asleep'];

/** Two spots beside the basket, on the side that the dogs do not come from. */
function refugesOf({ basket, yard }: HeistPlace): readonly Stand[] {
  const [x, z] = [(yard.minX + yard.maxX) / 2, (yard.minZ + yard.maxZ) / 2];
  const away = Math.max(Math.hypot(basket.x - x, basket.z - z), 1e-3);
  const [ax, az] = [(basket.x - x) / away, (basket.z - z) / away];
  return [-1, 1].map((side) => ({
    x: basket.x + ax * 0.55 - az * side * 0.75,
    z: basket.z + az * 0.55 + ax * side * 0.75,
    yaw: Math.atan2(ax, az),
  }));
}

/**
 * The two children who help whoever is alone, and those who wait for their sandals. The window of
 * whoever plays thinks for them and asks for what they do. In any other window of the room they do
 * much the same for the looks of it, and ask for nothing: there `ask` is never heard.
 */
export class HeistCrew {
  readonly kids: readonly HeistKid[];
  readonly victims: readonly Victim[];
  readonly #sources: HeistCrewSources;
  /** For how long the player has been at the post of each child, and has not. */
  readonly #taken = POSTS.map(() => 0);
  readonly #vacant = POSTS.map(() => Infinity);
  /** Those in among the dogs; the same list in every step. */
  readonly #thieves: HeistKid[] = [];
  readonly #thiefSpots: Spot[] = [];
  #state: HeistState | null = null;
  /** The round in which the children play; 0 for none. */
  #round = 0;
  #basket = 0;
  /** Shortly after somebody was noticed the dogs may not be on their feet yet. */
  #scare = 0;
  /** While their heads are turned towards a whistle they have no eyes for the yard either. */
  #whistles = 0;
  #turned = 0;
  /** Whoever stands on the bricks has let them be seen without a whistle, and has not whistled since. */
  #unwarned = false;
  #watched = false;

  constructor(sources: HeistCrewSources) {
    this.#sources = sources;
    const { place, world, random, ask } = sources;
    // Laid out when it is needed first.
    let laid: WalkPaths | null = null;
    const paths = (): WalkPaths =>
      (laid ??= new WalkPaths(world, place.ground, place.meeting, 'heist'));
    const refuges = refugesOf(place);
    this.kids = place.kids.map(
      (home, index) =>
        new HeistKid(FIRST_HELPER + index, home, refuges[index] ?? home, {
          ...{ place, paths, random },
          ask: (act, by, what = 0) => {
            ask({ act, by, what });
          },
          isFree: (pair) => this.#isFree(pair),
        }),
    );
    this.victims = place.victims.map((home, index) => new Victim(index, home, world, random));
  }

  /** The children who are in the yard now, for the dogs. */
  get thieves(): readonly Spot[] {
    return this.#thiefSpots;
  }

  /** Whom the dogs have seen, if it was one of the children. */
  get thief(): HeistKid | null {
    return this.#thieves[0] ?? null;
  }

  /** The dogs have seen somebody: whoever can runs. */
  scare(): void {
    this.#scare = 1;
    if (this.#watched && this.#turned <= 0) this.#unwarned = true;
  }

  step(dt: number, view: CrewView): void {
    const { state, open, player, isOut } = view;
    this.#state = state;
    this.#scare = Math.max(this.#scare - dt, 0);
    this.#turned = Math.max(this.#turned - dt, 0);
    const whistles = state?.whistles.count ?? 0;
    if (whistles > this.#whistles) [this.#turned, this.#unwarned] = [KID.turned, false];
    this.#whistles = whistles;
    this.#watched = view.person === 'watches';
    this.#turnOver(open);
    this.#mindPosts(dt, view.person);
    const basket = state?.basket.length ?? 0;
    const more = basket > this.#basket;
    this.#basket = basket;
    const common = this.#round > 0 ? this.#lookRound(view) : null;
    this.#thieves.length = 0;
    this.#thiefSpots.length = 0;
    this.kids.forEach((kid, index) => {
      kid.think(dt, common && this.#viewOf(kid, index, common));
      if (more && open && !isOut(index)) kid.cheer();
      if (!kid.trespasses) return;
      this.#thieves.push(kid);
      this.#thiefSpots.push(kid.body);
    });
    this.#waitForSandals(dt, player, (index) => isOut(this.kids.length + index));
  }

  reset(): void {
    [this.#round, this.#basket, this.#state] = [0, 0, null];
    for (const kid of this.kids) kid.reset();
  }

  /** The children go along in a round with only one person, and not in one of several. */
  #turnOver(open: boolean): void {
    const state = this.#state;
    const { players = [], phase, round = 0, ending } = state ?? {};
    const plays = open && phase !== 'gather' && players.some(({ who }) => isHelper(who));
    if (plays && round !== this.#round) {
      this.#round = round;
      this.#unwarned = false;
      this.#vacant.fill(Infinity);
      this.#taken.fill(0);
      for (const kid of this.kids) kid.begin();
      return;
    }
    if (plays || this.#round === 0) return;
    this.#round = 0;
    const over = open && phase === 'gather';
    const mood = ending === 'full' ? 'joy' : ending === 'time-up' ? 'slump' : null;
    for (const kid of this.kids) kid.end(over ? mood : null);
  }

  /** A child gives up its post when the player has taken it, and is back when they have left it. */
  #mindPosts(dt: number, person: HeistPost | null): void {
    POSTS.forEach((post, index) => {
      const [taken = 0, vacant = 0] = [this.#taken[index], this.#vacant[index]];
      const there = person === post;
      this.#taken[index] = there ? taken + dt : 0;
      if (this.#taken[index] >= KID.yields) this.#vacant[index] = 0;
      else if (!there) this.#vacant[index] = vacant + dt;
    });
  }

  /** How it stands for both of the children. */
  #lookRound({ state, appetite }: CrewView): SharedView {
    const { pack } = this.#sources;
    const minds = pack ? YARD_DOGS.map((dog) => pack.mindOf(dog)) : [];
    const busy = minds.filter((mind) => BUSY.includes(mind)).length;
    return {
      open: state?.phase === 'heist',
      appetite,
      alarm: this.#scare > 0 || pack?.hunting === true || minds.includes('after-them'),
      listens: minds.includes('listens') && this.#turned <= 0,
      clear: this.#turned > 0 || busy >= Math.min(KID.busy, minds.length),
      cared: !this.#unwarned,
    };
  }

  #viewOf(kid: HeistKid, index: number, common: SharedView): KidView | null {
    const player = this.#state?.players.find(({ who }) => who === kid.who);
    if (!player) return null;
    const { role, load } = player;
    if (role === 'waits' || role === 'ready') return null;
    const own = (this.#vacant[index] ?? 0) >= KID.returns ? POSTS[index] : undefined;
    return { ...common, role, load: load.length, job: own ?? 'sneaks' };
  }

  #isFree(pair: number): boolean {
    const { basket = [], players = [] } = this.#state ?? {};
    if (basket.includes(pair) || players.some(({ load }) => load.includes(pair))) return false;
    return !this.kids.some(({ target }) => target === pair);
  }

  /** The more pairs are back, the more of them have two shoes on; in the end it is everybody. */
  #waitForSandals(dt: number, player: Spot, isOut: (index: number) => boolean): void {
    const { basket = [], goal = 1, phase, ending } = this.#state ?? {};
    const all = phase === 'gather' && (ending === 'full' || ending === 'time-up');
    this.victims.forEach((victim, index) => {
      if (isOut(index)) {
        victim.step(dt);
        return;
      }
      const { x, z } = victim.body;
      // Before the next round the dogs have carried it off again; and so they have by tomorrow.
      if (phase === 'ready' || (!this.#state && !this.#sources.sees(x, z))) victim.lose();
      const share = Math.ceil(((index + 1) * goal) / this.victims.length);
      const back = phase === 'heist' && basket.length >= share;
      victim.think(dt, all || back, player);
    });
  }
}
