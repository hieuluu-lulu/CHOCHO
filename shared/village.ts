import { across, createTable, line, step, turn, upwards, type Row } from './table.ts';

/**
 * What everybody in a room shares of the village: its dogs and its ferry. Each of them is kept
 * by one window at a time, which works out what it does and tells the others; they show it as
 * they are told. A dog is kept by the window of whoever it minds, so that nobody is ever chased,
 * or caught, by something that happened a moment ago somewhere else.
 */

/**
 * So many places there are in a room. It is no number that anybody should ever come up against:
 * when a xóm chung is full, the next one opens. The children of the games have those after it.
 */
export const SEAT_COUNT = 64;
/** A day in the village, in seconds of play: from one sunrise to the next. */
export const DAY_LENGTH = 1080;
/** The dogs of the village, by their order in it. */
export const DOG_COUNT = 10;
/** The boats that go about on the river, by their order there. Whoever keeps the ferry has them. */
export const BOAT_COUNT = 10;
/** The landings to which somebody can call one of them. */
export const LANDING_COUNT = 5;
/** The ferry has the place after them. */
export const FERRY = DOG_COUNT;
/** Everything that is kept. */
export const KEPT_COUNT = DOG_COUNT + 1;
/** What the story leaves lying about, by its order there: one who finds it tells the others. */
export const FIND_COUNT = 21;
/** How a home is furnished is told as one number, less than this; see `furnishedCode`. */
export const HOME_LOOKS = 5 ** 5;
/** And so are the beds in its yard, with what grows in each; see `gardenCode`. */
export const GARDEN_LOOKS = 16 ** 6;
/** The patches in the fields that are their own; see `farmCode`. As many as a double can tell. */
export const FARM_LOOKS = 7 ** 18;
/** The hens, ducks and pigs behind their house, and how those are; see `yardCode`. */
export const YARD_LOOKS = 5 ** 5 * 2 * 7 * 4 * (4 ** 5 * 2 * 7) * (4 ** 2 * 2 * 2);
/** Which of their pigs is out of its sty, by its place there, and one more; and what it is up to. */
export const PIG_COUNT = 2;
export const PIG_DOING_COUNT = 8;
/** What is in the bamboo cage that they carry; see `cageCode`. */
export const CAGE_LOOKS = 1 + 3 * 2 * 5;
/** What a friend can do for somebody's animals; see `CARE_DEEDS`. */
export const CARE_COUNT = 6;
/** What somebody can have in their hands for their work: a hoe, a broom, two fingers and the like. */
export const TOOL_COUNT = 18;
/** The lanterns that somebody can carry; see `LANTERN_KINDS`. */
export const LANTERN_COUNT = 5;
/** How far somebody is with one that they make: of which kind, and what is on it; `craftCode`. */
export const CRAFT_KIND_COUNT = 4;
export const CRAFT_SHARES = 200;
export const CRAFT_LOOKS = 1 + CRAFT_KIND_COUNT * (CRAFT_SHARES + 1);
/** What is to be read in somebody's face; see `EXPRESSION_IDS`. */
export const EXPRESSION_COUNT = 32;
/** And which puppy somebody has, how big it is and what it is called; see `puppyCode`. */
export const PUPPY_LOOKS = 1 + 4 * 4 * 8;
/** As whom one can go in a game of trốn tìm; see `GUISES`. */
export const GUISE_COUNT = 12;
/** What a puppy can be doing. */
export const PUPPY_DOING_COUNT = 13;
/** What strangers can say to each other; see `PHRASES`. */
export const PHRASE_COUNT = 13;
/** The bicycles that stand about in the village for whoever asks, by the order they are built in. */
export const STAND_COUNT = 27;
/** The sandals that a player can throw. */
export const SANDAL_COUNT = 2;

/** One dog, as its keeper has it. */
export const DOG_TABLE = createTable({
  dog: step(DOG_COUNT - 1),
  x: across,
  z: across,
  facing: turn,
  speed: line(0, 40),
  turnSpeed: line(-40, 40),
  /** What it is doing, by the order of the states that a dog has. */
  state: step(15),
  /** Whether it looks at somebody, and where that is against the way it faces. */
  watches: step(1),
  attention: turn,
  /** Whether it has a scrap of somebody's shorts. */
  trophy: step(1),
  /** Whether anybody can set it off now: such a dog can be had by whoever asks for it. */
  loose: step(1),
  /** Whether it has had its run, and has tired of running, since it was last at home. */
  ran: step(1),
  spent: step(1),
});
export type DogRow = Row<(typeof DOG_TABLE.fields)[number]>;

/** For `state` of a sandal. */
export const SANDAL_STATES = ['worn', 'flying', 'lying', 'carried'] as const;

/** One of a player's sandals. */
export const SANDAL_TABLE = createTable({
  state: step(SANDAL_STATES.length - 1),
  x: across,
  y: upwards,
  z: across,
  yaw: turn,
  /** Turns it has made in the air. */
  spin: line(-100, 100),
});
export type SandalRow = Row<(typeof SANDAL_TABLE.fields)[number]>;

/** Where the ferry is in its round. */
export const FERRY_TABLE = createTable({
  /** Counts the crossings. */
  trip: step(65_535),
  crossing: step(1),
  leaving: step(1),
  /** Seconds since it moored, and the share of the way across that lies behind. */
  since: line(0, 1e7),
  gone: line(0, 1),
});
export type FerryRow = Row<(typeof FERRY_TABLE.fields)[number]>;

/** For `way` of a boat: on its round, or off to a landing on a way of its own. */
export const WAY_ROUND = 0;
export const WAY_PASSAGE = 1;

/** Where one of the boats on the river is, and what it is about. */
export const BOAT_TABLE = createTable({
  x: across,
  z: across,
  yaw: turn,
  /** On which kind of way it is, and how many meters along it. */
  way: step(WAY_PASSAGE),
  along: line(0, 5000),
  /** The share of its speed that it has. */
  pace: line(0, 4),
  /** Seconds for which it still lies at a landing, and meters that it still has to go to one. */
  stay: line(0, 600),
  left: line(0, 5000),
  /** To which landing it goes next, and one more; 0: it only looks about. */
  next: step(LANDING_COUNT),
});
export type BoatRow = Row<(typeof BOAT_TABLE.fields)[number]>;
