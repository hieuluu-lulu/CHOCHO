import type { Spot } from '../../navigation/Spot';
import type { DogState } from './DogState';

/** What a dog knows about the player in one step. */
export interface DogSenses {
  playerX: number;
  playerZ: number;
  /** Horizontal speed of the player. */
  playerSpeed: number;
  /** Horizontal distance to the player. */
  distance: number;
  /** Whether nothing solid was in the line of sight when it was last checked. */
  visible: boolean;
  /** Whether the player stands low enough for a dog on the ground to get at. */
  reachable: boolean;
  /** Whether the player is on a bicycle: no dog can resist one, and each runs its fastest. */
  riding: boolean;
  /** Whether the dog knows this player for now, and lets them pass without a look. */
  familiar: boolean;
  /** Whether a dog already has the player by the shorts: one at a time is quite enough. */
  held: boolean;
  /** The bank of the ditch that the player has fallen into; null while they have not. */
  bank: Readonly<Spot> | null;
}

/** What a dog wants to do with its legs in one step. */
export interface DogIntent {
  /** `rest`: stay put. `watch`: stay put and turn to the spot. `go`: travel to the spot. */
  action: 'rest' | 'watch' | 'go';
  x: number;
  z: number;
  /** Top speed on the way. */
  speed: number;
  /** Being this close to the spot counts as having arrived. */
  arrive: number;
  /** Distance from the spot at which to come to rest; negative to run through at full speed. */
  standOff: number;
  /** How fast the spot itself moves away, so that braking for it does not let it escape. */
  leadSpeed: number;
}

/** Where a dog finds spots to stroll to and to retreat to; `NavigationSystem` is one. */
export interface DogTerrain {
  pickSpotNear(
    centerX: number,
    centerZ: number,
    radius: number,
    random: () => number,
    out: Spot,
  ): boolean;
  pickRetreat(
    fromX: number,
    fromZ: number,
    threatX: number,
    threatZ: number,
    homeX: number,
    homeZ: number,
    leash: number,
    out: Spot,
  ): boolean;
}

/** Every way from one state to another. Anything not listed here cannot happen. */
export const DOG_TRANSITIONS = {
  IDLE: [
    ...['WANDER', 'NOTICE_PLAYER', 'BARK_REACT', 'INSPECT_SANDAL'],
    ...['BEG', 'LISTEN', 'EAT', 'SEE_OFF'],
  ],
  WANDER: [
    ...['IDLE', 'NOTICE_PLAYER', 'BARK_REACT', 'INSPECT_SANDAL'],
    ...['BEG', 'LISTEN', 'EAT', 'SEE_OFF'],
  ],
  NOTICE_PLAYER: ['BARK_REACT', 'IDLE', 'RETURN_HOME', 'INSPECT_SANDAL'],
  BARK_REACT: ['CHASE_PLAYER', 'FLEE_PLAYER', 'COOLDOWN', 'RETURN_HOME', 'INSPECT_SANDAL'],
  CHASE_PLAYER: ['TUG', 'SEARCH', 'COOLDOWN', 'RETURN_HOME', 'INSPECT_SANDAL'],
  TUG: ['COOLDOWN', 'RETURN_HOME'],
  FLEE_PLAYER: ['COOLDOWN', 'RETURN_HOME'],
  SEARCH: ['CHASE_PLAYER', 'RETURN_HOME', 'INSPECT_SANDAL'],
  INSPECT_SANDAL: ['COOLDOWN', 'FLEE_PLAYER', 'RETURN_HOME'],
  RETURN_HOME: ['IDLE', 'FLEE_PLAYER', 'BARK_REACT', 'INSPECT_SANDAL', 'BEG', 'EAT'],
  COOLDOWN: ['RETURN_HOME', 'FLEE_PLAYER', 'BARK_REACT', 'INSPECT_SANDAL'],
  // Only of dogs with a duty, or with a meal waiting for them.
  BEG: ['RETURN_HOME', 'LISTEN', 'BARK_REACT', 'EAT', 'SEE_OFF'],
  LISTEN: ['IDLE', 'BARK_REACT', 'BEG', 'EAT', 'SEE_OFF'],
  EAT: ['IDLE'],
  SEE_OFF: ['RETURN_HOME'],
} as const satisfies Record<DogState, readonly DogState[]>;

/** Why a dog changed its state. */
export type TransitionReason =
  | 'rested'
  | 'arrived'
  | 'blocked'
  | 'timed-out'
  | 'noticed-player'
  | 'lost-interest'
  | 'alerted'
  | 'teased'
  | 'provoked'
  | 'kept-distance'
  | 'caught'
  | 'tore'
  | 'tired'
  | 'left-territory'
  | 'lost-sight'
  | 'found'
  | 'gave-up'
  | 'shaken-off'
  | 'calmed'
  | 'called-off'
  | 'player-safe'
  | 'distracted'
  | 'curious'
  | 'lost-interest-in-sandal'
  | 'snatched'
  /** The player sits in a ditch, dripping: that is quite enough. */
  | 'soaked'
  /** On duty: there is fish at the gate, there was a sound, and somebody small is in the yard. */
  | 'lured'
  | 'heard'
  | 'intruder'
  | 'seen-off'
  /** Something to eat, and then a full belly. */
  | 'treated'
  | 'fed'
  /** Another window thinks for it, and says so. */
  | 'told';

/** What is told of a dog that another window thinks for; see `mirror`. */
export interface DogMood {
  readonly state: DogState;
  readonly trophy: boolean;
  /** Whether it can be set off now. */
  readonly loose: boolean;
  /** Whether it has run, and has tired of it, since it was last at home. */
  readonly ran: boolean;
  readonly spent: boolean;
}

export type TransitionListener = (from: DogState, to: DogState, reason: TransitionReason) => void;
