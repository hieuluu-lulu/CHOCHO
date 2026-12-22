import {
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  type BufferGeometry,
} from 'three';
import { PALETTE } from '../../data/palette';

const FIELD_SIZE = 240;
const FIELD_CELLS = 48;

/**
 * Patchwork grass at y = 0 under and around everything. Levels lay their paving a little above
 * it, so it only shows where nothing is built.
 */
export function createGround(random: () => number, centerX: number, centerZ: number): Mesh {
  const ground = new Mesh(
    createPatchwork(random).translate(centerX, 0, centerZ),
    new MeshLambertMaterial({ vertexColors: true }),
  );
  ground.name = 'ground';
  ground.receiveShadow = true;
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
