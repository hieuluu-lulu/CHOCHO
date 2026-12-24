import { Color, MeshLambertMaterial } from 'three';
import { PALETTE } from '../../../data/palette';
import { SPOT_NOISE } from './spotNoise';

/** The colour of the grass at a spot: shared by the ground and the blades that stand on it. */
export const GRASS_TONE = /* glsl */ `
${SPOT_NOISE}
uniform vec3 uGrassDark;
uniform vec3 uGrassLight;
uniform vec3 uGrassDry;
vec3 grassTone(vec2 p) {
  float broad = spotNoise(p * 0.11);
  float patchy = spotNoise(p * 0.52 + 7.0);
  vec3 tone = mix(uGrassDark, uGrassLight, clamp(broad * 0.75 + patchy * 0.6 - 0.18, 0.0, 1.0));
  return mix(tone, uGrassDry, smoothstep(0.6, 0.95, spotNoise(p * 0.21 + 31.0)) * 0.42);
}
`;

export const createGrassUniforms = (): Record<string, { value: Color }> => ({
  uGrassDark: { value: new Color(PALETTE.grassDark) },
  uGrassLight: { value: new Color(PALETTE.grassLight) },
  uGrassDry: { value: new Color(PALETTE.grassDry) },
});

/**
 * Paints the ground: grass in drifting tones, and earth wherever feet and wheels have worn it
 * bare, with ruts, pebbles and an edge that the grass creeps over. What is what is told by `lay`,
 * see `Soil`; vertex colours tint it, like the sand round an island.
 */
export function createGroundMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  const uniforms = {
    ...createGrassUniforms(),
    uEarth: { value: new Color(PALETTE.earthPath) },
    uWorn: { value: new Color(PALETTE.earthWorn) },
    uStone: { value: new Color(PALETTE.pebble) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 lay;
        varying vec3 vLay;
        varying vec3 vSpot;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLay = lay;
        vSpot = (modelMatrix * vec4(position, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLay;
        varying vec3 vSpot;
        uniform vec3 uEarth;
        uniform vec3 uWorn;
        uniform vec3 uStone;
        ${GRASS_TONE}
        ${PEBBLES}`,
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${PAINT}`);
  };
  return material;
}

/** Stones strewn over the earth: how much of one lies at a spot, and how bright it is there. */
const PEBBLES = /* glsl */ `
vec2 pebble(vec2 p, float share) {
  vec2 id = floor(p);
  if (spotHash(id + 5.0) > share) return vec2(0.0);
  vec2 at = fract(p) - 0.5 - (vec2(spotHash(id), spotHash(id + 11.0)) - 0.5) * 0.5;
  at.x *= 0.75 + spotHash(id + 23.0) * 0.6;
  float size = 0.12 + spotHash(id + 37.0) * 0.16;
  float inside = 1.0 - smoothstep(size - 0.05, size, length(at));
  // Lit from the south-east, like everything else.
  return vec2(inside, 0.86 + dot(at, vec2(0.7)) * 1.5);
}
`;

const PAINT = /* glsl */ `
{
  vec2 p = vSpot.xz;
  // Fine detail is only for what lies near; farther off it would flicker.
  float near = 1.0 - smoothstep(9.0, 30.0, distance(vSpot, cameraPosition));
  vec3 grass = grassTone(p);
  if (near > 0.0) {
    float blades = spotNoise(vec2(p.x * 26.0 + p.y * 7.0, p.y * 10.0 - p.x * 3.0));
    float tufts = spotNoise(p * 5.5);
    grass *= 1.0 + ((blades - 0.5) * 0.42 + (tufts - 0.5) * 0.3) * near;
  }
  vec3 paint = grass;
  // Meters in from the edge of what is trodden bare.
  float into = vLay.x;
  if (into > -0.8) {
    float ragged = (spotNoise(p * 1.35) - 0.5) * 0.62 + (spotNoise(p * 4.7) - 0.5) * 0.3;
    float broad = spotNoise(p * 0.17 + 3.0);
    float mid = spotNoise(p * 0.9 + 19.0);
    float edge = into + ragged;
    float bare = smoothstep(-0.05, 0.13, edge);
    if (vLay.z > 0.0) {
      // Grass that nobody treads on, between the wheels.
      float tuft = spotNoise(p * 3.1 + 41.0);
      bare *= 1.0 - smoothstep(vLay.z - 0.12, vLay.z + 0.16, into + ragged * 0.55 + tuft * 0.16) * (0.55 + tuft * 0.45);
    }
    if (bare > 0.0) {
      vec3 earth = mix(uEarth, uWorn, clamp(broad * 0.6 + mid * 0.55 - 0.18, 0.0, 1.0));
      // Damp and dark where it is trodden least, dusty and pale along the edges.
      earth *= 0.94 + 0.12 * smoothstep(0.9, 0.1, edge);
      float rut = 0.0;
      if (vLay.y > 0.0) {
        float wander = (spotNoise(p * 0.3 + 57.0) - 0.5) * 0.36;
        float off = into - vLay.y + wander;
        rut = exp(-off * off * 16.0) * (0.55 + mid * 0.45);
        earth *= 1.0 - rut * 0.3;
        // The earth that the wheels have pushed up beside it.
        float rim = abs(off) - 0.36;
        earth *= 1.0 + exp(-rim * rim * 90.0) * 0.12;
      }
      if (near > 0.0) {
        float fine = spotNoise(p * 9.0);
        float grain = spotNoise(p * 31.0);
        vec2 sun = vec2(0.04);
        float relief = spotNoise(p * 2.4) * 0.6 + fine * 0.4;
        float beside = spotNoise((p + sun) * 2.4) * 0.6 + spotNoise((p + sun) * 9.0) * 0.4;
        earth *= 1.0 + ((relief - beside) * 0.85 + (grain - 0.5) * 0.2 + (fine - 0.5) * 0.12) * near;
        // Pebbles lie where no wheel throws them aside.
        float share = mix(0.24, 0.1, clamp(rut + smoothstep(0.2, 0.8, edge) * 0.5, 0.0, 1.0));
        vec2 stone = pebble(p * 6.5, share);
        vec2 grit = pebble(p * 15.0 + 9.0, share * 1.6);
        earth = mix(earth, uStone * stone.y, stone.x * near * 0.85);
        earth = mix(earth, uStone * 0.92 * grit.y, grit.x * near * 0.6);
        // Blades that come up through the earth, thinner the farther in.
        float sprout = spotNoise(p * 7.3 + 71.0) * 0.7 + spotNoise(vec2(p.x * 34.0, p.y * 12.0)) * 0.3;
        earth = mix(earth, grass * 0.95, smoothstep(0.66, 0.74, sprout - max(edge, 0.0) * 0.32) * near);
      }
      // Under the first blades the earth is dark.
      vec3 fringe = mix(grass * 0.74, earth * 0.8, 0.5);
      paint = mix(grass, mix(fringe, earth, smoothstep(0.0, 0.22, edge)), bare);
    }
  }
  diffuseColor.rgb *= paint;
}
`;
