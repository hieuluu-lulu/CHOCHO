import {
  BoxGeometry,
  ConeGeometry,
  LatheGeometry,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE } from '../../../data/palette';
import { applyBoxUv } from '../surfaces';
import type { Offset, Placer } from '../WorldBuilder';
import { addFoliage } from './trees';

const BEAM = 0.1;

/** Wooden crate with a frame and braces. `height` defaults to a cube. */
export function addCrate(
  scope: Placer,
  { size, height = size, ...origin }: Offset & { readonly size: number; readonly height?: number },
): void {
  scope.place(origin, (prop) => {
    prop.solidBox(size, height, size);
    prop.box(PALETTE.wood, size - 0.06, height - 0.06, size - 0.06, { y: 0.03 }, 'wood');

    const edge = (size - BEAM) / 2;
    const span = size - BEAM * 2;
    for (const side of [-1, 1]) {
      for (const other of [-1, 1]) {
        const corner = { x: side * edge, z: other * edge };
        prop.box(PALETTE.woodDark, BEAM, height, BEAM, corner, 'wood');
      }
      for (const y of [0, height - BEAM]) {
        prop.box(PALETTE.woodDark, span, BEAM, BEAM, { y, z: side * edge }, 'wood');
        prop.box(PALETTE.woodDark, BEAM, BEAM, span, { y, x: side * edge }, 'wood');
      }
    }

    // One diagonal brace per side face.
    const rise = height - BEAM * 2;
    for (const turn of [0, 1, 2, 3]) {
      const yaw = (turn * Math.PI) / 2;
      const reach = size / 2 - 0.015;
      const brace = new BoxGeometry(Math.hypot(span, rise), 0.08, 0.03);
      applyBoxUv(brace, 'wood');
      brace.rotateZ(Math.atan2(rise, span));
      const at = { x: Math.sin(yaw) * reach, y: height / 2, z: Math.cos(yaw) * reach, yaw };
      prop.shape(brace, PALETTE.woodDark, at, 'wood');
    }
  });
}

/** Plastic water drum with moulded hoops and a lid. */
export function addBarrel(scope: Placer, origin: Offset): void {
  scope.place(origin, (prop) => {
    prop.solidCylinder(0.27, 1.1);
    const body = turned(
      [
        [0, 0],
        [0.24, 0],
        [0.26, 0.04],
        [0.26, 0.2],
        [0.275, 0.23],
        [0.26, 0.26],
        [0.265, 0.55],
        [0.26, 0.82],
        [0.275, 0.85],
        [0.26, 0.88],
        [0.26, 1.04],
        [0.24, 1.08],
      ],
      18,
    );
    prop.shape(body, PALETTE.accentTurquoise);
    prop.shape(
      turned(
        [
          [0, 1.07],
          [0.2, 1.07],
          [0.245, 1.1],
          [0.225, 1.115],
          [0, 1.115],
        ],
        18,
      ),
      PALETTE.glass,
    );
  });
}

/** Terracotta pot with a round bush or spiky leaves. */
export function addPottedPlant(
  scope: Placer,
  { kind, ...origin }: Offset & { readonly kind: 'bush' | 'spiky' },
): void {
  scope.place(origin, (prop) => {
    prop.solidCylinder(0.27, 1);
    const pot = turned(
      [
        [0, 0],
        [0.15, 0],
        [0.17, 0.03],
        [0.225, 0.3],
        [0.26, 0.32],
        [0.265, 0.39],
        [0.235, 0.4],
        [0.21, 0.36],
      ],
      14,
    );
    prop.shape(pot, PALETTE.pot);
    prop.cylinder(PALETTE.soil, 0.22, 0.02, { y: 0.35 });

    if (kind === 'bush') {
      addFoliage(prop, PALETTE.leafGreen, 0.27, { y: 0.62 });
      addFoliage(prop, PALETTE.deepFoliage, 0.2, { x: 0.14, y: 0.52, z: 0.08 });
      addFoliage(prop, PALETTE.leafLight, 0.17, { x: -0.1, y: 0.8, z: -0.05 });
      return;
    }
    for (let i = 0; i < 7; i += 1) {
      const yaw = (i / 7) * Math.PI * 2;
      const lean = i % 2 === 0 ? 0.34 : 0.14;
      const leaf = new ConeGeometry(0.06, 0.66, 5).scale(1, 1, 0.4).translate(0, 0.33, 0);
      leaf.rotateX(lean);
      prop.shape(leaf, i % 2 === 0 ? PALETTE.leafGreen : PALETTE.leafLight, { y: 0.36, yaw });
    }
  });
}

/** Stackable plastic stool, the kind in front of every corner shop. */
export function addStool(scope: Placer, { color, ...origin }: Offset & { color: string }): void {
  scope.place(origin, (prop) => {
    prop.solidCylinder(0.2, 0.45);
    // Four flared sides and a rolled rim, turned by an eighth so a flat side faces forward.
    const body = faceted(
      turned(
        [
          [0.26, 0],
          [0.25, 0.03],
          [0.2, 0.3],
          [0.185, 0.4],
          [0.2, 0.42],
          [0.2, 0.45],
          [0, 0.45],
        ],
        4,
      ),
    );
    prop.shape(body, color, { yaw: Math.PI / 4 });
    prop.cylinder(PALETTE.gateCharcoal, 0.035, 0.012, { y: 0.445 });
  });
}

/** Cast stone bench with a backrest and softened edges; the back is towards +Z. */
export function addStoneBench(scope: Placer, origin: Offset): void {
  scope.place(origin, (prop) => {
    prop.solidBox(1.5, 0.46, 0.46);
    prop.solidBox(1.5, 0.95, 0.1, { z: 0.22 });

    const stone = (width: number, height: number, depth: number, at: Offset): void => {
      const slab = new RoundedBoxGeometry(width, height, depth, 1, 0.025);
      applyBoxUv(slab, 'plaster');
      prop.shape(slab, PALETTE.stone, { ...at, y: (at.y ?? 0) + height / 2 }, 'plaster');
    };
    stone(1.5, 0.1, 0.46, { y: 0.36 });
    stone(1.5, 0.34, 0.08, { y: 0.6, z: 0.22 });
    for (const x of [-0.55, 0.55]) {
      stone(0.14, 0.37, 0.4, { x });
      stone(0.1, 0.5, 0.08, { x, y: 0.44, z: 0.22 });
    }
  });
}

/** Tall clipped hedge in a brick planter, running along X: a green wall nothing gets over. */
export function addHedgeWall(
  scope: Placer,
  { length, ...origin }: Offset & { length: number },
): void {
  scope.place(origin, (prop) => {
    // As deep as the foliage, which overhangs the planter.
    prop.solidBox(length, 2.6, 1.5);
    prop.box(PALETTE.white, length, 0.47, 0.9, {}, 'brick');
    prop.box(PALETTE.stone, length + 0.08, 0.08, 0.98, { y: 0.47 }, 'plaster');
    const colors = [PALETTE.leafGreen, PALETTE.deepFoliage, PALETTE.leafLight];
    const clumps = Math.max(Math.round(length / 0.75), 1);
    for (let i = 0; i < clumps; i += 1) {
      const x = -length / 2 + ((i + 0.5) / clumps) * length;
      for (const [row, y] of [1.05, 1.95].entries()) {
        const color = colors[(i + row) % 3] ?? PALETTE.leafGreen;
        addFoliage(prop, color, 0.62, { x: x + row * 0.3, y, z: ((i + row) % 2) * 0.1 - 0.05 });
      }
    }
  });
}

/** Wheeled rubbish bin. */
export function addBin(scope: Placer, origin: Offset): void {
  scope.place(origin, (prop) => {
    prop.solidBox(0.58, 1, 0.64);
    prop.shape(new RoundedBoxGeometry(0.56, 0.86, 0.62, 1, 0.05), PALETTE.binGreen, { y: 0.5 });
    prop.shape(new RoundedBoxGeometry(0.6, 0.08, 0.66, 1, 0.03), PALETTE.deepFoliage, { y: 0.96 });
    for (const x of [-0.24, 0.24]) {
      prop.cylinder(PALETTE.tire, 0.09, 0.05, { x, y: 0.04, z: 0.3, sides: 10 });
    }
  });
}

/** Glazed water jar (chum) with a wooden lid. */
export function addWaterJar(scope: Placer, origin: Offset): void {
  scope.place(origin, (prop) => {
    prop.solidCylinder(0.34, 0.92);
    const jar = turned(
      [
        [0, 0],
        [0.17, 0],
        [0.3, 0.22],
        [0.34, 0.48],
        [0.28, 0.74],
        [0.2, 0.84],
        [0.23, 0.88],
      ],
      16,
    );
    prop.shape(jar, PALETTE.jar);
    prop.cylinder(PALETTE.wood, 0.25, 0.04, { y: 0.88 });
  });
}

/** Low plastic table with glasses on it, as at a street tea stall. */
export function addTeaTable(scope: Placer, { color, ...origin }: Offset & { color: string }): void {
  scope.place(origin, (prop) => {
    prop.solidBox(0.62, 0.52, 0.62);
    prop.shape(new RoundedBoxGeometry(0.62, 0.04, 0.62, 1, 0.015), color, { y: 0.48 });
    for (const x of [-0.25, 0.25]) {
      for (const z of [-0.25, 0.25]) prop.box(color, 0.05, 0.46, 0.05, { x, z });
    }
    for (const [x, z] of [
      [-0.12, 0.08],
      [0.1, -0.1],
      [0.16, 0.14],
    ] as const) {
      prop.cylinder(PALETTE.wallBlue, 0.03, 0.09, { x, y: 0.5, z, topRadius: 0.038, sides: 8 });
    }
    prop.shape(
      turned(
        [
          [0, 0.5],
          [0.07, 0.5],
          [0.09, 0.57],
          [0.06, 0.64],
          [0, 0.66],
        ],
        10,
      ),
      PALETTE.steel,
      {
        x: -0.05,
        z: -0.16,
      },
    );
  });
}

/** Insulated ice chest. */
export function addIceChest(scope: Placer, origin: Offset): void {
  scope.place(origin, (prop) => {
    prop.solidBox(0.74, 0.5, 0.46);
    prop.shape(new RoundedBoxGeometry(0.72, 0.4, 0.44, 1, 0.04), PALETTE.warningOrange, { y: 0.2 });
    prop.shape(new RoundedBoxGeometry(0.74, 0.08, 0.46, 1, 0.03), PALETTE.wallWhite, { y: 0.45 });
  });
}

/** Two stacked crates of bottles. */
export function addBottleCrates(scope: Placer, origin: Offset): void {
  scope.place(origin, (prop) => {
    prop.solidBox(0.44, 0.62, 0.34);
    for (const [level, color] of [PALETTE.plasticRed, PALETTE.plasticBlue].entries()) {
      const y = level * 0.31;
      prop.box(color, 0.44, 0.3, 0.34, { y });
      prop.box(PALETTE.gateCharcoal, 0.38, 0.02, 0.28, { y: y + 0.29 });
      if (level === 0) continue;
      for (let i = 0; i < 6; i += 1) {
        const [x, z] = [-0.12 + (i % 3) * 0.12, i < 3 ? -0.07 : 0.07];
        prop.cylinder(PALETTE.deepFoliage, 0.035, 0.1, { x, y: y + 0.3, z, sides: 6 });
      }
    }
  });
}

/** Sun umbrella on a weighted foot. */
export function addParasol(scope: Placer, { color, ...origin }: Offset & { color: string }): void {
  scope.place(origin, (prop) => {
    prop.solidCylinder(0.07, 2.5);
    prop.cylinder(PALETTE.concrete, 0.26, 0.14);
    prop.cylinder(PALETTE.steel, 0.03, 2.75, { sides: 8 });
    const canopy = faceted(
      turned(
        [
          [1.5, 2.5],
          [0.7, 2.86],
          [0, 3.02],
        ],
        8,
      ),
    );
    prop.shape(canopy, color);
    prop.shape(
      faceted(
        turned(
          [
            [1.5, 2.5],
            [1.5, 2.42],
          ],
          8,
        ),
      ),
      PALETTE.wallWhite,
    );
  });
}

/** Old tyre lying flat. Low enough to be stepped onto. */
export function addTire(scope: Placer, origin: Offset): void {
  scope.place(origin, (prop) => {
    prop.solidCylinder(0.4, 0.2);
    prop.shape(new TorusGeometry(0.29, 0.1, 8, 16).rotateX(Math.PI / 2), PALETTE.tire, { y: 0.1 });
  });
}

/** Neat stack of bricks. */
export function addBrickPile(scope: Placer, origin: Offset): void {
  scope.place(origin, (prop) => {
    prop.solidBox(1.2, 0.56, 0.7);
    prop.box(PALETTE.white, 1.2, 0.34, 0.7, {}, 'brick');
    prop.box(PALETTE.white, 0.86, 0.22, 0.48, { x: -0.1, y: 0.34 }, 'brick');
  });
}

/** Heap of builders' sand. */
export function addSandHeap(scope: Placer, origin: Offset): void {
  scope.place(origin, (prop) => {
    prop.solidCylinder(0.75, 0.5);
    const heap = turned(
      [
        [1.15, 0],
        [0.75, 0.3],
        [0.3, 0.52],
        [0, 0.56],
      ],
      12,
    );
    prop.shape(heap, PALETTE.sand);
  });
}

/** Surface of revolution around Y from `[radius, height]` pairs. */
function turned(profile: readonly (readonly [number, number])[], segments: number): LatheGeometry {
  return new LatheGeometry(
    profile.map(([radius, height]) => new Vector2(radius, height)),
    segments,
  );
}

/** Gives every face its own flat normal, for shapes with few, deliberate sides. */
function faceted(geometry: BufferGeometry): BufferGeometry {
  const result = geometry.toNonIndexed();
  result.computeVertexNormals();
  return result;
}
