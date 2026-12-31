import { MathUtils, type Euler } from 'three';
import type { StockPart } from './stockParts';
import type { StockBody, StockShape } from './StockBody';

/** How one of a shape is held, in meters and radians. */
interface Stance {
  /** The middle of the trunk: how high it is, and how high it is above whatever it lies on, on a side. */
  readonly middle: number;
  readonly flank: number;
  /** Its hips, about which it stands up: how far back they are, and how high. */
  readonly hips: readonly [back: number, high: number];
  /** By how much it comes down when it lies on its belly. */
  readonly drop: number;
  /** Sitting on its rump with its forelegs straight: how far it leans back, and comes down. */
  readonly sits: readonly [lean: number, down: number];
  /** The head as a pitch: held up, and down at the ground. */
  readonly bow: readonly [up: number, down: number];
  /** How far a leg swings at a walk. */
  readonly swing: number;
  /** Beats of the wings in radians per second, and how far they go. */
  readonly beat: readonly [rate: number, swing: number];
}

const FOWL = { hips: [0, 0], sits: [0, 0], bow: [0, -2], swing: 0.45, beat: [44, 1] } as const;
const PIG = { swing: 0.5, beat: [0, 0] } as const;

export const STANCES: Readonly<Record<StockShape, Stance>> = {
  chick: { ...FOWL, middle: 0.074, flank: 0.05, drop: 0.03, bow: [0, -1.35], beat: [60, 0.9] },
  pullet: { ...FOWL, middle: 0.22, flank: 0.07, drop: 0.12 },
  hen: { ...FOWL, middle: 0.26, flank: 0.11, drop: 0.125 },
  duckling: { ...FOWL, middle: 0.068, flank: 0.05, drop: 0.028, bow: [0, -1.25], beat: [52, 0.8] },
  youngDuck: { ...FOWL, middle: 0.145, flank: 0.08, drop: 0.06, bow: [0, -1.6], beat: [38, 0.8] },
  duck: { ...FOWL, middle: 0.18, flank: 0.12, drop: 0.075, bow: [0, -1.7], beat: [36, 0.8] },
  piglet: {
    ...PIG,
    middle: 0.165,
    flank: 0.095,
    hips: [0.105, 0.115],
    drop: 0.07,
    sits: [0.4, 0.075],
    bow: [0.1, -0.86],
  },
  shoat: {
    ...PIG,
    middle: 0.28,
    flank: 0.135,
    hips: [0.175, 0.2],
    drop: 0.14,
    sits: [0.45, 0.145],
    bow: [0.08, -1.08],
  },
  pig: {
    ...PIG,
    middle: 0.29,
    flank: 0.225,
    hips: [0.255, 0.165],
    drop: 0.045,
    sits: [0.32, 0.145],
    bow: [0.06, -1.0],
  },
};

/** How far it goes up on something, and how far a duck stands on its head. */
const REAR = 0.72;
const DIPS = -1.3;
/** Diagonal legs step together; at a gallop the forelegs do, and then the hind ones. */
const WALK = [0, Math.PI, Math.PI, 0] as const;
const GALLOP = [0, 0.7, Math.PI, Math.PI + 0.7] as const;
/** Wings opened less than this are drawn folded; and lying down so far, the feet are not seen. */
const FOLDED = 0.25;
const TUCKED = 0.55;

const isPig = (shape: StockShape): boolean =>
  shape === 'piglet' || shape === 'shoat' || shape === 'pig';
/** A short thing that comes again and again, from 0 to 1 and back, each time a little later. */
const now = (time: number, every: number, lasts: number): number => {
  const at = MathUtils.euclideanModulo(time, every) / lasts;
  return at < 1 ? Math.sin(at * Math.PI) : 0;
};

/** A hen that pecks bows from the hips, and not with her neck alone. */
const leanOf = ({ shape, bow, lie, afloat }: StockBody): number =>
  isPig(shape) || afloat ? 0 : Math.max(bow, 0) * (1 - lie) * 0.42;

/** Whether a part is there at all, the way it holds itself. `time` is its own. */
export function isShown(role: StockPart['role'], body: StockBody, time: number): boolean {
  if (role === 'fold') return body.wings <= FOLDED;
  if (role === 'wing') return body.wings > FOLDED;
  // Everybody blinks, each in their own time, and now and then twice.
  if (role === 'lid') return body.shut || time % 3.7 < 0.11 || (time + 0.27) % 7.4 < 0.1;
  if (role !== 'leg' || isPig(body.shape)) return true;
  // A swimming duck keeps its feet to itself, and a sitting hen sits on them.
  return !(body.afloat ? body.dip < 0.4 : body.lie > TUCKED);
}

/** The body as a whole, about the middle of its trunk: how far it leans which way. */
export function poseRoot(body: StockBody, yaw: number, time: number, angles: Euler): void {
  const wiggle = isPig(body.shape) ? 0 : Math.sin(time * 21) * 0.13 * body.wag;
  const shaken = Math.sin(time * 37) * 0.2 * body.shake;
  angles.set(
    body.pitch +
      body.rear * REAR +
      body.sit * STANCES[body.shape].sits[0] +
      body.dip * DIPS -
      leanOf(body),
    yaw + wiggle,
    body.bank + shaken + body.flop * 1.48,
    'YXZ',
  );
}

/** Sets the angles of one part at its joint. `number` counts its joints. */
export function posePart(
  { role }: StockPart,
  number: number,
  body: StockBody,
  time: number,
  angles: Euler,
): void {
  const { shape, pace, stride, lie, rear, flop, kick, shake, bow } = body;
  const stance = STANCES[shape];
  const sat = body.sit * stance.sits[0];
  const pig = isPig(shape);
  const side = number === 0 ? -1 : 1;
  switch (role) {
    case 'body':
    case 'fold':
      // Whoever walks on two legs rocks from side to side; a pig does so with its rump.
      angles.set(0, 0, Math.sin(stride) * (pig ? 0.035 : 0.09) * pace, 'YXZ');
      return;
    case 'head':
    case 'lid': {
      const [up, down] = stance.bow;
      angles.set(
        MathUtils.lerp(up, down, bow) + leanOf(body),
        body.look * (1 - Math.max(bow, 0) * 0.6),
        0,
        'YXZ',
      );
      angles.z = Math.sin(time * 37 + 0.7) * 0.32 * shake;
      if (pig) {
        // It snuffles with its snout in something, and nods as it goes. On its side it rests its cheek.
        angles.x += Math.sin(time * 11) * 0.05 * bow + Math.sin(stride * 2) * 0.05 * pace;
        angles.y += Math.sin(time * 7.3) * 0.07 * bow - flop * 0.3;
        angles.x -= sat * 0.8 + rear * REAR * 0.75 + lie * (1 - Math.abs(flop)) * 0.12;
        angles.x += Math.sin(time * 13) * 0.2 * kick;
      } else if (!body.afloat) angles.x += Math.sin(stride * 2) * 0.13 * pace;
      return;
    }
    case 'ear': {
      // They lean outwards, flap as it runs, and one of them twitches now and then.
      const flaps = Math.sin(stride * 2 + 0.6) * (0.1 + body.gallop * 0.3) * pace;
      const twitch = now(time + number * 2.9, 5.3, 0.32) * Math.sin(time * 46) * 0.4;
      const beats = Math.sin(time * 37 + number) * 0.7 * shake;
      const laid = body.gallop * 0.55 + kick * 0.3;
      angles.set(-0.12 + laid + flaps, -side * 0.62, -side * (0.62 + laid * 0.4) + twitch + beats);
      angles.order = 'YXZ';
      return;
    }
    case 'tail': {
      const goes = Math.sin(time * 17) * 0.75 * body.wag;
      angles.set(goes * 0.3, goes + Math.sin(time * 1.7) * 0.14, Math.sin(time * 2.3) * 0.2, 'YXZ');
      return;
    }
    case 'leg':
    case 'shin': {
      const phase = MathUtils.lerp(WALK[number] ?? 0, GALLOP[number] ?? 0, body.gallop);
      const swing =
        Math.sin(stride + phase) * pace * MathUtils.lerp(stance.swing, 0.95, body.gallop);
      const front = pig && number < 2;
      const still = 1 - Math.max(lie, Math.abs(flop));
      let x = swing * still + (front ? -sat : body.sit * 1.2);
      let z = 0;
      if (pig) {
        // On its belly its legs are under it, forwards and backwards; on its side they lie as they fell.
        const belly = lie * (1 - Math.abs(flop));
        x += belly * (front ? 1.32 : -1.32) + flop * (front ? 0.22 : -0.2) * (number % 2 ? 1 : 0.4);
        x += rear * (front ? 0.78 : -REAR);
        x += Math.sin(time * 16 + number * 1.9) * 0.75 * kick;
        // Those on top come down over the others.
        const above = flop > 0 ? number % 2 === 1 : number % 2 === 0;
        z = -flop * (above ? 0.34 : 0.06);
      } else if (body.afloat) x += Math.sin(time * 9 + number * Math.PI) * 0.7;
      else x += leanOf(body);
      angles.set(x, 0, z, 'YXZ');
      return;
    }
    case 'stub': {
      // Along the body, or beating: it is of no use, but one never knows.
      const [rate, far] = stance.beat;
      const open = body.wings;
      const beat = Math.sin(time * rate) * far * open;
      angles.set(0, side * open * 0.9, -side * (-0.12 - open * 0.9 - beat * 0.5), 'YXZ');
      return;
    }
    case 'wing': {
      const [rate, far] = stance.beat;
      const spread = body.wings;
      const beat = MathUtils.lerp(Math.sin(time * rate) * far, 0.14, body.glide) * spread;
      // Opening, it comes out from along the body to its side; the left one is turned over.
      const back = (-Math.PI / 2) * (1 - spread);
      if (number === 0) angles.set(0, -back, Math.PI - beat, 'YXZ');
      else angles.set(0, back, beat, 'YXZ');
    }
  }
}
