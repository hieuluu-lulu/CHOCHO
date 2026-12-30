import { Group, type Camera, type Color, type Object3D, type Vector3 } from 'three';
import { furnishedCode, furnishedFrom, type Furnished } from '../data/furnishings';
import { gardenCode, gardenFrom } from '../data/garden';
import type { VillageHour } from '../data/evening';
import type { OutfitId } from '../data/outfits';
import { VISIT_CONFIG } from '../data/visit';
import type { Word } from '../data/words';
import { createToneRamp } from '../game/entities/celShading';
import type { Sleeper } from '../game/entities/Home/HomeView';
import { NameBoard } from '../game/entities/Home/NameBoard';
import { NestView } from '../game/entities/Puppy/NestView';
import type { Villager } from '../game/entities/Villager/Villager';
import { Furnish } from '../game/pastimes/Furnish';
import { Gardening } from '../game/pastimes/Gardening';
import type { Fellow } from '../game/pastimes/mandarin/Mandarin';
import type { OnPastime, Pastime, Performer } from '../game/pastimes/Pastime';
import { Sleep, type Household } from '../game/pastimes/Sleep';
import { Visiting, type Host } from '../game/pastimes/Visiting';
import { Wardrobe } from '../game/pastimes/Wardrobe';
import type { CollisionWorld } from '../game/physics/CollisionWorld';
import type { Hush } from '../game/systems/Hush';
import type { ProgressSystem } from '../game/systems/ProgressSystem';
import type { Residence } from '../game/systems/Residence';
import { livesApart } from '../game/systems/tenancy';
import type { Homestead, Tenant } from '../game/world/Homestead';
import { disposeObject3D } from '../utils/disposeObject3D';
import { Dwelling, type DwellingLook } from './home/Dwelling';
import { HostStage, type HostChild } from './home/HostStage';
import type { PuppyFriend } from './PuppyStage';

/** A friend in the room, as far as the house has to do with them, their puppy, and a game. */
interface Guest extends Sleeper, PuppyFriend, Fellow, HostChild {
  readonly asleep: boolean;
  /** How they have furnished their own home, as one number; see `furnishedCode`. */
  readonly home: number;
  /** And how the beds in their own yard look; see `gardenCode`. */
  readonly garden: number;
}

/** Everybody who lives through the same day, with what they put down beside the bed. */
export interface Family extends Household {
  /** The player's place in the room; null for whoever plays alone, or among strangers. */
  readonly seat: number | null;
  /** What the player is called; empty while nobody has asked. */
  readonly name: string;
  /** How many sandals the player has on. */
  readonly sandals: number;
  readonly others: readonly Guest[];
  /** Everybody else in the room, also those in a menu: they live here all the same. */
  readonly friends: readonly Guest[];
}

export interface HomeSources {
  /** Where the player lives. */
  readonly residence: Residence;
  readonly world: CollisionWorld;
  readonly progress: ProgressSystem;
  readonly household: Family;
  readonly hush: Hush;
  readonly hour: () => VillageHour | null;
  readonly player: { readonly position: Vector3 };
  /** Somebody says something to the player in passing. */
  readonly say: (word: Word, seconds: number) => void;
  readonly emit: OnPastime;
}

/** A friend at home: their things, their parents, and the basket of their puppy. */
interface Neighbour {
  guest: Guest;
  readonly dwelling: Dwelling;
  readonly hosts: HostStage;
  readonly nest: NestView;
  readonly look: Mutable<DwellingLook>;
  /** The numbers from which their taste and their garden were read. */
  home: number;
  garden: number;
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/** What stands on the board of a house that nobody lives in. Signs are Vietnamese everywhere. */
const TO_LET = (): readonly [string, string] => ['Nhà để dành', 'cho bạn'];
const NONE: readonly Homestead[] = [];
/** So near a home the puppies in its yard are made out. */
const NEST_SEEN = 26;

/**
 * Everybody's home in a scene. The player's own is where they sleep, dress, furnish and sow; those
 * of their friends show how these live, and have their parents in them, who receive a guest; and
 * those in which nobody lives are shut, and say so.
 */
export class HomeStage {
  readonly pastimes: readonly Pastime[];
  readonly #sources: HomeSources;
  readonly #sleep: Sleep;
  readonly #furnish: Furnish;
  readonly #gardening: Gardening;
  readonly #object = new Group();
  readonly #tones = createToneRamp();
  #dwelling: Dwelling;
  readonly #look: Mutable<DwellingLook>;
  /** The friends' homes, by which of the houses it is. */
  readonly #neighbours = new Map<number, Neighbour>();
  /** Boards at the gates of the houses in which nobody lives, and which those are. */
  #empty: NameBoard | null = null;
  #vacant = '';
  /** For whom the houses were last given out: those in the room, and the one of the player. */
  #settledFor: { friends: readonly Guest[]; mine: number } | null = null;
  /** Friends of the story, who have their name at their own gate. */
  readonly #villagers: readonly NameBoard[];
  /** The player as whoever sleeps here. */
  readonly #self: { sandals: number; outfit: OutfitId };
  /** How the house is furnished now, and from what that was worked out. */
  #furnishedOf: { base: Furnished; spot: string | null; shown: string | null } | null = null;
  readonly #hosts: Host[] = [];
  readonly #sleepers: Villager[] = [];
  /** Whether the player has just had a look at a house that nobody lives in. */
  #looked = false;
  #time = 0;
  #outline = 60;

  constructor(sources: HomeSources) {
    const { residence, progress, household, world, emit } = sources;
    const { places } = residence;
    this.#sources = sources;
    this.#sleep = new Sleep(places, progress.clock, household, emit);
    this.#furnish = new Furnish(places, progress.furnishings, progress.purse, emit);
    this.#gardening = new Gardening(places.garden.beds, progress.garden, progress.purse, emit);
    this.pastimes = [
      this.#sleep,
      new Wardrobe(places, progress, emit),
      this.#furnish,
      this.#gardening,
      new Visiting(() => this.#hosts, emit),
    ];
    this.#dwelling = new Dwelling(residence.homestead, world);
    this.#villagers = places.neighbours.map(({ name, boards }) => {
      const board = new NameBoard(boards);
      board.show(name);
      return board;
    });
    this.#object.name = 'home-stage';
    this.#object.add(this.#dwelling.object);
    this.#object.add(...this.#villagers.map(({ object }) => object));
    this.#self = { sandals: 0, outfit: progress.outfit };
    this.#look = {
      ...{ name: household.name, furnished: progress.furnishings.placed, tried: null },
      ...{ garden: progress.garden.look, bed: null, seed: null, sleeper: null },
      has: (id) => progress.hasKeepsake(id),
    };
    this.settle();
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

  /** The parents of friends, for whoever knows who sleeps where. */
  get sleepers(): readonly Villager[] {
    return this.#sleepers;
  }

  /** The player gets up, wherever in the house they lie: they are about to move out of it. */
  clear(player: Performer): void {
    if (!this.#sleep.active) return;
    this.#sleep.getUp(player);
    this.#sources.progress.clock.halt();
  }

  /**
   * Has everybody live where they do from now on: whoever has come to the room moves in, and the
   * house of whoever has left it is shut. Returns the houses that have just been shut.
   */
  settle(): readonly Homestead[] {
    const { residence, household, world } = this.#sources;
    const { homesteads, homestead: own, index: mine } = residence;
    const { friends } = household;
    if (this.#settledFor?.friends === friends && this.#settledFor.mine === mine) return NONE;
    this.#settledFor = { friends, mine };
    if (this.#dwelling.homestead !== own) {
      this.#dwelling.dispose();
      this.#dwelling = new Dwelling(own, world);
      this.#object.add(this.#dwelling.object);
    }
    const shut: Homestead[] = [];
    let vacant = '';
    homesteads.forEach((homestead, index) => {
      const guest =
        index === mine
          ? undefined
          : friends.find(({ seat }) => seat === index && !livesApart(seat, homesteads.length));
      this.#house(index, homestead, guest ?? null);
      const tenant: Tenant = index === mine ? 'player' : guest ? 'friend' : 'nobody';
      if (tenant === 'nobody') vacant += String(index);
      if (tenant === homestead.tenant) return;
      if (tenant === 'nobody') shut.push(homestead);
      homestead.settle(tenant);
    });
    if (vacant !== this.#vacant) this.#putUpBoards(vacant);
    return shut;
  }

  /** One step in all the houses in which somebody else lives, or nobody. */
  step(dt: number): void {
    const { hush } = this.#sources;
    this.#hosts.length = 0;
    this.#sleepers.length = 0;
    for (const { guest, hosts } of this.#neighbours.values()) {
      hosts.step(dt, guest, hush.clap);
      this.#hosts.push(...hosts.hosts);
      this.#sleepers.push(...hosts.sleepers);
    }
    this.#lookAtDoors();
  }

  /** Shows it as it is at a point in simulation time, in seconds, `alpha` between two steps. */
  update(alpha: number, time: number): void {
    const { progress, household, player } = this.#sources;
    const seconds = Math.max(time - this.#time, 0);
    this.#time = time;
    const look = this.#look;
    if (this.#sleep.active) {
      this.#self.sandals = household.sandals;
      this.#self.outfit = progress.outfit;
    }
    look.name = household.name;
    look.sleeper = this.#sleep.active ? this.#self : null;
    this.#furnishNow();
    look.garden = progress.garden.look;
    look.bed = this.#gardening.bed;
    look.seed = this.#gardening.seed;
    this.#dwelling.update(time, look);
    for (const neighbour of this.#neighbours.values()) {
      const { guest, dwelling, hosts, nest } = neighbour;
      dwelling.update(time, this.#lookOf(neighbour));
      hosts.interpolate(alpha);
      const { position } = player;
      const { x, z } = dwelling.homestead.places.puppy.nest;
      nest.object.visible = Math.hypot(position.x - x, position.z - z) < NEST_SEEN;
      const litter = guest.puppy === 0;
      if (nest.object.visible)
        nest.show({ litter, chosen: null, filled: false }, position, seconds);
    }
  }

  /** Lights whoever is in one of the houses by its lamp. Call after `update`. */
  shine(lightAt: (spot: Vector3) => Color): void {
    for (const { hosts } of this.#neighbours.values()) hosts.shine(lightAt);
  }

  cull(camera: Camera): void {
    this.#dwelling.cull(camera);
    for (const { dwelling, hosts, nest } of this.#neighbours.values()) {
      dwelling.cull(camera);
      hosts.cull(camera);
      if (nest.object.visible) nest.cull(camera);
    }
  }

  setOutlineDistance(distance: number): void {
    this.#outline = distance;
    for (const { hosts } of this.#neighbours.values()) hosts.setOutlineDistance(distance);
  }

  /** Values for the debug panel. */
  describe(info: Record<string, number | string | boolean>): void {
    const { residence } = this.#sources;
    info['home.shown'] = furnishedCode(this.#look.furnished);
    info['home.house'] = residence.homestead.id;
    info['home.name'] = this.#dwelling.name ?? '';
    info['home.friends'] = [...this.#neighbours.values()]
      .map(({ dwelling }) => `${dwelling.homestead.id}:${dwelling.name ?? ''}`)
      .join(',');
    info['garden.shown'] = gardenCode(this.#look.garden);
    for (const { hosts, dwelling, look } of this.#neighbours.values()) {
      hosts.describe(info);
      const { id } = dwelling.homestead;
      info[`${id}.furnished`] = furnishedCode(look.furnished);
      info[`${id}.garden`] = gardenCode(look.garden);
    }
  }

  dispose(): void {
    this.#dwelling.dispose();
    for (const index of [...this.#neighbours.keys()]) this.#leave(index);
    this.#empty?.dispose();
    for (const board of this.#villagers) board.dispose();
    this.#tones.dispose();
  }

  /** Has a friend live in one of the houses, or nobody. */
  #house(index: number, homestead: Homestead, guest: Guest | null): void {
    const before = this.#neighbours.get(index);
    if (before && guest) before.guest = guest;
    if (before && !guest) this.#leave(index);
    if (before || !guest) return;
    const { world, hush, hour, player, say } = this.#sources;
    const nest = new NestView(this.#tones);
    nest.setDown(homestead.places.puppy, (x, z) => world.terrainHeight(x, z));
    const hosts = new HostStage({
      ...{ homestead, index, hush, hour, say, tones: this.#tones, guest: player.position },
    });
    hosts.setOutlineDistance(this.#outline);
    const dwelling = new Dwelling(homestead, world);
    this.#object.add(dwelling.object, hosts.object, nest.object);
    this.#neighbours.set(index, {
      ...{ guest, dwelling, hosts, nest, home: 0, garden: 0 },
      look: {
        ...{ name: guest.name, furnished: furnishedFrom(0), tried: null },
        ...{ garden: gardenFrom(0), bed: null, seed: null, sleeper: null, has: null },
      },
    });
  }

  #leave(index: number): void {
    const neighbour = this.#neighbours.get(index);
    if (!neighbour) return;
    this.#neighbours.delete(index);
    const { dwelling, hosts, nest } = neighbour;
    dwelling.dispose();
    hosts.dispose();
    nest.dispose();
    disposeObject3D(nest.object);
    nest.object.removeFromParent();
  }

  /** How a friend lives, by what their own window tells. */
  #lookOf(neighbour: Neighbour): DwellingLook {
    const { guest, look } = neighbour;
    look.name = guest.name;
    look.sleeper = guest.asleep ? guest : null;
    if (guest.home !== neighbour.home) look.furnished = furnishedFrom(guest.home);
    if (guest.garden !== neighbour.garden) look.garden = gardenFrom(guest.garden);
    [neighbour.home, neighbour.garden] = [guest.home, guest.garden];
    return look;
  }

  /** What stands at each spot: the player's choice, with what they are trying out just now. */
  #furnishNow(): void {
    const base = this.#sources.progress.furnishings.placed;
    const { spot, shown, forSale } = this.#furnish;
    this.#look.tried = forSale ? spot : null;
    const before = this.#furnishedOf;
    if (before?.base === base && before.spot === spot && before.shown === shown) return;
    this.#look.furnished = spot === null ? base : { ...base, [spot]: shown };
    this.#furnishedOf = { base, spot, shown };
  }

  /** One board at the gates of every house in `vacant`, by their places. */
  #putUpBoards(vacant: string): void {
    this.#vacant = vacant;
    this.#empty?.dispose();
    this.#empty?.object.removeFromParent();
    this.#empty = null;
    const { homesteads } = this.#sources.residence;
    const places = homesteads.flatMap(({ places: { nameBoards } }, index) =>
      vacant.includes(String(index)) ? nameBoards : [],
    );
    if (places.length === 0) return;
    this.#empty = new NameBoard(places, TO_LET);
    this.#empty.show('');
    this.#object.add(this.#empty.object);
  }

  /** Whoever stands before the door of a house that nobody lives in sees why it is shut. */
  #lookAtDoors(): void {
    const { residence, player, say } = this.#sources;
    const { x, z } = player.position;
    const near = residence.homesteads.some(({ tenant, family }) => {
      const door = family.homes[0]?.within?.way[0];
      if (tenant !== 'nobody' || !door) return false;
      return Math.hypot(door.x - x, door.z - z) < VISIT_CONFIG.door;
    });
    if (near && !this.#looked)
      say({ who: 'self', line: 'vacant', tone: 'note' }, VISIT_CONFIG.thinks);
    this.#looked = near;
  }
}
