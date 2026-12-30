import { SphereGeometry, TorusGeometry, Vector3 } from 'three';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { BAMBOO, CELLOPHANE, INK, shining, strip, type CellophaneId } from './lanternPaper';
import { dab, tassel, type LanternLayers } from './lanternParts';
import { Loft, type Station } from './Loft';

const { cos, sin, PI } = Math;
const SIDES = [-1, 1] as const;

/** A limb or an ear: a skin of its own, in one paper, with hoops where they are given. */
interface Piece {
  readonly loft: Loft;
  readonly paper: CellophaneId;
  readonly hoops: readonly number[];
  readonly near: number;
  readonly far: number;
}

const mirrored = (stations: readonly Station[], side: -1 | 1): Loft =>
  new Loft(stations.map((station) => ({ ...station, x: (station.x ?? 0) * side })));

/** The ribs lie on the paper, bent in the same places: none of them sinks into it. */
const OFF = 0.0012;

/** Ribs and paper of some pieces; the first of them is the body, and is made more finely. */
function covered(pieces: readonly Piece[]): Pick<LanternLayers, 'frame' | 'paper'> {
  return {
    frame: pieces.flatMap(({ loft, hoops }, index) => [
      ...hoops.flatMap((share) =>
        strip(loft.hoop(share, index === 0 ? 14 : 8, OFF), 0.0036, BAMBOO, 3),
      ),
      ...(index === 0 ? [PI / 2, -PI / 2, 0, PI] : [PI / 2, -PI / 2]).flatMap((angle) =>
        strip(loft.lath(angle, 0, 1, index === 0 ? 20 : 8, OFF), 0.0032, BAMBOO, 3),
      ),
    ]),
    paper: pieces.map(({ loft, paper, near, far }, index) =>
      shining(index === 0 ? loft.skin(20, 14) : loft.skin(8, 8), paper, near, far),
    ),
  };
}

/** A round eye that shines, with light in it, on the skin of a head. */
function eye(head: Loft, share: number, angle: number, size: number): ColoredPart[] {
  const at = head.spot(share, angle, size * 0.1);
  const out = head.spot(share, angle, size * 1.1).sub(at);
  const glint = at
    .clone()
    .add(out)
    .add(new Vector3(0, size * 0.42, -size * 0.3));
  return [
    { geometry: dab(size, size * 1.18, size), color: INK, x: at.x, y: at.y, z: at.z },
    { geometry: dab(size * 0.36), color: '#FFFFFF', x: glint.x, y: glint.y, z: glint.z },
  ].map(({ geometry, color, x, y, z }) => ({ geometry, color, x, y, z }));
}

const RABBIT: readonly Station[] = [
  { y: -0.062, z: 0.152, wide: 0.02, high: 0.02 },
  { y: -0.05, z: 0.122, wide: 0.078, high: 0.076 },
  { y: -0.03, z: 0.06, wide: 0.108, high: 0.112 },
  { y: -0.02, z: -0.01, wide: 0.102, high: 0.108 },
  { y: 0.012, z: -0.066, wide: 0.076, high: 0.08 },
  { y: 0.07, z: -0.098, wide: 0.072, high: 0.068 },
  { y: 0.112, z: -0.136, wide: 0.084, high: 0.076 },
  { y: 0.108, z: -0.184, wide: 0.062, high: 0.056 },
  { y: 0.098, z: -0.216, wide: 0.024, high: 0.022 },
];
/** Up from the top of the head, and leaning back and apart a little. */
const RABBIT_EAR: readonly Station[] = [
  { x: 0.03, y: 0.15, z: -0.118, wide: 0.018, high: 0.014 },
  { x: 0.04, y: 0.2, z: -0.106, wide: 0.031, high: 0.018 },
  { x: 0.054, y: 0.255, z: -0.09, wide: 0.034, high: 0.018 },
  { x: 0.068, y: 0.305, z: -0.068, wide: 0.022, high: 0.013 },
  { x: 0.076, y: 0.332, z: -0.054, wide: 0.004, high: 0.004 },
];
const RABBIT_HIND: readonly Station[] = [
  { x: 0.078, y: -0.128, z: 0.104, wide: 0.012, high: 0.012 },
  { x: 0.088, y: -0.118, z: 0.066, wide: 0.034, high: 0.034 },
  { x: 0.088, y: -0.124, z: 0.006, wide: 0.032, high: 0.027 },
  { x: 0.084, y: -0.13, z: -0.042, wide: 0.01, high: 0.01 },
];
const RABBIT_FORE: readonly Station[] = [
  { x: 0.042, y: -0.012, z: -0.108, wide: 0.014, high: 0.014 },
  { x: 0.045, y: -0.07, z: -0.122, wide: 0.027, high: 0.027 },
  { x: 0.044, y: -0.122, z: -0.13, wide: 0.026, high: 0.028 },
  { x: 0.043, y: -0.148, z: -0.134, wide: 0.008, high: 0.008 },
];

/** Con thỏ: white and rose, on its haunches, with long ears that lean apart. */
export function rabbitLantern(): LanternLayers {
  const body = new Loft(RABBIT);
  const pieces: Piece[] = [
    {
      loft: body,
      paper: 'white',
      hoops: [0.16, 0.3, 0.46, 0.62, 0.78, 0.9],
      near: 0.08,
      far: 0.25,
    },
    ...SIDES.flatMap((side): Piece[] => [
      { loft: mirrored(RABBIT_EAR, side), paper: 'pink', hoops: [0.3, 0.6], near: 0.1, far: 0.42 },
      { loft: mirrored(RABBIT_HIND, side), paper: 'pink', hoops: [0.5], near: 0.1, far: 0.24 },
      { loft: mirrored(RABBIT_FORE, side), paper: 'white', hoops: [0.5], near: 0.06, far: 0.24 },
    ]),
  ];
  const tail = shining(
    new SphereGeometry(0.044, 9, 6).translate(0, -0.03, 0.168),
    'pink',
    0.1,
    0.24,
  );
  const { frame, paper } = covered(pieces);
  return {
    frame,
    paper: [...paper, tail],
    paint: [
      ...SIDES.flatMap((side) => [
        ...eye(body, 0.83, side > 0 ? 0.38 : PI - 0.38, 0.0165),
        // The rose inside of the ear, and a cheek.
        {
          geometry: mirrored(RABBIT_EAR, side).sheet(0.14, 0.86, -2.3, -0.84, 8, 4, 0.0015),
          color: CELLOPHANE.pink.far,
        },
        blush(body, 0.86, side > 0 ? -0.25 : PI + 0.25, 0.019, CELLOPHANE.pink.far),
        ...[-0.012, 0.006].flatMap((rise) => {
          const root = body.spot(0.945, side > 0 ? -0.1 : PI + 0.1);
          return strip(
            [root, root.clone().add(new Vector3(side * 0.062, rise, 0.012))],
            0.0016,
            INK,
            3,
          );
        }),
      ]),
      { geometry: dab(0.0125, 0.0095, 0.009), color: CELLOPHANE.pink.far, y: 0.107, z: -0.219 },
      ...smile(0.09, -0.212, 0.0125),
      ...bow(body.spot(0.55, -PI / 2, 0.004), CELLOPHANE.red.paper),
    ],
    tassels: tassel([0, -0.128, 0.02], 0.12, [CELLOPHANE.gold.paper, CELLOPHANE.pink.far]),
    ...{ top: 0.095, foot: 0.155 },
  };
}

const PUPPY: readonly Station[] = [
  { y: -0.078, z: 0.142, wide: 0.022, high: 0.022 },
  { y: -0.066, z: 0.112, wide: 0.076, high: 0.07 },
  { y: -0.034, z: 0.056, wide: 0.096, high: 0.1 },
  { y: 0, z: 0, wide: 0.088, high: 0.096 },
  { y: 0.042, z: -0.046, wide: 0.072, high: 0.074 },
  { y: 0.1, z: -0.07, wide: 0.07, high: 0.066 },
  { y: 0.146, z: -0.096, wide: 0.096, high: 0.08 },
  { y: 0.146, z: -0.142, wide: 0.083, high: 0.071 },
  { y: 0.126, z: -0.176, wide: 0.05, high: 0.042 },
  { y: 0.12, z: -0.212, wide: 0.042, high: 0.034 },
  { y: 0.12, z: -0.236, wide: 0.018, high: 0.016 },
];
/** Out from the top of the head, over, and down beside the cheek. */
const PUPPY_EAR: readonly Station[] = [
  { x: 0.05, y: 0.206, z: -0.09, wide: 0.02, high: 0.026 },
  { x: 0.09, y: 0.214, z: -0.092, wide: 0.02, high: 0.036 },
  { x: 0.122, y: 0.176, z: -0.1, wide: 0.02, high: 0.041 },
  { x: 0.132, y: 0.118, z: -0.104, wide: 0.016, high: 0.036 },
  { x: 0.13, y: 0.078, z: -0.104, wide: 0.004, high: 0.008 },
];
const PUPPY_FORE: readonly Station[] = [
  { x: 0.05, y: 0.012, z: -0.074, wide: 0.022, high: 0.022 },
  { x: 0.052, y: -0.052, z: -0.09, wide: 0.03, high: 0.03 },
  { x: 0.052, y: -0.114, z: -0.096, wide: 0.027, high: 0.029 },
  { x: 0.052, y: -0.142, z: -0.112, wide: 0.029, high: 0.034 },
  { x: 0.052, y: -0.154, z: -0.12, wide: 0.012, high: 0.014 },
];
const PUPPY_HIND: readonly Station[] = [
  { x: 0.076, y: -0.12, z: 0.1, wide: 0.014, high: 0.014 },
  { x: 0.086, y: -0.112, z: 0.06, wide: 0.036, high: 0.038 },
  { x: 0.086, y: -0.128, z: 0.004, wide: 0.032, high: 0.026 },
  { x: 0.084, y: -0.134, z: -0.036, wide: 0.01, high: 0.01 },
];
/** Curled up over the back. */
const PUPPY_TAIL: readonly Station[] = Array.from({ length: 7 }, (_, index) => {
  const [turn, share] = [-0.7 + index * 0.62, index / 6];
  const thick = 0.026 * sin(PI * Math.min(0.24 + share * 0.72, 1));
  return {
    ...{ x: share * 0.02, y: 0.045 + sin(turn) * 0.062, z: 0.142 + cos(turn) * 0.05 },
    ...{ wide: thick, high: thick },
  };
});

/** Con cún: golden with brown patches, one ear lower than the other, its tail in a curl. */
export function puppyLantern(): LanternLayers {
  const body = new Loft(PUPPY);
  const pieces: Piece[] = [
    { loft: body, paper: 'gold', hoops: [0.14, 0.27, 0.4, 0.54, 0.7, 0.84], near: 0.08, far: 0.27 },
    ...SIDES.flatMap((side): Piece[] => [
      {
        loft: mirrored(PUPPY_EAR, side),
        paper: 'orange',
        hoops: [0.4, 0.72],
        near: 0.1,
        far: 0.26,
      },
      { loft: mirrored(PUPPY_FORE, side), paper: 'gold', hoops: [0.45], near: 0.06, far: 0.24 },
      { loft: mirrored(PUPPY_HIND, side), paper: 'gold', hoops: [0.5], near: 0.1, far: 0.25 },
    ]),
    { loft: new Loft(PUPPY_TAIL), paper: 'orange', hoops: [0.5], near: 0.1, far: 0.26 },
  ];
  return {
    ...covered(pieces),
    paint: [
      ...SIDES.flatMap((side) => [
        ...eye(body, 0.735, side > 0 ? 0.62 : PI - 0.62, 0.017),
        blush(body, 0.74, side > 0 ? -0.1 : PI + 0.1, 0.018, CELLOPHANE.red.paper),
      ]),
      // A patch over one eye, and one on the back.
      {
        geometry: body.sheet(0.61, 0.79, 0.3, 1.3, 6, 6, 0.002),
        color: CELLOPHANE.orange.far,
      },
      {
        geometry: body.sheet(0.14, 0.34, PI * 0.42, PI * 0.96, 7, 7, 0.002),
        color: CELLOPHANE.orange.far,
      },
      { geometry: dab(0.019, 0.0145, 0.013), color: INK, y: 0.133, z: -0.238 },
      ...smile(0.098, -0.226, 0.019),
      { geometry: dab(0.0125, 0.017, 0.006), color: CELLOPHANE.pink.far, y: 0.08, z: -0.226 },
      ...collar(body),
    ],
    tassels: tassel([0, -0.128, 0.02], 0.12, [CELLOPHANE.gold.paper, CELLOPHANE.green.paper]),
    ...{ top: 0.092, foot: 0.166 },
  };
}

/** A red band round the neck, with a small bell. */
function collar(body: Loft): ColoredPart[] {
  const bell = body.spot(0.49, -PI / 2, 0.012);
  return [
    ...strip(body.hoop(0.49, 16, 0.004), 0.0085, CELLOPHANE.red.paper, 5),
    {
      geometry: dab(0.017),
      color: CELLOPHANE.gold.paper,
      x: bell.x,
      y: bell.y,
      z: bell.z,
    },
    { geometry: dab(0.006), color: INK, x: bell.x, y: bell.y - 0.008, z: bell.z - 0.012 },
  ].map(({ geometry, color, x, y, z }: ColoredPart) => ({
    ...{ geometry, color, x: x ?? 0, y: y ?? 0, z: z ?? 0 },
  }));
}

const blush = (
  body: Loft,
  share: number,
  angle: number,
  size: number,
  color: string,
): ColoredPart => {
  const { x, y, z } = body.spot(share, angle, -size * 0.42);
  return { geometry: dab(size * 0.75, size * 0.8, size), color, x, y, z };
};

/** Two little bows side by side, below the nose. */
const smile = (y: number, z: number, size: number): ColoredPart[] =>
  SIDES.map((side) => ({
    geometry: new TorusGeometry(size, 0.0024, 4, 8, PI).rotateZ(PI),
    color: INK,
    ...{ x: side * size, y: y + size * 0.4, z },
  }));

/** A ribbon tied before the chest. */
const bow = ({ x, y, z }: Vector3, color: string): ColoredPart[] => [
  { geometry: dab(0.012), color, x, y, z },
  ...SIDES.flatMap((side) => [
    { geometry: dab(0.026, 0.017, 0.009).rotateZ(side * 0.4), color, x: x + side * 0.03, y, z },
    {
      geometry: dab(0.008, 0.026, 0.006).rotateZ(side * 0.4),
      color,
      ...{ x: x + side * 0.014, y: y - 0.03, z },
    },
  ]),
];
