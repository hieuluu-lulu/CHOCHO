import { Group, Mesh, MeshBasicMaterial, Shape, ShapeGeometry, type Object3D } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Spot } from '../../navigation/Spot';
import { asHint } from '../../rendering/hints';

/** So high over the ground its middle hangs, if nothing else is said: over the hat of a grown-up. */
const HEIGHT = 1.98;
/** The dark rim round it is so much larger. */
const RIM = 0.045;
/** After everything else, so that no pennant or parasol hides whom it is over. */
const LAST = 40;

/** A drop with its tip down, `more` meters larger than it has to be. */
function dropShape(more: number): ShapeGeometry {
  const [radius, tip] = [0.15 + more, -0.2 - more * 1.7];
  const drop = new Shape();
  drop.moveTo(0, tip);
  drop.bezierCurveTo(0.05 + more, tip * 0.4, radius, -0.02, radius, 0.09);
  drop.absarc(0, 0.09, radius, 0, Math.PI, false);
  drop.bezierCurveTo(-radius, -0.02, -0.05 - more, tip * 0.4, 0, tip);
  return new ShapeGeometry(drop, 12);
}

/** Hangs over whatever the player would point at or pick, and bobs: a drop with its tip down. */
export class PointMarker {
  readonly #group = new Group();

  constructor() {
    this.#group.name = 'point-marker';
    this.#group.visible = false;
    for (const [index, more] of [RIM, 0].entries()) {
      const material = new MeshBasicMaterial({
        color: more > 0 ? PALETTE.nightZenith : PALETTE.gold,
        ...{ depthTest: false, depthWrite: false, transparent: true, fog: false },
      });
      const mesh = new Mesh(dropShape(more), material);
      mesh.renderOrder = LAST + index;
      this.#group.add(mesh);
    }
    asHint(this.#group);
  }

  get object(): Object3D {
    return this.#group;
  }

  /** Over this spot, or nowhere; `facing` is the yaw towards whoever looks. */
  update(
    spot: Spot | null,
    floor: number,
    time: number,
    facing: number,
    height: number = HEIGHT,
  ): void {
    this.#group.visible = spot !== null;
    if (!spot) return;
    this.#group.position.set(spot.x, floor + height + Math.abs(Math.sin(time * 5)) * 0.1, spot.z);
    this.#group.rotation.y = facing;
  }
}
