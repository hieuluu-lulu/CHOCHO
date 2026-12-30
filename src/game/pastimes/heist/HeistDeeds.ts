import { HEIST_POSTS, HEIST_RULES, type HeistAct } from '../../../../shared/sandalHeist';
import { HEIST_CONFIG as CONFIG } from '../../../data/heist';
import type { PastimeAction } from '../../../data/pastimes';
import type { Spot } from '../../navigation/Spot';
import type { Point3 } from '../../physics/CollisionWorld';
import type { PackWatch } from '../../systems/PackWatch';
import { away, type PastimeEvent, type Performer } from '../Pastime';
import type { HeistPlace } from './HeistPlace';
import type { HeistSeat } from './HeistSeat';
import type { PostKeeper } from './PostKeeper';

export interface DeedSources {
  readonly place: HeistPlace;
  readonly seat: HeistSeat;
  readonly posts: PostKeeper;
  readonly pack: Pick<PackWatch, 'rustle'> | null;
  readonly emit: (event: PastimeEvent) => void;
  /** The game has been asked for something: it may stand otherwise by now. */
  readonly onAsked: () => void;
}

/** What the room has not answered yet is asked again after so long. */
const ASK_AGAIN = 0.4;

/** What the player does in a round, each at their post: the fish, the whistle, and the sandals. */
export class HeistDeeds {
  readonly #sources: DeedSources;
  /** Which pair they could take now. */
  #pair: number | null = null;
  /** Until they have their hands free again, and their breath to whistle. */
  #busy = 0;
  #breath = 0;
  #sinceBasket = Infinity;
  #sincePost = Infinity;
  /** The post that they have told the others of last. */
  #told = -1;

  constructor(sources: DeedSources) {
    this.#sources = sources;
  }

  /** Seconds until they can whistle again. */
  get breath(): number {
    return this.#breath;
  }

  /** Where the pair lies that they would take now. */
  get mark(): Spot | null {
    return this.#pair === null ? null : (this.#sources.place.heap[this.#pair] ?? null);
  }

  /** What they can do where they stand. */
  get action(): PastimeAction | null {
    const { post } = this.#sources.posts;
    if (post === 'lures') return 'dangleFish';
    if (post === 'watches') return this.#breath <= 0 ? 'whistleOut' : null;
    return this.#pair !== null && this.#busy <= 0 ? 'takeSandals' : null;
  }

  forget(): void {
    [this.#pair, this.#busy, this.#breath, this.#told] = [null, 0, 0, -1];
  }

  /** Does that; nothing for whatever belongs to no post. */
  act(action: PastimeAction, player: Performer): void {
    if (action === 'takeSandals') this.#take(player);
    else if (action === 'whistleOut') {
      this.#breath = HEIST_RULES.whistle;
      this.#ask('whistle');
      this.#sources.emit('whistleOut');
    } else if (action === 'dangleFish' && this.#busy <= 0) {
      this.#busy = HEIST_RULES.fish.rest;
      this.#ask('wave');
      this.#sources.emit('dangle');
    }
  }

  step(dt: number): void {
    this.#busy = Math.max(this.#busy - dt, 0);
    this.#breath = Math.max(this.#breath - dt, 0);
    this.#sinceBasket += dt;
    this.#sincePost += dt;
    this.#pair = null;
  }

  /** What there is to do by itself where they stand: another post, and a basket for what they have. */
  look(position: Point3): void {
    this.#goToPost(position);
    const { seat, place } = this.#sources;
    if (!seat.isOn) return;
    this.#pair = this.#nearest(position);
    if (seat.load === 0 || this.#sinceBasket < ASK_AGAIN) return;
    if (away(position, place.basket) > CONFIG.basket) return;
    this.#sinceBasket = 0;
    this.#ask('unload');
  }

  #ask(act: HeistAct, what = 0): void {
    this.#sources.seat.ask(act, what);
    this.#sources.onAsked();
  }

  /** The others are told where the player stands, once that is something else than before. */
  #goToPost(position: Point3): void {
    const { posts, seat, onAsked } = this.#sources;
    const post = posts.look(position);
    if (seat.me?.role === post) return;
    const what = HEIST_POSTS.indexOf(post);
    if (what === this.#told && this.#sincePost < ASK_AGAIN) return;
    [this.#told, this.#sincePost] = [what, 0];
    seat.ask('post', what);
    onAsked();
  }

  /** Down to a pair, and up into the arms with it. */
  #take(player: Performer): void {
    const { mark } = this;
    if (this.#pair === null || !mark) return;
    const { x, z } = player.position;
    player.face(Math.atan2(x - mark.x, z - mark.z));
    this.#busy = HEIST_RULES.take;
    this.#ask('take', this.#pair);
    this.#sources.pack?.rustle();
    this.#pair = null;
    this.#sources.emit('snatch');
  }

  /** The nearest pair within reach that still lies there; null for whoever can carry no more. */
  #nearest(position: Point3): number | null {
    const { seat, posts, place } = this.#sources;
    const { state } = seat;
    if (!state || posts.post !== 'sneaks' || seat.load >= HEIST_RULES.arms) return null;
    let [nearest, found]: [number, number | null] = [CONFIG.reach, null];
    place.heap.forEach((spot, pair) => {
      const distance = away(position, spot);
      if (distance >= nearest || state.basket.includes(pair)) return;
      if (state.players.some(({ load }) => load.includes(pair))) return;
      [nearest, found] = [distance, pair];
    });
    return found;
  }
}
