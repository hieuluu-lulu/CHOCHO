import { CircleGeometry, Group, Mesh, MeshLambertMaterial, Vector3, type Object3D } from 'three';
import { PALETTE } from '../../../data/palette';
import { FERRY_CONFIG as CONFIG } from '../../../data/pastimes';
import type { Ferry } from '../../pastimes/Ferry';
import { tube } from '../../world/kit/shapes';

/** The water in the boat: an oval as wide and as long as its boards, and how high it gets. */
const BILGE = { halfWidth: 0.62, halfLength: 2.7, floor: 0.1, rise: 0.17 } as const;
/** The pole: so long, held over the stern to one side, and pushed back and forth. */
const POLE = { length: 4.2, side: 0.55, grip: 1.05, swing: 0.32, rate: 1.7 } as const;
const ROLL = { angle: 0.022, rate: 1.1 } as const;

/** Where the ferryman is while his boat is not at the village: aboard, at the stern. */
export interface FerrymanPose {
  readonly position: Vector3;
  yaw: number;
  /** How far he bends over his pole. */
  lean: number;
}

/** Shows the ferry: the boat as it rides on the water, what has got into it, and the pole. */
export class FerryView {
  readonly object = new Group();
  readonly #ferry: Ferry;
  readonly #water: Mesh;
  readonly #pole: Mesh;
  readonly #ferryman: FerrymanPose = { position: new Vector3(), yaw: 0, lean: 0 };

  constructor(ferry: Ferry, boat: Object3D) {
    this.#ferry = ferry;
    this.object.name = 'ferry';
    const oval = new CircleGeometry(1, 20).rotateX(-Math.PI / 2);
    oval.scale(BILGE.halfWidth, 1, BILGE.halfLength);
    this.#water = new Mesh(oval, new MeshLambertMaterial({ color: PALETTE.water }));
    this.#pole = new Mesh(
      tube([0, -POLE.length * 0.62, 0], [0, POLE.length * 0.38, 0], 0.035, 6, 0.028),
      new MeshLambertMaterial({ color: PALETTE.bambooOld }),
    );
    this.#pole.castShadow = true;
    this.#pole.position.set(POLE.side, POLE.grip, CONFIG.ferryman);
    this.object.add(boat, this.#water, this.#pole);
  }

  /** Poses it between the last two steps; `time` is simulation time in seconds. */
  update(alpha: number, time: number): void {
    const ferry = this.#ferry;
    const { object } = this;
    object.position.lerpVectors(ferry.previousPosition, ferry.position, alpha);
    const roll = Math.sin(time * ROLL.rate) * ROLL.angle;
    object.rotation.set(0, ferry.headingAt(alpha), roll, 'YXZ');
    this.#water.visible = ferry.water > 0.02;
    this.#water.position.y = BILGE.floor + ferry.water * BILGE.rise;
    const spread = 0.72 + Math.min(ferry.water * 1.6, 1) * 0.28;
    this.#water.scale.set(spread, 1, spread);
    const push = ferry.active ? Math.sin(time * POLE.rate) : 0;
    this.#pole.rotation.set(-0.16 + push * POLE.swing, 0, -0.12);
  }

  /** Where the ferryman stands; null while he waits on his landing in the village. */
  ferryman(alpha: number, time: number): FerrymanPose | null {
    const ferry = this.#ferry;
    if (!ferry.active && ferry.side === 'village') return null;
    const pose = this.#ferryman;
    ferry.seatAt(CONFIG.ferryman, pose.position, alpha);
    pose.yaw = ferry.headingAt(alpha);
    pose.lean = ferry.active ? -0.1 - Math.sin(time * POLE.rate) * 0.12 : 0;
    return pose;
  }
}
