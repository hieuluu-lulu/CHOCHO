import { MathUtils } from 'three';
import { PLAYER_CONFIG } from '../../../data/playerConfig';

/** What the animation is derived from; a `PlayerController` provides it. */
export interface PlayerMotion {
  readonly horizontalSpeed: number;
  readonly grounded: boolean;
}

/** Joint angles in radians and offsets in meters. Limbs swing forward for positive angles. */
export interface PlayerPose {
  leftLeg: number;
  rightLeg: number;
  /** How far each knee is bent, 0 straight. */
  leftKnee: number;
  rightKnee: number;
  leftArm: number;
  rightArm: number;
  /** How far each elbow is bent, 0 straight. */
  leftElbow: number;
  rightElbow: number;
  /** Sideways angle of each arm, 0 hanging down. */
  leftArmSpread: number;
  rightArmSpread: number;
  /** Forward lean of the upper body. */
  lean: number;
  /** Turn of the shoulders against the hips; positive brings the right shoulder forward. */
  twist: number;
  bob: number;
  /** Vertical squash after landing, 0 to 1. */
  squash: number;
}

/** Short legs take quick steps. */
const STRIDE_RADIANS_PER_METER = 4.2;
const WAVE_DURATION = 0.9;
/** How fast the arms flail while startled, in radians per second. */
const FLAIL_RATE = 26;
const BLEND_DAMPING = 14;
const LANDING_DAMPING = 11;

/**
 * Procedural idle, walk, run, jump, land, wave and startle, derived from the controller's motion.
 */
export class PlayerAnimator {
  readonly pose: PlayerPose = {
    leftLeg: 0,
    rightLeg: 0,
    leftKnee: 0,
    rightKnee: 0,
    leftArm: 0,
    rightArm: 0,
    leftElbow: 0,
    rightElbow: 0,
    leftArmSpread: 0,
    rightArmSpread: 0,
    lean: 0,
    twist: 0,
    bob: 0,
    squash: 0,
  };
  #time = 0;
  #stride = 0;
  /** 0 standing, 1 sprinting. */
  #effort = 0;
  /** 0 on the ground, 1 in the air. */
  #air = 0;
  #squash = 0;
  #waveTimer = 0;
  #wave = 0;
  #startleTimer = 0;
  #startle = 0;
  #wasGrounded = true;

  get waving(): boolean {
    return this.#waveTimer > 0;
  }

  get startled(): boolean {
    return this.#startleTimer > 0;
  }

  /** Friendly wave: the visible reaction to "interact" when nothing is in reach. */
  startWave(): void {
    this.#waveTimer = WAVE_DURATION;
  }

  /** Caught by a dog: leans back with both arms flailing in the air for the given time. */
  startStartle(duration: number): void {
    this.#startleTimer = duration;
    this.#waveTimer = 0;
  }

  /** The fright is over before its time, e.g. because the player was put back at the spawn. */
  cancelStartle(): void {
    this.#startleTimer = 0;
  }

  step(dt: number, player: PlayerMotion): void {
    const speed = player.horizontalSpeed;
    this.#time += dt;
    this.#stride += speed * STRIDE_RADIANS_PER_METER * dt;
    this.#waveTimer = Math.max(this.#waveTimer - dt, 0);
    this.#startleTimer = Math.max(this.#startleTimer - dt, 0);
    if (player.grounded && !this.#wasGrounded) this.#squash = 0.16;
    this.#wasGrounded = player.grounded;

    const effort = Math.min(speed / PLAYER_CONFIG.sprintSpeed, 1);
    this.#effort = MathUtils.damp(this.#effort, effort, BLEND_DAMPING, dt);
    this.#air = MathUtils.damp(this.#air, player.grounded ? 0 : 1, BLEND_DAMPING, dt);
    this.#wave = MathUtils.damp(this.#wave, this.waving ? 1 : 0, BLEND_DAMPING, dt);
    this.#startle = MathUtils.damp(this.#startle, this.startled ? 1 : 0, BLEND_DAMPING, dt);
    this.#squash = MathUtils.damp(this.#squash, 0, LANDING_DAMPING, dt);
    this.#updatePose();
  }

  #updatePose(): void {
    const { pose } = this;
    const { lerp } = MathUtils;
    const effort = this.#effort;
    const air = this.#air;
    const grounded = 1 - air;
    // Walking already uses most of the stride; sprinting lengthens it and bends the joints more.
    const amount = Math.min(effort * 1.6, 1);
    const swing = Math.sin(this.#stride) * lerp(0.55, 0.95, effort) * amount;
    // A knee is bent most while its leg swings forward under the body, and straight when planted.
    const lift = Math.cos(this.#stride) * 0.5;
    const kneeBend = lerp(0.7, 1.5, effort) * amount;
    const breathing = Math.sin(this.#time * 2.2) * (1 - effort);

    pose.leftLeg = lerp(swing, 0.75, air);
    pose.rightLeg = lerp(-swing, -0.3, air);
    pose.leftKnee = lerp((0.5 + lift) * kneeBend, 1.15, air);
    pose.rightKnee = lerp((0.5 - lift) * kneeBend, 0.5, air);

    const elbow = lerp(lerp(0.25, 1.35, effort), 0.5, air);
    // Arms rest a little away from the body, clear of the wide shirt.
    const spread = lerp(0.3 + effort * 0.06 + breathing * 0.02, 1.2, air);
    pose.leftArm = lerp(-swing * 0.95, 0.4, air);
    pose.rightArm = lerp(swing * 0.95, 0.4, air);
    pose.leftElbow = elbow;
    pose.rightElbow = elbow;
    pose.leftArmSpread = spread;
    pose.rightArmSpread = spread;

    pose.lean = effort * 0.22 * grounded;
    pose.twist = Math.sin(this.#stride) * 0.14 * amount * grounded;
    pose.bob = Math.abs(Math.cos(this.#stride)) * 0.05 * effort * grounded + breathing * 0.008;
    pose.squash = this.#squash;

    // Waves out to the side, where the hat does not hide the hand from the camera behind.
    const waveSpread = 2 + Math.sin(this.#time * 16) * 0.3;
    pose.rightArm = lerp(pose.rightArm, 0, this.#wave);
    pose.rightElbow = lerp(pose.rightElbow, 0.25, this.#wave);
    pose.rightArmSpread = lerp(pose.rightArmSpread, waveSpread, this.#wave);

    // Startled: rocks back on bent knees, both hands up and flapping.
    const startle = this.#startle;
    const flail = Math.sin(this.#time * FLAIL_RATE) * 0.35;
    pose.lean = lerp(pose.lean, -0.3, startle);
    pose.leftKnee = lerp(pose.leftKnee, 0.5, startle);
    pose.rightKnee = lerp(pose.rightKnee, 0.5, startle);
    pose.leftArm = lerp(pose.leftArm, 0, startle);
    pose.rightArm = lerp(pose.rightArm, 0, startle);
    pose.leftElbow = lerp(pose.leftElbow, 0.4, startle);
    pose.rightElbow = lerp(pose.rightElbow, 0.4, startle);
    pose.leftArmSpread = lerp(pose.leftArmSpread, 2.1 + flail, startle);
    pose.rightArmSpread = lerp(pose.rightArmSpread, 2.1 - flail, startle);
  }
}
