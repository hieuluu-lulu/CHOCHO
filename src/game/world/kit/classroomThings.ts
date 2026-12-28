import { CircleGeometry, CylinderGeometry, PlaneGeometry, Shape, ShapeGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { PropBuilder } from '../WorldBuilder';
import { VERANDA_FLOOR } from './countryHouseFrame';
import { tube } from './shapes';

const SPINES = ['#C8402F', '#3F7FB5', '#E0B050', '#668B4B', '#8E5BA6', '#E58B36', '#4D9A91'];

/** A low shelf against the rear wall, `z` being that wall: books, a globe and a paper boat. */
export function addShelf(
  prop: PropBuilder,
  { x, z: wall }: { readonly x: number; readonly z: number },
): void {
  const [width, depth, height, y] = [0.9, 0.26, 0.82, VERANDA_FLOOR];
  const z = wall - depth / 2 - 0.01;
  prop.barrierBox(width, 1, depth, { x, y, z });
  for (const side of [-1, 1])
    prop.box(PALETTE.wood, 0.03, height, depth, { x: x + (side * width) / 2, y, z }, 'wood');
  prop.box(PALETTE.woodDark, width, height, 0.015, { x, y, z: wall - 0.02 }, 'wood');
  for (const level of [0.04, 0.42, height])
    prop.box(PALETTE.wood, width + 0.03, 0.03, depth, { x, y: y + level - 0.03, z }, 'wood');
  for (const [row, level] of [0.04, 0.42].entries()) {
    let at = x - width / 2 + 0.05;
    for (let book = 0; at < x + width / 2 - 0.12; book += 1) {
      const thick = 0.035 + ((book * 7 + row * 3) % 4) * 0.009;
      const tall = 0.22 + ((book * 5 + row) % 4) * 0.02;
      const color = SPINES[(book * 3 + row * 2) % SPINES.length] ?? PALETTE.gold;
      prop.box(color, thick, tall, 0.17, { x: at + thick / 2, y: y + level, z: z + 0.02 });
      at += thick + ((book + row) % 6 === 5 ? 0.09 : 0.004);
    }
  }
  // The globe, a little askew on its foot.
  const top = y + height;
  prop.cylinder(PALETTE.woodDark, 0.08, 0.03, { x: x - 0.24, y: top, z, sides: 10 });
  prop.shape(tube([x - 0.24, top, z], [x - 0.24, top + 0.1, z], 0.012, 5), PALETTE.gold);
  prop.shape(ball(0.12), '#5B9CC4', { x: x - 0.24, y: top + 0.21, z });
  for (const [turn, up, size] of [
    [0.4, 0.3, 0.07],
    [2.2, -0.1, 0.06],
    [-1.1, 0.1, 0.08],
    [3.4, 0.4, 0.06],
  ] as const)
    prop.shape(
      new CircleGeometry(size, 7)
        .translate(0, 0, 0.115)
        .rotateX(-up)
        .rotateY(turn + Math.PI),
      '#7FA35E',
      { x: x - 0.24, y: top + 0.21, z },
    );
  prop.cylinder(PALETTE.pot, 0.07, 0.11, { x: x + 0.26, y: top, z, topRadius: 0.09, sides: 9 });
  for (let leaf = 0; leaf < 7; leaf += 1) {
    const [dx, dz] = [Math.sin(leaf * 0.9) * 0.13, Math.cos(leaf * 0.9) * 0.08];
    prop.shape(
      tube([x + 0.26, top + 0.1, z], [x + 0.26 + dx, top + 0.3, z + dz], 0.018, 4, 0.004),
      leaf % 2 === 0 ? PALETTE.leafGreen : PALETTE.leafLight,
    );
  }
}

const ball = (radius: number): CylinderGeometry => {
  // A few rings are enough for something this small.
  const geometry = new CylinderGeometry(radius, radius, radius * 2, 12, 6, true);
  const positions = geometry.getAttribute('position');
  for (let corner = 0; corner < positions.count; corner += 1) {
    const [x, y, z] = [positions.getX(corner), positions.getY(corner), positions.getZ(corner)];
    const ring = Math.cos((y / radius) * (Math.PI / 2));
    positions.setXYZ(corner, x * ring, Math.sin((y / radius) * (Math.PI / 2)) * radius, z * ring);
  }
  geometry.computeVertexNormals();
  return geometry;
};

/** Góc học tập: what the class has painted, on a felt board, and a paper chain over it. */
export function addBackWall(prop: PropBuilder): void {
  prop.box(PALETTE.wood, 2.9, 1.12, 0.025, { y: 1.12, z: -0.012 }, 'wood');
  prop.box('#B9543F', 2.8, 1.02, 0.01, { y: 1.17, z: -0.028 });
  PICTURES.forEach((paint, index) => {
    const x = (1 - (index % 4) / 1.5) * 1.03;
    const y = index < 4 ? 1.7 : 1.22;
    prop.box(PALETTE.wallWhite, 0.52, 0.4, 0.004, { x, y, z: -0.036 });
    paint((shape, color, dx, dy, layer = 0) => {
      // Drawn as a reader sees it: their right is where x is smallest.
      prop.shape(shape.rotateY(Math.PI), color, {
        x: x - dx,
        y: y + 0.2 + dy,
        z: -0.04 - layer * 0.0015,
      });
    });
  });
  // Flags of coloured paper on a string from one corner to the other.
  const [reach, flags] = [2.2, 17];
  for (let flag = 0; flag < flags; flag += 1) {
    const share = flag / (flags - 1);
    const x = (0.5 - share) * reach * 2;
    const y = 2.62 - Math.sin(share * Math.PI * 2) ** 2 * 0.16;
    const pennant = new Shape().moveTo(-0.085, 0).lineTo(0.085, 0).lineTo(0, -0.17).closePath();
    prop.shape(
      new ShapeGeometry(pennant).rotateY(Math.PI),
      SPINES[flag % SPINES.length] ?? PALETTE.gold,
      { x, y, z: -0.03 },
    );
  }
}

type Paint = (
  shape: ShapeGeometry | PlaneGeometry | CircleGeometry,
  color: string,
  x: number,
  y: number,
  layer?: number,
) => void;

const ground = (paint: Paint, color: string, sky: string): void => {
  paint(new PlaneGeometry(0.46, 0.34), sky, 0, 0);
  paint(new PlaneGeometry(0.46, 0.11), color, 0, -0.115, 1);
};
const triangle = (width: number, height: number): ShapeGeometry =>
  new ShapeGeometry(
    new Shape()
      .moveTo(-width / 2, 0)
      .lineTo(width / 2, 0)
      .lineTo(0, height)
      .closePath(),
  );

/** What children paint: their house, a boat, the sun over the hills, a flower, a dog. */
const PICTURES: readonly ((paint: Paint) => void)[] = [
  (paint) => {
    ground(paint, '#7FA35E', '#BFE0EE');
    paint(new PlaneGeometry(0.17, 0.12), '#E0B050', -0.04, -0.05, 2);
    paint(triangle(0.23, 0.1), '#B5432F', -0.04, 0.01, 2);
    paint(new PlaneGeometry(0.04, 0.07), '#7A4E2E', -0.04, -0.075, 3);
    paint(new CircleGeometry(0.035, 10), '#F2C230', 0.15, 0.1, 2);
  },
  (paint) => {
    ground(paint, '#4C8FC0', '#FBE7C0');
    paint(triangle(0.12, 0.16), '#FFFFFF', 0.03, -0.05, 2);
    paint(new PlaneGeometry(0.2, 0.045), '#A5502F', 0, -0.08, 3);
    paint(new CircleGeometry(0.04, 10), '#E8693A', -0.15, 0.08, 2);
  },
  (paint) => {
    ground(paint, '#A9CE57', '#CBE7F2');
    paint(triangle(0.26, 0.17), '#668B4B', -0.09, -0.06, 2);
    paint(triangle(0.22, 0.12), '#86A95C', 0.09, -0.06, 3);
    paint(new CircleGeometry(0.045, 12), '#F2C230', 0.04, 0.08, 1);
  },
  (paint) => {
    ground(paint, '#C9A56B', '#F6F0DA');
    for (let petal = 0; petal < 6; petal += 1)
      paint(
        new CircleGeometry(0.035, 8),
        '#E8637A',
        Math.sin(petal * 1.05) * 0.055,
        0.05 + Math.cos(petal * 1.05) * 0.055,
        2,
      );
    paint(new CircleGeometry(0.032, 8), '#F2C230', 0, 0.05, 3);
    paint(new PlaneGeometry(0.012, 0.13), '#4B7540', 0, -0.07, 1);
  },
  (paint) => {
    ground(paint, '#C6A474', '#D9EFD6');
    paint(new PlaneGeometry(0.17, 0.08), '#D9A441', -0.01, -0.03, 2);
    paint(new CircleGeometry(0.05, 9), '#D9A441', 0.1, 0.03, 3);
    paint(new PlaneGeometry(0.02, 0.06), '#D9A441', -0.07, -0.09, 2);
    paint(new PlaneGeometry(0.02, 0.06), '#D9A441', 0.05, -0.09, 2);
    paint(new CircleGeometry(0.008, 6), '#2A1B16', 0.115, 0.04, 4);
  },
  (paint) => {
    ground(paint, '#8CBB44', '#BFE0EE');
    paint(new PlaneGeometry(0.03, 0.13), '#8A6238', 0, -0.05, 2);
    paint(new CircleGeometry(0.08, 9), '#4B7540', 0, 0.06, 3);
    for (const [x, y] of [
      [-0.03, 0.08],
      [0.04, 0.05],
      [0, 0.03],
    ] as const)
      paint(new CircleGeometry(0.013, 6), '#E8472F', x, y, 4);
  },
  (paint) => {
    ground(paint, '#5B8FBF', '#5B8FBF');
    for (const [x, y, color] of [
      [-0.08, 0.05, '#E58B36'],
      [0.07, -0.04, '#E8637A'],
    ] as const) {
      paint(new CircleGeometry(0.045, 9), color, x, y, 2);
      paint(triangle(0.06, 0.05).rotateZ(-Math.PI / 2), color, x - 0.075, y, 2);
      paint(new CircleGeometry(0.007, 6), '#2A1B16', x + 0.02, y + 0.012, 3);
    }
  },
  (paint) => {
    ground(paint, '#7FA35E', '#F9D9C4');
    for (const [x, color] of [
      [-0.12, '#3F7FB5'],
      [0, '#C8402F'],
      [0.12, '#8E5BA6'],
    ] as const) {
      paint(triangle(0.08, 0.13), color, x, -0.09, 2);
      paint(new CircleGeometry(0.03, 9), '#E8AE80', x, 0.05, 3);
    }
  },
];
