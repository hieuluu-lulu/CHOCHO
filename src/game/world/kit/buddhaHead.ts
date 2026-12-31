import { CatmullRomCurve3, TubeGeometry, Vector3, type BufferGeometry } from 'three';
import { icosahedron } from '../../../utils/ellipsoid';
import { GILT, type Carving } from './buddhaBody';
import { carve, egg, frontOf, join, limb, sculpt, type Distance } from './sculpt';

export const HAIR = '#2B3350';
const LIPS = '#C2513A';
const CORAL = '#D9443B';
const SIDES = [-1, 1] as const;

/** A shape on either side of the middle, reckoned once: it is the same on both. */
const paired =
  (distance: Distance): Distance =>
  (x, y, z) =>
    distance(Math.abs(x), y, z);

const FACE: Distance = (() => {
  const skull = egg([0, 1.335, 0.035], [0.165, 0.19, 0.178]);
  const jaw = egg([0, 1.228, -0.012], [0.131, 0.158, 0.136]);
  const chin = egg([0, 1.112, -0.088], [0.05, 0.036, 0.038]);
  const cheek = paired(egg([0.074, 1.21, -0.078], [0.064, 0.062, 0.056]));
  const bridge = limb([0, 1.335, -0.142], [0, 1.226, -0.181], 0.013, 0.0205);
  const wing = paired(egg([0.021, 1.219, -0.164], [0.014, 0.012, 0.016]));
  const innerBrow = paired(limb([0.018, 1.33, -0.147], [0.066, 1.35, -0.139], 0.009, 0.0095));
  const outerBrow = paired(limb([0.066, 1.35, -0.139], [0.126, 1.322, -0.092], 0.0095, 0.007));
  const socket = paired(egg([0.062, 1.302, -0.168], [0.044, 0.021, 0.026]));
  const lid = paired(egg([0.062, 1.297, -0.131], [0.044, 0.0225, 0.0265]));
  const neck = limb([0, 0.95, 0.06], [0, 1.16, 0.045], 0.095, 0.085);
  return (x, y, z) => {
    let away = join(skull(x, y, z), jaw(x, y, z), 0.09);
    away = join(away, chin(x, y, z), 0.05);
    away = join(away, cheek(x, y, z), 0.06);
    away = carve(away, socket(x, y, z), 0.03);
    away = join(away, lid(x, y, z), 0.007);
    away = join(away, Math.min(innerBrow(x, y, z), outerBrow(x, y, z)), 0.022);
    away = join(away, join(bridge(x, y, z), wing(x, y, z), 0.014), 0.024);
    // Three rings round the neck.
    let ring = 0;
    for (const height of [1.02, 1.055, 1.09])
      ring = Math.max(ring, 1 - Math.abs(y - height) / 0.011);
    return join(away, neck(x, y, z) + ring * 0.007, 0.03);
  };
})();

/** Long ears, as of somebody who once wore a prince's heavy rings. */
const EARS: Distance = paired(
  (() => {
    const shell = egg([0.171, 1.272, 0.04], [0.021, 0.074, 0.043]);
    const lobe = egg([0.166, 1.17, 0.026], [0.018, 0.074, 0.024]);
    const hollow = egg([0.196, 1.275, 0.038], [0.016, 0.045, 0.022]);
    const hole = egg([0.182, 1.158, 0.03], [0.012, 0.024, 0.009]);
    return (x, y, z) => {
      const ear = join(shell(x, y, z), lobe(x, y, z), 0.03);
      return carve(carve(ear, hollow(x, y, z), 0.012), hole(x, y, z), 0.006);
    };
  })(),
);

const MOUTH: Distance = (() => {
  /** A spot on the face, so far in front of it. */
  const on = (x: number, y: number, ahead: number): readonly [number, number, number] => [
    x,
    y,
    frontOf(FACE, x, y, -0.3, 0.1) - ahead,
  ];
  // The corners go up a little.
  const upper = paired(limb(on(0.008, 1.1665, 0.002), on(0.05, 1.1755, -0.001), 0.0092, 0.0048));
  const lower = paired(limb(on(0, 1.1505, 0.001), on(0.034, 1.16, -0.002), 0.0102, 0.006));
  return (x, y, z) => join(upper(x, y, z), lower(x, y, z), 0.003);
})();

/** The hair ends at the brow in front, above the ears, and at the nape behind. */
const HAIRLINE = (x: number, y: number, z: number): number =>
  1.425 - 0.78 * (z + 0.15) + x * x * 0.4 - y;

const CROWN: Distance = (() => {
  const cap = egg([0, 1.352, 0.052], [0.179, 0.184, 0.187]);
  const knot = egg([0, 1.512, 0.06], [0.112, 0.092, 0.112]);
  return (x, y, z) => Math.max(join(cap(x, y, z), knot(x, y, z), 0.05), HAIRLINE(x, y, z));
})();

/** The head of the Buddha: eyes cast down, a small smile, and hair in rows of curls. */
export function sculptHead(): readonly Carving[] {
  const face: Distance = (x, y, z) => join(FACE(x, y, z), EARS(x, y, z), 0.008);
  const head = (): BufferGeometry =>
    sculpt({
      layers: [
        { distance: face, color: GILT.skin, gloss: 0.35 },
        { distance: CROWN, color: HAIR, gloss: 0 },
      ],
      min: [-0.22, 0.94, -0.24],
      max: [0.22, 1.69, 0.28],
      cell: 0.0155,
      shade: GILT.shade,
      shine: GILT.shine,
      backless: true,
    });
  // Finer than the rest: a smile is a matter of millimeters.
  const mouth = (): BufferGeometry =>
    sculpt({
      layers: [{ distance: MOUTH, color: LIPS, gloss: 0.5 }],
      min: [-0.066, 1.13, -0.18],
      max: [0.066, 1.195, -0.08],
      cell: 0.0062,
      shade: '#7A2A1C',
      shine: '#F0A07E',
      backless: true,
    });
  const parts: Carving[] = [
    [head, '#FFFFFF'],
    [mouth, '#FFFFFF'],
  ];

  /** A line that lies on the face, through these points of it as seen from the front. */
  const line = (through: readonly (readonly [number, number])[], thick: number): BufferGeometry =>
    new TubeGeometry(
      new CatmullRomCurve3(
        through.map(([x, y]) => new Vector3(x, y, frontOf(FACE, x, y, -0.3, 0.1) - thick * 0.2)),
      ),
      9,
      thick,
      4,
    );
  for (const side of SIDES) {
    const across = (points: readonly (readonly [number, number])[]) =>
      points.map(([x, y]) => [x * side, y] as const);
    // Lids nearly closed, in the curve of a lotus petal, a fold above them, and the brow in one
    // long line that begins at the nose.
    const lashes = [
      [0.02, 1.298],
      [0.044, 1.287],
      [0.068, 1.284],
      [0.092, 1.289],
      [0.115, 1.302],
    ] as const;
    const fold = lashes.map(([x, y], index) => [x, y + (index % 4 === 0 ? 0.008 : 0.026)] as const);
    const brow = [
      [0.017, 1.318],
      [0.03, 1.34],
      [0.058, 1.357],
      [0.088, 1.357],
      [0.122, 1.336],
    ] as const;
    parts.push([() => line(across(lashes), 0.0044), '#2B2430']);
    parts.push([() => line(across(fold), 0.0022), '#B9793F']);
    parts.push([() => line(across(brow), 0.0038), HAIR]);
  }
  const mark = frontOf(FACE, 0, 1.352, -0.3, 0.1);
  parts.push([() => bead(0.0105).translate(0, 1.352, mark), CORAL]);
  const jewel = frontOf(CROWN, 0, 1.492, -0.3, 0.2) - 0.012;
  parts.push([() => bead(0.027).translate(0, 1.492, jewel), CORAL]);

  parts.push(...curls().map((curl) => [() => curl, HAIR] as const));
  return parts;
}

/** A small ball, smooth to the eye though it has only twenty faces. */
function bead(radius: number): BufferGeometry {
  const ball = icosahedron(1, 0);
  // Every corner faces straight out, and the light runs round it as on a snail shell.
  ball.setAttribute('normal', ball.getAttribute('position').clone());
  return ball.scale(radius, radius, radius);
}

/** Curls all over the hair, spread as evenly as the seeds of a sunflower. */
function curls(): readonly BufferGeometry[] {
  const result: BufferGeometry[] = [];
  const count = 290;
  for (let index = 0; index < count; index += 1) {
    const up = 1 - (index / (count - 1)) * 1.75;
    const angle = index * Math.PI * (3 - Math.sqrt(5));
    const around = Math.sqrt(1 - up * up);
    const [dx, dy, dz] = [Math.cos(angle) * around, up, Math.sin(angle) * around];
    // From outside straight towards the middle of the head, until the hair is met.
    let reach = 0.42;
    for (let step = 0; step < 40; step += 1) {
      const away = CROWN(dx * reach, 1.38 + dy * reach, 0.055 + dz * reach);
      if (away < 0.001 || reach < 0.05) break;
      reach -= away * 0.8;
    }
    const [x, y, z] = [dx * reach, 1.38 + dy * reach, 0.055 + dz * reach];
    if (reach < 0.06 || HAIRLINE(x, y, z) > -0.014) continue;
    result.push(bead(0.0225).translate(x, y, z));
  }
  // One more row right along the hairline, so that it is a clean one.
  for (let turn = -20; turn <= 20; turn += 1) {
    const angle = turn * 0.105;
    let [reach, y] = [0.16, 1.4];
    for (let step = 0; step < 12; step += 1) {
      const [x, z] = [Math.sin(angle) * reach, 0.052 - Math.cos(angle) * reach];
      y += HAIRLINE(x, y, z) + 0.006;
      reach += -CROWN(x, y, z) * 0.7;
    }
    result.push(
      bead(0.0195).translate(Math.sin(angle) * reach, y + 0.004, 0.052 - Math.cos(angle) * reach),
    );
  }
  return result;
}
