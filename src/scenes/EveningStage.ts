import { Group, type Object3D } from 'three';
import type { VillageHour } from '../data/evening';
import { DoorsView } from '../game/entities/Doors/DoorsView';
import type { DayClock } from '../game/systems/DayClock';
import { DoorWatch } from '../game/systems/DoorWatch';
import type { Area } from '../game/world/Area';

interface EveningSources {
  readonly area: Pick<Area, 'world' | 'homeward' | 'homesteads'>;
  readonly clock: DayClock;
  /** Whether something keeps the village up tonight. */
  readonly wakeful: () => boolean;
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/**
 * The evening in a scene: it tells everybody who goes home by themselves what time it is, and has
 * the doors of the village open for whoever gets there.
 */
export class EveningStage {
  readonly doors = new DoorWatch();
  readonly object: Object3D;
  readonly #sources: EveningSources;
  readonly #view: DoorsView | null;
  readonly #hour: Mutable<VillageHour> = { time: 0, wakeful: false };

  constructor(sources: EveningSources) {
    this.#sources = sources;
    const { homeward, world } = sources.area;
    this.#view = homeward
      ? new DoorsView(homeward.door, ({ x, z }) =>
          world.groundHeight(x, z, 0.05, world.terrainHeight(x, z) + SILL),
        )
      : null;
    this.object = this.#view?.object ?? new Group();
  }

  /** What time it is; null where the day stands still. The same object every time. */
  get hour(): VillageHour | null {
    const { area, clock, wakeful } = this.#sources;
    if (area.homesteads.length === 0) return null;
    this.#hour.time = clock.time;
    this.#hour.wakeful = wakeful();
    return this.#hour;
  }

  step(dt: number): void {
    this.doors.update(dt);
  }

  /** `slumber` is how many of the lamps behind the windows are out. */
  update(dusk: number, slumber: number): void {
    this.#view?.update(this.doors.doors, dusk, slumber);
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['doors.open'] = this.doors.count;
  }
}

/** The sill of a door lies no higher than this above the land. */
const SILL = 0.6;
