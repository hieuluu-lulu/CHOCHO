import type { BufferGeometry } from 'three';
import { loft, shaded } from '../../world/kit/loft';
import type { Point } from '../../world/kit/shapes';
import {
  ball,
  COVER,
  pelts,
  smoothHull,
  smoothLimb,
  type Pelt,
  type Section,
} from '../Fauna/animalShapes';
import { everywhere, patched, PATCHES } from './pigHide';
import type { StockPart } from './stockParts';

const SKIN = '#F3B5A2';
const ROSY = '#EC9187';
const HOOF = '#54403B';
const HIDE = { color: SKIN, cover: COVER.hair } as const;

/** What tells a piglet from a pig: not its size alone. All in meters, at scale 1. */
interface PigFrame {
  /** Its trunk from the rump to the neck. */
  readonly trunk: readonly Section[];
  /** Where the head hangs on it, and how large it is against that of a grown one. */
  readonly head: Point;
  readonly face: number;
  /** How long its snout is, and how large its ears are, against the head. */
  readonly snout: number;
  readonly ears: number;
  /** How big the eyes are, against the head. */
  readonly eyes: number;
  /** Where the legs hang: how far aside, how high, and the front and the hind ones along Z. */
  readonly legs: {
    readonly aside: number;
    readonly y: number;
    readonly z: readonly [number, number];
  };
  /** How thick a leg is, against its length. */
  readonly stout: number;
  readonly tail: Point;
  readonly curl: number;
}

/** Heo lớn: a sway back, a belly that all but trails on the ground, and jowls. */
const GROWN: PigFrame = {
  trunk: [
    [0.44, 0.335, 0, 0, 0],
    [0.41, 0.335, 0.105, 0.11, 0.12],
    [0.33, 0.33, 0.186, 0.17, 0.185],
    [0.19, 0.305, 0.232, 0.168, 0.222],
    [0.03, 0.283, 0.254, 0.138, 0.238],
    [-0.13, 0.292, 0.242, 0.16, 0.222],
    [-0.27, 0.322, 0.206, 0.18, 0.186],
    [-0.38, 0.342, 0.148, 0.145, 0.145],
    [-0.43, 0.345, 0, 0, 0],
  ],
  head: [0, 0.37, -0.335],
  face: 1,
  snout: 0.86,
  ears: 1,
  eyes: 1,
  legs: { aside: 0.135, y: 0.165, z: [-0.245, 0.255] },
  stout: 1.2,
  tail: [0, 0.42, 0.405],
  curl: 1,
};

/** Heo choai: long legs, a flat belly, and ears for which the head has yet to grow. */
const HALF: PigFrame = {
  trunk: [
    [0.3, 0.292, 0, 0, 0],
    [0.28, 0.292, 0.07, 0.075, 0.075],
    [0.22, 0.29, 0.118, 0.108, 0.115],
    [0.12, 0.282, 0.138, 0.106, 0.128],
    [0.01, 0.276, 0.143, 0.1, 0.13],
    [-0.1, 0.28, 0.138, 0.108, 0.124],
    [-0.19, 0.294, 0.12, 0.114, 0.112],
    [-0.26, 0.306, 0.086, 0.09, 0.09],
    [-0.295, 0.308, 0, 0, 0],
  ],
  head: [0, 0.332, -0.235],
  face: 0.79,
  snout: 0.92,
  ears: 1.12,
  eyes: 1.18,
  legs: { aside: 0.079, y: 0.2, z: [-0.165, 0.175] },
  stout: 0.8,
  tail: [0, 0.34, 0.278],
  curl: 0.8,
};

/** Heo con: a barrel on four pegs, half of it head, and a snout that is only just there. */
const YOUNG: PigFrame = {
  trunk: [
    [0.185, 0.168, 0, 0, 0],
    [0.172, 0.168, 0.052, 0.054, 0.052],
    [0.13, 0.168, 0.084, 0.076, 0.082],
    [0.06, 0.164, 0.1, 0.08, 0.094],
    [-0.02, 0.162, 0.103, 0.08, 0.096],
    [-0.09, 0.168, 0.094, 0.08, 0.088],
    [-0.14, 0.176, 0.07, 0.066, 0.068],
    [-0.17, 0.178, 0, 0, 0],
  ],
  head: [0, 0.205, -0.13],
  face: 0.64,
  snout: 0.62,
  ears: 1,
  eyes: 1.5,
  legs: { aside: 0.056, y: 0.115, z: [-0.095, 0.105] },
  stout: 1.02,
  tail: [0, 0.198, 0.168],
  curl: 0.62,
};

/** The skull of a grown one from the nape to the snout, against the joint of the neck. */
const SKULL: readonly Section[] = [
  [0.085, -0.01, 0, 0, 0],
  [0.06, -0.008, 0.1, 0.095, 0.095],
  [0, 0, 0.15, 0.135, 0.14],
  [-0.075, 0, 0.157, 0.13, 0.142],
  [-0.135, -0.022, 0.13, 0.1, 0.112],
  [-0.18, -0.045, 0.092, 0.072, 0.078],
  [-0.225, -0.056, 0.071, 0.056, 0.058],
  [-0.27, -0.056, 0.068, 0.055, 0.054],
  [-0.292, -0.054, 0.07, 0.057, 0.055],
];
/** The snout begins here: that of a young one is shorter from there on. */
const STOP = -0.13;

const alongSnout = (z: number, long: number): number => (z < STOP ? STOP + (z - STOP) * long : z);

/** Where the right eye is on the head, how large, and how far aside it looks, in radians. */
function eyeOf({ face, eyes: size, snout }: PigFrame) {
  const s = 0.0215 * face * size;
  return { s, x: 0.107 * face, y: 0.05 * face, z: alongSnout(-0.128, snout) * face };
}
const GAZE = 0.72;
/** Puts what belongs to an eye there, turned the way it looks. */
const onFace = (geometry: BufferGeometry, side: number, frame: PigFrame): BufferGeometry => {
  const { x, y, z } = eyeOf(frame);
  return geometry
    .rotateX(0.12)
    .rotateY(-side * GAZE)
    .translate(side * x, y, z);
};

/** Eyes that shine, each in a rosy rim. */
function eyes(frame: PigFrame): Pelt[] {
  const { s } = eyeOf(frame);
  const spark = (size: number, x: number, y: number): BufferGeometry =>
    ball(s * size, s * size, s * 0.12, 5, 3).translate(s * x, s * y, -s * 0.9);
  return [-1, 1].flatMap((side): Pelt[] => [
    { geometry: onFace(ball(s * 1.24, s * 1.26, s * 0.7, 10, 5), side, frame), color: ROSY },
    { geometry: onFace(ball(s, s * 1.06, s * 0.95, 10, 7), side, frame), color: '#231A1B' },
    // The sun in it, on the same side of both.
    { geometry: onFace(spark(0.32, 0.28, 0.4), side, frame), color: '#FFFFFF' },
    { geometry: onFace(spark(0.15, -0.3, -0.34), side, frame), color: '#FFFFFF' },
  ]);
}

/** Its lids, shut: the skin over the eye, and a line that smiles. */
function lids(frame: PigFrame): BufferGeometry {
  const { s } = eyeOf(frame);
  const line = (): BufferGeometry =>
    smoothLimb(
      [-1, -0.5, 0, 0.5, 1].map((share) => {
        const thick = s * (Math.abs(share) === 1 ? 0.05 : 0.2);
        const down = (1 - share * share) * 0.5;
        const out = Math.sqrt(Math.max(1.22 ** 2 - share * share - down * down, 0));
        return [share * s * 1.05, (0.1 - down) * s, -out * s, thick, thick] as const;
      }),
      2,
      5,
    );
  return pelts(
    [-1, 1].flatMap((side): Pelt[] => [
      { geometry: onFace(ball(s * 1.26, s * 1.3, s * 1.18, 10, 6), side, frame), ...HIDE },
      { geometry: onFace(line(), side, frame), color: '#5A3A36' },
    ]),
  );
}

function headOf(frame: PigFrame): BufferGeometry {
  const { face, snout } = frame;
  const sections = SKULL.map(([z, y, wide, up, down]): Section => [
    alongSnout(z, snout) * face,
    y * face,
    wide * face,
    up * face,
    down * face,
  ]);
  const skull = shaded(smoothHull(sections, 2, { sides: 16 }), ({ x, y, z }, normal) => {
    // Rosy cheeks, and a muzzle that is darker towards its end.
    const cheek = Math.max(
      1 -
        Math.hypot(Math.abs(x) - 0.12 * face, y + 0.035 * face, (z + 0.11 * face) * 0.8) /
          (0.07 * face),
      0,
    );
    const muzzle = Math.min(Math.max((-z / face - 0.17) / 0.12, 0), 1);
    const rosy = Math.max(Math.min(cheek * 1.6, 1) * 0.85, muzzle * 0.8);
    const under = 1 - Math.max(-normal.y, 0) * 0.08;
    return [under, under * (1 - rosy * 0.2), under * (1 - rosy * 0.16)];
  });
  const tip = alongSnout(-0.292, snout) * face;
  const y = -0.054 * face;
  const disc = loft(
    [
      { at: [0, y, tip + 0.012 * face], wide: 0.069 * face, up: 0.056 * face, down: 0.054 * face },
      { at: [0, y, tip - 0.008 * face], wide: 0.074 * face, up: 0.061 * face, down: 0.058 * face },
      { at: [0, y, tip - 0.019 * face], wide: 0.066 * face, up: 0.054 * face, down: 0.051 * face },
      { at: [0, y, tip - 0.0205 * face], wide: 0, up: 0, down: 0 },
    ],
    { sides: 14 },
  );
  const nostrils = [-1, 1].map((side): Pelt => ({
    geometry: ball(0.0125 * face, 0.0215 * face, 0.006 * face, 8, 5).rotateZ(side * 0.2),
    color: '#8E4A48',
    x: side * 0.026 * face,
    y: y + 0.004 * face,
    z: tip - 0.0205 * face,
  }));
  // The corners of the mouth go up: it is a content animal.
  const mouth = [-1, 1].map((side): Pelt => ({
    geometry: smoothLimb(
      [
        [side * 0.02, -0.108, -0.262, 0.002, 0.002],
        [side * 0.064, -0.093, -0.235, 0.0045, 0.0045],
        [side * 0.094, -0.082, -0.19, 0.005, 0.005],
        [side * 0.119, -0.056, -0.16, 0.002, 0.002],
      ].map(
        ([a = 0, b = 0, c = 0, wide = 0, up = 0]) =>
          [a * face, b * face, alongSnout(c, snout) * face, wide * face, up * face] as const,
      ),
      2,
      5,
    ),
    color: '#A65C57',
  }));
  return pelts([
    { geometry: skull, ...HIDE },
    { geometry: disc, color: ROSY },
    ...nostrils,
    ...mouth,
    ...eyes(frame),
  ]);
}

/** A large leaf of an ear, hollow in front, that stands up and falls over at its tip. */
function earOf({ face, ears }: PigFrame): BufferGeometry {
  const s = face * ears;
  const rings = [
    [-0.012, 0.01, 0.04, 0.018],
    [0.03, 0, 0.07, 0.013],
    [0.076, -0.016, 0.088, 0.01],
    [0.118, -0.05, 0.08, 0.009],
    [0.146, -0.098, 0.052, 0.008],
    [0.152, -0.146, 0.018, 0.006],
    [0.151, -0.158, 0, 0],
  ] as const;
  const leaf = loft(
    rings.map(([y, z, wide, thick]) => ({
      at: [0, y * s, z * s] as Point,
      wide: wide * s,
      up: thick * s,
    })),
    { sides: 10, up: [0, 1, 1] },
  );
  // Rosy inside; the outside is the hide.
  const inner = shaded(leaf, (_, normal) => {
    const front = Math.min(Math.max(-normal.z - normal.y * 0.4, 0) * 1.6, 1);
    return [1, 1 - front * 0.2, 1 - front * 0.17];
  });
  return pelts([{ geometry: inner, ...HIDE }]);
}

/** One turn and a half, like a pig's tail. */
function tailOf({ curl }: PigFrame): BufferGeometry {
  const points = Array.from({ length: 15 }, (_, index) => {
    const share = index / 14;
    const turn = share * Math.PI * 3.1 - Math.PI / 2;
    const wide = 0.036 * curl * Math.min(share * 4, 1) * (1 - share * 0.35);
    const thick = 0.0135 * curl * (1 - share * 0.55);
    return {
      at: [
        Math.cos(turn) * wide,
        (0.012 + Math.sin(turn) * wide * 1.05 + share * 0.02) * 1,
        (share * 0.085 + 0.004) * curl,
      ] as Point,
      wide: index === 14 ? 0 : thick,
      up: index === 14 ? 0 : thick,
    };
  });
  return pelts([{ geometry: loft(points, { sides: 6, up: [0, 0, 1] }), ...HIDE }]);
}

/** A short leg down to its two toes; its joint is where it goes into the body. */
function legOf({ legs: { y }, stout }: PigFrame): BufferGeometry {
  const s = (y / 0.2) * stout;
  const shank = smoothLimb(
    [
      [0, 0.055 * s, 0.004, 0.05 * s, 0.062 * s],
      [0, -y * 0.2, 0.002, 0.052 * s, 0.06 * s],
      [0, -y * 0.58, 0.004, 0.034 * s, 0.038 * s],
      [0, -y * 0.82, 0, 0.035 * s, 0.039 * s],
      [0, -y * 0.88, -0.002, 0.035 * s, 0.04 * s],
    ],
    2,
    9,
  );
  const toes = [-1, 1].map((side): Pelt => ({
    geometry: loft(
      [
        { at: [side * 0.017 * s, -y * 0.84, 0], wide: 0.018 * s, up: 0.036 * s },
        { at: [side * 0.0185 * s, -y * 0.99, -0.006 * s], wide: 0.0195 * s, up: 0.044 * s },
        { at: [side * 0.0185 * s, -y, -0.006 * s], wide: 0, up: 0 },
      ],
      { sides: 7, up: [0, 0, -1] },
    ),
    color: HOOF,
  }));
  return pelts([{ geometry: shank, ...HIDE }, ...toes]);
}

function pigOf(frame: PigFrame): readonly StockPart[] {
  const { trunk, head, face, legs, tail, ears } = frame;
  const [back, front] = [trunk[0]?.[0] ?? 0, trunk.at(-1)?.[0] ?? 0];
  const [middle, half] = [(back + front) / 2, (back - front) / 2];
  const [, y, , up, down] = trunk[Math.floor(trunk.length / 2)] ?? [0, 0, 0, 1, 1];
  const wide = Math.max(...trunk.map(([, , each]) => each));
  const hide = shaded(smoothHull(trunk, 3, { sides: 18 }), (_, normal) => {
    // Paler below, where no sun has ever been, and rosy at the seams.
    const under = Math.max(-normal.y, 0);
    return [1, 1 + under * 0.05, 1 + under * 0.06];
  });
  const body = patched(pelts([{ geometry: hide, ...HIDE }]), PATCHES.trunk, (at) =>
    at.set(at.x / wide, (at.y - y) / (at.y > y ? up : down), (at.z - middle) / half),
  );
  const skull = patched(headOf(frame), PATCHES.head, (at) => at.divideScalar(face));
  const place = (x: number, z: number): Point => [x * legs.aside, legs.y, z];
  return [
    { role: 'body', geometry: body, joints: [[0, 0, 0]] },
    { role: 'head', geometry: skull, joints: [head] },
    {
      role: 'lid',
      geometry: patched(lids(frame), PATCHES.head, (at) => at.divideScalar(face)),
      joints: [head],
    },
    {
      role: 'ear',
      geometry: everywhere(earOf(frame), 1, -1),
      joints: [-1, 1].map((side): Point => [
        side * 0.092 * face,
        0.088 * face,
        (-0.01 - ears * 0.01) * face,
      ]),
      hangs: head,
    },
    { role: 'tail', geometry: everywhere(tailOf(frame), 1, -1), joints: [tail] },
    {
      role: 'leg',
      geometry: everywhere(legOf(frame), -1, -1),
      joints: [
        place(-1, legs.z[0]),
        place(1, legs.z[0]),
        place(-1, legs.z[1]),
        place(1, legs.z[1]),
      ],
    },
  ];
}

export const piglet = (): readonly StockPart[] => pigOf(YOUNG);
export const shoat = (): readonly StockPart[] => pigOf(HALF);
export const pig = (): readonly StockPart[] => pigOf(GROWN);
