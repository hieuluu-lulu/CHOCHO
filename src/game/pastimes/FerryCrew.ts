import { MathUtils, Vector3 } from 'three';
import { FOLK_CONFIG } from '../../data/folk';
import { FERRY_CONFIG as CONFIG } from '../../data/pastimes';
import { SHELTER_CONFIG } from '../../data/storm';
import { createRandom } from '../../utils/createRandom';
import { moveTowardsAngle } from '../../utils/moveTowardsAngle';
import type { Footing, Footway } from '../navigation/Footway';
import type { HomeRoads, Trip } from '../navigation/HomeRoads';
import type { Shelters, ShelterTrip } from '../navigation/Shelters';
import type { Spot } from '../navigation/Spot';
import { SideStep, type Passer } from '../entities/Folk/SideStep';
import type { Bounds } from '../physics/CollisionWorld';
import type { CylinderSolid } from '../physics/Solid';
import type { DoorWatch } from '../systems/DoorWatch';
import type { Ease, Passerby } from '../systems/Passerby';
import type { FerryPlacement, FerrySide, Mooring } from './Ferry';

/** Somewhere to stand, and the way to face there. */
export interface Stand extends Spot {
  readonly yaw: number;
}

/** What the people around the ferry go by: where it is in its timetable. */
export interface FerryState {
  /** Counts the crossings: an even one goes over to the islet, an odd one back. */
  readonly trip: number;
  /** Seconds since it moored. */
  readonly since: number;
  /** Whether it is out on the river. */
  readonly crossing: boolean;
  /** Whether it is about to cast off: whoever belongs aboard comes aboard. */
  readonly leaving: boolean;
  readonly heading: number;
  /** Whether it is night, and nobody goes over any more: then the passengers walk home. */
  readonly night?: boolean;
  /** Whether a storm keeps it at its landing: then they wait ashore, and nobody sits in it. */
  readonly laidUp?: boolean;
  /** Whether that storm still goes on: whoever stands ashore runs for a roof, and waits there. */
  readonly stormy?: boolean;
  /** For how many seconds one could have come aboard since the last storm. */
  readonly open?: number;
}

/** The ways by which passengers walk home, the doors they go in by, and where it stays dry. */
export interface CrewRoads {
  readonly roads: HomeRoads;
  readonly doors: DoorWatch;
  readonly shelters: Shelters | null;
}

/** So many passengers go together, and so many such parties there are: one of them aboard. */
export const PARTY = 2;
const PARTIES = 3;
/** Seconds after mooring at which the first of a party gets off, or on, and the next after them. */
const OFF = 0.4;
const ON = 0.8;
const NEXT = 0.55;
/** Those who come and those who go keep this far to their side of the boards. */
const LANE = 0.34;
/** The ferryman takes a breath before he goes ashore. */
const BREATHER = 0.9;
const BODY = { radius: 0.24, height: 1.7, sunk: -40 } as const;
/** Whoever has stepped aside is back on their way within so many meters of it. */
const BACK = 0.8;
/** How fast somebody turns, in radians per second, and how much ground a stride covers. */
const TURN_RATE = 7;
const STRIDE = 4.6;
/** Each of them walks home a little faster or slower than the next, and opens the door from here. */
const HOMEWARD = { least: 1.15, spread: 0.3, door: 2.6, seed: 517 } as const;
/** From the rain they run one after another, so many meters apart. */
const APART = 1.1;

type MovingCylinder = { -readonly [Key in keyof CylinderSolid]: CylinderSolid[Key] };

/** Somebody who comes and goes with the boat. */
export class FerryPerson implements Passerby {
  readonly seed: number;
  /** Height of the ground at a spot. */
  readonly groundAt: (x: number, z: number) => number;
  /** How far they are out of the way of a bicycle that rings. */
  readonly aside = new SideStep();
  /** Whether they have firm ground under their feet: they wait there, or walk home. */
  landed = false;
  readonly position = new Vector3();
  readonly previousPosition = new Vector3();
  yaw = 0;
  previousYaw = 0;
  /** How far through a stride the legs are, and how much they swing: 0 while standing. */
  stride = 0;
  pace = 0;
  /** Whether they are in their place in the boat. */
  aboard = false;
  /** Whether they are at home in bed, and nowhere to be seen. */
  abed = false;
  /** Meters between them and their place in the boat, along their way ashore. */
  ashore = 0;
  /** Their way home and how far along it they are; undefined until they look for one. */
  trip: Trip | null | undefined = undefined;
  gone = 0;
  /** The roof they run to in a storm; undefined until they look for one, null if there is none. */
  refuge: ShelterTrip | null | undefined = undefined;
  /** Whether they stand under it, or are in the house. */
  dry = false;
  /** Seconds for which they still face whoever greeted them, and where that was. */
  greeting = 0;
  readonly greeter = { x: 0, z: 0 };
  /** How much of a wave there is, 0 to 1, and how far shoulders and head are turned for it. */
  wave = 0;
  twist = 0;
  headYaw = 0;
  readonly solid: MovingCylinder = {
    kind: 'cylinder',
    x: 0,
    z: 0,
    radius: BODY.radius,
    minY: BODY.sunk,
    maxY: BODY.sunk + BODY.height,
    // In the way of feet, not of eyes.
    unseen: true,
  };

  constructor(seed: number, groundAt: (x: number, z: number) => number) {
    this.seed = seed;
    this.groundAt = groundAt;
  }

  get x(): number {
    return this.position.x;
  }

  get y(): number {
    return this.position.y;
  }

  get z(): number {
    return this.position.z;
  }

  /** On the boards there is nowhere to go but into the water. */
  get ease(): Ease | null {
    if (this.abed) return null;
    return this.landed ? 'nimble' : 'rooted';
  }

  /** Whether they have just heard a bell. */
  get alarmed(): boolean {
    return this.aside.alarmed;
  }

  /** One step out of the way, or back; the crew puts them there. */
  makeRoom(dt: number, passer: Passer): void {
    this.aside.step(dt, passer);
  }

  /**
   * Puts them as far beside where they ought to be as they have got out of the way. Whoever is
   * called aboard meanwhile, and has come so many meters, is back on their way before the boards.
   */
  shift(come = 0): void {
    const { aside, position } = this;
    if (!aside.active) return;
    const share = Math.max(1 - come / BACK, 0);
    if (share === 0) {
      aside.cancel();
      return;
    }
    if (come > 0) aside.recall();
    [aside.fromX, aside.fromZ] = [position.x, position.z];
    const [x, z] = [position.x + aside.x * share, position.z + aside.z * share];
    position.set(x, this.groundAt(x, z), z);
  }
}

/** A way over land and boards, from the place in the boat to where somebody stands ashore. */
interface Way {
  readonly points: readonly Spot[];
  readonly length: number;
  readonly yaw: number;
}

function wayOf(points: readonly Spot[], yaw: number): Way {
  let length = 0;
  points.forEach((point, index) => {
    const before = points[index - 1];
    if (before) length += Math.hypot(point.x - before.x, point.z - before.z);
  });
  return { points, length, yaw };
}

/**
 * The people of the ferry: ông Lái, who rows it, and those who cross with him. In the village he
 * comes ashore and stands on his landing until it is time to go; on the islet he stays aboard. Of
 * the passengers one party is always aboard and one waits on either side, so that at every
 * landing somebody gets off and somebody gets on, and nobody ever comes out of nowhere. Where
 * the passengers are follows from the timetable alone. Simulation only.
 */
export class FerryCrew {
  readonly ferryman = new FerryPerson(0, (x, z) => this.#floorAt(x, z));
  readonly passengers: readonly FerryPerson[] = Array.from(
    { length: PARTY * PARTIES },
    (_, index) => new FerryPerson(index + 1, (x, z) => this.#floorAt(x, z)),
  );
  /** How fast each of them walks home, in meters per second. */
  readonly #paces: readonly number[] = this.passengers.map((_, index) => {
    return HOMEWARD.least + createRandom(HOMEWARD.seed + index)() * HOMEWARD.spread;
  });
  /** Where any of them is ever in somebody's way. */
  readonly range: Bounds;
  readonly #floorAt: (x: number, z: number) => number;
  /** The place of somebody in the boat, so far behind its middle and to its right. */
  readonly #seatAt: (along: number, aside: number, out: Vector3) => Vector3;
  readonly #ways: Readonly<Record<FerrySide, readonly { readonly off: Way; readonly on: Way }[]>>;
  readonly #home: Way;
  /** Seconds after mooring at which everybody is where they belong. */
  readonly settledAfter: number;
  /** Whether the player would see somebody at a spot come or go; whoever knows sets it. */
  isSeen: (x: number, z: number) => boolean = () => false;
  /** And whether anybody would be missed who is gone from there at once, seen just now or not. */
  isMissed: (x: number, z: number) => boolean = (x, z) => this.isSeen(x, z);
  /** Whoever knows the ways of the village sets them; without them nobody is seen going home. */
  homeward: CrewRoads | null = null;
  readonly #footing: Footing = { x: 0, z: 0, yaw: 0 };
  /** How far along his way ashore the ferryman is, in meters. */
  #ashore: number;
  /** Whether somebody has looked for a roof in this step: no more than one does. */
  #looked = false;
  readonly #seat = new Vector3();
  readonly #to = new Vector3();

  constructor(
    placement: FerryPlacement,
    floorAt: (x: number, z: number) => number,
    seatAt: (along: number, aside: number, out: Vector3) => Vector3,
  ) {
    this.#floorAt = floorAt;
    this.#seatAt = seatAt;
    const { village, islet, ferryman } = placement;
    this.#ways = { village: waysOf(village, islet), islet: waysOf(islet, village) };
    const stern = inBoat(village, islet, CONFIG.ferryman, 0);
    this.#home = wayOf([stern, village.step, ferryman], ferryman.yaw);
    this.#ashore = this.#home.length;
    const longest = [...this.#ways.village, ...this.#ways.islet].map(({ on }, index) => {
      return ON + (index % PARTY) * NEXT + on.length / CONFIG.walk;
    });
    this.settledAfter = Math.max(...longest);
    const spots = [village, islet].flatMap(({ boat, wait, step }) => [boat, step, ...wait]);
    this.range = {
      minX: Math.min(...spots.map(({ x }) => x)) - 1,
      maxX: Math.max(...spots.map(({ x }) => x)) + 1,
      minZ: Math.min(...spots.map(({ z }) => z), ferryman.z) - 1,
      maxZ: Math.max(...spots.map(({ z }) => z), ferryman.z) + 1,
    };
  }

  get people(): readonly FerryPerson[] {
    return [this.ferryman, ...this.passengers];
  }

  /** Whether the ferryman stands on his landing, where he can be talked to. */
  get home(): boolean {
    return this.#ashore >= this.#home.length && !this.ferryman.aside.active;
  }

  /** All of them, for a bicycle that rings; at night nobody of them is there to hear it. */
  get passersby(): readonly Passerby[] {
    return this.people;
  }

  /** Whether any of the passengers is under a roof, or on the way there or back. */
  get sheltering(): boolean {
    return this.passengers.some(({ refuge }) => refuge != null);
  }

  /** Whether the boat can go: everybody who comes along sits down, and he is at the oars. */
  isReady({ since, open = Infinity }: FerryState): boolean {
    return Math.min(since, open + ON) >= this.settledAfter && this.#ashore <= 0;
  }

  /** How long before casting off he has to be told. */
  get notice(): number {
    return this.#home.length / CONFIG.walk;
  }

  /** Puts everybody where they belong at once, e.g. at the start. */
  settle(state: FerryState): void {
    this.#ashore = this.#isExpected(state) ? this.#home.length : 0;
    for (const person of this.passengers) if (person.refuge) this.#leaveRoof(person);
    this.update(0, state);
    for (const person of this.people) {
      person.previousPosition.copy(person.position);
      person.previousYaw = person.yaw;
      person.pace = 0;
    }
  }

  /** One step. Call it when the boat has moved. */
  update(dt: number, state: FerryState): void {
    const { trip, since, crossing, heading, night = false, laidUp = false } = state;
    // After a storm they come aboard as if it had only just moored.
    const boarding = Math.min(since, (state.open ?? Infinity) + ON);
    const step = CONFIG.walk * dt;
    this.#ashore = MathUtils.clamp(
      this.#ashore + (this.#isExpected(state) ? step : -step),
      0,
      this.#home.length,
    );
    this.#move(dt, this.ferryman, this.#home, this.#ashore, CONFIG.ferryman, 0, heading);

    const side: FerrySide = trip % 2 === 0 ? 'village' : 'islet';
    const across: FerrySide = side === 'village' ? 'islet' : 'village';
    this.#looked = false;
    this.passengers.forEach((person, index) => {
      const number = index % PARTY;
      const party = Math.floor(index / PARTY);
      // 0 goes with this trip, 1 with the next one, from the other side; the last has just been.
      const turn = MathUtils.euclideanModulo(party - trip, PARTIES);
      const { off, on } = this.#ways[turn === 1 ? across : side][number] ?? this.#nowhere();
      const { along, aside } = CONFIG.bench;
      const place = number === 0 ? -aside : aside;
      if (this.#keepsDry(dt, person, index, state.stormy === true)) return;
      if (this.#walksHome(dt, person, index)) return;
      if ((night || laidUp) && !crossing && !person.abed) {
        // Whoever was about to go stays, and gets up again if they sat already.
        const way = turn === 0 ? on : off;
        const from = Math.min(person.ashore + step, way.length);
        this.#move(dt, person, way, from, along, place, heading);
        if (night && from >= way.length && person.trip === undefined)
          person.trip = this.#leadHome(person, index);
      } else if (turn === 1) {
        this.#move(dt, person, off, off.length, along, place, heading);
      } else if (turn === 0) {
        const gone = crossing ? on.length : walked(boarding, ON + number * NEXT);
        this.#move(dt, person, on, on.length - gone, along, place, heading);
      } else {
        const gone = crossing ? off.length : walked(since, OFF + number * NEXT);
        this.#move(dt, person, off, gone, along, place, heading);
      }
      const { x, z } = person.position;
      // At night they walk home first, if there is a way: nobody is gone from the landing at once.
      const walks = night && person.trip !== null && this.isMissed(x, z);
      if (person.abed !== night && !walks && !this.isSeen(x, z)) {
        person.abed = night;
        person.trip = undefined;
      }
      if (person.abed) sink(person.solid);
    });
    if (this.ferryman.abed) sink(this.ferryman.solid);
  }

  /** On the way home, until they are through their door. Returns whether they are. */
  #walksHome(dt: number, person: FerryPerson, index: number): boolean {
    const { trip, position } = person;
    if (!trip || person.abed) return false;
    const { x, z } = position;
    const arrived = person.gone >= trip.way.length;
    const gone = arrived && (trip.door !== null || !this.isSeen(x, z));
    if (gone || !this.isMissed(x, z)) {
      person.trip = undefined;
      person.abed = true;
      return false;
    }
    this.#walk(dt, person, trip, this.#paces[index] ?? HOMEWARD.least);
    return true;
  }

  /**
   * In a storm whoever stands ashore runs to the nearest roof, waits there until it is over, and
   * comes back to the landing. Returns whether they are anywhere but there.
   */
  #keepsDry(dt: number, person: FerryPerson, index: number, storms: boolean): boolean {
    if (!person.refuge) {
      if (!storms) person.refuge = undefined;
      const waits = person.landed && !person.abed && !person.trip;
      if (!storms || !waits || person.refuge === null || this.#looked) return false;
      this.#looked = true;
      const { x, z } = person.position;
      person.refuge = this.homeward?.shelters?.lead({ x, z }, HOMEWARD.seed + index) ?? null;
      if (!person.refuge) return false;
      person.gone = -APART * (index % PARTY);
    }
    const { refuge } = person;
    const { way, door, yaw } = refuge;
    if (storms) {
      if (person.dry) {
        this.#walk(0, person, refuge, 0);
        if (!door) person.yaw = moveTowardsAngle(person.yaw, yaw, TURN_RATE * dt);
        return true;
      }
      const { least, spread } = SHELTER_CONFIG.run;
      this.#walk(dt, person, refuge, least + (spread * index) / this.passengers.length);
      person.dry = person.gone >= way.length;
      person.abed = person.dry && door !== null;
      return true;
    }
    person.dry = person.abed = false;
    this.#walk(dt, person, refuge, -(this.#paces[index] ?? HOMEWARD.least));
    if (person.gone > 0) return true;
    this.#leaveRoof(person);
    return false;
  }

  #leaveRoof(person: FerryPerson): void {
    person.refuge?.leave();
    person.refuge = undefined;
    person.dry = person.abed = false;
    // They stand at the very end of their way ashore again, whichever boat they wait for by now.
    person.ashore = Infinity;
  }

  /** So fast along a way over land, or back along it; and through the door it leads to. */
  #walk(
    dt: number,
    person: FerryPerson,
    { way, door }: { readonly way: Footway; readonly door: Trip['door'] },
    speed: number,
  ): void {
    const { position, previousPosition, aside } = person;
    const { x, z } = position;
    previousPosition.copy(position);
    person.previousYaw = person.yaw;
    if (!aside.active) person.gone = Math.min(person.gone + speed * dt, way.length);
    way.at(person.gone, this.#footing);
    position.set(this.#footing.x, 0, this.#footing.z);
    position.y = this.#floorAt(position.x, position.z);
    person.landed = true;
    person.shift();
    const moved = Math.hypot(position.x - x, position.z - z);
    if (door && way.length - person.gone < HOMEWARD.door) this.homeward?.doors.open(door);
    const ahead = this.#footing.yaw + (speed < 0 ? Math.PI : 0);
    if (moved > 1e-4)
      person.yaw = moveTowardsAngle(
        person.yaw,
        aside.active ? aside.heading : ahead,
        TURN_RATE * dt,
      );
    person.stride += moved * STRIDE;
    person.pace = MathUtils.damp(person.pace, moved < 1e-4 ? 0 : 1, 12, dt);
    person.aboard = false;
    this.#answer(dt, person);
    // They walk out of where anybody would look for the body of a passenger.
    sink(person.solid);
  }

  /** The player waves: passengers near enough wave back, those ashore and those in the boat. */
  hail(x: number, z: number): void {
    const { hail, stay } = FOLK_CONFIG.greet;
    for (const person of this.passengers) {
      if (person.abed) continue;
      if (Math.hypot(person.position.x - x, person.position.z - z) >= hail) continue;
      person.greeting = stay;
      person.greeter.x = x;
      person.greeter.z = z;
    }
  }

  #leadHome(person: FerryPerson, index: number): Trip | null {
    person.gone = 0;
    const { x, z } = person.position;
    const random = createRandom(HOMEWARD.seed + 31 * index);
    return this.homeward?.roads.leadHome({ x, z }, random, () => 0) ?? null;
  }

  /** Shoulders, head and hand of somebody who has been greeted. */
  #answer(dt: number, person: FerryPerson): void {
    const { twist, head, facing } = FOLK_CONFIG.greet;
    const off = person.greeting > 0 ? awayFrom(person) : 0;
    const turned = MathUtils.clamp(off, -twist, twist);
    person.twist = MathUtils.damp(person.twist, turned, 8, dt);
    const rest = MathUtils.clamp(off - person.twist, -head, head);
    person.headYaw = MathUtils.damp(person.headYaw, rest, 9, dt);
    const faces = person.greeting > 0 && (person.aboard || Math.abs(off) < facing);
    person.wave = MathUtils.damp(person.wave, faces ? 1 : 0, 8, dt);
    person.greeting = Math.max(person.greeting - dt, 0);
  }

  /** Whether the ferryman has any reason to be ashore. */
  #isExpected({ trip, since, crossing, leaving }: FerryState): boolean {
    return trip % 2 === 0 && !crossing && !leaving && since >= BREATHER;
  }

  /** Somebody is so many meters from their place in the boat, along their way ashore. */
  #move(
    dt: number,
    person: FerryPerson,
    way: Way,
    from: number,
    along: number,
    aside: number,
    heading: number,
  ): void {
    const { position, previousPosition, solid } = person;
    previousPosition.copy(position);
    person.previousYaw = person.yaw;
    const { x, z } = position;
    const distance = MathUtils.clamp(from, 0, way.length);
    person.ashore = distance;
    person.aboard = distance === 0;
    const seat = this.#seatAt(along, aside, this.#seat);
    if (person.aboard) position.copy(seat);
    else this.#follow(way, distance, seat, position);
    person.landed = distance === way.length;
    person.shift(way.length - distance);
    const moved = person.aboard ? 0 : Math.hypot(position.x - x, position.z - z);
    const walks = dt > 0 && moved > 1e-4 && moved < 1;
    let yaw = distance < way.length ? person.yaw : way.yaw;
    if (person.greeting > 0 && distance === way.length) yaw = person.yaw + awayFrom(person);
    if (person.aboard) yaw = heading;
    else if (person.aside.active) yaw = person.aside.heading;
    else if (walks) yaw = Math.atan2(x - position.x, z - position.z);
    // In the boat they turn with it, however fast it does; and at the start they face their way.
    const most = dt === 0 || (person.aboard && person.pace < 0.05) ? Math.PI : TURN_RATE * dt;
    person.yaw = moveTowardsAngle(person.yaw, yaw, most);
    person.stride += walks ? moved * STRIDE : 0;
    person.pace = MathUtils.damp(person.pace, walks ? 1 : 0, 12, dt);
    this.#answer(dt, person);
    solid.x = position.x;
    solid.z = position.z;
    // Nobody bumps into anybody who steps into the boat, nor who sits in it.
    const ashore = distance > (firstLeg(way) ?? 0);
    solid.minY = ashore ? position.y - 0.3 : BODY.sunk;
    solid.maxY = solid.minY + BODY.height + 0.3;
  }

  /** The spot so many meters along a way. The first leg leads out of the boat. */
  #follow({ points }: Way, distance: number, seat: Vector3, out: Vector3): void {
    let left = distance;
    for (let index = 1; index < points.length; index += 1) {
      const [from, to] = [points[index - 1], points[index]];
      if (!from || !to) break;
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      if (left > length && index < points.length - 1) {
        left -= length;
        continue;
      }
      const share = Math.min(left / Math.max(length, 1e-6), 1);
      if (index === 1) {
        out.lerpVectors(seat, this.#to.set(to.x, this.#floorAt(to.x, to.z), to.z), share);
        return;
      }
      const [x, z] = [from.x + (to.x - from.x) * share, from.z + (to.z - from.z) * share];
      out.set(x, this.#floorAt(x, z), z);
      return;
    }
  }

  #nowhere(): never {
    throw new Error('A passenger without a way');
  }
}

/** Nobody bumps into somebody who is not there. */
function sink(solid: MovingCylinder): void {
  solid.minY = BODY.sunk;
  solid.maxY = BODY.sunk + BODY.height;
}

/** How far to the left somebody would have to turn to face whoever greeted them. */
function awayFrom({ position, greeter, yaw }: FerryPerson): number {
  const towards = Math.atan2(position.x - greeter.x, position.z - greeter.z);
  return MathUtils.euclideanModulo(towards - yaw + Math.PI, Math.PI * 2) - Math.PI;
}

/** Meters that somebody has walked who set out so many seconds after the boat had moored. */
function walked(since: number, delay: number): number {
  return Math.max(since - delay, 0) * CONFIG.walk;
}

function firstLeg({ points: [from, to] }: Way): number | null {
  return from && to ? Math.hypot(to.x - from.x, to.z - from.z) : null;
}

/** A place in the boat as it lies at a mooring, its bow towards the land. */
function inBoat({ boat }: Mooring, { boat: other }: Mooring, along: number, aside: number): Spot {
  const length = Math.hypot(other.x - boat.x, other.z - boat.z);
  const [outX, outZ] = [(other.x - boat.x) / length, (other.z - boat.z) / length];
  // Behind its middle is out on the river; its right-hand side is square to that.
  return { x: boat.x + outX * along + outZ * aside, z: boat.z + outZ * along - outX * aside };
}

/** The ways of both of a party at a mooring, for getting off and for getting on. */
function waysOf(here: Mooring, there: Mooring): readonly { readonly off: Way; readonly on: Way }[] {
  const { along, aside } = CONFIG.bench;
  return here.wait.map((stand, index) => {
    const seat = inBoat(here, there, along, index === 0 ? -aside : aside);
    const way = (lane: number): Way =>
      wayOf(
        [
          seat,
          { x: here.step.x, z: here.step.z + lane },
          { x: here.foot.x, z: here.foot.z + lane },
          stand,
        ],
        stand.yaw,
      );
    return { off: way(LANE), on: way(-LANE) };
  });
}
