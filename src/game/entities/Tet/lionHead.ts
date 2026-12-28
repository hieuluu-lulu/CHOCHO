import type { BufferGeometry } from 'three';
import {
  CylinderGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  Color,
} from 'three';
import { createRandom } from '../../../utils/createRandom';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { tube, turned, type Point } from '../../world/kit/shapes';

/**
 * The head of a lion for múa lân, looking along -Z. Its origin is where it sits on the neck of the
 * cloth, in the middle; it is about a meter wide. All parts are in meters.
 */

const RED = '#DB2A20';
const DEEP = '#8E1414';
const GOLD = '#FFC52E';
const WHITE = '#FFF6E4';
const GREEN = '#1E9A5B';
const PINK = '#FF9FA8';
const { sin, cos, abs, exp, max, min, PI } = Math;

/** Where the lower jaw hangs, the lids turn, and an ear sits, on the left; the right one mirrors it. */
export const JAW = { y: -0.13, z: 0.1 } as const;
export const LIDS = { x: 0.215, y: 0.15, z: -0.36, radius: 0.142 } as const;
export const EAR = { x: 0.44, y: 0.24, z: 0.08 } as const;

/** How much a bump that sits in one direction lifts the skin in another. */
const bump = (at: Vector3, to: readonly [number, number, number], wide: number): number => {
  const length = Math.hypot(...to);
  const near = (at.x * to[0] + at.y * to[1] + at.z * to[2]) / length;
  return exp(-(((1 - near) / wide) ** 2));
};

/** The skin of the head in a direction: a broad brow, cheeks, and a snout over the open mouth. */
function skin(direction: Vector3, target: Vector3): Vector3 {
  const mirrored = target.set(abs(direction.x), direction.y, direction.z);
  let radius = 1;
  radius += 0.2 * bump(mirrored, [0, 0.72, -0.62], 0.2);
  radius += 0.17 * bump(mirrored, [0.72, -0.1, -0.62], 0.16);
  radius += 0.16 * bump(mirrored, [0, 0.02, -1], 0.07);
  radius -= 0.13 * bump(mirrored, [0.5, 0.3, -0.85], 0.045);
  target.set(direction.x * 0.49, direction.y * 0.42, direction.z * 0.45).multiplyScalar(radius);
  // From the lip back to the neck it is flat underneath: the roof of the mouth.
  const lip = target.z < -0.02 ? -0.11 : -0.11 - (target.z + 0.02) * 0.62;
  if (target.y < lip) target.y = lip;
  return target;
}

/** What it is painted with: flames of gold on red, a white muzzle, and green over the eyes. */
function paint(direction: Vector3, spot: Vector3, target: Color): Color {
  const { x, y, z } = direction;
  const side = abs(x);
  if (spot.y <= -0.109 && z < 0.1) return target.set(DEEP);
  // The muzzle, with a gold line round it.
  const muzzle = bump(target_.set(side, y, z), [0.18, -0.12, -1], 0.13);
  if (muzzle > 0.52) return target.set(WHITE);
  if (muzzle > 0.34) return target.set(GOLD);
  const socket = bump(target_.set(side, y, z), [0.5, 0.34, -0.85], 0.075);
  if (socket > 0.42) return target.set(GREEN);
  if (socket > 0.22) return target.set(GOLD);
  // Flames that run back over the brow and the cheeks.
  const flame = sin(side * 9 + y * 4 + sin(z * 7) * 1.2);
  if (z < 0.55 && y > -0.2 && flame > 0.72) return target.set(GOLD);
  if (z >= 0.55 && z < 0.72) return target.set(GOLD);
  return target.set(RED);
}
const target_ = new Vector3();

function sculpt(): BufferGeometry {
  const ball = new SphereGeometry(1, 64, 44).toNonIndexed();
  const spots = ball.getAttribute('position');
  const colors = new Float32Array(spots.count * 3);
  const [direction, middle, spot, color] = [
    new Vector3(),
    new Vector3(),
    new Vector3(),
    new Color(),
  ];
  for (let corner = 0; corner < spots.count; corner += 3) {
    middle.set(0, 0, 0);
    for (let each = 0; each < 3; each += 1)
      middle.add(direction.fromBufferAttribute(spots, corner + each));
    middle.normalize();
    // One colour to a face, so that the pattern has clean edges.
    paint(middle, skin(middle, spot), color);
    for (let each = 0; each < 3; each += 1) {
      const index = corner + each;
      skin(direction.fromBufferAttribute(spots, index).normalize(), spot);
      spots.setXYZ(index, spot.x, spot.y, spot.z);
      color.toArray(colors, index * 3);
    }
  }
  ball.setAttribute('color', new Float32BufferAttribute(colors, 3));
  smooth(ball);
  return ball;
}

/** Normals that go smoothly over a skin whose faces do not share their corners. */
function smooth(geometry: BufferGeometry): void {
  geometry.computeVertexNormals();
  const spots = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const shared = new Map<string, Vector3>();
  const keyOf = (index: number): string =>
    [spots.getX(index), spots.getY(index), spots.getZ(index)].map((v) => v.toFixed(4)).join();
  const normal = new Vector3();
  for (let index = 0; index < spots.count; index += 1) {
    const sum = shared.get(keyOf(index)) ?? new Vector3();
    shared.set(keyOf(index), sum.add(normal.fromBufferAttribute(normals, index)));
  }
  for (let index = 0; index < spots.count; index += 1) {
    normal.copy(shared.get(keyOf(index)) ?? normal).normalize();
    normals.setXYZ(index, normal.x, normal.y, normal.z);
  }
}

/** A tuft of long hair from a root, which bends down at its end. */
export function tuft(root: Point, out: Point, thick: number, color: string): ColoredPart[] {
  const [x, y, z] = root;
  const [dx, dy, dz] = out;
  const middle: Point = [x + dx * 0.55, y + dy * 0.62, z + dz * 0.55];
  const long = Math.hypot(dx, dy, dz);
  const end: Point = [x + dx, y + dy - long * 0.16, z + dz];
  return [
    { geometry: tube(root, middle, thick, 5, thick * 0.78), color },
    { geometry: tube(middle, end, thick * 0.78, 5, 0.002), color },
  ];
}

const mirror = (parts: (side: 1 | -1) => ColoredPart[]): ColoredPart[] => [
  ...parts(1),
  ...parts(-1),
];

/** Everything of the head that does not move by itself. */
export function headParts(): ColoredPart[] {
  const random = createRandom(27);
  const at = new Vector3();
  const on = (x: number, y: number, z: number, out = 0): Point => {
    const direction = new Vector3(x, y, z).normalize();
    skin(direction, at).addScaledVector(direction, out);
    return [at.x, at.y, at.z];
  };
  const parts: ColoredPart[] = [{ geometry: sculpt(), color: '#FFFFFF' }];
  const ball = (color: string, radius: number, [x, y, z]: Point, detail = 2): void => {
    parts.push({ geometry: new IcosahedronGeometry(radius, detail), color, x, y, z });
  };

  // Eyes as big as fists, that shine.
  parts.push(
    ...mirror((side) => {
      const [x, y, z] = [LIDS.x * side, LIDS.y, LIDS.z];
      return [
        { geometry: new SphereGeometry(0.128, 20, 14), color: '#FFFFFF', x, y, z },
        { geometry: new SphereGeometry(0.082, 16, 12), color: '#17120F', x, y, z: z - 0.064 },
        {
          geometry: new SphereGeometry(0.026, 8, 6),
          color: '#FFFFFF',
          ...{ x: x + 0.03, y: y + 0.045, z: z - 0.132 },
        },
        {
          geometry: new TorusGeometry(0.139, 0.02, 6, 24),
          color: GOLD,
          ...{ x, y, z: z + 0.012 },
        },
      ];
    }),
  );
  // Brows of long white hair, that sweep up and out.
  for (let index = 0; index < 11; index += 1) {
    const share = index / 10;
    parts.push(
      ...mirror((side) => {
        const x = side * (0.09 + share * 0.27);
        const root: Point = [x, 0.29 + sin(share * PI) * 0.035, -0.4 + share * 0.09];
        const out: Point = [
          side * (0.015 + share * 0.12),
          0.12 + random() * 0.035 - share * 0.02,
          -0.075,
        ];
        return tuft(root, out, 0.021, index % 3 === 1 ? GOLD : WHITE);
      }),
    );
  }

  // The nose, with its nostrils, and folds beside it.
  const [, noseY, noseZ] = on(0, 0.03, -1);
  parts.push({
    geometry: new SphereGeometry(0.105, 18, 12).scale(1.25, 0.82, 0.8),
    color: GREEN,
    ...{ y: noseY + 0.015, z: noseZ - 0.02 },
  });
  parts.push(
    ...mirror((side) => [
      {
        geometry: new SphereGeometry(0.052, 12, 8),
        color: GREEN,
        ...{ x: side * 0.1, y: noseY - 0.018, z: noseZ - 0.028 },
      },
      {
        geometry: new SphereGeometry(0.021, 8, 6),
        color: DEEP,
        ...{ x: side * 0.052, y: noseY - 0.03, z: noseZ - 0.098 },
      },
    ]),
  );

  // Cheeks with a curl on each, and a mirror on the brow that keeps bad luck away.
  parts.push(
    ...mirror((side) => {
      const [x, y, z] = on(side * 0.86, -0.02, -0.5, 0.004);
      const curl = (radius: number, color: string): ColoredPart => ({
        geometry: new TorusGeometry(radius, 0.013, 5, 18).rotateY(-side * 1.02),
        color,
        ...{ x, y, z },
      });
      return [curl(0.078, GOLD), curl(0.042, WHITE)];
    }),
  );
  const [, glassY, glassZ] = on(0, 0.6, -0.8, 0.012);
  const glass = (radius: number, color: string, out: number): ColoredPart => ({
    geometry: new CylinderGeometry(radius, radius, 0.022, 20).rotateX(PI / 2 - 0.62),
    color,
    ...{ y: glassY + out * 0.55, z: glassZ - out * 0.8 },
  });
  parts.push(glass(0.082, GOLD, 0), glass(0.058, '#CDEBF5', 0.012));

  // The horn, bent back a little, out of a wreath of hair.
  const horn: Point[] = [
    [0, 0.44, -0.16],
    [0, 0.56, -0.175],
    [0, 0.655, -0.15],
    [0, 0.72, -0.1],
  ];
  const girths = [0.066, 0.05, 0.031, 0.004];
  for (let index = 0; index < 3; index += 1)
    parts.push({
      geometry: tube(
        horn[index] ?? [0, 0, 0],
        horn[index + 1] ?? [0, 0, 0],
        girths[index] ?? 0.05,
        10,
        girths[index + 1] ?? 0.01,
      ),
      color: index % 2 === 0 ? GOLD : '#F2A51E',
    });
  for (let index = 0; index < 12; index += 1) {
    const angle = (index / 12) * PI * 2;
    parts.push(
      ...tuft(
        [cos(angle) * 0.055, 0.455, -0.16 + sin(angle) * 0.055],
        [cos(angle) * 0.1, 0.075, sin(angle) * 0.1],
        0.019,
        index % 2 === 0 ? WHITE : RED,
      ),
    );
  }

  // Bobbles on springs.
  for (const [x, y, z, color] of [
    [0.2, 0.62, -0.55, RED],
    [0.44, 0.6, -0.36, GOLD],
    [0.3, 0.84, -0.12, GREEN],
  ] as const)
    parts.push(
      ...mirror((side) => {
        const root = on(side * x, y, z);
        const top: Point = [root[0] * 1.14, root[1] + 0.1, root[2] * 1.08];
        return [
          { geometry: tube(root, top, 0.008, 5), color: GOLD },
          {
            geometry: new IcosahedronGeometry(0.042, 1),
            color,
            ...{ x: top[0], y: top[1], z: top[2] },
          },
        ];
      }),
    );

  // Along the lip: a fringe, and the teeth under it.
  for (let index = 0; index <= 26; index += 1) {
    const angle = -1.22 + (index / 26) * 2.44;
    const root = on(sin(angle), -0.16, -cos(angle), 0.004);
    const [x, y, z] = root;
    const out: Point = [sin(angle) * 0.07, -0.035 + abs(angle) * -0.02, -cos(angle) * 0.06];
    parts.push(...tuft([x, y + 0.012, z], out, 0.021, index % 2 === 0 ? WHITE : '#FFE3A3'));
  }
  for (let index = 0; index < 9; index += 1) {
    const angle = -0.66 + (index / 8) * 1.32;
    const long = index === 1 || index === 7 ? 0.072 : 0.045;
    parts.push({
      geometry: turned(
        [
          [0, -long],
          [0.017, -long * 0.72],
          [0.023, 0],
        ],
        7,
      ),
      color: '#FFFFFF',
      ...{ x: sin(angle) * 0.4, y: -0.112, z: -cos(angle) * 0.4 },
    });
  }

  // The mane, where the head ends and the cloth begins: two rows of it, all the way round.
  for (const [row, count] of [
    [0, 30],
    [1, 26],
  ] as const)
    for (let index = 0; index < count; index += 1) {
      const angle = ((index + row * 0.5) / count) * PI * 2;
      const [up, side] = [cos(angle), sin(angle)];
      const root: Point = [side * (0.43 - row * 0.03), up * 0.36 + 0.02, 0.2 + row * 0.07];
      const spread = 0.12 + random() * 0.04;
      const hang = up < -0.2 ? -0.07 : 0.02;
      parts.push(
        ...tuft(
          root,
          [side * spread, up * spread + hang, 0.075 + random() * 0.03],
          0.031,
          row === 0 ? (index % 2 === 0 ? WHITE : GOLD) : RED,
        ),
      );
    }
  ball(RED, 0.03, [0, 0.725, -0.095], 1);
  return parts;
}

/** The lower jaw from its hinge: gold outside, a tongue, teeth, and a long white beard. */
export function jawParts(): ColoredPart[] {
  const random = createRandom(31);
  const [wide, deep, high] = [0.37, 0.5, 0.15];
  const bowl = (scale: number, color: string): ColoredPart => ({
    geometry: new SphereGeometry(1, 28, 8, 0, PI * 2, PI / 2, PI / 2)
      .scale(wide * scale, high * scale, deep * scale)
      .translate(0, 0, -0.1),
    color,
  });
  const lid = new CylinderGeometry(1, 1, 0.012, 28).scale(wide * 0.985, 1, deep * 0.985);
  const parts: ColoredPart[] = [
    bowl(1, RED),
    { geometry: lid.translate(0, -0.006, -0.1), color: DEEP },
    {
      geometry: new TorusGeometry(1, 0.05, 6, 32)
        .rotateX(PI / 2)
        .scale(wide * 0.99, 0.6, deep * 0.99)
        .translate(0, 0, -0.1),
      color: GOLD,
    },
    // A tongue that lolls.
    {
      geometry: new SphereGeometry(1, 16, 10).scale(0.13, 0.035, 0.27).translate(0, 0.02, -0.3),
      color: '#FF6F7D',
    },
  ];
  for (let index = 0; index < 7; index += 1) {
    const angle = -0.6 + (index / 6) * 1.2;
    parts.push({
      geometry: turned(
        [
          [0.02, 0],
          [0.015, 0.03],
          [0, 0.044],
        ],
        7,
      ),
      color: '#FFFFFF',
      ...{ x: sin(angle) * wide * 0.9, y: 0.005, z: -0.1 - cos(angle) * deep * 0.9 },
    });
  }
  for (let index = 0; index <= 22; index += 1) {
    const angle = -1.25 + (index / 22) * 2.5;
    const middle = 1 - min(abs(angle), 1.25) / 1.25;
    const long = 0.09 + max(middle, 0) * 0.17 + random() * 0.03;
    parts.push(
      ...tuft(
        [sin(angle) * wide * 0.97, -0.02, -0.1 - cos(angle) * deep * 0.97],
        [sin(angle) * 0.05, -long, -cos(angle) * 0.055],
        0.026,
        index % 3 === 1 ? '#FFE3A3' : WHITE,
      ),
    );
  }
  return parts;
}

/** Both lids, round the line on which they turn: open they lie behind the eyes. */
export function lidParts(): ColoredPart[] {
  return mirror((side) => [
    {
      geometry: new SphereGeometry(LIDS.radius, 20, 10, 0, PI * 2, 0, PI / 2),
      color: RED,
      x: side * LIDS.x,
    },
    {
      geometry: new TorusGeometry(LIDS.radius, 0.012, 5, 24).rotateX(PI / 2),
      color: GOLD,
      x: side * LIDS.x,
    },
    // Lashes along the front edge.
    ...Array.from({ length: 7 }, (_, index): ColoredPart => {
      const angle = -0.9 + (index / 6) * 1.8;
      const [x, z] = [sin(angle) * LIDS.radius, -cos(angle) * LIDS.radius];
      return {
        geometry: tube([x, 0, z], [x * 1.3, 0.02, z * 1.42], 0.01, 4, 0.002),
        color: WHITE,
        x: side * LIDS.x,
      };
    }),
  ]);
}

/** One ear, from its root outwards along +X: a leaf with a pink inside and a tuft at its tip. */
export function earParts(): ColoredPart[] {
  const leaf = (scale: number, color: string, lift: number): ColoredPart => ({
    geometry: new SphereGeometry(1, 16, 10)
      .scale(0.17 * scale, 0.1 * scale, 0.03)
      .translate(0.15, 0, lift),
    color,
  });
  return [
    leaf(1, RED, 0),
    leaf(0.72, PINK, -0.014),
    ...tuft([0.29, 0, 0], [0.09, 0.02, 0], 0.028, WHITE),
    ...tuft([0.27, 0.03, 0], [0.07, 0.06, 0], 0.022, GOLD),
    ...tuft([0.27, -0.03, 0], [0.07, -0.05, 0], 0.022, GOLD),
  ];
}
