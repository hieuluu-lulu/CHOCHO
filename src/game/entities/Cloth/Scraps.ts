import { DoubleSide, Mesh, MeshToonMaterial, type DataTexture, type Object3D } from 'three';
import { BODY_ORDER } from '../celShading';
import type { Dog } from '../Dog/Dog';
import { createScrap } from './clothShapes';

/**
 * The scraps of shorts that dogs carry about, each in the colour of the shorts it is from. A dog
 * has one for as long as its brain says so.
 */
export class Scraps {
  readonly #tones: DataTexture;
  readonly #mouthOf: (dog: Dog) => Object3D | null;
  /** Made when a dog first gets one, and used again for the next. */
  readonly #meshes = new Map<Dog, Mesh<ReturnType<typeof createScrap>, MeshToonMaterial>>();

  /** `tones` is the shared shading ramp; it stays the caller's to dispose. */
  constructor(tones: DataTexture, mouthOf: (dog: Dog) => Object3D | null) {
    this.#tones = tones;
    this.#mouthOf = mouthOf;
  }

  /** Whether a dog is seen with one. */
  has(dog: Dog): boolean {
    return this.#meshes.get(dog)?.visible === true;
  }

  /** A dog has torn one off shorts of this colour. */
  give(dog: Dog, color: string): void {
    let scrap = this.#meshes.get(dog);
    if (!scrap) {
      scrap = new Mesh(
        createScrap(),
        new MeshToonMaterial({ vertexColors: true, gradientMap: this.#tones, side: DoubleSide }),
      );
      scrap.name = 'scrap';
      scrap.renderOrder = BODY_ORDER;
      this.#meshes.set(dog, scrap);
      this.#mouthOf(dog)?.add(scrap);
    }
    scrap.visible = true;
    scrap.material.color.set(color);
  }

  update(time: number): void {
    for (const [dog, scrap] of this.#meshes) {
      scrap.visible &&= dog.brain.hasTrophy;
      if (!scrap.visible) continue;
      // It swings with every step, and hangs down however high the dog carries its head.
      const pace = Math.min(dog.body.speed, 3);
      scrap.rotation.x = -0.3 + Math.sin(time * 9) * 0.07 * pace;
      scrap.rotation.z = Math.sin(time * 6.3) * (0.06 + 0.07 * pace);
    }
  }
}
