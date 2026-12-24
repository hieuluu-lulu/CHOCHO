import { CylinderGeometry, IcosahedronGeometry, TorusGeometry, type BufferGeometry } from 'three';
import type { PropBuilder } from '../WorldBuilder';
import { tube, turned, type Point } from './shapes';

const GOLD = '#F0BE45';
const DEEP = '#CE932C';
const PALE = '#FBE08A';
const HAIR = '#33405E';
const PETALS = ['#F2A6B8', '#F7C7CF'] as const;

interface At {
  readonly x?: number;
  readonly y: number;
  readonly z: number;
}

/** A smooth ball drawn out along the axes. */
const ball = (x: number, y: number, z: number): BufferGeometry =>
  new IcosahedronGeometry(1, 2).scale(x, y, z);

/** Đài sen: a throne of lotus petals, `radius` across the middle; its seat is 0.62 of that high. */
export function addLotusThrone(prop: PropBuilder, radius: number, { x = 0, y, z }: At): void {
  const base = turned(
    [
      [0.86, 0],
      [0.9, 0.08],
      [0.66, 0.16],
      [0.62, 0.24],
      [0.84, 0.34],
      [0.9, 0.56],
      [0.84, 0.62],
      [0, 0.62],
    ],
    20,
  );
  prop.shape(base.scale(radius, radius, radius), DEEP, { x, y, z });
  const petals = 14;
  for (const [ring, from, lift] of [
    [0, 0.8, 0.18],
    [1, 0.86, 0.36],
  ] as const) {
    for (let petal = 0; petal < petals; petal += 1) {
      const angle = ((petal + ring * 0.5) / petals) * Math.PI * 2;
      const leaf = new IcosahedronGeometry(1, 1)
        .scale(0.17, 0.25, 0.07)
        .rotateX(ring === 0 ? 0.75 : 0.35)
        .translate(0, lift + 0.08, from)
        .rotateY(angle)
        .scale(radius, radius, radius);
      prop.shape(leaf, PETALS[(petal + ring) % 2] ?? PETALS[0], { x, y, z });
    }
  }
}

/**
 * Tượng Phật: the Buddha sitting on a lotus with his hands in his lap, looking towards -Z, a round
 * light behind his head. About 2.6 m high with the throne; `y` is where that stands.
 */
export function addBuddha(prop: PropBuilder, { x = 0, y, z }: At): void {
  addLotusThrone(prop, 1.08, { x, y, z });
  const seat = y + 0.66;
  const put = (
    geometry: BufferGeometry,
    color: string,
    dx: number,
    dy: number,
    dz: number,
  ): void => {
    prop.shape(geometry, color, { x: x + dx, y: seat + dy, z: z + dz });
  };
  const line = (from: Point, to: Point, thick: number, color: string, end = thick): void => {
    put(tube(from, to, thick, 8, end), color, 0, 0, 0);
  };
  // The light: a disc with rays, and a ring round it.
  put(new CylinderGeometry(0.6, 0.6, 0.03, 32).rotateX(Math.PI / 2), PALE, 0, 1.52, 0.36);
  put(new TorusGeometry(0.6, 0.035, 6, 32), GOLD, 0, 1.52, 0.34);
  for (let ray = 0; ray < 20; ray += 1) {
    const angle = (ray / 20) * Math.PI * 2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    line(
      [cos * 0.64, 1.52 + sin * 0.64, 0.36],
      [cos * 0.8, 1.52 + sin * 0.8, 0.36],
      0.028,
      GOLD,
      0.004,
    );
  }

  // Legs crossed, the soles up.
  for (const side of [-1, 1]) {
    put(ball(0.4, 0.16, 0.22).rotateY(side * 0.42), GOLD, side * 0.38, 0.14, -0.12);
    put(ball(0.2, 0.13, 0.17), GOLD, side * 0.68, 0.13, -0.12);
    put(ball(0.18, 0.06, 0.09).rotateY(side * 0.3), PALE, side * 0.24, 0.3, -0.24);
  }
  put(ball(0.62, 0.14, 0.34), DEEP, 0, 0.1, 0);
  // The body, under a robe that leaves the right shoulder bare.
  const body = turned(
    [
      [0.36, 0],
      [0.33, 0.22],
      [0.36, 0.5],
      [0.35, 0.66],
      [0.22, 0.8],
      [0.13, 0.86],
      [0.12, 1],
    ],
    20,
  ).scale(1, 1, 0.74);
  put(body, GOLD, 0, 0.16, 0.06);
  for (const [height, reach] of [
    [0.34, 0.345],
    [0.46, 0.352],
    [0.58, 0.366],
  ] as const) {
    // Folds that fall from the left shoulder, which is on the right of whoever looks at him.
    line([0.3, height + 0.36, -0.14], [-0.02, height + 0.14, -reach * 0.74], 0.022, DEEP);
    line([-0.02, height + 0.14, -reach * 0.74], [-0.3, height, -0.1], 0.022, DEEP);
  }
  put(ball(0.17, 0.13, 0.2), DEEP, 0.3, 0.86, 0.05);
  put(ball(0.14, 0.11, 0.16), GOLD, -0.3, 0.86, 0.05);
  for (const side of [-1, 1]) {
    const color = side > 0 ? DEEP : GOLD;
    line([side * 0.36, 0.86, 0.04], [side * 0.5, 0.5, -0.04], 0.115, color, 0.1);
    put(ball(0.11, 0.11, 0.11), color, side * 0.5, 0.49, -0.04);
    line([side * 0.5, 0.48, -0.05], [side * 0.14, 0.36, -0.32], 0.09, color, 0.06);
  }
  // The hands lie one in the other, the thumbs touching.
  put(ball(0.19, 0.045, 0.09), PALE, 0, 0.345, -0.34);
  put(ball(0.17, 0.04, 0.08), GOLD, 0, 0.39, -0.34);
  for (const side of [-1, 1])
    line([side * 0.12, 0.42, -0.34], [side * 0.005, 0.47, -0.34], 0.022, PALE);

  addFace(put, line);
}

/** The head: long ears, eyes cast down, a small smile, and hair in rows of curls. */
function addFace(
  put: (geometry: BufferGeometry, color: string, dx: number, dy: number, dz: number) => void,
  line: (from: Point, to: Point, thick: number, color: string, end?: number) => void,
): void {
  const [height, front] = [1.36, -0.2];
  for (const [ring, reach] of [
    [1.07, 0.125],
    [1.12, 0.122],
  ] as const)
    put(new TorusGeometry(reach, 0.012, 4, 16).rotateX(Math.PI / 2), DEEP, 0, ring, 0.05);
  put(ball(0.225, 0.27, 0.225), GOLD, 0, height, 0.03);
  put(ball(0.236, 0.19, 0.236), HAIR, 0, height + 0.13, 0.055);
  put(ball(0.12, 0.11, 0.12), HAIR, 0, height + 0.33, 0.06);
  put(ball(0.035, 0.035, 0.035), '#D9443B', 0, height + 0.27, -0.12);
  for (let row = 0; row < 4; row += 1) {
    const around = 15 - row * 2;
    const [up, reach] = [height + 0.12 + row * 0.055, 0.235 - row * 0.03];
    for (let curl = 0; curl < around; curl += 1) {
      const angle = ((curl + (row % 2) * 0.5) / around) * Math.PI * 2;
      put(
        new IcosahedronGeometry(0.034, 0),
        HAIR,
        Math.sin(angle) * reach,
        up,
        0.055 + Math.cos(angle) * reach,
      );
    }
  }
  for (const side of [-1, 1]) {
    put(ball(0.03, 0.12, 0.05), GOLD, side * 0.235, height - 0.05, 0.05);
    put(ball(0.022, 0.03, 0.03), PALE, side * 0.238, height - 0.15, 0.045);
    // Lids nearly closed, and the brow above them in one line.
    const [inner, outer] = [side * 0.045, side * 0.15];
    line([inner, height + 0.0, front], [side * 0.1, height - 0.016, front + 0.008], 0.011, HAIR);
    line(
      [side * 0.1, height - 0.016, front + 0.008],
      [outer, height + 0.006, front + 0.048],
      0.011,
      HAIR,
    );
    line(
      [side * 0.03, height + 0.05, front],
      [side * 0.09, height + 0.078, front + 0.012],
      0.01,
      DEEP,
    );
    line(
      [side * 0.09, height + 0.078, front + 0.012],
      [side * 0.165, height + 0.05, front + 0.065],
      0.01,
      DEEP,
    );
    line(
      [0, height - 0.125, front + 0.006],
      [side * 0.055, height - 0.112, front + 0.018],
      0.014,
      '#C4573E',
    );
  }
  line([0, height + 0.05, front - 0.002], [0, height - 0.05, front - 0.03], 0.018, GOLD, 0.03);
  put(ball(0.018, 0.018, 0.012), '#D9443B', 0, height + 0.075, front + 0.006);
}

/**
 * Quan Âm: the Lady of Mercy in white on a lotus, a flask in her left hand and a twig of willow in
 * her right, looking towards -Z. About 2.9 m with the throne.
 */
export function addGuanyin(prop: PropBuilder, { x = 0, y, z }: At): void {
  const [white, shade, fair] = ['#FBF8F0', '#DCD8CC', '#F6DDC6'];
  addLotusThrone(prop, 0.62, { x, y, z });
  const foot = y + 0.38;
  const put = (
    geometry: BufferGeometry,
    color: string,
    dx: number,
    dy: number,
    dz: number,
  ): void => {
    prop.shape(geometry, color, { x: x + dx, y: foot + dy, z: z + dz });
  };
  const line = (from: Point, to: Point, thick: number, color: string, end = thick): void => {
    put(tube(from, to, thick, 7, end), color, 0, 0, 0);
  };
  const robe = turned(
    [
      [0.4, 0],
      [0.36, 0.1],
      [0.27, 0.6],
      [0.25, 1.05],
      [0.28, 1.4],
      [0.24, 1.62],
      [0.1, 1.74],
      [0, 1.74],
    ],
    16,
  ).scale(1, 1, 0.8);
  put(robe, white, 0, 0, 0);
  for (let fold = -3; fold <= 3; fold += 1)
    line([fold * 0.1, 0.02, -0.31 + Math.abs(fold) * 0.03], [fold * 0.05, 1.1, -0.2], 0.018, shade);
  // Wide sleeves that hang from both arms.
  for (const side of [-1, 1]) {
    line([side * 0.26, 1.54, 0], [side * 0.34, 1.2, -0.12], 0.1, white, 0.12);
    line(
      [side * 0.34, 1.2, -0.12],
      [side * 0.14, side > 0 ? 1.18 : 1.42, -0.32],
      0.11,
      white,
      0.09,
    );
    put(ball(0.07, 0.24, 0.1), white, side * 0.3, 0.98, -0.16);
  }
  put(ball(0.05, 0.05, 0.05), fair, -0.12, 1.45, -0.35);
  put(ball(0.05, 0.05, 0.05), fair, 0.12, 1.2, -0.35);
  line([-0.12, 1.44, -0.36], [-0.2, 1.78, -0.42], 0.01, '#6E9B46');
  for (const [dx, dy] of [
    [-0.16, 1.66],
    [-0.23, 1.74],
    [-0.18, 1.82],
  ] as const)
    put(ball(0.022, 0.05, 0.012), '#7FA35E', dx, dy, -0.42);
  put(
    turned(
      [
        [0.03, 0],
        [0.06, 0.06],
        [0.02, 0.15],
        [0.035, 0.18],
        [0, 0.17],
      ],
      8,
    ),
    '#8FC4B8',
    0.12,
    1.23,
    -0.37,
  );
  // The veil over head and shoulders, and the face in it.
  put(ball(0.21, 0.27, 0.2), white, 0, 1.95, 0.02);
  put(ball(0.26, 0.24, 0.18), white, 0, 1.66, 0.05);
  put(ball(0.145, 0.18, 0.13), fair, 0, 1.92, -0.09);
  put(ball(0.15, 0.06, 0.12), HAIR, 0, 2.05, -0.09);
  put(ball(0.045, 0.06, 0.03), GOLD, 0, 2.13, -0.17);
  for (const side of [-1, 1]) {
    line([side * 0.03, 1.92, -0.215], [side * 0.09, 1.925, -0.195], 0.008, HAIR);
    line([0, 1.845, -0.206], [side * 0.03, 1.85, -0.203], 0.009, '#C4573E');
  }
  put(new TorusGeometry(0.36, 0.02, 5, 26), GOLD, 0, 1.96, 0.16);
}
