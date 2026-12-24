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
] as const;

export type DogState = (typeof DOG_STATES)[number];
