import { DAY_LENGTH } from '../../data/day';
import { SCHOOL, schoolTime, type SchoolPart, type SchoolTime } from '../../data/school';
import { createRandom } from '../../utils/createRandom';
import type { Spot } from '../navigation/Spot';
import {
  Homegoers,
  type Cover,
  type Drenchable,
  type Homegoer,
  type WaysHome,
} from '../pastimes/group/Homegoers';
import type { Stand } from '../pastimes/group/Stand';
import { Walker } from '../pastimes/group/Walker';
import { WalkPaths } from '../pastimes/group/WalkPaths';
import type { Bounds, CollisionWorld } from '../physics/CollisionWorld';
import type { Hush } from '../systems/Hush';
import { ChaseGame } from './ChaseGame';
import { Classwork } from './Classwork';
import { Hopscotch } from './Hopscotch';
import { Keeper } from './Keeper';
import { Roster, type Duty, type PupilMood } from './roster';
import type { SchoolPlan } from './SchoolPlan';
import { SchoolGoer } from './SchoolGoer';
import { Shuttle } from './Shuttle';

/** What whoever teaches does: teaches, watches the yard, calls them all back, sees them off. */
export type TeacherMood = 'teach' | 'watch' | 'scold' | 'farewell';

export interface SchoolSources {
  readonly plan: SchoolPlan;
  readonly world: CollisionWorld;
  readonly hush: Hush;
  readonly ways: WaysHome | null;
  /** Somebody of the school strikes the drum. */
  readonly onStroke: (spot: Spot) => void;
  /** The whole class cheers. */
  readonly onCheer: (spot: Spot) => void;
}

const SEED = 6151;
/** They do not all get up at once: one so many seconds after the other. */
const STAGGER = 0.28;
/** Whoever is on the way leaves the player this much room. */
const ROOM = 0.55;
/** They leave the road so far before the gate. */
const ROAD_SIDE = 2.6;
/** She sees that they are gone, and goes after them. */
const NOTICES = 2.2;

const PUPILS = SCHOOL.pupils.length;
const TEACHER = PUPILS;
const KEEPER = PUPILS + 1;

const holds = ({ minX, maxX, minZ, maxZ }: Bounds, { x, z }: Spot): boolean =>
  x > minX && x < maxX && z > minZ && z < maxZ;

/** Whoever cannot be waved back at with a hand, or turn round for it, since they need them. */
const ENGAGED: readonly PupilMood[] = ['rope', 'chase', 'drill'];

/**
 * Trường làng in its summer class: sixteen pupils, their teacher and whoever beats the drum. They
 * come in the morning, sit in class or do gymnastics, play in the yard between the lessons, and
 * walk home in the afternoon. All of it goes by the hour; only what the player does upsets it.
 */
export class School implements Drenchable {
  readonly pupils: readonly Walker<PupilMood>[];
  readonly teacher: Walker<TeacherMood>;
  readonly keeper: Keeper;
  readonly classwork = new Classwork();
  readonly hopscotch: Hopscotch<PupilMood>;
  readonly shuttle: Shuttle;
  readonly chase: ChaseGame;
  readonly attendance: Homegoers;
  /** Everybody by the numbers that `attendance` knows them by. */
  readonly everybody: readonly Walker<string>[];
  readonly #sources: SchoolSources;
  readonly #paths: WalkPaths;
  readonly #roster: Roster;
  readonly #duties: (Duty | null)[];
  readonly #paces: readonly number[];
  readonly #arrives: readonly number[];
  readonly #waves: { wait: number; left: number }[];
  #time: SchoolTime = schoolTime(0, DAY_LENGTH);
  #hour = 0;
  /** Seconds since what everybody has to do changed. */
  #since = Infinity;
  /** Whether it storms, as of the last step. */
  #storms = false;
  /** What nine strokes at the wrong time have led to, and for how long that goes on. */
  #prank: { readonly what: 'out' | 'in'; readonly bell: number; at: number } | null = null;
  /** The clock that everybody plays by. */
  #clock = 0;

  constructor(sources: SchoolSources) {
    this.#sources = sources;
    const { plan, world, hush, ways, onStroke } = sources;
    const random = createRandom(SEED);
    this.#roster = new Roster(plan);
    this.pupils = SCHOOL.pupils.map((_, who) => {
      const { stand, mood } = this.#roster.play(who, 0);
      const walker = new Walker<PupilMood>(who, stand);
      walker.put(stand, mood);
      return walker;
    });
    this.teacher = new Walker<TeacherMood>(TEACHER, plan.teacher.porch, [
      ...(['teach', 'watch', 'scold', 'farewell'] as const),
    ]);
    this.keeper = new Keeper(plan.keeper, onStroke);
    this.everybody = [...this.pupils, this.teacher, this.keeper.walker];
    this.hopscotch = new Hopscotch(plan.games.hopscotch, 'hop');
    this.shuttle = new Shuttle(plan.games.shuttle, random);
    this.chase = new ChaseGame(plan.games.chase);
    this.#paths = new WalkPaths(world, plan.yard, plan.teacher.yard, 'school');
    this.#duties = this.pupils.map(() => null);
    const { least, spread } = SCHOOL.pace;
    this.#paces = this.pupils.map(() => least + spread * random());
    const { from, to } = SCHOOL.arrive;
    this.#arrives = this.pupils.map(() => from + (to - from) * random());
    this.#waves = this.pupils.map(() => ({ wait: 0, left: 0 }));
    this.attendance = new Homegoers(
      [
        ...this.pupils.map((walker) => this.#pupilGoesHome(walker)),
        this.#adultGoesHome(this.teacher, 'watch'),
        this.#adultGoesHome(this.keeper.walker, 'rest'),
      ],
      hush,
      ways,
      SEED,
    );
  }

  get part(): SchoolPart {
    return this.#time.part;
  }

  get time(): SchoolTime {
    return this.#time;
  }

  get clock(): number {
    return this.#clock;
  }

  get plan(): SchoolPlan {
    return this.#sources.plan;
  }

  isAway(index: number): boolean {
    return this.attendance.isGone(index);
  }

  /**
   * The whole class is beside itself with joy: seconds since they heard the drum that lets them
   * out, whoever has beaten it; Infinity once that is over.
   */
  get joy(): number {
    const { part } = this.#time;
    if (this.#storms) return Infinity;
    const out = this.#prank ? this.#prank.what === 'out' : part === 'recess' || part === 'out';
    return out && this.#since < SCHOOL.joy ? this.#since : Infinity;
  }

  /** Whether the class does what a class does: they are taught, and nothing keeps them from it. */
  get attentive(): boolean {
    const { teacher, classwork } = this;
    return teacher.mood === 'teach' && classwork.greeting === Infinity && this.joy === Infinity;
  }

  /** Out in the yard they hold their hands over their head on the way in. */
  coverOf(index: number): Cover | null {
    const walker = this.everybody[index];
    if (!this.#storms || walker?.mood !== 'running') return null;
    return holds(this.#sources.plan.room.within, walker.body) ? null : 'runs';
  }

  /** The whole class starts at a clap, and only half as much as whoever is out in it. */
  get clap(): number {
    return this.#sources.hush.clap / 2;
  }

  /** How far somebody has their hand up who waves back, 0 to 1. */
  waveOf(index: number): number {
    const wave = this.#waves[index];
    if (!wave || wave.wait > 0 || wave.left <= 0) return 0;
    return Math.min(wave.left / 0.25, (SCHOOL.hail.lasts - wave.left) / 0.2, 1);
  }

  /** Those who sit in class, or stand beside their bench. */
  get seated(): readonly Walker<PupilMood>[] {
    return this.playing('lesson');
  }

  /** Everybody who plays something, once they are there; in the order of their roles. */
  playing(mood: PupilMood): readonly Walker<PupilMood>[] {
    return this.#groups[mood];
  }
  readonly #groups: Readonly<Record<PupilMood, Walker<PupilMood>[]>> = {
    ...{ lesson: [], drill: [], rope: [], hop: [], shuttle: [], marbles: [], chase: [], read: [] },
  };

  #regroup(): void {
    for (const group of Object.values(this.#groups)) group.length = 0;
    this.pupils.forEach((walker, index) => {
      const { mood, body } = walker;
      if (mood === 'idle' || mood === 'running' || this.isAway(index)) return;
      // Whoever makes way for a bicycle is missed in a game until they are back.
      const misses = body.aside.active && mood !== 'lesson' && mood !== 'hop';
      if (!misses) this.#groups[mood].push(walker);
    });
    for (const group of Object.values(this.#groups))
      group.sort((one, other) => this.roleOf(one.who) - this.roleOf(other.who));
  }

  roleOf(index: number): number {
    return this.#duties[index]?.role ?? 0;
  }

  /** The satchel is on their back on the way to school and home, and under the desk in between. */
  isPacked(index: number): boolean {
    const { part } = this.#time;
    // At the last drum it is packed first of all.
    if (part === 'out') return this.pupils[index]?.mood !== 'lesson';
    return part === 'gather' || part === 'closed' || !this.#unpacked[index];
  }
  readonly #unpacked: boolean[] = SCHOOL.pupils.map(() => false);

  /** Somebody waves: whoever sees it waves back. */
  hail(x: number, z: number): void {
    const { reach, lasts, delay } = SCHOOL.hail;
    this.pupils.forEach(({ body, mood }, index) => {
      if (this.isAway(index) || body.awayFrom(x, z) > reach) return;
      if (ENGAGED.some((one) => one === mood) || this.hopscotch.hopper === index) return;
      this.#waves[index] = { wait: delay * ((index * 0.37) % 1), left: lasts };
    });
  }

  /**
   * The player has beaten the nine strokes. In a lesson they take it for its end, and out they run;
   * in a break they take it for that, and hurry in. Null if there is nobody whom it concerns.
   */
  drummed(): 'out' | 'in' | null {
    const { part, bell, left } = this.#time;
    if (this.#prank) return null;
    const what = part === 'lesson' ? 'out' : part === 'recess' ? 'in' : null;
    // So shortly before the hour nobody is wrong.
    if (!what || left < SCHOOL.drum.ahead || this.pupils.every((_, who) => this.isAway(who)))
      return null;
    this.#prank = { what, bell, at: 0 };
    this.#since = 0;
    this.#cheer();
    return what;
  }

  /** Out of the classroom comes a hooray, if anybody still sits in it to be let out. */
  #cheer(): void {
    if (this.joy < Infinity && this.seated.length > 0)
      this.#sources.onCheer(this.#sources.plan.room.aisle);
  }

  step(dt: number, hour: number, player: Spot): void {
    this.#clock += dt;
    this.#hour = hour;
    const time = schoolTime(hour, DAY_LENGTH);
    const rings = time.bell !== this.#time.bell;
    this.#time = time;
    if (rings) {
      this.#since = 0;
      this.#prank = null;
      this.#cheer();
    } else this.#since += dt;
    this.#growOut(dt);
    this.#lookUp();
    this.attendance.step(dt, this.#isLate);
    this.#direct();
    this.#lead();
    for (const walker of this.everybody) {
      const running = walker.mood === 'running';
      walker.step(dt);
      if (running && !holds(this.#sources.plan.room.within, walker.body))
        walker.body.giveRoom(player.x, player.z, ROOM);
    }
    const { drum } = this.#sources.plan.keeper;
    if (!this.attendance.isGone(KEEPER) && !this.attendance.isLeaving(KEEPER)) {
      const taken = Math.hypot(player.x - drum.x, player.z - drum.z) < SCHOOL.drum.reach;
      this.keeper.step(dt, time, taken, this.#storms);
    }
    this.#regroup();
    this.#play(dt, player);
  }

  /** They are called back, or the hour has come. */
  #growOut(dt: number): void {
    const prank = this.#prank;
    if (!prank) return;
    prank.at += dt;
    if (prank.what !== 'out' || prank.at < SCHOOL.prank.out) return;
    this.#prank = null;
    this.#since = 0;
  }

  /** When a storm comes up, and when it is over, everybody drops what they are at. */
  #lookUp(): void {
    const { storm } = this.#sources.hush;
    if (storm === this.#storms) return;
    this.#storms = storm;
    this.#since = 0;
    this.#prank = null;
    if (!storm) this.#cheer();
  }

  readonly #isLate = (index: number): boolean => {
    const { homeward, arrive } = SCHOOL;
    const [from, to] =
      index === TEACHER
        ? [homeward.teacher, arrive.from]
        : index === KEEPER
          ? [homeward.keeper, arrive.keeper]
          : [this.#roster.leavesAt(index), this.#arrives[index] ?? arrive.to];
    return this.#hour >= from && this.#hour < to;
  };

  #dutyOf(index: number): Duty {
    // Out of the rain, and into the classroom.
    if (this.#storms) return this.#roster.inClass(index);
    const prank = this.#prank;
    if (prank?.what === 'out') return this.#roster.play(index, prank.bell);
    if (prank?.what === 'in') return this.#roster.inClass(index);
    return this.#roster.at(index, this.#time);
  }

  /** Sends whoever has something else to do now on their way; no more than one in a step. */
  #direct(): void {
    const { hush, plan } = this.#sources;
    const quick = hush.blind || hush.isFar(plan.gate.x, plan.gate.z);
    const joy = this.joy < Infinity ? SCHOOL.joy : 0;
    let sent = false;
    this.pupils.forEach((walker, index) => {
      if (!this.#isHere(index)) return;
      const duty = this.#dutyOf(index);
      const now = this.#duties[index];
      if (now?.mood === duty.mood && now.role === duty.role) return;
      const patience = joy + STAGGER * index;
      if (!quick && (sent || this.#since < patience)) return;
      this.#duties[index] = duty;
      sent = true;
      if (quick) this.#place(walker, duty);
      else
        walker.go(this.#wayTo(walker.body, duty.stand), duty.stand, duty.mood, this.#paceOf(index));
    });
  }

  #paceOf(index: number): number {
    const pace = this.#paces[index] ?? SCHOOL.pace.least;
    return this.#storms ? pace + SCHOOL.pace.storm : pace;
  }

  #isHere(index: number): boolean {
    return !this.attendance.isGone(index) && !this.attendance.isLeaving(index);
  }

  /** Whoever teaches goes to the board and back to the class, and out after them. */
  #lead(): void {
    if (!this.#isHere(TEACHER)) return;
    const { hush, plan } = this.#sources;
    const { teacher, classwork } = this;
    const prank = this.#prank;
    const stands = plan.teacher;
    let [mood, stand]: [TeacherMood, Stand] = ['watch', stands.porch];
    if (prank?.what === 'out') {
      if (prank.at < NOTICES) return;
      mood = 'scold';
    } else if (this.#storms || this.#time.part === 'lesson' || prank) {
      mood = 'teach';
      stand = classwork.stage.what === 'write' ? stands.board : stands.class;
    } else if (this.#time.part === 'out') [mood, stand] = ['farewell', stands.yard];
    if (teacher.goal === stand && (teacher.mood === mood || teacher.mood === 'running')) return;
    if (hush.blind || hush.isFar(plan.gate.x, plan.gate.z)) teacher.put(stand, mood);
    else if (teacher.goal === stand && teacher.mood !== 'idle') teacher.stay(mood);
    else {
      const { walk, storm } = SCHOOL.pace;
      const pace = this.#storms ? walk + storm : walk;
      teacher.go(this.#wayTo(teacher.body, stand), stand, mood, pace);
    }
  }

  /** Between the yard and the benches one goes through the door and along the aisle. */
  #wayTo(from: Spot, to: Spot): Spot[] {
    const { within, porch, entry, aisle } = this.#sources.plan.room;
    const [isIn, goesIn] = [holds(within, from), holds(within, to)];
    if (isIn && goesIn) return [to];
    // Deeper in the room than the head of the aisle are the benches.
    const seat = ({ x }: Spot): Spot[] => (x > aisle.x ? [{ x, z: aisle.z }, aisle] : []);
    const out = isIn ? [...seat(from), entry, porch] : [];
    const start = isIn ? porch : from;
    if (!goesIn) return [...out, ...this.#paths.lead(start, to)];
    return [...out, ...this.#paths.lead(start, porch), entry, ...seat(to).reverse(), to];
  }

  /** What they play goes on, and the lesson, and they look at whoever waves. */
  #play(dt: number, player: Spot): void {
    const { plan } = this.#sources;
    const teaches = this.teacher.mood === 'teach';
    const inClass = this.seated;
    for (const { who } of inClass) this.#unpacked[who] = true;
    if (this.#time.part === 'closed') this.#unpacked.fill(false);
    if (inClass.length > 0 && teaches) this.classwork.step(dt, holds(plan.room.within, player));
    else if (inClass.length === 0) this.classwork.reset();

    const hoppers = this.pupils.filter(
      ({ who, mood }) =>
        this.#duties[who]?.mood === 'hop' &&
        this.#isHere(who) &&
        (mood === 'hop' || this.#isUnderWay(who)),
    );
    hoppers.sort((one, two) => this.roleOf(one.who) - this.roleOf(two.who));
    if (hoppers.every(({ body }) => !body.aside.active)) this.hopscotch.step(dt, hoppers);
    if (this.playing('shuttle').length === plan.games.shuttle.length) this.shuttle.step(dt);
    else this.shuttle.reset();
    const [one, other] = this.playing('chase');
    if (one && other) this.chase.step(dt, one.body, other.body);
    else this.chase.reset();

    this.pupils.forEach((walker, index) => {
      const wave = this.#waves[index];
      const { body, goal, mood } = walker;
      if (wave && wave.wait > 0) wave.wait -= dt;
      else if (wave && wave.left > 0) wave.left -= dt;
      if (mood === 'running' || mood === 'chase' || this.hopscotch.hopper === index) return;
      const looks = this.waveOf(index) > 0 && mood !== 'lesson' && mood !== 'read';
      if (looks) body.turnTo(player.x, player.z, dt);
      else body.turnTo(body.x - Math.sin(goal.yaw), body.z - Math.cos(goal.yaw), dt);
    });
  }

  /** Whether somebody of the hopscotch only moves up in the line, and is not still to come. */
  #isUnderWay(who: number): boolean {
    const walker = this.pupils[who];
    const { start } = this.#sources.plan.games.hopscotch;
    return walker?.mood === 'running' && walker.body.awayFrom(start.x, start.z) < 5;
  }

  #pupilGoesHome(walker: Walker<PupilMood>): Homegoer {
    const { who } = walker;
    return new SchoolGoer(walker, {
      place: () => this.#dutyOf(who).stand,
      comeBack: () => {
        this.#place(walker, this.#dutyOf(who));
      },
      comeOnFoot: (sees) => {
        const duty = this.#dutyOf(who);
        const way = this.#wayIn(duty.stand, sees);
        if (!way) return false;
        this.#duties[who] = duty;
        walker.put({ ...way.from, yaw: 0 }, 'idle');
        walker.go(way.corners, duty.stand, duty.mood, this.#paces[who] ?? SCHOOL.pace.least);
        return true;
      },
    });
  }

  #adultGoesHome<Mood extends string>(walker: Walker<Mood>, mood: Mood): Homegoer {
    const { home } = walker;
    return new SchoolGoer(walker, {
      place: () => home,
      comeBack: () => {
        walker.put(home, mood);
      },
      comeOnFoot: (sees) => {
        const way = this.#wayIn(home, sees);
        if (!way) return false;
        walker.put({ ...way.from, yaw: 0 }, 'idle');
        walker.go(way.corners, home, mood, SCHOOL.pace.walk);
        return true;
      },
    });
  }

  /** There all at once, at what they have to do; what they need for a lesson lies at their seat. */
  #place(walker: Walker<PupilMood>, duty: Duty): void {
    const { part } = this.#time;
    this.#duties[walker.who] = duty;
    walker.put(duty.stand, duty.mood);
    if (part === 'lesson' || part === 'recess') this.#unpacked[walker.who] = true;
  }

  /** From somewhere on the road where nobody looks, in by the gate. */
  #wayIn(
    to: Spot,
    sees: (spot: Spot) => boolean,
  ): { readonly from: Spot; readonly corners: Spot[] } | null {
    const { approaches, gate } = this.#sources.plan;
    const from = approaches.find((spot) => !sees(spot));
    if (!from) return null;
    // Along the road until one is all but before the gate.
    const turn = { x: gate.x + Math.sign(from.x - gate.x) * ROAD_SIDE, z: from.z };
    return { from, corners: [turn, gate, ...this.#wayTo(gate, to)] };
  }
}
