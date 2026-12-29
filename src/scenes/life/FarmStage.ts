import type { Tool } from '../../game/entities/Player/HandTools';
import { FarmView } from '../../game/entities/Farm/FarmView';
import { Farming } from '../../game/pastimes/Farming';
import type { OnPastime } from '../../game/pastimes/Pastime';
import type { Farm } from '../../game/systems/Farm';
import type { AreaLife } from '../../game/world/AreaLife';
import type { Family } from '../HomeStage';
import type { LifePart } from './LifePart';
import type { Camera, Object3D } from 'three';

export interface FarmStageSources {
  readonly place: NonNullable<AreaLife['farm']>;
  readonly farm: Farm;
  readonly household: Pick<Family, 'name'>;
  readonly floorAt: (x: number, z: number) => number;
  readonly emit: OnPastime;
}

/**
 * The player's own patches in the fields, in a scene. Everybody has them for themselves, also among
 * friends: whoever comes there sees what they have sown, and their own name on the board.
 */
export class FarmStage implements LifePart {
  readonly pastimes: readonly [Farming];
  readonly #sources: FarmStageSources;
  readonly #view: FarmView;

  constructor(sources: FarmStageSources) {
    this.#sources = sources;
    const { place, farm, floorAt, emit } = sources;
    this.pastimes = [new Farming(place.patches, farm, emit)];
    this.#view = new FarmView(place.patches, place.boards, floorAt);
  }

  get object(): Object3D {
    return this.#view.object;
  }

  /** What the player works with at the moment. */
  get tool(): Tool | null {
    return this.pastimes[0].tool;
  }

  step(): void {
    // What grows there grows by the calendar.
  }

  update(): void {
    const { farm, household } = this.#sources;
    this.#view.show(farm.look, household.name);
  }

  cull(camera: Camera): void {
    this.#view.cull(camera);
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['farm.code'] = this.#sources.farm.code;
  }

  reset(): void {
    // A patch is as it was left.
  }

  dispose(): void {
    this.#view.dispose();
  }
}
