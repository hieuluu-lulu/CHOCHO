import { CircleGeometry, CylinderGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { faceted, tube, turned } from './shapes';

/** Outer radius of the brick rim. */
export const WELL_RADIUS = 1.25;

const RIM = { thickness: 0.25, height: 0.7, coping: 0.08 };
const INNER = WELL_RADIUS - RIM.thickness;
const WATER = 0.45;
const APRON = 2;
const SIDES = 14;
/** Nobody stands on the water: the shaft blocks up to here, under the beam. */
const SHAFT = { radius: 0.95, height: 2.6 };
const BEAM = 2.5;
/** Meters covered by one repeat of the brick texture, around the rim and up it. */
const BRICK = { around: 0.7, up: 0.44 };

/**
 * Giếng làng: the village well. A round brick rim to sit on around the water, on an apron of
 * stone, and a beam on two posts from which a bucket hangs over the middle.
 */
export function addWell(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(WELL_RADIUS, RIM.height);
    prop.solidCylinder(SHAFT.radius, SHAFT.height);

    const apron = new CircleGeometry(APRON, 9).rotateX(-Math.PI / 2);
    prop.shape(apron, PALETTE.stone, { y: 0.03, yaw: 0.2 });
    addRim(prop);
    const water = new CircleGeometry(INNER, SIDES).rotateX(-Math.PI / 2);
    prop.shape(water, PALETTE.water, { y: WATER });
    addHoist(prop);

    // A tin basin left on the rim, half full.
    const basin = { x: 0.72, y: RIM.height, z: -0.86 };
    prop.shape(
      faceted(
        turned(
          [
            [0, 0],
            [0.12, 0],
            [0.17, 0.1],
          ],
          8,
        ),
      ),
      PALETTE.steel,
      basin,
    );
    const wash = new CircleGeometry(0.15, 8).rotateX(-Math.PI / 2);
    prop.shape(wash, PALETTE.water, { ...basin, y: RIM.height + 0.07 });
  });
}

/** Lays a texture around a turned shape at real-world scale. */
function wrap(geometry: BufferGeometry, radius: number, height: number): BufferGeometry {
  const uvs = geometry.getAttribute('uv');
  const around = Math.round((2 * Math.PI * radius) / BRICK.around);
  for (let i = 0; i < uvs.count; i += 1) {
    uvs.setXY(i, uvs.getX(i) * around, (uvs.getY(i) * height) / BRICK.up);
  }
  return geometry;
}

/** Mossy foot, brick wall outside and in, and a stone coping to sit on. */
function addRim(prop: PropBuilder): void {
  const wall = RIM.height - RIM.coping;
  const outside = turned(
    [
      [WELL_RADIUS, 0],
      [WELL_RADIUS, wall],
    ],
    SIDES,
  );
  prop.shape(wrap(outside, WELL_RADIUS, wall), PALETTE.white, {}, 'brick');
  const foot = turned(
    [
      [WELL_RADIUS + 0.03, 0],
      [WELL_RADIUS + 0.015, 0.16],
    ],
    SIDES,
  );
  prop.shape(foot, PALETTE.moss);
  const inside = turned(
    [
      [INNER, wall],
      [INNER, WATER - 0.05],
    ],
    SIDES,
  );
  prop.shape(inside, PALETTE.laterite);
  const coping = turned(
    [
      [WELL_RADIUS + 0.04, wall],
      [WELL_RADIUS + 0.04, RIM.height],
      [INNER - 0.03, RIM.height],
      [INNER - 0.03, wall],
    ],
    SIDES,
  );
  prop.shape(faceted(coping), PALETTE.stone);
}

/** Two posts at the inner edge of the rim, a beam across them with a pulley, a bucket on a rope. */
function addHoist(prop: PropBuilder): void {
  for (const side of [-1, 1]) {
    prop.box(PALETTE.woodDark, 0.12, BEAM, 0.12, { x: side * INNER }, 'wood');
  }
  // No longer than the shaft blocks, so nobody jumps through its ends.
  prop.box(PALETTE.woodDark, INNER * 2 + 0.12, 0.12, 0.12, { y: BEAM }, 'wood');
  const pulley = new CylinderGeometry(0.12, 0.12, 0.05, 8).rotateX(Math.PI / 2);
  prop.shape(pulley, PALETTE.gateCharcoal, { y: BEAM - 0.12 });

  const bucket = 1.3;
  prop.shape(tube([0, BEAM - 0.12, 0], [0, bucket + 0.44, 0], 0.012, 4), PALETTE.straw);
  prop.shape(
    faceted(
      turned(
        [
          [0, 0],
          [0.11, 0],
          [0.14, 0.26],
        ],
        8,
      ),
    ),
    PALETTE.wood,
    { y: bucket },
  );
  const inside = new CircleGeometry(0.13, 8).rotateX(-Math.PI / 2);
  prop.shape(inside, PALETTE.soil, { y: bucket + 0.24 });
  for (const side of [-1, 1]) {
    const bail = tube([side * 0.13, bucket + 0.25, 0], [0, bucket + 0.44, 0], 0.01, 4);
    prop.shape(bail, PALETTE.gateCharcoal);
  }
}
