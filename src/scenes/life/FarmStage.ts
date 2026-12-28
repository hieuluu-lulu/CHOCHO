import { farmFrom, type FarmLook } from '../../data/farm';
import type { Tool } from '../../game/entities/Player/HandTools';
import { FarmView } from '../../game/entities/Farm/FarmView';
import { Farming } from '../../game/pastimes/Farming';
import type { OnPastime } from '../../game/pastimes/Pastime';
import type { Farm } from '../../game/systems/Farm';
import type { AreaLife } from '../../game/world/AreaLife';
import type { Family } from '../HomeStage';
import type { LifePart } from './LifePart';
import type { Camera, Object3D } from 'three';

type Friend = Family['others'][number];

export interface FarmStageSources {
  readonly place: NonNullable<AreaLife['farm']>;
  readonly farm: Farm;
  readonly household: Family;
  readonly floorAt: (x: number, z: number) => number;
  readonly emit: OnPastime;
}

/**
 * The player's own patches in the fields, in a scene. Among friends they are those of whoever has
 * the first place in the room, as their home is: the others see what grows there.
 */
export class FarmStage implements LifePart {
  readonly pastimes: readonly [Farming];
  readonly #sources: FarmStageSources;
  readonly #view: FarmView;
  /** The host's patches, and the number from which they were read. */
  #theirs: FarmLook = farmFrom(0);
  #theirsOf = 0;

  constructor(sources: FarmStageSources) {
    this.#sources = sources;
    const { place, farm, floorAt, emit } = sources;
    const visiting = (): boolean => this.#host !== null;
    const hosts = {
      get visiting() {
        return visiting();
      },
    };
    this.pastimes = [new Farming(place.patches, farm, hosts, emit)];
    this.#view = new FarmView(place.patches, place.boards, floorAt);
  }

  get object(): Object3D {
    return this.#view.object;
  }

  /** What the player works with at the moment. */
  get tool(): Tool | null {
    return this.pastimes[0].tool;
  }

  get #host(): Friend | null {
    const { seat, others } = this.#sources.household;
    let host: Friend | null = null;
    if (seat === null) return host;
    for (const friend of others) if (friend.seat < (host?.seat ?? seat)) host = friend;
    return host;
  }

  get #look(): FarmLook {
    const host = this.#host;
    if (!host) return this.#sources.farm.look;
    if (host.farm !== this.#theirsOf) {
      this.#theirsOf = host.farm;
      this.#theirs = farmFrom(host.farm);
    }
    return this.#theirs;
  }

  step(): void {
    // What grows there grows by the calendar.
  }

  update(): void {
    this.#view.show(this.#look, this.#host?.name ?? this.#sources.household.name);
  }

  cull(camera: Camera): void {
    this.#view.cull(camera);
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['farm.code'] = this.#sources.farm.code;
    info['farm.visiting'] = this.#host !== null;
  }

  reset(): void {
    // A patch is as it was left.
  }

  dispose(): void {
    this.#view.dispose();
  }
}
