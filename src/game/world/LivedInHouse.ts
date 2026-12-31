import { Group, type Object3D } from 'three';
import type { Obstacle } from '../physics/Obstacle';
import type { Backyard } from './Backyard';
import type { Homestead, HomePlan, Tenant } from './Homestead';
import type { NightLights } from './night/NightLights';
import type { OpenHouse } from './OpenHouse';

/** What stands there of a home, for `LivedInHouse` to open and to shut. */
export interface HouseParts {
  readonly house: OpenHouse;
  /** What is behind it, whoever lives there. */
  readonly backyard: Backyard;
  /** The lamps at its door and behind its windows. */
  readonly lights: NightLights;
  /** Doors and blinds while nobody lives there. */
  readonly shut: Object3D;
  /** The same as something solid. */
  readonly locks: readonly Obstacle[];
  readonly body: Obstacle;
}

/**
 * A home of one of the players, in the world: while somebody lives there its door stands open and
 * a lamp burns at night, and that of the player themselves is left on; else it is shut and dark.
 */
export class LivedInHouse implements Homestead {
  readonly id: Homestead['id'];
  readonly places: Homestead['places'];
  readonly meal: Homestead['meal'];
  readonly family: Homestead['family'];
  readonly house: OpenHouse;
  readonly body: Obstacle;
  readonly object = new Group();
  readonly #parts: HouseParts;
  #tenant: Tenant;
  #slumber = 0;

  constructor(plan: HomePlan, parts: HouseParts, tenant: Tenant) {
    [this.id, this.places, this.meal, this.family] = [plan.id, plan.places, plan.meal, plan.family];
    [this.house, this.body, this.#parts] = [parts.house, parts.body, parts];
    this.object.name = `homestead-${plan.id}`;
    const { house, backyard, shut, lights } = parts;
    this.object.add(house.object, backyard.object, shut, lights.object);
    this.#tenant = tenant;
    this.#open();
  }

  get tenant(): Tenant {
    return this.#tenant;
  }

  settle(tenant: Tenant): void {
    if (tenant === this.#tenant) return;
    this.#tenant = tenant;
    this.#open();
  }

  setDusk(dusk: number): void {
    this.house.setDusk(dusk);
  }

  /** The lamps are also lit when a storm makes it dark. */
  light(dusk: number): void {
    this.#parts.lights.setDusk(dusk);
  }

  /** Everybody goes to bed, 0 to 1; in the player's own house the lamp is left on for them. */
  setSlumber(share: number): void {
    this.#slumber = share;
    const out = this.#tenant === 'player' ? 0 : share;
    this.house.setSlumber(out);
    this.#parts.lights.putOut(out);
  }

  pose(x: number, z: number, viewDistance: number): void {
    this.house.pose(x, z, viewDistance);
    this.#parts.backyard.pose(x, z, viewDistance);
    const { visible } = this.house.object;
    this.#parts.shut.visible = visible && this.#tenant === 'nobody';
    if (!visible || this.#tenant === 'nobody') this.#parts.lights.object.visible = false;
    else this.#parts.lights.show();
  }

  #open(): void {
    const lived = this.#tenant !== 'nobody';
    this.house.open = lived;
    for (const lock of this.#parts.locks) lock.stands = !lived;
    this.#parts.shut.visible = !lived;
    if (!lived) this.body.stands = false;
    this.setSlumber(this.#slumber);
  }
}
