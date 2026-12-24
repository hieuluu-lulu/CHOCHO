import { InstancedMesh, MeshLambertMaterial, Object3D } from 'three';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { RicePlanting } from '../../pastimes/RicePlanting';
import { tube } from '../../world/kit/shapes';

/** The mud lies this high, as the paddies are drawn. */
const MUD = 0.02;
const BLADES = 5;

/** Shows the seedlings that have been planted: a tuft of young rice for every hill. */
export class SeedlingsView {
  readonly object: InstancedMesh;
  readonly #planting: RicePlanting;
  #shown = 0;

  constructor(planting: RicePlanting) {
    this.#planting = planting;
    const blades = Array.from({ length: BLADES }, (_, index) => {
      const angle = (index / BLADES) * Math.PI * 2;
      const [x, z] = [Math.cos(angle), Math.sin(angle)];
      const geometry = tube([x * 0.03, 0, z * 0.03], [x * 0.13, 0.36, z * 0.13], 0.016, 3, 0.004);
      return { geometry, color: index % 2 ? PALETTE.riceGreen : PALETTE.riceYoung };
    });
    this.object = new InstancedMesh(
      mergeColoredParts(blades),
      new MeshLambertMaterial({ vertexColors: true }),
      planting.total,
    );
    this.object.name = 'seedlings';
    this.object.count = 0;
    this.object.visible = false;
  }

  /** Puts up whatever has been planted since the last time. */
  update(): void {
    const planting = this.#planting;
    if (planting.count === this.#shown) return;
    this.#shown = planting.count;
    const pose = new Object3D();
    let at = 0;
    planting.hills.forEach(({ x, z }, hill) => {
      if (!planting.isPlanted(hill)) return;
      pose.position.set(x + Math.sin(hill * 7) * 0.05, MUD, z + Math.cos(hill * 5) * 0.05);
      pose.rotation.y = hill * 2.4;
      pose.updateMatrix();
      this.object.setMatrixAt(at, pose.matrix);
      at += 1;
    });
    this.object.count = at;
    this.object.visible = at > 0;
    this.object.instanceMatrix.needsUpdate = true;
    this.object.computeBoundingSphere();
  }
}
