import {
  Group,
  Mesh,
  MeshToonMaterial,
  Vector3,
  type BufferGeometry,
  type Camera,
  type DataTexture,
} from 'three';
import { PUPPY_COATS, type PuppyCoat, type PuppyDoing, type PuppyLook } from '../../../data/puppy';
import type { HomePlaces } from '../../pastimes/HomePlaces';
import type { Spot } from '../../navigation/Spot';
import { createBowlGeometry, createMealGeometry, createNestGeometry } from './nestModel';
import { PuppyView } from './PuppyView';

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

/** What is to be seen in the basket: whether the litter is still there, and which one is looked at. */
export interface NestLook {
  readonly litter: boolean;
  readonly chosen: PuppyCoat | null;
  /** Whether something to eat is in the bowl. */
  readonly filled: boolean;
}

/** The basket for the puppies in the yard of a home, the litter in it, and the bowl beside it. */
export class NestView {
  readonly object = new Group();
  readonly #tones: DataTexture;
  readonly #material: MeshToonMaterial;
  readonly #nest = new Group();
  readonly #dish: Mesh;
  readonly #meal: Mesh;
  /** Made once there is a litter to be seen: a home whose puppy has been chosen needs none. */
  readonly #pups: PuppyView[] = [];
  readonly #spot = new Vector3();

  /** `tones` is the shading ramp of whoever shows it; it stays theirs. */
  constructor(tones: DataTexture) {
    this.#tones = tones;
    this.#material = new MeshToonMaterial({ vertexColors: true, gradientMap: tones });
    this.object.name = 'puppy-nest';
    this.#nest.add(this.#piece('nest', createNestGeometry()));
    this.#dish = this.#piece('bowl', createBowlGeometry());
    this.#meal = this.#piece('meal', createMealGeometry());
    this.object.add(this.#nest, this.#dish, this.#meal);
  }

  /** Sets both down where a home has a place for them, on ground so high. */
  setDown({ nest, bowl }: HomePlaces['puppy'], heightAt: (x: number, z: number) => number): void {
    this.#nest.position.set(nest.x, heightAt(nest.x, nest.z), nest.z);
    this.#nest.rotation.y = nest.yaw;
    this.#nest.updateMatrixWorld(true);
    this.#dish.position.set(bowl.x, heightAt(bowl.x, bowl.z), bowl.z);
    this.#meal.position.copy(this.#dish.position);
  }

  /** The litter looks up at whoever is there; the one that is looked at cannot sit still. */
  show({ litter, chosen, filled }: NestLook, watcher: Spot, seconds: number): void {
    this.#meal.visible = filled;
    if (litter && this.#pups.length === 0) {
      this.#pups.push(...PUPPY_COATS.map(() => new PuppyView(this.#tones)));
      this.object.add(...this.#pups.map(({ object }) => object));
    }
    this.#pups.forEach((view, index) => {
      const coat = PUPPY_COATS[index] ?? PUPPY_COATS[0];
      const place = LITTER[index] ?? LITTER[0];
      view.show(litter ? lookOf(coat) : null);
      if (!litter) return;
      const spot = this.#nest.localToWorld(this.#spot.set(place.x, ON_STRAW, place.z));
      const yaw = this.#nest.rotation.y + place.turn;
      const heading = Math.atan2(spot.x - watcher.x, spot.z - watcher.z);
      const doing: PuppyDoing = coat === chosen ? 'happy' : chosen === null ? 'sits' : 'rests';
      const bearing = Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw));
      view.update(doing, STILL, bearing, seconds);
      view.place(spot, yaw);
    });
  }

  cull(camera: Camera): void {
    for (const pup of this.#pups) pup.cull(camera);
  }

  dispose(): void {
    for (const pup of this.#pups) pup.dispose();
    this.#material.dispose();
  }

  #piece(name: string, geometry: BufferGeometry): Mesh {
    const mesh = new Mesh(geometry, this.#material);
    mesh.name = `puppy-${name}`;
    mesh.receiveShadow = true;
    return mesh;
  }
}

const lookOf = (coat: PuppyLook['coat']): PuppyLook => ({ coat, stage: 0, name: 'khoai' });
