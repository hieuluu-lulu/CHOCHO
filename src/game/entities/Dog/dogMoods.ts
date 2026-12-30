import type { DogPersonality } from '../../../data/dogs';
import type { DogState } from './DogState';

/** What a posture asks of the body. Every value is approached gradually, never set at once. */
export interface Mood {
  /** 0 to 1: how far the dog sits, and how far it is down in a play bow. */
  readonly sit: number;
  readonly bow: number;
  /** 0 to 1: how far it lies down, and whether it then rolls over onto its side. */
  readonly lie: number;
  readonly side: number;
  /** 0 to 1: one forepaw held out for more, one held up as if it had forgotten it, or both off the
   * ground, up on its hind legs. */
  readonly begs: number;
  readonly points: number;
  readonly rears: number;
  /** Its jaws at work on something. */
  readonly chew: number;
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
  side: 0,
  begs: 0,
  points: 0,
  rears: 0,
  chew: 0,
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

export const MOODS = {
  sitting: { ...CALM, sit: 1, browse: 1, ears: 0.2, wag: 0.25 },
  // Flat on its belly, its chin on the ground.
  sleeping: { ...CALM, lie: 1, headPitch: -0.52, ears: -0.45, tailLift: -0.35, wag: 0 },
  // Flat out on its side, dead to the world.
  sprawling: { ...CALM, lie: 1, side: 1, headPitch: -0.2, ears: -0.3, tailLift: -0.5, wag: 0 },
  // Down on its belly with its head up, and nothing that it does not see.
  lying: { ...CALM, lie: 1, browse: 2, headPitch: 0.16, ears: 0.6, tailLift: -0.2, wag: 0.15 },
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
  // Was that something? One paw forgotten in the air.
  listening: {
    ...CALM,
    points: 1,
    gaze: 1,
    headPitch: 0.22,
    tilt: 0.34,
    ears: 1,
    tailLift: 0.75,
    wag: 0,
  },
  // Fish! Sitting as well as it can, one paw out, its tongue going round its nose.
  begging: {
    ...CALM,
    sit: 1,
    begs: 1,
    gaze: 1,
    headPitch: 0.42,
    tilt: 0.1,
    ears: 0.75,
    tailLift: 0.4,
    wag: 0.8,
    wagRate: 5,
    jaw: 0.3,
  },
  // The small ones get up to where the fish is.
  dancing: {
    ...CALM,
    rears: 1,
    gaze: 1,
    headPitch: 0.3,
    ears: 0.7,
    tailLift: 0.8,
    wag: 0.8,
    wagRate: 6.5,
    jaw: 0.35,
  },
  // On its way to it, with a spring in its step.
  hoping: { ...CALM, headPitch: 0.24, ears: 0.8, tailLift: 0.8, wag: 0.6, wagRate: 5, jaw: 0.15 },
  // Down there with its whole snout, and its tail says the rest.
  eating: {
    ...CALM,
    bow: 0.42,
    sniff: 'always',
    chew: 1,
    ears: 0.1,
    tailLift: 0.8,
    wag: 0.75,
    wagRate: 5,
  },
  homing: { ...CALM, tailLift: 0.15, wag: 0.35, wagRate: 2.5 },
  panting: { ...CALM, sit: 1, pant: 1, gaze: 0.5, ears: -0.2, tailLift: 0, wag: 0.3, wagRate: 1.5 },
} as const satisfies Record<string, Mood>;

/** What is that? Sitting or standing as before, but with ears pricked and the head to one side. */
export const CURIOUS = {
  gaze: 1,
  browse: 0,
  headPitch: 0.24,
  tilt: 0.3,
  ears: 1,
  wag: 0.5,
  wagRate: 4,
};
/** What a dog breaks off to have a look at something. */
export const AT_REST: readonly DogState[] = ['IDLE', 'WANDER', 'NOTICE_PLAYER', 'COOLDOWN'];
/** Its head goes from one side to the other this quickly while it thinks about it. */
export const PONDERS = 2.6;

/** How a dog waits while nothing is going on. */
export function idleMood(personality: DogPersonality): Mood {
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
