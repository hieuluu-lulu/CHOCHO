import { BoxGeometry, ConeGeometry, LatheGeometry, Vector2, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE } from '../../../data/palette';
import { applyBoxUv } from '../surfaces';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { addFoliage } from './plants';

const BEAM = 0.1;

/** Wooden crate with a frame and braces. `height` defaults to a cube. */
export function addCrate(
  world: WorldBuilder,
  { size, height = size, ...origin }: Offset & { readonly size: number; readonly height?: number },
): void {
  world.place(origin, (prop) => {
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
export function addBarrel(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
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
  world: WorldBuilder,
  { kind, ...origin }: Offset & { readonly kind: 'bush' | 'spiky' },
): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(0.25, 0.44);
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
export function addStool(
  world: WorldBuilder,
  { color, ...origin }: Offset & { color: string },
): void {
  world.place(origin, (prop) => {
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
export function addStoneBench(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(1.5, 0.46, 0.46);
    prop.solidBox(1.5, 0.95, 0.1, { z: 0.22 });

    const stone = (width: number, height: number, depth: number, at: Offset): void => {
      const slab = new RoundedBoxGeometry(width, height, depth, 2, 0.025);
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

/** Brick planter with a clipped hedge, too tall to jump onto. */
export function addHedgePlanter(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidBox(2.6, 0.55, 0.7);
    prop.solidBox(2.3, 0.8, 0.45, { y: 0.55 });

    prop.box(PALETTE.white, 2.6, 0.47, 0.7, {}, 'brick');
    prop.box(PALETTE.stone, 2.68, 0.08, 0.78, { y: 0.47 }, 'plaster');
    const colors = [PALETTE.leafGreen, PALETTE.deepFoliage, PALETTE.leafLight];
    for (let i = 0; i < 6; i += 1) {
      const x = -0.92 + i * 0.37;
      addFoliage(prop, colors[i % 3] ?? PALETTE.leafGreen, 0.36 + (i % 2) * 0.05, {
        x,
        y: 0.9 + (i % 3) * 0.05,
        z: (i % 2) * 0.08 - 0.04,
      });
    }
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
