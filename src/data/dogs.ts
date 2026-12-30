import type { DogLookId } from './dogLooks';

/** How a dog carries itself while nothing is going on. A behaviour flavour, not a breed. */
export type DogPersonality = 'balanced' | 'sprinter' | 'sleepy' | 'curious';

/** What a dog does when a player it has barked at comes closer anyway. */
export type DogReaction = 'chase' | 'flee';

/** Behaviour of one dog: meters, seconds, radians. */
export interface DogProfile {
  readonly id: string;
  readonly displayName: string;
  readonly personality: DogPersonality;
  readonly look: DogLookId;
  /** The body is an upright cylinder for collisions, like the player. */
  readonly radius: number;
  readonly height: number;
  /** Height the dog looks from; low props hide the player from a small dog. */
  readonly eyeHeight: number;
  readonly walkSpeed: number;
  readonly runSpeed: number;
  /** A bicycle brings out the best in every dog: how fast it runs after, or away from, a rider. */
  readonly bicycleRunSpeed: number;
  /** Braking is as strong as speeding up. */
  readonly acceleration: number;
  readonly turnRate: number;
  /** The player is noticed inside this radius, with a free line of sight. */
  readonly detectionRadius: number;
  /** Still this close when the barking ends, the player has asked for it. */
  readonly triggerRadius: number;
  /**
   * Of a dog that lies in wait for bicycles by the wayside: these radii hold for a rider instead
   * of its usual ones. It barks while they come nearer, up to so many seconds, and takes off
   * after them once they are past it: a chase is one from behind, never head on.
   */
  readonly ambush?: {
    readonly detectionRadius: number;
    readonly triggerRadius: number;
    readonly loseSightRadius: number;
    readonly patience: number;
  };
  /** Beyond this radius the player is lost even in plain view. Larger than `detectionRadius`. */
  readonly loseSightRadius: number;
  /** Time spent staring before the first bark. */
  readonly reactionDelay: number;
  /** The warning: time the player has to back off. */
  readonly barkDuration: number;
  readonly reaction: DogReaction;
  /** Longest pursuit, searching included. */
  readonly chaseDuration: number;
  readonly fleeDuration: number;
  /** Time spent sniffing at a sandal that landed beside its way. */
  readonly sniffDuration: number;
  /** Time spent looking for a player who slipped out of sight. */
  readonly searchDuration: number;
  /** Catching its breath, during which the dog ignores everything. */
  readonly cooldownDuration: number;
  /** The dog strolls inside this radius around its home. */
  readonly homeRadius: number;
  /** A chase is given up this far from home, and a fleeing dog stays inside. */
  readonly leashRadius: number;
  /**
   * How the dog sounds: whether it has a big or a small dog's bark, how high its voice is
   * against the recorded dog's, 1 being the same, and how loud it is, from 0 to 1.
   */
  readonly voice: {
    readonly bark: 'big' | 'small';
    readonly pitch: number;
    readonly loudness: number;
  };
  /** Shortest and longest rest between two strolls. */
  readonly restTime: readonly [min: number, max: number];
}

/** Tunables shared by all dogs: meters, seconds. */
export const DOG_AI_CONFIG = {
  /** Time between two line-of-sight checks of one dog. Dogs take turns, one per step at most. */
  perceptionInterval: 0.15,
  /** How long a dog keeps after a player it cannot see any more. */
  sightMemory: 1.2,
  /** Free space left between dog and player when a chase counts as won. */
  catchGap: 0.25,
  /** A dog that has caught the player holds on to the seat of their shorts this long before it rips. */
  tugDuration: 1.8,
  /** A player standing higher than this is out of reach: dogs stay on the ground. */
  reachHeight: 0.5,
  /** Ledges up to this height do not stop a dog. */
  stepHeight: 0.12,
  /** Share of its speed that is left to a dog in mud and shallow water. */
  wadingSpeed: 0.5,
  /** A fleeing dog stops to look back once the player is this far away… */
  fleeComfortDistance: 6.5,
  /** …and runs again when the player has closed in to this distance. */
  fleeResumeDistance: 4.5,
  /** How close counts as having arrived at a spot. */
  arriveDistance: 0.3,
  /** A dog that cannot get to a sandal forgets about it after this long. */
  sniffTimeout: 4,
  /** A stroll or a way home that takes longer than this is abandoned. */
  travelTimeout: 20,
} as const;

/** Vàng: the loyal local dog. Warns, then chases; a sprinting player slowly gets away. */
const VANG: DogProfile = {
  id: 'vang',
  displayName: 'Vàng',
  personality: 'balanced',
  look: 'ginger',
  radius: 0.36,
  height: 0.75,
  eyeHeight: 0.58,
  walkSpeed: 1.4,
  runSpeed: 5.3,
  bicycleRunSpeed: 7.6,
  acceleration: 9,
  turnRate: 5.5,
  detectionRadius: 7,
  triggerRadius: 4.2,
  loseSightRadius: 11,
  reactionDelay: 0.7,
  barkDuration: 1.1,
  reaction: 'chase',
  chaseDuration: 9,
  fleeDuration: 6,
  sniffDuration: 1.8,
  searchDuration: 4,
  cooldownDuration: 3.5,
  homeRadius: 3,
  leashRadius: 16,
  voice: { bark: 'big', pitch: 1, loudness: 0.9 },
  restTime: [2.5, 6],
};

/** Mực: the tiny sprinter. Quick on the turn, never stays for long, and runs when approached. */
const MUC: DogProfile = {
  id: 'muc',
  displayName: 'Mực',
  personality: 'sprinter',
  look: 'inky',
  radius: 0.27,
  height: 0.55,
  eyeHeight: 0.42,
  walkSpeed: 1.7,
  runSpeed: 7,
  bicycleRunSpeed: 8.6,
  acceleration: 18,
  turnRate: 9,
  detectionRadius: 6.5,
  triggerRadius: 4.5,
  loseSightRadius: 11,
  reactionDelay: 0.35,
  barkDuration: 0.7,
  reaction: 'flee',
  chaseDuration: 5,
  fleeDuration: 12,
  sniffDuration: 1.2,
  searchDuration: 2.5,
  cooldownDuration: 3,
  homeRadius: 3,
  leashRadius: 18,
  voice: { bark: 'big', pitch: 1.12, loudness: 0.75 },
  restTime: [1.2, 3.5],
};

/**
 * Ú: the little round dog of the market, with the biggest bark in the village. It warns for a
 * long time and then comes at a trot on short legs: easy to get away from, hard to ignore.
 */
const U: DogProfile = {
  id: 'u',
  displayName: 'Ú',
  personality: 'sleepy',
  look: 'chubby',
  radius: 0.3,
  height: 0.6,
  eyeHeight: 0.44,
  walkSpeed: 1.2,
  runSpeed: 4.7,
  bicycleRunSpeed: 6.6,
  acceleration: 11,
  turnRate: 7,
  detectionRadius: 6.5,
  triggerRadius: 3.8,
  loseSightRadius: 11,
  reactionDelay: 0.9,
  barkDuration: 1.6,
  reaction: 'chase',
  chaseDuration: 11,
  fleeDuration: 6,
  sniffDuration: 2.4,
  searchDuration: 4.5,
  cooldownDuration: 4,
  homeRadius: 3,
  leashRadius: 20,
  // Small, with the biggest bark of all.
  voice: { bark: 'small', pitch: 1, loudness: 1 },
  restTime: [3.5, 8],
};

/**
 * Bông: the fisherman's white dog, who likes nothing better than a run round the football field
 * with somebody behind it. Off the moment anybody comes close, in no hurry and looking back all
 * the way.
 */
const BONG: DogProfile = {
  id: 'bong',
  displayName: 'Bông',
  personality: 'curious',
  look: 'cotton',
  radius: 0.31,
  height: 0.66,
  eyeHeight: 0.5,
  walkSpeed: 1.6,
  runSpeed: 6.6,
  bicycleRunSpeed: 8.4,
  acceleration: 15,
  turnRate: 8,
  detectionRadius: 7,
  triggerRadius: 4.5,
  loseSightRadius: 12,
  reactionDelay: 0.5,
  barkDuration: 0.8,
  reaction: 'flee',
  chaseDuration: 5,
  fleeDuration: 12,
  sniffDuration: 1.2,
  searchDuration: 2.5,
  cooldownDuration: 3,
  homeRadius: 3.5,
  leashRadius: 24,
  voice: { bark: 'big', pitch: 0.9, loudness: 0.7 },
  restTime: [1.5, 4],
};

/** How the dogs by the wayside lie in wait for a bicycle. */
const WAYSIDE = {
  detectionRadius: 19,
  triggerRadius: 10.5,
  loseSightRadius: 26,
  patience: 6,
} as const;

/**
 * Lu: the big dark dog of the brick kiln. Hears a bicycle from far off and runs after it as far
 * as the bridge, for the joy of it. On foot people hardly interest it.
 */
const LU: DogProfile = {
  id: 'lu',
  displayName: 'Lu',
  personality: 'balanced',
  look: 'umber',
  radius: 0.4,
  height: 0.85,
  eyeHeight: 0.66,
  walkSpeed: 1.4,
  runSpeed: 5.2,
  bicycleRunSpeed: 8.3,
  acceleration: 13,
  turnRate: 6,
  detectionRadius: 6.5,
  triggerRadius: 3.6,
  ambush: WAYSIDE,
  loseSightRadius: 12,
  reactionDelay: 0.3,
  barkDuration: 0.9,
  reaction: 'chase',
  chaseDuration: 10,
  fleeDuration: 6,
  sniffDuration: 1.8,
  searchDuration: 3,
  cooldownDuration: 4,
  homeRadius: 2.5,
  leashRadius: 46,
  voice: { bark: 'big', pitch: 0.86, loudness: 1 },
  restTime: [3, 7],
};

/** Đốm: the spotted dog of xóm Đồng. The quickest off the mark, and the first to run out of breath. */
const DOM: DogProfile = {
  ...LU,
  id: 'dom',
  displayName: 'Đốm',
  personality: 'sprinter',
  look: 'spotted',
  radius: 0.33,
  height: 0.7,
  eyeHeight: 0.54,
  walkSpeed: 1.6,
  runSpeed: 5.4,
  bicycleRunSpeed: 8.6,
  acceleration: 16,
  turnRate: 7.5,
  chaseDuration: 7,
  leashRadius: 40,
  voice: { bark: 'big', pitch: 1.08, loudness: 0.85 },
  restTime: [1.5, 4],
};

/** Mít: the pup of the orchard on the islet. All bark; its short legs give up a good while before it does. */
const MIT: DogProfile = {
  ...LU,
  id: 'mit',
  displayName: 'Mít',
  personality: 'curious',
  look: 'tawny',
  radius: 0.27,
  height: 0.55,
  eyeHeight: 0.42,
  walkSpeed: 1.5,
  runSpeed: 4.6,
  bicycleRunSpeed: 7,
  acceleration: 14,
  turnRate: 8,
  chaseDuration: 9,
  leashRadius: 32,
  voice: { bark: 'small', pitch: 1.18, loudness: 0.8 },
  restTime: [1.5, 4.5],
};

/**
 * The dogs of a yard with a hedge round it: whoever comes in is barked at and run out again, and that
 * is that. Whoever goes by on the path is let go by, also on a bicycle.
 */
const YARD_DOG = {
  bicycleRunSpeed: 7.4,
  triggerRadius: 3.8,
  loseSightRadius: 12,
  reactionDelay: 0.35,
  barkDuration: 0.9,
  reaction: 'chase',
  fleeDuration: 6,
  sniffDuration: 1.8,
  searchDuration: 3,
  cooldownDuration: 4,
} as const;

/**
 * Vện: the big brindled one of the three who guard the yard of ông Cửu. Lies on what the others have
 * carried home, and has to be woken first; then there is no mistaking it.
 */
const VEN: DogProfile = {
  ...YARD_DOG,
  id: 'ven',
  displayName: 'Vện',
  personality: 'sleepy',
  look: 'brindled',
  radius: 0.38,
  height: 0.8,
  eyeHeight: 0.62,
  walkSpeed: 1.4,
  runSpeed: 5,
  acceleration: 12,
  turnRate: 5.5,
  detectionRadius: 5.5,
  chaseDuration: 7,
  homeRadius: 1.4,
  leashRadius: 21,
  voice: { bark: 'big', pitch: 0.85, loudness: 1 },
  restTime: [6, 12],
};

/** Khoang: the one with the patches, who goes round the yard and sees to it that nobody comes in. */
const KHOANG: DogProfile = {
  ...YARD_DOG,
  id: 'khoang',
  displayName: 'Khoang',
  personality: 'balanced',
  look: 'patched',
  radius: 0.34,
  height: 0.72,
  eyeHeight: 0.56,
  walkSpeed: 1.5,
  runSpeed: 5.4,
  acceleration: 15,
  turnRate: 7,
  detectionRadius: 6,
  chaseDuration: 7,
  homeRadius: 4.8,
  leashRadius: 18,
  voice: { bark: 'big', pitch: 1.04, loudness: 0.9 },
  restTime: [1.5, 4],
};

/** Cộc: the little one with the stub of a tail. Hears everything first, and says so. */
const COC: DogProfile = {
  ...YARD_DOG,
  id: 'coc',
  displayName: 'Cộc',
  personality: 'curious',
  look: 'stubby',
  radius: 0.27,
  height: 0.55,
  eyeHeight: 0.42,
  walkSpeed: 1.5,
  runSpeed: 4.8,
  acceleration: 15,
  turnRate: 8.5,
  detectionRadius: 5.8,
  chaseDuration: 8,
  homeRadius: 3.2,
  leashRadius: 21,
  voice: { bark: 'small', pitch: 1.1, loudness: 0.85 },
  restTime: [1.5, 4.5],
};

/** The dogs of the yard among the paddies, the biggest first. */
export const YARD_DOGS = ['ven', 'khoang', 'coc'] as const;
export type YardDogId = (typeof YARD_DOGS)[number];

export const DOG_PROFILES = {
  vang: VANG,
  muc: MUC,
  u: U,
  bong: BONG,
  lu: LU,
  dom: DOM,
  mit: MIT,
  ven: VEN,
  khoang: KHOANG,
  coc: COC,
} as const;
export type DogId = keyof typeof DOG_PROFILES;
