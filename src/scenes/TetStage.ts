import { Group, Vector3, type Camera } from 'three';
import { FIREWORK_HOURS, TET_WAKE, type TetSeason } from '../data/tet';
import { Fireworks } from '../game/entities/Tet/Fireworks';
import type { Spot } from '../game/navigation/Spot';
import type { Beat } from '../game/pastimes/tet/drumTune';
import { FIREWORK } from '../game/pastimes/tet/fireworkShow';
import type { LionTroupe } from '../game/pastimes/tet/LionTroupe';
import type { CollisionWorld } from '../game/physics/CollisionWorld';
import type { DayClock } from '../game/systems/DayClock';
import type { Hush } from '../game/systems/Hush';
import type { Passerby } from '../game/systems/Passerby';
import type { AreaTet } from '../game/world/Area';
import { lunarYearName } from '../utils/lunarNewYear';
import { LionStage } from './LionStage';
import { TetFolk } from './TetFolk';
import { TetGrounds } from './TetGrounds';

export interface TetSources {
  readonly tet: AreaTet;
  readonly world: CollisionWorld;
  readonly clock: DayClock;
  readonly hush: Hush;
  readonly onBeat: (what: Beat, spot: Spot) => void;
  /** Told who else is about on these days, once: they hear the bell of a bicycle as well. */
  readonly onJoin: (people: readonly Passerby[]) => void;
  /** Something bursts in the sky, over there. */
  readonly onFirework: (spot: Spot) => void;
}

/** What is only there while it is Tết, and is not built before. */
interface Festivities {
  readonly grounds: TetGrounds;
  readonly lion: LionStage;
  readonly folk: TetFolk;
  readonly fireworks: Fireworks;
}

/** In one step the hour goes on by less than this, unless somebody is in bed. */
const LEAP = 0.25;

const isDuring = ([from, to]: readonly [number, number], time: number): boolean =>
  time >= from && time < to;

/**
 * Tết in a scene: all that is put up for it, and what goes on in the village on these days. Out of
 * season there is nothing of it, and nothing has been built for it either.
 */
export class TetStage {
  readonly object = new Group();
  readonly #sources: TetSources;
  #built: Festivities | null = null;
  #on = false;
  #dusk = 0;
  #outlineDistance = 36;
  /** The hour as of the last step, and for how long the day has stood still since it began. */
  #told = 0;
  #stood = 0;
  #hour = 0;
  readonly #sky = new Vector3();

  constructor(sources: TetSources) {
    this.#sources = sources;
    this.object.name = 'tet';
  }

  /** Whether it is Tết. */
  get on(): boolean {
    return this.#on;
  }

  /** The lion and who goes with it; null out of season. */
  get troupe(): LionTroupe | null {
    return this.#on ? (this.#built?.lion.troupe ?? null) : null;
  }

  /** Whether somebody wraps cakes, whom one can sit down with. */
  get wrapping(): boolean {
    return this.#on && this.#built?.folk.wrapping === true;
  }

  /** Whether nobody thinks of going home yet: they wait for the fireworks. */
  get wakeful(): boolean {
    return this.#on && isDuring(TET_WAKE, this.#sources.clock.time);
  }

  /** What there is to look at in the sky; null while it is dark up there. */
  get spectacle(): Vector3 | null {
    return this.#on && isDuring(FIREWORK_HOURS, this.#hour) ? this.#sky : null;
  }

  set season({ on, year }: TetSeason) {
    this.#on = on;
    if (on) this.#built ??= this.#build(lunarYearName(year));
    this.object.visible = on;
    if (this.#built) this.#built.grounds.up = on;
    if (!on) {
      this.#built?.lion.leave();
      this.#built?.folk.leave();
    }
    this.setOutlineDistance(this.#outlineDistance);
  }

  setDusk(dusk: number): void {
    this.#dusk = dusk;
    this.#built?.grounds.setDusk(dusk);
  }

  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
    this.#built?.lion.setOutlineDistance(distance);
    this.#built?.folk.setOutlineDistance(distance);
  }

  step(dt: number): void {
    if (!this.#on || !this.#built) return;
    const before = this.#hour;
    this.#hour = this.#hourAfter(dt);
    this.#built.lion.step(dt, this.#hour);
    this.#built.folk.step(dt);
    const [from] = FIREWORK_HOURS;
    // Each is heard as it bursts; but not all of them at once, by whoever sleeps through the night.
    if (!this.spectacle || this.#hour - before > LEAP) return;
    for (const firework of this.#built.fireworks.show) {
      const bursts = from + firework.at + FIREWORK.rise;
      if (bursts > before && bursts <= this.#hour) this.#sources.onFirework(firework);
    }
  }

  /** Leaves out what the camera cannot see. Call after it has been placed. */
  cull(alpha: number, time: number, camera: Camera): void {
    if (!this.#on || !this.#built) return;
    this.#built.grounds.cull(time, camera);
    this.#built.lion.cull(alpha, time, camera);
    this.#built.folk.cull(alpha, camera);
    this.#built.fireworks.update(this.#hour);
  }

  dispose(): void {
    this.#built?.grounds.dispose();
    this.#built?.lion.dispose();
    this.#built?.folk.dispose();
    this.#built?.fireworks.dispose();
  }

  #build(year: string): Festivities {
    const { tet, world, hush, onBeat, onJoin } = this.#sources;
    const { parade, sky } = tet.places;
    const grounds = new TetGrounds(tet, year, world);
    const on = (): boolean => this.#on;
    const lion = new LionStage({ route: parade, world, hush, on, onBeat });
    const folk = new TetFolk(tet.places, world, hush, on);
    onJoin([...lion.passersby, ...folk.passersby]);
    const fireworks = new Fireworks(sky);
    const middle = (FIREWORK.low + FIREWORK.high) / 2;
    this.#sky.set((sky.minX + sky.maxX) / 2, middle, (sky.minZ + sky.maxZ) / 2);
    grounds.setDusk(this.#dusk);
    this.object.add(grounds.object, lion.object, folk.object, fireworks.object);
    return { grounds, lion, folk, fireworks };
  }

  /**
   * What time it is, in seconds since sunrise. On an evening of the story the day stands still, but
   * a lion does not stop in the middle of a leap for it: for them it goes on.
   */
  #hourAfter(dt: number): number {
    const { time } = this.#sources.clock;
    if (time === this.#told) this.#stood += dt;
    else if (time < this.#told) this.#stood = 0;
    this.#told = time;
    return time + this.#stood;
  }
}
