import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Mesh,
  MeshLambertMaterial,
  type IUniform,
} from 'three';
import { PALETTE } from '../../../data/palette';
import type { Bounds } from '../../physics/CollisionWorld';
import type { Coast } from '../terrain/Coast';
import { mirrorSky, OPEN_WATER } from '../water/openWater';
import { SWELL_GLSL } from './swell';

export interface Sea {
  readonly object: Mesh;
  /** Colours what of the sky lies in it, for a time of the day and so many dark clouds. */
  setDusk(dusk: number, gloom?: number): void;
}

/** Meters out from the edge of the still water, where the sheet is cut: finely where it breaks. */
const OUT = [
  -5, -3.6, -2.6, -1.8, -1, -0.3, 0.5, 1.4, 2.4, 3.6, 5, 6.6, 8.4, 10.4, 12.8, 15.4, 18.4, 22, 26.5,
  32, 39, 48, 60, 76, 98, 125, 155,
];
/** And how long the strips are along the shore. */
const ROW = 3;

/**
 * The sea: a sheet that follows the shore, moved by the swell, so that the water runs up the sand
 * and back again. Everything smaller is painted: ripples, the sky in them, the bed in the
 * shallows, crests that break into foam, and the lace that a wave leaves behind.
 */
export function createSea(
  coast: Coast,
  { minZ, maxZ }: Pick<Bounds, 'minZ' | 'maxZ'>,
  clock: IUniform<number>,
): Sea {
  const sky = mirrorSky();
  const uniforms = {
    uTime: clock,
    uLevel: { value: coast.plan.level },
    uDeep: { value: new Color(PALETTE.seaDeep) },
    uShallow: { value: new Color(PALETTE.seaShallow) },
    uSand: { value: new Color(PALETTE.sandPale) },
    ...sky.uniforms,
  };
  const material = new MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${MOVE}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.y += swellAt(reach.x, position.z, uTime);
        vSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vOut = reach.x;
        vDepth = transformed.y - reach.y;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${WATERS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${PAINT}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glitter;');
  };
  const object = new Mesh(layOut(coast, minZ, maxZ), material);
  object.name = 'sea';
  object.receiveShadow = true;
  return { object, setDusk: sky.setDusk };
}

/** The sheet at rest. `reach` is how far out each corner lies, and how high the ground is there. */
function layOut(coast: Coast, minZ: number, maxZ: number): BufferGeometry {
  const rows = Math.ceil((maxZ - minZ) / ROW);
  const [positions, normals, reach, index]: number[][] = [[], [], [], []];
  for (let row = 0; row <= rows; row += 1) {
    const z = minZ + ((maxZ - minZ) * row) / rows;
    const shore = coast.shoreAt(z);
    for (const out of OUT) {
      positions?.push(shore + out, coast.plan.level, z);
      normals?.push(0, 1, 0);
      reach?.push(out, coast.heightAt(shore + out, z));
    }
  }
  const across = OUT.length;
  for (let row = 0; row < rows; row += 1)
    for (let column = 0; column + 1 < across; column += 1) {
      const at = row * across + column;
      index?.push(at, at + across, at + 1, at + 1, at + across, at + across + 1);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions ?? []), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals ?? []), 3));
  geometry.setAttribute('reach', new BufferAttribute(new Float32Array(reach ?? []), 2));
  geometry.setIndex(index ?? []);
  return geometry;
}

const MOVE = /* glsl */ `
attribute vec2 reach;
uniform float uTime;
varying vec3 vSpot;
varying float vOut;
varying float vDepth;
${SWELL_GLSL}
`;

const WATERS = /* glsl */ `
varying vec3 vSpot;
varying float vOut;
varying float vDepth;
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSand;
${OPEN_WATER}
${SWELL_GLSL}
/** Ripples of one size that run in towards the shore. */
vec3 ripples(vec2 p, vec2 size, float pace) {
  vec3 wave = waveNoise(vec2(p.x + uTime * pace, p.y + p.x * 0.15) * size);
  return vec3(wave.x, wave.y * size.x, wave.z * size.y);
}
/** Foam is full of holes: how much of it there is where it lies this thick; fine only close by. */
float lace(vec2 p, float thick, float near) {
  float holes = spotNoise(p * 1.3) * 0.4 + spotNoise(p * 3.7 + 7.0) * 0.35;
  holes += mix(0.125, spotNoise(p * 10.5 + 3.0) * 0.25, near);
  return smoothstep(holes - 0.1, holes + 0.1, thick * 0.92);
}
`;

const PAINT = /* glsl */ `
vec3 glitter = vec3(0.0);
{
  vec2 p = vSpot.xz;
  vec3 sight = cameraPosition - vSpot;
  float away = length(sight);
  sight /= away;
  float near = 1.0 - smoothstep(10.0, 34.0, away);
  float middle = 1.0 - smoothstep(30.0, 95.0, away);
  vec3 chop = ripples(p, vec2(0.55, 0.3), 0.9);
  vec3 small = near > 0.0 ? ripples(p + 50.0, vec2(1.9, 1.2), 0.7) : vec3(0.5, 0.0, 0.0);
  // Where the wave is that breaks: 0 in the trough, 1 on the crest, the front towards the shore.
  float phase = swellPhase(vOut, vSpot.z, uTime) + (spotNoise(p * 0.16) - 0.5) * 1.5;
  float crest = 0.5 + 0.5 * sin(phase);
  float grown = smoothstep(0.0, 26.0, vOut);
  vec2 slope = vec2(cos(phase) * 0.1 * (0.4 + grown), 0.0);
  slope += chop.yz * (0.08 + 0.12 * middle) + small.yz * 0.05 * near;
  vec3 bent = normalize(vec3(-slope.x, 1.0, -slope.y));

  float far = smoothstep(2.0, 46.0, vOut + (spotNoise(p * 0.05) - 0.5) * 10.0);
  vec3 water = mix(uShallow, uDeep, far);
  // Light falls through a wave where it stands highest.
  water *= 0.88 + crest * 0.16 + (chop.x - 0.5) * 0.24 * (0.35 + 0.65 * middle);
  // One sees the bed through the last of it, with the light dancing on it.
  float dance = pow(1.0 - abs(spotNoise(p * 1.3 + uTime * 0.25) * 2.0 - 1.0), 5.0);
  vec3 bed = uSand * (0.66 + dance * 0.26 * near);
  water = mix(water, bed, exp(-max(vDepth, 0.0) * 6.5) * 0.86);
  diffuseColor.rgb = mirrored(water, bent, sight);

  // A wave breaks as it comes in: foam on its crest, and lace behind it that thins out again.
  vec2 drift = vec2(p.x + uTime * 0.55, p.y);
  float surf = smoothstep(15.0, 7.0, vOut) * smoothstep(-1.5, 1.0, vOut);
  float breaking = smoothstep(0.86, 0.995, crest) * surf;
  float behind = smoothstep(0.1, 0.8, crest) * step(0.0, -cos(phase)) * surf * 0.62;
  float foam = lace(drift, max(breaking, behind), near);
  // And a hem of it runs up the sand with the water.
  float hem = smoothstep(0.06, 0.0, vDepth + (spotNoise(p * 1.7) - 0.5) * 0.05);
  foam = max(foam, lace(p + 11.0, hem * 0.92, near));
  // Out on the open sea a crest turns white now and then.
  float cap = smoothstep(0.8, 0.95, spotNoise(vec2(p.x * 0.5 + uTime * 0.4, p.y * 0.14)));
  foam = max(foam, cap * crest * grown * 0.5 * middle);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 0.97), clamp(foam, 0.0, 1.0) * 0.9);

  float spark = spotNoise(vec2(p.x * 3.1 + uTime * 1.3, p.y * 1.5));
  float blink = spotNoise(p * 0.8 + vec2(uTime * 0.35, -uTime * 0.2));
  float glint = smoothstep(0.78, 0.92, spark) * smoothstep(0.45, 0.75, blink) * (1.0 - foam);
  glitter = vec3(1.0, 0.97, 0.86) * glint * (0.2 * middle + sunStreet(bent, sight) * 1.6);
}
`;
