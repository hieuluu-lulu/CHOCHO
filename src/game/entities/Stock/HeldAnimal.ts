import { DoubleSide, Group, Mesh, MeshToonMaterial, Vector3 } from 'three';
import { cageCode, type Cage } from '../../../data/livestock';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { BODY_ORDER, createToneRamp } from '../celShading';
import type { Hands } from '../Figure/Hands';
import { cagedParts } from '../Livestock/cagedAnimals';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** Both hands are round its body: so far above its feet. */
const BODY = 0.09;
/** It does not care for it, and wriggles: how far, in radians, and how fast. */
const WRIGGLES = { angle: 0.22, rate: 23 } as const;

/** A single one that somebody has in both hands: a hen that is caught, a chick that is shown. */
export class HeldAnimal {
  readonly object = new Group();
  readonly #tones = createToneRamp();
  readonly #material = new MeshToonMaterial({
    vertexColors: true,
    gradientMap: this.#tones,
    side: DoubleSide,
  });
  readonly #left = new Vector3();
  readonly #right = new Vector3();
  #mesh: Mesh | null = null;
  #code = 0;

  constructor() {
    this.object.name = 'held-animal';
    this.object.rotation.order = 'YXZ';
    this.object.visible = false;
  }

  /** One of those that are in the cage; null for nobody. */
  show(cage: Pick<Cage, 'id' | 'grown'> | null, coat?: number): void {
    this.object.visible = cage !== null;
    if (!cage) return;
    const one: Cage = { id: cage.id, grown: cage.grown, count: 1 };
    const code = cageCode(one) * 8 + (coat ?? 7);
    if (code === this.#code) return;
    this.#code = code;
    this.#clear();
    const parts = cagedParts(one, [coat]);
    if (parts.length === 0) return;
    this.#mesh = new Mesh(mergeColoredParts(parts), this.#material);
    this.#mesh.castShadow = true;
    this.#mesh.renderOrder = BODY_ORDER;
    this.object.add(this.#mesh);
  }

  /** Between both hands of somebody who is at `feet`, facing `yaw`, in their pose. */
  hold(hands: Hands, feet: Readonly<Vector3>, yaw: number, pose: PlayerPose, time: number): void {
    hands.object.position.copy(feet);
    hands.object.rotation.y = yaw;
    hands.take(pose);
    this.within(hands, yaw, time, 1);
  }

  /** Between these hands, which are where they are: it wriggles so much. */
  within(hands: Hands, yaw: number, time: number, wild: number): void {
    hands.at(-1, this.#left);
    hands.at(1, this.#right);
    const { position, rotation } = this.object;
    position.addVectors(this.#left, this.#right).multiplyScalar(0.5);
    position.y -= BODY;
    const { angle, rate } = WRIGGLES;
    const beat = Math.sin(time * rate) * angle * wild;
    // Across the hands, so that whoever looks from the side sees its face.
    rotation.set(beat * 0.4, yaw + Math.PI / 2 + beat * 0.5, beat);
  }

  dispose(): void {
    this.#clear();
    this.#material.dispose();
    this.#tones.dispose();
  }

  #clear(): void {
    if (!this.#mesh) return;
    this.object.remove(this.#mesh);
    this.#mesh.geometry.dispose();
    this.#mesh = null;
  }
}
