import { Vector3 } from 'three';
import {
  isPuller,
  TUG_RULES,
  type TugAct,
  type TugPlayer,
  type TugState,
} from '../../../../shared/tugOfWar';
import type { PastimeAction } from '../../../data/pastimes';
import { pullerName, TUG_CONFIG as CONFIG, type TugLine } from '../../../data/tug';
import type { GameBoard } from '../../GameplayHud';
import type { CollisionWorld, Point3 } from '../../physics/CollisionWorld';
import type { Hush } from '../../systems/Hush';
import { BoardKeeper } from '../group/BoardKeeper';
import type { Fellow } from '../group/Fellow';
import { Homegoers, walkerGoesHome, type WaysHome } from '../group/Homegoers';
import type { Stand } from '../group/Stand';
import { away, type OnPastime, type Pastime, type Performer } from '../Pastime';
import { beatShare, callAt, effortAt, ropeAt, strainAt } from './tugBeat';
import { placeOnRope, type TugPlace } from './TugPlace';
import { createOwnTug, createRoomTug, type TugRoom, type TugTable } from './TugTable';
import { TugTeam } from './TugTeam';

export interface TugSources {
  readonly place: TugPlace;
  readonly world: CollisionWorld;
  readonly random: () => number;
  /** The player's place in the room; null outside of one. */
  readonly seat: () => number | null;
  readonly name: () => string;
  readonly room: TugRoom | null;
  readonly fellows: () => readonly Fellow[];
  /** Whether it is day: at night the children are in bed. */
  readonly open: () => boolean;
  readonly hush: Pick<Hush, 'asleep' | 'blind' | 'sees'>;
  /** How the children get home; null where no way is laid out. */
  readonly ways: WaysHome | null;
  readonly emit: OnPastime;
}

/** Tells the children on the rope from those of other games: it says who lives where. */
const HOMES = 8301;
/** So far the rope has gone before that is told, as a share of the way to win. */
const TELLS = 0.3;
/** From the side, so that both ends of the rope are in the picture. */
const ASIDE = 0.95;

/**
 * Kéo co: alone with six children of the village, or with everybody else in the room. The drum
 * gives the beat, hò, dô, ta; whoever pulls right on `ta` pulls hard. The rules are the referee's:
 * see `shared/tugOfWar`.
 */
export class TugOfWar implements Pastime {
  readonly id = 'tug';
  readonly target = 'tug';
  readonly total = null;
  readonly count = null;
  readonly team: TugTeam;
  /** The children on their way home: those on the rope, and then the one at the drum. */
  readonly homegoers: Homegoers;
  readonly #sources: TugSources;
  readonly #own: TugTable;
  readonly #shared: TugTable | null;
  readonly #boards = new BoardKeeper();
  #table: TugTable;
  #state: TugState | null = null;
  #me: TugPlayer | null = null;
  /** How well the player has pulled last, in which beat; and how hard they still do. */
  #effort: number | null = null;
  #pulledIn = -1;
  #strain = 0;
  /** Since the player has fallen down; Infinity on their feet. */
  #fallen = Infinity;
  #called = -1;
  readonly #spot = new Vector3();
  readonly #velocity = new Vector3();

  constructor(sources: TugSources) {
    this.#sources = sources;
    const { place, world, random, room } = sources;
    this.#own = createOwnTug(random);
    this.#shared = room ? createRoomTug(room) : null;
    this.#table = this.#own;
    this.team = new TugTeam(place, world);
    const { kids, drummer } = this.team;
    const people = [...kids.map(walkerGoesHome), walkerGoesHome(drummer)];
    this.homegoers = new Homegoers(people, sources.hush, sources.ways, HOMES);
  }

  get active(): boolean {
    return this.#me !== null;
  }

  get attended(): boolean {
    return this.#me === null && this.#state?.phase === 'gather' && this.#state.round === 0;
  }

  get carries(): Pastime['carries'] {
    if (this.#fallen < CONFIG.fall) return 'toppled';
    return this.#pulls ? 'hauling' : null;
  }

  /** How hard the player leans into it, or how far they have fallen: from 0 to 1. */
  get gesture(): number {
    return this.#fallen < CONFIG.fall ? this.#fallen / CONFIG.fall : this.#strain;
  }

  get action(): PastimeAction | null {
    const state = this.#state;
    const role = this.#me?.role;
    if (!role) return state ? 'joinTug' : 'callTug';
    if (state?.phase === 'gather') {
      if (role !== 'ready') return 'againTug';
      return this.#isShared ? 'startTug' : null;
    }
    return state?.phase === 'pull' && role === 'pulls' ? 'heave' : null;
  }

  /** Whoever is ready may still go over to the others; anybody else may go, also from the rope. */
  get other(): PastimeAction | null {
    if (!this.#me) return null;
    const waits = this.#state?.phase === 'gather' && this.#me.role === 'ready';
    return waits && this.#isShared ? 'changeSide' : 'leaveTug';
  }

  get line(): TugLine {
    const [state, me] = [this.#state, this.#me];
    if (!state || !me) return 'called';
    if (state.phase === 'gather') return me.role === 'ready' ? 'waiting' : this.#outcome;
    if (me.role !== 'pulls') return 'nextRound';
    if (state.phase === 'ready') return 'ready';
    const lead = this.#lead;
    if (Math.abs(lead) < TELLS) return 'pull';
    return lead > 0 ? 'ahead' : 'behind';
  }

  get subject(): string | null {
    const caller = this.#state?.players.find(({ role }) => role === 'ready');
    return caller ? this.#nameOf(caller.who) : null;
  }

  readonly gauge = null;

  /** Where the middle of the rope is now, to the east for positive. */
  get rope(): number {
    const state = this.#state;
    if (!state) return 0;
    return state.phase === 'pull' ? ropeAt(state, this.#share) : state.rope;
  }

  /** How hard everybody pulls just now, from 0 to 1; and whether anybody has the rope in hand. */
  get strain(): number {
    return this.#state?.phase === 'pull' ? strainAt(this.#share) : 0.1;
  }

  get taut(): boolean {
    return this.#state !== null && this.#state.phase !== 'gather';
  }

  /** Which way the camera looks while the player is on the rope; null while they are not. */
  get outlook(): number | null {
    if (!this.#me || (!this.#pulls && this.#fallen >= CONFIG.fall)) return null;
    // Towards the south, where the drum is.
    return this.#me.side === 0 ? -Math.PI / 2 - ASIDE : Math.PI / 2 + ASIDE;
  }

  get deserted(): boolean {
    return this.homegoers.left;
  }

  get state(): TugState | null {
    return this.#state;
  }

  get board(): GameBoard | null {
    const state = this.#state;
    if (!this.#me || !state) return this.#boards.show(null);
    const { left } = this.#table;
    const pulls = state.phase === 'pull' && this.#me.role === 'pulls';
    return this.#boards.show({
      ...{ game: 'tug', phase: state.phase, players: state.players, left, self: this.#self },
      blind: null,
      rope: pulls
        ? { beat: state.beat, lead: Math.round(this.#lead * 50) / 50, effort: this.#effort }
        : null,
      nameOf: (who) => this.#nameOf(who),
    });
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || this.#me || this.deserted || !this.#sources.open()) return Infinity;
    const distance = away(player, this.#sources.place.meeting);
    return distance <= CONFIG.join ? distance : Infinity;
  }

  interact(): void {
    const { action } = this;
    if (action === 'heave') this.#heave();
    else if (action !== null) {
      // To call the others, to join them, or to begin before the time is up.
      this.#ask('call');
      this.#sources.emit('ask', this.id);
      this.#look();
    }
  }

  interactOther(): void {
    if (this.other === 'leaveTug') this.leave();
    else if (this.other === 'changeSide') {
      this.#ask('change');
      this.#sources.emit('ask', this.id);
    }
  }

  update(dt: number, player: Performer): void {
    this.#fallen += dt;
    this.#chooseTable();
    this.#table.step(dt);
    this.#look();
    this.#closeUp(dt);
    this.#call();
    this.team.step(dt, this.#state, this.rope);
    if (!this.#me) return;
    this.#leanIn(dt);
    if (this.#fallen < CONFIG.fall) this.#sitThere(player);
    else if (this.#pulls) this.#holdOn(dt, player);
    else if (away(player.position, this.#sources.place.middle) > CONFIG.far) this.leave();
  }

  leave(): void {
    if (!this.#me) return;
    this.#ask('quit');
    this.#stop();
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

  /** Whether the player has the rope in their hands, or is on their way to it. */
  get #pulls(): boolean {
    return this.#me?.role === 'pulls' && this.taut;
  }

  /** How far the beat has got. */
  get #share(): number {
    return this.#state?.phase === 'pull' ? beatShare(this.#state, this.#table.left) : 0;
  }

  /** How far the rope is on the player's side, from -1 to 1: there it is won. */
  get #lead(): number {
    const lead = (this.#state?.rope ?? 0) / TUG_RULES.win;
    return Math.min(Math.max(this.#me?.side === 1 ? lead : -lead, -1), 1);
  }

  /** How the round went that is over, for the player. */
  get #outcome(): TugLine {
    const { won = null, beat = 0 } = this.#state ?? {};
    if (won === null) return beat >= TUG_RULES.beats ? 'draw' : 'brokenOff';
    return won === this.#me?.side ? 'won' : 'lost';
  }

  #ask(act: TugAct, effort = 0): void {
    this.#table.ask({ act, effort });
  }

  #nameOf(who: number): string {
    if (isPuller(who)) return pullerName(who);
    if (who === this.#self) return this.#sources.name();
    return this.#sources.fellows().find(({ seat }) => seat === who)?.name ?? '';
  }

  #chooseTable(): void {
    const table = this.#shared && this.#sources.seat() !== null ? this.#shared : this.#own;
    if (table === this.#table) return;
    this.leave();
    this.#table = table;
    this.#state = null;
  }

  #stop(): void {
    this.#me = null;
    this.#effort = null;
    this.#pulledIn = -1;
    this.#strain = 0;
    this.#fallen = Infinity;
  }

  /** Looks how the game stands, and what has happened in it since. */
  #look(): void {
    const { state } = this.#table;
    const before = this.#state;
    if (state === before) return;
    const pulled = this.#me?.role === 'pulls';
    this.#state = state;
    this.#me = state?.players.find(({ who }) => who === this.#self) ?? null;
    if (!this.#me || !state) {
      this.#stop();
      return;
    }
    if (state.phase === before?.phase) return;
    const { emit } = this.#sources;
    if (state.phase === 'ready') {
      [this.#effort, this.#pulledIn, this.#fallen] = [null, -1, Infinity];
    } else if (state.phase === 'pull') emit('begin', this.id);
    else if (before?.phase === 'pull' && pulled) this.#finish(state);
  }

  /** It is over: down on their behinds with one side, and the other one cheers. */
  #finish({ won, beat }: TugState): void {
    const { emit } = this.#sources;
    if (won === null && beat < TUG_RULES.beats) return;
    if (won === null) emit('lost', this.id);
    else if (won === this.#me?.side) emit('won', this.id);
    else {
      this.#fallen = 0;
      emit('topple', this.id);
    }
    emit('done', this.id);
  }

  /** Hò, dô, and the drum with `ta!`: for everybody who is near enough to hear it. */
  #call(): void {
    const state = this.#state;
    if (state?.phase !== 'pull') {
      this.#called = -1;
      return;
    }
    const call = state.beat * 3 + callAt(this.#share);
    if (call === this.#called) return;
    this.#called = call;
    this.#sources.emit(call % 3 === 2 ? 'thump' : 'chant', this.id);
  }

  /** The player pulls: once in a beat, and best with all the others. */
  #heave(): void {
    const { beat } = this.#state ?? { beat: -1 };
    if (this.#pulledIn === beat) return;
    this.#pulledIn = beat;
    this.#effort = effortAt(this.#share);
    this.#ask('pull', this.#effort);
    this.#sources.emit('heave', this.id);
  }

  /** The player leans back as hard as they have pulled, for as long as the beat lasts. */
  #leanIn(dt: number): void {
    const { beat, phase } = this.#state ?? { beat: 0, phase: 'gather' };
    const pulls = phase === 'pull' && this.#pulledIn === beat;
    const goal = pulls ? 0.35 + ((this.#effort ?? 0) / 100) * 0.65 : 0.12;
    this.#strain += (goal - this.#strain) * Math.min(dt * (pulls ? 16 : 5), 1);
  }

  /** To their place on the rope, and from then on along with it. */
  #holdOn(dt: number, player: Performer): void {
    const { place } = this.#sources;
    const goal = placeOnRope(place, this.#state?.players ?? [], this.#self, this.rope);
    if (goal) this.#carry(player, goal, dt);
  }

  #carry(player: Performer, to: Stand, dt: number): void {
    const { position } = player;
    const [dx, dz] = [to.x - position.x, to.z - position.z];
    const left = Math.hypot(dx, dz);
    const share = left > 1e-4 ? Math.min(CONFIG.pace * dt, left) / left : 0;
    this.#stand(position.x + dx * share, position.z + dz * share);
    this.#velocity.set((dx * share) / dt, 0, (dz * share) / dt);
    const walks = left > 0.35;
    player.carry(this.#spot, this.#velocity, walks ? Math.atan2(-dx, -dz) : to.yaw);
    if (!walks) player.face(to.yaw);
  }

  #sitThere(player: Performer): void {
    this.#stand(player.position.x, player.position.z);
    player.carry(this.#spot, this.#velocity.set(0, 0, 0), player.facing);
  }

  #stand(x: number, z: number): void {
    this.#spot.set(x, this.#sources.world.groundHeight(x, z, 0.1, 0.4), z);
  }

  /** In the evening everybody goes home. */
  #closeUp(dt: number): void {
    const closed = !this.#sources.open();
    if (closed && this.#me) this.leave();
    this.homegoers.step(dt, closed);
  }
}
