import { MeshLambertMaterial } from 'three';
import { SPOT_NOISE } from '../ground/spotNoise';

/**
 * For bushes too many to have leaves of their own, like the rows on the tea hills: small leaves
 * painted on, young and pale on top, with dark gaps between them. What is redder than it is green
 * is the earth that they stand in.
 */
export function createBushMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpot;\nvarying vec3 vUp;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSpot = (modelMatrix * vec4(position, 1.0)).xyz;
        vUp = mat3(modelMatrix) * normal;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vSpot;\nvarying vec3 vUp;\n${SPOT_NOISE}`,
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${LEAVES}`);
  };
  return material;
}

const LEAVES = /* glsl */ `
if (diffuseColor.r > diffuseColor.g) {
  // The earth between the rows: clods, and leaves that have fallen.
  float clods = spotNoise(vSpot.xz * 9.0);
  float damp = spotNoise(vSpot.xz * 1.3);
  diffuseColor.rgb *= 0.72 + clods * 0.3 + damp * 0.25;
} else {
  float near = 1.0 - smoothstep(18.0, 55.0, distance(vSpot, cameraPosition));
  vec2 side = vec2(vSpot.x + vSpot.z * 0.7, vSpot.y * 1.6 + vSpot.z * 0.3);
  float leaves = spotNoise(mix(side, vSpot.xz, step(0.6, vUp.y)) * 13.0);
  float sprigs = spotNoise(vSpot.xz * 3.7 + vSpot.y * 2.0);
  float broad = spotNoise(vSpot.xz * 0.6);
  vec3 tone = diffuseColor.rgb * (0.86 + broad * 0.35);
  tone *= mix(1.0, 0.55 + leaves * 0.75 + sprigs * 0.25, near);
  // The buds that are picked.
  float young = smoothstep(0.62, 0.82, leaves * 0.6 + sprigs * 0.4) * smoothstep(0.5, 0.9, vUp.y);
  diffuseColor.rgb = mix(tone, vec3(0.36, 0.5, 0.12), young * 0.55 * near);
}
`;
