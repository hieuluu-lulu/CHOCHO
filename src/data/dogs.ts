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
  /** Braking is as strong as speeding up. */
  readonly acceleration: number;
  readonly turnRate: number;
  /** The player is noticed inside this radius, with a free line of sight. */
  readonly detectionRadius: number;
  /** Still this close when the barking ends, the player has asked for it. */
  readonly triggerRadius: number;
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
  /** Time spent looking for a player who slipped out of sight. */
  readonly searchDuration: number;
  /** Catching its breath, during which the dog ignores everything. */
  readonly cooldownDuration: number;
  /** The dog strolls inside this radius around its home. */
  readonly homeRadius: number;
  /** A chase is given up this far from home, and a fleeing dog stays inside. */
  readonly leashRadius: number;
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
  /** A player standing higher than this is out of reach: dogs stay on the ground. */
  reachHeight: 0.5,
  /** Ledges up to this height do not stop a dog. */
  stepHeight: 0.12,
  /** A fleeing dog stops to look back once the player is this far away… */
  fleeComfortDistance: 6.5,
  /** …and runs again when the player has closed in to this distance. */
  fleeResumeDistance: 4.5,
  /** How close counts as having arrived at a spot. */
  arriveDistance: 0.3,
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
  searchDuration: 4,
  cooldownDuration: 3.5,
  homeRadius: 3,
  leashRadius: 16,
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
  searchDuration: 2.5,
  cooldownDuration: 3,
  homeRadius: 3,
  leashRadius: 18,
  restTime: [1.2, 3.5],
};

export const DOG_PROFILES = { vang: VANG, muc: MUC } as const;
