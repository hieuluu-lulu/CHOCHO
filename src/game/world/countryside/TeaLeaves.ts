import {
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferGeometry,
  MeshLambertMaterial,
  Vector3,
  type IUniform,
  type Texture,
} from 'three';
import { createRandom } from '../../../utils/createRandom';
import { CELLS, onSheet } from '../foliage/atlas';
import { WADING } from '../foliage/bushMaterial';
import { LEAF_PICTURE } from '../foliage/sheetMaterial';
import { SPOT_NOISE } from '../ground/spotNoise';
import { Stand } from '../ground/Stand';
import { RICE_GUSTS, type RiceUniforms } from '../paddy/riceShader';
import type { BushIndex } from './teaBushes';

/** More bushes than this are never in view with leaves of their own. */
const MOST = 2200;
/** Fixes how the sprigs of a bush lie. */
const SEED = 4177;
/** So many sprigs on each bush, for a radius and a height of 1 so large, from the skirt upwards. */
const SPRIGS = 42;
const SIZE = { least: 0.44, spread: 0.14 } as const;
/** The bare stalks at the foot of the picture are left out: they are inside the bush. */
const STALKS = 0.13;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/**
 * The leaves of the tea bushes round the player: sprigs from the sheet that grow out of every
 * bush all round, over its dark heart. They stir in the wind, bend away from whoever wades
 * through, and farther off draw back into the painted bush. One draw call.
 */
export class TeaLeaves extends Stand {
  constructor(sheet: Texture, wind: RiceUniforms, reach: IUniform<number>, bushes: BushIndex) {
    super({
      name: 'tea-leaves',
      plant: createSprigs(),
      material: createLeafMaterial(sheet, wind, reach),
      // Spot and radius; turn, height, brightness and youth; how it leans with the slope.
      attributes: ['spot', 'look', 'slope'],
      most: MOST,
      near: () => reach.value,
      sow: ({ minX, maxX, minZ, maxZ }) =>
        [...bushes.within(minX, maxX, minZ, maxZ)].flatMap(
          ({ x, y, z, radius, height, turn, fresh, riseX, riseZ }) => [
            ...[x, y, z, radius],
            ...[turn, height, 0.9 + ((turn * 7) % 1) * 0.2, fresh],
            ...[riseX, riseZ, 0, 0],
          ],
        ),
    });
  }
}

/**
 * The sprigs of one bush, each a picture: evenly over its dome, tips up along it and a little
 * outwards, no two of them lying the same way.
 */
function createSprigs(): InstancedBufferGeometry {
  const random = createRandom(SEED);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const shades: number[] = [];
  const [out, along, right, spot] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const loose = (): number => (random() - 0.5) * 0.75;
  for (let index = 0; index < SPRIGS; index += 1) {
    const share = (index + 0.5) / SPRIGS;
    // From just above the ground, where the dome falls off steeply, to flat at the top.
    const slope = Math.PI * 0.5 * (1.03 - share);
    const angle = index * GOLDEN_ANGLE;
    out.set(Math.cos(angle) * Math.sin(slope), Math.cos(slope), Math.sin(angle) * Math.sin(slope));
    along.set(
      -Math.cos(angle) * Math.cos(slope),
      Math.sin(slope),
      -Math.sin(angle) * Math.cos(slope),
    );
    along.addScaledVector(out, 0.55);
    along.x += loose();
    along.y += 0.25 + loose() * 0.4;
    along.z += loose();
    along.normalize();
    right.crossVectors(along, out).normalize();
    const wide = 0.84 * Math.sin(slope) ** -0.3;
    const large = SIZE.least + random() * SIZE.spread;
    const light = (0.5 + share * 0.75) * (0.84 + random() * 0.32);
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ] as const) {
      spot
        // Broad and nearly flat on top, as it is kept by those who pick it.
        .set(out.x * wide, 0.14 + out.y * 0.7, out.z * wide)
        .addScaledVector(right, (u - 0.5) * large * 1.3)
        .addScaledVector(along, (v - 0.42) * large);
      positions.push(spot.x, spot.y, spot.z);
      // Lit as one round shape.
      const lift = 0.2 + spot.y * 0.9;
      const length = Math.hypot(spot.x, lift, spot.z);
      normals.push(spot.x / length, lift / length, spot.z / length);
      uvs.push(...onSheet(CELLS.tea, u, STALKS + v * (1 - STALKS)));
      shades.push(light * (0.7 + v * 0.42));
    }
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('shade', new Float32BufferAttribute(shades, 1));
  return geometry;
}

function createLeafMaterial(
  sheet: Texture,
  wind: RiceUniforms,
  reach: IUniform<number>,
): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ map: sheet, side: DoubleSide, alphaTest: 0.5 });
  material.alphaToCoverage = true;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: wind.uTime, uFocus: wind.uFocus, uReach: reach });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 spot;
        attribute vec4 look;
        attribute vec4 slope;
        attribute float shade;
        varying vec3 vLeaf;
        uniform vec2 uFocus;
        uniform float uReach;
        ${SPOT_NOISE}
        ${RICE_GUSTS}
        ${WADING}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 objectNormal = normal;
        objectNormal.xz = mat2(cos(look.x), sin(look.x), -sin(look.x), cos(look.x)) * normal.xz;`,
      )
      .replace('#include <begin_vertex>', GROW);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;')
      .replace('#include <map_fragment>', `${LEAF_PICTURE}\ndiffuseColor.rgb *= vLeaf;`)
      .replace(
        '#include <normal_fragment_begin>',
        'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;',
      );
  };
  return material;
}

const GROW = /* glsl */ `
vec3 transformed = position;
{
  float up = clamp(position.y, 0.0, 1.2);
  transformed.xz = mat2(cos(look.x), sin(look.x), -sin(look.x), cos(look.x)) * transformed.xz;
  // Not before the painted bush has come out from between them: see bushMaterial.ts.
  float grown = 1.0 - smoothstep(uReach * 0.84, uReach, distance(spot.xz, uFocus));
  // Drawn back, they are out of sight inside the painted bush.
  transformed *= vec3(spot.w, look.y, spot.w) * mix(0.45, 1.0, grown);
  transformed.y += dot(transformed.xz, slope.xy);
  float gust = riceGust(spot.xz);
  float shiver = sin(uTime * 2.7 + position.x * 9.0 + position.z * 7.0 + spot.x * 2.0);
  transformed.xz += (vec2(0.62, 0.36) * gust * 0.07 + shiver * 0.012) * up;
  transformed = wade(transformed + spot.xyz, uFocus, min(up, 1.0));
  // Old leaves are dark and bluish, those at the top of a bush that is ready to pick are lime.
  float young = smoothstep(0.55, 1.1, up) * (0.3 + look.w * 0.7);
  vec3 tone = mix(vec3(0.1, 0.27, 0.055), vec3(0.46, 0.68, 0.11), young);
  vLeaf = tone * shade * look.z * (1.35 + gust * 0.18);
}
`;
