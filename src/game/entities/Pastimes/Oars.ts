import { Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { lockParts, OAR, OarGrip, oarParts, type OarRig } from './oarGrip';

/**
 * The ferry's two oars on their posts. They go where the hands of the ferryman go.
 */
export class Oars {
  readonly object = new Group();
  readonly #oars: Readonly<Record<-1 | 1, Mesh>>;
  readonly #grip: OarGrip;
  readonly #blade = new Vector3();

  /** `stern` is where the ferryman stands, behind the boat's middle and over its waterline. */
  constructor(stern: OarRig['stern']) {
    this.object.name = 'oars';
    const rig: OarRig = {
      lock: { x: 0.8, y: 0.72, z: 1.75 },
      foot: 0.4,
      shipped: { x: 0.66, y: 0.7, z: 2.55 },
      stern,
    };
    this.#grip = new OarGrip(rig, FIGURE_LOOKS.ongLai.scale);
    const material = new MeshLambertMaterial({ vertexColors: true });
    const oar = mergeColoredParts(oarParts());
    const make = (): Mesh => {
      const mesh = new Mesh(oar, material);
      mesh.castShadow = true;
      return mesh;
    };
    this.#oars = { [-1]: make(), 1: make() };
    this.object.add(
      this.#oars[-1],
      this.#oars[1],
      new Mesh(mergeColoredParts(lockParts(rig)), material),
    );
    this.ship();
  }

  /** Puts them into the hands of the ferryman in his pose. */
  hold(pose: PlayerPose): void {
    this.#grip.hold(pose);
    this.#lay();
  }

  /** Lays them along the gunwales while nobody rows. */
  ship(): void {
    for (const side of [-1, 1] as const) this.#grip.ship(side);
    this.#lay();
  }

  /** Where the tip of a blade is in the world. The same vector every time. */
  bladeAt(side: -1 | 1): Vector3 {
    return this.#oars[side].localToWorld(this.#blade.set(0, OAR.length - OAR.blade / 2, 0));
  }

  #lay(): void {
    for (const side of [-1, 1] as const) {
      const { position, quaternion } = this.#grip.places[side];
      this.#oars[side].position.copy(position);
      this.#oars[side].quaternion.copy(quaternion);
    }
  }
}
