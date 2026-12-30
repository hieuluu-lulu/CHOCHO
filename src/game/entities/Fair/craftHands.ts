import { MathUtils, Vector3 } from 'three';
import { FAIR_CONFIG, type CraftedKind } from '../../../data/fair';
import type { Point } from '../../world/kit/shapes';

/**
 * What hands do that make a lantern, from the first strip of bamboo until it hangs from its stick.
 * All spots are seen from between the feet of whoever kneels there: to the right, up from the mat,
 * and back; so -Z is ahead.
 */

/** What lies on the mat within reach of whoever makes one, and where the lantern stands. */
export const WORKPLACE = {
  lantern: [0, 0.19, -0.44],
  strips: [0.42, 0.03, -0.27],
  sheets: [-0.4, 0.02, -0.3],
  pots: [0.33, 0.04, -0.54],
} as const satisfies Readonly<Record<string, Point>>;

/** It is looked at from beside whoever makes it, a little behind them. */
const ASIDE = { right: 1.25, left: 1.4 } as const;
/** So far it turns from there, that one sees what it is: a fish from its side. */
const SHOWS: Readonly<Record<CraftedKind, number>> = {
  star: 0.2,
  carp: -0.95,
  rabbit: 0.5,
  dog: 0.5,
};

/**
 * The way one looks at the work of whoever sits with this heading; seen from the side of the lane,
 * where nobody sits before it: to the right of whoever looks north, to the left of the others.
 */
export const watchedFrom = (yaw: number): number =>
  yaw + (Math.cos(yaw) > 0.7 ? ASIDE.right : -ASIDE.left);

/** The way their lantern looks: towards whoever watches, more or less. */
export const turnOf = (yaw: number, kind: CraftedKind): number =>
  watchedFrom(yaw) + PI + SHOWS[kind];

/** What is in the hands: the stick in the right one first, and then in the left one. */
export type Tool = 'strip' | 'sheet' | 'brush' | 'stick' | 'raised' | null;

export interface CraftMoment {
  readonly left: Vector3;
  readonly right: Vector3;
  tool: Tool;
  /** How much of the sheet in the hands is not on the frame yet, 1 to 0. */
  sheet: number;
  /** How far the lantern has been lifted off the mat by its stick, 0 to 1. */
  lift: number;
}
export const createCraftMoment = (): CraftMoment => ({
  left: new Vector3(),
  right: new Vector3(),
  tool: null,
  sheet: 1,
  lift: 0,
});

/** Where a hand is at some moment of a movement that goes from one of these to the next. */
type Path = readonly (readonly [at: number, spot: Point])[];

const { lerp, smoothstep } = MathUtils;
const { sin, floor, min, PI } = Math;
const [LX, LY, LZ] = WORKPLACE.lantern;
/** A spot seen from the middle of the lantern. */
const by = (x: number, y: number, z: number): Point => [LX + x, LY + y, LZ + z];
const over = ([x, y, z]: Point, up: number): Point => [x, y + up, z];

const RESTS = { left: by(-0.19, -0.02, 0.1), right: by(0.19, -0.02, 0.1) } as const;
/** The left fist with the stick in it, held out over the mat. */
const HELD: Point = [-0.13, 0.43, -0.3];
/** A hand before the wind, until the candle burns; and then in the lap. */
const SHIELD: Point = [0.12, 0.38, -0.36];
const LAP: Point = [0.17, 0.2, -0.17];

/** Strip after strip is taken from the pile and tied on, at another spot each time. */
const KNOTS = [by(0.13, 0.1, 0.06), by(0.02, 0.17, 0.08), by(0.15, -0.07, 0.07)] as const;
const STRIPS = KNOTS.map((knot): Path => [
  [0, RESTS.right],
  [0.26, over(WORKPLACE.strips, 0.05)],
  [0.34, over(WORKPLACE.strips, 0.05)],
  [0.62, knot],
  [0.84, knot],
  [1, RESTS.right],
]);
/** Both hands lift a sheet off its pile, lay it over the frame, and smooth it down its sides. */
const SHEET: { readonly left: Path; readonly right: Path } = {
  left: [
    [0, RESTS.left],
    [0.2, over([-0.47, 0.02, -0.3], 0.03)],
    [0.28, over([-0.47, 0.02, -0.3], 0.03)],
    [0.52, by(-0.17, 0.22, 0.04)],
    [0.82, by(-0.2, -0.07, 0.04)],
    [1, RESTS.left],
  ],
  right: [
    [0, RESTS.right],
    [0.2, over([-0.2, 0.02, -0.28], 0.05)],
    [0.28, over([-0.2, 0.02, -0.28], 0.05)],
    [0.52, by(0.17, 0.22, 0.04)],
    [0.82, by(0.2, -0.07, 0.04)],
    [1, RESTS.right],
  ],
};
/** Into a pot, and then line by line over the paper. */
const LINES = [by(0.12, 0.05, 0.13), by(0.06, -0.04, 0.16)] as const;
const BRUSH = LINES.map((line): Path => [
  [0, RESTS.right],
  [0.2, over(WORKPLACE.pots, 0.12)],
  [0.28, over(WORKPLACE.pots, 0.09)],
  [0.46, line],
  [0.86, line],
  [1, RESTS.right],
]);
const STEADY: Point = by(-0.12, 0.13, 0.05);
/** The tassels, then the thread on top, and the stick that lies beside the strips. */
const TIES: Path = [
  [0, RESTS.right],
  [0.12, by(0.07, -0.1, 0.09)],
  [0.26, by(0.07, -0.1, 0.09)],
  [0.36, by(0.05, 0.19, 0.05)],
  [0.44, by(0.05, 0.19, 0.05)],
  [0.58, over(WORKPLACE.strips, 0.05)],
  [0.76, [0.02, 0.36, -0.32]],
  [0.86, [0.02, 0.36, -0.32]],
  [1, SHIELD],
];
const TAKES: Path = [
  [0, RESTS.left],
  [0.14, by(-0.08, 0.17, 0.06)],
  [0.5, by(-0.08, 0.17, 0.06)],
  [0.74, [-0.04, 0.35, -0.31]],
  [1, HELD],
];
/** From when on the stick is off the mat, in the other hand, and off the mat with the lantern. */
const STICK = { taken: 0.56, given: 0.76, lifts: 0.78 } as const;

const [from, to] = [new Vector3(), new Vector3()];

function along(path: Path, at: number, out: Vector3): Vector3 {
  const next = path.findIndex(([when]) => when >= at);
  const [until, end] = path[next < 0 ? path.length - 1 : next] ?? [1, RESTS.right];
  const [since, begin] = path[Math.max(next - 1, 0)] ?? [until, end];
  to.set(...end);
  if (until <= since) return out.copy(to);
  const share = smoothstep(at, since, until);
  out.lerpVectors(from.set(...begin), to, share);
  // Off the mat and down again, instead of straight through whatever stands there.
  out.y += sin(share * PI) * min(from.distanceTo(to) * 0.22, 0.09);
  return out;
}

/** What the hands do at a moment of the `work`, in steps: 2.5 is in the middle of the third. */
export function craftMoment(work: number, out: CraftMoment): CraftMoment {
  const step = min(floor(work), 4);
  const done = work - step;
  const { left, right } = out;
  left.set(...RESTS.left);
  right.set(...RESTS.right);
  [out.tool, out.lift] = [null, step === 4 ? 1 : 0];
  switch (step) {
    case 0: {
      const round = min(floor(done * STRIPS.length), STRIPS.length - 1);
      const part = done * STRIPS.length - round;
      along(STRIPS[round] ?? [], part, right);
      // Round and round goes the thread.
      const ties = smoothstep(part, 0.6, 0.68) * (1 - smoothstep(part, 0.78, 0.84));
      right.x += sin(part * 46) * 0.03 * ties;
      right.y += Math.cos(part * 46) * 0.03 * ties;
      left.y += 0.05 * ties;
      if (part > 0.3 && part < 0.84) out.tool = 'strip';
      break;
    }
    case 1: {
      const part = (done * 2) % 1;
      if (done >= 1) break;
      along(SHEET.left, part, left);
      along(SHEET.right, part, right);
      if (part > 0.24 && part < 0.8) out.tool = 'sheet';
      out.sheet = 1 - smoothstep(part, 0.54, 0.8);
      break;
    }
    case 2: {
      if (done >= 1) break;
      const round = floor(done * 2);
      const part = done * 2 - round;
      along(BRUSH[round] ?? [], part, right);
      const paints = smoothstep(part, 0.42, 0.5) * (1 - smoothstep(part, 0.79, 0.86));
      right.x += sin(part * 19) * 0.055 * paints;
      right.y += Math.cos(part * 38) * 0.022 * paints;
      left.lerp(to.set(...STEADY), sin(done * PI) ** 0.5);
      if (done > 0.06 && done < 0.96) out.tool = 'brush';
      break;
    }
    case 3:
      along(TIES, done, right);
      along(TAKES, done, left);
      right.x += done < 0.44 ? sin(done * 70) * 0.014 : 0;
      if (done > STICK.taken) out.tool = done < STICK.given ? 'stick' : 'raised';
      out.lift = smoothstep(done, STICK.lifts, 1);
      break;
    default: {
      left.set(...HELD);
      const burns = smoothstep(
        done,
        FAIR_CONFIG.craft.catches + 0.05,
        FAIR_CONFIG.craft.catches + 0.25,
      );
      right.set(...SHIELD).lerp(to.set(...LAP), burns);
      left.y += burns * 0.04;
      out.tool = 'raised';
    }
  }
  return out;
}

/** How deep one is bent over the work: it is looked at from close by, and then held out. */
export const stoopOf = ({ lift }: CraftMoment): number => lerp(0.3, 0.12, lift);
