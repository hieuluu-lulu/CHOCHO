import { Group, Vector3, type Camera, type Object3D } from 'three';
import type { Motion } from '../../../../shared/motion';
import { cageFrom } from '../../../data/livestock';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { TOOLS } from '../Player/HandTools';
import { CarriedCage, type CageBearer } from '../Stock/CarriedCage';

/** What their window tells of whoever is about to catch a fowl. */
const BAIT = TOOLS.indexOf('bait') + 1;

/**
 * The bamboo cage with the young animals that a friend takes home: in their hand, on their bicycle,
 * or on the ground before them. It is made for whoever ever has one.
 */
export class FriendCage {
  readonly object = new Group();
  #cage: CarriedCage | null = null;
  readonly #eye = new Vector3();
  #ground = 0;
  readonly #who: { -readonly [Key in keyof CageBearer]: CageBearer[Key] };

  constructor(feet: Readonly<Vector3>, pose: PlayerPose) {
    const nothing = { yaw: 0, cage: null, purpose: null, basket: null, away: false };
    this.#who = { feet, pose, eye: this.#eye, floorAt: () => this.#ground, ...nothing };
  }

  /** `basket`: that of the bicycle on which they sit; `ground`: how high it is where they are. */
  update(motion: Readonly<Motion>, basket: Object3D | null, ground: number, time: number): void {
    const who = this.#who;
    who.cage = cageFrom(motion.cage);
    const catches = motion.tool === BAIT;
    who.purpose = catches ? 'catches' : motion.tool === 0 ? 'opens' : null;
    if (!this.#cage) {
      if (!who.cage && !catches) return;
      this.#cage = new CarriedCage();
      this.object.add(this.#cage.object);
    }
    who.yaw = motion.facing;
    who.basket = basket;
    who.away = motion.guise > 0;
    this.#ground = ground;
    this.#cage.update(who, time);
  }

  cull(camera: Camera): void {
    this.#eye.copy(camera.position);
  }

  dispose(): void {
    this.#cage?.dispose();
  }
}
