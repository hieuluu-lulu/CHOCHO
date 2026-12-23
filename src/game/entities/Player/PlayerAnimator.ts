import { MathUtils } from 'three';
import { PLAYER_CONFIG } from '../../../data/playerConfig';
import { BICYCLE_SHAPE } from '../Bicycle/bicycleShape';
import {
  FOOT_FORWARD,
  HAND_DROP,
  HIP_HEIGHT,
  SEAT_DEPTH,
  SHIN_LENGTH,
  SHOULDER_HEIGHT,
  SHOULDER_X,
  THIGH_LENGTH,
  UPPER_ARM_LENGTH,
} from './playerRig';

/** What the animation is derived from; a `PlayerController` provides the first two. */
export interface PlayerMotion {
  readonly horizontalSpeed: number;
  readonly grounded: boolean;
  /** On a bicycle: the angle of its cranks and how far its handlebar is turned, -1 to 1. */
  readonly riding?: boolean;
  readonly crank?: number;
  readonly steering?: number;
  /** Sitting on something broad, like the back of a buffalo, with dangling legs. */
  readonly perched?: boolean;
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
  /** Turn of the head against the shoulders, to the left for positive. */
  headYaw: number;
  bob: number;
  /** How far the body sits behind where the player is: on a saddle. */
  offsetZ: number;
  /** Vertical squash after landing, 0 to 1. */
  squash: number;
}

/** Short legs take quick steps. */
const STRIDE_RADIANS_PER_METER = 4.2;
const WAVE_DURATION = 0.9;
/** How far a head turns to either side, in radians, and how quickly it gets there. */
const HEAD_TURN = 1.1;
const HEAD_DAMPING = 7;
/** How fast the arms flail while startled, in radians per second. */
const FLAIL_RATE = 26;
const BLEND_DAMPING = 14;
const LANDING_DAMPING = 11;
const THROW_DURATION = 0.36;
/**
 * Getting on and off is quick, in seconds: nobody hovers between the ground and the saddle. It
 * is eased at both ends, so that no joint snaps in the step in which it begins.
 */
const RIDE_TIME = 0.2;
/** How far the rider leans over the handlebar, at rest and at full speed. */
const RIDE_LEAN = [0.16, 0.3] as const;
/** The hips sit this high above where the player is, on the saddle. */
const SEATED_HIPS = BICYCLE_SHAPE.saddle.y + SEAT_DEPTH;

/** Result of `solveLimb`: reused, so that posing does not allocate. */
const limb = { root: 0, bend: 0 };

/**
 * Bends a limb of two segments so that its end is `down` below and `forward` in front of its
 * root. `root` is the swing of the first segment, forward for positive, and `bend` how far the
 * joint between them is bent. A knee points forwards, an elbow backwards.
 */
function solveLimb(
  down: number,
  forward: number,
  upper: number,
  lower: number,
  knee: boolean,
): void {
  const reach = MathUtils.clamp(
    Math.hypot(down, forward),
    Math.abs(upper - lower) + 1e-3,
    upper + lower - 1e-3,
  );
  const aim = Math.atan2(forward, down);
  const inner = Math.acos((upper ** 2 + reach ** 2 - lower ** 2) / (2 * upper * reach));
  limb.root = knee ? aim + inner : aim - inner;
  limb.bend = Math.PI - Math.acos((upper ** 2 + lower ** 2 - reach ** 2) / (2 * upper * lower));
}

/**
 * Procedural idle, walk, run, jump, land, wave, throw, startle and riding a bicycle, derived from
 * the controller's motion.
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
    headYaw: 0,
    bob: 0,
    offsetZ: 0,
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
  #throwTimer = 0;
  #throw = 0;
  /** 0 on foot, 1 in the saddle: how far along, and the same eased. */
  #seating = 0;
  #ride = 0;
  #crank = 0;
  #steering = 0;
  #perch = 0;
  #wasGrounded = true;
  #look = 0;
  #headYaw = 0;

  get waving(): boolean {
    return this.#waveTimer > 0;
  }

  /**
   * How far the legs have swung, in radians: every half turn (pi) one foot comes down. Whoever
   * wants to hear the steps counts them from this.
   */
  get stride(): number {
    return this.#stride;
  }

  /**
   * What holds the eye: the head turns this far from straight ahead, to the left for positive,
   * as far as a neck goes; 0 looks ahead again. It turns there over a moment, not at once.
   */
  lookAt(yaw: number): void {
    this.#look = MathUtils.clamp(yaw, -HEAD_TURN, HEAD_TURN);
  }

  get startled(): boolean {
    return this.#startleTimer > 0;
  }

  /** Friendly wave: the visible reaction to "interact" when nothing is in reach. */
  startWave(): void {
    this.#waveTimer = WAVE_DURATION;
  }

  /** Throws overarm with the right hand. */
  startThrow(): void {
    this.#throwTimer = THROW_DURATION;
    this.#waveTimer = 0;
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
    this.#throwTimer = Math.max(this.#throwTimer - dt, 0);
    const riding = player.riding === true;
    this.#seating = MathUtils.clamp(this.#seating + (riding ? dt : -dt) / RIDE_TIME, 0, 1);
    this.#ride = MathUtils.smoothstep(this.#seating, 0, 1);
    this.#crank = player.crank ?? 0;
    this.#steering = player.steering ?? 0;
    this.#perch = MathUtils.damp(this.#perch, player.perched === true ? 1 : 0, 16, dt);
    this.#throw = MathUtils.damp(this.#throw, this.#throwTimer > 0 ? 1 : 0, 26, dt);
    if (player.grounded && !this.#wasGrounded) this.#squash = 0.16;
    this.#wasGrounded = player.grounded;

    const effort = Math.min(speed / PLAYER_CONFIG.sprintSpeed, 1);
    this.#effort = MathUtils.damp(this.#effort, effort, BLEND_DAMPING, dt);
    this.#air = MathUtils.damp(this.#air, player.grounded ? 0 : 1, BLEND_DAMPING, dt);
    this.#wave = MathUtils.damp(this.#wave, this.waving ? 1 : 0, BLEND_DAMPING, dt);
    this.#startle = MathUtils.damp(this.#startle, this.startled ? 1 : 0, BLEND_DAMPING, dt);
    this.#squash = MathUtils.damp(this.#squash, 0, LANDING_DAMPING, dt);
    this.#headYaw = MathUtils.damp(this.#headYaw, this.#look, HEAD_DAMPING, dt);
    this.#updatePose();
  }

  #updatePose(): void {
    const { pose } = this;
    pose.headYaw = this.#headYaw;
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
    pose.offsetZ = 0;
    pose.squash = this.#squash;
    if (this.#ride > 1e-3) this.#sit(effort);
    if (this.#perch > 1e-3) this.#dangle();

    // Waves out to the side, where the hat does not hide the hand from the camera behind.
    const waveSpread = 2 + Math.sin(this.#time * 16) * 0.3;
    pose.rightArm = lerp(pose.rightArm, 0, this.#wave);
    pose.rightElbow = lerp(pose.rightElbow, 0.25, this.#wave);
    pose.rightArmSpread = lerp(pose.rightArmSpread, waveSpread, this.#wave);

    // Throws overarm: the hand comes from behind the head and follows through.
    const fling = MathUtils.smoothstep(1 - this.#throwTimer / THROW_DURATION, 0.1, 0.7);
    pose.rightArm = lerp(pose.rightArm, lerp(3.5, 0.9, fling), this.#throw);
    pose.rightElbow = lerp(pose.rightElbow, lerp(1.1, 0.1, fling), this.#throw);
    pose.rightArmSpread = lerp(pose.rightArmSpread, 0.3, this.#throw);
    pose.lean += 0.16 * fling * this.#throw;
    pose.twist += lerp(-0.25, 0.3, fling) * this.#throw;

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

  /** Sits where the player is, thighs forward, shins swinging, a hand on either side. */
  #dangle(): void {
    const { pose } = this;
    const { lerp } = MathUtils;
    const perch = this.#perch;
    const swing = Math.sin(this.#time * 2.6) * 0.16;
    pose.bob = lerp(pose.bob, SEAT_DEPTH - HIP_HEIGHT, perch);
    pose.lean = lerp(pose.lean, -0.06, perch);
    pose.leftLeg = lerp(pose.leftLeg, 1.32, perch);
    pose.rightLeg = lerp(pose.rightLeg, 1.32, perch);
    pose.leftKnee = lerp(pose.leftKnee, 1.2 + swing, perch);
    pose.rightKnee = lerp(pose.rightKnee, 1.2 - swing, perch);
    pose.leftArm = lerp(pose.leftArm, -0.25, perch);
    pose.rightArm = lerp(pose.rightArm, -0.25, perch);
    pose.leftElbow = lerp(pose.leftElbow, 0.1, perch);
    pose.rightElbow = lerp(pose.rightElbow, 0.1, perch);
    pose.leftArmSpread = lerp(pose.leftArmSpread, 0.55, perch);
    pose.rightArmSpread = lerp(pose.rightArmSpread, 0.55, perch);
  }

  /**
   * In the saddle: hips on it, feet on the pedals wherever those are, hands on the grips as the
   * handlebar turns. Blended in over whatever the legs and arms were doing.
   */
  #sit(effort: number): void {
    const { pose } = this;
    const { lerp } = MathUtils;
    const ride = this.#ride;
    const { crank, saddle, grip, steeringLock } = BICYCLE_SHAPE;
    const lean = lerp(...RIDE_LEAN, effort);
    pose.bob = lerp(pose.bob, SEATED_HIPS - HIP_HEIGHT, ride);
    pose.offsetZ = saddle.z * ride;
    pose.lean = lerp(pose.lean, lean, ride);
    pose.twist = lerp(pose.twist, this.#steering * 0.12, ride);

    for (const side of [1, -1]) {
      // The right pedal is up when the cranks are at 0, and comes forward from there.
      const turn = this.#crank + (side === 1 ? 0 : Math.PI);
      const pedalY = crank.y + Math.cos(turn) * crank.length;
      const pedalZ = crank.z - Math.sin(turn) * crank.length;
      solveLimb(
        SEATED_HIPS - (pedalY + 0.012),
        saddle.z - (pedalZ + FOOT_FORWARD),
        THIGH_LENGTH,
        SHIN_LENGTH,
        true,
      );
      if (side === 1) {
        pose.rightLeg = lerp(pose.rightLeg, limb.root, ride);
        pose.rightKnee = lerp(pose.rightKnee, limb.bend, ride);
      } else {
        pose.leftLeg = lerp(pose.leftLeg, limb.root, ride);
        pose.leftKnee = lerp(pose.leftKnee, limb.bend, ride);
      }

      // Turning the bar to the left brings the left grip back and the right one forward.
      const gripZ = grip.z - Math.sin(this.#steering * steeringLock) * grip.x * side;
      const shoulderY = SEATED_HIPS + Math.cos(lean) * SHOULDER_HEIGHT;
      const shoulderZ = saddle.z - Math.sin(lean) * SHOULDER_HEIGHT;
      solveLimb(shoulderY - grip.y, shoulderZ - gripZ, UPPER_ARM_LENGTH, HAND_DROP, false);
      // The arm hangs from a body that leans forward, which takes that much off its swing.
      const arm = limb.root + lean;
      const spread = Math.asin((grip.x - SHOULDER_X) / (UPPER_ARM_LENGTH + HAND_DROP));
      if (side === 1) {
        pose.rightArm = lerp(pose.rightArm, arm, ride);
        pose.rightElbow = lerp(pose.rightElbow, limb.bend, ride);
        pose.rightArmSpread = lerp(pose.rightArmSpread, spread, ride);
      } else {
        pose.leftArm = lerp(pose.leftArm, arm, ride);
        pose.leftElbow = lerp(pose.leftElbow, limb.bend, ride);
        pose.leftArmSpread = lerp(pose.leftArmSpread, spread, ride);
      }
    }
  }
}
