import { MathUtils } from 'three';
import { DOG_LOOKS, type DogLook, type DogLookId } from '../../../data/dogLooks';
import type { DogProfile } from '../../../data/dogs';
import { hashString } from '../../../utils/hashString';
import { DOG_LEGS } from './dogRig';
import type { DogState } from './DogState';

/** What of a dog has a say in how it moves; every profile has it. */
export interface DogBuild extends Pick<DogProfile, 'id' | 'personality' | 'reaction' | 'runSpeed'> {
  /** What it looks like, or the name of that. */
  readonly look: DogLookId | Pick<DogLook, 'scale'>;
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
  /** Whether it sleeps. */
  readonly asleep?: boolean;
  /** Whether it is only curious about what it looks at: it stays as it is, ears up. */
  readonly curious?: boolean;
  /** Something is going on over there that it cannot make head or tail of. */
  readonly puzzled?: boolean;
}

/**
 * Joint angles in radians and offsets in meters for a dog of scale 1. The dog's left is the side
 * its left legs are on; forward is where the nose points.
 */
export interface DogPose {
  /** Height of the body above its standing height; negative crouches or sits. */
  bodyLift: number;
  /** How far the body leans back from where the paws are planted, in meters. */
  bodyBack: number;
  /** Pitch of the whole body, nose up for positive. */
  bodyPitch: number;
  /** Lean of the body, onto its left side for positive: a left turn leans left. */
  bodyRoll: number;
  /** Head against the body: turned to the left for positive. */
  headYaw: number;
  /** Nose up for positive. */
  headPitch: number;
  /** Head tipped onto its left ear for positive. */
  headTilt: number;
  /** 0 shut, 1 wide open. */
  jaw: number;
  /** -1 laid back, 0 relaxed, 1 pricked up. */
  earLeft: number;
  earRight: number;
  /** 0 carried as built, 1 raised high, -1 lowered between the hind legs. */
  tailLift: number;
  /** Sideways swing of the tail in radians, to the left for positive. */
  tailWag: number;
  /** Swing of each leg at the shoulder or hip, forward for positive. */
  frontLeftLeg: number;
  frontRightLeg: number;
  hindLeftLeg: number;
  hindRightLeg: number;
  /** Bend of each lower leg, 0 straight; the paw folds backwards. */
  frontLeftKnee: number;
  frontRightKnee: number;
  hindLeftKnee: number;
  hindRightKnee: number;
}

/** What a posture asks of the body. Every value is approached gradually, never set at once. */
interface Mood {
  /** 0 to 1: how far the dog sits, and how far it is down in a play bow. */
  readonly sit: number;
  readonly bow: number;
  /** 0 to 1: how far it lies down. */
  readonly lie: number;
  readonly bark: number;
  readonly pant: number;
  /** Hauling at something with its teeth: leaning back, shaking its head. */
  readonly tug: number;
  /** Nose to the ground; `sometimes` lowers it only now and then. */
  readonly sniff: 'never' | 'sometimes' | 'always';
  /** Head swinging from side to side, looking for something. */
  readonly sweep: number;
  /** How much the head turns to what holds the dog's attention. */
  readonly gaze: number;
  /** Idle looking around. */
  readonly browse: number;
  /** Restless little bounces. */
  readonly fidget: number;
  readonly headPitch: number;
  readonly tilt: number;
  readonly ears: number;
  readonly tailLift: number;
  /** Wag amplitude in radians and wags per second. */
  readonly wag: number;
  readonly wagRate: number;
  readonly jaw: number;
}

const CALM: Mood = {
  sit: 0,
  bow: 0,
  lie: 0,
  bark: 0,
  pant: 0,
  tug: 0,
  sniff: 'never',
  sweep: 0,
  gaze: 0,
  browse: 0,
  fidget: 0,
  headPitch: 0,
  tilt: 0,
  ears: 0,
  tailLift: 0.1,
  wag: 0.2,
  wagRate: 1.2,
  jaw: 0,
};

const MOODS = {
  sitting: { ...CALM, sit: 1, browse: 1, ears: 0.2, wag: 0.25 },
  // Flat on its belly, its chin on the ground.
  sleeping: { ...CALM, lie: 1, headPitch: -0.52, ears: -0.45, tailLift: -0.35, wag: 0 },
  standing: { ...CALM, browse: 1, fidget: 1, ears: 0.4, tailLift: 0.3, wag: 0.35, wagRate: 3 },
  strolling: { ...CALM, sniff: 'sometimes', tailLift: 0.25, wag: 0.3, wagRate: 2 },
  alert: { ...CALM, gaze: 1, headPitch: 0.3, tilt: 0.3, ears: 1, tailLift: 0.7, wag: 0 },
  // What on earth are they doing in there?
  puzzled: { ...CALM, gaze: 1, headPitch: -0.14, tilt: 0.5, ears: 1, tailLift: 0.35, wag: 0.1 },
  barking: {
    ...CALM,
    bark: 1,
    gaze: 1,
    headPitch: 0.15,
    ears: 0.6,
    tailLift: 0.6,
    wag: 0.15,
    wagRate: 5,
  },
  running: { ...CALM, gaze: 0.3, ears: -0.8, tailLift: 0.3, wag: 0.08, wagRate: 4, jaw: 0.45 },
  // Teeth in a pair of shorts, chest low, rump high, and the best game there is.
  tugging: {
    ...CALM,
    bow: 0.95,
    tug: 1,
    headPitch: -0.12,
    ears: -0.7,
    tailLift: 1,
    wag: 0.75,
    wagRate: 6.5,
    jaw: 0.2,
  },
  // Look what I have got: sitting tall with the scrap in its mouth, for all to see.
  proud: {
    ...CALM,
    sit: 1,
    gaze: 0.8,
    headPitch: 0.35,
    tilt: 0.12,
    ears: 0.9,
    tailLift: 0.7,
    wag: 0.8,
    wagRate: 5,
    jaw: 0.16,
  },
  // And home with it, head high.
  parading: {
    ...CALM,
    headPitch: 0.3,
    ears: 0.8,
    tailLift: 1,
    wag: 0.55,
    wagRate: 4,
    jaw: 0.16,
  },
  fleeing: { ...CALM, ears: -1, tailLift: -0.8, wag: 0, jaw: 0.25 },
  bowing: {
    ...CALM,
    bow: 1,
    gaze: 1,
    headPitch: 0.2,
    ears: 0.8,
    tailLift: 0.9,
    wag: 0.6,
    wagRate: 6,
    jaw: 0.3,
  },
  tracking: { ...CALM, sniff: 'always', ears: 0.3, tailLift: 0.2, wag: 0.1, wagRate: 3 },
  scanning: { ...CALM, sweep: 1, headPitch: 0.15, ears: 0.8, tailLift: 0.4, wag: 0 },
  // Nose on a sandal, rump up, tail going: this is the best thing that has happened all day.
  sniffing: {
    ...CALM,
    bow: 0.55,
    sniff: 'always',
    ears: 0.9,
    tailLift: 0.9,
    wag: 0.7,
    wagRate: 6,
  },
  homing: { ...CALM, tailLift: 0.15, wag: 0.35, wagRate: 2.5 },
  panting: { ...CALM, sit: 1, pant: 1, gaze: 0.5, ears: -0.2, tailLift: 0, wag: 0.3, wagRate: 1.5 },
} as const satisfies Record<string, Mood>;

/** What is that? Sitting or standing as before, but with ears pricked and the head to one side. */
const CURIOUS = { gaze: 1, browse: 0, headPitch: 0.24, tilt: 0.3, ears: 1, wag: 0.5, wagRate: 4 };
/** What a dog breaks off to have a look at something. */
const AT_REST: readonly DogState[] = ['IDLE', 'WANDER', 'NOTICE_PLAYER', 'COOLDOWN'];
/** Its head goes from one side to the other this quickly while it thinks about it. */
const PONDERS = 2.6;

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
  readonly pose: DogPose = {
    bodyLift: 0,
    bodyBack: 0,
    bodyPitch: 0,
    bodyRoll: 0,
    headYaw: 0,
    headPitch: 0,
    headTilt: 0,
    jaw: 0,
    earLeft: 0,
    earRight: 0,
    tailLift: 0,
    tailWag: 0,
    frontLeftLeg: 0,
    frontRightLeg: 0,
    hindLeftLeg: 0,
    hindRightLeg: 0,
    frontLeftKnee: 0,
    frontRightKnee: 0,
    hindLeftKnee: 0,
    hindRightKnee: 0,
  };
  readonly #runSpeed: number;
  /** Small dogs take shorter, quicker steps. */
  readonly #strideScale: number;
  readonly #idle: Mood;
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
    const { look } = profile;
    const { scale } = typeof look === 'string' ? DOG_LOOKS[look] : look;
    this.#runSpeed = profile.runSpeed;
    this.#strideScale = 0.5 + 0.5 * scale;
    this.#idle = idleMood(profile);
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
    return this.#lie > 0.8;
  }

  step(dt: number, motion: DogMotion): void {
    const { damp, clamp, lerp, smoothstep } = MathUtils;
    const { speed, turnSpeed } = motion;
    const standing = speed < STANDING_SPEED;
    const wonders = motion.puzzled === true && standing && AT_REST.includes(motion.state);
    const mood =
      motion.asleep === true
        ? MOODS.sleeping
        : wonders
          ? MOODS.puzzled
          : motion.curious === true
            ? this.#curious
            : this.#moodFor(motion.state, standing, motion.trophy === true);
    const effort = clamp(speed / this.#runSpeed, 0, 1);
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
    pose.tailWag = Math.sin(this.#wagPhase) * this.#wag;
  }
}

/** How a dog waits while nothing is going on. */
function idleMood({ personality }: DogBuild): Mood {
  switch (personality) {
    case 'balanced':
      return MOODS.sitting;
    case 'sleepy':
      return { ...MOODS.sitting, browse: 0.4, headPitch: -0.3, ears: -0.2, wag: 0.05 };
    case 'sprinter':
      return MOODS.standing;
    case 'curious':
      return { ...MOODS.standing, fidget: 0, tilt: 0.2, wagRate: 2 };
  }
}
