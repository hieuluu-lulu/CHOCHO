import {
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  RepeatWrapping,
  type BufferGeometry,
  type Texture,
} from 'three';
import { PALETTE } from '../../data/palette';
import type { SurfaceMaterials } from './surfaces';
import { WorldBuilder } from './WorldBuilder';

const FIELD_SIZE = 200;
const FIELD_CELLS = 40;
export const LANE_WIDTH = 5;
const LANE_LENGTH = 60;
/** One repeat of the paving texture covers this many meters. */
const PAVING_TILE_SIZE = 2.5;
const CURB_WIDTH = 0.18;

/** Worn patches of bare earth: `[x, z, radiusX, radiusZ]`. */
const DIRT_PATCHES: readonly (readonly [number, number, number, number])[] = [
  [-8, 12.6, 1.7, 1.1],
  [-9.6, 15.5, 1, 1.8],
  [9.7, 18.2, 1.2, 1.5],
  [-4.8, 8.6, 1.5, 1],
  [5.6, 3.2, 1.3, 0.9],
  [-6.5, -4, 2, 1.3],
  [7.5, -5.5, 1.6, 1.2],
];

/** Patchwork grass at y = 0 crossed by a curbed, paved lane along Z. */
export function createGround(
  paving: Texture,
  random: () => number,
  materials: SurfaceMaterials,
): Group {
  const grass = new Mesh(createPatchwork(random), new MeshLambertMaterial({ vertexColors: true }));

  paving.wrapS = RepeatWrapping;
  paving.wrapT = RepeatWrapping;
  paving.repeat.set(LANE_WIDTH / PAVING_TILE_SIZE, LANE_LENGTH / PAVING_TILE_SIZE);
  paving.anisotropy = 4;
  const lane = new Mesh(
    new PlaneGeometry(LANE_WIDTH, LANE_LENGTH).rotateX(-Math.PI / 2),
    new MeshLambertMaterial({ map: paving }),
  );
  // Lifted slightly above the grass to avoid z-fighting.
  lane.position.y = 0.02;

  const details = new WorldBuilder();
  details.place({}, (prop) => {
    for (const side of [-1, 1]) {
      const x = (side * (LANE_WIDTH + CURB_WIDTH)) / 2;
      prop.box(PALETTE.stone, CURB_WIDTH, 0.05, LANE_LENGTH, { x }, 'plaster');
    }
    for (const [x, z, radiusX, radiusZ] of DIRT_PATCHES) {
      const patch = new CylinderGeometry(1, 1, 0.012, 7).scale(radiusX, 1, radiusZ);
      prop.shape(patch, PALETTE.dirt, { x, y: 0.011, z, yaw: x + z });
    }
  });

  const ground = new Group();
  ground.name = 'ground';
  ground.add(grass, lane, details.build('ground-details', materials, { castShadow: false }));
  for (const surface of [grass, lane]) surface.receiveShadow = true;
  return ground;
}

/** Flat field whose triangles vary in tone, for a hand-cut low-poly look. */
function createPatchwork(random: () => number): BufferGeometry {
  const field = new PlaneGeometry(FIELD_SIZE, FIELD_SIZE, FIELD_CELLS, FIELD_CELLS)
    .toNonIndexed()
    .rotateX(-Math.PI / 2);
  const dark = new Color(PALETTE.grassDark);
  const light = new Color(PALETTE.grassLight);
  const tone = new Color();
  const colors: number[] = [];
  const triangles = field.getAttribute('position').count / 3;
  for (let i = 0; i < triangles; i += 1) {
    tone.lerpColors(dark, light, random());
    for (let corner = 0; corner < 3; corner += 1) colors.push(tone.r, tone.g, tone.b);
  }
  field.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return field;
}
