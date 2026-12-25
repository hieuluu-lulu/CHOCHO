import { Color, type Object3D } from 'three';
import type { OutfitId } from '../data/outfits';
import { HomeView, type Sleeper } from '../game/entities/Home/HomeView';
import { isInside, type HomePlaces } from '../game/pastimes/HomePlaces';
import type { OnPastime, Pastime } from '../game/pastimes/Pastime';
import { Sleep, type Household } from '../game/pastimes/Sleep';
import { Wardrobe } from '../game/pastimes/Wardrobe';
import type { CollisionWorld, Point3 } from '../game/physics/CollisionWorld';
import type { ProgressSystem } from '../game/systems/ProgressSystem';
import type { OpenHouse } from '../game/world/OpenHouse';

/** A friend in the room, as far as the house has to do with them. */
interface Guest extends Sleeper {
  readonly asleep: boolean;
}

/** Everybody who lives through the same day, with what they put down beside the bed. */
export interface Family extends Household {
  /** How many sandals the player has on. */
  readonly sandals: number;
  readonly others: readonly Guest[];
}

export interface HomeSources {
  readonly places: HomePlaces;
  readonly house: OpenHouse | null;
  readonly world: CollisionWorld;
  readonly progress: ProgressSystem;
  readonly household: Family;
  readonly emit: OnPastime;
}

const NO_LAMP = new Color(1, 1, 1);

/**
 * The player's home in a scene: the house that opens for whoever goes in, the bed, the wardrobe,
 * and the shelf on which everything stands that they have found.
 */
export class HomeStage {
  readonly pastimes: readonly Pastime[];
  readonly #sources: HomeSources;
  readonly #sleep: Sleep;
  readonly #view: HomeView;
  /** The player as one of those who sleep here. */
  readonly #self: { seat: number; sandals: number; outfit: OutfitId };
  readonly #sleepers: Sleeper[] = [];
  #time = 0;

  constructor(sources: HomeSources) {
    const { places, progress, household, emit } = sources;
    this.#sources = sources;
    this.#sleep = new Sleep(places, progress.clock, household, emit);
    this.pastimes = [this.#sleep, new Wardrobe(places, progress, emit)];
    this.#view = new HomeView(places);
    this.#self = { seat: 0, sandals: 0, outfit: progress.outfit };
  }

  get object(): Object3D {
    return this.#view.object;
  }

  /** Whether the player lies in bed. */
  get asleep(): boolean {
    return this.#sleep.asleep;
  }

  /** The way the house looks that the player lies at, for the camera; null while they are up. */
  get facing(): number | null {
    return this.#sleep.facing;
  }

  /** The player is here now: once inside, roof and walls are out of their way. */
  enter(player: Point3): void {
    const { places, house, world } = this.#sources;
    const inside = isInside(places, player);
    world.indoors = inside;
    if (house) house.entered = inside;
  }

  /** What the colours of somebody who stands there are multiplied by: the lamp, or nothing. */
  readonly lightAt = (spot: Point3): Color => {
    const { places, house } = this.#sources;
    return house && isInside(places, spot) ? house.lamp : NO_LAMP;
  };

  /** Shows it as it is at a point in simulation time, in seconds. */
  update(time: number): void {
    const { progress, household, house } = this.#sources;
    const seconds = Math.max(time - this.#time, 0);
    this.#time = time;
    this.#view.stock((id) => progress.hasKeepsake(id));
    this.#sleepers.length = 0;
    if (this.#sleep.active) {
      this.#self.seat = household.seat ?? 0;
      this.#self.sandals = household.sandals;
      this.#self.outfit = progress.outfit;
      this.#sleepers.push(this.#self);
    }
    for (const guest of household.others) if (guest.asleep) this.#sleepers.push(guest);
    this.#view.update(seconds, this.#sleepers);
    this.#view.setLight(house?.lamp ?? NO_LAMP);
  }

  dispose(): void {
    this.#view.dispose();
  }
}
