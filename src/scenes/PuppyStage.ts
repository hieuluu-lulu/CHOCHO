import { Group, Vector3, type Camera, type Object3D } from 'three';
import { PUPPY_DOINGS, puppyFrom, puppyName } from '../data/puppy';
import { createToneRamp } from '../game/entities/celShading';
import { NestView } from '../game/entities/Puppy/NestView';
import { PuppyView } from '../game/entities/Puppy/PuppyView';
import { PuppyWalker, type PuppyOwner } from '../game/entities/Puppy/PuppyWalker';
import type { Spot } from '../game/navigation/Spot';
import type { HomePlaces } from '../game/pastimes/HomePlaces';
import { Litter } from '../game/pastimes/Litter';
import type { OnPastime, Pastime } from '../game/pastimes/Pastime';
import { PuppyPlay, type FriendsPuppy } from '../game/pastimes/PuppyPlay';
import type { CollisionWorld } from '../game/physics/CollisionWorld';
import type { Puppy } from '../game/systems/Puppy';
import type { Pet } from './photo/Sitters';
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
  /** It may come to say something else, once the player has `moved`. */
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

/** It takes a moment to come and sit down. */
const PATIENCE = 0.5;
/** It barks at whoever has fallen into a ditch: so often, for so long, from no farther than this. */
const BARKS = { every: 1.1, lasts: 0.6, near: 6 } as const;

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
  readonly #walker: PuppyWalker;
  readonly #litter: Litter;
  readonly #play: PuppyPlay;
  readonly #view = new PuppyView(this.#tones);
  readonly #nest = new NestView(this.#tones);
  readonly #spot = new Vector3();
  readonly #others: FriendsPuppy[] = [];
  /** Whether there was a puppy at the last step; null before the first one. */
  #here: boolean | null = null;
  #watched: Counter | null = null;
  /** For how much longer it looks into a lens, and where that is. */
  #posing = 0;
  #look: Spot | null = null;
  #time = 0;
  #sinceBark = 0;

  constructor(sources: PuppySources) {
    this.#sources = sources;
    const { places, world, puppy, sees, emit } = sources;
    const { nest } = places;
    this.#walker = new PuppyWalker(world, nest, sees);
    this.#litter = new Litter(nest, puppy, emit);
    this.#play = new PuppyPlay(places, puppy, this.#walker, () => this.#friends(), emit);
    this.pastimes = [this.#litter, this.#play];
    this.#object.name = 'puppy-stage';
    this.#setDown();
    this.#object.add(this.#nest.object, this.#view.object);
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

  /** For whoever takes a picture: where it is, if it is about, and to have it sit down for it. */
  readonly pet: Pet = {
    spot: () => (this.#isAbout ? this.#walker.body.position : null),
    sit: (spot, look, seconds) => {
      if (!this.#isAbout || this.#walker.busy || this.#play.active) return;
      // Not with its nose in the air, as when it sits at the feet of whoever it looks up to.
      this.#walker.goAndDo(spot, 'rests', seconds, look);
      this.#posing = seconds + PATIENCE;
      this.#look = look;
    },
  };

  get #isAbout(): boolean {
    return this.#here === true && this.#sources.puppy.along && !this.#walker.riding;
  }

  /** The player lives somewhere else: basket and bowl come along, and whoever waited at home. */
  moved(): void {
    this.#setDown();
    if (this.#here === true && !this.#sources.puppy.along)
      this.#walker.appear(this.#sources.owner, false);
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
    this.#posing = Math.max(this.#posing - dt, 0);
    this.#bark(dt);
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
    this.#nest.show(
      {
        litter: this.#here !== true,
        chosen: this.#litter.pup,
        filled: this.#here === true && this.#walker.doing === 'eats',
      },
      this.#sources.owner.position,
      seconds,
    );
  }

  /** Whoever it belongs to sits in a ditch: come out of there! */
  #bark(dt: number): void {
    const { owner, puppy, emit } = this.#sources;
    const { body, busy } = this.#walker;
    this.#sinceBark += dt;
    if (owner.tumbled !== true || !this.#here || !puppy.along || busy) return;
    if (this.#sinceBark < BARKS.every) return;
    const { x, z } = owner.position;
    if (Math.hypot(body.position.x - x, body.position.z - z) > BARKS.near) return;
    this.#sinceBark = 0;
    this.#walker.perform('speaks', BARKS.lasts);
    emit('yip', 'puppy');
  }

  cull(camera: Camera): void {
    this.#view.cull(camera);
    this.#nest.cull(camera);
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { x, z } = this.#walker.body.position;
    info['puppy.doing'] = this.#here ? this.#walker.doing : '';
    info['puppy.x'] = x;
    info['puppy.z'] = z;
  }

  dispose(): void {
    this.#view.dispose();
    this.#nest.dispose();
    this.#tones.dispose();
  }

  /** The basket and the bowl stand where the home has a place for them. */
  #setDown(): void {
    const { places, world } = this.#sources;
    this.#nest.setDown(places, (x, z) => world.terrainHeight(x, z));
  }

  #show(alpha: number, seconds: number): void {
    const { body, doing, riding } = this.#walker;
    const { owner, basket } = this.#sources;
    const at = (this.#posing > 0 ? this.#look : null) ?? owner.position;
    const look = body.bearingTo(at.x, at.z);
    this.#view.update(doing, body, riding ? 0 : look, seconds);
    const rack = riding && owner.seat === 'basket' ? basket() : null;
    if (rack) {
      this.#view.sitIn(rack);
      return;
    }
    this.#spot.lerpVectors(body.previousPosition, body.position, alpha);
    this.#view.place(this.#spot, body.facingAt(alpha));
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
}

const ORIGIN = new Vector3();
