import {
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferGeometry,
  MeshLambertMaterial,
  type IUniform,
} from 'three';
import type { Bounds } from '../../physics/CollisionWorld';
import { RICE_GUSTS, type RiceUniforms } from '../paddy/riceShader';
import { createGrassUniforms, GRASS_TONE } from './groundMaterial';
import { chance } from '../../../utils/chance';
import { Stand } from './Stand';

/** Tufts tried per square meter, and the most that are ever in view. */
const DENSITY = 14;
const MOST = 11000;
/** A tuft is this high at least, and so much higher where the grass is lush. */
const SHORT = 0.1;
const LUSH = 0.2;

/** Where grass grows: the height of the ground there, or null where none does. */
export type GrassAt = (x: number, z: number) => number | null;

/**
 * The grass round the player, tuft by tuft, in the tones of the painted ground it stands on. It
 * bends in the wind and under whoever walks through it, and shrinks into the painted grass
 * farther off. One draw call.
 */
export class Lawn extends Stand {
  constructor(wind: RiceUniforms, reach: IUniform<number>, grassAt: GrassAt) {
    super({
      name: 'lawn',
      plant: createTuft(),
      material: createGrassMaterial(wind, reach),
      // Spot and height; turn, brightness and width.
      attributes: ['spot', 'look'],
      most: MOST,
      near: () => reach.value,
      sow: (bounds) => sow(grassAt, bounds),
    });
  }
}

function sow(grassAt: GrassAt, { minX, maxX, minZ, maxZ }: Bounds): number[] {
  const tufts: number[] = [];
  const [width, depth] = [maxX - minX, maxZ - minZ];
  const tries = Math.round(width * depth * DENSITY);
  for (let index = 0; index < tries; index += 1) {
    const [a, b, c] = [
      chance(minX + index * 0.37, minZ),
      chance(minZ - index * 0.73, minX + 5.3),
      chance(minX + minZ, index * 1.91),
    ];
    const [x, z] = [minX + a * width, minZ + b * depth];
    const lush =
      0.5 + 0.5 * Math.sin(x * 0.42 + Math.sin(z * 0.31) * 2.1) * Math.sin(z * 0.38 + 1.3);
    if (c > 0.4 + lush * 0.6) continue;
    const ground = grassAt(x, z);
    if (ground === null) continue;
    tufts.push(x, ground, z, (SHORT + LUSH * lush * lush) * (0.7 + b * 0.6));
    tufts.push(c * 40, 0.86 + a * 0.32, 0.8 + c * 0.5, 0);
  }
  return tufts;
}

/** Blades of a tuft: which way each leans, how far, how high it is and how wide. */
const BLADES = [
  [0.1, 0.35, 1, 0.075],
  [1.2, 0.75, 0.72, 0.07],
  [2.3, 0.5, 0.9, 0.075],
  [3.2, 0.95, 0.6, 0.065],
  [4.1, 0.45, 0.95, 0.075],
  [5.3, 0.8, 0.7, 0.07],
] as const;

/** One tuft, 1 high: blades that bend outwards, three triangles each. */
function createTuft(): InstancedBufferGeometry {
  const positions: number[] = [];
  for (const [angle, lean, height, width] of BLADES) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const at = (reach: number, side: number, y: number): number[] => [
      cos * reach - sin * side,
      y,
      sin * reach + cos * side,
    ];
    const foot = 0.12;
    const bend = foot + lean * 0.4;
    const [a, b] = [at(foot, -width, 0), at(foot, width, 0)];
    const [c, d] = [at(bend, -width * 0.8, height * 0.62), at(bend, width * 0.8, height * 0.62)];
    positions.push(...a, ...b, ...c, ...b, ...d, ...c, ...c, ...d, ...at(foot + lean, 0, height));
  }
  const geometry = new InstancedBufferGeometry();
  const up = new Float32Array(positions.length);
  for (let corner = 1; corner < up.length; corner += 3) up[corner] = 1;
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(up, 3));
  return geometry;
}

function createGrassMaterial(wind: RiceUniforms, reach: IUniform<number>): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, createGrassUniforms(), {
      uTime: wind.uTime,
      uFocus: wind.uFocus,
      uReach: reach,
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 spot;
        attribute vec4 look;
        varying vec3 vBlade;
        uniform vec2 uFocus;
        uniform float uReach;
        ${GRASS_TONE}
        ${RICE_GUSTS}`,
      )
      .replace('#include <begin_vertex>', BEND);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBlade;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vBlade;')
      // A blade is as bright from below as from above, like the ground it stands on.
      .replace(
        '#include <normal_fragment_begin>',
        'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;',
      );
  };
  return material;
}

const BEND = /* glsl */ `
vec3 transformed = position;
{
  float c = cos(look.x);
  float s = sin(look.x);
  transformed.xz = mat2(c, s, -s, c) * transformed.xz;
  float rise = position.y;
  float away = distance(spot.xz, uFocus);
  float grown = 1.0 - smoothstep(uReach * 0.55, uReach, away + spotHash(spot.xz * 9.0) * 2.0);
  float height = spot.w * grown;
  transformed.xz *= (0.09 + spot.w * 0.6) * look.z * min(grown * 3.0, 1.0);
  transformed.y *= height;
  float gust = riceGust(spot.xz);
  float shiver = sin(uTime * 2.7 + spot.x * 2.1 + spot.z * 2.9) * 0.05;
  transformed.xz += (vec2(0.62, 0.36) * (gust * 0.55 + 0.05) + shiver) * rise * rise * height;
  // It lies down under whoever walks through.
  vec2 aside = spot.xz - uFocus;
  float push = 1.0 - smoothstep(0.12, 0.5, away);
  transformed.xz += (away > 0.001 ? aside / away : vec2(1.0, 0.0)) * push * rise * height * 0.8;
  transformed.y *= 1.0 - push * 0.6;
  transformed += spot.xyz;
  vec3 tone = grassTone(spot.xz) * look.y;
  vBlade = mix(tone * 0.8, tone * vec3(1.42, 1.34, 1.05), rise) * (1.0 + gust * 0.14);
}
`;
