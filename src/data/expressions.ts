/**
 * What a face can do, as numbers that run into one another: whoever goes from one expression to
 * the next passes through all that is between them. 0 is nothing of it, and 1 a lot, unless it
 * says otherwise; some go to -1, which is the opposite.
 */
export interface FaceShape {
  /** Both brows up, or down over the eyes. */
  readonly browLift: number;
  /** The inner ends up, as whoever worries has them; or down, for whoever is cross. */
  readonly browTilt: number;
  /** One brow up and the other one down. */
  readonly browCock: number;
  /** How far the upper lid is up; 1 is wide awake. */
  readonly lid: number;
  /** How far the lower lid is pushed up from below. */
  readonly cheek: number;
  /** How a shut eye is drawn: laughing for 1, asleep for -1. */
  readonly arc: number;
  /** Eyes that are squeezed shut: > and <. */
  readonly squeeze: number;
  /** One eye shut, the other one open. */
  readonly wink: number;
  /** How much white there is around the eyes. */
  readonly wide: number;
  /** Where they look: to the right of whoever it is, and up. */
  readonly lookX: number;
  readonly lookY: number;
  /** 1 is as wide as in a grin. */
  readonly mouthWidth: number;
  readonly mouthOpen: number;
  /** The corners up, or down. */
  readonly smile: number;
  /** An open mouth is flat on top in a grin, and round for an "oh". */
  readonly round: number;
  /** One corner of it higher than the other one. */
  readonly skew: number;
  /** It trembles, as a line in waves. */
  readonly wobble: number;
  /** A row of them; at 1 both rows, clenched. */
  readonly teeth: number;
  readonly tongue: number;
  /** Stuck out. */
  readonly tongueOut: number;
  /** 1 is as red as these cheeks always are. */
  readonly blush: number;
  /** Cheeks full of air, or of rice. */
  readonly puff: number;
  readonly tears: number;
  /** A drop of it on the temple. */
  readonly sweat: number;
}

/** Something that goes on by itself for as long as the expression lasts. */
export interface FaceBeat {
  /** So many times in a second. */
  readonly rate: number;
  /** How much further the mouth opens with it. */
  readonly open: number;
}

const CALM: FaceShape = {
  browLift: 0,
  browTilt: 0,
  browCock: 0,
  lid: 1,
  cheek: 0,
  arc: -0.5,
  squeeze: 0,
  wink: 0,
  wide: 0,
  lookX: 0,
  lookY: 0,
  mouthWidth: 0.78,
  mouthOpen: 0,
  smile: 1,
  round: 0,
  skew: 0,
  wobble: 0,
  teeth: 0,
  tongue: 0,
  tongueOut: 0,
  blush: 1,
  puff: 0,
  tears: 0,
  sweat: 0,
};

type Row = Partial<FaceShape> & {
  readonly beat?: FaceBeat;
  /** The eyes stay open, and on what is before them. */
  readonly steady?: boolean;
};

/** How each expression differs from a face with nothing on its mind. */
const ROWS = {
  calm: {},
  happy: {
    ...{ browLift: 0.5, cheek: 0.1, blush: 1.15 },
    ...{ mouthWidth: 1, mouthOpen: 0.95, smile: 0.5, teeth: 0.34, tongue: 0.8 },
  },
  laughing: {
    ...{ browLift: 0.8, lid: 0, arc: 1, blush: 1.35 },
    ...{ mouthWidth: 1.22, mouthOpen: 1.15, smile: 0.6, teeth: 0.34, tongue: 1 },
    beat: { rate: 4.2, open: 0.3 },
  },
  eager: {
    ...{ browLift: 0.1, browTilt: -0.4, cheek: 0.1 },
    ...{ mouthWidth: 0.9, mouthOpen: 0.55, smile: 0.6, teeth: 0.5, tongue: 0.4 },
    beat: { rate: 2.4, open: 0.12 },
  },
  tender: {
    ...{ browLift: 0.4, browTilt: 0.3, lid: 0, arc: 0.9, blush: 1.55 },
    ...{ mouthWidth: 0.72, smile: 1.1 },
  },
  proud: {
    ...{ browLift: 0.7, browTilt: -0.25, lid: 0, arc: -0.75, blush: 1.2 },
    ...{ mouthWidth: 1.05, smile: 1.25, skew: 0.25 },
  },
  cheeky: {
    ...{ browCock: 0.9, browTilt: -0.35, lid: 0.72, cheek: 0.3, lookX: 0.7 },
    ...{ mouthWidth: 0.95, smile: 0.9, skew: 0.8 },
  },
  taunting: {
    ...{ browCock: 0.6, browLift: 0.3, wink: 1, cheek: 0.1, blush: 1.2 },
    ...{ mouthWidth: 0.95, mouthOpen: 0.35, smile: 0.8, tongue: 0.6, tongueOut: 1 },
  },
  curious: {
    ...{ browCock: 0.8, browLift: 0.3, lookX: -0.7, lookY: 0.8 },
    ...{ mouthWidth: 0.42, smile: -0.1, skew: 0.5 },
  },
  focused: {
    ...{ browLift: -0.3, browTilt: -0.45, lid: 0.74, lookY: -0.7 },
    ...{ mouthWidth: 0.55, smile: 0.35, tongue: 0.5, tongueOut: 0.5, skew: 0.3 },
  },
  determined: {
    ...{ browLift: -0.5, browTilt: -0.9, lid: 0.8, cheek: 0.22 },
    ...{ mouthWidth: 0.82, mouthOpen: 0.42, smile: -0.1, teeth: 1 },
  },
  straining: {
    ...{ browLift: -0.6, browTilt: -0.9, lid: 0, squeeze: 1, blush: 1.7, sweat: 1 },
    ...{ mouthWidth: 0.98, mouthOpen: 0.52, smile: -0.25, teeth: 1 },
    beat: { rate: 3, open: 0.06 },
  },
  surprised: {
    ...{ browLift: 1, wide: 0.7, lid: 1.12 },
    ...{ mouthWidth: 0.45, mouthOpen: 1, smile: 0, round: 1 },
  },
  scared: {
    ...{ browLift: 0.8, browTilt: 1, wide: 1, lid: 1.15, blush: 0.4, sweat: 1 },
    ...{ mouthWidth: 1.05, mouthOpen: 0.95, smile: -0.8, wobble: 0.6, teeth: 0.3, tongue: 0.6 },
    beat: { rate: 7, open: 0.12 },
  },
  yelping: {
    ...{ browLift: 0.2, browTilt: 0.7, lid: 0, squeeze: 1, tears: 0.45, blush: 1.3 },
    ...{ mouthWidth: 0.95, mouthOpen: 1.1, smile: -0.5, teeth: 0.3, tongue: 1 },
    beat: { rate: 5, open: 0.15 },
  },
  embarrassed: {
    ...{ browLift: 0.3, browTilt: 0.8, lid: 0.8, lookX: -0.9, lookY: -0.4, blush: 2, sweat: 1 },
    ...{ mouthWidth: 0.75, smile: 0.2, wobble: 0.9 },
  },
  sorry: {
    ...{ browLift: 0.2, browTilt: 1, lid: 0.62, lookY: -1, blush: 1.4 },
    ...{ mouthWidth: 0.5, smile: -0.8 },
  },
  crying: {
    ...{ browLift: 0.3, browTilt: 1, lid: 0, arc: -0.6, tears: 1, blush: 1.6 },
    ...{ mouthWidth: 0.95, mouthOpen: 0.85, smile: -1, wobble: 0.35, tongue: 0.8 },
    beat: { rate: 2.6, open: 0.25 },
  },
  angry: {
    ...{ browLift: -0.7, browTilt: -1.1, lid: 0.78, cheek: 0.25, blush: 1.7 },
    ...{ mouthWidth: 0.95, mouthOpen: 0.7, smile: -1, teeth: 0.4, tongue: 0.4 },
    beat: { rate: 3.4, open: 0.3 },
  },
  tired: {
    ...{ browLift: -0.1, browTilt: 0.8, lid: 0.5, sweat: 1, blush: 1.4 },
    ...{ mouthWidth: 0.62, mouthOpen: 0.5, smile: -0.2, round: 0.5, tongue: 1 },
    beat: { rate: 1.7, open: 0.28 },
  },
  cold: {
    ...{ browLift: 0.2, browTilt: 0.9, lid: 0.72, blush: 1.8 },
    ...{ mouthWidth: 0.72, mouthOpen: 0.3, smile: -0.3, teeth: 1, wobble: 0.5 },
    beat: { rate: 9, open: 0.12 },
  },
  sleepy: {
    ...{ browLift: 0.5, browTilt: 0.3, lid: 0.34 },
    ...{ mouthWidth: 0.5, mouthOpen: 0.45, smile: 0, round: 1, tongue: 0.7 },
    beat: { rate: 0.32, open: 0.4 },
  },
  asleep: {
    ...{ browLift: -0.1, browTilt: 0.2, lid: 0, arc: -1 },
    ...{ mouthWidth: 0.4, mouthOpen: 0.1, smile: 0.4, round: 0.8 },
    beat: { rate: 0.3, open: 0.1 },
  },
  serene: {
    ...{ browLift: 0.1, browTilt: 0.2, lid: 0, arc: -0.8 },
    ...{ mouthWidth: 0.56, smile: 0.7 },
  },
  eating: {
    ...{ browLift: 0.4, lid: 0, arc: 0.9, puff: 1, blush: 1.3 },
    ...{ mouthWidth: 0.42, mouthOpen: 0.05, smile: 0.7 },
    beat: { rate: 2.8, open: 0.16 },
  },
  breathless: {
    ...{ browLift: 0.6, browTilt: 0.3, lid: 0, squeeze: 0.85, puff: 1.3, blush: 1.7 },
    ...{ mouthWidth: 0.26, smile: -0.3 },
  },
  chatting: {
    ...{ browLift: 0.35, cheek: 0.08 },
    ...{ mouthWidth: 0.76, mouthOpen: 0.12, smile: 0.7, teeth: 0.25, tongue: 0.4 },
    beat: { rate: 3.1, open: 0.55 },
  },
  /** With both eyes on their work, and nothing else on their mind. */
  busy: {
    ...{ browLift: -0.2, browTilt: -0.3, lid: 0.76, lookY: -0.7 },
    ...{ mouthWidth: 0.6, smile: 0.35 },
  },
  scolding: {
    ...{ browLift: -0.6, browTilt: -1.25, lid: 0.86, cheek: 0.15, wide: 0.15, blush: 1.9 },
    ...{ mouthWidth: 1.05, mouthOpen: 0.4, smile: -0.8, teeth: 0.45, tongue: 0.7 },
    beat: { rate: 4.1, open: 0.95 },
  },
  upset: {
    ...{ browLift: 0.1, browTilt: 0.85, lid: 0.82, cheek: 0.1 },
    ...{ mouthWidth: 0.66, smile: -0.9, skew: 0.2 },
  },
  singing: {
    ...{ browLift: 0.8, browTilt: 0.35, lid: 0, arc: -0.5, blush: 1.3 },
    ...{ mouthWidth: 0.72, mouthOpen: 0.45, smile: 0.2, round: 0.7, teeth: 0.2, tongue: 0.8 },
    beat: { rate: 1.6, open: 0.6 },
  },
  /** Cười lên nào: into a lens, and nobody blinks. */
  beaming: {
    ...{ browLift: 0.6, lid: 1.06, cheek: 0.06, blush: 1.3 },
    ...{ mouthWidth: 1.12, mouthOpen: 0.9, smile: 0.65, teeth: 0.4, tongue: 0.7 },
    steady: true,
  },
} as const satisfies Readonly<Record<string, Row>>;

export type ExpressionId = keyof typeof ROWS;

/** In this order they are told to the windows of friends: new ones go to the end. */
export const EXPRESSION_IDS = Object.keys(ROWS) as readonly ExpressionId[];

export interface Expression {
  readonly shape: FaceShape;
  readonly beat: FaceBeat | null;
  readonly steady: boolean;
}

function complete({ beat, steady = false, ...shape }: Row): Expression {
  return { shape: { ...CALM, ...shape }, beat: beat ?? null, steady };
}

export const EXPRESSIONS = Object.fromEntries(
  Object.entries<Row>(ROWS).map(([id, row]) => [id, complete(row)]),
) as Readonly<Record<ExpressionId, Expression>>;

export const FACE_PARTS = Object.keys(CALM) as readonly (keyof FaceShape)[];
