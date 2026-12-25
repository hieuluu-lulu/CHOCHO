import { DoubleSide, Mesh, MeshLambertMaterial } from 'three';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { creelParts } from '../Pastimes/tradeGoods';
import { BODY_ORDER } from '../celShading';

/** On the right hip and a little behind it, clear of the arm: up from the hips, back is +Z. */
const HANGS = { x: 0.31, y: -0.17, z: 0.12, tilt: 0.12, scale: 0.86 } as const;

/** The creel on the hip of whoever has fish to sell. Hang it on the upper body of a figure. */
export class HipCreel {
  readonly object = new Mesh(
    mergeColoredParts(creelParts(true)),
    new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
  );

  constructor() {
    const { x, y, z, tilt, scale } = HANGS;
    this.object.name = 'hip-creel';
    this.object.position.set(x, y, z);
    this.object.rotation.z = tilt;
    this.object.scale.setScalar(scale);
    this.object.castShadow = true;
    this.object.renderOrder = BODY_ORDER;
    this.object.visible = false;
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}
