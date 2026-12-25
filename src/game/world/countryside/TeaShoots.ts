import {
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferGeometry,
  MeshLambertMaterial,
  type IUniform,
} from 'three';
import { chance } from '../../../utils/chance';
import type { Bounds } from '../../physics/CollisionWorld';
import { SPOT_NOISE } from '../ground/spotNoise';
import { Stand } from '../ground/Stand';
import { RICE_GUSTS, type RiceUniforms } from '../paddy/riceShader';
import type { Hedge } from './teaBushes';

/** Shoots tried per square meter, and the most that are ever in view. */
const DENSITY = 40;
const MOST = 15000;
/** They are picked from the top of a bush: farther out than this, for a radius of 1, are none. */
const TOP = 0.72;
/** How long a shoot is, and how much longer some are. */
const LENGTH = 0.13;
const SPREAD = 0.1;

export type HedgeAt = (x: number, z: number) => Hedge | null;

/**
 * The shoots on top of the bushes round the player, two leaves and a bud each, as they are
 * picked. They tremble in the wind and make way for whoever wades through. One draw call.
 */
export class TeaShoots extends Stand {
  constructor(wind: RiceUniforms, reach: IUniform<number>, hedgeAt: HedgeAt) {
    super({
      name: 'tea-shoots',
      plant: createShoot(),
      material: createShootMaterial(wind, reach),
      // Spot and length; turn, brightness, and the way it leans.
      attributes: ['spot', 'look'],
      most: MOST,
      near: () => reach.value,
      sow: (bounds) => sow(hedgeAt, bounds),
    });
  }
}

function sow(hedgeAt: HedgeAt, { minX, maxX, minZ, maxZ }: Bounds): number[] {
  const shoots: number[] = [];
  const [width, depth] = [maxX - minX, maxZ - minZ];
  // Where no tea grows at the corners or in the middle, none grows in between.
  const tries = Math.round(width * depth * DENSITY);
  for (let index = 0; index < tries; index += 1) {
    const [a, b, c] = [
      chance(minX + index * 0.41, minZ + 2.7),
      chance(minZ - index * 0.67, minX + 9.1),
      chance(minX + minZ, index * 1.37),
    ];
    const [x, z] = [minX + a * width, minZ + b * depth];
    const hedge = hedgeAt(x, z);
    if (!hedge || Math.hypot(hedge.leanX, hedge.leanZ) > TOP) continue;
    shoots.push(x, hedge.y - 0.035, z, LENGTH + SPREAD * c * c);
    shoots.push(b * 40, 0.8 + c * 0.45, hedge.leanX, hedge.leanZ);
  }
  return shoots;
}

/** Leaves of a shoot: which way each points, how far it leans over, how long and wide it is. */
const LEAVES = [
  [0.2, 0.95, 1, 0.2, 0],
  [2.3, 1.05, 0.95, 0.2, 0],
  [4.4, 0.85, 0.9, 0.19, 0.25],
  [1.2, 0.4, 0.8, 0.13, 0.75],
  [3.6, 0.12, 0.95, 0.075, 1],
] as const;

/** One shoot, about 1 long: leaves with a fold along the rib, two triangles each half. */
function createShoot(): InstancedBufferGeometry {
  const positions: number[] = [];
  const young: number[] = [];
  for (const [angle, lean, length, width, age] of LEAVES) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const at = (along: number, side: number, lift: number): number[] => {
      const reach = Math.sin(lean) * along * length;
      const high = Math.cos(lean) * along * length + lift;
      return [cos * reach - sin * side, high, sin * reach + cos * side];
    };
    const [foot, tip] = [at(0, 0, 0), at(1, 0, -0.1 * lean)];
    for (const side of [-1, 1]) {
      const edge = at(0.52, side * width, 0.07);
      positions.push(...foot, ...edge, ...tip);
      young.push(age * 0.7, age, age);
    }
  }
  const geometry = new InstancedBufferGeometry();
  const up = new Float32Array(positions.length);
  for (let corner = 1; corner < up.length; corner += 3) up[corner] = 1;
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(up, 3));
  geometry.setAttribute('young', new Float32BufferAttribute(young, 1));
  return geometry;
}

function createShootMaterial(wind: RiceUniforms, reach: IUniform<number>): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: wind.uTime, uFocus: wind.uFocus, uReach: reach });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 spot;
        attribute vec4 look;
        attribute float young;
        varying vec3 vLeaf;
        uniform vec2 uFocus;
        uniform float uReach;
        ${SPOT_NOISE}
        ${RICE_GUSTS}`,
      )
      .replace('#include <begin_vertex>', BEND);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vLeaf;')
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
  float away = distance(spot.xz, uFocus);
  float grown = 1.0 - smoothstep(uReach * 0.6, uReach, away + spotHash(spot.xz * 9.0) * 2.0);
  float size = spot.w * grown;
  transformed *= size;
  // It grows square to the hedge, which falls off to either side.
  transformed.xz += look.zw * transformed.y * 1.3;
  transformed.y *= 1.0 - 0.45 * dot(look.zw, look.zw);
  float gust = riceGust(spot.xz);
  float shiver = sin(uTime * 3.1 + spot.x * 3.7 + spot.z * 2.3) * 0.12;
  transformed.xz += (vec2(0.62, 0.36) * gust * 0.5 + shiver) * transformed.y;
  vec2 aside = spot.xz - uFocus;
  float push = 1.0 - smoothstep(0.15, 0.55, away);
  transformed.xz += (away > 0.001 ? aside / away : vec2(1.0, 0.0)) * push * size * 0.9;
  transformed += spot.xyz;
  float flank = clamp(length(look.zw), 0.0, 1.0);
  vec3 old = mix(vec3(0.16, 0.34, 0.07), vec3(0.09, 0.22, 0.06), flank * flank);
  vec3 fresh = mix(vec3(0.5, 0.66, 0.11), vec3(0.3, 0.5, 0.1), flank * flank);
  vLeaf = mix(old, fresh, young) * look.y * (1.0 + gust * 0.15);
}
`;
