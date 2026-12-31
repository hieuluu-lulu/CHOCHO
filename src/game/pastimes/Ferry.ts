import { MathUtils, Vector3 } from 'three';
import { CALLS_ISLET, CALLS_NOBODY, CALLS_VILLAGE } from '../../../shared/motion';
import type { FerryRow } from '../../../shared/village';
import { FERRY_CONFIG as CONFIG, type PastimeAction } from '../../data/pastimes';
import type { BicyclePlacement } from '../entities/Bicycle/Bicycle';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { Cargo } from './Cargo';
import { FerryCrew, type FerryState, type Stand } from './FerryCrew';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

export type FerrySide = 'village' | 'islet';

/** Where a boat is, and which way it points. */
export interface Course extends Spot {
  yaw: number;
}

/** Where the boat puts in on one side of the river. */
export interface Mooring {
  /** The middle of the boat. */
  readonly boat: Spot;
  /** From within this circle one gets on, or calls for the boat. */
  readonly board: Spot & { readonly radius: number };
  /** Where a passenger steps ashore, and where their bicycle is put down. */
  readonly ashore: Point3 & { readonly yaw: number };
  readonly bicycle: BicyclePlacement;
  /** Where the others step from the boards into the boat, and where the landing begins. */
  readonly step: Spot;
  readonly foot: Spot;
  /** Where they wait for it, clear of everybody's way. */
  readonly wait: readonly [Stand, Stand];
}

export interface FerryPlacement {
  readonly village: Mooring;
  readonly islet: Mooring;
  /** Where the ferryman stands while he waits in the village. */
  readonly ferryman: Point3 & { readonly yaw: number };
  /** The current: how far the way across swings to the side in its middle. */
  readonly bend: number;
}

/** The other boats of the river, that fetch whoever would have to wait long for the ferry. */
export interface FerryRelief {
  /** Whether one of them comes, or lies there, for whoever has called from that side. */
  isComing(side: FerrySide): boolean;
  /** Somebody calls from there: returns whether one is there sooner than in so many seconds. */
  hail(side: FerrySide, seconds: number): boolean;
  /** The ferry has put in there after all: nobody else has to come. */
  dismiss(side: FerrySide): void;
}

export interface FerryOptions {
  readonly emit: OnPastime;
  /** Whether the player has been over before: then the seams have been seen to. */
  readonly isTight: () => boolean;
  /** Whether the ferryman is in the middle of a talk, and in no hurry. */
  readonly isBusy?: () => boolean;
  /** Null where the ferry is the only boat there is. */
  readonly relief?: FerryRelief | null;
  /** Height of whatever one walks on at a spot. */
  readonly floorAt?: (x: number, z: number) => number;
}

/** A friend who plays along, as the window that keeps the ferry has to know of them. */
export interface FerryGuest {
  /** Where they stand. */
  readonly feet: Point3;
  /** Whether they are in it, and from which side they call for it: see `shared/motion`. */
  readonly afloat: boolean;
  readonly calls: number;
}

/** Those with whom the player shares the ferry. */
export interface FerryCompany {
  /** The place of the player among them. */
  readonly seat: number;
  readonly guests: readonly FerryGuest[];
  /** Where the window that keeps the ferry has it now; null if that is this one. */
  readonly told: Readonly<FerryRow> | null;
}

/** Where somebody stands who crosses alone. */
const ALONE = { aside: 0, along: 0, bicycle: 0 } as const;
/** What is told of a crossing never says that it is over: that is told by itself. */
const ALMOST = 0.999;
/** A boat that is this much farther on after one step has not gone there. */
const LEAP = 3;
/** A bicycle this close to the landing is taken along, also when its owner walked the last bit. */
const BICYCLE_NEAR = 9;
const STILL = new Vector3();
const NO_GUESTS: readonly FerryGuest[] = [];
/** Hands drawn back, and the blades just over the water: where a stroke begins. */
const SHIPPED = -Math.PI / 2;

function berth(seat: number | null): { aside: number; along: number; bicycle: number } {
  return seat === null ? ALONE : (CONFIG.berths[seat % CONFIG.berths.length] ?? ALONE);
}

/** So many meters farther on, the way somebody faces there. */
function onwards({ x, z, yaw }: Spot & { readonly yaw: number }, meters: number): Spot {
  return { x: x - Math.sin(yaw) * meters, z: z - Math.cos(yaw) * meters };
}

/**
 * The ferry of ông Lái: it goes over to the islet and back all day long, waits a while at either
 * landing, and takes the player along, with the bicycle if it is at hand. Whoever finds it on
 * the other side calls for it, and it comes. It backs off from a landing, bow last, and turns
 * round out on the river. The very first time the player sits in it its seams leak, and they
 * bail with half a coconut. Nobody ever sinks: a boat full of water is only slower, and the
 * ferryman lends a hand. Friends who play together have one ferry between them: one window works
 * out where it is, and heeds whoever is in it or calls for it; it goes there in the others.
 */
export class Ferry implements Pastime {
  readonly id = 'ferry';
  readonly position = new Vector3();
  readonly previousPosition = new Vector3();
  readonly total = null;
  readonly count = null;
  readonly crew: FerryCrew;
  /** Whoever knows of friends who share it sets this before every step. */
  company: FerryCompany | null = null;
  /** Whether somebody lies right in its way; whoever knows that sets it before every step. */
  held = false;
  /** Whether it is night: then the ferryman goes home, and his boat lies at the landing. */
  hushed = false;
  /** Whether a storm is about: it lies at the landing until that is over. Whoever knows sets it. */
  stormy = false;
  /** Whether it is laid up for the storm, which lasts until the ferryman is back as well. */
  #laidUp = false;
  /** For how many seconds one could have come aboard since the last storm. */
  #open = Infinity;
  /** How much of its way it still has: it neither stops dead nor sets off at once. */
  #way = 1;
  readonly #placement: FerryPlacement;
  readonly #length: number;
  readonly #cargo: Cargo;
  readonly #options: FerryOptions;
  readonly #spot = new Vector3();
  readonly #course: Course = { x: 0, z: 0, yaw: 0 };
  #heading = 0;
  #previousHeading = 0;
  /** Counts the crossings; an even one goes over to the islet, an odd one comes back. */
  #trip = 0;
  #crossing = false;
  #leaving = false;
  /** Seconds since it moored. */
  #since: number;
  /** Share of the way across that lies behind. */
  #gone = 0;
  /** Whether the player sits in it, and on which landing they stand if they do not. */
  #aboard = false;
  #near: FerrySide | null = null;
  /** From where the player calls for it, until it is on its way to them. */
  #called: FerrySide | null = null;
  /** Where the oars are in their stroke, in radians; see `strokeAt`. */
  #stroke = SHIPPED;
  #previousStroke = SHIPPED;
  #time = 0;
  #leaks = false;
  #water = 0;
  #rest = 0;
  #helping = 0;
  #loaded = false;
  #rode = false;

  constructor(placement: FerryPlacement, cargo: Cargo, options: FerryOptions) {
    this.#placement = placement;
    this.#length = away(placement.village.boat, placement.islet.boat);
    this.#cargo = cargo;
    this.#options = options;
    this.crew = new FerryCrew(placement, options.floorAt ?? (() => 0), (along, aside, out) =>
      this.seatAt(along, out, 1, aside),
    );
    this.#since = this.crew.settledAfter;
    this.#place();
    this.previousPosition.copy(this.position);
    this.#previousHeading = this.#heading;
    this.crew.settle(this.#state);
  }

  /** Whether the player is in it. */
  get active(): boolean {
    return this.#aboard;
  }

  /** From which side the player calls for it, as the others are told. */
  get calls(): number {
    if (this.#called === null) return CALLS_NOBODY;
    return this.#called === 'village' ? CALLS_VILLAGE : CALLS_ISLET;
  }

  /** Whether it is out on the river. */
  get crossing(): boolean {
    return this.#crossing;
  }

  get carries(): 'standing' | null {
    return this.#aboard ? 'standing' : null;
  }

  /** The side it lies at, or has set out from. */
  get side(): FerrySide {
    return this.#trip % 2 === 0 ? 'village' : 'islet';
  }

  /** The way it goes on this crossing, whichever way its bow points; for the camera. */
  get course(): number {
    const { village, islet } = this.#placement;
    const sign = this.side === 'village' ? 1 : -1;
    return Math.atan2(
      (village.boat.x - islet.boat.x) * sign,
      (village.boat.z - islet.boat.z) * sign,
    );
  }

  /** How full of water it is, from 0 to 1. */
  get water(): number {
    return this.#water;
  }

  get action(): PastimeAction | null {
    if (!this.#aboard) return this.#near === null || this.#isAt(this.#near) ? 'ferry' : 'call';
    return this.#leaks && this.#water > CONFIG.leak.visible ? 'bail' : null;
  }

  /** Where the boat goes from wherever the player gets on: a call at night is no crossing yet. */
  get target(): string {
    return this.side === 'village' ? 'islet' : 'village';
  }

  /** Whether it has been tied up for the night. Whoever is not fetched otherwise wakes him. */
  get resting(): boolean {
    const guests = this.company?.guests ?? NO_GUESTS;
    const wanted =
      this.#aboard ||
      this.#called !== null ||
      guests.some(({ afloat, calls }) => afloat || calls !== CALLS_NOBODY);
    return this.hushed && !this.#crossing && this.side === 'village' && !wanted;
  }

  /** Whether it lies at a landing and goes nowhere, since there is a storm. */
  get laidUp(): boolean {
    return this.#laidUp && !this.#crossing;
  }

  /** Whoever waits on a landing is told where the boat is. */
  get attended(): boolean {
    const side = this.#near;
    return !this.#aboard && side !== null && !this.#isAt(side) && !this.#isRelieved(side);
  }

  get line(): string {
    if (this.attended) {
      if (this.resting) return this.#near === this.side ? 'closed' : 'asleep';
      if (this.#laidUp) return this.stormy ? 'storm' : 'clearing';
      if (this.#crossing && this.side !== this.#near) return 'coming';
      return this.#called === null ? 'away' : 'called';
    }
    if (this.#aboard && !this.#crossing) return 'board';
    if (this.#helping > 0) return 'help';
    if (this.stormy && !this.#leaks) return 'race';
    if (this.#gone > CONFIG.leak.to) return 'arrive';
    if (this.#leaks && this.#water > 0.6) return 'flood';
    if (this.#leaks && this.#water > CONFIG.leak.visible) return 'leak';
    return this.#gone < 0.2 ? 'leave' : 'sail';
  }

  get gauge(): number | null {
    return this.#leaks ? this.#water : null;
  }

  headingAt(alpha: number): number {
    return MathUtils.lerp(this.#previousHeading, this.#heading, alpha);
  }

  /** Where the oars are in their stroke: the blades are in the water while its cosine is positive. */
  strokeAt(alpha: number): number {
    return MathUtils.lerp(this.#previousStroke, this.#stroke, alpha);
  }

  /**
   * Where it will be in so many seconds, for whoever has to get out of its way; or where it
   * would be, if nobody lay right before it.
   */
  foresee(seconds: number, course: Course, unhindered = false): void {
    const goes = (this.#crossing || this.#leaving) && (unhindered || !this.held);
    const further = goes ? (CONFIG.speed * this.#haste * seconds) / this.#length : 0;
    this.#courseAt(Math.min(this.#gone + further, 1), course);
  }

  /** Where its way leads: after that share of it, from the village. */
  wayAt(share: number, spot: Spot): void {
    const { village, islet, bend } = this.#placement;
    spot.x = MathUtils.lerp(village.boat.x, islet.boat.x, share);
    spot.z = MathUtils.lerp(village.boat.z, islet.boat.z, share);
    spot.z += Math.sin(share * Math.PI) ** 2 * bend;
  }

  /** The side of the river that somebody is on. */
  sideOf(player: Spot): FerrySide {
    const { village, islet } = this.#placement;
    return away(player, village.board) <= away(player, islet.board) ? 'village' : 'islet';
  }

  distanceFrom(player: Point3): number {
    const side = this.sideOf(player);
    const { board } = this.#placement[side];
    const distance = away(player, board);
    this.#near = distance <= board.radius ? side : null;
    // Nobody goes over at night; whoever is stuck on the other side can still call for him.
    if (this.#near === null || (this.resting && side === this.side)) return Infinity;
    // Nor in a storm, and then it is no use calling either.
    if (this.#laidUp) return Infinity;
    // There is nothing to do but wait for a boat that is on its way.
    const comes =
      this.#called === side || (this.#crossing && this.side !== side) || this.#isRelieved(side);
    return this.#isAt(side) || !comes ? distance : Infinity;
  }

  interact(player: Performer): void {
    const { action } = this;
    if (action === 'ferry') this.#embark(player);
    else if (action === 'call') this.#callFrom(this.#near ?? this.side);
    else if (action === 'bail' && this.#rest <= 0) {
      this.#water = Math.max(this.#water - CONFIG.leak.ladle, 0);
      this.#rest = CONFIG.leak.rest;
      this.#options.emit('bail', this.id);
    }
  }

  /** Gets on along with a friend, wherever on the landing the player stands. */
  joinIn(player: Performer): void {
    if (!this.#aboard && !this.#crossing && this.sideOf(player.position) === this.side)
      this.#embark(player);
  }

  /** In how many seconds it can be at a side, if it hurries: whoever calls there wants to know. */
  arrivalAt(side: FerrySide): number {
    if (this.#isAt(side)) return 0;
    if (this.resting || this.#laidUp) return Infinity;
    const over = this.#length / (CONFIG.speed * CONFIG.usual);
    if (!this.#crossing) return over + this.crew.notice;
    const rest = (1 - this.#gone) * over;
    return this.side === side ? rest + this.crew.notice + over : rest;
  }

  /** Writes down for the other windows where it is. */
  describeTo(row: FerryRow): void {
    row.trip = this.#trip;
    row.crossing = this.#crossing ? 1 : 0;
    row.leaving = this.#leaving ? 1 : 0;
    row.since = this.#since;
    row.gone = this.#gone;
  }

  update(dt: number, player: Performer): void {
    this.#time += dt;
    this.previousPosition.copy(this.position);
    this.#previousHeading = this.#heading;
    this.#previousStroke = this.#stroke;
    this.#rest = Math.max(this.#rest - dt, 0);
    this.#helping = Math.max(this.#helping - dt, 0);
    this.#heedStorm(dt, player);
    const told = this.company?.told;
    if (told) this.#follow(dt, told);
    else if (this.#crossing) this.#sail(dt);
    else this.#wait(dt);
    this.#place();
    if (this.position.distanceTo(this.previousPosition) > LEAP) {
      this.previousPosition.copy(this.position);
      this.#previousHeading = this.#heading;
      this.crew.settle(this.#state);
    } else this.crew.update(dt, this.#state);
    if (this.#gone >= 1) {
      this.#moor(player);
      return;
    }
    if (!this.#aboard) return;
    this.berthOf(this.company?.seat ?? null, this.#spot);
    player.carry(this.#spot, STILL, this.#heading);
    if (this.#loaded) {
      this.rackOf(this.company?.seat ?? null, this.#spot);
      this.#cargo.carry(this.#spot, this.#heading);
    }
  }

  /** Nobody gets off in the middle of the river. */
  leave(): void {
    return;
  }

  /** The player is elsewhere now. The boat goes on with its round. */
  reset(): void {
    this.#aboard = false;
    this.#near = null;
    this.#called = null;
    this.#water = 0;
    this.#leaks = false;
    this.#helping = 0;
    this.#loaded = false;
  }

  /** Where in the boat something is, so far behind its middle and to its right. */
  seatAt(along: number, out: Vector3, alpha = 1, aside = 0): Vector3 {
    const heading = this.headingAt(alpha);
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    out.lerpVectors(this.previousPosition, this.position, alpha);
    out.x += sin * along + cos * aside;
    out.y += CONFIG.deck;
    out.z += cos * along - sin * aside;
    return out;
  }

  /** Where a passenger stands: the one with that place among friends, or one who is alone. */
  berthOf(seat: number | null, out: Vector3, alpha = 1): Vector3 {
    const { aside, along } = berth(seat);
    return this.seatAt(CONFIG.passenger + along, out, alpha, aside);
  }

  /** And where their bicycle does. */
  rackOf(seat: number | null, out: Vector3, alpha = 1): Vector3 {
    return this.seatAt(CONFIG.bicycle, out, alpha, berth(seat).bicycle);
  }

  get #state(): FerryState {
    return {
      trip: this.#trip,
      since: this.#since,
      crossing: this.#crossing,
      leaving: this.#leaving,
      heading: this.#heading,
      night: this.hushed,
      laidUp: this.laidUp,
      stormy: this.stormy,
      open: this.#open,
    };
  }

  /** In a storm he puts his back into it, to get everybody ashore. */
  get #haste(): number {
    return this.stormy ? CONFIG.storm.haste : 1;
  }

  /** Whether it lies at a landing, so that one can get on. */
  #isAt(side: FerrySide): boolean {
    return !this.#crossing && this.side === side && !this.resting && !this.#laidUp;
  }

  /** Whichever boat of the river is there first fetches whoever calls, and that may be this one. */
  #callFrom(side: FerrySide): void {
    if (!this.#options.relief?.hail(side, this.arrivalAt(side))) this.#called = side;
  }

  #isRelieved(side: FerrySide): boolean {
    return this.#options.relief?.isComing(side) === true;
  }

  /** The player gets on, and with that it is time to go. */
  #embark(player: Performer): void {
    const cargo = this.#cargo;
    const { board } = this.#placement[this.side];
    this.#rode = cargo.riding;
    const { bicycle } = cargo;
    this.#loaded = cargo.riding || (!!bicycle && away(bicycle.position, board) <= BICYCLE_NEAR);
    if (this.#loaded) cargo.load();
    this.#aboard = true;
    this.#leaving = true;
    this.#water = 0;
    this.#leaks = this.side === 'village' && !this.#options.isTight();
    this.berthOf(this.company?.seat ?? null, this.#spot);
    player.placeAt(this.#spot, this.#heading);
  }

  /**
   * Under dark clouds nobody sets out: whoever sits in it already gets out again, and it is laid
   * up until the storm is over, and the ferryman and his passengers, who have gone under a roof,
   * are back.
   */
  #heedStorm(dt: number, player: Performer): void {
    if (this.stormy) this.#laidUp = true;
    else if (!this.crew.sheltering && (!this.crew.ferryman.abed || this.hushed))
      this.#laidUp = false;
    this.#open = this.#laidUp ? 0 : this.#open + dt;
    if (!this.laidUp) return;
    this.#leaving = false;
    if (this.#aboard) this.#putAshore(player);
  }

  /** Lies at the landing until it is time to go, and everybody who comes along is aboard. */
  #wait(dt: number): void {
    this.#since += dt;
    this.#water = Math.max(this.#water - CONFIG.drain * dt, 0);
    if (this.#laidUp) return;
    const guests = this.company?.guests ?? NO_GUESTS;
    if (this.#aboard || guests.some(({ afloat }) => afloat)) this.#leaving = true;
    else {
      const { stay, patience } = CONFIG;
      const { notice } = this.crew;
      // Somebody on the other side has called; or somebody here looks as if they wanted to come.
      // At bedtime he goes home from over there, and nowhere from here.
      const due =
        this.#isCalled(guests) || (this.hushed && this.side === 'islet')
          ? 0
          : stay - notice + (this.#isAwaited(guests) ? patience : 0);
      const busy = this.#options.isBusy?.() === true;
      this.#leaving = !busy && !this.resting && this.#since >= due;
    }
    if (this.#leaving && this.crew.isReady(this.#state)) this.#castOff();
  }

  /** Whether somebody on the other side calls for it. */
  #isCalled(guests: readonly FerryGuest[]): boolean {
    const there = this.side === 'village' ? CALLS_ISLET : CALLS_VILLAGE;
    return this.calls === there || guests.some(({ calls }) => calls === there);
  }

  /** Whether somebody stands on the landing here. */
  #isAwaited(guests: readonly FerryGuest[]): boolean {
    const { board } = this.#placement[this.side];
    return this.#near === this.side || guests.some(({ feet }) => away(feet, board) <= board.radius);
  }

  #castOff(): void {
    this.#crossing = true;
    this.#leaving = false;
    // Whoever waits over there has been heard: it is on its way.
    if (this.#called !== this.side) this.#called = null;
    this.#stroke = SHIPPED;
    this.#previousStroke = SHIPPED;
    this.#way = 1;
    this.#options.emit('cast-off', this.id);
  }

  /** Is where the window that keeps it has it. The oars and the water in it are seen to here. */
  #follow(dt: number, told: Readonly<FerryRow>): void {
    const crosses = told.crossing === 1;
    if (this.#crossing && !crosses) {
      // It has arrived over there: the rest of the way, and it moors here as well.
      this.#trip = Math.max(told.trip - 1, 0);
      this.#gone = 1;
      return;
    }
    this.#trip = told.trip;
    this.#since = told.since;
    this.#leaving = told.leaving === 1;
    if (crosses && !this.#crossing) {
      this.#castOff();
      if (!this.crew.isReady(this.#state)) this.crew.settle(this.#state);
    }
    this.#gone = Math.min(told.gone, ALMOST);
    if (crosses) {
      this.#row(dt);
      this.#leak(dt);
    } else this.#water = Math.max(this.#water - CONFIG.drain * dt, 0);
  }

  #sail(dt: number): void {
    const { ramp, slowest, drag, speed, stroke, turn } = CONFIG;
    const way = MathUtils.clamp(Math.min(this.#gone, 1 - this.#gone) / ramp, slowest, 1);
    this.#way = MathUtils.clamp(this.#way + (this.held ? -dt : dt) * CONFIG.halt, 0, 1);
    if (this.#way <= 0) return;
    this.#row(dt);
    const surge = 1 + Math.cos(this.#stroke) * stroke.surge;
    const turning = this.#gone > turn.from && this.#gone < turn.to ? turn.pace : 1;
    const pull = speed * this.#haste * (1 - drag * this.#water);
    const pace = pull * way * surge * turning * this.#way;
    this.#gone = Math.min(this.#gone + (pace * dt) / this.#length, 1);
    this.#leak(dt);
  }

  #moor(player: Performer): void {
    this.#trip += 1;
    this.#crossing = false;
    this.#since = 0;
    this.#stroke = SHIPPED;
    this.#previousStroke = SHIPPED;
    this.#gone = 0;
    const { emit } = this.#options;
    emit('moored', this.id);
    this.#options.relief?.dismiss(this.side);
    if (!this.#aboard) return;
    this.#putAshore(player);
    if (this.side === 'islet') emit('done', this.id);
  }

  /** The player steps onto the landing where it lies, and so does whatever they have brought. */
  #putAshore(player: Performer): void {
    this.#aboard = false;
    const { ashore, bicycle } = this.#placement[this.side];
    const seat = this.company?.seat ?? 0;
    const at = onwards(ashore, seat * CONFIG.ashore.passenger);
    this.#spot.set(at.x, ashore.y, at.z);
    player.placeAt(this.#spot, ashore.yaw);
    const place = { ...bicycle, ...onwards(bicycle, seat * CONFIG.ashore.bicycle) };
    if (this.#loaded && this.#rode) this.#cargo.lend(place);
    else if (this.#loaded) this.#cargo.unload(place);
    this.#loaded = false;
  }

  /** One stroke after another; each is heard, and seen, as the blades go in. */
  #row(dt: number): void {
    this.#stroke += CONFIG.stroke.rate * dt;
    if (this.#stroke < SHIPPED + Math.PI * 2) return;
    this.#stroke -= Math.PI * 2;
    this.#previousStroke -= Math.PI * 2;
    this.#options.emit('stroke', this.id);
  }

  #leak(dt: number): void {
    const { from, to, rate } = CONFIG.leak;
    if (!this.#leaks) return;
    if (this.#gone > to) this.#water = Math.max(this.#water - CONFIG.drain * dt, 0);
    else if (this.#gone > from) this.#water += rate * dt;
    if (this.#water < 1) return;
    this.#water -= CONFIG.help;
    this.#helping = CONFIG.helpTime;
    this.#options.emit('bail', this.id);
  }

  /** Works out where the boat is on its way, and the way it points. */
  #place(): void {
    const { height, rate } = CONFIG.bob;
    const course = this.#course;
    this.#courseAt(this.#gone, course);
    const level = CONFIG.level + Math.sin(this.#time * rate) * height;
    this.position.set(course.x, level, course.z);
    // The same angle as before, not one a whole turn away: what is drawn lies in between.
    const turned = course.yaw - this.#heading;
    this.#heading += turned - Math.PI * 2 * Math.round(turned / (Math.PI * 2));
  }

  /** Where it is with that share of the crossing behind it. */
  #courseAt(gone: number, course: Course): void {
    const { village, islet, bend } = this.#placement;
    // Share of the way from the village, whichever way it goes.
    const out = this.side === 'village';
    const share = out ? gone : 1 - gone;
    this.wayAt(share, course);
    const [dx, dz] = [islet.boat.x - village.boat.x, islet.boat.z - village.boat.z];
    const drift = Math.sin(share * Math.PI * 2) * Math.PI * bend;
    const sign = out ? 1 : -1;
    const ahead = Math.atan2(-dx * sign, -(dz + drift) * sign);
    // It lies the way it came, its bow to the land, backs off like that and then turns round.
    const { from, to } = CONFIG.turn;
    course.yaw = ahead + Math.PI * (1 - MathUtils.smoothstep(gone, from, to));
  }
}
