import { MathUtils } from 'three';
import { hoe } from '../Villager/hoeing';
import { strokeOf, SWEEP } from '../Folk/sweeping';
import { LEVEL, TIP } from '../Folk/watering';
import type { PlayerPose } from './PlayerAnimator';

const { lerp, smoothstep } = MathUtils;

/**
 * What somebody does in a field: digs it over, waters it, cuts what is ripe; or waves a red cloth,
 * holds an empty belly, rubs whatever they have come down on, strokes a cat, or wheels a bicycle.
 * `setup`: puts up a camera on its three legs; and `fold`: takes it down again.
 */
export type Labour =
  'dig' | 'pour' | 'cut' | 'taunt' | 'belly' | 'sore' | 'stroke' | 'wheel' | 'setup' | 'fold';

/** One stroke of the hoe on its clock, which begins after the farmer's first rest. */
const DIG = { from: 11.4, stroke: 1.9 } as const;
const DAMPING = 14;
/** How quickly a hand goes to and fro over a cat. */
const STROKES = 3;

type Joint = keyof PlayerPose;
const ARMS: readonly Joint[] = [
  ...(['leftArm', 'rightArm', 'leftElbow', 'rightElbow'] as const),
  ...(['leftArmSpread', 'rightArmSpread', 'lean', 'twist', 'nod'] as const),
];
const LEGS: readonly Joint[] = [
  ...(['leftLeg', 'rightLeg', 'leftKnee', 'rightKnee', 'offsetZ'] as const),
];
const BODY: readonly Joint[] = [...ARMS, ...LEGS];
/** What takes the legs as well. */
const BENT: readonly Labour[] = ['dig', 'cut', 'stroke', 'setup', 'fold'];

/** With both hands: the can is tipped over the bed, and swung from one side to the other. */
function pour(pose: PlayerPose, progress: number): void {
  const tipped = smoothstep(progress, 0.05, 0.3) * (1 - smoothstep(progress, 0.85, 1));
  pose.lean = 0.08 + tipped * 0.16;
  pose.twist = 0.12 + Math.sin(progress * Math.PI * 2) * 0.2;
  pose.nod = -0.2;
  pose.rightArm = lerp(0.42, 0.95, tipped);
  pose.rightElbow = LEVEL - TIP * tipped + pose.lean - pose.rightArm;
  pose.rightArmSpread = lerp(0.08, -0.22, tipped);
  pose.leftArm = lerp(0.1, 1.12, tipped);
  pose.leftElbow = lerp(0.2, 0.5, tipped);
  pose.leftArmSpread = lerp(0.14, -0.42, tipped);
}

/** The left hand takes hold of a bunch, and the right one draws the sickle through it. */
function cut(pose: PlayerPose, progress: number): void {
  const draw = smoothstep(progress, 0.3, 0.6) * (1 - smoothstep(progress, 0.75, 1));
  pose.lean = 0.98 + draw * 0.08;
  pose.nod = -0.36;
  pose.leftLeg = 0.42;
  pose.rightLeg = -0.12;
  pose.leftKnee = 0.62;
  pose.rightKnee = 0.3;
  pose.leftArm = 1.75 - draw * 0.4;
  pose.leftElbow = 0.2 + draw * 0.5;
  pose.leftArmSpread = -0.1;
  pose.rightArm = 1.35 - draw * 0.35;
  pose.rightElbow = 0.3 + draw * 0.75;
  pose.rightArmSpread = 0.95 - draw * 1.05;
  pose.twist = draw * 0.4 - 0.2;
  pose.offsetZ = 0.05;
}

/** Olé! The cloth goes from side to side at arm's length, and one hops from foot to foot. */
function taunt(pose: PlayerPose, clock: number): void {
  const swing = Math.sin(clock * 9);
  pose.lean = 0.12;
  pose.nod = 0.06;
  pose.twist = swing * 0.3;
  pose.rightArm = 1.35 + Math.cos(clock * 9) * 0.12;
  pose.rightElbow = 0.18;
  pose.rightArmSpread = 0.35 + swing * 0.5;
  pose.leftArm = -0.35;
  pose.leftElbow = 1.6;
  pose.leftArmSpread = 0.7;
}

/** Both hands on an empty belly, bent over it a little; and it is rubbed, round and round. */
function belly(pose: PlayerPose, clock: number): void {
  const round = clock * 5;
  pose.lean = 0.24 + Math.sin(clock * 2.5) * 0.03;
  pose.nod = -0.3;
  pose.twist = 0;
  pose.rightArm = 0.42 + Math.sin(round) * 0.07;
  pose.rightElbow = 1.5 + Math.cos(round) * 0.12;
  pose.rightArmSpread = -0.62;
  pose.leftArm = 0.34;
  pose.leftElbow = 1.52;
  pose.leftArmSpread = -0.6;
}

/** Ui da! Both hands behind, where it hurts, and from one foot to the other with it. */
function sore(pose: PlayerPose, clock: number): void {
  const hop = Math.sin(clock * 9);
  pose.lean = 0.3;
  pose.nod = 0.3;
  pose.twist = hop * 0.12;
  pose.rightArm = -0.72 + Math.sin(clock * 14) * 0.08;
  pose.rightElbow = 0.75;
  pose.rightArmSpread = -0.2;
  pose.leftArm = -0.72 - Math.sin(clock * 14) * 0.08;
  pose.leftElbow = 0.75;
  pose.leftArmSpread = -0.2;
}

/** Down on their heels: the hand goes along the back of a cat, from its head to its tail. */
function stroke(pose: PlayerPose, clock: number): void {
  const along = Math.sin(clock * STROKES);
  pose.lean = 0.86;
  pose.nod = -0.3;
  pose.leftLeg = 1.05;
  pose.rightLeg = 0.5;
  pose.leftKnee = 1.5;
  pose.rightKnee = 1.35;
  pose.offsetZ = 0.06;
  pose.leftArm = 0.7;
  pose.leftElbow = 0.95;
  pose.leftArmSpread = 0.05;
  pose.rightArm = 1.32 + Math.cos(clock * STROKES * 2) * 0.05;
  pose.rightElbow = 0.12;
  pose.rightArmSpread = -0.12 + along * 0.3;
  pose.twist = along * 0.12;
}

/** Both hands on the handlebar of a bicycle that is walked along, wherever the feet go. */
function wheel(pose: PlayerPose): void {
  pose.lean = 0.16;
  pose.nod = -0.12;
  pose.twist = 0;
  pose.rightArm = 1.12;
  pose.rightElbow = 0.42;
  pose.rightArmSpread = -0.06;
  pose.leftArm = 1.2;
  pose.leftElbow = 0.3;
  pose.leftArmSpread = -0.1;
}

/**
 * A camera is put up: bent down one pulls its legs apart with both hands, comes up with it, and has
 * a look at what the lens sees, with one hand on the box while the other one turns the lens.
 */
function setUp(pose: PlayerPose, progress: number, clock: number): void {
  const risen = smoothstep(progress, 0.32, 0.52);
  const apart = smoothstep(progress, 0.06, 0.32) * (1 - risen);
  const fiddle = Math.sin(clock * 11) * risen;
  pose.lean = lerp(0.72, 0.2, risen);
  pose.nod = lerp(-0.3, -0.06, risen);
  pose.twist = Math.sin(progress * Math.PI * 4) * 0.08 * (1 - risen);
  pose.headYaw = 0;
  pose.leftLeg = lerp(0.5, 0.12, risen);
  pose.leftKnee = lerp(0.95, 0.16, risen);
  pose.rightLeg = lerp(0.16, 0, risen);
  pose.rightKnee = lerp(0.72, 0.06, risen);
  pose.offsetZ = lerp(0.05, 0, risen);
  pose.leftArm = lerp(1.12 - apart * 0.12, 1.42, risen);
  pose.leftElbow = lerp(0.3, 0.62, risen);
  pose.leftArmSpread = lerp(-0.26 + apart * 0.6, -0.12, risen);
  pose.rightArm = lerp(1.12 - apart * 0.12, 1.36 + fiddle * 0.05, risen);
  pose.rightElbow = lerp(0.3, 0.72 + fiddle * 0.08, risen);
  pose.rightArmSpread = lerp(-0.26 + apart * 0.6, -0.06 + fiddle * 0.05, risen);
}

/** Both hands on the broom, wherever the feet go: as those do who sweep for a living. */
export function sweep(pose: PlayerPose, clock: number): void {
  const swing = strokeOf(clock);
  pose.lean = 0.2;
  pose.twist = swing * SWEEP.twist;
  pose.rightArm = 1.09;
  pose.rightElbow = 0.28;
  pose.rightArmSpread = -0.53;
  pose.leftArm = 1.23;
  pose.leftElbow = 0.27;
  pose.leftArmSpread = -0.9;
  pose.nod = -0.16;
}

/** What somebody's body does while they work with a tool, laid over whatever it did before. */
export class WorkGesture {
  #what: Labour = 'dig';
  #timer = 0;
  #lasts = 1;
  #share = 0;
  #clock = 0;
  /** The clock of the broom while there is one, and how much of the pose belongs to it. */
  #stroke = 0;
  #sweep = 0;

  /** What they are at; null once it is done. */
  get doing(): Labour | null {
    return this.#timer > 0 ? this.#what : null;
  }

  start(what: Labour, seconds: number): void {
    this.#what = what;
    this.#timer = this.#lasts = seconds;
  }

  /** `sweeping` is the clock by which a broom goes; null without one. */
  step(dt: number, sweeping: number | null): void {
    this.#clock += dt;
    this.#timer = Math.max(this.#timer - dt, 0);
    this.#share = MathUtils.damp(this.#share, this.#timer > 0 ? 1 : 0, DAMPING, dt);
    this.#sweep = MathUtils.damp(this.#sweep, sweeping === null ? 0 : 1, DAMPING, dt);
    if (sweeping !== null) this.#stroke = sweeping;
  }

  /** Lays it over a pose. `scratch` is another one to work with; what is in it is lost. */
  pose(pose: PlayerPose, scratch: PlayerPose): void {
    if (this.#sweep > 1e-3) {
      Object.assign(scratch, pose);
      sweep(scratch, this.#stroke);
      for (const joint of ARMS) pose[joint] = lerp(pose[joint], scratch[joint], this.#sweep);
    }
    if (this.#share < 1e-3) return;
    const progress = 1 - this.#timer / this.#lasts;
    Object.assign(scratch, pose);
    if (this.#what === 'dig') hoe(scratch, DIG.from + progress * DIG.stroke, 1);
    else if (this.#what === 'pour') pour(scratch, progress);
    else if (this.#what === 'cut') cut(scratch, progress);
    else if (this.#what === 'taunt') taunt(scratch, this.#clock);
    else if (this.#what === 'belly') belly(scratch, this.#clock);
    else if (this.#what === 'sore') sore(scratch, this.#clock);
    else if (this.#what === 'stroke') stroke(scratch, this.#clock);
    else if (this.#what === 'wheel') wheel(scratch);
    else setUp(scratch, this.#what === 'setup' ? progress : 0.6 - progress * 0.6, this.#clock);
    const joints = BENT.includes(this.#what) ? BODY : ARMS;
    for (const joint of joints) pose[joint] = lerp(pose[joint], scratch[joint], this.#share);
  }
}
