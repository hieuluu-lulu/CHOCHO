import { GRANNY } from '../../../../shared/gardenRaid';
import { RAID_CONFIG as CONFIG } from '../../../data/raid';
import { wrapAngle, yawTowards } from '../../entities/Fauna/AnimalBody';
import type { Spot } from '../../navigation/Spot';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import { Walker } from '../group/Walker';
import type { WalkPaths } from '../group/WalkPaths';
import type { RaidPlace } from './RaidPlace';

/** Somebody in the garden whom she may notice. */
export interface Picker extends Spot {
  readonly who: number;
  readonly speed: number;
  /** Bent over a bed, with both hands in it. */
  readonly picking: boolean;
  /** Whether they can be caught: they pick, and are in the garden. */
  readonly fair: boolean;
}

/**
 * `dozing`: on her bed, the head on the chest. `waking`: rubs her eyes. `looking`: turns to this
 * side and that. `alarmed`: has seen somebody, Ê! `chasing`: after them. `panting`: has given up.
 * `scolding`: has got hold of somebody. `laughing`: it is over, and she laughs about it.
 */
export type GrannyMood =
  'dozing' | 'waking' | 'looking' | 'alarmed' | 'chasing' | 'panting' | 'scolding' | 'laughing';

export interface GrannySources {
  readonly place: RaidPlace;
  readonly paths: () => WalkPaths;
  readonly world: CollisionWorld;
  readonly random: () => number;
  /** She has got hold of them. */
  readonly grab: (who: number) => void;
  /** Ê! She has seen somebody, here. */
  readonly onAlarm: (who: number, spot: Spot) => void;
}

const { granny: HER, sight, notice, hearing } = CONFIG;
const EYES = 1.1;
/** Running somewhere, and how far one has to move in a second to count as moving at all. */
const RUNS = 3.2;
const MOVES = 0.35;
/** So often she looks again which way they have gone. */
const REPATH = 0.22;
/** How far she turns to either side while she looks round. */
const SWEEP = 1.35;

/**
 * Bà Tám, who watches over her vegetables as long as she keeps her eyes open. She nods off, wakes,
 * goes round and nods off again; whoever she notices she runs after, out to the road and no
 * farther, and whoever she gets hold of is told off. Nobody is ever hit.
 */
export class Granny extends Walker<GrannyMood> {
  readonly #sources: GrannySources;
  readonly #doubts = new Map<number, number>();
  /** How long she still sleeps, and how many more places she looks round at after that. */
  #nap = 0;
  #rounds = 0;
  #stay = 0;
  #ahead = 0;
  #lookout = -1;
  #quarry: number | null = null;
  #chased = 0;
  #repath = 0;
  #begun = false;

  constructor(sources: GrannySources) {
    super(GRANNY, sources.place.bench.granny, ['dozing']);
    this.#sources = sources;
    this.put(this.home, 'dozing');
  }

  /** Whom she is after, or has just got hold of; null for nobody. */
  get quarry(): number | null {
    return this.#quarry;
  }

  get awake(): boolean {
    return this.mood !== 'dozing' && this.mood !== 'waking';
  }

  /** Whether she is busy with somebody, so that everybody else has the garden to themselves. */
  get busy(): boolean {
    return this.#quarry !== null;
  }

  /** How sure she is that there is somebody, 0 to 1: at 1 she runs. */
  doubtOf(who: number): number {
    return this.#quarry === who ? 1 : (this.#doubts.get(who) ?? 0);
  }

  /** The round begins, with her asleep. */
  begin(): void {
    const { least, spread } = HER.nap;
    this.#nap = least + this.#sources.random() * spread;
    this.#forget();
    this.#begun = true;
    if (this.mood !== 'dozing') this.#goToBed();
  }

  /** The round is over: she laughs with them, and goes back to her bed. */
  end(): void {
    if (!this.#begun) return;
    this.#begun = false;
    this.#forget();
    if (this.awake) this.stay('laughing');
  }

  /** Back where she belongs, all at once. */
  reset(): void {
    this.#begun = false;
    this.#forget();
    this.put(this.home, 'dozing');
  }

  /** One step; `pickers` are those who may be in the garden, and once it is `open` they go in. */
  think(dt: number, pickers: readonly Picker[], open: boolean): void {
    this.step(dt);
    if (!this.#begun) {
      if (this.mood === 'laughing' && this.since > HER.scold) this.#goToBed();
      return;
    }
    if (this.#quarry !== null) {
      this.#pursue(dt, pickers);
      return;
    }
    this.#watch(dt, pickers);
    const { body, since } = this;
    if (this.mood === 'dozing') {
      if (open) this.#nap -= dt;
      if (this.#nap <= 0) this.stay('waking');
    } else if (this.mood === 'waking' && since > HER.wake) {
      const { least, spread } = HER.rounds;
      this.#rounds = Math.round(least + this.#sources.random() * spread);
      this.#moveOn();
    } else if (this.mood === 'panting' && since > HER.breath) this.#moveOn();
    else if (this.mood === 'looking') {
      if (this.#stay <= 0) {
        const { least, spread } = HER.look;
        this.#stay = least + this.#sources.random() * spread;
        this.#ahead = body.facing;
      }
      const turn = Math.sin((since / this.#stay) * Math.PI * 2) * SWEEP;
      body.facing = this.#ahead + turn * Math.min(since * 3, 1);
      if (since > this.#stay) this.#moveOn();
    }
  }

  /** What she makes of everybody in this step, asleep or awake. */
  #watch(dt: number, pickers: readonly Picker[]): void {
    let [surest, most] = [null as Picker | null, 0];
    for (const picker of pickers) {
      const before = this.#doubts.get(picker.who) ?? 0;
      const rate = picker.fair ? this.#rateOf(picker) : 0;
      const doubt = Math.min(Math.max(before + (rate > 0 ? rate : -notice.forget) * dt, 0), 1);
      this.#doubts.set(picker.who, doubt);
      if (doubt >= most) [surest, most] = [picker, doubt];
    }
    if (!surest || most < 1) return;
    if (this.mood === 'dozing' || this.mood === 'waking') {
      // Somebody has woken her: she does not know yet who it was.
      if (this.mood === 'dozing') this.stay('waking');
      this.#doubts.set(surest.who, 0.6);
      return;
    }
    this.#quarry = surest.who;
    this.#chased = 0;
    this.#repath = 0;
    this.stay('alarmed');
    this.#sources.onAlarm(surest.who, this.body);
  }

  #rateOf(picker: Picker): number {
    const { body } = this;
    const [dx, dz] = [picker.x - body.x, picker.z - body.z];
    const away = Math.hypot(dx, dz);
    const runs = picker.speed > RUNS;
    const { reach, awake, asleep } = hearing;
    const heard = runs && away < reach ? (this.awake ? awake : asleep) : 0;
    if (!this.awake) return heard;
    const ahead = Math.abs(wrapAngle(yawTowards(dx, dz) - body.facing)) < sight.angle;
    if (away > sight.reach || (away > sight.near && !ahead) || !this.#isInView(picker))
      return heard;
    const { still, creeping, picking, running } = notice;
    const moves = picker.speed > MOVES;
    const rate = picker.picking ? picking : runs ? running : moves ? creeping : still;
    // Right before her she needs no second look.
    const near = away < sight.near * 1.6 ? 2 : 0;
    return Math.max(rate * (0.3 + 1.1 * (1 - away / sight.reach)) + near, heard);
  }

  #isInView({ x, z }: Spot): boolean {
    const { body } = this;
    return this.#sources.world.hasLineOfSight({ x: body.x, y: EYES, z: body.z }, { x, y: EYES, z });
  }

  /** After somebody, until she has them, they are out of the garden, or she is out of breath. */
  #pursue(dt: number, pickers: readonly Picker[]): void {
    const { body, mood, since } = this;
    const prey = pickers.find(({ who }) => who === this.#quarry);
    if (mood === 'scolding') {
      if (prey) this.turnTo(prey.x, prey.z, dt);
      if (since > HER.scold) {
        this.#forget();
        this.#moveOn();
      }
      return;
    }
    if (mood === 'alarmed') {
      if (prey) this.turnTo(prey.x, prey.z, dt);
      if (since < HER.alarm) return;
    }
    this.#chased += dt;
    const away = prey ? Math.hypot(prey.x - body.x, prey.z - body.z) : Infinity;
    if (!prey?.fair || this.#chased > HER.patience) {
      this.#forget();
      this.stay('panting');
      return;
    }
    if (away < HER.grab) {
      this.stay('scolding');
      this.#sources.grab(prey.who);
      return;
    }
    this.#repath -= dt;
    if (this.#repath > 0 && this.mood === 'running') return;
    this.#repath = REPATH;
    const goal = { x: prey.x, z: prey.z, yaw: yawTowards(prey.x - body.x, prey.z - body.z) };
    this.go(this.#sources.paths().lead(body, goal), goal, 'chasing', HER.chase);
  }

  /** On to another place, or back to bed once she has been round. */
  #moveOn(): void {
    this.#stay = 0;
    const { place, paths, random } = this.#sources;
    this.#rounds -= 1;
    if (this.#rounds < 0) {
      const { least, spread } = HER.nap;
      this.#nap = least + random() * spread;
      this.#goToBed();
      return;
    }
    const { lookouts } = place;
    // Not to the other end of the garden each time: to one of those that are near.
    const near = lookouts
      .map((spot, index) => ({
        index,
        away: Math.hypot(spot.x - this.body.x, spot.z - this.body.z),
      }))
      .filter(({ index, away }) => index !== this.#lookout && away > 1.5)
      .sort((one, two) => one.away - two.away)
      .slice(0, 5);
    const next = near[Math.floor(random() * near.length)]?.index ?? 0;
    this.#lookout = next;
    const goal = lookouts[next];
    if (!goal) return;
    const way = paths().lead(this.body, goal);
    const [before = this.body] = way.slice(-2, -1);
    const yaw = yawTowards(goal.x - before.x, goal.z - before.z);
    this.go(way, { ...goal, yaw }, 'looking', HER.walk);
  }

  #goToBed(): void {
    this.go(this.#sources.paths().lead(this.body, this.home), this.home, 'dozing', HER.walk);
  }

  #forget(): void {
    this.#quarry = null;
    this.#doubts.clear();
    this.#stay = 0;
  }
}
