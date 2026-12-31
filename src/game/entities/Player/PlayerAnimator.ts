import { MathUtils } from 'three';
import { EMOTE_STILL, EMOTE_TIME, type EmoteId } from '../../../data/emotes';
import type { ExpressionId } from '../../../data/expressions';
import { PLAYER_CONFIG } from '../../../data/playerConfig';
import type { Tumbling } from '../../ditch/Tumble';
import { BICYCLE_SHAPE } from '../Bicycle/bicycleShape';
import { atBoard, idleSowing, type Sowing } from '../Figure/boardPoses';
import { holdOut, restingArms, type Arms } from '../Figure/dealPoses';
import { poseInHut } from '../Figure/choiPoses';
import { countAtPillar, pointAhead } from '../Figure/hidePoses';
import { holdInPrayer, kneelInPrayer, reachInPrayer, standInPrayer } from '../Figure/prayerPoses';
import { foldArms, hideEyes } from '../Figure/raidPoses';
import { haul, topple } from '../Figure/ropePoses';
import { coverUp, scramble } from '../Figure/tugPoses';
import { limb, solveLimb } from '../Figure/limb';
import {
  AT_EASE,
  drinkUp,
  SEATED_HIPS,
  sitInSaddle,
  type Cycling,
  type Pedalling,
} from '../Figure/saddlePoses';
import { lie } from '../Figure/sleepPoses';
import { craftLantern } from '../Figure/lanternPoses';
import { wishWell, wrapCake } from '../Figure/tetPoses';
import { cannonball, holdRing, swim } from '../Figure/swimPoses';
import { emote } from './emotePoses';
import { Feelings, type BodyCues, type Deed } from './Feelings';
import { paddle } from './paddlePose';
import type { HutActing } from '../../pastimes/fair/choiActing';
import { easyStroke } from '../../pastimes/race/raceBeat';
import type { RaceMoment } from '../../pastimes/race/raceDoing';
import { crewPose } from '../Race/racePoses';
import { RousingGesture } from './RousingGesture';
import { HeistGestures, type HeistActing } from './HeistGestures';
import { SneakGestures } from './SneakGestures';
import { StockGestures, type StockActing } from './StockGestures';
import { StormGesture } from './StormGesture';
import { HelpingGesture, type Helping } from './HelpingGesture';
import { TumbleGesture } from './TumbleGesture';
import { WorkGesture, type Labour } from './WorkGesture';
import { pluck, PLUCK_DURATION, stoop, STOOP_DURATION } from './workPoses';
import {
  HAND_DROP,
  HIP_HEIGHT,
  SEAT_DEPTH,
  SHIN_LENGTH,
  SHOULDER_HEIGHT,
  THIGH_LENGTH,
  UPPER_ARM_LENGTH,
} from './playerRig';

/**
 * Sitting on something: broad, like the back of a buffalo, with dangling legs; or on a stool,
 * with a fishing rod in both hands, with a bowl and chopsticks, or `playing` at a board on the
 * ground; or in a boat, with a paddle.
 * `pillion`: astride the rack of a bicycle, holding on to whoever rides it. `lying`: in bed, on
 * one's back. At the pagoda: the palms together, on one's feet or knees, or both hands around
 * something that is offered and then put down. `hutted`: in a hut of bài chòi, or on its ladder.
 */
export type Posture =
  | ('perched' | 'angling' | 'dining' | 'paddling' | 'playing' | 'pillion' | 'lying' | 'hutted')
  | DevoutPosture;
/**
 * With the whole body: at the pagoda, and with the face to a pillar, counting. `dozing`: on the edge
 * of bà Tám's bed, with both hands over the eyes. `sorry`: with folded arms. `hauling`: on a rope;
 * and `toppled`, once there is nobody left who holds on to its other end. `wishing`: a bow with
 * folded arms, for somebody old; `wrapping` cakes, or `crafting` a lantern, on a mat.
 */
export type DevoutPosture = (typeof DEVOUT_POSTURES)[number];

const DEVOUT_POSTURES = [
  ...(['praying', 'kneeling', 'offering', 'reaching', 'counting'] as const),
  ...(['dozing', 'sorry', 'hauling', 'toppled', 'wishing'] as const),
  ...(['wrapping', 'crafting'] as const),
] as const;

/** What the animation is derived from; a `PlayerController` provides the first two. */
export interface PlayerMotion {
  readonly horizontalSpeed: number;
  readonly grounded: boolean;
  /** On a bicycle: the angle of its cranks and how far its handlebar is turned, -1 to 1. */
  readonly riding?: boolean;
  readonly crank?: number;
  readonly steering?: number;
  /** And in a race: whatever else they do on it; null while they only ride. */
  readonly cycling?: Readonly<Cycling> | null;
  /** How far a glass is on the way to the mouth, 0 to 1; null without one. */
  readonly sipping?: number | null;
  readonly posture?: Posture | null;
  /** Something hangs from the left hand, which is held up for it. */
  readonly laden?: boolean;
  /** At the pagoda: how deep the bow is, or how high something is raised, 0 to 1. */
  readonly gesture?: number;
  /** What the arms do for somebody one trades with; null with nobody. */
  readonly arms?: Readonly<Arms> | null;
  /** At a board on the ground: what the hand does that drops the stones. */
  readonly sowing?: Readonly<Sowing> | null;
  /** How far above the feet the water stands that they swim in; null on their feet. */
  readonly afloat?: number | null;
  /** In the air over deep water. */
  readonly plunging?: boolean;
  /** With a swim ring round the waist. */
  readonly ringed?: boolean;
  /** On tiptoe, where nobody is to hear them; and with both arms round what they carry off. */
  readonly creeping?: boolean;
  readonly armful?: boolean;
  /** In a round of lấy lại dép: what they are at there; null anywhere else. */
  readonly heist?: Readonly<HeistActing> | null;
  /** Behind the house: what they do for their hens, ducks and pigs; null anywhere else. */
  readonly stock?: Readonly<StockActing> | null;
  /** With a broom in both hands: the clock by which it goes; null without one. */
  readonly sweeping?: number | null;
  /** In a boat of the race: what its crew is at, and on which side they paddle; null elsewhere. */
  readonly race?: RaceMoment | null;
  /** In a storm: whether it rains on them, or on the roof over them, and how a clap scares them. */
  readonly weather?: Downpour | null;
  /** They fall into a ditch, sit in it or get out: how far that has got; null for nobody else. */
  readonly tumbling?: Tumbling | null;
  /** They pull somebody else out of one; null for whoever helps nobody. */
  readonly helping?: Helping | null;
  /** In a hut of bài chòi, or on the ladder up to it: what they do there; null anywhere else. */
  readonly choi?: Readonly<HutActing> | null;
  /** What is on their mind, for whenever their body has nothing to say about it. */
  readonly mood?: ExpressionId | null;
}

/** Rain, as somebody has it who is out in it or under a roof. */
export interface Downpour {
  readonly wet: boolean;
  readonly dry: boolean;
  /** From 1, right after a clap overhead, to 0. */
  readonly fright: number;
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
  /** How far the head is tipped, up for positive, and the whole body at the hips, back for it. */
  nod: number;
  tilt: number;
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
const DEVOUT: Readonly<Record<DevoutPosture, (pose: PlayerPose, share: number) => void>> = {
  praying: standInPrayer,
  kneeling: kneelInPrayer,
  offering: holdInPrayer,
  reaching: reachInPrayer,
  counting: countAtPillar,
  dozing: (pose, share) => {
    hideEyes(pose, DAY_BED, share);
  },
  sorry: (pose) => {
    foldArms(pose);
  },
  hauling: haul,
  toppled: topple,
  wishing: wishWell,
  wrapping: wrapCake,
  crafting: craftLantern,
};
/** The edge of a day bed, behind whoever stands before it. */
const DAY_BED = { height: 0.42, behind: 0.3 } as const;
const DEVOUT_DAMPING = 7;
const BLEND_DAMPING = 14;
const LANDING_DAMPING = 11;
const THROW_DURATION = 0.36;
const KICK_DURATION = 0.34;
const POINT_DURATION = 0.95;
const BITE_DURATION = 0.42;
/** One stroke with the paddle, there and back. */
const STROKE_DURATION = 0.72;
/**
 * Getting on and off is quick, in seconds: nobody hovers between the ground and the saddle. It
 * is eased at both ends, so that no joint snaps in the step in which it begins.
 */
const RIDE_TIME = 0.2;
/** On the rack, a little higher; and there, below their shoulders, is the waist of the rider. */
const PILLION_HIPS = BICYCLE_SHAPE.rack.y + SEAT_DEPTH;
const WAIST = { y: SEATED_HIPS + 0.14, ahead: 0.27 } as const;
/** How far they lean, at rest and at full speed. */
const PILLION_LEAN = [0.04, 0.17] as const;

/** Strokes in a second: treading water, and so many more at full speed. */
const SWIM_STROKES = [0.62, 0.62] as const;
/** From this speed on somebody is stretched out in the water; faster, breaststroke turns to crawl. */
const SWIM_PACE = { stretched: 1.1, breast: 2.05, crawl: 2.9 } as const;
/** Seconds that a jump into the water keeps one under it. */
const DUNK_TIME = 0.95;

/** Somebody who stands with their arms at their sides. */
export function createPose(): PlayerPose {
  return {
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
    nod: 0,
    tilt: 0,
    bob: 0,
    offsetZ: 0,
    squash: 0,
  };
}
/** What a posture of prayer has a say in; the head still turns, and feet still land. */
const DEVOUT_JOINTS = [
  'leftLeg',
  'rightLeg',
  'leftKnee',
  'rightKnee',
  'leftArm',
  'rightArm',
  'leftElbow',
  'rightElbow',
  'leftArmSpread',
  'rightArmSpread',
  'lean',
  'twist',
  'nod',
  'bob',
  'offsetZ',
] as const satisfies readonly (keyof PlayerPose)[];

/** What hands behind the back have a say in, and what being held by the shorts does. */
const COVER_JOINTS = [
  'leftArm',
  'rightArm',
  'leftElbow',
  'rightElbow',
  'leftArmSpread',
  'rightArmSpread',
] as const satisfies readonly (keyof PlayerPose)[];
const SCRAMBLE_JOINTS = [...DEVOUT_JOINTS, 'headYaw'] as const;
/** In the saddle only the upper half of somebody can struggle. */
const RIDER_JOINTS = [...COVER_JOINTS, 'lean', 'twist', 'headYaw'] as const;

/**
 * Procedural idle, walk, run, jump, land, wave, throw, kick, startle and riding a bicycle, derived from
 * the controller's motion.
 */
export class PlayerAnimator {
  readonly pose = createPose();
  readonly #devout = createPose();
  readonly #plight = createPose();
  #time = 0;
  #stride = 0;
  /** 0 standing, 1 sprinting. */
  #effort = 0;
  /** 0 on the ground, 1 in the air. */
  #air = 0;
  #squash = 0;
  #waveTimer = 0;
  #wave = 0;
  /** What they show off, for how long they have, and how much of it shows. */
  #emote: Exclude<EmoteId, 'wave'> = 'clap';
  #emoteTime = Infinity;
  /** How far on it was when it was last to be seen: whoever stops halfway fades out from there. */
  #emoteShown = 0;
  #emoteAmount = 0;
  #startleTimer = 0;
  #startle = 0;
  /** Whether a dog holds on to the shorts, for how long it has, and how much of that shows. */
  #held = false;
  #heldTime = 0;
  #struggle = 0;
  #coverTimer = 0;
  #cover = 0;
  #throwTimer = 0;
  #throw = 0;
  #kickTimer = 0;
  #pointTimer = 0;
  #point = 0;
  #kick = 0;
  /** At work, bent over a paddy or a hedge of tea. */
  #stoopTimer = 0;
  #pluckTimer = 0;
  /** What the arms do while something goes from hand to hand. */
  readonly #arms = restingArms();
  readonly #sowing = idleSowing();
  /** 0 on foot, 1 in the saddle: how far along, and the same eased. */
  #seating = 0;
  #ride = 0;
  #crank = 0;
  #steering = 0;
  #cycling: Readonly<Cycling> = AT_EASE;
  readonly #pedalling: { -readonly [Key in keyof Pedalling]: number } = {
    ...{ crank: 0, steering: 0, effort: 0 },
  };
  /** A glass in the right hand, and how far it is on its way to the mouth. */
  #glass = 0;
  #sip = 0;
  /** 0 on their own feet, 1 on a seat; and how much of that is with a rod, or at a table. */
  #perch = 0;
  #lying = 0;
  #rod = 0;
  #dine = 0;
  #board = 0;
  #paddle = 0;
  #strokeTimer = 0;
  #race: RaceMoment | null = null;
  #pillion = 0;
  /** What they do in a hut, or did there last; and how much of that is to be seen. */
  #inHut: Readonly<HutActing> | null = null;
  #hutted = 0;
  /** How much of each posture of prayer there is, and how far that goes. */
  readonly #prayer: Record<DevoutPosture, number> = {
    praying: 0,
    kneeling: 0,
    offering: 0,
    reaching: 0,
    counting: 0,
    dozing: 0,
    sorry: 0,
    hauling: 0,
    toppled: 0,
    wishing: 0,
    wrapping: 0,
    crafting: 0,
  };
  readonly #feelings = new Feelings();
  readonly #cues: BodyCues = {
    held: false,
    startled: false,
    covers: false,
    labour: null,
    deed: null,
    emote: null,
    emoteShare: 0,
    under: false,
    tumbling: null,
  };
  #expression: ExpressionId = 'calm';
  /** Whether the wave is meant for a dog. */
  #teases = false;
  readonly #sneak = new SneakGestures();
  readonly #heist = new HeistGestures();
  readonly #stock = new StockGestures();
  readonly #storm = new StormGesture();
  readonly #tumble = new TumbleGesture(createPose);
  readonly #help = new HelpingGesture();
  readonly #rousing = new RousingGesture();
  readonly #work = new WorkGesture();
  #gesture = 0;
  /** How much of the left arm belongs to what it carries. */
  #laden = 0;
  #biteTimer = 0;
  #bite = 0;
  #wasGrounded = true;
  /** 0 on land, 1 in the water; and how they swim there. */
  #swim = 0;
  readonly #water = { surface: 0, stroke: 0, prone: 0, hurry: 0, under: 0, ring: 0 };
  #dunkTimer = 0;
  #plunge = 0;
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

  /** Strokes swum so far: every whole number is one. */
  get strokes(): number {
    return this.#water.stroke;
  }

  /** What is to be read in their face. */
  get expression(): ExpressionId {
    return this.#expression;
  }

  /**
   * Friendly wave: the visible reaction to "interact" when nothing is in reach. `teases`: it is
   * less friendly than that, and meant for a dog.
   */
  startWave(teases = false): void {
    this.#waveTimer = WAVE_DURATION;
    this.#teases = teases;
    this.#emoteTime = Infinity;
  }

  /** Whether they show something off right now, other than a wave. */
  get emoting(): boolean {
    return this.#emoteTime < EMOTE_TIME[this.#emote];
  }

  /** What it is that they show off; null for nothing, or a wave. */
  get showing(): EmoteId | null {
    return this.emoting ? this.#emote : null;
  }

  /** Shows something off, for as long as that takes or until they walk on. */
  startEmote(id: EmoteId): void {
    if (id === 'wave') {
      this.startWave();
      return;
    }
    this.#emote = id;
    this.#emoteTime = 0;
    this.#waveTimer = 0;
  }

  /** Throws overarm with the right hand. */
  startThrow(): void {
    this.#throwTimer = THROW_DURATION;
    this.#still();
  }

  /** An arm goes out at somebody: there they are! */
  startPoint(): void {
    this.#pointTimer = POINT_DURATION;
    this.#still();
  }

  /** Tells somebody off, for so many seconds: a finger wags, and the other fist is on the hip. */
  startScold(seconds?: number): void {
    this.#sneak.startScold(seconds);
    this.#still();
  }

  /** Lấy lại dép: the fish is waved, a whistle on two fingers, and a pair out of the heap. */
  startHeist(what: 'dangle' | 'whistle' | 'take'): void {
    this.#still();
    if (what === 'dangle') this.#heist.startWave();
    else if (what === 'whistle') this.#heist.startWhistle();
    else this.#heist.startTake();
  }

  /** Whether they have two fingers in their mouth. */
  get whistling(): boolean {
    return this.#heist.whistling;
  }

  /** Whether their hands are at what they bend down for, or have just got hold of it. */
  get taking(): boolean {
    return this.#heist.taking;
  }

  /** Gets somebody out of bed, by the shoulder or from their door. */
  startRousing(kind: 'nudge' | 'knock'): void {
    this.#still();
    this.#rousing.start(kind);
  }

  /** Whether they are at it. */
  get rousing(): boolean {
    return this.#rousing.active;
  }

  /** Swings the right leg through a ball. */
  startKick(): void {
    this.#kickTimer = KICK_DURATION;
    this.#still();
  }

  /** Bends down and puts a handful of seedlings into the mud. */
  startStoop(): void {
    this.#stoopTimer = STOOP_DURATION;
    this.#still();
  }

  /** Plucks a handful of tea with both hands, and throws it into the basket on the back. */
  startPluck(): void {
    this.#pluckTimer = PLUCK_DURATION;
    this.#still();
  }

  /** At work with a tool, or waving a cloth, for so many seconds. */
  startLabour(what: Labour, seconds: number): void {
    this.#work.start(what, seconds);
    this.#still();
  }

  /** Takes a mouthful: the chopsticks go up from the bowl. */
  startBite(): void {
    this.#biteTimer = BITE_DURATION;
  }

  /** Pulls the paddle through the water once. */
  startStroke(): void {
    this.#strokeTimer = STROKE_DURATION;
  }

  /** How far that stroke has got, from 0 to 1; 0 as well once it is over. */
  get stroke(): number {
    return this.#strokeTimer > 0 ? 1 - this.#strokeTimer / STROKE_DURATION : 0;
  }

  /** Caught by a dog: leans back with both arms flailing in the air for the given time. */
  startStartle(duration: number): void {
    this.#startleTimer = duration;
    this.#still();
  }

  /** The fright is over before its time, e.g. because the player was put back at the spawn. */
  cancelStartle(): void {
    this.#startleTimer = 0;
    this.#coverTimer = 0;
    this.#held = false;
  }

  /** Whether a dog has the player by the seat of their shorts: they run and get nowhere. */
  set held(held: boolean) {
    if (held && !this.#held) this.#heldTime = 0;
    this.#held = held;
    this.#still();
  }

  /** Once any fright is over, both hands go behind the back until this many seconds from now. */
  startCover(duration: number): void {
    this.#coverTimer = duration;
  }

  /** Nothing is waved or shown off any more: the hands are needed. */
  #still(): void {
    this.#waveTimer = 0;
    this.#emoteTime = Infinity;
  }

  step(dt: number, player: PlayerMotion): void {
    const speed = player.horizontalSpeed;
    this.#time += dt;
    this.#stride += speed * STRIDE_RADIANS_PER_METER * dt;
    this.#waveTimer = Math.max(this.#waveTimer - dt, 0);
    // Whoever walks on, leaves the ground or sits down has stopped showing off.
    const busy = speed > EMOTE_STILL || !player.grounded || player.riding === true;
    if (busy || (player.posture ?? null) !== null || (player.afloat ?? null) !== null)
      this.#emoteTime = Infinity;
    else this.#emoteTime += dt;
    if (this.emoting) this.#emoteShown = this.#emoteTime;
    this.#emoteAmount = MathUtils.damp(this.#emoteAmount, this.emoting ? 1 : 0, 12, dt);
    this.#startleTimer = Math.max(this.#startleTimer - dt, 0);
    this.#throwTimer = Math.max(this.#throwTimer - dt, 0);
    const pillion = player.posture === 'pillion';
    const lying = player.posture === 'lying';
    const riding = player.riding === true && !pillion;
    this.#seating = MathUtils.clamp(this.#seating + (riding ? dt : -dt) / RIDE_TIME, 0, 1);
    this.#ride = MathUtils.smoothstep(this.#seating, 0, 1);
    this.#crank = player.crank ?? 0;
    this.#steering = player.steering ?? 0;
    this.#cycling = player.cycling ?? AT_EASE;
    const { sipping = null } = player;
    this.#glass = MathUtils.damp(this.#glass, sipping === null ? 0 : 1, 9, dt);
    if (sipping !== null) this.#sip = sipping;
    const { posture = null } = player;
    const held = (what: number, which: Posture): number =>
      MathUtils.damp(what, posture === which ? 1 : 0, 16, dt);
    const devout = posture !== null && posture in DEVOUT;
    const hutted = posture === 'hutted';
    const sits = posture !== null && !devout && !pillion && !lying && !hutted;
    this.#inHut = player.choi ?? this.#inHut;
    this.#hutted = held(this.#hutted, 'hutted');
    this.#perch = MathUtils.damp(this.#perch, sits ? 1 : 0, 16, dt);
    this.#lying = MathUtils.damp(this.#lying, lying ? 1 : 0, lying ? 5 : 16, dt);
    this.#pillion = held(this.#pillion, 'pillion');
    this.#gesture = player.gesture ?? 0;
    for (const which of DEVOUT_POSTURES)
      this.#prayer[which] = MathUtils.damp(
        this.#prayer[which],
        posture === which ? 1 : 0,
        DEVOUT_DAMPING,
        dt,
      );
    if (player.arms) Object.assign(this.#arms, player.arms);
    else {
      this.#arms.hold = MathUtils.damp(this.#arms.hold, 0, BLEND_DAMPING, dt);
      this.#arms.reach = MathUtils.damp(this.#arms.reach, 0, BLEND_DAMPING, dt);
      this.#arms.busy = 0;
    }
    this.#laden = MathUtils.damp(this.#laden, player.laden === true ? 1 : 0, BLEND_DAMPING, dt);
    this.#rod = held(this.#rod, 'angling');
    this.#dine = held(this.#dine, 'dining');
    this.#board = held(this.#board, 'playing');
    if (player.sowing) Object.assign(this.#sowing, player.sowing);
    this.#paddle = held(this.#paddle, 'paddling');
    this.#race = player.race ?? null;
    this.#strokeTimer = Math.max(this.#strokeTimer - dt, 0);
    this.#biteTimer = Math.max(this.#biteTimer - dt, 0);
    this.#bite = MathUtils.damp(this.#bite, this.#biteTimer > 0 ? 1 : 0, 18, dt);
    this.#throw = MathUtils.damp(this.#throw, this.#throwTimer > 0 ? 1 : 0, 26, dt);
    this.#kickTimer = Math.max(this.#kickTimer - dt, 0);
    this.#pointTimer = Math.max(this.#pointTimer - dt, 0);
    this.#point = MathUtils.damp(this.#point, this.#pointTimer > 0 ? 1 : 0, 20, dt);
    this.#stoopTimer = Math.max(this.#stoopTimer - dt, 0);
    this.#pluckTimer = Math.max(this.#pluckTimer - dt, 0);
    this.#kick = MathUtils.damp(this.#kick, this.#kickTimer > 0 ? 1 : 0, 30, dt);
    this.#float(dt, player);
    this.#sneak.step(dt, player);
    this.#heist.step(dt, player.heist ?? null, speed);
    this.#stock.step(dt, player.stock ?? null, speed);
    this.#storm.step(dt, player);
    this.#tumble.step(dt, player.tumbling ?? null, this.pose);
    this.#help.step(dt, player.helping ?? null);
    this.#rousing.step(dt, speed > EMOTE_STILL);
    this.#work.step(dt, player.sweeping ?? null);
    if (player.grounded && !this.#wasGrounded) this.#squash = 0.16;
    this.#wasGrounded = player.grounded;

    const effort = Math.min(speed / PLAYER_CONFIG.sprintSpeed, 1);
    this.#effort = MathUtils.damp(this.#effort, effort, BLEND_DAMPING, dt);
    this.#air = MathUtils.damp(this.#air, player.grounded ? 0 : 1, BLEND_DAMPING, dt);
    this.#wave = MathUtils.damp(this.#wave, this.waving ? 1 : 0, BLEND_DAMPING, dt);
    this.#startle = MathUtils.damp(this.#startle, this.startled ? 1 : 0, BLEND_DAMPING, dt);
    this.#heldTime += dt;
    this.#struggle = MathUtils.damp(this.#struggle, this.#held ? 1 : 0, BLEND_DAMPING, dt);
    this.#coverTimer = Math.max(this.#coverTimer - dt, 0);
    const seated = riding || pillion;
    const covers = this.#coverTimer > 0 && !this.startled && !this.waving && !seated;
    this.#cover = MathUtils.damp(this.#cover, covers ? 1 : 0, BLEND_DAMPING, dt);
    this.#squash = MathUtils.damp(this.#squash, 0, LANDING_DAMPING, dt);
    this.#headYaw = MathUtils.damp(this.#headYaw, this.#look, HEAD_DAMPING, dt);
    this.#expression = this.#feelings.step(dt, this.#feel(), player);
    this.#updatePose();
  }

  /** What the body is in the middle of, for the face. */
  #feel(): BodyCues {
    const cues = this.#cues;
    cues.held = this.#held;
    cues.startled = this.startled;
    cues.covers = this.#coverTimer > 0;
    cues.labour = this.#work.doing;
    cues.deed = this.#deed;
    cues.emote = this.emoting ? this.#emote : null;
    const lasts = EMOTE_TIME[this.#emote];
    cues.emoteShare = Number.isFinite(lasts) ? Math.min(this.#emoteTime / lasts, 1) : 0;
    cues.under = this.#dunkTimer > 0;
    cues.tumbling = this.#tumble.face ?? this.#help.face ?? this.#stock.face;
    return cues;
  }

  get #deed(): Deed | null {
    if (this.#throwTimer > 0) return 'throw';
    if (this.#kickTimer > 0) return 'kick';
    if (this.#pointTimer > 0) return 'point';
    if (this.#sneak.scolding) return 'scold';
    if (this.#rousing.active) return 'rouse';
    if (this.#stoopTimer > 0) return 'stoop';
    if (this.#pluckTimer > 0) return 'pluck';
    if (this.waving) return this.#teases ? 'tease' : 'wave';
    return this.#heist.deed;
  }

  /** In the water: how far they are stretched out in it, and how fast they pull. */
  #float(dt: number, motion: PlayerMotion): void {
    const { afloat = null, plunging = false, ringed = false, horizontalSpeed } = motion;
    const water = this.#water;
    water.ring = MathUtils.damp(water.ring, ringed ? 1 : 0, BLEND_DAMPING, dt);
    // Whoever falls in goes under first.
    if (afloat !== null && this.#plunge > 0.35 && this.#dunkTimer <= 0) this.#dunkTimer = DUNK_TIME;
    this.#dunkTimer = Math.max(this.#dunkTimer - dt, 0);
    const swims = afloat !== null;
    this.#plunge = MathUtils.damp(this.#plunge, plunging ? 1 : 0, plunging ? 9 : 14, dt);
    this.#swim = MathUtils.damp(this.#swim, swims ? 1 : 0, swims ? 9 : 12, dt);
    if (afloat !== null) water.surface = afloat;
    const { stretched, breast, crawl } = SWIM_PACE;
    const prone = MathUtils.smoothstep(horizontalSpeed, 0.25, stretched);
    water.prone = MathUtils.damp(water.prone, swims ? prone : 0, 4.5, dt);
    const hurry = MathUtils.smoothstep(horizontalSpeed, breast, crawl);
    water.hurry = MathUtils.damp(water.hurry, hurry, 4, dt);
    const [slowest, more] = SWIM_STROKES;
    if (swims) water.stroke += (slowest + more * water.hurry) * dt;
    water.under = Math.sin((1 - this.#dunkTimer / DUNK_TIME) * Math.PI) ** 2;
  }

  #updatePose(): void {
    const { pose } = this;
    pose.headYaw = this.#headYaw;
    pose.nod = 0;
    pose.tilt = 0;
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
    if (this.#water.ring > 1e-3) holdRing(pose, swing, this.#water.ring * grounded);
    // What hangs from the left hand is held clear of the knees.
    const laden = this.#laden;
    pose.leftArm = lerp(pose.leftArm, 0.42 - swing * 0.14, laden);
    pose.leftElbow = lerp(pose.leftElbow, 1.22 + breathing * 0.02, laden);
    pose.leftArmSpread = lerp(pose.leftArmSpread, 0.3, laden);

    pose.lean = effort * 0.22 * grounded;
    pose.twist = Math.sin(this.#stride) * 0.14 * amount * grounded;
    pose.bob = Math.abs(Math.cos(this.#stride)) * 0.05 * effort * grounded + breathing * 0.008;
    pose.offsetZ = 0;
    pose.squash = this.#squash;
    if (this.#ride > 1e-3) {
      const pedalling = this.#pedalling;
      [pedalling.crank, pedalling.steering] = [this.#crank, this.#steering];
      pedalling.effort = effort;
      sitInSaddle(pose, pedalling, this.#cycling, this.#ride);
    }
    if (this.#pillion > 1e-3) this.#holdOn(effort);
    if (this.#perch > 1e-3) this.#dangle();
    if (this.#lying > 1e-3) lie(pose, this.#time, this.#lying);
    this.#sneak.pose(pose, this.#stride);
    this.#heist.pose(pose, this.#stride);
    this.#stock.pose(pose, this.#stride);
    this.#storm.pose(pose);
    this.#pray();
    this.#sitInHut();
    holdOut(pose, this.#arms);
    if (this.#plunge > 1e-3) cannonball(pose, this.#plunge);
    if (this.#swim > 1e-3) swim(pose, this.#water, this.#swim);

    // Waves out to the side, where the hat does not hide the hand from the camera behind.
    const waveSpread = 2 + Math.sin(this.#time * 16) * 0.3;
    pose.rightArm = lerp(pose.rightArm, 0, this.#wave);
    pose.rightElbow = lerp(pose.rightElbow, 0.25, this.#wave);
    pose.rightArmSpread = lerp(pose.rightArmSpread, waveSpread, this.#wave);
    if (this.#emoteAmount > 1e-3) {
      const duration = EMOTE_TIME[this.#emote];
      emote(pose, this.#emote, this.#emoteShown, duration, this.#emoteAmount);
    }

    if (this.#glass > 1e-3) drinkUp(pose, this.#sip, this.#glass);

    // Throws overarm: the hand comes from behind the head and follows through.
    const fling = MathUtils.smoothstep(1 - this.#throwTimer / THROW_DURATION, 0.1, 0.7);
    pose.rightArm = lerp(pose.rightArm, lerp(3.5, 0.9, fling), this.#throw);
    pose.rightElbow = lerp(pose.rightElbow, lerp(1.1, 0.1, fling), this.#throw);
    pose.rightArmSpread = lerp(pose.rightArmSpread, 0.3, this.#throw);
    pose.lean += 0.16 * fling * this.#throw;
    pose.twist += lerp(-0.25, 0.3, fling) * this.#throw;

    // Kicks: the leg comes from far behind, straightens through the ball and ends up high.
    const through = MathUtils.smoothstep(1 - this.#kickTimer / KICK_DURATION, 0.08, 0.62);
    pose.rightLeg = lerp(pose.rightLeg, lerp(-0.95, 1.35, through), this.#kick);
    pose.rightKnee = lerp(pose.rightKnee, lerp(1.35, 0.08, through), this.#kick);
    pose.leftLeg = lerp(pose.leftLeg, -0.12, this.#kick);
    pose.leftKnee = lerp(pose.leftKnee, 0.3, this.#kick);
    pose.leftArmSpread = lerp(pose.leftArmSpread, 1.15, this.#kick);
    pose.rightArmSpread = lerp(pose.rightArmSpread, 0.9, this.#kick);
    pose.lean += lerp(0.2, -0.16, through) * this.#kick;
    pose.twist += lerp(0.3, -0.35, through) * this.#kick;

    this.#rousing.pose(pose);
    this.#work.pose(pose, this.#devout);
    if (this.#point > 1e-3) pointAhead(pose, this.#point);
    if (this.#stoopTimer > 0) stoop(pose, 1 - this.#stoopTimer / STOOP_DURATION, grounded);
    if (this.#pluckTimer > 0) pluck(pose, 1 - this.#pluckTimer / PLUCK_DURATION, grounded);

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
    this.#suffer();
  }

  /** What a dog does to the dignity of somebody in shorts, over whatever they were doing. */
  #suffer(): void {
    const plight = this.#plight;
    if (this.#cover > 1e-3) {
      coverUp(plight);
      this.#blend(plight, COVER_JOINTS, this.#cover);
    }
    if (this.#struggle > 1e-3) {
      scramble(plight, this.#heldTime);
      const seated = Math.max(this.#ride, this.#pillion) > 0.5;
      this.#blend(plight, seated ? RIDER_JOINTS : SCRAMBLE_JOINTS, this.#struggle);
    }
    this.#help.pose(this.pose);
    this.#tumble.pose(this.pose);
  }

  #blend(from: PlayerPose, joints: readonly (keyof PlayerPose)[], share: number): void {
    const { pose } = this;
    for (const joint of joints) pose[joint] += (from[joint] - pose[joint]) * share;
  }

  /** Blends in how somebody stands or kneels in prayer, over whatever they were doing. */
  #pray(): void {
    const devout = this.#devout;
    for (const which of DEVOUT_POSTURES) {
      const share = this.#prayer[which];
      if (share < 1e-3) continue;
      DEVOUT[which](devout, this.#gesture);
      this.#blend(devout, DEVOUT_JOINTS, share);
    }
  }

  /** Up the ladder of a hut, and in it: with the whole body, and with the head. */
  #sitInHut(): void {
    if (this.#hutted < 1e-3 || !this.#inHut) return;
    const goal = Object.assign(this.#devout, this.pose);
    poseInHut(goal, this.#inHut, this.#time, false);
    this.#blend(goal, SCRAMBLE_JOINTS, this.#hutted);
  }

  /** On the rack behind somebody: feet on the pegs, both hands at the rider's waist. */
  #holdOn(effort: number): void {
    const { pose } = this;
    const { lerp } = MathUtils;
    const share = this.#pillion;
    const { rack, peg } = BICYCLE_SHAPE;
    const lean = lerp(...PILLION_LEAN, effort) + Math.sin(this.#time * 1.7) * 0.02;
    pose.bob = lerp(pose.bob, PILLION_HIPS - HIP_HEIGHT, share);
    pose.offsetZ = lerp(pose.offsetZ, rack.z, share);
    pose.lean = lerp(pose.lean, lean, share);
    pose.twist = lerp(pose.twist, 0, share);
    solveLimb(PILLION_HIPS - peg.y, rack.z - peg.z + 0.06, THIGH_LENGTH, SHIN_LENGTH, true);
    pose.leftLeg = lerp(pose.leftLeg, limb.root, share);
    pose.rightLeg = lerp(pose.rightLeg, limb.root, share);
    pose.leftKnee = lerp(pose.leftKnee, limb.bend, share);
    pose.rightKnee = lerp(pose.rightKnee, limb.bend, share);
    const shoulderY = PILLION_HIPS + Math.cos(lean) * SHOULDER_HEIGHT;
    const ahead = WAIST.ahead - Math.sin(lean) * SHOULDER_HEIGHT;
    solveLimb(shoulderY - WAIST.y, ahead, UPPER_ARM_LENGTH, HAND_DROP, false);
    pose.leftArm = lerp(pose.leftArm, limb.root + lean, share);
    pose.rightArm = lerp(pose.rightArm, limb.root + lean, share);
    pose.leftElbow = lerp(pose.leftElbow, limb.bend, share);
    pose.rightElbow = lerp(pose.rightElbow, limb.bend, share);
    // Around the rider, not into them.
    pose.leftArmSpread = lerp(pose.leftArmSpread, 0.08, share);
    pose.rightArmSpread = lerp(pose.rightArmSpread, 0.08, share);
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
    if (this.#rod > 1e-3) this.#angle();
    if (this.#dine > 1e-3) this.#eat();
    if (this.#board > 1e-3) atBoard(pose, this.#sowing, this.#time, this.#board);
    if (this.#race) this.#raceAlong(this.#race);
    else if (this.#paddle > 1e-3) paddle(pose, this.stroke, this.#paddle);
  }

  /** With the others of a crew: to the drum by themselves, and home as everybody does. */
  #raceAlong(race: RaceMoment): void {
    const crew = this.#devout;
    Object.assign(crew, this.pose);
    crewPose(crew, race, race.doing === 'home' ? easyStroke(this.#time) : this.stroke, this.#time);
    this.#blend(crew, SCRAMBLE_JOINTS, this.#paddle);
  }

  /** Feet on the ground before the stool, both hands on the rod. */
  #angle(): void {
    const { pose } = this;
    const { lerp } = MathUtils;
    const rod = this.#rod;
    const sway = Math.sin(this.#time * 1.3) * 0.03;
    pose.lean = lerp(pose.lean, 0.1 + sway, rod);
    pose.leftKnee = lerp(pose.leftKnee, 1.3, rod);
    pose.rightKnee = lerp(pose.rightKnee, 1.05, rod);
    pose.rightArm = lerp(pose.rightArm, 1.02 + sway, rod);
    pose.rightElbow = lerp(pose.rightElbow, 0.55, rod);
    pose.rightArmSpread = lerp(pose.rightArmSpread, -0.16, rod);
    pose.leftArm = lerp(pose.leftArm, 0.86 + sway, rod);
    pose.leftElbow = lerp(pose.leftElbow, 0.8, rod);
    pose.leftArmSpread = lerp(pose.leftArmSpread, -0.42, rod);
  }

  /** The bowl in the left hand at the chin, the chopsticks in the right, up and down. */
  #eat(): void {
    const { pose } = this;
    const { lerp } = MathUtils;
    const dine = this.#dine;
    const bite = this.#bite;
    pose.lean = lerp(pose.lean, 0.12 + bite * 0.1, dine);
    pose.leftKnee = lerp(pose.leftKnee, 1.35, dine);
    pose.rightKnee = lerp(pose.rightKnee, 1.35, dine);
    pose.leftArm = lerp(pose.leftArm, 0.95 + bite * 0.2, dine);
    pose.leftElbow = lerp(pose.leftElbow, 1.2 + bite * 0.3, dine);
    pose.leftArmSpread = lerp(pose.leftArmSpread, -0.22, dine);
    pose.rightArm = lerp(pose.rightArm, 0.75 + bite * 0.6, dine);
    pose.rightElbow = lerp(pose.rightElbow, 0.95 + bite * 0.95, dine);
    pose.rightArmSpread = lerp(pose.rightArmSpread, -0.12, dine);
  }
}
