import { Vector3 } from 'three';
import {
  isKid,
  seeks,
  type HideAct,
  type HidePlayer,
  type HideState,
} from '../../../../shared/hideAndSeek';
import { HIDE_CONFIG as CONFIG, kidName, type HideLine } from '../../../data/hiding';
import type { PastimeAction } from '../../../data/pastimes';
import type { Folk } from '../../entities/Folk/Folk';
import type { GameBoard } from '../../GameplayHud';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld, Point3 } from '../../physics/CollisionWorld';
import type { Hush } from '../../systems/Hush';
import { away, type OnPastime, type Pastime, type Performer } from '../Pastime';
import { BoardKeeper } from '../group/BoardKeeper';
import { Homegoers, walkerGoesHome, type WaysHome } from '../group/Homegoers';
import { countSaid } from './hideBoard';
import { WalkPaths } from '../group/WalkPaths';
import type { HidePlace } from './HidePlace';
import { createOwnHide, createRoomHide, type HideRoom, type HideTable } from './HideTable';
import { KidSeeker, type Prey } from './KidSeeker';
import { KidTeam } from './KidTeam';
import { OwnGuise } from './OwnGuise';
import { pointedAt, type Suspect } from './pointedAt';

/** Somebody else in the room, as far as this game goes. */
export interface HideFellow {
  readonly seat: number;
  readonly name: string;
  readonly feet: Spot;
  /** Whom they pass themselves off as; 0 for only themselves. */
  readonly guise: number;
}

export interface HideSources {
  readonly place: HidePlace;
  readonly world: CollisionWorld;
  /** The people of the market. */
  readonly crowd: readonly Folk[];
  readonly random: () => number;
  /** The player's place in the room; null outside of one. */
  readonly seat: () => number | null;
  readonly name: () => string;
  readonly room: HideRoom | null;
  readonly fellows: () => readonly HideFellow[];
  /** Whether there are people at the market to hide among. */
  readonly open: () => boolean;
  readonly hush: Pick<Hush, 'asleep' | 'blind' | 'sees'>;
  /** How the children get home; null where no way is laid out. */
  readonly ways: WaysHome | null;
  readonly emit: OnPastime;
  /** Somebody else has dressed up or shown themselves, or toots, over there. */
  readonly onPuff: (spot: Spot) => void;
  readonly onToot: (spot: Spot) => void;
}

/** Tells the children at the arch from those of other games: it says who lives where. */
const HOMES = 7301;
/** On the way to the pillar where one counts. */
const WALK = 3;

/**
 * Trốn tìm at the market. One counts at the arch; the others dress up as people of the market and
 * mix with them. Whoever seeks points at somebody: at one of them, or at an old lady who shakes
 * her head. Alone one plays with four children of the village, in a room with the others as well.
 * Who has found whom is the referee's to say: see `shared/hideAndSeek`.
 */
export class HideAndSeek implements Pastime {
  readonly id = 'hide';
  readonly target = 'hide';
  readonly team: KidTeam;
  /** The children on their way home. */
  readonly homegoers: Homegoers;
  readonly #sources: HideSources;
  readonly #own: HideTable;
  readonly #shared: HideTable | null;
  readonly #guise: OwnGuise;
  readonly #seeker: KidSeeker;
  #paths: WalkPaths | null = null;
  #table: HideTable;
  #state: HideState | null = null;
  #me: HidePlayer | null = null;
  #mark: Suspect | null = null;
  #note: HideLine | null = null;
  #noted = 0;
  #subject: string | null = null;
  /** Until one can point at somebody again. */
  #rest = 0;
  /** How long the player has been away from the market. */
  #gone = 0;
  #counted = false;
  readonly #boards = new BoardKeeper();
  readonly #spot = new Vector3();
  readonly #velocity = new Vector3();

  constructor(sources: HideSources) {
    this.#sources = sources;
    const { place, random, room, world, crowd } = sources;
    this.#own = createOwnHide(random);
    this.#shared = room ? createRoomHide(room) : null;
    this.#table = this.#own;
    this.#guise = new OwnGuise(Math.floor(random() * 100));
    this.team = new KidTeam({
      place,
      paths: () => this.#ways,
      onPuff: sources.onPuff,
      onToot: sources.onToot,
    });
    const people = this.team.kids.map((kid) => walkerGoesHome(kid));
    this.homegoers = new Homegoers(people, sources.hush, sources.ways, HOMES);
    const ways = (): WalkPaths => this.#ways;
    this.#seeker = new KidSeeker({
      ...{ place, world, crowd, random },
      get paths() {
        return ways();
      },
      claim: (whom) => {
        const kid = this.team.seeker(this.#state);
        if (kid) this.#table.ask({ act: 'find', by: kid.who, whom });
      },
    });
  }

  get active(): boolean {
    return this.#me !== null;
  }

  /** Whoever does not play is told that the others are about to. */
  get attended(): boolean {
    return this.#me === null && this.#state?.phase === 'gather' && this.#state.round === 0;
  }

  get carries(): 'counting' | null {
    return this.#isCounting ? 'counting' : null;
  }

  get action(): PastimeAction | null {
    const state = this.#state;
    const role = this.#me?.role;
    if (!role) return state ? 'joinHide' : 'callHide';
    if (state?.phase === 'gather') {
      if (role !== 'ready') return 'againHide';
      return this.#isShared ? 'startHide' : null;
    }
    if (role === 'hides') {
      if (this.#guise.worn > 0) return state?.phase === 'seek' ? 'toot' : null;
      return this.#guise.ready ? 'disguise' : null;
    }
    return this.#mark && this.#rest <= 0 ? 'point' : null;
  }

  get other(): PastimeAction | null {
    if (!this.#me) return null;
    if (this.#state?.phase === 'gather') return 'leaveHide';
    return this.#guise.worn > 0 ? 'nextGuise' : null;
  }

  get line(): HideLine {
    if (this.#note) return this.#note;
    const { phase } = this.#state ?? {};
    const role = this.#me?.role;
    if (!role) return 'called';
    if (this.#gone > 0 && phase !== 'gather') return 'comeBack';
    if (phase === 'gather') return role === 'ready' ? 'waiting' : this.#outcome;
    if (role === 'waits' || role === 'ready') return 'nextRound';
    if (role === 'found') return 'help';
    if (role === 'seeks') return phase === 'count' ? 'counting' : 'seek';
    if (this.#guise.worn === 0) return 'dressUp';
    if (phase === 'count') return 'blendIn';
    if (this.#seeker.doubt > 0.6) return 'suspect';
    return this.#hunted && this.#seeker.watches ? 'watched' : 'hidden';
  }

  /** Whoever was found or has called, or the child that is after the player. */
  get subject(): string | null {
    if (this.#subject !== null) return this.#subject;
    const state = this.#state;
    if (!state) return null;
    const seeker = state.players.find(({ role }) => role === 'seeks' || role === 'ready');
    return seeker ? this.#nameOf(seeker.who) : null;
  }

  get count(): number | null {
    return this.#hiders === 0 ? null : this.#foundCount;
  }

  get total(): number | null {
    return this.#hiders === 0 ? null : this.#hiders;
  }

  /** How sure the child is that looks for the player. */
  get gauge(): number | null {
    return this.#hunted ? this.#seeker.doubt : null;
  }

  /** Whom the player passes themselves off as; 0 while they are only themselves. */
  get guise(): number {
    return this.#guise.worn;
  }

  /** How fast the player walks who does not want to be noticed; null at their own pace. */
  get stroll(): number | null {
    return this.#guise.worn > 0 ? CONFIG.stroll : null;
  }

  /** Where the player will look once they open their eyes; null while they are open. */
  get outlook(): number | null {
    return this.#isCounting ? this.#sources.place.outlook : null;
  }

  /** Whom the player would point at now. */
  get mark(): Spot | null {
    return this.#mark && this.#rest <= 0 ? this.#mark.spot : null;
  }

  /** Whether somebody hides, and the player is not one of those who hide with them. */
  hidesFrom(seat: number): boolean {
    if (!this.#state || this.#me?.role === 'hides') return false;
    return this.#state.players.some(({ who, role }) => who === seat && role === 'hides');
  }

  /** Whether the children have gone home for the night. */
  get deserted(): boolean {
    return this.homegoers.left;
  }

  /** What the HUD shows of the game; the same object until something of it changes. */
  get board(): GameBoard | null {
    const state = this.#state;
    if (!this.#me || !state) return this.#boards.show(null);
    const { left } = this.#table;
    return this.#boards.show({
      ...{ game: 'hide', phase: state.phase, players: state.players, left, self: this.#self },
      blind: this.#isCounting ? countSaid(state, left) : null,
      nameOf: (who) => this.#nameOf(who),
    });
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || this.#me || this.deserted || !this.#sources.open()) return Infinity;
    const distance = away(player, this.#sources.place.meeting);
    return distance <= CONFIG.join ? distance : Infinity;
  }

  interact(player: Performer): void {
    const { action } = this;
    if (action === 'disguise') {
      if (this.#guise.putOn()) this.#sources.emit('disguise', this.id);
    } else if (action === 'toot') {
      this.#ask('toot');
      this.#seekerHears(player.position);
    } else if (action === 'point') {
      this.#point(player);
    } else if (action !== null) {
      // To call the others, to join them, or to begin before the time is up.
      this.#ask('call');
      this.#sources.emit('ask', this.id);
      // Alone it goes ahead at once; in a room the answer is on its way.
      this.#look();
    }
  }

  interactOther(): void {
    if (this.other === 'leaveHide') this.leave();
    else if (this.#guise.change()) this.#sources.emit('disguise', this.id);
  }

  update(dt: number, player: Performer): void {
    this.#rest = Math.max(this.#rest - dt, 0);
    this.#noted = Math.max(this.#noted - dt, 0);
    if (this.#noted <= 0) [this.#note, this.#subject] = [null, null];
    this.#chooseTable();
    this.#table.step(dt);
    this.#look();
    this.#closeUp(dt);
    // Whoever has counted turns round to the market.
    if (this.#counted && !this.#isCounting) player.face(this.#sources.place.outlook);
    this.#counted = this.#isCounting;
    this.team.step(dt, this.#state);
    const kid = this.team.seeker(this.#state);
    if (kid && this.#state?.phase === 'seek')
      this.#seeker.step(dt, kid, this.#prey(player), this.team.kids);
    if (!this.#me) return;
    if (this.#guise.step(dt, player.horizontalSpeed, player.grounded !== false)) {
      this.#tell('seenThrough');
      this.#sources.emit('disguise', this.id);
    }
    if (this.#isCounting) this.#count(dt, player);
    if (this.#strays(dt, player.position)) {
      this.leave();
      return;
    }
    const looks = this.#state?.phase === 'seek' && seeks(this.#me.role);
    this.#mark = looks ? pointedAt(player.position, player.facing, this.#suspects()) : null;
  }

  leave(): void {
    if (!this.#me) return;
    this.#ask('quit');
    this.#me = null;
    this.#mark = null;
    this.#guise.takeOff();
    [this.#note, this.#subject] = [null, null];
  }

  reset(): void {
    this.leave();
    if (!this.#isShared) this.team.reset();
  }

  get #self(): number {
    return this.#sources.seat() ?? 0;
  }

  get #isShared(): boolean {
    return this.#table === this.#shared;
  }

  get #isCounting(): boolean {
    return this.#state?.phase === 'count' && this.#me?.role === 'seeks';
  }

  /** Whether a child of the village is after the player. */
  get #hunted(): boolean {
    const hides = this.#me?.role === 'hides' && this.#state?.phase === 'seek';
    return hides && this.team.seeker(this.#state) !== null;
  }

  /** What there was to hide from the seekers of this round, and how much of it is found. */
  get #hiders(): number {
    const { phase, players = [] } = this.#state ?? {};
    return phase === 'seek' ? players.filter(({ role }) => role !== 'seeks').length : 0;
  }

  get #foundCount(): number {
    return this.#state?.players.filter(({ role }) => role === 'found').length ?? 0;
  }

  /** How the round went that is over, for the player. */
  get #outcome(): HideLine {
    const state = this.#state;
    if (state?.ending === 'broken-off') return 'brokenOff';
    if (state?.safe.includes(this.#self)) return 'gotAway';
    if (state?.ending === 'time-up') return 'timeUp';
    return state?.caught === this.#self ? 'gotCaught' : 'allFound';
  }

  /** Laid out when it is needed first: by then everybody of the market stands at their place. */
  get #ways(): WalkPaths {
    const { world, place } = this.#sources;
    return (this.#paths ??= new WalkPaths(world, place.bounds, place.meeting));
  }

  #ask(act: HideAct, by = this.#self, whom: number | null = null): void {
    this.#table.ask({ act, by, whom });
  }

  #tell(note: HideLine, subject: string | null = null): void {
    [this.#note, this.#subject, this.#noted] = [note, subject, CONFIG.note];
  }

  #nameOf(who: number): string {
    if (isKid(who)) return kidName(who);
    if (who === this.#self) return this.#sources.name();
    return this.#sources.fellows().find(({ seat }) => seat === who)?.name ?? '';
  }

  /** In a room its game counts, outside of one the player's own. */
  #chooseTable(): void {
    const table = this.#shared && this.#sources.seat() !== null ? this.#shared : this.#own;
    if (table === this.#table) return;
    this.leave();
    this.#table = table;
    this.#state = null;
  }

  /** Looks how the game stands, and what has happened in it since. */
  #look(): void {
    const { state } = this.#table;
    const before = this.#state;
    if (state === before) return;
    const was = this.#me;
    this.#state = state;
    this.#me = state?.players.find(({ who }) => who === this.#self) ?? null;
    this.#hearToots(before, state);
    if (!this.#me) {
      this.#guise.takeOff();
      return;
    }
    if (state?.phase !== before?.phase) this.#turnOver(state, before);
    if (state && was?.role === 'hides' && this.#me.role === 'found') this.#beFound();
    else if (state && state.caught !== null && state.caught !== before?.caught)
      this.#hearOfFind(state.caught);
  }

  /** The game has gone on to its next part. */
  #turnOver(state: HideState | null, before: HideState | null): void {
    const { emit } = this.#sources;
    if (state?.phase === 'count') {
      this.#gone = 0;
      if (this.#me?.role !== 'hides') this.#guise.takeOff();
      return;
    }
    if (state?.phase === 'seek') {
      emit('whistle', this.id);
      const kid = this.team.seeker(state);
      if (kid) this.#seeker.begin(kid);
      return;
    }
    if (before?.phase !== 'seek' || !state) return;
    // The round is over: off with the disguise, and a cheer from whoever has won.
    const hid = state.ending !== 'broken-off' && !!before.players.length;
    const caught = state.caught === this.#self;
    const won = state.safe.includes(this.#self) || (!caught && state.ending === 'all-found');
    if (this.#guise.takeOff()) emit('disguise', this.id);
    if (caught && before.players.some(({ who, role }) => who === this.#self && role === 'hides'))
      emit('caught', this.id);
    else emit(won ? 'won' : 'lost', this.id);
    if (hid) emit('done', this.id);
  }

  #beFound(): void {
    this.#guise.takeOff();
    this.#tell('caught');
    this.#sources.emit('caught', this.id);
  }

  #hearOfFind(who: number): void {
    if (this.#state?.phase !== 'seek') return;
    this.#tell('spotted', this.#nameOf(who));
    this.#sources.emit('spotted', this.id);
  }

  /** Whoever has tooted since: the player's own whistle sounds here, that of others over there. */
  #hearToots(before: HideState | null, state: HideState | null): void {
    if (!before || state?.round !== before.round) return;
    for (const { who, toots } of state.players) {
      if (toots <= (before.players.find((one) => one.who === who)?.toots ?? 0)) continue;
      if (who === this.#self) this.#sources.emit('toot', this.id);
      const fellow = this.#sources.fellows().find(({ seat }) => seat === who);
      if (fellow) this.#sources.onToot(fellow.feet);
    }
  }

  #seekerHears(spot: Spot): void {
    const kid = this.team.seeker(this.#state);
    if (kid && this.#state?.phase === 'seek') this.#seeker.hear(spot, kid);
  }

  #prey({ position, horizontalSpeed }: Performer): Prey | null {
    if (this.#me?.role !== 'hides') return null;
    return {
      ...{ who: this.#self, x: position.x, z: position.z },
      ...{ speed: horizontalSpeed, disguised: this.#guise.worn > 0 },
    };
  }

  /** Up to the pillar, and there with the face to it until everybody has hidden. */
  #count(dt: number, player: Performer): void {
    const { counting } = this.#sources.place;
    const { position } = player;
    const [dx, dz] = [counting.x - position.x, counting.z - position.z];
    const left = Math.hypot(dx, dz);
    const step = Math.min(WALK * dt, left);
    const share = left > 1e-4 ? step / left : 0;
    this.#spot.set(position.x + dx * share, position.y, position.z + dz * share);
    this.#velocity.set((dx * share) / dt, 0, (dz * share) / dt);
    this.#spot.y = this.#sources.world.groundHeight(this.#spot.x, this.#spot.z, 0.1, 0.6);
    const yaw = left > 0.3 ? Math.atan2(-dx, -dz) : counting.yaw;
    player.carry(this.#spot, this.#velocity, yaw);
  }

  #point(player: Performer): void {
    const mark = this.#mark;
    if (!mark) return;
    const { x, z } = player.position;
    player.face(Math.atan2(x - mark.spot.x, z - mark.spot.z));
    this.#rest = CONFIG.point.rest;
    this.#sources.emit('point', this.id);
    this.#ask('find', this.#self, mark.who);
    if (mark.who !== null) return;
    mark.folk?.deplore();
    this.#tell('wrong');
    this.#sources.emit('mistaken', this.id);
  }

  /** Everybody whom the player may take for one of those who hide. */
  *#suspects(): Generator<Suspect> {
    const { crowd, fellows } = this.#sources;
    for (const folk of crowd) if (!folk.home) yield { who: null, spot: folk, plain: false, folk };
    for (const { who, role } of this.#state?.players ?? []) {
      if (role !== 'hides' || who === this.#self) continue;
      const kid = this.team.at(who);
      if (kid) yield { who, spot: kid.body, plain: kid.guise === 0, folk: null };
      const fellow = fellows().find(({ seat }) => seat === who);
      if (fellow) yield { who, spot: fellow.feet, plain: fellow.guise === 0, folk: null };
    }
  }

  /** Whether the player has gone far away, or stayed outside for long: then they do not play on. */
  #strays(dt: number, { x, z }: Point3): boolean {
    const { minX, maxX, minZ, maxZ } = this.#sources.place.bounds;
    const out = Math.hypot(Math.max(minX - x, 0, x - maxX), Math.max(minZ - z, 0, z - maxZ));
    const { far, time } = CONFIG.outside;
    const plays = this.#state?.phase !== 'gather';
    this.#gone = out > 1.2 && plays ? this.#gone + dt : 0;
    return out > far || this.#gone > time;
  }

  /** In the evening the market empties, and the children go home as well. */
  #closeUp(dt: number): void {
    const closed = !this.#sources.open();
    if (closed && this.#me) this.leave();
    this.homegoers.step(dt, closed);
  }
}
