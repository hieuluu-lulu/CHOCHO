import { Group, MathUtils, Vector3, type Camera, type DataTexture, type Object3D } from 'three';
import { puppyDogLook, PUPPY_WALK, type PuppyDoing, type PuppyLook } from '../../../data/puppy';
import { ViewCuller } from '../../rendering/ViewCuller';
import { DogAnimator, type DogMotion, type DogPose } from '../Dog/DogAnimator';
import { DogCharacter } from '../Dog/DogCharacter';
import { DOG_LEGS } from '../Dog/dogRig';
import type { DogState } from '../Dog/DogState';
import { disposeObject3D } from '../../../utils/disposeObject3D';
import { Hearts } from '../Effects/Hearts';

/** From farther away than this a puppy is not made out; nearer than that it has an outline. */
const DRAW_DISTANCE = 45;
const DETAIL_DISTANCE = 26;
/** It fits into a sphere of this size, with its shadow. */
const CULL_RADIUS = 1.6;
/** Running faster than this it lays its ears back. */
const RUN = 3.4;
/** How it holds out a paw: so far forward at the shoulder, bent so much, and how quickly. */
const PAW = { reach: 1.25, bend: 0.35, damping: 9, shake: 0.1, rate: 9 } as const;
/** Whoever is happy wriggles, so much and so often. */
const WRIGGLE = { roll: 0.13, rate: 15 } as const;
/** Its bow is a deep one, forelegs stretched out before it; and it looks up from there. */
const BOW = { pitch: -0.6, head: 0.5, damping: 8 } as const;
const BOW_SINK = (DOG_LEGS.hipZ - DOG_LEGS.shoulderZ) * Math.sin(-BOW.pitch);
const BOW_POSE = {
  lift: DOG_LEGS.drop * (Math.cos(BOW.pitch) - 1) + DOG_LEGS.hipZ * Math.sin(BOW.pitch),
  /** Straight legs whose paws reach the ground from where the shoulders are then. */
  forelegs: Math.acos(Math.max(1 - BOW_SINK / (DOG_LEGS.segment * 2), 0)) - BOW.pitch,
} as const;
/** A dog of scale 1 is as high as this, for what rises from it. */
const TALL = 0.95;

type Motion = { -readonly [Key in keyof DogMotion]: DogMotion[Key] };

/** What a puppy does, in terms of what every dog does; whether it is proud of it. */
const STATES: Readonly<Record<PuppyDoing, { state: DogState; proud?: true; lies?: true }>> = {
  rests: { state: 'IDLE' },
  sits: { state: 'IDLE', proud: true },
  follows: { state: 'RETURN_HOME' },
  lies: { state: 'IDLE', lies: true },
  sleeps: { state: 'IDLE', lies: true },
  // Nose down, rump up and tail going, as over a sandal.
  eats: { state: 'INSPECT_SANDAL' },
  puzzled: { state: 'NOTICE_PLAYER' },
  paw: { state: 'IDLE', proud: true },
  speaks: { state: 'BARK_REACT' },
  spins: { state: 'RETURN_HOME' },
  // Out of breath with joy, chest down and rump up.
  bows: { state: 'FLEE_PLAYER' },
  happy: { state: 'IDLE', proud: true },
  rides: { state: 'IDLE', proud: true },
};

/**
 * Shows a puppy: one that belongs to the player, to a friend, or to nobody yet. It is drawn as
 * every dog is, smaller and with a bigger head, and shaped anew when it has grown.
 */
export class PuppyView {
  readonly object = new Group();
  readonly #tones: DataTexture;
  readonly #hearts = new Hearts();
  readonly #culler = new ViewCuller();
  readonly #motion: Motion = { state: 'IDLE', speed: 0, turnSpeed: 0, attention: null };
  readonly #size = new Vector3();
  #look: PuppyLook | null = null;
  #character: DogCharacter | null = null;
  #animator: DogAnimator | null = null;
  #doing: PuppyDoing | null = null;
  #time = 0;
  #paw = 0;
  #bow = 0;
  #wriggle = 0;
  #seconds = 0;

  /** `tones` is the shared shading ramp; it stays the caller's to dispose. */
  constructor(tones: DataTexture) {
    this.#tones = tones;
    this.object.name = 'puppy';
    this.object.visible = false;
    this.object.add(this.#hearts.object);
  }

  /** Which puppy it is; null for none. */
  get look(): PuppyLook | null {
    return this.#look;
  }

  /** How it is posed right now; null while there is none. */
  get pose(): Readonly<DogPose> | null {
    return this.#animator?.pose ?? null;
  }

  /** Shows this puppy from now on, or none. */
  show(look: PuppyLook | null): void {
    const before = this.#look;
    this.#look = look;
    this.object.visible = look !== null;
    if (before?.coat === look?.coat && before?.stage === look?.stage) return;
    this.#clear();
    if (!look) return;
    const dogLook = puppyDogLook(look);
    this.#character = new DogCharacter(`puppy-${look.coat}`, dogLook, this.#tones);
    this.#animator = new DogAnimator({
      id: look.coat,
      personality: 'balanced',
      reaction: 'chase',
      runSpeed: PUPPY_WALK.fastest,
      look: dogLook,
    });
    this.object.add(this.#character.object);
  }

  /**
   * Poses it for what it does, `seconds` after the last time. `attention` is the bearing of
   * whoever it looks at, against its facing.
   */
  update(
    doing: PuppyDoing,
    { speed, turnSpeed }: { readonly speed: number; readonly turnSpeed: number },
    attention: number | null,
    seconds: number,
  ): void {
    const [character, animator] = [this.#character, this.#animator];
    if (!character || !animator) return;
    if (doing !== this.#doing && doing === 'happy') this.#hearts.start();
    this.#doing = doing;
    this.#time += seconds;
    this.#seconds = seconds;
    const { state, proud, lies } = STATES[doing];
    const motion = this.#motion;
    motion.state = doing === 'follows' && speed > RUN ? 'CHASE_PLAYER' : state;
    motion.speed = doing === 'follows' ? speed : 0;
    motion.turnSpeed = turnSpeed;
    motion.attention = attention;
    motion.trophy = proud === true;
    motion.asleep = lies === true;
    animator.step(seconds, motion);
    this.#gesture(animator.pose, doing, seconds);
    character.applyPose(animator.pose);
    character.shutEyes(doing === 'sleeps' && animator.asleep);
  }

  /** It is here, on its feet or wherever it sits. */
  place(position: Readonly<Vector3>, facing: number): void {
    this.object.position.copy(position);
    this.object.rotation.set(0, facing, 0);
  }

  /** It sits in the basket of a bicycle, which has been posed for this frame. */
  sitIn(basket: Object3D): void {
    basket.updateWorldMatrix(true, false);
    basket.matrixWorld.decompose(this.object.position, this.object.quaternion, this.#size);
  }

  /** Leaves it out where it cannot be made out. Call after the camera has been placed. */
  cull(camera: Camera): void {
    const look = this.#look;
    if (!look || !this.#character) return;
    const { position } = this.object;
    const away = position.distanceTo(camera.position);
    this.#culler.set(camera);
    this.object.visible = away < DRAW_DISTANCE && this.#culler.sees(position, CULL_RADIUS);
    this.#character.setDetail(away < DETAIL_DISTANCE, away < DETAIL_DISTANCE);
    // The hearts face whoever looks, whichever way the puppy does.
    this.#hearts.object.rotation.y = -this.object.rotation.y;
    this.#hearts.update(this.#seconds, TALL * puppyDogLook(look).scale, camera);
    this.#seconds = 0;
  }

  /** Releases everything that belongs to it alone. */
  dispose(): void {
    this.#clear();
    disposeObject3D(this.#hearts.object);
    this.#hearts.object.dispose();
  }

  /** What a puppy does as no other dog does: it holds out a paw, bows, and wriggles with joy. */
  #gesture(pose: DogPose, doing: PuppyDoing, seconds: number): void {
    const { damp, lerp } = MathUtils;
    this.#paw = damp(this.#paw, doing === 'paw' ? 1 : 0, PAW.damping, seconds);
    this.#wriggle = damp(this.#wriggle, doing === 'happy' ? 1 : 0, PAW.damping, seconds);
    if (this.#paw > 0.01) {
      const shake = Math.sin(this.#time * PAW.rate) * PAW.shake;
      pose.frontRightLeg = lerp(pose.frontRightLeg, PAW.reach + shake, this.#paw);
      pose.frontRightKnee = lerp(pose.frontRightKnee, PAW.bend, this.#paw);
    }
    this.#bow = damp(this.#bow, doing === 'bows' ? 1 : 0, BOW.damping, seconds);
    if (this.#bow > 0.01) {
      const bow = this.#bow;
      pose.bodyLift = lerp(pose.bodyLift, BOW_POSE.lift, bow);
      pose.bodyPitch = lerp(pose.bodyPitch, BOW.pitch, bow);
      pose.headPitch = lerp(pose.headPitch, BOW.head, bow);
      pose.frontLeftLeg = lerp(pose.frontLeftLeg, BOW_POSE.forelegs, bow);
      pose.frontRightLeg = lerp(pose.frontRightLeg, BOW_POSE.forelegs, bow);
      pose.frontLeftKnee = lerp(pose.frontLeftKnee, 0, bow);
      pose.frontRightKnee = lerp(pose.frontRightKnee, 0, bow);
      pose.hindLeftLeg = lerp(pose.hindLeftLeg, -BOW.pitch, bow);
      pose.hindRightLeg = lerp(pose.hindRightLeg, -BOW.pitch, bow);
      pose.hindLeftKnee = lerp(pose.hindLeftKnee, 0, bow);
      pose.hindRightKnee = lerp(pose.hindRightKnee, 0, bow);
    }
    if (this.#wriggle > 0.01) {
      const wriggle = Math.sin(this.#time * WRIGGLE.rate) * WRIGGLE.roll * this.#wriggle;
      pose.bodyRoll += wriggle;
      pose.headTilt -= wriggle * 1.5;
    }
  }

  #clear(): void {
    const character = this.#character;
    this.#character = null;
    this.#animator = null;
    if (!character) return;
    this.object.remove(character.object);
    character.dispose();
    disposeObject3D(character.object);
  }
}
