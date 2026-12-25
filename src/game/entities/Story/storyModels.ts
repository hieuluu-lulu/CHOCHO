import {
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  IcosahedronGeometry,
  LatheGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../../data/palette';
import type { StoryThingKind } from '../../../data/story';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { createColoredSandal } from '../Keepsakes/keepsakeModels';
import { createDarkLamp } from './lanternModels';

export const PAPER = '#FBF3DC';
const INK = '#5B4A3A';
const CHALK = '#FFF8E6';
export const BALL_RADIUS = 0.17;

/** The things of the story, by kind. All shapes are original and built here. */
const MODELS: Readonly<Record<StoryThingKind, () => BufferGeometry>> = {
  page: createPage,
  arrow: createArrow,
  stash: createStash,
  hat: createHat,
  ball: createBall,
  photo: createPhoto,
  corner: createCorner,
  carving: createCarving,
  box: createBox,
  key: createKey,
  lamp: createDarkLamp,
};

export function createStoryThing(kind: StoryThingKind): BufferGeometry {
  return MODELS[kind]();
}

/** A speech bubble with three dots: somebody has something to say. */
export function createBubble(): BufferGeometry {
  return mergeColoredParts([
    { geometry: new SphereGeometry(1, 14, 10).scale(0.26, 0.2, 0.09), color: PAPER },
    {
      geometry: new SphereGeometry(1, 8, 6).scale(0.07, 0.09, 0.05),
      color: PAPER,
      x: -0.12,
      y: -0.2,
    },
    ...[-0.11, 0, 0.11].flatMap((x) =>
      [-1, 1].map((face) => ({
        geometry: new SphereGeometry(0.034, 8, 6),
        color: INK,
        x,
        z: face * 0.075,
      })),
    ),
  ]);
}

/** A paw print flat on the ground, its toes towards -Z: one pad and four toes. */
export function createGroundPaw(): BufferGeometry {
  const toes = [
    [-0.085, 0.03],
    [-0.032, 0.085],
    [0.032, 0.085],
    [0.085, 0.03],
  ] as const;
  return mergeGeometries([
    new CircleGeometry(0.068, 8).scale(1.15, 0.9, 1).translate(0, -0.035, 0),
    ...toes.map(([x, y]) => new CircleGeometry(0.029, 6).translate(x, y, 0)),
  ]).rotateX(-Math.PI / 2);
}

/** A page of the list: a sheet torn from an exercise book, ruled, with a title in red. */
export function createPage(): BufferGeometry {
  const lines = [0.08, 0.01, -0.06, -0.13].flatMap((y) =>
    [-1, 1].map((face) => ({
      geometry: new RoundedBoxGeometry(0.26, 0.016, 0.004, 1, 0.002),
      color: '#7BA7C9',
      y,
      z: face * 0.008,
    })),
  );
  const title = [-1, 1].map((face) => ({
    geometry: new RoundedBoxGeometry(0.2, 0.035, 0.004, 1, 0.002),
    color: PALETTE.paperRed,
    y: 0.16,
    z: face * 0.008,
  }));
  return mergeColoredParts([
    { geometry: new RoundedBoxGeometry(0.36, 0.48, 0.012, 2, 0.005), color: PAPER },
    ...lines,
    ...title,
  ]);
}

/** What an old photograph has turned to: its paper, and the picture on it. */
const SEPIA = { paper: '#EADFC4', light: '#CDB38A', dark: '#7A5B3C' } as const;

const outline = (corners: readonly (readonly [x: number, y: number])[]): Shape =>
  new Shape(corners.map(([x, y]) => new Vector2(x, y)));

/** Four children in front of a tree, on a print whose four corners have been torn off. */
function createPhoto(): BufferGeometry {
  const [x, y, cut] = [0.24, 0.17, 0.075];
  const print = (scale: number): Shape =>
    outline([
      [(-x + cut) * scale, -y * scale],
      [(x - cut * 0.8) * scale, -y * scale],
      [x * scale, (-y + cut) * scale],
      [x * scale, (y - cut * 0.7) * scale],
      [(x - cut) * scale, y * scale],
      [(-x + cut * 0.7) * scale, y * scale],
      [-x * scale, (y - cut) * scale],
      [-x * scale, (-y + cut * 0.8) * scale],
    ]);
  const children = [
    [-0.12, 0.052],
    [-0.04, 0.06],
    [0.045, 0.055],
    [0.115, 0.036],
  ] as const;
  const picture = [-1, 1].flatMap((face): ColoredPart[] => [
    {
      geometry: new ShapeGeometry(print(0.86)).rotateY(face < 0 ? Math.PI : 0),
      color: SEPIA.light,
      z: face * 0.007,
    },
    {
      geometry: new CircleGeometry(0.095, 10).scale(1.5, 0.62, 1).rotateY(face < 0 ? Math.PI : 0),
      color: '#A98C62',
      y: 0.075,
      z: face * 0.008,
    },
    ...children.flatMap(([at, tall]): ColoredPart[] => [
      {
        geometry: new RoundedBoxGeometry(0.05, tall * 1.7, 0.004, 1, 0.002),
        color: SEPIA.dark,
        x: at,
        y: -0.105 + tall * 0.85,
        z: face * 0.009,
      },
      {
        geometry: new SphereGeometry(0.023, 8, 6).scale(1, 1, 0.25),
        color: SEPIA.dark,
        x: at,
        y: -0.085 + tall * 1.7,
        z: face * 0.009,
      },
    ]),
  ]);
  return mergeColoredParts([
    {
      geometry: new ExtrudeGeometry(print(1), { depth: 0.01, bevelEnabled: false }),
      color: SEPIA.paper,
      z: -0.005,
    },
    ...picture,
  ]);
}

/** One of the four corners, as large as it takes to be seen. */
function createCorner(): BufferGeometry {
  const piece = (scale: number): Shape =>
    outline([
      [-0.14 * scale, -0.11 * scale],
      [0.15 * scale, -0.11 * scale],
      [0.07 * scale, -0.02 * scale],
      [0.02 * scale, 0.02 * scale],
      [-0.05 * scale, 0.12 * scale],
      [-0.14 * scale, 0.16 * scale],
    ]);
  return mergeColoredParts([
    {
      geometry: new ExtrudeGeometry(piece(1), { depth: 0.012, bevelEnabled: false }),
      color: SEPIA.paper,
      z: -0.006,
    },
    ...[-1, 1].map((face): ColoredPart => ({
      geometry: new ShapeGeometry(piece(0.62)).rotateY(face < 0 ? Math.PI : 0).scale(face, 1, 1),
      color: SEPIA.light,
      z: face * 0.008,
    })),
  ]);
}

/**
 * A stone that leans back a little, with moss round its foot. What children have scratched into it
 * says the same in every language: a tree with hanging roots, and an arrow.
 */
function createCarving(): BufferGeometry {
  const strokes = [
    // The trunk, its roots, and what hangs from the crown.
    [-0.02, 0.32, 0.022, 0.12, 0.05],
    [0.03, 0.32, 0.022, 0.12, -0.08],
    [-0.055, 0.265, 0.06, 0.02, 0.5],
    [0.07, 0.265, 0.06, 0.02, -0.5],
    [-0.11, 0.345, 0.014, 0.08, 0],
    [0.12, 0.35, 0.014, 0.07, 0],
    // The arrow under it.
    [0, 0.17, 0.32, 0.022, 0.03],
    [0.125, 0.2, 0.09, 0.022, -0.7],
    [0.125, 0.145, 0.09, 0.022, 0.7],
  ] as const;
  const crown = [
    [-0.09, 0.42, 0.055],
    [0.01, 0.46, 0.065],
    [0.11, 0.42, 0.052],
  ] as const;
  const scratched = { color: '#5F584C', z: -0.076 } as const;
  const stone = mergeColoredParts([
    {
      geometry: new RoundedBoxGeometry(0.62, 0.66, 0.15, 3, 0.07),
      color: PALETTE.stone,
      y: 0.28,
    },
    ...strokes.map(([x, y, wide, high, turn]): ColoredPart => ({
      geometry: new RoundedBoxGeometry(wide, high, 0.012, 1, 0.005).rotateZ(-turn),
      ...scratched,
      // Read from in front of the stone, along positive Z, where X runs to the left.
      x: -x,
      y,
    })),
    ...crown.map(([x, y, size]): ColoredPart => ({
      geometry: new TorusGeometry(size, 0.01, 4, 14),
      ...scratched,
      x: -x,
      y,
    })),
  ]).rotateX(-0.16);
  const moss = [-0.3, -0.12, 0.1, 0.28].map((x, index): ColoredPart => ({
    geometry: new IcosahedronGeometry(0.075, 1).scale(1.3, 0.6, 1),
    color: index % 2 === 0 ? PALETTE.leafGreen : PALETTE.leafLight,
    x,
    y: 0.02,
    z: -0.1 - (index % 2) * 0.03,
  }));
  return mergeGeometries([stone, mergeColoredParts(moss)]);
}

/** Half the length, the height and half the depth of the old box, without its lid. */
const BOX = { half: 0.3, height: 0.24, depth: 0.19, lid: 0.13 } as const;

/** The box from below: planks and iron bands, open at the top, with what the four put into it. */
export function createBoxBase(): BufferGeometry {
  const { half, height, depth } = BOX;
  return mergeColoredParts([
    {
      geometry: new RoundedBoxGeometry(half * 2, height, depth * 2, 2, 0.02),
      color: PALETTE.wood,
      y: height / 2,
    },
    ...[-0.19, 0.19].map((x): ColoredPart => ({
      geometry: new RoundedBoxGeometry(0.05, height + 0.012, depth * 2 + 0.024, 1, 0.008),
      color: PALETTE.gateCharcoal,
      x,
      y: height / 2,
    })),
    {
      geometry: new RoundedBoxGeometry(0.1, 0.1, 0.03, 1, 0.01),
      color: PALETTE.gold,
      y: height - 0.05,
      z: -depth - 0.012,
    },
    // Seen once the lid is up: dark inside, with a spinning top, marbles and a rolled-up list.
    {
      geometry: new RoundedBoxGeometry(half * 2 - 0.08, 0.012, depth * 2 - 0.08, 1, 0.005),
      color: '#4A3524',
      y: height + 0.002,
    },
    {
      geometry: new CylinderGeometry(0.058, 0.008, 0.1, 10).rotateZ(0.9),
      color: PALETTE.plasticRed,
      x: -0.14,
      y: height + 0.05,
    },
    ...[0.0, 0.06, 0.03].map((x, index): ColoredPart => ({
      geometry: new SphereGeometry(0.026, 8, 6),
      color: ['#4C9CD0', '#7FA35E', '#E0B050'][index] ?? PALETTE.gold,
      x,
      y: height + 0.03,
      z: index * 0.05 - 0.06,
    })),
    {
      geometry: new CylinderGeometry(0.03, 0.03, 0.26, 8).rotateX(Math.PI / 2),
      color: PAPER,
      x: 0.18,
      y: height + 0.04,
    },
  ]);
}

/** Its lid, hinged at the origin and closed over the box that lies before it, along -Z. */
export function createBoxLid(): BufferGeometry {
  const { half, depth, lid } = BOX;
  return mergeColoredParts([
    {
      geometry: new RoundedBoxGeometry(half * 2 + 0.02, lid, depth * 2 + 0.02, 3, 0.05),
      color: PALETTE.woodDark,
      y: lid / 2,
      z: -depth,
    },
    ...[-0.19, 0.19].map((x): ColoredPart => ({
      geometry: new RoundedBoxGeometry(0.05, lid + 0.012, depth * 2 + 0.04, 1, 0.008),
      color: PALETTE.gateCharcoal,
      x,
      y: lid / 2,
      z: -depth,
    })),
    // Tooth marks, in a curve.
    ...[-0.09, -0.045, 0, 0.045, 0.09].map((x): ColoredPart => ({
      geometry: new CircleGeometry(0.013, 8).rotateX(-Math.PI / 2),
      color: '#3E2A1A',
      x,
      y: lid + 0.003,
      z: -depth - 0.05 + x * x * 7,
    })),
  ]);
}

/** Where the hinge of the lid is on the box. */
export const BOX_HINGE = { y: BOX.height, z: BOX.depth } as const;

/** The box as it was buried: closed. */
function createBox(): BufferGeometry {
  return mergeGeometries([createBoxBase(), createBoxLid().translate(0, BOX_HINGE.y, BOX_HINGE.z)]);
}

/** A brass key on a red string. */
function createKey(): BufferGeometry {
  const brass = PALETTE.gold;
  return mergeColoredParts([
    { geometry: new TorusGeometry(0.075, 0.021, 8, 16), color: brass, y: 0.15 },
    { geometry: new CylinderGeometry(0.02, 0.02, 0.27, 8), color: brass, y: -0.06 },
    ...[-0.11, -0.175].map((y): ColoredPart => ({
      geometry: new RoundedBoxGeometry(0.085, 0.03, 0.022, 1, 0.006),
      color: brass,
      x: 0.05,
      y,
    })),
    {
      geometry: new TorusGeometry(0.085, 0.009, 5, 14).scale(0.62, 1.2, 1).rotateY(0.7),
      color: PALETTE.plasticRed,
      y: 0.28,
    },
  ]);
}

/** Na's arrow, drawn on the ground in chalk and pointing along -Z, with a flower beside it. */
function createArrow(): BufferGeometry {
  const arrow = new Shape(
    (
      [
        [-0.13, -0.7],
        [0.13, -0.7],
        [0.11, 0.1],
        [0.36, 0.06],
        [0, 0.72],
        [-0.36, 0.06],
        [-0.11, 0.1],
      ] as const
    ).map(([x, y]) => new Vector2(x, y)),
  );
  const flat = (geometry: BufferGeometry): BufferGeometry => geometry.rotateX(-Math.PI / 2);
  const petals = Array.from({ length: 5 }, (_, index): ColoredPart => {
    const angle = (index / 5) * Math.PI * 2;
    return {
      geometry: flat(new CircleGeometry(0.075, 10)),
      color: '#F6A9BC',
      x: 0.5 + Math.cos(angle) * 0.095,
      z: 0.42 + Math.sin(angle) * 0.095,
    };
  });
  return mergeColoredParts([
    { geometry: flat(new ShapeGeometry(arrow)), color: CHALK },
    ...petals,
    {
      geometry: flat(new CircleGeometry(0.06, 10)),
      color: PALETTE.gold,
      x: 0.5,
      y: 0.004,
      z: 0.42,
    },
  ]);
}

/** What Mực has carried off over the summer: odd sandals in a heap, and a ball with them. */
function createStash(): BufferGeometry {
  const sandals = [
    { tone: ['#E9A640', '#F6C868', '#8E5A1E'], x: -0.25, y: 0.05, z: 0.1, turn: 0.5, tip: 0 },
    { tone: ['#3F7FB5', '#7FB4DC', '#24506F'], x: 0.24, y: 0.05, z: 0.16, turn: -0.9, tip: 0 },
    { tone: ['#D9478A', '#F39ABF', '#8C2A57'], x: 0.02, y: 0.17, z: 0.02, turn: 2.2, tip: 0.24 },
    { tone: ['#4C9A52', '#8FCB8C', '#2C5F31'], x: 0.04, y: 0.05, z: -0.3, turn: 1.4, tip: 0 },
  ] as const;
  const heap = sandals.map(({ tone: [sole, strap, holes], x, y, z, turn, tip }) =>
    createColoredSandal({ sole, strap, holes })
      .rotateX(tip - Math.PI / 2)
      .rotateY(turn)
      .translate(x, y, z),
  );
  return mergeGeometries([
    ...heap,
    createBall().scale(0.7, 0.7, 0.7).translate(-0.34, 0.12, -0.24),
  ]);
}

/** A leaf hat that the wind has taken off somebody. */
function createHat(): BufferGeometry {
  const cone = (profile: readonly (readonly [number, number])[]): LatheGeometry =>
    new LatheGeometry(
      profile.map(([radius, height]) => new Vector2(radius, height)),
      24,
    );
  const ring = (lift: number): ColoredPart => ({
    geometry: new TorusGeometry(0.4 * (1 - lift / 0.3) + 0.004, 0.007, 5, 24).rotateX(Math.PI / 2),
    color: '#C9A45C',
    y: lift,
  });
  return mergeColoredParts([
    {
      geometry: cone([
        [0.4, 0],
        [0.2, 0.15],
        [0.02, 0.292],
        [0, 0.3],
      ]),
      color: '#F0DDA8',
    },
    ring(0.01),
    ring(0.09),
    ring(0.17),
    // The chin strap hangs out below.
    {
      geometry: new TorusGeometry(0.2, 0.012, 5, 16, Math.PI).rotateZ(Math.PI),
      color: PALETTE.lotusPink,
    },
  ]);
}

/** The football of the children who play in front of the communal house. */
function createBall(): BufferGeometry {
  const patches = (
    [
      [0, 1, 0],
      [0.75, 0.3, 0.55],
      [-0.75, 0.3, 0.55],
      [0, 0.3, -0.95],
      [0.6, -0.75, -0.3],
      [-0.6, -0.75, -0.3],
    ] as const
  ).map(([x, y, z]): ColoredPart => ({
    geometry: new IcosahedronGeometry(BALL_RADIUS * 0.42, 0),
    color: PALETTE.plasticBlue,
    x: x * BALL_RADIUS * 0.72,
    y: y * BALL_RADIUS * 0.72,
    z: z * BALL_RADIUS * 0.72,
  }));
  return mergeColoredParts([
    { geometry: new IcosahedronGeometry(BALL_RADIUS, 2), color: PALETTE.wallWhite },
    ...patches,
  ]);
}
