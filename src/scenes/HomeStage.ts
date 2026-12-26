import { Color, Group, type Object3D } from 'three';
import { furnishedCode, furnishedFrom, type Furnished } from '../data/furnishings';
import { gardenCode, gardenFrom, type GardenLook } from '../data/garden';
import type { OutfitId } from '../data/outfits';
import { GardenView } from '../game/entities/Garden/GardenView';
import { HomeView, type Sleeper } from '../game/entities/Home/HomeView';
import { NameBoard } from '../game/entities/Home/NameBoard';
import { Furnish } from '../game/pastimes/Furnish';
import { Gardening } from '../game/pastimes/Gardening';
import { isInside, type HomePlaces } from '../game/pastimes/HomePlaces';
import type { OnPastime, Pastime } from '../game/pastimes/Pastime';
import { Sleep, type Household } from '../game/pastimes/Sleep';
import { Wardrobe } from '../game/pastimes/Wardrobe';
import type { CollisionWorld, Point3 } from '../game/physics/CollisionWorld';
import type { ProgressSystem } from '../game/systems/ProgressSystem';
import type { Fellow } from '../game/pastimes/mandarin/Mandarin';
import type { OpenHouse } from '../game/world/OpenHouse';
import type { PuppyFriend } from './PuppyStage';

/** A friend in the room, as far as the house has to do with them, their puppy, and a game. */
interface Guest extends Sleeper, PuppyFriend, Fellow {
  readonly asleep: boolean;
  /** How they have furnished their own home, as one number; see `furnishedCode`. */
  readonly home: number;
  /** And how the beds in their own yard look; see `gardenCode`. */
  readonly garden: number;
}

/** Everybody who lives through the same day, with what they put down beside the bed. */
export interface Family extends Household {
  /** What the player is called; empty while nobody has asked. */
  readonly name: string;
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
 * the shelf on which everything stands that they have found, and the vegetable beds in the yard.
 */
export class HomeStage {
  readonly pastimes: readonly Pastime[];
  readonly #sources: HomeSources;
  readonly #sleep: Sleep;
  readonly #furnish: Furnish;
  readonly #gardening: Gardening;
  readonly #object = new Group();
  readonly #view: HomeView;
  readonly #garden: GardenView;
  readonly #boards: NameBoard;
  /** The player as one of those who sleep here. */
  readonly #self: { seat: number; sandals: number; outfit: OutfitId };
  readonly #sleepers: Sleeper[] = [];
  /** How the house is furnished now, and from what that was worked out. */
  #look: Furnished = furnishedFrom(0);
  #lookOf: { base: Furnished | number; spot: string | null; shown: string | null } | null = null;
  /** The beds as a host has them, and the number from which that was read. */
  #beds: GardenLook = gardenFrom(0);
  #bedsOf = 0;
  #time = 0;

  constructor(sources: HomeSources) {
    const { places, progress, household, world, emit } = sources;
    this.#sources = sources;
    this.#sleep = new Sleep(places, progress.clock, household, emit);
    const visiting = (): boolean => this.#host !== null;
    const hosts = {
      get visiting() {
        return visiting();
      },
    };
    this.#furnish = new Furnish(places, progress.furnishings, progress.purse, hosts, emit);
    const { beds, yaw } = places.garden;
    this.#gardening = new Gardening(beds, progress.garden, progress.purse, hosts, emit);
    this.pastimes = [
      this.#sleep,
      new Wardrobe(places, progress, emit),
      this.#furnish,
      this.#gardening,
    ];
    this.#view = new HomeView(places);
    this.#garden = new GardenView(
      beds.map(({ x, z }) => ({ x, y: world.terrainHeight(x, z), z, yaw })),
    );
    this.#boards = new NameBoard(places.nameBoards);
    this.#object.name = 'home-stage';
    this.#object.add(this.#view.object, this.#garden.object, this.#boards.object);
    this.#self = { seat: 0, sandals: 0, outfit: progress.outfit };
  }

  get object(): Object3D {
    return this.#object;
  }

  /** Whether the player lies in bed. */
  get asleep(): boolean {
    return this.#sleep.asleep;
  }

  /** The way the house looks that the player lies at, for the camera; null while they are up. */
  get facing(): number | null {
    return this.#sleep.facing;
  }

  /**
   * Whose home it is, as long as friends are about: that of whoever has the first place in the
   * room. Null when that is the player, who then has it their own way.
   */
  get #host(): Guest | null {
    const { seat, others } = this.#sources.household;
    let host: Guest | null = null;
    if (seat === null) return host;
    for (const guest of others) if (guest.seat < (host?.seat ?? seat)) host = guest;
    return host;
  }

  /** What stands at each spot: the host's choice, with what the player is trying out just now. */
  get #furnished(): Furnished {
    const base = this.#host?.home ?? this.#sources.progress.furnishings.placed;
    const { spot, shown } = this.#furnish;
    const before = this.#lookOf;
    if (before?.base === base && before.spot === spot && before.shown === shown) return this.#look;
    const settled = typeof base === 'number' ? furnishedFrom(base) : base;
    this.#look = spot === null ? settled : { ...settled, [spot]: shown };
    this.#lookOf = { base, spot, shown };
    return this.#look;
  }

  /** How the beds in the yard look: those of the host, among friends. */
  get #grown(): GardenLook {
    const host = this.#host;
    if (!host) return this.#sources.progress.garden.look;
    if (host.garden !== this.#bedsOf) {
      this.#bedsOf = host.garden;
      this.#beds = gardenFrom(host.garden);
    }
    return this.#beds;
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
    this.#view.furnish(this.#furnished, this.#furnish.forSale ? this.#furnish.spot : null, time);
    this.#view.setLight(house?.lamp ?? NO_LAMP);
    this.#garden.show(this.#grown, this.#gardening.bed, this.#gardening.seed, time);
    this.#boards.show(this.#host?.name ?? household.name);
  }

  /** Values for the debug panel. */
  describe(info: Record<string, number | string | boolean>): void {
    info['home.shown'] = furnishedCode(this.#furnished);
    info['home.visiting'] = this.#host !== null;
    info['home.name'] = this.#boards.name ?? '';
    info['garden.shown'] = gardenCode(this.#grown);
  }

  dispose(): void {
    this.#view.dispose();
    this.#garden.dispose();
    this.#boards.dispose();
  }
}
