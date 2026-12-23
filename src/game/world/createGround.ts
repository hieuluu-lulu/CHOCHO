import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  RepeatWrapping,
  type Texture,
} from 'three';
import { PALETTE } from '../../data/palette';
import type { Bounds } from '../physics/CollisionWorld';
import type { SurfaceMaterials } from './surfaces';
import { WorldBuilder } from './WorldBuilder';

/** The grass is a patchwork of cells of about this size, each of its own tone. */
const GRASS_CELL = 5;
/** One repeat of the paving texture covers this many meters. */
const PAVING_TILE_SIZE = 2.5;
/** Lifted slightly above the grass to avoid z-fighting. */
const PAVING_HEIGHT = 0.02;
const CURB_HEIGHT = 0.05;
/** Bare earth lies between the grass and the paving. */
const EARTH_HEIGHT = 0.014;
/** Trodden earth is cut into patches of about this size, each of its own tone. */
const EARTH_PATCH = 1.8;

/** A rectangle of paving. `tint` colours the stones, e.g. for a tiled yard. */
export interface PavedStrip extends Bounds {
  readonly tint?: string;
}

/** What is underfoot, as far as it can be heard and seen: each sounds different to walk on. */
export type Surface = 'stone' | 'earth' | 'grass' | 'wood' | 'water';

/** What covers the ground of an area. Everything else is grass. */
export interface GroundPlan {
  /** The grass that everything else lies on. */
  readonly grass: Bounds;
  /** Paved rectangles. They may touch but must not overlap, or they flicker. */
  readonly paved: readonly PavedStrip[];
  /** Lanes and roads of trodden earth. Like the paving, they may touch but must not overlap. */
  readonly earth: readonly Bounds[];
  /** Stone strips along the edges of the paving. */
  readonly curbs: readonly Bounds[];
  /** Worn patches of bare earth: `[x, z, radiusX, radiusZ]`. */
  readonly dirt: readonly (readonly [x: number, z: number, radiusX: number, radiusZ: number])[];
}

/** Patchwork grass at y = 0 with paving, earth lanes, curbs and bare patches laid out by `plan`. */
export function createGround(
  paving: Texture,
  random: () => number,
  materials: SurfaceMaterials,
  plan: GroundPlan,
): Group {
  const grass = new Mesh(
    createPatchwork(plan.grass, random),
    new MeshLambertMaterial({ vertexColors: true }),
  );

  paving.wrapS = RepeatWrapping;
  paving.wrapT = RepeatWrapping;
  paving.anisotropy = 4;
  const paved = new Mesh(
    createPaving(plan.paved),
    new MeshLambertMaterial({ map: paving, vertexColors: true }),
  );
  paved.name = 'paving';
  const earth = new Mesh(
    createEarth(plan.earth, random),
    new MeshLambertMaterial({ vertexColors: true }),
  );
  earth.name = 'earth';

  const details = new WorldBuilder();
  details.place({}, (prop) => {
    for (const { minX, maxX, minZ, maxZ } of plan.curbs) {
      const at = { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
      prop.box(PALETTE.stone, maxX - minX, CURB_HEIGHT, maxZ - minZ, at, 'plaster');
    }
    for (const [x, z, radiusX, radiusZ] of plan.dirt) {
      const patch = new CylinderGeometry(1, 1, 0.012, 7).scale(radiusX, 1, radiusZ);
      prop.shape(patch, PALETTE.dirt, { x, y: 0.011, z, yaw: x + z });
    }
  });

  const ground = new Group();
  ground.name = 'ground';
  ground.add(
    grass,
    earth,
    paved,
    details.build('ground-details', materials, { castShadow: false }),
  );
  for (const surface of [grass, earth, paved]) surface.receiveShadow = true;
  return ground;
}

/** All paved rectangles as one mesh, with the texture laid out at the same scale everywhere. */
function createPaving(strips: readonly PavedStrip[]): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const tint = new Color();
  for (const strip of strips) {
    const { minX, maxX, minZ, maxZ } = strip;
    tint.set(strip.tint ?? PALETTE.white);
    // Two triangles, wound so that they face up.
    for (const [x, z] of [
      [minX, minZ],
      [minX, maxZ],
      [maxX, minZ],
      [maxX, minZ],
      [minX, maxZ],
      [maxX, maxZ],
    ] as const) {
      positions.push(x, PAVING_HEIGHT, z);
      normals.push(0, 1, 0);
      uvs.push(x / PAVING_TILE_SIZE, -z / PAVING_TILE_SIZE);
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

/** Trodden earth: every rectangle cut into patches whose triangles vary in tone. */
function createEarth(strips: readonly Bounds[], random: () => number): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const pale = new Color(PALETTE.earthPath);
  const worn = new Color(PALETTE.dirt);
  const tone = new Color();
  for (const { minX, maxX, minZ, maxZ } of strips) {
    const columns = Math.max(1, Math.round((maxX - minX) / EARTH_PATCH));
    const rows = Math.max(1, Math.round((maxZ - minZ) / EARTH_PATCH));
    const [stepX, stepZ] = [(maxX - minX) / columns, (maxZ - minZ) / rows];
    for (let column = 0; column < columns; column += 1) {
      for (let row = 0; row < rows; row += 1) {
        const [x1, z1] = [minX + column * stepX, minZ + row * stepZ];
        const [x2, z2] = [x1 + stepX, z1 + stepZ];
        // Two triangles, wound so that they face up.
        const corners = [x1, z1, x1, z2, x2, z1, x2, z1, x1, z2, x2, z2];
        for (let corner = 0; corner < 6; corner += 1) {
          if (corner % 3 === 0) tone.lerpColors(pale, worn, random());
          positions.push(corners[corner * 2] ?? 0, EARTH_HEIGHT, corners[corner * 2 + 1] ?? 0);
          normals.push(0, 1, 0);
          colors.push(tone.r, tone.g, tone.b);
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

/** Flat field whose triangles vary in tone, for a hand-cut low-poly look. */
function createPatchwork(grass: Bounds, random: () => number): BufferGeometry {
  const [width, depth] = [grass.maxX - grass.minX, grass.maxZ - grass.minZ];
  const [across, along] = [Math.round(width / GRASS_CELL), Math.round(depth / GRASS_CELL)];
  const field = new PlaneGeometry(width, depth, across, along)
    .toNonIndexed()
    .rotateX(-Math.PI / 2)
    .translate((grass.minX + grass.maxX) / 2, 0, (grass.minZ + grass.maxZ) / 2);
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

/** Tells what the ground of a plan is made of at a spot: paving, a trodden lane, or grass. */
export function surfaceOf(plan: GroundPlan): (x: number, z: number) => Surface {
  const within = ({ minX, maxX, minZ, maxZ }: Bounds, x: number, z: number): boolean =>
    x >= minX && x <= maxX && z >= minZ && z <= maxZ;
  return (x, z) => {
    if (plan.paved.some((strip) => within(strip, x, z))) return 'stone';
    if (plan.earth.some((lane) => within(lane, x, z))) return 'earth';
    return 'grass';
  };
}
