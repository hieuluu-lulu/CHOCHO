import { DoubleSide, Group, MathUtils, Mesh, MeshLambertMaterial } from 'three';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { BODY_ORDER } from '../celShading';
import { LENT_RING, RING_WAIST, swimRingParts } from '../../world/kit/bathing';
import { basketParts, CRUSHED, HEAP, leafParts, PARCEL, parcelParts } from './backLoads';

/**
 * What somebody has on their back: a basket for tea, a parcel, or one that has suffered; or round
 * their waist, a swim ring.
 */
export const LOADS = ['basket', 'parcel', 'dented', 'ring'] as const;
export type Load = (typeof LOADS)[number];

/**
 * On the back of a child: the basket that fills up with tea, or the parcel that somebody waits
 * for; or round their waist a swim ring. Hang it on the upper body of a figure; it goes wherever
 * that goes.
 */
export class BackLoad {
  readonly object = new Group();
  readonly #material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  readonly #basket = this.#mesh('tea-basket', basketParts());
  readonly #leaves = this.#mesh('tea-leaves', leafParts());
  readonly #parcel = this.#mesh('parcel', parcelParts());
  readonly #ring = this.#mesh('swim-ring', swimRingParts(LENT_RING));

  constructor() {
    this.object.name = 'back-load';
    this.object.visible = false;
    this.object.add(this.#basket, this.#leaves, this.#parcel, this.#ring);
    this.#ring.position.y = RING_WAIST;
    this.#leaves.position.z = HEAP.z;
  }

  /** Shows this one, a basket as full as `share` says, from 0 to 1; null for none. */
  show(load: Load | null, share = 0): void {
    this.object.visible = load !== null;
    if (load === null) return;
    const basket = load === 'basket';
    this.#basket.visible = basket;
    this.#leaves.visible = basket && share > 0;
    this.#ring.visible = load === 'ring';
    this.#parcel.visible = !basket && !this.#ring.visible;
    this.#leaves.position.y = MathUtils.lerp(HEAP.least, HEAP.most, share);
    // The basket is narrower farther down, and so is what lies in it.
    const wide = MathUtils.lerp(0.72, 1.06, share);
    this.#leaves.scale.set(wide, 1, wide);
    const crushed = load === 'dented';
    const { wide: broad, high, deep, tilt } = CRUSHED;
    if (crushed) this.#parcel.scale.set(broad, high, deep);
    else this.#parcel.scale.setScalar(1);
    this.#parcel.rotation.z = crushed ? tilt : 0;
    this.#parcel.position.y = crushed ? PARCEL.y * 0.16 : 0;
  }

  dispose(): void {
    for (const mesh of [this.#basket, this.#leaves, this.#parcel, this.#ring])
      mesh.geometry.dispose();
    this.#material.dispose();
  }

  #mesh(name: string, parts: Parameters<typeof mergeColoredParts>[0]): Mesh {
    const mesh = new Mesh(mergeColoredParts(parts), this.#material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.renderOrder = BODY_ORDER;
    return mesh;
  }
}
