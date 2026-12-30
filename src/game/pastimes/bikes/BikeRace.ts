import { Vector3 } from 'three';
import { courseOf, gateAt, gatesOf, pointOn, type CourseId } from '../../../../shared/bikeCourses';
import { isVillager } from '../../../../shared/bikePack';
import {
  BIKE_RULES,
  type BikeAct,
  type BikePlayer,
  type BikeState,
} from '../../../../shared/bikeRace';
import { BIKE_CONFIG as CONFIG, riderName, type BikeLine } from '../../../data/bikeRace';
import type { PastimeAction } from '../../../data/pastimes';
import type { BikesView, GameBoard } from '../../GameplayHud';
import type { PlayerActions } from '../../input/PlayerActions';
import type { CollisionWorld, Point3 } from '../../physics/CollisionWorld';
import type { Spot } from '../../navigation/Spot';
import { BoardKeeper } from '../group/BoardKeeper';
import type { Fellow } from '../group/Fellow';
import type { Stand } from '../group/Stand';
import { away, type OnPastime, type Pastime, type Performer } from '../Pastime';
import { standOf, type BikePlace } from './BikePlace';
import { createOwnBikes, createRoomBikes, type BikeRoom, type BikeTable } from './BikeTable';
import { Manner } from './Manner';
import { RaceClock } from './RaceClock';
import { RacePedals, type Mount } from './RacePedals';
import { RaceTrack } from './RaceTrack';
import { laneAt, RiderField, type OnCourse } from './RiderField';

/** The player's bicycle, as whoever runs the scene hands it to them, and takes it from them. */
export interface Saddle {
  /** The bicycle the player sits on; null while they sit on none. */
  readonly mount: Mount | null;
  /** It is brought to a spot, with the player on it, and the camera behind them. */
  lend(place: Stand & { readonly y?: number }): void;
  /** They get off, and somebody parks it over there. */
  park(place: Stand): void;
  /** The camera looks at them from this side at once. */
  look(yaw: number): void;
}

/** The best times on the board. */
export interface TimeKeeper {
  bestOf(course: CourseId): number | null;
  /** Returns whether it is the best one so far. */
  record(course: CourseId, hundredths: number): boolean;
}

export interface BikeSources {
  readonly place: BikePlace;
  readonly world: CollisionWorld;
  readonly random: () => number;
  /** The player's place in the room; null outside of one. */
  readonly seat: () => number | null;
  readonly name: () => string;
  readonly room: BikeRoom | null;
  readonly fellows: () => readonly Fellow[];
  /** Whether anybody would set off now; and whether it thunders. */
  readonly open: () => boolean;
  readonly storm: () => boolean;
  /** How wet the road is, from 0 to 1. */
  readonly wet: () => number;
  readonly sees: (x: number, z: number) => boolean;
  /** Whether one of those who ride along is needed where they live, by their number. */
  readonly wanted: (who: number) => boolean;
  readonly saddle: Saddle;
  readonly times: TimeKeeper;
  /** Chú Bảy rings, over there. */
  readonly onBell: (spot: Spot) => void;
  readonly emit: OnPastime;
}

const NOBODY: readonly never[] = [];
/** Breath is told in so many steps. */
const STEPS = 20;
/** So long it says that the start was called off, and that one has to press again to give up. */
const TOLD = 5;
const DOUBT = 2.6;
/** On the last meters it is said so. */
const SPRINT = 60;
/** The flag has fallen this long ago, and `ĐI!` is still to be read. */
const GO = 0.9;
/** Whoever is off the bicycle for so long in the middle of a race has fallen. */
const FALLEN = 1.2;
/** So long it takes to come down from the podium, and so far before it one lands. */
const STEP_OFF = 0.42;
const STEP_AHEAD = 1;

/**
 * Đua xe đạp: with chú Bảy, Tí, Na and Bờm, or with everybody else in the room. Each rides their
 * own bicycle in their own window, and tells the referee which gates they have come through; the
 * rules are the referee's, see `shared/bikeRace`.
 */
export class BikeRace implements Pastime {
  readonly id = 'bikes';
  readonly target = 'bikes';
  readonly total = null;
  readonly count = null;
  readonly gauge = null;
  readonly field: RiderField;
  readonly pedals = new RacePedals();
  /** How the player sits on the bicycle, and looks. */
  readonly manner = new Manner();
  readonly #sources: BikeSources;
  readonly #own: BikeTable;
  readonly #shared: BikeTable | null;
  readonly #boards = new BoardKeeper();
  readonly #clock = new RaceClock();
  #table: BikeTable;
  #state: BikeState | null = null;
  #me: BikePlayer | null = null;
  /** Everybody else in the room who rides, by their place in it. */
  readonly #tracks = new Map<number, RaceTrack>();
  readonly #people: OnCourse[] = [];
  readonly #near: Spot[] = [];
  /** When the player came through each gate, in hundredths; and since when that has been told. */
  readonly #passed: number[] = [];
  #told = 0;
  /** Seconds since the flag that the last word of the count was about. */
  #counted = -Infinity;
  #pushed = false;
  /** How the push off went, for as long as that is told. */
  #push: BikeLine | null = null;
  #sincePush = 0;
  /** Off the road; beyond it for good, until somebody puts them back; and off the bicycle. */
  #offFor = 0;
  #lostFor = 0;
  #fallenFor = 0;
  #rollsOut = 0;
  /** Height of the road at the last gate: on a bridge it is not that of the land. */
  #gateY: number | undefined;
  #calledOff = Infinity;
  #doubts = Infinity;
  #record = false;
  #finish: BikesView['finish'] = NOBODY;
  /** Those on the way, one behind the other, looked at so often. */
  #order: readonly number[] = NOBODY;
  #sinceOrder = 0;
  /** Whether the camera has just been put somewhere else. */
  #cut = false;
  /** At which place the player has been honoured, and the time they still take to come down. */
  #stoodAt: number | null = null;
  #stepsOff = 0;
  readonly #spot = new Vector3();
  readonly #velocity = new Vector3();
  readonly #point = { x: 0, z: 0, yaw: 0 };

  constructor(sources: BikeSources) {
    this.#sources = sources;
    const { place, world, random, room, sees, wanted, onBell } = sources;
    this.#own = createOwnBikes(random);
    this.#shared = room ? createRoomBikes(room) : null;
    this.#table = this.#own;
    this.field = new RiderField({ place, world, sees, wanted, onBell });
  }

  get active(): boolean {
    return this.#me !== null;
  }

  get attended(): boolean {
    if (this.#me) return false;
    return this.#calledOff < TOLD || (this.#state?.phase === 'gather' && this.#state.round === 0);
  }

  get carries(): Pastime['carries'] {
    return this.#honoured || this.#stepsOff > 0 ? 'standing' : null;
  }

  get state(): BikeState | null {
    return this.#state;
  }

  /** Seconds since the flag; less than nothing before it, and -Infinity without a race. */
  get time(): number {
    return this.#clock.time;
  }

  /** Seconds since everybody who has a place was called to the podium; null while nobody is. */
  get honoured(): number | null {
    return this.#state?.phase === 'podium' ? BIKE_RULES.podium - this.#table.left : null;
  }

  /** How far whoever is farthest has got, in meters from the start; -Infinity without a race. */
  get front(): number {
    if (this.#state?.phase !== 'race') return -Infinity;
    let front = this.rides ? this.pedals.track.gone : -Infinity;
    for (const { mood, gone } of this.field.riders)
      if (mood === 'races') front = Math.max(front, gone);
    for (const track of this.#tracks.values()) front = Math.max(front, track.gone);
    return front;
  }

  /** What the referee has on somebody, by their number; null for whoever does not play. */
  playerOf(who: number): BikePlayer | null {
    return this.#state?.players.find((player) => player.who === who) ?? null;
  }

  /** Whether the player is in the saddle for a race: at the line, on the way, or just through. */
  get rides(): boolean {
    return this.#rides || (this.#me?.role === 'home' && this.#state?.phase === 'race');
  }

  /** The gate that comes next for the player; null without one. */
  get nextGate(): number | null {
    return this.#rides && !this.pedals.track.isHome ? this.pedals.track.gates : null;
  }

  /** Which way the camera looks by itself while everybody is honoured. */
  get outlook(): number | null {
    return this.#honoured ? this.#sources.place.podium.yaw - Math.PI : null;
  }

  get action(): PastimeAction | null {
    const [state, me] = [this.#state, this.#me];
    if (!me) return state ? 'joinBikes' : 'callBikes';
    if (state?.phase === 'gather') return me.role === 'ready' ? 'startBikes' : 'againBikes';
    return this.#steady ? 'pushOff' : null;
  }

  /** The course is for whoever has opened the game to choose; anybody may leave. */
  get other(): PastimeAction | null {
    if (!this.#me) return null;
    const chooses = this.#state?.phase === 'gather' && this.#me.role === 'ready';
    return chooses && this.#isHost ? 'turnCourse' : 'leaveBikes';
  }

  get line(): BikeLine {
    const [state, me] = [this.#state, this.#me];
    if (!me && this.#calledOff < TOLD) return 'called-off';
    if (!state || !me) return 'called';
    if (this.#doubts < DOUBT) return 'giveUp';
    switch (state.phase) {
      case 'gather':
        if (me.role === 'ready') return this.#isHost ? 'choosing' : 'waiting';
        return state.round > 0 ? 'again' : 'waiting';
      case 'podium':
        if (me.place === null) return 'nextRace';
        return me.place === 1 ? 'first' : me.place <= 3 ? 'podium' : 'cheered';
      case 'ready':
      case 'race':
        if (me.role === 'home') return 'home';
        return me.role === 'rides' ? this.#wayside : 'nextRace';
    }
  }

  get subject(): string | null {
    const caller = this.#state?.players.find(({ role }) => role === 'ready');
    return caller ? this.nameOf(caller.who) : null;
  }

  /** Nobody is there to ride with while the village sleeps, or sits out a storm. */
  get deserted(): boolean {
    return !this.#sources.open();
  }

  get board(): GameBoard | null {
    const state = this.#state;
    if (!this.#me || !state) return this.#boards.show(null);
    return this.#boards.show({
      ...{ game: 'bikes', phase: state.phase, players: state.players, self: this.#self },
      ...{ left: this.#table.left, blind: null, bikes: this.#view(state, this.#me) },
      nameOf: (who) => this.nameOf(who),
    });
  }

  nameOf(who: number): string {
    if (isVillager(who)) return riderName(who);
    if (who === this.#self) return this.#sources.name();
    return this.#sources.fellows().find(({ seat }) => seat === who)?.name ?? '';
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (this.#me || !this.#sources.open()) return Infinity;
    const distance = away(player, this.#sources.place.meeting);
    // The board can be read from the saddle too, if one stops beside it.
    return distance <= CONFIG.join * (riding ? 1.3 : 1) ? distance : Infinity;
  }

  interact(): void {
    const { action } = this;
    if (action === 'pushOff') this.#pushOff();
    else if (action !== null) {
      this.#ask('call');
      this.#sources.emit('ask', this.id);
      this.#look();
    }
  }

  interactOther(): void {
    const { other } = this;
    if (other === 'turnCourse') {
      this.#ask('turn');
      this.#sources.emit('ask', this.id);
    } else if (other === 'leaveBikes') {
      // In the middle of it nobody gives up by accident.
      if (this.#rides && this.#doubts >= DOUBT) this.#doubts = 0;
      else this.leave();
    }
  }

  /** What the player's bicycle is told, instead of what the player presses, while they race. */
  steer(dt: number, actions: PlayerActions, yaw: number): PlayerActions {
    const { mount } = this.#sources.saddle;
    if (!mount || !this.rides) return actions;
    this.#lookAround();
    this.pedals.findShelter(mount, this.#near);
    if (this.pedals.steers === 'races') this.pedals.keepClear(dt, mount, this.#near);
    return this.pedals.steer(dt, actions, yaw, mount);
  }

  /** The player rings: whoever rides right ahead of them moves over. */
  ring(): void {
    if (this.#rides) this.field.yieldTo(this.pedals.track);
  }

  update(dt: number, player: Performer): void {
    this.#calledOff += dt;
    this.#doubts += dt;
    this.#sincePush += dt;
    this.#cut = false;
    this.#chooseTable();
    this.#table.step(dt);
    this.#clock.step(dt, this.#table.state, this.#table.left);
    this.#look();
    this.#closeUp();
    this.#count();
    this.pedals.wet = this.#sources.wet();
    if (this.#rides) this.#race(dt);
    else if (this.#me?.role === 'home' && this.#state?.phase === 'race') this.#roll(dt);
    this.#trackOthers(dt);
    this.field.step(dt, this.#state, this.#clock, this.#people, this.#cut);
    this.#carryOneself(dt);
    if (!this.#me) return;
    this.#sinceOrder += dt;
    if (this.#sinceOrder >= CONFIG.ranked) this.#rank();
    if (this.#honoured) this.#stand(player);
    else if (this.#stepsOff > 0) this.#stepOff(dt, player);
    else if (!this.rides && away(player.position, this.#sources.place.meeting) > CONFIG.far)
      this.leave();
  }

  leave(): void {
    if (!this.#me) return;
    this.#ask('quit');
    this.#stop();
    this.#look();
  }

  reset(): void {
    this.leave();
    if (!this.#isShared) this.field.reset();
  }

  get #self(): number {
    return this.#sources.seat() ?? 0;
  }

  get #isShared(): boolean {
    return this.#table === this.#shared;
  }

  /** Whether the player has opened the game, or whoever has is gone. */
  get #isHost(): boolean {
    return this.#state?.players.find(({ who }) => !isVillager(who))?.who === this.#self;
  }

  /** Whether the player is on the course, or waits at the line for the flag. */
  get #rides(): boolean {
    const phase = this.#state?.phase;
    return this.#me?.role === 'rides' && (phase === 'ready' || phase === 'race');
  }

  /** Whether the player has a place, and stands there to be clapped at. */
  get #honoured(): boolean {
    return this.#state?.phase === 'podium' && this.#me?.role === 'home' && this.#me.place !== null;
  }

  /** Whether the right moment to push off is close, or just now. */
  get #steady(): boolean {
    const { time } = this.#clock;
    return this.#rides && !this.#pushed && time > -3 && time < CONFIG.push.good;
  }

  /** What is told on the way. */
  get #wayside(): BikeLine {
    const { time } = this.#clock;
    const { breath, track, tucked } = this.pedals;
    if (this.#push && this.#sincePush < 1.6) return this.#push;
    if (time < 0) return this.#steady ? 'steady' : 'rolling';
    if (track.off > 0 && this.#offFor > 0.8) return 'lost';
    if (breath.puffed) return 'puffed';
    if (track.course && track.course.length - track.gone < SPRINT) return 'sprint';
    return tucked ? 'draft' : 'race';
  }

  #ask(act: BikeAct, gate = 0, time = 0): void {
    this.#table.ask({ act, gate, time });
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
    this.pedals.steers = 'free';
    this.#pushed = false;
    this.#push = null;
    this.#doubts = Infinity;
    [this.#stepsOff, this.#stoodAt] = [0, null];
  }

  /** Looks how the race stands, and what has happened in it since. */
  #look(): void {
    const { state } = this.#table;
    const before = this.#state;
    if (state === before) return;
    const [role, phase] = [this.#me?.role, before?.phase];
    this.#state = state;
    this.#me = state?.players.find(({ who }) => who === this.#self) ?? null;
    if (state?.phase !== phase || state?.round !== before?.round) this.#enter(state);
    this.#honour(state);
    if (!this.#me || !state) {
      this.#stop();
      return;
    }
    if (role === 'rides' && this.#me.role === 'home' && this.#me.time !== null) this.#arrive();
  }

  /** Another part of it has begun. */
  #enter(state: BikeState | null): void {
    const { saddle, place } = this.#sources;
    if (state?.phase !== 'race') this.#tracks.clear();
    if (!state || !this.#me) return;
    if (state.phase === 'ready' || (state.phase === 'race' && this.pedals.steers === 'free')) {
      if (this.#me.role !== 'rides' || this.#me.lane === null) return;
      // Also for whoever has come on foot: somebody has fetched their bicycle.
      const { lane } = this.#me;
      this.#begin(state.course, lane);
      saddle.lend(laneAt(lane, state.phase === 'ready' ? CONFIG.runUp : 0));
      this.#cut = true;
    } else if (state.phase === 'podium') {
      this.pedals.steers = 'free';
      if (!this.#honoured || this.#me.lane === null) return;
      const spot = place.parking[this.#me.lane % place.parking.length];
      if (spot) saddle.park(spot);
      saddle.look(place.podium.yaw - Math.PI);
      this.#cut = true;
      this.#sources.emit(this.#me.place === 1 ? 'won' : 'applaud', this.id);
    } else if (state.phase === 'gather') {
      this.pedals.steers = 'free';
      if (this.#stoodAt !== null) this.#stepsOff = STEP_OFF;
    }
  }

  #begin(course: CourseId, lane: number): void {
    this.pedals.begin(lane);
    this.pedals.track.begin(course, lane);
    this.#passed.length = 0;
    [this.#told, this.#counted, this.#pushed, this.#push] = [0, -Infinity, false, null];
    [this.#offFor, this.#lostFor, this.#fallenFor, this.#gateY] = [0, 0, 0, undefined];
    this.#record = false;
  }

  /** The list of those who are through, made anew only when there is somebody else on it. */
  #honour(state: BikeState | null): void {
    const placed = (state?.players ?? []).filter(({ place }) => place !== null);
    const known = this.#finish;
    const same =
      placed.length === known.length &&
      known.every(({ who, place, time }) =>
        placed.some((one) => one.who === who && one.place === place && one.time === time),
      );
    if (same) return;
    this.#finish = placed
      .map(({ who, place, time }) => ({
        ...{ who, name: this.nameOf(who), me: who === this.#self },
        ...{ place: place ?? 0, time },
      }))
      .sort((one, other) => one.place - other.place);
  }

  /** Ba, hai, một, đi! It is heard by everybody who is near enough. */
  #count(): void {
    const { time } = this.#clock;
    if (time === -Infinity) {
      this.#counted = -Infinity;
      return;
    }
    const word = Math.floor(time);
    if (word <= this.#counted || word < -3 || word > 0) return;
    const { emit } = this.#sources;
    this.#counted = word;
    if (word < 0) emit('chant', this.id);
    else {
      emit('begin', this.id);
      emit('thump', this.id);
    }
  }

  /** The foot goes down: best in the moment the flag does. */
  #pushOff(): void {
    if (!this.#steady) return;
    this.#pushed = true;
    this.#sincePush = 0;
    const how = this.pedals.breath.pushOff(this.#clock.time);
    this.#push = how === 'early' ? 'early' : how === 'good' ? 'pushed' : null;
    if (how !== 'plain') this.#sources.emit(how === 'good' ? 'heave' : 'mistaken', this.id);
  }

  /** One step of whoever rides, or waits for the flag. */
  #race(dt: number): void {
    const { saddle } = this.#sources;
    const { pedals } = this;
    const { mount } = saddle;
    const { time } = this.#clock;
    const lane = this.#me?.lane ?? 0;
    if (time < 0) {
      // Whoever has been held up is put where they belong before the count begins.
      if (time > -CONFIG.settled && (!mount || pedals.awayFromLane(mount) > 0.35)) {
        saddle.lend(laneAt(lane));
        pedals.steers = 'held';
      }
      return;
    }
    if (pedals.steers === 'held' || pedals.steers === 'rolls') pedals.steers = 'races';
    this.#lookAfter(dt, mount);
    if (!mount) return;
    const before = pedals.track.gates;
    const late = pedals.track.step(dt, mount.position.x, mount.position.z);
    if (late !== null && pedals.track.gates > before) this.#passGate(time - late, mount);
    this.#tell(dt);
  }

  #passGate(at: number, { position }: Mount): void {
    const { track } = this.pedals;
    this.#passed.push(Math.max(Math.round(at * 100), 0));
    this.#gateY = position.y;
    this.#told = Infinity;
    this.#sources.emit(track.isHome ? 'ribbon' : 'gate', this.id);
    if (!track.isHome) return;
    this.pedals.steers = 'rollsOut';
    this.#rollsOut = CONFIG.rollOut;
  }

  /** Tells the referee of the first gate that they do not know of yet, and again if need be. */
  #tell(dt: number): void {
    const gate = this.#me?.gates ?? 0;
    const time = this.#passed[gate];
    this.#told += dt;
    if (time === undefined || this.#told < CONFIG.retell) return;
    this.#told = 0;
    this.#ask('gate', gate, time);
    if (this.#isShared) return;
    // In one's own window there is an answer at once.
    this.#look();
    if ((this.#me?.gates ?? 0) > gate) this.#told = Infinity;
  }

  /** How the player sits there, up on the pedals or with a foot on the ground. */
  #carryOneself(dt: number): void {
    const { steers, breath } = this.pedals;
    const { time } = this.#clock;
    const speed = this.#sources.saddle.mount?.speed ?? 0;
    this.manner.step(
      dt,
      {
        waits: this.#rides && steers === 'held' && speed < 0.6,
        counted: time > -BIKE_RULES.count,
        sprints: this.#rides && steers === 'races' && breath.sprints && speed > 1.5,
        puffed: this.#rides && breath.puffed,
        rollsOut: steers === 'rollsOut',
        won: this.#me?.place === 1 || (steers === 'rollsOut' && this.#isFirst),
        honoured: this.#honoured ? this.honoured : null,
      },
      this.rides,
    );
  }

  /** Whether nobody was through before the player; the referee has the last word on it. */
  get #isFirst(): boolean {
    const length = this.pedals.track.course?.length ?? Infinity;
    const self = this.#self;
    return (
      this.#state?.players.every(({ who, time }) => who === self || time === null) === true &&
      this.field.riders.every(({ mood, gone }) => mood !== 'races' || gone < length)
    );
  }

  /** Whoever has lost the road, or their bicycle, is put back where they last were on it. */
  #lookAfter(dt: number, mount: Mount | null): void {
    const { course: limits } = CONFIG;
    const { track, steers } = this.pedals;
    if (steers !== 'races' || !track.course) return;
    this.#fallenFor = mount ? 0 : this.#fallenFor + dt;
    this.#offFor = mount && track.off > 0 ? this.#offFor + dt : 0;
    const lost = mount !== null && track.off > limits.lost;
    this.#lostFor = lost ? this.#lostFor + dt : 0;
    const back =
      this.#fallenFor > FALLEN || this.#offFor > limits.patience || this.#lostFor > limits.back;
    if (!back) return;
    const { x, z, yaw } = pointOn(track.course, track.putBack(), 0, this.#point);
    [this.#offFor, this.#lostFor, this.#fallenFor] = [0, 0, 0];
    this.#sources.saddle.lend({
      ...{ x, z, yaw },
      ...(this.#gateY === undefined ? {} : { y: this.#gateY }),
    });
    this.#sources.emit('pick', this.id);
  }

  /** Through the ribbon the bicycle rolls out by itself; then it is the player's again. */
  #roll(dt: number): void {
    const { pedals } = this;
    if (pedals.steers !== 'rollsOut') return;
    this.#rollsOut -= dt;
    const { mount } = this.#sources.saddle;
    if (mount) pedals.track.step(dt, mount.position.x, mount.position.z);
    if (this.#rollsOut <= 0 || !mount) pedals.steers = 'free';
  }

  /** The referee has them through the ribbon: their time counts now. */
  #arrive(): void {
    const { time, place } = this.#me ?? {};
    const course = this.#state?.course;
    if (time == null || !course) return;
    const { times, emit } = this.#sources;
    this.#record = times.record(course, time);
    emit(place === 1 ? 'cheer' : 'applaud', this.id);
    emit('done', this.id);
  }

  /** Where everybody else in the room is on the course, from where they are seen. */
  #trackOthers(dt: number): void {
    this.#people.length = 0;
    const state = this.#state;
    if (this.#rides) this.#people.push(this.pedals.track);
    if (state?.phase !== 'ready' && state?.phase !== 'race') return;
    for (const { seat, feet } of this.#sources.fellows()) {
      const player = state.players.find(({ who }) => who === seat);
      if (player?.lane == null || player.role === 'waits') continue;
      let track = this.#tracks.get(seat);
      if (!track) {
        track = new RaceTrack();
        track.begin(state.course, player.lane);
        this.#tracks.set(seat, track);
      }
      track.confirm(player.gates);
      if (this.#clock.time < 0) continue;
      track.step(dt, feet.x, feet.z);
      if (player.role === 'rides') this.#people.push(track);
    }
  }

  /** Whoever else is close enough on the road to ride behind, or beside. */
  #lookAround(): void {
    this.#near.length = 0;
    for (const { mood, body } of this.field.riders) if (mood === 'races') this.#near.push(body);
    const { players = NOBODY } = this.#state ?? {};
    for (const { seat, feet } of this.#sources.fellows())
      if (players.some(({ who, role }) => who === seat && role === 'rides')) this.#near.push(feet);
  }

  /** Everybody who is still on the way, from the first to the last. */
  #rank(): void {
    this.#sinceOrder = 0;
    const { phase, players = NOBODY } = this.#state ?? {};
    const order =
      phase === 'race' && this.#clock.time > 0
        ? players
            .filter(({ role }) => role === 'rides')
            .map(({ who }) => ({ who, gone: this.#goneOf(who) }))
            .sort((one, other) => other.gone - one.gone)
            .map(({ who }) => who)
        : NOBODY;
    const known = this.#order;
    if (order.length !== known.length || order.some((who, index) => who !== known[index]))
      this.#order = order;
  }

  /** How far somebody has got, as far as this window can tell. */
  #goneOf(who: number): number {
    if (who === this.#self) return this.pedals.track.gone;
    const gone = isVillager(who)
      ? this.field.riders.find((rider) => rider.who === who)?.gone
      : this.#tracks.get(who)?.gone;
    return gone ?? 0;
  }

  /** How many are ahead of the player just now, themselves counted: their place. */
  #placeNow(state: BikeState, me: BikePlayer): number {
    if (me.place !== null) return me.place;
    const { gone } = this.pedals.track;
    let place = 1;
    for (const { who, role, time } of state.players) {
      if (who === me.who || role === 'waits') continue;
      if (time !== null || this.#goneOf(who) > gone) place += 1;
    }
    return place;
  }

  #view(state: BikeState, me: BikePlayer): BikesView {
    const { breath, track, tucked } = this.pedals;
    const course = courseOf(state.course);
    const { time } = this.#clock;
    const racing = state.phase === 'ready' || state.phase === 'race';
    const gates = gatesOf(course);
    const gate = racing ? Math.max(track.gates, me.gates) : 0;
    const isCounted = racing && time >= -3 && time < GO;
    return {
      course: state.course,
      count: isCounted ? Math.max(Math.ceil(-time), 0) : null,
      steady: this.#steady,
      place: racing || state.phase === 'podium' ? this.#placeNow(state, me) : 0,
      of: state.players.filter(({ role }) => role === 'rides' || role === 'home').length,
      lap: Math.min(Math.floor(gate / course.gates.length) + 1, course.laps),
      ...{ laps: course.laps, gate, gates },
      clock: racing && time >= 0 ? Math.floor(time) : null,
      breath: Math.round(breath.left * STEPS) / STEPS,
      ...{ puffed: breath.puffed, sheltered: tucked && this.#rides },
      off: this.#rides && track.off > 0,
      closing: state.closing,
      time: me.time,
      best: this.#sources.times.bestOf(state.course),
      ...{ record: this.#record && me.time !== null, finish: this.#finish, order: this.#order },
    };
  }

  /** Off the crate again, with a little hop, onto the grass before it. */
  #stepOff(dt: number, player: Performer): void {
    this.#stepsOff = Math.max(this.#stepsOff - dt, 0);
    const from = standOf(this.#sources.place, this.#stoodAt ?? 1);
    const share = 1 - this.#stepsOff / STEP_OFF;
    const { x, z } = {
      x: from.x - Math.sin(from.yaw) * share * STEP_AHEAD,
      z: from.z - Math.cos(from.yaw) * share * STEP_AHEAD,
    };
    const y = from.y * (1 - share * share) + Math.sin(share * Math.PI) * 0.12;
    const floor = this.#sources.world.groundHeight(x, z, 0.1, 0.4);
    player.carry(this.#spot.set(x, floor + y, z), this.#velocity.set(0, 0, 0), from.yaw);
    if (this.#stepsOff === 0) this.#stoodAt = null;
  }

  /** Where whoever has a place is clapped at, up on a crate or beside them. */
  #stand(player: Performer): void {
    this.#stoodAt = this.#me?.place ?? 1;
    const goal = standOf(this.#sources.place, this.#stoodAt);
    const floor = this.#sources.world.groundHeight(goal.x, goal.z, 0.1, 0.4);
    player.carry(
      this.#spot.set(goal.x, floor + goal.y, goal.z),
      this.#velocity.set(0, 0, 0),
      goal.yaw,
    );
    player.face(goal.yaw);
  }

  /** In a storm nobody is sent off, and at night there is nobody to ride with. */
  #closeUp(): void {
    const phase = this.#state?.phase;
    if (!this.#me || this.#sources.open() || (phase !== 'gather' && phase !== 'ready')) return;
    if (this.#sources.storm()) {
      this.#calledOff = 0;
      this.#sources.emit('mistaken', this.id);
    }
    this.leave();
  }

  /** How far the gate with this number is from the start, for whoever shows it. */
  gateAt(gate: number): number {
    return this.#state ? gateAt(courseOf(this.#state.course), gate) : 0;
  }
}
