/** Everything a dog can be doing. `DogBrain` lists the transitions between them. */
export const DOG_STATES = [
  'IDLE',
  'WANDER',
  'NOTICE_PLAYER',
  'BARK_REACT',
  'CHASE_PLAYER',
  'TUG',
  'FLEE_PLAYER',
  'SEARCH',
  'INSPECT_SANDAL',
  'RETURN_HOME',
  'COOLDOWN',
  /** Of the dogs who guard a yard: eyes only for the fish, and ears up at a sound. */
  'BEG',
  'LISTEN',
  /** They have been given something, or run a child off, whom no dog ever gets hold of. */
  'EAT',
  'SEE_OFF',
] as const;

export type DogState = (typeof DOG_STATES)[number];
