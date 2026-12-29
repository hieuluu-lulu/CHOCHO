import { patienceOf } from '../../data/evening';
import { FOLK_CONFIG, type FolkTask } from '../../data/folk';
import { SHELTER_CONFIG as CONFIG } from '../../data/storm';
import type { Visitor } from '../entities/Fauna/AnimalBody';
import type { Folk } from '../entities/Folk/Folk';
import { Footway } from '../navigation/Footway';
import type { Start } from '../navigation/HomeRoads';
import type { Shelters, ShelterTrip } from '../navigation/Shelters';
import type { Bounds, CollisionWorld } from '../physics/CollisionWorld';
import type { DoorWatch } from './DoorWatch';
import type { Hush } from './Hush';
import { LooseBody } from './LooseBody';

/**
 * What somebody is up to while it rains: at work, looking at the sky, on the run, under a roof or
 * out of the picture, about to go back, and on the way there.
 */
type Stage = 'work' | 'startled' | 'runs' | 'dry' | 'waits' | 'returns';

interface Runner {
  readonly person: Folk;
  readonly body: LooseBody;
  /** They are in the water: they have to get out of it first. */
  readonly afloat: boolean;
  /** Whether they have a roof over their head at work; null until somebody looks. */
  dry: boolean | null;
  /** The first steps from their place, null if there are none; undefined until somebody looks. */
  start: Start | null | undefined;
  stage: Stage;
  /** Seconds until they make up their mind. */
  left: number;
  trip: ShelterTrip | null;
  /** Nobody has found a way for them: they go once nobody looks. */
  stuck: boolean;
}

/** Whoever does this is in the sea, and has no umbrella there. */
export const BATHES: readonly FolkTask[] = ['swim', 'float', 'splash'];
/** So close to the end of the way the door is opened. */
const AT_DOOR = 2.6;
/** Long before it rains it is worked out how each of them gets out: one in so many steps. */
const AHEAD = 6;
/** Whoever could be seen to come out of nowhere looks again after so many seconds. */
const AGAIN = 2.5;

/**
 * Gets the crowd out of the rain. Whoever has no roof over their head looks up at the first clap,
 * drops what they are doing and runs for the nearest dry place, or in by a door; there they wait,
 * and walk back once it is over. Where nobody would see it they are there, and back, without a step.
 */
export class Sheltering {
  readonly #world: CollisionWorld;
  readonly #shelters: Shelters;
  readonly #hush: Hush;
  readonly #doors: DoorWatch | null;
  readonly #runners: Runner[] = [];
  /** How many are not at work because of the rain. */
  #away = 0;
  #plans = 0;
  /** Of so many it is known how they get out, and how many steps ago that was looked at. */
  #known = 0;
  #steps = 0;

  constructor(world: CollisionWorld, hush: Hush, shelters: Shelters, doors: DoorWatch | null) {
    [this.#world, this.#hush, this.#shelters, this.#doors] = [world, hush, shelters, doors];
  }

  /** Somebody who works, plays or walks somewhere; `room` is where they do. */
  add(person: Folk, room: Bounds): void {
    const body = new LooseBody(this.#world, person, room);
    const afloat = BATHES.includes(person.placement.task);
    this.#runners.push({
      ...{ person, body, afloat, dry: null, stage: 'work', left: 0, trip: null, stuck: false },
      start: undefined,
    });
  }

  /** How many are under a roof, or on the way to one or back. */
  get away(): number {
    return this.#away;
  }

  /** How many are out in the open, and are not on the run either. */
  get exposed(): number {
    return this.#runners.filter(
      (runner) =>
        (runner.stage === 'work' || runner.stage === 'startled') &&
        !runner.person.home &&
        !this.#isDry(runner),
    ).length;
  }

  /** One step, before anybody moves. */
  update(dt: number, visitor: Visitor): void {
    this.#lookAhead();
    if (!this.#hush.storm && this.#away === 0) return;
    this.#plans = CONFIG.plans;
    this.#away = 0;
    for (const runner of this.#runners) {
      this.#advance(dt, runner, visitor);
      if (runner.stage !== 'work') this.#away += 1;
    }
  }

  /** Where the roofs are, and how everybody gets there, a little at a time while the sun shines. */
  #lookAhead(): void {
    if (!this.#shelters.ready) {
      this.#shelters.prepare();
      return;
    }
    if (this.#known >= this.#runners.length) return;
    this.#steps += 1;
    if (this.#steps % AHEAD !== 0) return;
    const runner = this.#runners[this.#known];
    this.#known += 1;
    if (runner && !runner.person.walking && !this.#isDry(runner)) this.#startOf(runner);
  }

  /** The first steps of somebody from where they are; from their place it is always the same. */
  #startOf(runner: Runner): Start | null {
    const { person, afloat } = runner;
    const { x, z } = person.placement;
    if (person.walking || Math.hypot(person.x - x, person.z - z) > 0.05)
      return this.#shelters.setOut(person, afloat);
    return (runner.start ??= this.#shelters.setOut(person, afloat));
  }

  #advance(dt: number, runner: Runner, visitor: Visitor): void {
    const { storm, blind } = this.#hush;
    const { person } = runner;
    if (!storm && blind && runner.stage !== 'work') {
      this.#comeBack(runner);
      return;
    }
    runner.left -= dt;
    switch (runner.stage) {
      case 'work':
        if (storm && person.atWork && !this.#isDry(runner)) this.#lookUp(runner);
        return;
      case 'startled':
        if (!storm) {
          runner.stage = 'work';
          person.shelter = null;
        } else if (runner.left <= 0 || blind) this.#flee(runner, visitor);
        if (runner.stuck) this.#cover(runner);
        return;
      case 'runs':
        if (person.left > CONFIG.umbrella) this.#cover(runner);
        if (this.#go(dt, runner, visitor)) this.#arrive(runner);
        return;
      case 'dry':
        if (storm) {
          if (person.shelter === 'under') runner.body.follow(this.#awayFrom(runner, visitor));
          return;
        }
        runner.stage = 'waits';
        runner.left = this.#ofTheirOwn(runner, CONFIG.waits);
        return;
      case 'waits':
        if (storm) runner.stage = 'dry';
        else if (runner.left <= 0) this.#leave(runner);
        return;
      case 'returns':
        if (this.#go(dt, runner, visitor)) this.#resume(runner);
    }
  }

  #isDry(runner: Runner): boolean {
    const { x, z } = runner.person;
    // Whoever walks about has a roof over their head only for a moment.
    if (runner.person.walking) return false;
    return (runner.dry ??= this.#shelters.isCovered(x, z));
  }

  #ofTheirOwn({ person }: Runner, { least, spread }: Record<'least' | 'spread', number>): number {
    return least + spread * patienceOf(person.placement.seed + 5);
  }

  #awayFrom({ person }: Runner, visitor: Visitor): number {
    return Math.hypot(person.x - visitor.x, person.z - visitor.z);
  }

  /** What was that? And then it comes down. */
  #lookUp(runner: Runner): void {
    runner.stage = 'startled';
    runner.left = this.#ofTheirOwn(runner, CONFIG.notices);
    runner.person.hear();
  }

  #flee(runner: Runner, visitor: Visitor): void {
    const { person, body } = runner;
    const { placement } = person;
    const { blind } = this.#hush;
    const hidden = !this.#hush.sees(person.x, person.z);
    if (blind || (hidden && (runner.stuck || this.#awayFrom(runner, visitor) > CONFIG.unseen))) {
      person.shelter = 'under';
      this.#vanish(runner);
      return;
    }
    if (runner.stuck || this.#plans <= 0) return;
    this.#plans -= 1;
    const trip = this.#shelters.lead(person, placement.seed, this.#startOf(runner));
    if (!trip) {
      // On an islet of mud, or in a boat: they stay, with their hands over their head.
      runner.stuck = true;
      person.shelter = 'stays';
      return;
    }
    const { run } = CONFIG;
    const slow = placement.old === true || placement.task === 'carry';
    const quick = placement.child === true ? run.child : this.#ofTheirOwn(runner, run);
    person.runOff('runs', trip, slow ? run.slow : quick, trip.yaw);
    [runner.trip, runner.stage] = [trip, 'runs'];
    body.sink();
  }

  /** It rains on them, and will for a while: up goes the umbrella. Nobody has one in the water. */
  #cover({ person, afloat }: Runner): void {
    if (this.#hush.wet && !afloat) person.caught = true;
  }

  /** On along the way; where nobody sees them time passes for them. Returns whether they are there. */
  #go(dt: number, { person, body, trip }: Runner, visitor: Visitor): boolean {
    const away = Math.hypot(person.x - visitor.x, person.z - visitor.z);
    if (away > FOLK_CONFIG.reach) person.hurry(dt);
    body.follow(away);
    const { door } = trip ?? {};
    if (door && Math.hypot(person.x - door.x, person.z - door.z) < AT_DOOR) this.#doors?.open(door);
    return person.left <= 0;
  }

  #arrive(runner: Runner): void {
    runner.person.shelter = 'under';
    runner.person.caught = false;
    if (runner.trip?.door) this.#vanish(runner);
    else runner.stage = 'dry';
  }

  #vanish(runner: Runner): void {
    runner.stage = 'dry';
    runner.person.home = true;
    runner.body.sink();
  }

  /** Back to work: on foot wherever that can be seen. */
  #leave(runner: Runner): void {
    const { person } = runner;
    const { x, z } = person.placement;
    const { trip } = runner;
    const begin = person.home ? trip?.door : person;
    const seen = this.#hush.sees(x, z) || (begin ? this.#hush.sees(begin.x, begin.z) : false);
    if (!seen) {
      this.#comeBack(runner);
      return;
    }
    if (trip) {
      this.#walkBack(runner, trip);
      return;
    }
    // Nobody has seen them go: they come out of the place they would have run to.
    if (runner.stuck || this.#plans <= 0) return;
    this.#plans -= 1;
    person.home = false;
    person.comeBack();
    person.shelter = 'under';
    const way = this.#shelters.lead(person, person.placement.seed, this.#startOf(runner));
    if (way && (way.door !== null || !this.#hush.sees(...endOf(way)))) {
      this.#walkBack(runner, way);
      return;
    }
    way?.leave();
    if (!way) runner.stuck = true;
    else runner.left = AGAIN;
    this.#vanish(runner);
    runner.stage = 'waits';
  }

  #walkBack(runner: Runner, trip: ShelterTrip): void {
    const { person } = runner;
    trip.leave();
    runner.trip = trip;
    const way = new Footway([...trip.way.corners].reverse());
    const appears = person.home || person.trip === null;
    person.home = false;
    const { door } = trip;
    person.runOff('returns', { way, door }, this.#ofTheirOwn(runner, CONFIG.back), null);
    // From behind the door; whoever has stood under the roof is there already.
    if (appears) person.hurry(0);
    runner.stage = 'returns';
  }

  #resume(runner: Runner): void {
    runner.person.resume();
    this.#settle(runner);
  }

  #comeBack(runner: Runner): void {
    runner.trip?.leave();
    runner.person.comeBack();
    this.#settle(runner);
  }

  #settle(runner: Runner): void {
    runner.trip = null;
    runner.person.caught = false;
    runner.stage = 'work';
    runner.stuck = false;
    runner.body.settle();
  }
}

/** Where a way ends. */
function endOf({ way }: ShelterTrip): [x: number, z: number] {
  const { x = 0, z = 0 } = way.corners.at(-1) ?? {};
  return [x, z];
}
