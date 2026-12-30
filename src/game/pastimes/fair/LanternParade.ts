import { MathUtils } from 'three';
import { FAIR_HOURS } from '../../../data/fair';
import type { Spot } from '../../navigation/Spot';
import type { FairNight } from '../../systems/FairNight';
import type { Hush } from '../../systems/Hush';
import type { WaysHome } from '../group/Homegoers';
import { Walker } from '../group/Walker';
import { FairGoers } from './FairGoers';
import {
  createWalkSpot,
  LanternWay,
  LINES_UP,
  MARCHERS,
  metersOf,
  placeOf,
  spotOf,
  type Marcher,
  type Procession,
} from './lanternWalk';
import { strokeAt, strokesAt } from './walkTune';
import type { Beat } from '../tet/drumTune';

/** To their place in the line, and home from it; and nobody runs faster than this to catch up. */
const PACE = { line: 1.55, back: 1.3, most: 3.3 } as const;
/** They are at their stands so long before they line up. */
const EARLY = 12;
/** If the hour leaps by more than this, nobody has seen what was in between. */
const LEAP = 1.5;
/** Nobody gets ahead of their own feet by more than this. */
const STRETCH = 1.4;
/**
 * Whoever stands in the way is passed at arm's length; from so far off they go round, and where
 * there is no room for that they wait before them.
 */
const DODGE = { from: 3, room: 0.85, waits: 1.3, rate: 4, spare: 0.2, close: 0.5 } as const;
/** In the crowd by the lane they keep apart by so much. */
const ELBOWS = 0.42;
const GOERS_SEED = 53;

type Phase = 'waits' | 'lines' | 'marches' | 'back';

/** One of them, and how far they have come. */
interface Member {
  readonly marcher: Marcher;
  readonly walker: Walker<'lines' | 'marches'>;
  /** From here on the way they go straight back to where they stood. */
  readonly leaves: number;
  phase: Phase;
  meters: number;
  /** So much farther to the left they go, around somebody. */
  dodge: number;
}

export interface ParadeSources {
  readonly parade: Procession;
  readonly night: FairNight;
  readonly hush: Pick<Hush, 'sees' | 'blind'>;
  readonly ways: WaysHome | null;
  /** The player, and whoever else plays here: nobody of them is walked into. */
  readonly others: () => readonly Spot[];
  /** The drum: what is struck, where, and how hard. */
  readonly onBeat: (what: Beat, spot: Spot, loud: number) => void;
}

/**
 * Rước đèn: they wait at the fair until it is time, line up in the lane, and walk round the
 * village with their lanterns. Where everybody ought to be follows from the hour alone, so all who
 * play together see the same; but whoever has to step round somebody does so, and catches up.
 */
export class LanternParade {
  readonly #sources: ParadeSources;
  readonly #way: LanternWay;
  readonly #members: readonly Member[];
  readonly #goers: FairGoers;
  readonly #spot = createWalkSpot();
  /** Seconds since they set off, below 0 before that; and as of the last step. */
  #seconds = -Infinity;
  #fresh = true;

  constructor(sources: ParadeSources) {
    this.#sources = sources;
    const { parade, night, hush, ways } = sources;
    this.#way = new LanternWay(parade.corners);
    this.#members = MARCHERS.map((marcher, index) => {
      const stand = parade.stands[index] ?? { x: 0, z: 0, yaw: 0 };
      const walker = new Walker<'lines' | 'marches'>(index, stand, ['lines']);
      const leaves = this.#nearestTo(stand);
      return { marcher, walker, leaves, phase: 'waits', meters: 0, dodge: 0 };
    });
    this.#goers = new FairGoers(this.walkers, {
      ...{ night, hush, ways, seed: GOERS_SEED },
      by: () => FAIR_HOURS.parade[0] - LINES_UP - EARLY,
    });
  }

  get walkers(): readonly Walker<string>[] {
    return this.#members.map(({ walker }) => walker);
  }

  /** Whether somebody is at home, and nowhere to be seen. */
  isGone(index: number): boolean {
    return this.#goers.isGone(index);
  }

  get anybody(): boolean {
    return this.#goers.anybody;
  }

  /** Whether somebody goes along with the others just now, singing. */
  isMarching(index: number): boolean {
    return this.#members[index]?.phase === 'marches';
  }

  /** How far the tune of the drum has come, in strokes; null while it is silent. */
  get tune(): number | null {
    return this.isMarching(0) ? strokesAt(this.#seconds) : null;
  }

  describe(info: Record<string, number | string | boolean>): void {
    const marching = this.#members.filter(({ phase }) => phase === 'marches');
    info['fair.marching'] = marching.length;
    info['fair.marched'] = Math.round(marching[0]?.meters ?? 0);
  }

  step(dt: number): void {
    const { night, hush } = this.#sources;
    this.#goers.step(dt);
    const before = this.#seconds;
    this.#seconds = night.out ? night.time - FAIR_HOURS.parade[0] : -Infinity;
    const seconds = this.#seconds;
    const leapt = this.#fresh || hush.blind || !(Math.abs(seconds - before) < LEAP);
    this.#fresh = false;
    this.#members.forEach((member, index) => {
      const { walker } = member;
      if (!this.#goers.isHere(index) || seconds < -LINES_UP) member.phase = 'waits';
      else if (leapt) this.#settle(member, seconds);
      else if (member.phase === 'waits' && seconds < 0) this.#lineUp(member);
      else if (member.phase === 'lines' && seconds >= 0) this.#setOff(member, seconds);
      walker.step(dt);
      if (member.phase === 'marches') this.#march(member, seconds, dt);
      if (!this.isGone(index)) this.#keepApart(member);
    });
    if (!leapt) this.#beat(before, seconds);
  }

  /** From where they wait into the lane, and to their place there. */
  #lineUp(member: Member): void {
    const { walker, marcher } = member;
    const { x, z, yaw } = placeOf(this.#way, marcher, 0, this.#spot);
    walker.go([...this.#wayTo(walker.home), { x, z }], { x, z, yaw }, 'lines', PACE.line);
    member.phase = 'lines';
  }

  #setOff(member: Member, seconds: number): void {
    member.walker.stay('marches');
    member.meters = metersOf(this.#way, member.marcher, seconds);
    member.dodge = 0;
    member.phase = 'marches';
  }

  /** They are where the hour has them, all at once: nobody has seen how. */
  #settle(member: Member, seconds: number): void {
    const { walker, marcher, leaves } = member;
    const meters = metersOf(this.#way, marcher, seconds);
    if (meters >= leaves) {
      if (member.phase !== 'back') walker.put(walker.home, 'idle');
      member.phase = 'back';
      return;
    }
    const { x, z, yaw } = placeOf(this.#way, marcher, seconds, this.#spot);
    walker.put({ x, z, yaw }, seconds < 0 ? 'lines' : 'marches');
    [member.phase, member.meters, member.dodge] = [seconds < 0 ? 'lines' : 'marches', meters, 0];
  }

  #march(member: Member, seconds: number, dt: number): void {
    const { walker, marcher, leaves } = member;
    const { body } = walker;
    if (body.aside.active) return;
    const way = this.#way;
    const free = this.#look(member, dt);
    const spot = spotOf(way, marcher, member.meters, member.dodge, this.#spot);
    const left = body.runTo(spot.x, spot.z, PACE.most, dt);
    if (free && left < STRETCH) {
      const due = metersOf(way, marcher, seconds) - member.meters;
      member.meters += MathUtils.clamp(due, 0, PACE.most * dt);
    }
    if (member.meters < leaves || left > STRETCH) return;
    const { home } = walker;
    walker.go([...[...this.#wayTo(home)].reverse(), home], home, 'idle', PACE.back);
    member.phase = 'back';
  }

  /** Whoever is in the way is gone round. Returns whether there is room to go on. */
  #look(member: Member, dt: number): boolean {
    const { marcher, meters } = member;
    const middle = this.#way.at(meters, this.#spot);
    const [sin, cos] = [Math.sin(middle.yaw), Math.cos(middle.yaw)];
    let [wanted, free] = [0, true];
    for (const { x, z } of this.#sources.others()) {
      const [dx, dz] = [x - middle.x, z - middle.z];
      const ahead = -dx * sin - dz * cos;
      const beside = -dx * cos + dz * sin;
      const clear = Math.abs(beside - marcher.aside) >= DODGE.room;
      if (ahead < -DODGE.close || ahead > DODGE.from || clear) continue;
      // To whichever side is the shorter way round, if there is room.
      const ways = [beside + DODGE.room, beside - DODGE.room]
        .filter((side) => Math.abs(side) <= middle.room + DODGE.spare)
        .sort((a, b) => Math.abs(a - marcher.aside) - Math.abs(b - marcher.aside));
      const [side] = ways;
      if (side !== undefined) wanted = side - marcher.aside;
      else if (ahead > 0 && ahead < DODGE.waits) free = false;
    }
    member.dodge = MathUtils.damp(member.dodge, wanted, DODGE.rate, dt);
    return free;
  }

  /** Nobody stands in somebody else, or in the player. */
  #keepApart({ walker: { body } }: Member): void {
    for (const { x, z } of this.#sources.others()) body.giveRoom(x, z, DODGE.close);
    for (const { walker } of this.#members)
      if (walker.body !== body) body.giveRoom(walker.body.x, walker.body.z, ELBOWS);
  }

  /** Every stroke of the drum that is due since the last step. */
  #beat(before: number, now: number): void {
    const drummer = this.#members[0];
    if (!drummer || !this.isMarching(0)) return;
    for (let count = Math.ceil(strokesAt(before)); count < strokesAt(now); count += 1) {
      const stroke = strokeAt(count);
      if (stroke) this.#sources.onBeat(stroke.what, drummer.walker.body, stroke.loud);
    }
  }

  /** How far along the last stretch of the way they are closest to where they stand. */
  #nearestTo(stand: Spot): number {
    const { length } = this.#way;
    let [found, closest] = [length, Infinity];
    for (let meters = length - LAST_STRETCH; meters <= length; meters += 0.2) {
      const { x, z } = this.#way.at(meters, this.#spot);
      const away = Math.hypot(x - stand.x, z - stand.z);
      if (away < closest) [found, closest] = [meters, away];
    }
    return found;
  }

  /** From a stand to the lane: those by the way across go along its middle first. */
  *#wayTo({ x, z }: Spot): Generator<Spot> {
    const end = this.#way.at(this.#way.length, this.#spot);
    const [lane, across] = [end.x, end.z];
    if (Math.abs(z - across) > 1.2) return;
    yield { x, z: across };
    yield { x: MathUtils.lerp(lane, x, 0.62), z: across - 0.25 };
    yield { x: lane - 0.3, z: across - 0.1 };
  }
}

/** The last stretch of the way: over the ditch, and into the ground. */
const LAST_STRETCH = 12;
