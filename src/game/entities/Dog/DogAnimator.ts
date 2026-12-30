import { MathUtils } from 'three';
import { DOG_LOOKS, type DogLook, type DogLookId } from '../../../data/dogLooks';
import type { DogProfile } from '../../../data/dogs';
import { hashString } from '../../../utils/hashString';
import { chew, flatOut, liftPaw, rearUp, stretchPaw } from './dogGestures';
import { AT_REST, CURIOUS, idleMood, MOODS, PONDERS, type Mood } from './dogMoods';
import { createDogPose, type DogPose } from './dogPose';
import { DOG_LEGS } from './dogRig';
import type { DogState } from './DogState';

export type { DogPose } from './dogPose';

/** What of a dog has a say in how it moves; every profile has it. */
export interface DogBuild extends Pick<DogProfile, 'id' | 'personality' | 'reaction' | 'runSpeed'> {
  /** What it looks like, or the name of that. */
  readonly look: DogLookId | Pick<DogLook, 'scale' | 'wiggle'>;
}

/** What the animation is derived from; a dog's simulation provides it. */
export interface DogMotion {
  readonly state: DogState;
  /** Forward speed in m/s. */
  readonly speed: number;
  /** Change of facing in rad/s; positive turns left, like `Object3D.rotation.y`. */
  readonly turnSpeed: number;
  /**
   * Bearing of what holds the dog's attention, relative to its facing, in radians and positive to
   * its left. Null when there is nothing to look at.
   */
  readonly attention: number | null;
  /** Whether it has a scrap of cloth in its mouth, and is very pleased with itself. */
  readonly trophy?: boolean;
  /** Whether it sleeps, and whether it lies there awake. */
  readonly asleep?: boolean;
  readonly lies?: boolean;
  /** Whether it is only curious about what it looks at: it stays as it is, ears up. */
  readonly curious?: boolean;
  /** Something is going on over there that it cannot make head or tail of. */
  readonly puzzled?: boolean;
}

const TAU = Math.PI * 2;
/** Slower than this a dog counts as standing: it bays instead of chasing and bows instead of fleeing. */
const STANDING_SPEED = 0.3;
/** At this speed the legs are in full stride. */
const STRIDE_SPEED = 0.5;
/** How far the neck turns to either side. */
const ATTENTION_LIMIT = 1.2;
const BLEND_DAMPING = 10;
const LOOK_DAMPING = 9;
const SNIFF_DAMPING = 6;
const LEAN_DAMPING = 8;
/** Changing between trot and gallop takes a few strides, or the legs would jump to their new beat. */
const GALLOP_DAMPING = 5;
const BARKS_PER_SECOND = 3;
/** How quickly the head shakes at a tug, in radians per second, and how often the dog heaves. */
const SHAKE_RATE = 24;
const HEAVES_PER_SECOND = 1.7;
/** How far it leans back from its paws while it hauls, and how much more with every heave. */
const HAUL = [0.07, 0.06] as const;
const PANTS_PER_SECOND = 4.5;
/** Lying down it sinks so far, its hind legs folded under it, and leans a little to one side. */
const LYING = { sink: 0.2, thigh: 1.35, roll: 0.1, damping: 3.5, breath: 0.006 } as const;
/** From this far down it rolls over onto its side, and how quickly. */
const ROLLS = { from: 0.93, over: 2.6 } as const;
/** So long it stays up on its hind legs, out of so many seconds. */
const DANCE = { every: 4.3, up: 3, damping: 7 } as const;
/** Ground covered by one cycle of the legs of a medium dog, walking and at full speed. */
const STRIDE_LENGTH = [0.7, 1.8] as const;
/** Share of full speed where the trot starts to turn into a gallop, and where it is one. */
const GALLOP_RANGE = [0.55, 0.85] as const;
/** Front and hind pair land a little apart at a gallop. */
const GALLOP_SPLIT = 0.3;
/** How far the body tips back to sit, rump on the ground. */
const SIT_PITCH = 0.5;
/** Less of a posture than this is as good as none: from here on it may go over into the other. */
const UPRIGHT = 0.25;
/** How far it tips forward into a play bow, chest on the ground and rump in the air. */
const BOW_PITCH = -0.45;

/**
 * Procedural sit, stroll, trot, gallop, bark, pant, sniff and play bow, derived from what the dog is
 * doing. Time only advances through `step`, so the same input always gives the same poses.
 */
export class DogAnimator {
  readonly pose: DogPose = createDogPose();
  readonly #runSpeed: number;
  /** Small dogs take shorter, quicker steps. */
  readonly #strideScale: number;
  /** How much of its rump goes along with its tail. */
  readonly #wiggle: number;
  readonly #idle: Mood;
  readonly #asleep: Mood;
  #sleeps = false;
  readonly #begging: Mood;
  readonly #curious: Mood;
  readonly #barking: Mood;
  /** Sets this dog's idle rhythm apart from the others'. */
  readonly #offset: number;
  #time = 0;
  #stride = 0;
  #wagPhase = 0;
  #barkPhase = 0;
  #pantPhase = 0;
  /** 0 standing still, 1 at full speed. */
  #effort = 0;
  /** 0 legs at rest, 1 in full stride. */
  #gait = 0;
  /** 0 trotting on diagonal pairs, 1 galloping. */
  #gallop = 0;
  #sit: number;
  #bow = 0;
  #lie = 0;
  #side = 0;
  #begs = 0;
  #points = 0;
  #rears = 0;
  #chew = 0;
  #bark = 0;
  #pant = 0;
  #tug = 0;
  #tugTime = 0;
  #sniff = 0;
  #fidget: number;
  #headYaw = 0;
  #headPitch: number;
  #tilt: number;
  #ears: number;
  #tailLift: number;
  #wag: number;
  #wagRate: number;
  #jaw = 0;
  #roll = 0;

  constructor(profile: DogBuild) {
    const { look, personality } = profile;
    const { scale, wiggle = 0 }: Pick<DogLook, 'scale' | 'wiggle'> =
      typeof look === 'string' ? DOG_LOOKS[look] : look;
    this.#runSpeed = profile.runSpeed;
    this.#strideScale = 0.5 + 0.5 * scale;
    this.#wiggle = wiggle;
    this.#idle = idleMood(personality);
    // Whoever sleeps through everything else does it with all four legs stretched out.
    this.#asleep = personality === 'sleepy' ? MOODS.sprawling : MOODS.sleeping;
    this.#begging = personality === 'curious' ? MOODS.dancing : MOODS.begging;
    // A dog that will run away yips from half a play bow instead of standing its ground.
    this.#barking =
      profile.reaction === 'flee'
        ? { ...MOODS.barking, bow: 0.7, tailLift: 0.8, wag: 0.5 }
        : MOODS.barking;
    this.#offset = ((hashString(profile.id) % 1000) / 1000) * TAU;

    // Starts out settled in its idle posture instead of easing into it on the first frames.
    this.#curious = { ...this.#idle, ...CURIOUS };
    this.#sit = this.#idle.sit;
    this.#fidget = this.#idle.fidget;
    this.#headPitch = this.#idle.headPitch;
    this.#tilt = this.#idle.tilt;
    this.#ears = this.#idle.ears;
    this.#tailLift = this.#idle.tailLift;
    this.#wag = this.#idle.wag;
    this.#wagRate = this.#idle.wagRate;
    this.#updatePose();
  }

  /** Whether it lies there with its eyes shut. */
  get asleep(): boolean {
    return this.#sleeps && this.#lie > 0.8;
  }

  step(dt: number, motion: DogMotion): void {
    const { damp, clamp, lerp, smoothstep } = MathUtils;
    const { speed, turnSpeed } = motion;
    const standing = speed < STANDING_SPEED;
    const wonders = motion.puzzled === true && standing && AT_REST.includes(motion.state);
    const mood =
      motion.asleep === true
        ? this.#asleep
        : wonders
          ? MOODS.puzzled
          : motion.curious === true
            ? this.#curious
            : motion.lies === true
              ? MOODS.lying
              : this.#moodFor(motion.state, standing, motion.trophy === true);
    const effort = clamp(speed / this.#runSpeed, 0, 1);
    this.#sleeps = motion.asleep === true;
    this.#time += dt;

    this.#effort = damp(this.#effort, effort, BLEND_DAMPING, dt);
    this.#gait = damp(this.#gait, clamp(speed / STRIDE_SPEED, 0, 1), BLEND_DAMPING, dt);
    this.#gallop = damp(this.#gallop, smoothstep(effort, ...GALLOP_RANGE), GALLOP_DAMPING, dt);
    const strideLength = this.#strideScale * lerp(...STRIDE_LENGTH, this.#effort);
    this.#stride += (speed / strideLength) * TAU * dt;

    // Every bout of barking starts with its wind-up; nothing shows of the jump back to it.
    if (mood.bark > 0 && this.#bark < 0.05) this.#barkPhase = 0;
    this.#barkPhase += BARKS_PER_SECOND * dt;
    if (mood.tug > 0 && this.#tug < 0.05) this.#tugTime = 0;
    this.#tugTime += dt;
    this.#pantPhase += PANTS_PER_SECOND * TAU * dt;
    this.#wagRate = damp(this.#wagRate, mood.wagRate, BLEND_DAMPING, dt);
    this.#wagPhase += this.#wagRate * TAU * dt;

    // Up from one before down into the other: on the way through, all four legs would fold at once.
    const [sits, bows] = [this.#sit > UPRIGHT, this.#bow > UPRIGHT];
    this.#sit = damp(this.#sit, bows ? 0 : mood.sit, BLEND_DAMPING, dt);
    this.#bow = damp(this.#bow, sits ? 0 : mood.bow, BLEND_DAMPING, dt);
    // Down slowly, and up in no time.
    this.#lie = damp(this.#lie, mood.lie, mood.lie > 0 ? LYING.damping : BLEND_DAMPING, dt);
    // It rolls over once it is down, and has its legs under it again before it gets up.
    const rolls = this.#lie > ROLLS.from ? mood.side : 0;
    this.#side = damp(this.#side, rolls, rolls > 0 ? ROLLS.over : BLEND_DAMPING, dt);
    this.#begs = damp(this.#begs, mood.begs, BLEND_DAMPING, dt);
    this.#points = damp(this.#points, mood.points, BLEND_DAMPING, dt);
    // Nobody stands on two legs for ever: every so often it comes down, and gets up again.
    const up = (this.#time + this.#offset) % DANCE.every < DANCE.up ? mood.rears : 0;
    this.#rears = damp(this.#rears, sits || bows ? 0 : up, DANCE.damping, dt);
    this.#chew = damp(this.#chew, mood.chew, BLEND_DAMPING, dt);
    this.#bark = damp(this.#bark, mood.bark, BLEND_DAMPING, dt);
    this.#pant = damp(this.#pant, mood.pant, BLEND_DAMPING, dt);
    this.#tug = damp(this.#tug, mood.tug, BLEND_DAMPING, dt);
    this.#fidget = damp(this.#fidget, mood.fidget, BLEND_DAMPING, dt);
    this.#headPitch = damp(this.#headPitch, mood.headPitch, BLEND_DAMPING, dt);
    this.#ears = damp(this.#ears, mood.ears, BLEND_DAMPING, dt);
    this.#tailLift = damp(this.#tailLift, mood.tailLift, BLEND_DAMPING, dt);
    this.#wag = damp(this.#wag, mood.wag, BLEND_DAMPING, dt);
    this.#jaw = damp(this.#jaw, mood.jaw, BLEND_DAMPING, dt);

    const nosing =
      mood.sniff === 'always' ||
      (mood.sniff === 'sometimes' && Math.sin(this.#time * 0.9 + this.#offset) > 0.2);
    this.#sniff = damp(this.#sniff, nosing ? 1 : 0, SNIFF_DAMPING, dt);

    const attention = clamp(motion.attention ?? 0, -ATTENTION_LIMIT, ATTENTION_LIMIT);
    const yaw =
      mood.gaze * attention +
      mood.browse * 0.5 * Math.sin(this.#time * 0.6 + this.#offset) +
      mood.sweep * 0.9 * Math.sin(this.#time * 2.4) +
      // The head leads into a turn.
      clamp(turnSpeed * 0.06, -0.3, 0.3) * this.#gait;
    this.#headYaw = damp(this.#headYaw, yaw, LOOK_DAMPING, dt);
    // Cocks its head towards whatever it is looking at.
    const side = wonders ? Math.sin(this.#time * PONDERS + this.#offset) : attention;
    this.#tilt = damp(this.#tilt, side < 0 ? -mood.tilt : mood.tilt, BLEND_DAMPING, dt);
    this.#roll = damp(this.#roll, clamp(turnSpeed * speed * 0.012, -0.35, 0.35), LEAN_DAMPING, dt);

    this.#updatePose();
  }

  #moodFor(state: DogState, standing: boolean, trophy: boolean): Mood {
    switch (state) {
      case 'IDLE':
        return trophy ? MOODS.proud : this.#idle;
      case 'WANDER':
        return MOODS.strolling;
      case 'NOTICE_PLAYER':
        return MOODS.alert;
      case 'BARK_REACT':
        return this.#barking;
      case 'CHASE_PLAYER':
        // Brought to a stop, the player is out of reach: it bays from below.
        return standing ? MOODS.barking : MOODS.running;
      case 'TUG':
        return MOODS.tugging;
      case 'FLEE_PLAYER':
        // Far enough away it turns round and invites the player to try again.
        return standing ? MOODS.bowing : MOODS.fleeing;
      case 'SEARCH':
        return standing ? MOODS.scanning : MOODS.tracking;
      case 'INSPECT_SANDAL':
        return standing ? MOODS.sniffing : MOODS.running;
      case 'RETURN_HOME':
        return trophy ? MOODS.parading : MOODS.homing;
      case 'COOLDOWN':
        return trophy ? MOODS.proud : MOODS.panting;
      case 'BEG':
        return standing ? this.#begging : MOODS.hoping;
      case 'LISTEN':
        return MOODS.listening;
      case 'EAT':
        return standing ? MOODS.eating : MOODS.hoping;
      case 'SEE_OFF':
        // It stops at the hedge, and tells them what it thinks of them.
        return standing ? MOODS.barking : MOODS.running;
    }
  }

  #updatePose(): void {
    const { pose } = this;
    const { clamp, lerp, smoothstep } = MathUtils;
    const stride = this.#stride;
    const gait = this.#gait;
    const effort = this.#effort;
    const gallop = this.#gallop;

    // One bark: a short crouch, then the jaw snaps open while head and chest jump up.
    const beat = this.#barkPhase % 1;
    const crouch = smoothstep(beat, 0, 0.18) * (1 - smoothstep(beat, 0.18, 0.34)) * this.#bark;
    const snap = smoothstep(beat, 0.2, 0.36) * (1 - smoothstep(beat, 0.5, 0.9)) * this.#bark;
    const heave = Math.sin(this.#pantPhase) * this.#pant;
    const breathing = Math.sin(this.#time * 1.8 + this.#offset) * (1 - gait);
    const rock = Math.cos(stride) * 0.14 * gallop * gait;
    // A heave, then the head shakes what it has got hold of, then the next heave.
    const pull = Math.max(Math.sin(this.#tugTime * TAU * HEAVES_PER_SECOND), 0) * this.#tug;
    const shake = Math.sin(this.#tugTime * SHAKE_RATE) * (1 - pull) * this.#tug;
    const back = HAUL[0] * this.#tug + HAUL[1] * pull;

    // Sitting tips the body back and a bow tips it forward. The end that stays up keeps its legs
    // straight below it; the end that comes down folds its legs, thigh forward and paw flat on the
    // ground. Squaring the weights eases the first moment, when a joint bends fastest.
    const posture = this.#sit ** 2 * SIT_PITCH + this.#bow ** 2 * BOW_PITCH;
    const seated = posture >= 0;
    const sink = (DOG_LEGS.hipZ - DOG_LEGS.shoulderZ) * Math.abs(Math.sin(posture));
    const fold = Math.acos(clamp(1 - sink / DOG_LEGS.segment, -1, 1));
    const settle =
      DOG_LEGS.drop * (Math.cos(posture) - 1) +
      (seated ? DOG_LEGS.shoulderZ : DOG_LEGS.hipZ) * Math.sin(posture);

    // Flat on the ground the forelegs reach ahead, and the hind legs fold: thigh forward, hock back.
    const lie = this.#lie * (1 - this.#sit) * (1 - this.#bow);
    const { segment } = DOG_LEGS;
    const down = LYING.sink * lie;
    const forelegs = Math.acos(clamp(1 - down / (segment * 2), -1, 1));
    const thigh = LYING.thigh * lie;
    const hock = Math.acos(clamp(2 - down / segment - Math.cos(thigh), -1, 1));

    pose.bodyLift =
      settle -
      down +
      // Two small bumps per cycle at a trot, one long bound at a gallop.
      Math.abs(Math.cos(stride)) * 0.012 * gait * (1 - gallop) +
      Math.sin(stride) * 0.04 * gallop * gait +
      breathing * (0.004 + LYING.breath * lie) +
      heave * 0.005 +
      snap * 0.045 -
      crouch * 0.03 +
      Math.abs(Math.sin(this.#time * 5)) * 0.008 * this.#fidget * (1 - gait);
    pose.bodyBack = back;
    pose.bodyPitch = posture + rock + snap * 0.1 - this.#sniff * 0.05;
    pose.bodyRoll = this.#roll + shake * 0.09 + LYING.roll * lie;

    // Diagonal pairs move together at a trot; at a gallop the front pair, then the hind pair.
    const reach = lerp(0.3, 0.85, effort) * gait;
    const bend = lerp(0.5, 1.1, effort) * gait;
    const frontLeft = stride + GALLOP_SPLIT * gallop;
    const frontRight = stride + Math.PI + (Math.PI - GALLOP_SPLIT) * gallop;
    const hindLeft = stride + Math.PI + GALLOP_SPLIT * gallop;
    const hindRight = stride + (Math.PI - GALLOP_SPLIT) * gallop;
    const frontFold = seated ? 0 : fold;
    const hindFold = seated ? fold : 0;
    // Paws that are dug in stay where they are while the body leans back from them.
    const dug = Math.asin(back / (DOG_LEGS.segment * 2));
    const frontRest = frontFold - posture + dug + forelegs;
    const hindRest = hindFold - posture + dug + thigh;
    // The forepaws tuck up as a bark lifts the chest.
    const tuck = frontFold + snap * 0.5;
    pose.frontLeftLeg = frontRest + Math.sin(frontLeft) * reach;
    pose.frontRightLeg = frontRest + Math.sin(frontRight) * reach;
    pose.hindLeftLeg = hindRest + Math.sin(hindLeft) * reach;
    pose.hindRightLeg = hindRest + Math.sin(hindRight) * reach;
    // A leg is bent most while it swings forward, and straight when it pushes off.
    pose.frontLeftKnee = tuck + (0.5 + 0.5 * Math.cos(frontLeft)) * bend;
    pose.frontRightKnee = tuck + (0.5 + 0.5 * Math.cos(frontRight)) * bend;
    pose.hindLeftKnee = hindFold + thigh + hock + (0.5 + 0.5 * Math.cos(hindLeft)) * bend;
    pose.hindRightKnee = hindFold + thigh + hock + (0.5 + 0.5 * Math.cos(hindRight)) * bend;

    pose.headYaw = this.#headYaw + shake * 0.42;
    // The head stays level while the body tips back to sit, bows or rocks along.
    pose.headPitch =
      this.#headPitch -
      posture * 0.7 -
      rock * 0.6 -
      this.#sniff * 0.75 +
      snap * 0.4 -
      crouch * 0.1 +
      heave * 0.03 +
      pull * 0.18;
    pose.headTilt = this.#tilt + shake * 0.3;
    pose.jaw = clamp(
      Math.max(
        this.#jaw + Math.sin(stride * 2) * 0.08 * gait * this.#jaw,
        snap,
        this.#pant * 0.6 + heave * 0.15,
      ),
      0,
      1,
    );

    // Ears and tail bounce a little with every stride.
    const bounce = Math.sin(stride * 2) * gait;
    const ears = this.#ears + bounce * 0.12;
    pose.earLeft = clamp(ears + this.#tilt * 0.5, -1, 1);
    pose.earRight = clamp(ears - this.#tilt * 0.5, -1, 1);
    pose.tailLift = this.#tailLift + bounce * 0.06;
    const wag = Math.sin(this.#wagPhase) * this.#wag;
    pose.tailWag = wag;
    pose.bodyYaw = wag * this.#wiggle * (1 - gait * 0.5) * (1 - this.#lie);
    pose.headYaw -= pose.bodyYaw;

    const time = this.#time + this.#offset;
    pose.droop = 0;
    if (this.#side > 0.001) flatOut(pose, this.#side, time);
    if (this.#begs > 0.001) stretchPaw(pose, this.#begs * this.#sit, time);
    // Only of a dog that stands on all fours is there a paw to spare.
    const level = (1 - gait) * (1 - this.#bow) * (1 - this.#sit) * (1 - this.#lie);
    if (this.#points > 0.001) liftPaw(pose, this.#points * level, time);
    if (this.#rears > 0.001) rearUp(pose, this.#rears * (1 - gait), time);
    if (this.#chew > 0.001) chew(pose, this.#chew * (1 - gait), time);
  }
}
