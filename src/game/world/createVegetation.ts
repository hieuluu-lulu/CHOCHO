import {
  Color,
  ConeGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  Sphere,
  type BufferGeometry,
  type Matrix4,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../data/palette';
import type { Bounds } from '../physics/CollisionWorld';

/** A stretch of ground where tufts may grow, and how many are tried there. */
export interface PlantingBed extends Bounds {
  readonly attempts: number;
}

const GRASS_TONES = [PALETTE.leafGreen, PALETTE.leafLight, PALETTE.grassDark, PALETTE.banana];
const FLOWER_TONES = ['#FFFFFF', '#F6D55C', '#F2A6B3'];
/** Share of tufts that carry a flower. */
const FLOWER_RATE = 0.2;
const GOLDEN_RATIO = 0.618034;

/** Side of the squares of ground whose plants are drawn together, in meters. */
const PLOT = 32;

/** What grows somewhere: where, how, and in which colour. */
interface Plant {
  readonly matrix: Matrix4;
  readonly color: Color;
}

/** The plants of one square of ground. */
interface Plot {
  readonly tufts: Plant[];
  readonly flowers: Plant[];
}

/** Grass and flowers, square by square. */
export interface Vegetation {
  readonly object: Group;
  /** Draws this share of the plants, from 0 to 1, evenly thinned out. */
  setDensity(share: number): void;
  /** Draws only the squares that come within a distance of a spot on the ground. */
  cull(x: number, z: number, distance: number): void;
}

/**
 * Grass tufts and flowers scattered over the free ground of the beds; they are too small to need
 * collision or shadows. The ground is divided into squares with two instanced meshes each, so
 * that a few draw calls cover what is near and nothing is spent on what is not.
 */
export function createVegetation(
  random: () => number,
  beds: readonly PlantingBed[],
  isFree: (x: number, z: number) => boolean,
  heightAt: (x: number, z: number) => number = () => 0,
): Vegetation {
  const plots = new Map<string, Plot>();
  const placer = new Object3D();

  for (const bed of beds) {
    for (let attempt = 0; attempt < bed.attempts; attempt += 1) {
      const x = bed.minX + random() * (bed.maxX - bed.minX);
      const z = bed.minZ + random() * (bed.maxZ - bed.minZ);
      const size = 0.8 + random() * 0.9;
      const turn = random() * Math.PI * 2;
      const tone = pick(GRASS_TONES, random());
      const flower = random() < FLOWER_RATE ? pick(FLOWER_TONES, random()) : null;
      if (!isFree(x, z)) continue;

      const ground = heightAt(x, z);
      placer.position.set(x, ground, z);
      placer.rotation.y = turn;
      placer.scale.setScalar(size);
      placer.updateMatrix();
      const key = `${String(Math.floor(x / PLOT))}|${String(Math.floor(z / PLOT))}`;
      const plot = plots.get(key) ?? { tufts: [], flowers: [] };
      plots.set(key, plot);
      plot.tufts.push({ matrix: placer.matrix.clone(), color: new Color(tone) });

      if (flower === null) continue;
      placer.position.y = ground + 0.2 * size;
      placer.updateMatrix();
      plot.flowers.push({ matrix: placer.matrix.clone(), color: new Color(flower) });
    }
  }

  const object = new Group();
  object.name = 'vegetation';
  const material = new MeshLambertMaterial({ flatShading: true });
  const shapes = {
    tufts: createTuft(),
    flowers: new IcosahedronGeometry(0.06, 0).scale(1, 0.7, 1),
  };
  const meshes: { readonly mesh: InstancedMesh; readonly full: number; readonly reach: Sphere }[] =
    [];
  for (const plot of plots.values()) {
    for (const kind of ['tufts', 'flowers'] as const) {
      const plants = plot[kind];
      if (plants.length === 0) continue;
      const mesh = plantOut(shapes[kind], material, scattered(plants));
      mesh.name = `vegetation-${kind}`;
      mesh.computeBoundingSphere();
      object.add(mesh);
      meshes.push({ mesh, full: plants.length, reach: mesh.boundingSphere ?? new Sphere() });
    }
  }
  return {
    object,
    setDensity(share) {
      for (const { mesh, full } of meshes) mesh.count = Math.round(full * share);
    },
    cull(x, z, distance) {
      for (const { mesh, reach } of meshes) {
        const { center, radius } = reach;
        mesh.visible = Math.hypot(center.x - x, center.z - z) < radius + distance;
      }
    },
  };
}

/**
 * The same plants in an order that jumps about, so that the first half of them is spread over the
 * whole square as evenly as all of them.
 */
function scattered(plants: readonly Plant[]): Plant[] {
  return plants
    .map((plant, index) => ({ plant, rank: (index * GOLDEN_RATIO) % 1 }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ plant }) => plant);
}

function plantOut(
  shape: BufferGeometry,
  material: MeshLambertMaterial,
  plants: readonly Plant[],
): InstancedMesh {
  const mesh = new InstancedMesh(shape, material, plants.length);
  plants.forEach(({ matrix, color }, index) => {
    mesh.setMatrixAt(index, matrix);
    mesh.setColorAt(index, color);
  });
  return mesh;
}

/** Three blades leaning apart. */
function createTuft(): BufferGeometry {
  const blades = [
    [0, 0.26, 0],
    [0.32, 0.2, 2.1],
    [-0.3, 0.22, 4.2],
  ] as const;
  return mergeGeometries(
    blades.map(([lean, height, turn]) =>
      new ConeGeometry(0.035, height, 3)
        .translate(0, height / 2, 0)
        .rotateZ(lean)
        .rotateY(turn),
    ),
  );
}

function pick(options: readonly string[], sample: number): string {
  return options[Math.floor(sample * options.length)] ?? PALETTE.leafGreen;
}
