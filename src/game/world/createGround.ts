import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  type Texture,
} from 'three';
import { PALETTE } from '../../data/palette';
import type { Bounds } from '../physics/CollisionWorld';
import { createGroundMaterial } from './ground/groundMaterial';
import { Soil, type Corner } from './ground/Soil';
import { SPOT_NOISE } from './ground/spotNoise';
import { trailOf, type Patch, type Strip } from './ground/trails';
import type { SurfaceMaterials } from './surfaces';
import { WorldBuilder } from './WorldBuilder';

export type { Strip } from './ground/trails';

/** One repeat of the paving texture covers this many meters. */
const PAVING_TILE_SIZE = 2.5;
/** Lifted slightly above the grass to avoid z-fighting. */
const PAVING_HEIGHT = 0.02;
const CURB_HEIGHT = 0.05;
/** Bare earth lies between the grass and the paving. */
const EARTH_HEIGHT = 0.014;
/** Trodden earth is cut into squares of this size, out to where the last of it peters out. */
const EARTH_CELL = 0.5;
const EARTH_FRINGE = 0.6;
/** Wheels run this far in from the edge of a road. */
const RUT = 1.35;

/** A rectangle of paving. `tint` colours the stones, e.g. for a tiled yard. */
export interface PavedStrip extends Strip {
  readonly tint?: string;
}

/** What is underfoot, as far as it can be heard and seen: each sounds different to walk on. */
export type Surface = 'stone' | 'earth' | 'grass' | 'sand' | 'wood' | 'water';

/** What covers the ground of an area. Everything else is grass. */
export interface GroundPlan {
  /** The grass that everything else lies on. */
  readonly grass: Bounds;
  /** What is dug out of it. */
  readonly dug?: readonly Bounds[];
  /** Paved rectangles. They may touch but must not overlap, or they flicker. */
  readonly paved: readonly PavedStrip[];
  /** Lanes and roads of trodden earth. Like the paving, they may touch but must not overlap. */
  readonly earth: readonly Strip[];
  /** Stone strips along the edges of the paving. */
  readonly curbs: readonly Bounds[];
  /** Worn patches of bare earth on the lowest level. */
  readonly dirt: readonly Patch[];
}

/** Grass at y = 0 with worn earth, paving and curbs laid out by `plan`. */
export function createGround(
  paving: Texture,
  materials: SurfaceMaterials,
  plan: GroundPlan,
): Group {
  const soil = new Mesh(createSoil(plan), createGroundMaterial());
  soil.name = 'soil';
  const paved = new Mesh(createPaving(plan.paved), createPavingMaterial(paving));
  paved.name = 'paving';

  const ground = new Group();
  ground.name = 'ground';
  ground.add(soil, paved);
  if (plan.curbs.length > 0) {
    const curbs = new WorldBuilder();
    curbs.place({}, (prop) => {
      for (const { minX, maxX, minZ, maxZ } of plan.curbs) {
        const at = { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
        prop.box(PALETTE.stone, maxX - minX, CURB_HEIGHT, maxZ - minZ, at, 'plaster');
      }
    });
    ground.add(curbs.build('curbs', materials, { castShadow: false }));
  }
  for (const surface of [soil, paved]) surface.receiveShadow = true;
  return ground;
}

/**
 * The grass as one sheet, and on it the trodden earth in small squares, each corner of which knows
 * how far it lies from the edge. Both are painted by one material and run into one another.
 */
function createSoil({ grass, dug = [], earth, paved, dirt }: GroundPlan): BufferGeometry {
  const soil = new Soil();
  for (const { minX, maxX, minZ, maxZ } of cutOut(grass, dug))
    soil.quad(
      { at: [minX, 0, minZ] },
      { at: [maxX, 0, minZ] },
      { at: [maxX, 0, maxZ] },
      { at: [minX, 0, maxZ] },
    );
  for (const level of new Set([0, ...earth.map((strip) => strip.level ?? 0)])) {
    const isHere = (strip: Strip): boolean => (strip.level ?? 0) === level;
    const strips = earth.filter(isHere);
    const yards = strips.filter(({ yard }) => yard);
    const isYard = (x: number, z: number): boolean =>
      yards.some(
        ({ minX, maxX, minZ, maxZ }) =>
          x > minX - EARTH_CELL &&
          x < maxX + EARTH_CELL &&
          z > minZ - EARTH_CELL &&
          z < maxZ + EARTH_CELL,
      );
    const patches = level === 0 ? dirt : [];
    const into = trailOf(strips, paved.filter(isHere), patches);
    const around = patches.map(([x, z, radiusX, radiusZ]): Bounds => ({
      minX: x - radiusX,
      maxX: x + radiusX,
      minZ: z - radiusZ,
      maxZ: z + radiusZ,
    }));
    const corners = new Map<string, Corner>();
    const cornerAt = (column: number, row: number): Corner => {
      const key = `${String(column)}|${String(row)}`;
      const known = corners.get(key);
      if (known) return known;
      const [x, z] = [column * EARTH_CELL, row * EARTH_CELL];
      const rut = isYard(x, z) ? 0 : RUT;
      const corner: Corner = { at: [x, level + EARTH_HEIGHT, z], lay: [into(x, z), rut, 0] };
      corners.set(key, corner);
      return corner;
    };
    const laid = new Set<string>();
    for (const piece of [...strips, ...around]) {
      const [fromColumn, fromRow, toColumn, toRow] = [
        Math.floor((piece.minX - EARTH_FRINGE) / EARTH_CELL),
        Math.floor((piece.minZ - EARTH_FRINGE) / EARTH_CELL),
        Math.ceil((piece.maxX + EARTH_FRINGE) / EARTH_CELL),
        Math.ceil((piece.maxZ + EARTH_FRINGE) / EARTH_CELL),
      ];
      for (let column = fromColumn; column < toColumn; column += 1) {
        for (let row = fromRow; row < toRow; row += 1) {
          const key = `${String(column)}|${String(row)}`;
          if (laid.has(key)) continue;
          laid.add(key);
          const cell = [
            cornerAt(column, row),
            cornerAt(column + 1, row),
            cornerAt(column + 1, row + 1),
            cornerAt(column, row + 1),
          ] as const;
          if (cell.every(({ lay }) => (lay?.[0] ?? -1) < -EARTH_FRINGE)) continue;
          soil.quad(...cell);
        }
      }
    }
  }
  return soil.build(false);
}

/**
 * A sheet with holes in it, as rectangles in one grid: every corner lies on corners of its
 * neighbours, so that no light shines through between them.
 */
function cutOut(sheet: Bounds, holes: readonly Bounds[]): Bounds[] {
  const lines = (from: number, to: number, cuts: readonly number[]): number[] =>
    [...new Set([from, to, ...cuts.filter((cut) => cut > from && cut < to)])].sort((a, b) => a - b);
  const columns = lines(
    sheet.minX,
    sheet.maxX,
    holes.flatMap(({ minX, maxX }) => [minX, maxX]),
  );
  const rows = lines(
    sheet.minZ,
    sheet.maxZ,
    holes.flatMap(({ minZ, maxZ }) => [minZ, maxZ]),
  );
  return columns.slice(1).flatMap((maxX, column) =>
    rows.slice(1).flatMap((maxZ, row): Bounds[] => {
      const [minX, minZ] = [columns[column] ?? maxX, rows[row] ?? maxZ];
      const [x, z] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
      const isHole = holes.some(
        (hole) => x > hole.minX && x < hole.maxX && z > hole.minZ && z < hole.maxZ,
      );
      return isHole ? [] : [{ minX, maxX, minZ, maxZ }];
    }),
  );
}

/** All paved rectangles as one mesh, with the texture laid out at the same scale everywhere. */
function createPaving(strips: readonly PavedStrip[]): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const tint = new Color();
  for (const strip of strips) {
    const { minX, maxX, minZ, maxZ, level = 0 } = strip;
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
      positions.push(x, level + PAVING_HEIGHT, z);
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

/** Paving that has lain for years: stained, dusty, and with moss in some of its joints. */
function createPavingMaterial(paving: Texture): MeshLambertMaterial {
  paving.wrapS = RepeatWrapping;
  paving.wrapT = RepeatWrapping;
  paving.anisotropy = 4;
  const material = new MeshLambertMaterial({ map: paving, vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vStone;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvStone = (modelMatrix * vec4(position, 1.0)).xz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vStone;\n${SPOT_NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${WEAR}`);
  };
  return material;
}

const WEAR = /* glsl */ `
{
  float joint = 1.0 - smoothstep(0.17, 0.26, sampledDiffuseColor.g);
  float stain = spotNoise(vStone * 0.35) * 0.6 + spotNoise(vStone * 1.7 + 13.0) * 0.4;
  diffuseColor.rgb *= 0.86 + stain * 0.3;
  float moss = smoothstep(0.42, 0.72, spotNoise(vStone * 0.6 + 29.0)) * joint;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.24, 0.07), moss * 0.75);
  float dust = smoothstep(0.55, 0.9, spotNoise(vStone * 0.8 + 51.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.36, 0.2), dust * 0.22);
}
`;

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
