import { MathUtils, Vector3 } from 'three';
import type { TableSight } from '../../game/camera/TableSight';
import {
  craftMoment,
  createCraftMoment,
  turnOf,
  watchedFrom,
  WORKPLACE,
} from '../../game/entities/Fair/craftHands';
import type { CraftWork } from '../../game/pastimes/fair/LanternMaking';

/** From close by, and from a little above. */
const VIEW = { pitch: 0.4, lift: -0.92 } as const;

/** What one sees of a lantern while one makes it: the work, both hands, and who helps across it. */
export class CraftSight {
  readonly #making: CraftWork;
  readonly #middle = new Vector3();
  readonly #moment = createCraftMoment();

  constructor(making: CraftWork) {
    this.#making = making;
  }

  /** The way the lantern looks. */
  get turned(): number {
    const { place, kind } = this.#making;
    return turnOf(place?.yaw ?? 0, kind);
  }

  /** For the camera; null while nobody makes one. */
  get now(): TableSight | null {
    const { place, work, laid } = this.#making;
    if (!place) return null;
    const { x, z, yaw, floor = 0 } = place;
    const { lift } = craftMoment(work, this.#moment);
    // Before the first step it is the one that is held up across the mat.
    const shown = laid === 0 ? 1 : 0;
    const ahead = -WORKPLACE.lantern[2] + MathUtils.lerp(shown * 0.35, 0.16, lift);
    const up = Math.max(lift * 0.32, shown * 0.18);
    const middle = this.#middle.set(
      x - Math.sin(yaw) * ahead,
      floor + up,
      z - Math.cos(yaw) * ahead,
    );
    return { middle, yaw: watchedFrom(yaw), ...VIEW };
  }
}
