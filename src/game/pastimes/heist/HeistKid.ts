import { HEIST_POSTS, HEIST_RULES, type HeistAct } from '../../../../shared/sandalHeist';
import type { HeistPost } from '../../../../shared/sandalHeist';
import { HEIST_CONFIG } from '../../../data/heist';
import type { Spot } from '../../navigation/Spot';
import type { Bounds } from '../../physics/CollisionWorld';
import type { Stand } from '../group/Stand';
import { Walker } from '../group/Walker';
import type { WalkPaths } from '../group/WalkPaths';
import type { HeistPlace } from './HeistPlace';

/**
 * What a child does besides standing about and running: dangles the fish, looks over the hedge from
 * the bricks, whistles, goes on tiptoe or crouches at the hole, bends down to take a pair, and jumps
 * for joy, or holds their head.
 */
export type HeistKidMood =
  'luring' | 'watching' | 'whistling' | 'creeping' | 'taking' | 'joy' | 'slump';
/** What they say as they go to their post, or run for it; the UI has the words. */
export type HeistWord = 'lure' | 'watch' | 'sneak' | 'run';

/** How it stands for one of them, a step at a time. */
export interface KidView {
  /** What the game has of them: where it thinks they are, and what is in their arms. */
  readonly role: HeistPost;
  readonly load: number;
  /** What they are to do now; and whether the round has begun. */
  readonly job: HeistPost;
  readonly open: boolean;
  /** How much the dogs want the fish. */
  readonly appetite: number;
  /** Whether a dog is after somebody; one of them listens; enough of them have other things to do. */
  readonly alarm: boolean;
  readonly listens: boolean;
  readonly clear: boolean;
  /** Whether whoever is on the bricks whistles when they should. */
  readonly cared: boolean;
}

export interface KidSources {
  readonly place: HeistPlace;
  readonly paths: () => WalkPaths;
  readonly random: () => number;
  readonly ask: (act: HeistAct, by: number, what?: number) => void;
  /** Whether a pair still lies there, and nobody else is after it. */
  readonly isFree: (pair: number) => boolean;
}

/** Where they are on their way for a pair: by the basket, at the hole, at the heap, on the way out. */
type Stage = 'home' | 'hole' | 'heap' | 'out';

const { kid: KID } = HEIST_CONFIG;
/** What the room has not answered yet is said again after so long. */
const SAY_AGAIN = 0.5;
const SPOKEN = 2.4;
/** So long the whistle is between the fingers. */
const WHISTLING = 1.1;
/** The bricks are piled so that one gets up from the south: there the steps begin. */
const STEPS = 2;
/** Whoever is this near to where one looks over the hedge stands on them. */
const UP = 0.7;
/** Beside the heap, this far from the pair. */
const BESIDE = 0.55;

const isIn = ({ minX, maxX, minZ, maxZ }: Bounds, { x, z }: Spot): boolean =>
  x > minX && x < maxX && z > minZ && z < maxZ;

/**
 * One of the two children who help: at the gate or on the bricks, unless the player is there; then
 * in through the hedge and out again with a pair, for as long as the dogs have other things to do.
 */
export class HeistKid extends Walker<HeistKidMood> {
  readonly #sources: KidSources;
  readonly #refuge: Stand;
  /** The post they are at, or on their way to; null while they are at none. */
  #post: 'lures' | 'watches' | null = null;
  #stage: Stage = 'home';
  #target: number | null = null;
  #playing = false;
  #fleeing = false;
  #rest = 0;
  #peered = 0;
  #calm = 0;
  /** Until the fish is waved again; and how little the dogs want it by then. */
  #keeps: number;
  /** For how long a dog has listened, how long it takes them to notice, and to get their breath. */
  #heard = 0;
  #notices: number;
  #breath = 0;
  #sinceSaid = Infinity;
  #word: HeistWord | null = null;
  #spoken = 0;

  /** `refuge` is where they run from the dogs. */
  constructor(who: number, home: Stand, refuge: Stand, sources: KidSources) {
    super(who, home, ['luring', 'watching', 'creeping']);
    this.#sources = sources;
    this.#refuge = refuge;
    this.#keeps = this.#draw(KID.lure.keeps);
    this.#notices = this.#draw(KID.watch);
  }

  /** What they say just now. */
  get word(): HeistWord | null {
    return this.#spoken > 0 ? this.#word : null;
  }

  /** Whether they run from the dogs. */
  get flees(): boolean {
    return this.#fleeing;
  }

  /** The pair they are after. */
  get target(): number | null {
    return this.#target;
  }

  /** Whether they are in among the dogs. */
  get trespasses(): boolean {
    return this.#playing && isIn(this.#sources.place.yard, this.body);
  }

  begin(): void {
    this.#forget();
    this.#playing = true;
  }

  /** The round is over: a cheer, or two hands on the head, and back to the others. */
  end(mood: 'joy' | 'slump' | null): void {
    if (!this.#playing) return;
    this.#forget();
    if (mood) this.stay(mood);
    else this.#goHome();
  }

  /** Whoever only looks on is glad of every pair. */
  cheer(): void {
    if (!this.#playing && this.mood === 'idle') this.stay('joy');
  }

  reset(): void {
    this.#forget();
    this.put(this.home, 'idle');
  }

  /** One step; `view` is null while they are in no round. */
  think(dt: number, view: KidView | null): void {
    this.step(dt);
    this.#spoken = Math.max(this.#spoken - dt, 0);
    this.#rest = Math.max(this.#rest - dt, 0);
    this.#breath = Math.max(this.#breath - dt, 0);
    this.#sinceSaid += dt;
    if ((this.mood === 'joy' || this.mood === 'slump') && this.since > KID.joy) this.#goHome();
    if (!this.#playing || !view) return;
    this.#calm = view.alarm ? 0 : this.#calm + dt;
    if (view.alarm && this.#isExposed) this.#flee(view);
    if (this.#fleeing) {
      if (this.walks || this.#calm < KID.calm) return;
      this.#fleeing = false;
    }
    if (this.#post !== null) this.#tend(dt, view, this.#post);
    else if (view.job !== 'sneaks' && view.load === 0 && this.#stage === 'home') {
      if (this.#calm >= KID.calm) this.#takePost(view.job);
    } else this.#sneak(dt, view);
  }

  #forget(): void {
    [this.#playing, this.#fleeing, this.#post, this.#target] = [false, false, null, null];
    [this.#stage, this.#rest, this.#calm, this.#breath] = ['home', 0, KID.calm, 0];
  }

  #say(word: HeistWord): void {
    [this.#word, this.#spoken] = [word, SPOKEN];
  }

  #draw({ least, spread }: { readonly least: number; readonly spread: number }): number {
    return least + this.#sources.random() * spread;
  }

  /** Whether they stand where a dog could get at them: neither up on the bricks nor in safety. */
  get #isExposed(): boolean {
    if (this.#fleeing || this.#post === 'watches') return false;
    return this.#post === 'lures' || this.#stage !== 'home';
  }

  #flee({ load, cared }: KidView): void {
    this.#say('run');
    if (this.#post === 'lures') this.#sources.ask('post', this.who, HEIST_POSTS.indexOf('sneaks'));
    else this.#rest = this.#draw(KID.scared) + (cared ? 0 : KID.rest.longer);
    [this.#fleeing, this.#post, this.#target, this.#stage] = [true, null, null, 'home'];
    this.go(this.#wayOut(this.#refuge), this.#refuge, 'idle', KID.run - KID.load * load);
  }

  /** Out of the yard through the hole, or down from the bricks by the steps, and on from there. */
  #wayOut(to: Spot): Spot[] {
    const { place, paths } = this.#sources;
    const { inside, outside } = place.hole;
    if (isIn(place.yard, this.body))
      return [...paths().lead(this.body, inside), outside, ...paths().lead(outside, to)];
    const foot = this.#steps;
    if (this.body.awayFrom(place.lookout.x, place.lookout.z) < UP)
      return [foot, ...paths().lead(foot, to)];
    return paths().lead(this.body, to);
  }

  /** Whoever is at the hole looks in there. */
  get #towardsYard(): number {
    const { inside, outside } = this.#sources.place.hole;
    return Math.atan2(outside.x - inside.x, outside.z - inside.z);
  }

  /** Where the steps up the bricks begin. */
  get #steps(): Spot {
    const { x, z } = this.#sources.place.lookout;
    return { x, z: z + STEPS };
  }

  #goHome(load = 0): void {
    const goal = this.#playing ? this.#refuge : this.home;
    this.go(this.#wayOut(goal), goal, 'idle', KID.run - KID.load * load);
  }

  #takePost(post: 'lures' | 'watches'): void {
    const { place, paths } = this.#sources;
    const goal = post === 'lures' ? place.lure : place.lookout;
    [this.#post, this.#rest] = [post, 0];
    this.#say(post === 'lures' ? 'lure' : 'watch');
    const way =
      post === 'lures'
        ? paths().lead(this.body, goal)
        : [...paths().lead(this.body, this.#steps), goal];
    this.go(way, goal, post === 'lures' ? 'luring' : 'watching', KID.run);
  }

  /** At their post, for as long as nobody else is. */
  #tend(dt: number, view: KidView, post: 'lures' | 'watches'): void {
    if (view.job !== post) {
      this.#sources.ask('post', this.who, HEIST_POSTS.indexOf('sneaks'));
      this.#post = null;
      this.#say('sneak');
      this.#stage = 'home';
      this.#goHome();
      return;
    }
    if (this.walks) return;
    if (view.role !== post) {
      if (this.#sinceSaid < SAY_AGAIN) return;
      this.#sinceSaid = 0;
      this.#sources.ask('post', this.who, HEIST_POSTS.indexOf(post));
    } else if (view.open) {
      if (post === 'lures') this.#lure(view);
      else this.#keepWatch(dt, view);
    }
  }

  /** The fish is kept moving: well enough, most of the time. */
  #lure({ appetite, alarm }: KidView): void {
    const { keeps, dreams, overdoes, rest } = KID.lure;
    if (alarm || this.#rest > 0 || appetite >= this.#keeps) return;
    this.#sources.ask('wave', this.who);
    this.#rest = this.#draw(rest);
    this.#keeps = this.#draw(keeps);
    // Until they really want it, one thinks of nothing else.
    if (appetite + HEIST_RULES.fish.wave < keeps.least) return;
    const luck = this.#sources.random();
    if (luck < overdoes) this.#keeps = 1;
    else if (luck < overdoes + dreams.chance) this.#rest = this.#draw(dreams);
  }

  #keepWatch(dt: number, { listens, alarm }: KidView): void {
    if (this.mood === 'whistling' && this.since > WHISTLING) this.stay('watching');
    if (!listens || alarm) {
      this.#heard = 0;
      return;
    }
    this.#heard += dt;
    if (this.#heard < this.#notices || this.#breath > 0) return;
    const { late } = KID.watch;
    this.#sources.ask('whistle', this.who);
    this.#breath = HEIST_RULES.whistle + 0.2;
    this.#notices = this.#draw(this.#sources.random() < late.chance ? late : KID.watch);
    this.stay('whistling');
  }

  #sneak(dt: number, view: KidView): void {
    const { stage } = this;
    if (this.mood === 'taking') {
      if (this.since < HEIST_RULES.take || this.#target === null) return;
      this.#sources.ask('take', this.who, this.#target);
      const more = view.clear && view.load + 1 < HEIST_RULES.arms;
      if (!more || this.#sources.random() >= KID.second || !this.#creepTo(this.#freePair()))
        this.#creepOut();
    } else if (this.walks) {
      // A dog looks round: better to try another time.
      if (stage === 'heap' && !view.clear) this.#creepOut();
    } else if (stage === 'out') {
      this.#stage = view.load > 0 || view.job !== 'sneaks' ? 'home' : 'hole';
      if (this.#stage === 'home') this.#goHome(view.load);
      else this.stay('creeping', this.#towardsYard);
    } else if (stage === 'home') this.#beHome(view);
    else this.#peer(dt, view);
  }

  get stage(): Stage {
    return this.#stage;
  }

  /** At the basket: in goes what they have; a breath, and off to the hole again. */
  #beHome({ load, cared, job }: KidView): void {
    if (load > 0) {
      const { rest } = KID;
      if (this.#sinceSaid < SAY_AGAIN) return;
      this.#sinceSaid = 0;
      this.#sources.ask('unload', this.who);
      this.#rest = this.#draw(rest) + (cared ? 0 : rest.longer);
      return;
    }
    if (this.#rest > 0 || job !== 'sneaks' || this.#calm < KID.calm) return;
    const goal = { ...this.#sources.place.hole.outside, yaw: this.#towardsYard };
    this.#stage = 'hole';
    this.#peered = 0;
    this.go(this.#sources.paths().lead(this.body, goal), goal, 'creeping', KID.run);
  }

  /** Before the hole, until the dogs are really busy. */
  #peer(dt: number, { clear, open, job }: KidView): void {
    if (job !== 'sneaks') {
      this.#stage = 'home';
      this.#goHome();
      return;
    }
    this.#peered = clear && open ? this.#peered + dt : 0;
    if (this.#peered < KID.peer) return;
    this.#peered = 0;
    this.#creepTo(this.#freePair());
  }

  /** One of those that nobody has or is after; null if there is none left. */
  #freePair(): number | null {
    const { place, isFree, random } = this.#sources;
    const free = place.heap.flatMap((_, pair) => (isFree(pair) ? [pair] : []));
    return free[Math.floor(random() * free.length)] ?? null;
  }

  /** On tiptoe to a pair. Returns whether there is one. */
  #creepTo(target: number | null): boolean {
    const { place, paths } = this.#sources;
    const pair = target === null ? undefined : place.heap[target];
    if (!pair) return false;
    const { inside } = place.hole;
    const away = Math.max(Math.hypot(inside.x - pair.x, inside.z - pair.z), 1e-3);
    const share = Math.min(BESIDE / away, 1);
    const beside = {
      x: pair.x + (inside.x - pair.x) * share,
      z: pair.z + (inside.z - pair.z) * share,
    };
    const goal = { ...beside, yaw: Math.atan2(beside.x - pair.x, beside.z - pair.z) };
    [this.#target, this.#stage] = [target, 'heap'];
    const way = isIn(place.yard, this.body)
      ? paths().lead(this.body, goal)
      : [inside, ...paths().lead(inside, goal)];
    this.go(way, goal, 'taking', KID.creep, 'creeping');
    return true;
  }

  #creepOut(): void {
    const { place, paths } = this.#sources;
    const { inside, outside } = place.hole;
    [this.#target, this.#stage] = [null, 'out'];
    const goal = { ...outside, yaw: Math.atan2(inside.x - outside.x, inside.z - outside.z) };
    const way = [...paths().lead(this.body, inside), outside];
    this.go(way, goal, 'creeping', KID.creep, 'creeping');
  }
}
