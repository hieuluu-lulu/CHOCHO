import { LOAN_COUNT, LOAN_LEFT, LOAN_NONE, LOAN_RIDDEN } from './loans.ts';
import { across, createTable, line, step, turn, upwards, type Row } from './table.ts';
import {
  BOAT_COUNT,
  CAGE_LOOKS,
  CRAFT_LOOKS,
  EXPRESSION_COUNT,
  FIND_COUNT,
  FARM_LOOKS,
  GARDEN_LOOKS,
  GUISE_COUNT,
  HOME_LOOKS,
  LANTERN_COUNT,
  LANDING_COUNT,
  PIG_COUNT,
  PIG_DOING_COUNT,
  PUPPY_DOING_COUNT,
  PUPPY_LOOKS,
  SEAT_COUNT,
  TOOL_COUNT,
  YARD_LOOKS,
} from './village.ts';

/**
 * What one player's window tells the others about how that player looks right now: where they
 * are, how every joint is bent, what they wear, their bicycle, one that they have borrowed, and
 * their puppy. A report is some 320 bytes, and no more than 450 with everything in it.
 */

/** The joints of a player, as the player's animation poses them. */
export const POSE_FIELDS = [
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
  'headYaw',
  'nod',
  'tilt',
  'bob',
  'offsetZ',
  'squash',
] as const;

/** For `bicycle`: a player has none, sits on it, or has left it wherever it is. */
export const BICYCLE_NONE = 0;
export const BICYCLE_RIDDEN = 1;
export const BICYCLE_LEFT = 2;

/**
 * For `calls`: they call for the ferry from this side of the river, for a boat from one of the
 * landings, by their order after `CALLS_BOAT`, or for nobody.
 */
export const CALLS_NOBODY = 0;
export const CALLS_VILLAGE = 1;
export const CALLS_ISLET = 2;
export const CALLS_BOAT = 3;

/** For `load`. An empty basket is `LOAD_BASKET`, and each quarter that is full counts one more. */
export const LOAD_NONE = 0;
export const LOAD_PARCEL = 1;
export const LOAD_DENTED = 2;
export const LOAD_RING = 3;
export const LOAD_BASKET = 4;
export const BASKET_QUARTERS = 4;

/** No joint of the game bends further, and none that did could be drawn sensibly. */
const joint = line(-8, 8);

const TABLE = createTable({
  /** Seconds of play in the window that reports: it stands still while that game is paused. */
  time: line(0, 1e7),
  x: across,
  y: upwards,
  z: across,
  facing: turn,
  /** How far a rider leans with the bicycle, and its nose points up. */
  roll: line(-2, 2),
  pitch: line(-2, 2),
  grounded: step(1),
  /** On a stool, on the back of a buffalo or on their knees: a posture that lasts. */
  settled: step(1),
  /** Which gift for the feast hangs from their hand, and one more; 0: none. */
  gift: step(3),
  /** What they have on their back: nothing, a parcel, a dented one, a swim ring, or a basket. */
  load: step(LOAD_BASKET + BASKET_QUARTERS),
  outfit: step(31),
  patches: step(9),
  sandals: step(2),
  /** How often the bell was rung; one more than before is a ring. */
  bells: step(65_535),
  /** And how often they have waved. */
  waves: step(65_535),
  /** What of the story they have found themselves in this visit: a bit for each thing. */
  finds: step(2 ** FIND_COUNT - 1),
  /** Which lantern they carry, by its order among the kinds, 0 for none; and whether they swim. */
  lantern: step(LANTERN_COUNT),
  /** The one that they make at the fair, how far that is; 0: none. */
  craft: step(CRAFT_LOOKS - 1),
  swimming: step(1),
  /** On the rack of whose bicycle they sit: that place in the room, and one more. 0: nobody's. */
  aboard: step(SEAT_COUNT),
  /** Whether a dog has them by the shorts. */
  held: step(1),
  /** Whether they are on the ferry, and for what they call. */
  afloat: step(1),
  calls: step(CALLS_BOAT + LANDING_COUNT - 1),
  /** In which boat of the river they sit, and one more; 0: in none. How often they rowed along. */
  lift: step(BOAT_COUNT),
  strokes: step(65_535),
  /** What time it is with them, a day being once round; and how dark their story wants it. */
  clock: turn,
  hold: step(2),
  /** The thunderstorm over them, by its seed; 0: none. And how many seconds ago it came up. */
  storm: step(65_535),
  stormAt: line(0, 200),
  /** Whether there is a fair this evening. */
  fair: step(1),
  /** Whether they lie in bed. */
  asleep: step(1),
  /** How they have furnished their home. */
  home: step(HOME_LOOKS - 1),
  /** And how the vegetable beds in their yard look. */
  garden: step(GARDEN_LOOKS - 1),
  /** And their patches in the fields. */
  farm: step(FARM_LOOKS - 1),
  /** And the animals behind their house. */
  yard: step(YARD_LOOKS - 1),
  /** A pig of theirs that is out of its sty, 0 for none; where it is, and what it does. */
  pig: step(PIG_COUNT),
  pigX: across,
  pigY: upwards,
  pigZ: across,
  pigFacing: turn,
  pigDoing: step(PIG_DOING_COUNT - 1),
  /** What sits in the cage that hangs from their hand, 0 for none. */
  cage: step(CAGE_LOOKS - 1),
  /** What they work with, or wave, by its order among the tools, and one more; 0: nothing. */
  tool: step(TOOL_COUNT),
  /** What is to be read in their face, by its order among the expressions; 0: nothing special. */
  face: step(EXPRESSION_COUNT - 1),
  /** Dressed up for trốn tìm: as which of the people of the market; 0 as themselves. */
  guise: step(GUISE_COUNT),
  /** Their puppy, 0 for none; where it is, and what it does. */
  puppy: step(PUPPY_LOOKS - 1),
  puppyX: across,
  puppyY: upwards,
  puppyZ: across,
  puppyFacing: turn,
  puppyDoing: step(PUPPY_DOING_COUNT - 1),
  bicycle: step(BICYCLE_LEFT),
  bicycleX: across,
  bicycleY: upwards,
  bicycleZ: across,
  bicycleFacing: turn,
  /** To whom that is lent: their place in the room, and one more; 0: to nobody. */
  lent: step(SEAT_COUNT),
  /** Whose bicycle they have borrowed, how it stands with that, and where it is; see `loans`. */
  loan: step(LOAN_COUNT),
  loanState: step(LOAN_LEFT),
  loanX: across,
  loanY: upwards,
  loanZ: across,
  loanFacing: turn,
  /** Of the bicycle that they ride, whosever it is. */
  steering: line(-1, 1),
  crank: turn,
  /** The angle to which the wheels have rolled. */
  wheel: turn,
  /** How far it lies on its side: 1 on its left one, -1 on the other, 0 upright. */
  fallen: line(-1, 1),
  /**
   * How wet they are from a ditch, from 0, dry, to muddy with green stuff on their hat; whether
   * they sit in one, where they can be pulled out; and whom they pull out of one: that place in the
   * room, and one more. 0: nobody.
   */
  soak: step(4),
  sunk: step(1),
  pulls: step(SEAT_COUNT),
  leftLeg: joint,
  rightLeg: joint,
  leftKnee: joint,
  rightKnee: joint,
  leftArm: joint,
  rightArm: joint,
  leftElbow: joint,
  rightElbow: joint,
  leftArmSpread: joint,
  rightArmSpread: joint,
  lean: joint,
  twist: joint,
  headYaw: joint,
  nod: joint,
  /** Once round, head over heels, is as if they had never left the ground. */
  tilt: turn,
  bob: joint,
  offsetZ: joint,
  squash: joint,
});

export type MotionField = (typeof TABLE.fields)[number];
export type Motion = Row<MotionField>;

export const {
  fields: MOTION_FIELDS,
  create: createMotion,
  copy: copyMotion,
  write: writeMotion,
  read: readMotion,
  mix: mixMotion,
} = TABLE;

/** Whether they ride a bicycle: their own, or one that they have borrowed. */
export const isRiding = ({
  bicycle,
  loan,
  loanState,
}: Readonly<Pick<Motion, 'bicycle' | 'loan' | 'loanState'>>): boolean =>
  bicycle === BICYCLE_RIDDEN || (loan !== LOAN_NONE && loanState === LOAN_RIDDEN);

export { wrapAngle } from './table.ts';
