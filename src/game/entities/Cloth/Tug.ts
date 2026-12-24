import { Vector3, type DataTexture, type Object3D } from 'three';
import { StretchedCloth } from './StretchedCloth';

/** Whoever wears shorts that a dog can get hold of; a `PlayerCharacter` does. */
export interface Wearer {
  readonly shorts: string;
  /** Where the next dog gets hold of them, and how far behind that the cloth is. */
  readonly grip: Object3D;
  readonly gripDepth: number;
}

/** A pair of shorts between somebody and the teeth of a dog. */
export class Tug {
  readonly #cloth: StretchedCloth;
  readonly #grip = new Vector3();
  readonly #teeth = new Vector3();

  constructor(tones: DataTexture) {
    this.#cloth = new StretchedCloth(tones);
    this.#cloth.object.visible = false;
  }

  get object(): StretchedCloth['object'] {
    return this.#cloth.object;
  }

  /** The cloth is that of these shorts from now on. */
  dye(shorts: string): void {
    this.#cloth.dye(shorts);
  }

  hide(): void {
    this.#cloth.object.visible = false;
  }

  /** Stretches from one to the other, once both are posed for the frame. */
  stretch({ grip, gripDepth }: Wearer, mouth: Object3D, time: number): void {
    this.#cloth.object.visible = true;
    grip.updateWorldMatrix(true, false);
    grip.localToWorld(this.#grip.set(0, 0, gripDepth - 0.012));
    mouth.getWorldPosition(this.#teeth);
    this.#cloth.stretch(this.#grip, this.#teeth, time);
  }
}
