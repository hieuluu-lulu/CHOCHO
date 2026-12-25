import { MeshLambertMaterial, type IUniform } from 'three';
import { SPOT_NOISE } from '../ground/spotNoise';
import type { RiceUniforms } from '../paddy/riceShader';

/**
 * Bushes make way for whoever wades through them: what is closer than this to them bends aside,
 * and down. For shaders with `uFocus`; `share` is how far up the bush a spot is, from 0 to 1.
 */
export const WADING = /* glsl */ `
vec3 wade(vec3 spot, vec2 focus, float share) {
  vec2 aside = spot.xz - focus;
  float away = length(aside);
  float push = 1.0 - smoothstep(0.2, 0.95, away);
  spot.xz += (away > 0.001 ? aside / away : vec2(1.0, 0.0)) * push * 0.42 * (0.35 + share * 0.65);
  spot.y -= push * 0.2 * share;
  return spot;
}
`;

/**
 * For bushes too many to have leaves of their own, like those on the tea hills: small leaves
 * painted on, young and pale on top, with dark gaps between them. As far as real leaves stand on
 * them, up to `leafy` from the player, they are only the dark heart that shows between those.
 */
export function createBushMaterial(
  { uFocus }: RiceUniforms,
  leafy: IUniform<number>,
): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uFocus, uLeafy: leafy });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSpot;
        varying float vUp;
        varying float vHeart;
        uniform vec2 uFocus;
        uniform float uLeafy;
        ${WADING}`,
      )
      .replace(
        '#include <begin_vertex>',
        `vHeart = step(1.0, uLeafy) *
          (1.0 - smoothstep(uLeafy * 0.76, uLeafy * 0.88, distance(position.xz, uFocus)));
        // Where it has leaves of its own it makes room for them.
        vec3 transformed = position - normal * vec3(0.17, 0.13, 0.17) * vHeart;
        transformed = wade(transformed, uFocus, clamp(normal.y, 0.0, 1.0));
        vSpot = position;
        vUp = normal.y;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSpot;
        varying float vUp;
        varying float vHeart;
        ${SPOT_NOISE}`,
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${LEAVES}`);
  };
  return material;
}

const LEAVES = /* glsl */ `
if (diffuseColor.g > diffuseColor.r) {
  float seen = distance(vSpot, cameraPosition);
  float near = 1.0 - smoothstep(30.0, 85.0, seen);
  vec2 side = vec2(vSpot.x + vSpot.z * 0.7, vSpot.y * 1.7 + vSpot.z * 0.3);
  vec2 on = mix(side, vSpot.xz, step(0.6, vUp));
  float leaves = spotNoise(on * 11.0);
  float sprigs = spotNoise(on * 5.0 + 3.0);
  float broad = spotNoise(vSpot.xz * 0.35);
  vec3 tone = diffuseColor.rgb * (0.88 + broad * 0.28);
  tone *= mix(1.0, 0.5 + leaves * 0.65 + sprigs * 0.4, near);
  // The buds that are picked.
  float young = smoothstep(0.55, 0.8, leaves * 0.6 + sprigs * 0.4) * smoothstep(0.3, 0.9, vUp);
  tone = mix(tone, vec3(0.46, 0.62, 0.14), young * 0.5 * near);
  diffuseColor.rgb = tone * mix(1.0, 0.24, vHeart);
}
`;
