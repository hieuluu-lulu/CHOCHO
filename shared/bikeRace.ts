import { COURSE_IDS, courseOf, gateAt, gatesOf, type CourseId } from './bikeCourses.ts';
import { BikePack, FIRST_RIDER, isVillager, quickest, RIDER_COUNT } from './bikePack.ts';
import { isFields, isWhole, oneOf, readAll, type Fields } from './reading.ts';

/**
 * Đua xe đạp: the rules, and whoever sees to it that they are kept. Everybody starts at the same
 * moment and rides their own bicycle in their own window, which tells every gate they have come
 * through, and when. The referee takes a gate only in its order, and only if one can have been
 * there by then. Those of the village fill up the field: they are ridden here, a second ahead of
 * the clock, so that every window shows them in the same place at the same time. The window that
 * keeps a room has its race, and the window of somebody alone has their own.
 */

/** Times in seconds, lengths in meters. */
export const BIKE_RULES = {
  gather: 25,
  /** Up to the line, a foot on the ground, and wait for the flag. */
  ready: 8,
  /** Three, two, one: the last seconds of that are counted. */
  count: 3,
  /**
   * So long the others have once the first is through; once all people are and there is somebody
   * for every step of the podium; and to get one's breath back when nobody is on the way any more.
   */
  close: 60,
  patience: 9,
  breather: 4,
  /** And so long at most until the first one is. */
  limits: { fields: 330, village: 540, hall: 200 },
  podium: 12,
  /** So many ride at most; those of the village fill up to so many. */
  riders: 8,
  field: 5,
  /**
   * Abreast at the line, so far apart. The next row stands so far behind that whoever looks over a
   * shoulder in the first one does not look at the back of a head.
   */
  abreast: 5,
  lane: 0.82,
  first: 0.9,
  row: 4.9,
  /** A window's clock may be so far off, and nobody is faster than this share of the quickest. */
  late: 1.6,
  fair: 0.9,
  /** For the first, the second and the third. */
  points: [3, 2, 1],
} as const;

/** `gather`: who rides? `ready`: at the line. `race`. `podium`: garlands and nước mía. */
export const BIKE_PHASES = ['gather', 'ready', 'race', 'podium'] as const;
export type BikePhase = (typeof BIKE_PHASES)[number];

/** `home`: through the ribbon, or as far as they got. */
export const BIKE_ROLES = ['waits', 'ready', 'rides', 'home'] as const;
export type BikeRole = (typeof BIKE_ROLES)[number];

export interface BikePlayer {
  readonly who: number;
  readonly role: BikeRole;
  /** Which place at the line is theirs, from 0; null for whoever does not ride. */
  readonly lane: number | null;
  /** Gates they have come through. */
  readonly gates: number;
  /** When they were over the line, in hundredths of a second; null if they are not, or not yet. */
  readonly time: number | null;
  /** From 1, once it is certain; null until then. */
  readonly place: number | null;
  readonly points: number;
  /**
   * Of those of the village: how far they are at the beginning of this second, and at its end. A
   * window knows better where people are.
   */
  readonly from: number;
  readonly to: number;
}

/** How a race stands. A new object whenever anything but the time changes: once a second. */
export interface BikeState {
  readonly phase: BikePhase;
  /** Seconds until the phase is over, as of when this was told. */
  readonly left: number;
  readonly round: number;
  readonly course: CourseId;
  readonly players: readonly BikePlayer[];
  /** Whole seconds since the flag; what is told of the village is about the one that begins. */
  readonly second: number;
  /** Whether somebody is through already: from now on time is running out. */
  readonly closing: boolean;
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };
/** Whoever was one too many for a race is the first in the next one. */
type Player = Mutable<BikePlayer> & { missed: boolean; toldAt: number };

export interface BikeGameOptions {
  /** A number from 0 to 1, for how those of the village ride. */
  readonly random: () => number;
  readonly present: () => number;
}

/** How far behind the line somebody stands in their lane, and how far to the right of the middle. */
export function placeInLane(lane: number): { readonly behind: number; readonly aside: number } {
  const { abreast, first, row, lane: apart } = BIKE_RULES;
  const at = lane % abreast;
  return {
    behind: first + Math.floor(lane / abreast) * row,
    // From the middle outwards: whoever is alone in a row does not stand at the edge of the road.
    aside: ([0, -1, 1, -2, 2][at] ?? 0) * apart,
  };
}

const toHundredths = (seconds: number): number => Math.max(Math.round(seconds * 100), 0);

export class BikeGame {
  readonly #options: BikeGameOptions;
  #players: Player[] = [];
  #phase: BikePhase | null = null;
  #left = 0;
  #round = 0;
  #course: CourseId = COURSE_IDS[0];
  #clock = 0;
  #second = 0;
  #closing = false;
  #pack: BikePack | null = null;
  #told: BikeState | null = null;

  constructor(options: BikeGameOptions) {
    this.#options = options;
  }

  /** Null while nobody plays. The same object until something changes; `left` runs on. */
  get state(): BikeState | null {
    if (this.#phase === null) return null;
    this.#told ??= {
      ...{ phase: this.#phase, left: this.#left, round: this.#round, course: this.#course },
      players: this.#players.map(
        ({ who, role, lane, gates, time, place, points, from, to }): BikePlayer => ({
          ...{ who, role, lane, gates, time, place, points, from, to },
        }),
      ),
      ...{ second: this.#second, closing: this.#closing },
    };
    return this.#told;
  }

  get left(): number {
    return this.#left;
  }

  /** Somebody wants to ride: they open the game, or are in the next race of it. */
  call(who: number): void {
    if (isVillager(who)) return;
    if (this.#phase === null) this.#enter('gather', BIKE_RULES.gather);
    const gathers = this.#phase === 'gather';
    const known = this.#find(who);
    if (!known) this.#players.push(this.#newcomer(who, gathers ? 'ready' : 'waits', !gathers));
    else if (gathers) {
      // Whoever says it twice does not want to wait any longer.
      if (known.role === 'ready') this.#left = Math.min(this.#left, 0.5);
      known.role = 'ready';
    }
    const ready = this.#people.filter(({ role }) => role === 'ready').length;
    // There is still the course to be chosen.
    if (gathers && ready >= this.#options.present()) this.#left = Math.min(this.#left, 8);
    this.#changed();
  }

  /** The other course; that is for whoever has opened the game. */
  turn(who: number): void {
    if (this.#phase !== 'gather' || this.#people[0]?.who !== who) return;
    const at = COURSE_IDS.indexOf(this.#course);
    this.#course = COURSE_IDS[(at + 1) % COURSE_IDS.length] ?? this.#course;
    this.#changed();
  }

  quit(who: number): void {
    if (!this.#find(who)) return;
    this.#players = this.#players.filter((player) => player.who !== who);
    this.#changed();
    if (this.#people.length === 0) this.#close();
    else if (this.#phase === 'ready' || this.#phase === 'race') {
      // Those of the village do not race for whoever only looks on.
      const racing = this.#people.some(({ role }) => role === 'rides' || role === 'home');
      if (!racing) this.#gather();
      else if (this.#phase === 'race') this.#hurry();
    }
  }

  /**
   * Somebody has come through a gate, by their own clock, in hundredths of a second. Whatever
   * comes out of order, or sooner than one can ride there, does not count.
   */
  gate(who: number, gate: number, time: number): void {
    const player = this.#find(who);
    if (this.#phase !== 'race' || player?.role !== 'rides' || gate !== player.gates) return;
    const { late, fair } = BIKE_RULES;
    const course = courseOf(this.#course);
    const told = Math.max(time / 100, this.#clock - late);
    const before = gate === 0 ? 0 : gateAt(course, gate - 1);
    const least = quickest(course, before, gateAt(course, gate)) * fair;
    if (told > this.#clock + late || told - player.toldAt < least) return;
    player.gates += 1;
    player.toldAt = told;
    if (player.gates === gatesOf(course)) this.#arrive(player, told);
    this.#changed();
  }

  update(dt: number): void {
    if (this.#phase === null) return;
    this.#left -= dt;
    if (this.#phase === 'race') this.#ride(dt);
    else if (this.#left > 0) return;
    else if (this.#phase === 'gather') this.#begin();
    else if (this.#phase === 'podium') this.#gather();
    else {
      this.#clock = -this.#left;
      this.#enter('race', BIKE_RULES.limits[this.#course] + this.#left);
    }
  }

  get #people(): Player[] {
    return this.#players.filter(({ who }) => !isVillager(who));
  }

  #find(who: number): Player | undefined {
    return this.#players.find((player) => player.who === who);
  }

  #newcomer(who: number, role: BikeRole, missed: boolean): Player {
    return {
      ...{ who, role, missed, lane: null, gates: 0, time: null, place: null },
      ...{ points: 0, from: 0, to: 0, toldAt: 0 },
    };
  }

  #enter(phase: BikePhase, left: number): void {
    this.#phase = phase;
    this.#left = left;
    this.#changed();
  }

  /** Everybody stands about again, and is asked who rides next. */
  #gather(): void {
    for (const player of this.#players) {
      player.role = 'waits';
      player.lane = null;
    }
    this.#pack = null;
    this.#enter('gather', BIKE_RULES.gather);
  }

  #begin(): void {
    const ready = this.#people.filter(({ role }) => role === 'ready');
    if (ready.length === 0) {
      this.#close();
      return;
    }
    const { riders, field } = BIKE_RULES;
    const waited = ready.filter(({ missed }) => missed);
    const rest = ready.filter(({ missed }) => !missed);
    const riding = [...waited, ...rest].slice(0, riders);
    const others = this.#people.filter((player) => !riding.includes(player));
    // As many of the village as there is room for, and one of them at least: chú Bảy.
    const filled = Math.max(field - riding.length, riding.length < riders ? 1 : 0);
    const villagers = Array.from({ length: Math.min(filled, RIDER_COUNT) }, (_, index) => {
      const who = FIRST_RIDER + index;
      const villager = this.#newcomer(who, 'rides', false);
      villager.points = this.#find(who)?.points ?? 0;
      return villager;
    });
    for (const player of others) {
      player.missed = player.role === 'ready';
      player.role = 'waits';
      player.lane = null;
    }
    this.#pack = new BikePack(courseOf(this.#course), this.#options.random);
    [...riding, ...villagers.reverse()].forEach((player, lane) => {
      Object.assign(player, { role: 'rides', lane, gates: 0, time: null, place: null, toldAt: 0 });
      player.missed = false;
      if (!isVillager(player.who)) return;
      const gone = -placeInLane(lane).behind;
      this.#pack?.add(player.who, gone);
      player.to = gone;
    });
    this.#players = [...this.#people, ...villagers];
    this.#round += 1;
    this.#clock = 0;
    this.#second = 0;
    this.#closing = false;
    this.#plan();
    this.#enter('ready', BIKE_RULES.ready);
  }

  /** What those of the village do in the second that comes. */
  #plan(): void {
    const pack = this.#pack;
    if (!pack) return;
    const course = courseOf(this.#course);
    let against: number | null = null;
    for (const { role, gates, toldAt } of this.#people) {
      if (role !== 'rides') continue;
      // Between two gates it is a guess: on they go at a usual pace, but not through the next one.
      const from = gates === 0 ? 0 : gateAt(course, gates - 1);
      const guess = Math.min(from + (this.#clock - toldAt) * 6.5, gateAt(course, gates));
      against = Math.max(against ?? 0, guess);
    }
    pack.ride(1, against);
    for (const player of this.#players) {
      if (!isVillager(player.who)) continue;
      player.from = player.to;
      player.to = pack.goneOf(player.who);
    }
  }

  #ride(dt: number): void {
    this.#clock += dt;
    while (this.#phase === 'race' && this.#clock >= this.#second + 1) {
      this.#second += 1;
      this.#passGates();
      this.#plan();
      this.#changed();
    }
    // Theirs is known a second ahead: they are home when that moment has come.
    for (const player of this.#players) {
      if (player.role !== 'rides' || !isVillager(player.who)) continue;
      const time = this.#pack?.timeOf(player.who) ?? null;
      if (time !== null && time <= this.#clock) this.#arrive(player, time);
    }
    if (this.#left <= 0) this.#finish();
  }

  /** What is over by now they have ridden: through how many gates has that been? */
  #passGates(): void {
    const course = courseOf(this.#course);
    const last = gatesOf(course) - 1;
    for (const player of this.#players)
      if (isVillager(player.who))
        while (player.gates < last && player.to >= gateAt(course, player.gates)) player.gates += 1;
  }

  /** Through the ribbon. Places go by the time, whichever was told first. */
  #arrive(player: Player, time: number): void {
    player.role = 'home';
    player.time = toHundredths(time);
    player.gates = gatesOf(courseOf(this.#course));
    if (!this.#closing) this.#left = Math.min(this.#left, BIKE_RULES.close);
    this.#closing = true;
    this.#rank();
    this.#hurry();
    this.#changed();
  }

  /** Once all people are home nobody wants to wait for the last ones for long. */
  #hurry(): void {
    const { patience, breather, points } = BIKE_RULES;
    const rides = this.#players.filter(({ role }) => role === 'rides');
    const home = this.#players.filter(({ time }) => time !== null).length;
    if (rides.length === 0) this.#left = Math.min(this.#left, breather);
    else if (rides.every(({ who }) => isVillager(who)) && home >= points.length)
      this.#left = Math.min(this.#left, patience);
  }

  #rank(): void {
    this.#players
      .filter(({ time }) => time !== null)
      .sort((one, other) => (one.time ?? 0) - (other.time ?? 0))
      .forEach((player, index) => {
        player.place = index + 1;
      });
  }

  /** It is over for whoever is still on the way as well: they are placed as far as they got. */
  #finish(): void {
    const course = courseOf(this.#course);
    const far = ({ who, gates, from }: Player): number =>
      isVillager(who) ? from : gates === 0 ? 0 : gateAt(course, gates - 1);
    const home = this.#players.filter(({ time }) => time !== null).length;
    this.#players
      .filter(({ role }) => role === 'rides')
      .sort((one, other) => far(other) - far(one))
      .forEach((player, index) => {
        player.role = 'home';
        player.place = home + index + 1;
      });
    for (const player of this.#players)
      if (player.role === 'home' && player.time !== null)
        player.points += BIKE_RULES.points[(player.place ?? 0) - 1] ?? 0;
    this.#enter('podium', BIKE_RULES.podium);
  }

  #close(): void {
    this.#phase = null;
    this.#players = [];
    this.#round = 0;
    this.#pack = null;
    this.#course = COURSE_IDS[0];
    this.#changed();
  }

  #changed(): void {
    this.#told = null;
  }
}

/** What a window asks of a race that the room keeps. */
export const BIKE_ACTS = ['call', 'quit', 'turn', 'gate'] as const;
export type BikeAct = (typeof BIKE_ACTS)[number];
export interface BikeRequest {
  readonly act: BikeAct;
  /** For `gate`: which one, from 0, and when, in hundredths of a second; 0 for anything else. */
  readonly gate: number;
  readonly time: number;
}

const MOST_GATES = 64;
const MOST_TIME = 1e5;

export function playBikes(game: BikeGame, who: number, { act, gate, time }: BikeRequest): void {
  if (act === 'call') game.call(who);
  else if (act === 'quit') game.quit(who);
  else if (act === 'turn') game.turn(who);
  else game.gate(who, gate, time);
}

/** Reads what a window has sent; null for anything else. */
export function readBikeRequest(sent: Fields): BikeRequest | null {
  const act = oneOf(BIKE_ACTS, sent.act);
  const { gate, time } = sent;
  return act && isWhole(gate, MOST_GATES) && isWhole(time, MOST_TIME) ? { act, gate, time } : null;
}

const isCount = (value: unknown): value is number => isWhole(value, 1e6);
const isDistance = (value: unknown): value is number =>
  typeof value === 'number' && value > -50 && value < 5000;

function readPlayer(sent: unknown): BikePlayer | null {
  if (!isFields(sent)) return null;
  const { who, lane, gates, time, place, points, from, to } = sent;
  const role = oneOf(BIKE_ROLES, sent.role);
  if (!isWhole(who, FIRST_RIDER + RIDER_COUNT) || !role || !isWhole(gates, MOST_GATES + 1))
    return null;
  if (!(lane === null || isWhole(lane, BIKE_RULES.riders))) return null;
  if (!(time === null || isWhole(time, MOST_TIME)) || !isCount(points)) return null;
  if (!(place === null || isWhole(place, 100)) || !isDistance(from) || !isDistance(to)) return null;
  return { who, role, lane, gates, time, place, points, from, to };
}

/** Reads what the room has sent; null for anything else. */
export function readBikeState(sent: unknown): BikeState | null {
  if (!isFields(sent)) return null;
  const { left, round, second, closing } = sent;
  const phase = oneOf(BIKE_PHASES, sent.phase);
  const course = oneOf(COURSE_IDS, sent.course);
  const players = readAll(sent.players, readPlayer);
  if (!phase || !course || !players || !isCount(round) || !isCount(second)) return null;
  if (typeof left !== 'number' || !(left > -1 && left < 1000)) return null;
  if (typeof closing !== 'boolean') return null;
  return { phase, left, round, course, players, second, closing };
}
