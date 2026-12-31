import { Group, MathUtils, Mesh, Vector3, type Object3D } from 'three';
import { SHADOW_LAYER } from '../rendering/shadowLayer';
import type { Spot } from '../navigation/Spot';

/** Behind its fence it is made out from no farther away than this, and its shadows from here. */
const SEEN = { yard: 78, shadow: 40 } as const;
/** The gate begins to open for whoever is as near as this, and has opened when they are there. */
const OPENS = { from: 1.9, to: 1 } as const;
/** So far it swings into the yard. */
const SWING = MathUtils.degToRad(97);

export interface BackyardParts {
  /** Everything that stands there, in the coordinates of its compound. */
  readonly yard: Group;
  /** The leaf of its gate, hung at the origin. */
  readonly leaf: Object3D;
  readonly hinge: Spot;
  /** The middle of the gap that the leaf shuts. */
  readonly gap: Spot;
}

/** The yard behind a house, whose gate opens for whoever walks up to it and falls shut again. */
export class Backyard {
  readonly object = new Group();
  readonly #leaf: Object3D;
  readonly #middle = new Vector3();
  readonly #gap = new Vector3();
  readonly #shadows: readonly Object3D[];

  constructor(name: string, { yard, leaf, hinge, gap }: BackyardParts) {
    this.object.name = name;
    this.#leaf = leaf;
    leaf.position.set(hinge.x, 0, hinge.z);
    yard.add(leaf);
    this.object.add(yard);
    this.object.updateMatrixWorld(true);
    this.#gap.set(gap.x, 0, gap.z).applyMatrix4(yard.matrixWorld);
    this.#middle.set(0, 0, gap.z - 5).applyMatrix4(yard.matrixWorld);
    const shadows: Object3D[] = [];
    this.object.traverse((part) => {
      if (part instanceof Mesh && part.layers.isEnabled(SHADOW_LAYER)) shadows.push(part);
    });
    this.#shadows = shadows;
  }

  /** How far the gate stands open, from 0 to 1. */
  get opened(): number {
    return this.#leaf.rotation.y / SWING;
  }

  /** Shows it as it is with the player at a spot. */
  pose(x: number, z: number, viewDistance: number): void {
    const away = Math.hypot(this.#middle.x - x, this.#middle.z - z);
    this.object.visible = away < Math.min(viewDistance, SEEN.yard);
    if (!this.object.visible) return;
    for (const shadow of this.#shadows) shadow.visible = away < SEEN.shadow;
    const near = Math.hypot(this.#gap.x - x, this.#gap.z - z);
    this.#leaf.rotation.y = SWING * (1 - MathUtils.smoothstep(near, OPENS.to, OPENS.from));
  }
}
