import { Group, MathUtils, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { CAKE_STEPS, type CakeStep } from '../../../data/tet';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { Spot } from '../../navigation/Spot';
import type { CakeWrapping } from '../../pastimes/tet/CakeWrapping';
import type { TetPlaces } from '../../pastimes/tet/TetPlaces';
import { cakeParts } from './cakeParts';

const { lerp, smoothstep } = MathUtils;
/** The cake lies so far in front of whoever wraps it. */
const AHEAD = 0.44;
/** Whatever is folded over is not to be seen any more. */
const FOLDED = CAKE_STEPS.indexOf('fold');
/** What is laid in comes out of its bowl, and over to the cake in this part of the time. */
const CARRY = { from: 0.18, to: 0.72, over: 0.24 } as const;
/** How high a cake flies on its way into the pot, over the straight line. */
const ARC = 1.15;

/** The cake before the player: what they lay into the leaves, until it is thrown into the pot. */
export class CakeView {
  readonly object = new Group();
  readonly #pastime: CakeWrapping;
  readonly #bowls: TetPlaces['bowls'];
  readonly #pot: Vector3;
  readonly #layers: readonly Mesh[];
  readonly #lying = new Vector3();
  readonly #from = new Vector3();

  /** `pot` is the water in it. */
  constructor(pastime: CakeWrapping, bowls: TetPlaces['bowls'], pot: Vector3) {
    this.#pastime = pastime;
    this.#bowls = bowls;
    this.#pot = pot;
    const material = new MeshLambertMaterial({ vertexColors: true });
    this.#layers = CAKE_STEPS.map((step) => {
      const mesh = new Mesh(mergeColoredParts(cakeParts(step)), material);
      mesh.name = `cake-${step}`;
      mesh.castShadow = true;
      this.object.add(mesh);
      return mesh;
    });
    this.object.name = 'cake';
    this.object.visible = false;
  }

  update(): void {
    const { place, laid, progress, flight } = this.#pastime;
    this.object.visible = place !== null;
    if (!place) return;
    const { x, z, yaw, floor = 0 } = place;
    const lying = this.#lying.set(x - Math.sin(yaw) * AHEAD, floor, z - Math.cos(yaw) * AHEAD);
    this.object.position.copy(lying);
    this.object.rotation.set(0, yaw, 0);
    if (flight !== null) {
      this.object.position.lerpVectors(lying, this.#pot, flight);
      this.object.position.y += Math.sin(flight * Math.PI) * ARC;
      this.object.rotation.set(flight * 9, yaw + flight * 3, 0);
    }
    this.#layers.forEach((mesh, index) => {
      const last = index === laid - 1;
      // Its filling is out of sight as soon as the leaves are over it.
      const folded = laid > FOLDED + 1 || (laid === FOLDED + 1 && progress > 0.6);
      mesh.visible = index < laid && (index >= FOLDED || !folded);
      mesh.position.set(0, 0, 0);
      mesh.scale.setScalar(1);
      if (last && flight === null) this.#lay(mesh, CAKE_STEPS[index], progress, yaw);
    });
  }

  /** From its bowl into the leaves; leaves are laid out, folded over and tied where they are. */
  #lay(mesh: Mesh, step: CakeStep | undefined, progress: number, yaw: number): void {
    const bowl = step === undefined ? null : this.#bowlOf(step);
    if (!bowl) {
      const grown = smoothstep(progress, 0.3, 0.9);
      if (step === 'tie') mesh.scale.set(1, lerp(1.6, 1, grown), 1);
      else mesh.scale.set(1, Math.max(grown, 0.02), 1);
      mesh.visible = progress > 0.3;
      return;
    }
    const { from, to, over } = CARRY;
    const share = smoothstep(progress, from, to);
    const [dx, dz] = [bowl.x - this.#lying.x, bowl.z - this.#lying.z];
    // Into the cake's own directions.
    const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
    this.#from.set(dx * cos - dz * sin, 0.1, dx * sin + dz * cos);
    mesh.position.copy(this.#from).multiplyScalar(1 - share);
    mesh.position.y += Math.sin(share * Math.PI) * over;
    // A handful, which is spread out once it is there.
    const spread = lerp(0.45, 1, smoothstep(progress, to - 0.15, 1));
    mesh.scale.set(spread, lerp(1.7, 1, smoothstep(progress, to, 1)), spread);
    mesh.visible = progress > from;
  }

  #bowlOf(step: CakeStep): Spot | null {
    const { leaves, rice, beans, pork } = this.#bowls;
    switch (step) {
      case 'leaves':
        return leaves;
      case 'rice':
        return rice;
      case 'beans':
      case 'cover':
        return beans;
      case 'pork':
        return pork;
      case 'fold':
      case 'tie':
        return null;
    }
  }
}
