import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  Sphere,
  type Matrix4,
} from 'three';
import { PALETTE } from '../../data/palette';
import type { Bounds } from '../physics/CollisionWorld';
import { createBreeze, type Breeze } from './foliage/sheetMaterial';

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
  breeze: Breeze = createBreeze(),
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
      plot.flowers.push({ matrix: placer.matrix.clone(), color: new Color(flower) });
    }
  }

  const object = new Group();
  object.name = 'vegetation';
  const material = createBladeMaterial(breeze);
  const shapes = { tufts: createTuft(), flowers: createFlower() };
  const meshes: {
    readonly mesh: InstancedMesh;
    readonly full: number;
    readonly reach: Sphere;
    /** Flowers are lost to the eye long before the grass is. */
    readonly share: number;
  }[] = [];
  for (const plot of plots.values()) {
    for (const kind of ['tufts', 'flowers'] as const) {
      const plants = plot[kind];
      if (plants.length === 0) continue;
      const mesh = plantOut(shapes[kind], material, scattered(plants));
      mesh.name = `vegetation-${kind}`;
      mesh.computeBoundingSphere();
      object.add(mesh);
      meshes.push({
        mesh,
        full: plants.length,
        reach: mesh.boundingSphere ?? new Sphere(),
        share: kind === 'flowers' ? 0.26 : 0.82,
      });
    }
  }
  return {
    object,
    setDensity(share) {
      for (const { mesh, full } of meshes) mesh.count = Math.round(full * share);
    },
    cull(x, z, distance) {
      for (const { mesh, reach, share } of meshes) {
        const { center, radius } = reach;
        mesh.visible = Math.hypot(center.x - x, center.z - z) < radius + distance * share;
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

/** Collects blades and petals, with a tone at every corner. */
class Blades {
  readonly #positions: number[] = [];
  readonly #tones: number[] = [];

  push(corners: readonly (readonly number[])[], tones: readonly (readonly number[])[]): this {
    for (const corner of corners) this.#positions.push(...corner);
    for (const tone of tones) this.#tones.push(...tone);
    return this;
  }

  /** Everything looks up at the sky, so that no blade is dark for standing the wrong way. */
  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    const up = new Float32Array(this.#positions.length);
    for (let corner = 1; corner < up.length; corner += 3) up[corner] = 1;
    geometry.setAttribute('position', new Float32BufferAttribute(this.#positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(up, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.#tones, 3));
    return geometry;
  }
}

const grey = (tone: number): readonly number[] => [tone, tone, tone];

/** Blades of a tuft: which way each leans, how far, how high and how wide it is. */
const TUFT = [
  [0.2, 0.07, 0.34, 0.013],
  [1.1, 0.16, 0.27, 0.012],
  [2, 0.1, 0.31, 0.013],
  [2.9, 0.2, 0.2, 0.011],
  [3.8, 0.12, 0.29, 0.012],
  [4.7, 0.19, 0.24, 0.012],
  [5.6, 0.09, 0.25, 0.011],
] as const;

/** A tuft of long grass: blades that rise and bend over, dark at the root. */
function createTuft(): BufferGeometry {
  const blades = new Blades();
  for (const [angle, lean, height, width] of TUFT) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const at = (reach: number, side: number, y: number): readonly number[] => [
      cos * reach - sin * side,
      y,
      sin * reach + cos * side,
    ];
    const bend = 0.015 + lean * 0.4;
    const [a, b] = [at(0.015, -width, 0), at(0.015, width, 0)];
    const [c, d] = [at(bend, -width * 0.85, height * 0.66), at(bend, width * 0.85, height * 0.66)];
    const [root, belly, tip] = [grey(0.55), grey(1.05), grey(1.5)];
    blades.push(
      [a, b, c, b, d, c, c, d, at(lean, 0, height)],
      [root, root, belly, root, belly, belly, belly, belly, tip],
    );
  }
  return blades.build();
}

const PETALS = 5;
const STALK = 0.27;

/** A wild flower on its stalk: five petals, a little cupped, round a yellow eye. */
function createFlower(): BufferGeometry {
  const blades = new Blades();
  const green = [0.28, 0.42, 0.14];
  blades.push(
    [
      [-0.006, 0, 0],
      [0.006, 0, 0],
      [0, STALK, 0],
      [0, 0, -0.006],
      [0, 0, 0.006],
      [0, STALK, 0],
    ],
    Array.from({ length: 6 }, () => green),
  );
  for (let petal = 0; petal < PETALS; petal += 1) {
    const angle = (petal / PETALS) * Math.PI * 2;
    const at = (turn: number, reach: number, y: number): readonly number[] => [
      Math.cos(angle + turn) * reach,
      STALK + y,
      Math.sin(angle + turn) * reach,
    ];
    const [heart, left, right, tip] = [
      at(0, 0, 0),
      at(-0.5, 0.045, 0.012),
      at(0.5, 0.045, 0.012),
      at(0, 0.062, 0.016),
    ];
    blades.push(
      [heart, right, left, left, right, tip],
      [grey(0.72), grey(1), grey(1), grey(1), grey(1), grey(1.12)],
    );
  }
  const eye = [1.1, 0.62, 0.12];
  const rim = (turn: number): readonly number[] => [
    Math.cos(turn) * 0.018,
    STALK + 0.012,
    Math.sin(turn) * 0.018,
  ];
  for (let side = 0; side < 3; side += 1) {
    const turn = (side / 3) * Math.PI * 2;
    blades.push([[0, STALK + 0.022, 0], rim(turn + 2.1), rim(turn)], [eye, eye, eye]);
  }
  return blades.build();
}

/** Seen from both sides, lit from above, and bending in the wind the more the higher up. */
function createBladeMaterial(breeze: Breeze): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = breeze.uTime;
    shader.uniforms.uGale = breeze.uGale;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uGale;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${BEND}`);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;',
    );
  };
  return material;
}

const BEND = /* glsl */ `
#ifdef USE_INSTANCING
{
  vec2 spot = instanceMatrix[3].xz;
  float gust = sin(uTime * 1.3 + spot.x * 0.4 + spot.y * 0.3) + sin(uTime * 2.9 + spot.x * 1.9) * 0.4;
  gust = gust * (1.0 + uGale * 0.8) - uGale * 1.6;
  transformed.xz += vec2(0.6, 0.36) * gust * position.y * position.y * 0.55;
}
#endif
`;

function pick(options: readonly string[], sample: number): string {
  return options[Math.floor(sample * options.length)] ?? PALETTE.leafGreen;
}
