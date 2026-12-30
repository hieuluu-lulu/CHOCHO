import { isHelper, type HeistPost, type HeistState } from '../../../../shared/sandalHeist';
import { HEIST_CONFIG as CONFIG, type HeistLine } from '../../../data/heist';
import type { PastimeAction } from '../../../data/pastimes';
import type { GameBoard } from '../../GameplayHud';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld, Point3 } from '../../physics/CollisionWorld';
import type { PackScene, PackWatch } from '../../systems/PackWatch';
import { BoardKeeper } from '../group/BoardKeeper';
import type { Fellow } from '../group/Fellow';
import { Homegoers, walkerGoesHome, type Heavens, type WaysHome } from '../group/Homegoers';
import { away, type OnPastime, type Pastime, type Performer } from '../Pastime';
import { HeistCrew } from './HeistCrew';
import { HeistDeeds } from './HeistDeeds';
import { dogOf, lineOf, outcomeOf } from './heistLines';
import type { HeistPlace } from './HeistPlace';
import { HeistSeat } from './HeistSeat';
import type { HeistRoom } from './HeistTable';
import { HeistTidings } from './HeistTidings';
import { heistView } from './heistView';
import { isInHole, isWithin, PostKeeper } from './PostKeeper';
import { PackNews } from './PackNews';
import { victimGoesHome } from './Victim';

/** As much of the dogs as a game has to know. */
export type Pack = Pick<
  PackWatch,
  'doubt' | 'hunting' | 'mindOf' | 'rustle' | 'whistle' | 'bolt' | 'treat' | 'step'
>;

export interface HeistSources {
  readonly place: HeistPlace;
  readonly world: CollisionWorld;
  readonly random: () => number;
  /** The player's place in the room; null outside of one. */
  readonly seat: () => number | null;
  readonly name: () => string;
  readonly room: HeistRoom | null;
  readonly fellows: () => readonly Fellow[];
  /** Whether it is day, and dry: else the dogs have the yard to themselves. */
  readonly open: () => boolean;
  readonly hush: Heavens;
  /** How the children and the others get home; null where no way is laid out. */
  readonly ways: WaysHome | null;
  readonly emit: OnPastime;
  readonly pack: Pack | null;
}

/** Tells the people by the yard from those of other games: it says who lives where. */
const HOMES = 8801;

/**
 * Lấy lại dép. One dangles dried fish at the gate of ông Cửu, one keeps an eye on his dogs from a pile
 * of bricks, and the others crawl through the hedge for the sandals of half the village. What one is
 * at goes by where one stands. Alone one has two children along, who do whatever the player does not.
 * The rules are the referee's, see `shared/sandalHeist`; the dogs mind themselves, see `PackWatch`.
 */
export class SandalHeist implements Pastime {
  readonly id = 'heist';
  readonly target = 'heist';
  /** The dogs are what it is about: with one of them after the player it goes on. */
  readonly braves = true;
  readonly carries = null;
  readonly crew: HeistCrew;
  /** Everybody on their way home: the children, and then those with one bare foot. */
  readonly homegoers: Homegoers;
  readonly #sources: HeistSources;
  readonly #seat: HeistSeat;
  readonly #boards = new BoardKeeper();
  readonly #tidings: HeistTidings;
  readonly #news: PackNews;
  readonly #posts: PostKeeper;
  readonly #deeds: HeistDeeds;
  #inside = false;
  /** How long the player has been away from the yard. */
  #gone = 0;
  /** The dog that has caught sight of somebody last, by name. */
  #barker: string | null = null;

  constructor(sources: HeistSources) {
    this.#sources = sources;
    const { place, world, random, pack, hush, emit } = sources;
    const seat = new HeistSeat(sources);
    this.#seat = seat;
    this.#posts = new PostKeeper(place, world);
    this.#tidings = new HeistTidings({
      nameOf: (who) => seat.nameOf(who),
      emit: (event) => {
        emit(event, this.id);
      },
    });
    this.#deeds = new HeistDeeds({
      ...{ place, seat, pack, posts: this.#posts },
      emit: (event) => {
        emit(event, this.id);
      },
      onAsked: () => {
        this.#look();
      },
    });
    this.#news = new PackNews({
      ...{ place, pack },
      spotOf: (who) => this.#spotOf(who),
      speaksFor: (who) => who === seat.self || (isHelper(who) && seat.isAlone),
    });
    this.crew = new HeistCrew({
      ...{ place, world, random, pack },
      sees: (x, z) => hush.sees(x, z),
      ask: (request) => {
        seat.askFor(request);
      },
    });
    const { kids, victims } = this.crew;
    const people = [
      ...kids.map((kid) => walkerGoesHome(kid)),
      ...victims.map((victim) => victimGoesHome(victim)),
    ];
    this.homegoers = new Homegoers(people, hush, sources.ways, HOMES);
  }

  get active(): boolean {
    return this.#seat.me !== null;
  }

  /** Whoever does not play is told that the others are about to. */
  get attended(): boolean {
    return (
      this.#seat.me === null && this.#seat.state?.phase === 'gather' && this.#seat.state.round === 0
    );
  }

  /** Whether the player is in a round that goes on, or is about to. */
  get plays(): boolean {
    return this.#seat.plays;
  }

  /** Whether a dog is after the player, in a round. */
  get hunted(): boolean {
    return this.plays && this.#sources.pack?.hunting === true;
  }

  get action(): PastimeAction | null {
    const state = this.#seat.state;
    if (!this.#seat.me) return state ? 'joinHeist' : 'callHeist';
    if (state?.phase === 'gather') {
      if (this.#seat.me.role !== 'ready') return 'againHeist';
      return this.#seat.isShared ? 'startHeist' : null;
    }
    // With a dog after them everybody has both hands full with running.
    return this.#seat.isOn && !this.hunted ? this.#deeds.action : null;
  }

  /** Nobody leaves the others in the middle of a round by pressing the wrong button. */
  get other(): PastimeAction | null {
    return this.#seat.me && !this.plays ? 'leaveHeist' : null;
  }

  get line(): HeistLine {
    const [state, me] = [this.#seat.state, this.#seat.me];
    if (!state || !me) return 'called';
    if (state.phase === 'gather') return me.role === 'ready' ? 'waiting' : outcomeOf(state);
    if (!this.plays) return 'nextRound';
    const { pack } = this.#sources;
    const situation = {
      ...{ state, pack, post: this.#posts.post, load: this.load, inside: this.#inside },
      ...{ hunted: this.hunted, doubt: pack?.doubt ?? 0, appetite: this.appetite },
      ...{ breath: this.#deeds.breath, strays: this.#gone > 2 },
    };
    return lineOf(situation, this.#tidings.note);
  }

  /** Whoever has called, or has just done something; or the dog that has heard them. */
  get subject(): string | null {
    const { line } = this;
    const dog = dogOf(line, this.#sources.pack, this.#barker);
    if (dog !== null) return dog;
    if (line === this.#tidings.note) return this.#tidings.subject;
    const caller = this.#seat.state?.players.find(({ role }) => role === 'ready');
    return caller && line === 'called' ? this.#seat.nameOf(caller.who) : null;
  }

  get count(): number | null {
    const state = this.#seat.state;
    return state && state.phase !== 'gather' ? state.basket.length : null;
  }

  get total(): number | null {
    const state = this.#seat.state;
    return state && state.phase !== 'gather' ? state.goal : null;
  }

  /** How sure the dogs are of the player; at the gate, how much they want the fish. */
  get gauge(): number | null {
    if (!this.#seat.isOn) return null;
    if (this.#posts.post === 'lures') return this.appetite;
    return this.#inside ? (this.#sources.pack?.doubt ?? 0) : null;
  }

  /** What the player is at; null while they are in no round. */
  get post(): HeistPost | null {
    return this.plays ? this.#posts.post : null;
  }

  /** How many pairs the player has in their arms. */
  get load(): number {
    return this.#seat.load;
  }

  /** How much the dogs want the fish by now, from 0 to 1. */
  get appetite(): number {
    return this.#news.appetite;
  }

  /** Whether the player goes on tiptoe among the dogs: not with one of them after them. */
  get creeps(): boolean {
    return this.plays && this.#inside && this.#posts.post === 'sneaks' && !this.hunted;
  }

  /** How fast the player walks, and how fast they run; null at their own pace. */
  get stroll(): number | null {
    if (!this.plays || this.hunted) return null;
    if (isInHole(this.#sources.place, this.#posts.feet)) return CONFIG.crawl;
    return this.creeps ? CONFIG.creep : null;
  }

  get haste(): number | null {
    if (!this.plays || this.hunted) return null;
    if (isInHole(this.#sources.place, this.#posts.feet)) return CONFIG.crawl;
    return this.load > 0 ? CONFIG.run - CONFIG.load * this.load : null;
  }

  /** The pair that the player would take now, for whoever marks it. */
  get mark(): Spot | null {
    return this.#deeds.mark;
  }

  /** Whether everybody of the village has gone home for the night. */
  get deserted(): boolean {
    return this.homegoers.left;
  }

  /** How the game stands, for whoever draws it; null while nobody plays. */
  get state(): HeistState | null {
    return this.#seat.state;
  }

  /** What the dogs have to know of it; null while no round goes on. */
  get scene(): PackScene | null {
    return this.#news.sceneOf(
      this.#seat.left,
      this.plays,
      this.#seat.isAlone ? this.crew.thieves : [],
    );
  }

  /** What the HUD shows of the game; the same object until something of it changes. */
  get board(): GameBoard | null {
    const seat = this.#seat;
    const { state } = seat;
    if (!seat.me || !state) return this.#boards.show(null);
    const { phase, players } = state;
    return this.#boards.show({
      ...{ game: 'heist', phase, players, left: seat.left, self: seat.self, blind: null },
      heist: heistView(state, this.post, this.appetite, this.#deeds.breath, this.#sources.pack),
      nameOf: (who) => seat.nameOf(who),
    });
  }

  /** The dogs have caught sight of the player, or of a child: whoever can runs. */
  raise(whom: 'player' | 'thief', dog: string): void {
    if (!this.#seat.isOn) return;
    this.#barker = dog;
    if (whom === 'player') {
      this.#seat.ask('alarm');
      this.#sources.emit('alarm', this.id);
    } else if (this.crew.thief)
      this.#seat.askFor({ act: 'alarm', by: this.crew.thief.who, what: 0 });
    this.crew.scare();
    this.#look();
  }

  /** One of them has the player by the shorts: whatever they had goes back onto the heap. */
  suffer(): void {
    if (!this.#seat.isOn) return;
    this.#seat.ask('bitten');
    this.#look();
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || this.#seat.me || this.deserted || !this.#sources.open()) return Infinity;
    const distance = away(player, this.#sources.place.meeting);
    return distance <= CONFIG.join ? distance : Infinity;
  }

  interact(player: Performer): void {
    const { action } = this;
    if (action === null) return;
    if (this.plays) {
      this.#deeds.act(action, player);
      return;
    }
    // To call the others, to join them, or to begin before the time is up.
    this.#seat.ask('call');
    this.#sources.emit('ask', this.id);
    this.#look();
  }

  interactOther(): void {
    if (this.other === 'leaveHeist') this.leave();
  }

  update(dt: number, player: Performer): void {
    this.#deeds.step(dt);
    this.#tidings.step(dt);
    this.#news.step(dt);
    this.#chooseTable();
    this.#seat.step(dt);
    this.#look();
    this.#closeUp(dt);
    this.crew.step(dt, {
      ...{ state: this.#seat.state, open: this.#sources.open(), appetite: this.appetite },
      ...{ person: this.#person, player: player.position },
      isOut: (index) => this.homegoers.isGone(index) || this.homegoers.isLeaving(index),
    });
    // What the children have just done is known at once.
    this.#look();
    if (!this.#seat.me) return;
    this.#inside = isWithin(this.#sources.place.yard, player.position);
    if (this.plays) this.#deeds.look(player.position);
    if (this.#strays(dt, player.position)) this.leave();
  }

  leave(): void {
    if (!this.#seat.me) return;
    this.#seat.ask('quit');
    this.#stop();
  }

  reset(): void {
    this.leave();
    if (!this.#seat.isShared) this.crew.reset();
  }

  /** What the only person in the round is at, for the children; null without one. */
  get #person(): HeistPost | null {
    return this.#seat.isAlone ? this.#posts.post : this.#seat.personAt;
  }

  #spotOf(who: number): Spot | null {
    if (isHelper(who)) return this.crew.kids.find((kid) => kid.who === who)?.body ?? null;
    if (who === this.#seat.self) return this.#posts.feet;
    return this.#seat.feetOf(who);
  }

  /** In a room its game counts, outside of one the player's own. */
  #chooseTable(): void {
    if (!this.#seat.moves) return;
    this.leave();
    this.#seat.move();
    this.#news.hear(null);
  }

  /** Nothing of the game is left to the player. */
  #stop(): void {
    this.#seat.forget();
    this.#deeds.forget();
    [this.#inside, this.#gone, this.#barker] = [false, 0, null];
    this.#tidings.forget();
  }

  /** Looks how the game stands, and what has happened in it since. */
  #look(): void {
    const turn = this.#seat.look();
    if (!turn) return;
    const { state, me } = this.#seat;
    this.#news.hear(state);
    if (!me || !state) {
      this.#stop();
      return;
    }
    const { before, was } = turn;
    if (state.phase === 'ready' && before?.phase !== 'ready') {
      this.#gone = 0;
      this.#deeds.forget();
      this.#posts.forget();
    }
    if (before && was) this.#tidings.hear(state, before, this.#seat.self);
  }

  /** Whether the player has gone far away, or stayed away for long: then they do not play on. */
  #strays(dt: number, { x, z }: Point3): boolean {
    const { minX, maxX, minZ, maxZ } = this.#sources.place.ground;
    const out = Math.hypot(Math.max(minX - x, 0, x - maxX), Math.max(minZ - z, 0, z - maxZ));
    const { room, far, time } = CONFIG.outside;
    this.#gone = out > room && this.plays ? this.#gone + dt : 0;
    return out > far || this.#gone > time;
  }

  /** In the evening, and when it storms, everybody goes home, and the dogs have the yard to themselves. */
  #closeUp(dt: number): void {
    const closed = !this.#sources.open();
    if (closed && this.#seat.me) this.leave();
    this.homegoers.step(dt, closed);
  }
}
