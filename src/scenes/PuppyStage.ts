import { Group, Mesh, MeshToonMaterial, Vector3, type Camera, type Object3D } from 'three';
import {
  PUPPY_COATS,
  PUPPY_DOINGS,
  puppyFrom,
  puppyName,
  type PuppyDoing,
  type PuppyLook,
} from '../data/puppy';
import { createToneRamp } from '../game/entities/celShading';
import {
  createBowlGeometry,
  createMealGeometry,
  createNestGeometry,
} from '../game/entities/Puppy/nestModel';
import { PuppyView } from '../game/entities/Puppy/PuppyView';
import { PuppyWalker, type PuppyOwner } from '../game/entities/Puppy/PuppyWalker';
import type { HomePlaces } from '../game/pastimes/HomePlaces';
import { Litter } from '../game/pastimes/Litter';
import type { OnPastime, Pastime } from '../game/pastimes/Pastime';
import { PuppyPlay, type FriendsPuppy } from '../game/pastimes/PuppyPlay';
import type { CollisionWorld } from '../game/physics/CollisionWorld';
import type { Puppy } from '../game/systems/Puppy';
import type { Counter } from './TradeView';

/** A friend, as far as their puppy is concerned. */
export interface PuppyFriend {
  /** Which puppy they have, as one number, and where it is; see `puppyCode`. */
  readonly puppy: number;
  readonly puppySpot: { readonly x: number; readonly z: number };
  /** What they call it, if that is none of the names on the list; else empty. */
  readonly puppyName: string;
}

export interface PuppySources {
  readonly places: HomePlaces['puppy'];
  readonly world: CollisionWorld;
  readonly puppy: Puppy;
  /** The player, as far as the puppy has to know. */
  readonly owner: PuppyOwner;
  /** Whether the player would see something at a spot. */
  readonly sees: (x: number, z: number) => boolean;
  /** The basket of the player's bicycle as it is drawn; null without one. */
  readonly basket: () => Object3D | null;
  readonly friends: () => readonly PuppyFriend[];
  readonly emit: OnPastime;
}

/** What the others are told of the player's puppy, again and again. */
export interface ToldPuppy {
  code: number;
  x: number;
  y: number;
  z: number;
  facing: number;
  /** What it does: its place in `PUPPY_DOINGS`. */
  doing: number;
}

/** Where each of the litter sits in the basket, and which way it looks from there. */
const LITTER = [
  { x: -0.21, z: -0.2, turn: 0.35 },
  { x: 0.21, z: -0.2, turn: -0.3 },
  { x: -0.22, z: 0.2, turn: 0.15 },
  { x: 0.2, z: 0.21, turn: -0.5 },
] as const;
/** They sit on the straw; the bed's owner alone does so too. */
const ON_STRAW = 0.05;
const STILL = { speed: 0, turnSpeed: 0 } as const;

/**
 * The player's puppy in a scene: the basket in the yard with the litter, from which one is taken
 * in; and that one from then on, wherever it runs, with the bowl that is filled for it at home.
 */
export class PuppyStage {
  readonly pastimes: readonly Pastime[];
  /** For whoever tells the others about it; the same object, written anew. */
  readonly told: ToldPuppy = { code: 0, x: 0, y: 0, z: 0, facing: 0, doing: 0 };
  readonly #sources: PuppySources;
  readonly #object = new Group();
  readonly #tones = createToneRamp();
  readonly #material = new MeshToonMaterial({ vertexColors: true, gradientMap: this.#tones });
  readonly #walker: PuppyWalker;
  readonly #litter: Litter;
  readonly #play: PuppyPlay;
  readonly #view = new PuppyView(this.#tones);
  /** The litter, for as long as nobody has taken one of them. */
  readonly #pups: readonly PuppyView[];
  readonly #nest: Group;
  readonly #meal: Mesh;
  readonly #spot = new Vector3();
  readonly #others: FriendsPuppy[] = [];
  /** Whether there was a puppy at the last step; null before the first one. */
  #here: boolean | null = null;
  #watched: Counter | null = null;
  #time = 0;

  constructor(sources: PuppySources) {
    this.#sources = sources;
    const { places, world, puppy, sees, emit } = sources;
    const { nest, bowl } = places;
    this.#walker = new PuppyWalker(world, nest, sees);
    this.#litter = new Litter(nest, puppy, emit);
    this.#play = new PuppyPlay(places, puppy, this.#walker, () => this.#friends(), emit);
    this.pastimes = [this.#litter, this.#play];
    this.#object.name = 'puppy-stage';
    this.#nest = new Group();
    this.#nest.position.set(nest.x, world.terrainHeight(nest.x, nest.z), nest.z);
    this.#nest.rotation.y = nest.yaw;
    this.#nest.add(this.#piece('nest', createNestGeometry()));
    const dish = this.#piece('bowl', createBowlGeometry());
    dish.position.set(bowl.x, world.terrainHeight(bowl.x, bowl.z), bowl.z);
    this.#meal = this.#piece('meal', createMealGeometry());
    this.#meal.position.copy(dish.position);
    this.#pups = PUPPY_COATS.map(() => new PuppyView(this.#tones));
    this.#object.add(this.#nest, dish, this.#meal, this.#view.object);
    for (const pup of this.#pups) this.#object.add(pup.object);
  }

  get object(): Object3D {
    return this.#object;
  }

  /**
   * Where the player stands who looks at a puppy or plays with it, and which way that is, for the
   * camera; null while they do neither. The same object for as long as they do.
   */
  get watched(): Counter | null {
    return this.#watched;
  }

  /** One simulation step, once the player is where they have got to. */
  step(dt: number): void {
    const { puppy, owner } = this.#sources;
    if (puppy.exists !== this.#here) {
      // It was there when the visit began, or has just been taken out of its basket; or all was
      // erased.
      const taken = this.#here === false;
      this.#here = puppy.exists;
      if (this.#here) this.#walker.appear(owner, puppy.along && !taken);
    }
    if (this.#here) this.#walker.step(dt, owner, puppy.along);
    this.#watch();
    this.#tell();
  }

  /** Poses everything between the last two steps, at a point in simulation time in seconds. */
  update(alpha: number, time: number): void {
    const seconds = Math.max(time - this.#time, 0);
    this.#time = time;
    const { puppy } = this.#sources;
    this.#view.show(this.#here === true ? puppy.look : null);
    if (this.#here) this.#show(alpha, seconds);
    this.#showLitter(seconds);
    this.#meal.visible = this.#here === true && this.#walker.doing === 'eats';
  }

  cull(camera: Camera): void {
    this.#view.cull(camera);
    for (const pup of this.#pups) pup.cull(camera);
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { x, z } = this.#walker.body.position;
    info['puppy.doing'] = this.#here ? this.#walker.doing : '';
    info['puppy.x'] = x;
    info['puppy.z'] = z;
  }

  dispose(): void {
    this.#view.dispose();
    for (const pup of this.#pups) pup.dispose();
    this.#material.dispose();
    this.#tones.dispose();
  }

  #show(alpha: number, seconds: number): void {
    const { body, doing, riding } = this.#walker;
    const { owner, basket } = this.#sources;
    const { position } = owner;
    const look = body.bearingTo(position.x, position.z);
    this.#view.update(doing, body, riding ? 0 : look, seconds);
    const rack = riding && owner.seat === 'basket' ? basket() : null;
    if (rack) {
      this.#view.sitIn(rack);
      return;
    }
    this.#spot.lerpVectors(body.previousPosition, body.position, alpha);
    this.#view.place(this.#spot, body.facingAt(alpha));
  }

  /** The litter sits in its basket and looks up; the one that is looked at cannot sit still. */
  #showLitter(seconds: number): void {
    const { pup: chosen } = this.#litter;
    const { position } = this.#sources.owner;
    this.#pups.forEach((view, index) => {
      const coat = PUPPY_COATS[index] ?? PUPPY_COATS[0];
      const place = LITTER[index] ?? LITTER[0];
      view.show(this.#here ? null : lookOf(coat));
      if (this.#here) return;
      const spot = this.#nest.localToWorld(this.#spot.set(place.x, ON_STRAW, place.z));
      const yaw = this.#nest.rotation.y + place.turn;
      const heading = Math.atan2(spot.x - position.x, spot.z - position.z);
      const doing: PuppyDoing = coat === chosen ? 'happy' : chosen === null ? 'sits' : 'rests';
      const bearing = Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw));
      view.update(doing, STILL, bearing, seconds);
      view.place(spot, yaw);
    });
  }

  #watch(): void {
    if (!this.#litter.active && !this.#play.active) {
      this.#watched = null;
      return;
    }
    if (this.#watched) return;
    const { x, y, z } = this.#sources.owner.position;
    const at = this.#litter.active ? this.#sources.places.nest : this.#walker.body.position;
    this.#watched = { x, z, floor: y, yaw: Math.atan2(x - at.x, z - at.z) };
  }

  #tell(): void {
    const { told } = this;
    const { body, doing } = this.#walker;
    told.code = this.#here ? this.#sources.puppy.code : 0;
    const { x, y, z } = this.#here ? body.position : ORIGIN;
    [told.x, told.y, told.z] = [x, y, z];
    told.facing = this.#here ? body.facing : 0;
    told.doing = this.#here ? PUPPY_DOINGS.indexOf(doing) : 0;
  }

  /** The puppies of friends, by their names. */
  #friends(): readonly FriendsPuppy[] {
    this.#others.length = 0;
    for (const { puppy, puppySpot, puppyName: own } of this.#sources.friends()) {
      const look = puppyFrom(puppy);
      if (look) this.#others.push({ name: own || puppyName(look.name), ...puppySpot });
    }
    return this.#others;
  }

  #piece(name: string, geometry: Mesh['geometry']): Mesh {
    const mesh = new Mesh(geometry, this.#material);
    mesh.name = `puppy-${name}`;
    mesh.receiveShadow = true;
    return mesh;
  }
}

const ORIGIN = new Vector3();
const lookOf = (coat: PuppyLook['coat']): PuppyLook => ({ coat, stage: 0, name: 'khoai' });
