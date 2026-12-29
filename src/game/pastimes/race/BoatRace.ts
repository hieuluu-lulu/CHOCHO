import { MathUtils, Vector3 } from 'three';
import {
  isRower,
  RACE_RULES,
  SPRINT_FROM,
  type RaceAct,
  type RacePlayer,
  type RaceSide,
  type RaceState,
} from '../../../../shared/boatRace';
import type { PastimeAction } from '../../../data/pastimes';
import {
  isPort,
  RACE_BOAT,
  RACE_CONFIG as CONFIG,
  rowerName,
  seatAt,
  type RaceLine,
} from '../../../data/race';
import { yawTowards } from '../../entities/Fauna/AnimalBody';
import type { GameBoard } from '../../GameplayHud';
import type { CollisionWorld, Point3 } from '../../physics/CollisionWorld';
import { BoardKeeper } from '../group/BoardKeeper';
import type { Fellow } from '../group/Fellow';
import { Homegoers, walkerGoesHome, type Heavens, type WaysHome } from '../group/Homegoers';
import { away, type OnPastime, type Pastime, type Performer } from '../Pastime';
import { leapAt, stepTo, wayAboard } from './Boarding';
import { beatShare, effortAt } from './raceBeat';
import { RACE_WATER_LEVEL, RaceBoat, type Mooring } from './RaceBoat';
import { onBoard, RaceCourse, type BoatSpot } from './raceCourse';
import { createHands, LEAVES_WITH, type RaceHand } from './RaceCrew';
import type { RaceDoing, RaceMoment } from './raceDoing';
import { RaceCrowd } from './RaceCrowd';
import type { RacePlace } from './RacePlace';
import { createOwnRace, createRoomRace, type RaceRoom, type RaceTable } from './RaceTable';
import type { Spot } from '../../navigation/Spot';

export interface RaceSources {
  readonly place: RacePlace;
  readonly world: CollisionWorld;
  readonly random: () => number;
  /** The player's place in the room; null outside of one. */
  readonly seat: () => number | null;
  readonly name: () => string;
  readonly room: RaceRoom | null;
  readonly fellows: () => readonly Fellow[];
  /** Whether it is day, and fair: at night nobody races, and in a storm nobody is on the river. */
  readonly open: () => boolean;
  readonly hush: Heavens;
  /** How everybody gets home; null where no way is laid out. */
  readonly ways: WaysHome | null;
  readonly emit: OnPastime;
}

/** A seat in one of the boats. */
export interface RaceSeat {
  readonly side: RaceSide;
  readonly seat: number;
}

/** Tells those of the race from those of other games: it says who lives where. */
const HOMES = 9301;
/** The camera looks past one's own boat over at the other one, this far to the side. */
const ASIDE = 0.42;
/** A friend this close to their seat has got in; in a race everybody has. */
const SEATED = 1.7;
/** A boat that goes faster than this with no race on is paddled home, or up to the line. */
const UNDER_WAY = 0.2;
/** How long it is until the drum starts anew, for whoever comes home early. */
const NO_HURRY = 30;

/**
 * Đua ghe: alone with two crews of the village, or with everybody else in the room. The drum gives
 * the beat, and it quickens; whoever dips the paddle right with it drives the boat on. The rules
 * are the referee's: see `shared/boatRace`. Here the boats go where he says, everybody gets in and
 * out along the pier, and whoever has a seat is taken along in it.
 */
export class BoatRace implements Pastime {
  readonly id = 'race';
  readonly target = 'race';
  readonly total = null;
  readonly count = null;
  readonly gauge = null;
  readonly course: RaceCourse;
  readonly boats: readonly [RaceBoat, RaceBoat];
  readonly hands: readonly RaceHand[];
  readonly crowd: RaceCrowd;
  /** Everybody of the race on their way home: both crews, and then those on the bank. */
  readonly homegoers: Homegoers;
  readonly #sources: RaceSources;
  readonly #own: RaceTable;
  readonly #shared: RaceTable | null;
  readonly #boards = new BoardKeeper();
  #table: RaceTable;
  #state: RaceState | null = null;
  #me: RacePlayer | null = null;
  /** The seat that the player has, or is on the way to. */
  #seat: RaceSeat | null = null;
  /** The way there that is left; null once they are in the boat, or on their way over its side. */
  #way: Spot[] | null = null;
  /** From 0, on the pier, to 1, in the seat. */
  #aboard = 0;
  /** Friends whom this window has seen get into their seats. */
  readonly #settled = new Set<number>();
  /** How well the player has rowed last, and in which beat. */
  #effort: number | null = null;
  #rowedIn = -1;
  #drummed = -1;
  /** Everybody is on their way home, or out of the rain. */
  #closed = false;
  /** The player stands at the pier in a storm, and is told that no boat goes out. */
  #grounded = false;
  #drenched = false;
  /** Since the race was over, and how it went. */
  #over = Infinity;
  readonly #spot = new Vector3();
  readonly #from = new Vector3();
  readonly #velocity = new Vector3();
  readonly #bow: BoatSpot = { x: 0, z: 0, yaw: 0 };
  readonly #moment: { -readonly [Key in keyof RaceMoment]: RaceMoment[Key] } = {
    ...{ doing: 'rests', port: false, across: 1 },
  };

  constructor(sources: RaceSources) {
    this.#sources = sources;
    const { place, random, room } = sources;
    this.#own = createOwnRace(random);
    this.#shared = room ? createRoomRace(room) : null;
    this.#table = this.#own;
    this.course = new RaceCourse(place);
    this.boats = [new RaceBoat(0, this.course), new RaceBoat(1, this.course)];
    this.hands = createHands(place);
    this.crowd = new RaceCrowd(place);
    const people = [
      ...this.hands.map((hand) => hand.goesHome()),
      ...this.crowd.fans.map(({ walker }) => walkerGoesHome(walker)),
    ];
    this.homegoers = new Homegoers(people, sources.hush, sources.ways, HOMES);
  }

  /** Nobody gets off in the middle of the river, whatever they have asked for. */
  get active(): boolean {
    return this.#me !== null || this.#seat !== null;
  }

  get attended(): boolean {
    if (this.active) return false;
    return this.#grounded || (this.#state?.phase === 'gather' && this.#state.round === 0);
  }

  get carries(): Pastime['carries'] {
    if (this.#seat === null) return null;
    return this.#aboard > 0.5 ? 'paddling' : 'standing';
  }

  /** Whether the player sits on the left, with the paddle on that side; null outside of a boat. */
  get port(): boolean | null {
    return this.#seat && this.#aboard > 0.5 ? isPort(this.#seat.seat) : null;
  }

  get action(): PastimeAction | null {
    const state = this.#state;
    if (!this.#me) return this.#seat ? null : state ? 'joinRace' : 'callRace';
    const { role } = this.#me;
    if (state?.phase === 'gather') {
      if (role !== 'ready') return 'againRace';
      return this.#isShared ? 'startRace' : null;
    }
    return state?.phase === 'race' && this.#rows ? 'row' : null;
  }

  /** Into the other boat, for whoever is ready; and out of it, as long as it lies at the pier. */
  get other(): PastimeAction | null {
    if (!this.#me) return null;
    if (this.#state?.phase !== 'gather') return this.#seat ? null : 'leaveRace';
    if (this.#seat && !this.boats[this.#seat.side].moored) return null;
    return this.#me.role === 'ready' && this.#isShared ? 'changeBoat' : 'leaveRace';
  }

  get line(): RaceLine {
    const [state, me] = [this.#state, this.#me];
    if (this.#grounded) return 'storm';
    if (!state || !me) return 'called';
    if (state.phase === 'gather') {
      if (me.role !== 'ready') return this.#outcome;
      return me.seat === null ? 'full' : 'waiting';
    }
    if (me.role !== 'rows') return 'nextRound';
    if (state.phase === 'ready') return 'ready';
    const mine = state.gone[me.side];
    const [from, to] = this.course.turn;
    if (mine > from - 4 && mine < to) return 'turn';
    if (state.beat >= SPRINT_FROM) return 'sprint';
    const lead = mine - state.gone[me.side === 0 ? 1 : 0];
    if (Math.abs(lead) < CONFIG.tells) return 'row';
    return lead > 0 ? 'ahead' : 'behind';
  }

  get subject(): string | null {
    const caller = this.#state?.players.find(({ role }) => role === 'ready');
    return caller ? this.#nameOf(caller.who) : null;
  }

  get state(): RaceState | null {
    return this.#state;
  }

  /** How far the beat has got; null while there is none. */
  get beat(): number | null {
    return this.#state?.phase === 'race' ? beatShare(this.#state, this.#table.left) : null;
  }

  /** Seconds since the last race was over, for all that goes on then; Infinity in between. */
  get over(): number {
    return this.#state?.phase === 'ready' || this.#state?.phase === 'race' ? Infinity : this.#over;
  }

  get deserted(): boolean {
    return this.homegoers.left;
  }

  /** Which way the camera looks while the player is in a boat; null while they are not. */
  get outlook(): number | null {
    if (!this.#seat || this.#aboard < 1) return null;
    const { side } = this.#seat;
    // Over at the other boat: on the way out it is to the left of the near one, and to the right
    // of the other; and on the way home the other way round.
    const { yaw } = this.boats[side].at(1, this.#bow);
    return yaw + (side === 0 ? ASIDE : -ASIDE) * Math.cos(yaw);
  }

  /**
   * What the camera looks at then: between the two boats, no farther than `most` from their own to
   * the side, and towards the one that is behind.
   */
  viewFrom(most: number, out: Vector3): Vector3 | null {
    if (!this.#seat || this.#aboard < 1) return null;
    const { side } = this.#seat;
    const [mine, other] = [this.boats[side], this.boats[side === 0 ? 1 : 0]];
    const { x, z, yaw } = mine.at(1, this.#bow);
    const back = MathUtils.clamp(
      (mine.rowed - other.rowed) * CONFIG.view.share,
      ...CONFIG.view.most,
    );
    const aside = side === 0 ? -most : most;
    const height = RACE_WATER_LEVEL + RACE_BOAT.seat;
    return out.set(x + aside + Math.sin(yaw) * back, height, z + Math.cos(yaw) * back);
  }

  get board(): GameBoard | null {
    const state = this.#state;
    if (!this.#me || !state) return this.#boards.show(null);
    const { left } = this.#table;
    const { side, role } = this.#me;
    const other = side === 0 ? 1 : 0;
    const rows = state.phase === 'race' && role === 'rows';
    const share = (of: RaceSide): number =>
      Math.round(Math.min(state.gone[of] / RACE_RULES.distance, 1) * 200) / 200;
    return this.#boards.show({
      ...{ game: 'race', phase: state.phase, players: state.players, self: this.#self },
      // In a race it is not the clock that says when it is over.
      left: state.phase === 'race' ? 0 : left,
      blind: null,
      race: rows
        ? {
            ...{ beat: state.beat, effort: this.#effort, side },
            ...{ mine: share(side), theirs: share(other), together: state.together[side] },
          }
        : null,
      nameOf: (who) => this.#nameOf(who),
    });
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || this.active || this.deserted || !this.#sources.open()) return Infinity;
    const distance = away(player, this.#sources.place.meeting);
    return distance <= CONFIG.join ? distance : Infinity;
  }

  interact(): void {
    const { action } = this;
    if (action === 'row') this.#row();
    else if (action !== null) {
      // To call the others, to join them, or to begin before the time is up.
      this.#ask('call');
      this.#sources.emit('ask', this.id);
      this.#look();
    }
  }

  interactOther(): void {
    if (this.other === 'leaveRace') this.leave();
    else if (this.other === 'changeBoat') {
      this.#ask('change');
      this.#sources.emit('ask', this.id);
    }
  }

  /** Where a seat is, as drawn `alpha` of the way through a step; returns the boat's heading. */
  placeOf({ side, seat }: RaceSeat, alpha: number, out: Vector3): number {
    const boat = this.boats[side];
    const { yaw } = boat.at(alpha, this.#bow);
    const { x, z } = seatAt(seat);
    onBoard(this.#bow, { x, z }, out);
    out.y = RACE_WATER_LEVEL + RACE_BOAT.seat - z * boat.tiltAt(alpha);
    return yaw;
  }

  /** Where a friend sits whom the race has given a seat, once they have got into the boat. */
  seatOf(who: number, { x, z }: Spot): RaceSeat | null {
    const player = this.#state?.players.find((one) => one.who === who);
    if (!player || player.seat === null || who === this.#self) {
      this.#settled.delete(who);
      return null;
    }
    const { side, seat } = player;
    if (!this.#settled.has(who)) {
      this.boats[side].inside(seatAt(seat), this.#from);
      const near = Math.hypot(this.#from.x - x, this.#from.z - z) < SEATED;
      if (!near && this.#state?.phase !== 'race') return null;
      this.#settled.add(who);
    }
    return { side, seat };
  }

  /** What the crew of a boat is at, player or not. */
  doingOf(side: RaceSide): RaceDoing {
    const [state, { over }] = [this.#state, this];
    const lies = Math.abs(this.boats[side].speed) < UNDER_WAY;
    if (state?.phase === 'race') return 'rows';
    if (state?.phase === 'ready' && lies && !this.boats[side].moored) return 'up';
    if (over < CONFIG.joy) return state?.won === (side === 0 ? 1 : 0) ? 'slumps' : 'cheers';
    if (over < CONFIG.greet && !this.#closed) return 'greets';
    return lies ? 'rests' : 'home';
  }

  /** The same for somebody on a bench; always the same object. */
  momentOf(side: RaceSide, seat: number): RaceMoment {
    const moment = this.#moment;
    moment.port = isPort(seat);
    const doing = this.doingOf(side);
    // To the right lies the quay: until it is behind them, only the others can paddle.
    const free = moment.port || this.boats[side].clear >= 1;
    moment.doing = doing === 'home' && !free ? 'rests' : doing;
    // On the way home the other boat is on the other hand.
    moment.across = (side === 0) === Math.cos(this.boats[side].at(1, this.#bow).yaw) > 0 ? 1 : -1;
    return moment;
  }

  /** What the player is at in their boat; null while they are not in one. */
  get moment(): RaceMoment | null {
    if (!this.#seat || this.#aboard < 1) return null;
    return this.momentOf(this.#seat.side, this.#seat.seat);
  }

  /** Whether one of the players sits there, with the paddle in their own hands. */
  hasPlayer(side: RaceSide, seat: number): boolean {
    if (this.#seat?.side === side && this.#seat.seat === seat) return this.#aboard > 0.5;
    return (
      this.#state?.players.some(
        (one) => one.side === side && one.seat === seat && this.#settled.has(one.who),
      ) === true
    );
  }

  update(dt: number, player: Performer): void {
    this.#over += dt;
    this.#chooseTable();
    this.#table.step(dt);
    this.#look();
    this.#closeUp(dt);
    this.#grounded =
      this.#sources.hush.storm &&
      !this.active &&
      away(player.position, this.#sources.place.meeting) <= CONFIG.join;
    this.#drum();
    this.#sail(dt);
    this.crowd.step(dt, this.#state, this.boats);
    this.#takeAlong(dt, player);
    if (this.#me?.seat === null && away(player.position, this.#sources.place.meeting) > CONFIG.far)
      this.leave();
  }

  leave(): void {
    if (this.#me) this.#ask('quit');
    this.#me = null;
    this.#look();
  }

  reset(): void {
    this.leave();
    this.#seat = null;
    this.#way = null;
    this.#aboard = 0;
    if (this.#isShared) return;
    for (const boat of this.boats) boat.reset();
  }

  get #self(): number {
    return this.#sources.seat() ?? 0;
  }

  get #isShared(): boolean {
    return this.#table === this.#shared;
  }

  get #rows(): boolean {
    return this.#me?.role === 'rows' && this.#seat !== null && this.#aboard >= 1;
  }

  /** How the race went that is over, for the player. */
  get #outcome(): RaceLine {
    const { won = null, gone = [0, 0] } = this.#state ?? {};
    if (won === null) return Math.max(...gone) >= RACE_RULES.distance ? 'draw' : 'brokenOff';
    return won === this.#me?.side ? 'won' : 'lost';
  }

  #ask(act: RaceAct, effort = 0): void {
    this.#table.ask({ act, effort });
  }

  #nameOf(who: number): string {
    if (isRower(who)) return rowerName(who);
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

  /** Looks how the race stands, and what has happened in it since. */
  #look(): void {
    const { state } = this.#table;
    const before = this.#state;
    if (state === before) return;
    const rowed = this.#me?.role === 'rows';
    this.#state = state;
    this.#me = state?.players.find(({ who }) => who === this.#self) ?? null;
    if (state?.phase === before?.phase) return;
    const { emit } = this.#sources;
    if (state?.phase === 'race') {
      this.crowd.stir('start');
      if (this.#me) emit('begin', this.id);
    } else if (state?.phase === 'ready') [this.#effort, this.#rowedIn] = [null, -1];
    if (before?.phase !== 'race') return;
    this.#over = 0;
    const done = state !== null && Math.max(...state.gone) >= RACE_RULES.distance;
    if (!done) return;
    this.crowd.stir('won');
    emit('cheer', this.id);
    if (!rowed || !this.#me) return;
    emit(state.won === this.#me.side ? 'won' : 'lost', this.id);
    emit('done', this.id);
  }

  /** One stroke on the drum with every beat, for everybody who is near enough to hear it. */
  #drum(): void {
    const state = this.#state;
    const { beat } = this;
    if (state?.phase !== 'race' || beat === null) {
      this.#drummed = -1;
      return;
    }
    if (beat < CONFIG.call || this.#drummed === state.beat) return;
    this.#drummed = state.beat;
    this.#sources.emit('thump', this.id);
  }

  /** The player dips their paddle: once in a beat, and best with the drum. */
  #row(): void {
    const [state, { beat }] = [this.#state, this];
    if (!state || beat === null || this.#rowedIn === state.beat) return;
    this.#rowedIn = state.beat;
    this.#effort = effortAt(state, beat);
    this.#ask('row', this.#effort);
    this.#sources.emit('paddle', this.id);
  }

  /** The boats go where the race has them, or home; and everybody of the village gets in and out. */
  #sail(dt: number): void {
    const [state, { beat }] = [this.#state, this];
    const closed = this.#closed;
    const phase = state?.phase ?? null;
    const taken = (side: RaceSide, seat: number | null): boolean =>
      seat !== null &&
      ((this.#seat?.side === side && this.#seat.seat === seat) ||
        state?.players.some((one) => one.side === side && one.seat === seat) === true);
    for (const boat of this.boats) {
      if (state && beat !== null) {
        boat.race(state, beat, dt);
        continue;
      }
      // In a storm, or when it gets dark, there is time for a cheer, and then they hurry home.
      if (this.over < (closed ? CONFIG.joy : CONFIG.greet) && !boat.atHome) {
        boat.glide(dt);
        continue;
      }
      const goal: Mooring = phase === 'ready' ? 'start' : 'berth';
      const left = this.#sources.hush.storm ? 0 : phase === null ? NO_HURRY : this.#table.left;
      const late = phase === 'ready' && left < LEAVES_WITH;
      boat.goHome(goal, dt, left, !late && this.#isBusy(boat.side));
    }
    this.hands.forEach((hand, index) => {
      if (this.homegoers.isGone(index)) return;
      if (this.homegoers.isLeaving(index)) {
        hand.walker.step(dt);
        return;
      }
      if (!closed) hand.stay();
      const wanted = !closed && !taken(hand.side, hand.seat);
      const waits = phase !== 'ready' && phase !== 'race';
      // Nobody gets into a boat that is about to leave; and whoever sits in one stays.
      const moored = this.boats[hand.side].moored && (waits || !wanted);
      hand.step(dt, wanted, moored, phase !== null || (closed && this.#sources.hush.storm));
    });
  }

  /** Whether somebody is on their way over the side of a boat, or soon will be. */
  #isBusy(side: RaceSide): boolean {
    if (this.#seat?.side === side && this.#aboard < 1) return true;
    return this.hands.some((hand) => hand.side === side && hand.crossing);
  }

  /** The player gets into the boat, is taken along in it, and gets out of it again. */
  #takeAlong(dt: number, player: Performer): void {
    const wants = this.#me && this.#me.seat !== null ? this.#me : null;
    const mine = this.#seat;
    if (!mine) {
      if (!wants || wants.seat === null) return;
      this.#seat = { side: wants.side, seat: wants.seat };
      const step = stepTo(this.#sources.place, wants.side, seatAt(wants.seat));
      this.#way = wayAboard(this.#sources.place, player.position, step);
      this.#aboard = 0;
      return;
    }
    const stays = wants?.side === mine.side && wants.seat === mine.seat;
    const boat = this.boats[mine.side];
    const step = stepTo(this.#sources.place, mine.side, seatAt(mine.seat));
    const goes = stays || (this.#aboard > 0 && !boat.moored);
    if (this.#aboard === 0 && !stays) {
      // On the pier, on their own feet; or off to the other boat.
      [this.#seat, this.#way] = [null, null];
      return;
    }
    if (this.#way) {
      this.#walk(dt, player);
      return;
    }
    // Over the side, there or back.
    const way = goes ? 1 : -1;
    const before = this.#aboard;
    this.#aboard = MathUtils.clamp(before + (way * dt) / CONFIG.hop, 0, 1);
    boat.inside(seatAt(mine.seat), this.#spot);
    const { yaw } = boat.at(1, this.#bow);
    if (this.#aboard < 1) {
      this.#from.set(step.x, this.#floorAt(step.x, step.z), step.z);
      this.#spot.lerpVectors(this.#from, this.#spot, this.#aboard);
      this.#spot.y += leapAt(this.#aboard);
    } else if (before < 1) this.#sources.emit('perch', this.id);
    this.#velocity.subVectors(this.#spot, player.position).divideScalar(dt);
    const seated = this.#aboard >= 1;
    if (seated) this.#velocity.set(0, 0, 0);
    player.carry(this.#spot, this.#velocity, seated ? yaw : Math.PI / 2);
  }

  /** Along the pier to the boat. */
  #walk(dt: number, player: Performer): void {
    const corner = this.#way?.[0];
    if (!corner) {
      this.#way = null;
      return;
    }
    const { position } = player;
    const [dx, dz] = [corner.x - position.x, corner.z - position.z];
    const left = Math.hypot(dx, dz);
    const share = left > 1e-4 ? Math.min((CONFIG.pace * dt) / left, 1) : 1;
    const [x, z] = [position.x + dx * share, position.z + dz * share];
    this.#spot.set(x, this.#floorAt(x, z), z);
    this.#velocity.set((dx * share) / dt, 0, (dz * share) / dt);
    player.carry(this.#spot, this.#velocity, left > 0.05 ? yawTowards(dx, dz) : player.facing);
    if (share >= 1) this.#way?.shift();
  }

  #floorAt(x: number, z: number): number {
    return this.#sources.world.groundHeight(x, z, 0.1, 0.6);
  }

  /**
   * In the evening and in a storm no race begins, and everybody goes home or under a roof; but one
   * that is on is rowed to its end. Whoever only watches does not wait for that in the rain.
   */
  #closeUp(dt: number): void {
    const phase = this.#state?.phase;
    const { storm } = this.#sources.hush;
    const shut = !this.#sources.open();
    this.#closed = shut && phase !== 'race' && (phase !== 'ready' || storm);
    this.#drenched = storm;
    // How it went they still hear, and cheer or pant in their boat.
    if (this.#closed && this.#me && this.over >= CONFIG.joy) this.leave();
    this.homegoers.step(dt, this.#goesHome);
  }

  readonly #goesHome = (index: number): boolean =>
    this.#closed || (this.#drenched && index >= this.hands.length);
}
