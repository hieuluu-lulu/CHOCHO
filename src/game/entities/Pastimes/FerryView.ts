import { CircleGeometry, Group, Mesh, MeshLambertMaterial, Vector3, type Object3D } from 'three';
import { PALETTE } from '../../../data/palette';
import { FERRY_CONFIG as CONFIG } from '../../../data/pastimes';
import type { Ferry } from '../../pastimes/Ferry';
import { createFolkPose, rowing } from '../Folk/folkPoses';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { Oars } from './Oars';

/** The water in the boat: an oval as wide and as long as its boards, and how high it gets. */
const BILGE = { halfWidth: 0.62, halfLength: 2.7, floor: 0.1, rise: 0.17 } as const;
const ROLL = { angle: 0.022, rate: 1.1 } as const;
/** With every stroke the bow comes up a little. */
const PITCH = 0.014;

/** Where the ferryman is while his boat is not at the village: aboard, at the stern. */
export interface FerrymanPose {
  readonly position: Vector3;
  yaw: number;
  /** At the oars while they go; standing there otherwise. */
  pose: PlayerPose | null;
}

/** Shows the ferry: the boat as it rides on the water, what has got into it, and the oars. */
export class FerryView {
  readonly object = new Group();
  readonly #ferry: Ferry;
  readonly #water: Mesh;
  readonly #oars = new Oars({ y: CONFIG.deck, z: CONFIG.ferryman });
  readonly #rowing = createFolkPose();
  readonly #ferryman: FerrymanPose = { position: new Vector3(), yaw: 0, pose: null };

  constructor(ferry: Ferry, boat: Object3D) {
    this.#ferry = ferry;
    this.object.name = 'ferry';
    const oval = new CircleGeometry(1, 20).rotateX(-Math.PI / 2);
    oval.scale(BILGE.halfWidth, 1, BILGE.halfLength);
    this.#water = new Mesh(oval, new MeshLambertMaterial({ color: PALETTE.water }));
    this.object.add(boat, this.#water, this.#oars.object);
  }

  /** Poses it between the last two steps; `time` is simulation time in seconds. */
  update(alpha: number, time: number): void {
    const ferry = this.#ferry;
    const { object } = this;
    object.position.lerpVectors(ferry.previousPosition, ferry.position, alpha);
    const roll = Math.sin(time * ROLL.rate) * ROLL.angle;
    const stroke = ferry.strokeAt(alpha);
    const pitch = ferry.active ? Math.cos(stroke) * PITCH : 0;
    object.rotation.set(pitch, ferry.headingAt(alpha), roll, 'YXZ');
    this.#water.visible = ferry.water > 0.02;
    this.#water.position.y = BILGE.floor + ferry.water * BILGE.rise;
    const spread = 0.72 + Math.min(ferry.water * 1.6, 1) * 0.28;
    this.#water.scale.set(spread, 1, spread);
    if (ferry.active) {
      rowing(this.#rowing, stroke);
      this.#oars.hold(this.#rowing);
    } else this.#oars.ship();
  }

  /** Where the blade of an oar is, for the splash it makes. The same vector every time. */
  bladeAt(side: -1 | 1): Vector3 {
    return this.#oars.bladeAt(side);
  }

  /** Where the ferryman stands; null while he waits on his landing in the village. */
  ferryman(alpha: number): FerrymanPose | null {
    const ferry = this.#ferry;
    if (!ferry.active && ferry.side === 'village') return null;
    const pose = this.#ferryman;
    ferry.seatAt(CONFIG.ferryman, pose.position, alpha);
    pose.yaw = ferry.headingAt(alpha);
    pose.pose = ferry.active ? this.#rowing : null;
    return pose;
  }
}
