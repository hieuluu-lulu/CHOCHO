import { BOM, NO, TEO } from '../../shared/footballMatch';

/**
 * Đá banh on the field by the river: the player and Nô in goal against Tèo, with Bờm in the other
 * goal; or everybody in a room, in two teams, see `shared/footballMatch`. Lengths in meters, times in seconds, speeds in meters per second.
 */

/** A goal of bamboo: between its posts, up to its bar, and as deep as its net reaches back. */
export const GOAL = { width: 3.6, height: 2.45, depth: 1.1, post: 0.055 } as const;

export const BALL = {
  radius: 0.19,
  gravity: 13,
  /** What is left of its speed after it bounced off the ground, and off a post or the bar. */
  bounce: 0.52,
  ring: 0.62,
  /** Grass holds a rolling ball: so much of its speed each second, and so much whatever it is. */
  drag: 0.42,
  roll: 1.1,
  /** Whoever stands in its way stops it; so much of its speed is left. */
  block: 0.3,
  /** It comes to rest before it gets this close to an animal. */
  animals: 1.3,
} as const;

export const FOOTBALL_CONFIG = {
  /** The first to score so many times has won. */
  goals: 3,
  /** One can join in from this far outside the lines, and has left when farther away than that. */
  join: 1.5,
  leave: 6,
  /** Kick-off comes after so long, celebrating a goal and the end of the game take so long. */
  ready: 1.6,
  cheer: 2.2,
  result: 4,
  /** A ball that has left the field lies out there for so long, and gets this far at most. */
  out: 0.8,
  beyond: 1.5,
  /** Whoever gets this close to the ball has it at their feet; it is lost when it gets away. */
  touch: 0.72,
  lose: 1.5,
  /** The ball keeps this far ahead of whoever has it, standing and running at full speed. */
  ahead: [0.52, 0.95],
  /** So long somebody has to press before they take the ball off another. */
  steal: { player: 0.12, striker: 0.5, person: 0.35 },
  /** Whoever has just kicked or lost the ball does not touch it for so long. */
  rest: 0.55,
  /** "Kick" pressed a little early still counts. */
  buffer: 0.32,
  kick: {
    speed: 11.4,
    /** So much of a run goes into the kick. */
    run: 0.5,
    lift: [2.1, 4.6],
    /** From this close, and turned no farther away than this, it is aimed at the goal. */
    aim: { distance: 15, angle: 1.05 },
    /** Turned aside by this much one shoots for the corner. */
    corner: 0.62,
    /** Closest to a post that anybody aims. */
    inside: 0.34,
  },
  /**
   * To a team mate: flat, as fast as it takes to get there and still be brought under control, and
   * to where they will be by then.
   */
  pass: {
    /** How fast it still is when it gets there, and how much a meter of grass takes away. */
    arrives: 4.4,
    meter: 0.62,
    fastest: 12.5,
    lift: 0.9,
    /** Nobody farther aside than this from the way one looks is meant, nor any nearer than so. */
    angle: 2.2,
    nearest: 1.2,
    /** Somebody a meter farther off is meant as little as somebody this much farther aside. */
    distance: 0.035,
  },
  striker: {
    /** Tèo runs, and runs with the ball; he shoots from this close. */
    speed: 3.7,
    dribble: 3.05,
    shoots: 6.6,
    power: 10.6,
    /** On his own he takes it easy. */
    alone: 2.2,
    /** Nobody runs into the player: he keeps this far away. */
    room: 0.62,
    /** With a mate on the ball he runs so far ahead of them, on the other side of the field. */
    support: { ahead: 3.6, aside: 2.4 },
    /** With somebody this close before him he passes, if he can. */
    crowded: 1.7,
  },
  keeper: {
    /** Stands this far in front of the line and follows the ball by so much, as far as this. */
    ahead: 0.45,
    follow: 0.42,
    farthest: 0.95,
    walk: 2.3,
    /** Sees a shot coming after so long, and throws himself so fast, as far as this. */
    reaction: [0.24, 0.42],
    dive: 3.6,
    reach: 0.52,
    /** Holds a ball slower than this and punches away a faster one. */
    hold: 8.5,
    /** Keeps it for so long, then throws it out. */
    keep: 1.1,
    throws: 8.2,
  },
} as const;

/** The match of a room, as far as its rules leave something to say. */
export const MATCH_CONFIG = {
  /** At a goal, and at the end, everybody stays where they are for so long. */
  held: 2.2,
  /** To the kick-off one runs like this, or as fast as it takes to be there so much too early. */
  pace: 4.4,
  fastest: 7.5,
  early: 0.6,
} as const;

/** The three children of the field, by their numbers in a match: Tèo, Bờm and Nô. */
export const FIELD_KIDS = [
  { who: TEO, name: 'Tèo' },
  { who: BOM, name: 'Bờm' },
  { who: NO, name: 'Nô' },
] as const;

export const fieldKidName = (who: number): string =>
  FIELD_KIDS.find((kid) => kid.who === who)?.name ?? '';

/** The children who look on from beside the field, by what makes them look as they do. */
export const FAN_KIDS = [{ seed: 7511 }, { seed: 7513 }, { seed: 7514 }, { seed: 7517 }] as const;

export const FANS_CONFIG = {
  /** They jump for joy at least so long; and turn after the ball so quickly, against a player. */
  joy: 2.2,
  turn: 0.45,
} as const;

/** What the two teams of a match wear over their shirts: the reds, and the blues. */
export const TEAM_COLORS = ['#D8392B', '#2C6FD1'] as const;

export type FootballLine =
  | 'ready'
  | 'play'
  | 'ours'
  | 'theirs'
  | 'saved'
  | 'post'
  | 'out'
  | 'won'
  | 'lost'
  /** In a room: somebody has called for a match; the player is in it, or waits for a place. */
  | 'called'
  | 'waiting'
  | 'queued'
  /** The ball is there to be had, and which goal is the one to shoot at; or a mate has it. */
  | 'attackNorth'
  | 'attackSouth'
  | 'support'
  /** Somebody has scored, for the player's side or against it; or into their own goal. */
  | 'scoredFor'
  | 'scoredAgainst'
  | 'ownGoal'
  | 'matchWon'
  | 'matchLost'
  | 'draw';
