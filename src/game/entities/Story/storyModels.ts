import {
  CircleGeometry,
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
