import { MeshLambertMaterial, ShaderChunk, type WebGLProgramParametersWithUniforms } from 'three';
import { SPOT_NOISE } from '../../world/ground/spotNoise';

/**
 * What animals are covered with, painted on: feathers that lie in rows over one another, or short
 * hair. `cover` tells which, see `COVER`; feathers are counted off by the texture coordinates.
 */
export function createPeltMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = wearPelt;
  return material;
}

/** Paints it on, whatever way a material is lit. */
export function wearPelt(shader: WebGLProgramParametersWithUniforms): void {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
        attribute float cover;
        varying float vCover;
        varying vec2 vRow;
        varying vec3 vHere;`,
    )
    .replace(
      '#include <color_vertex>',
      // The coat does not dye beaks, legs and eyes.
      ShaderChunk.color_vertex.replace(
        'instanceColor.rgb',
        'mix(vec3(1.0), instanceColor.rgb, step(0.25, cover))',
      ),
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
        vCover = cover;
        vRow = uv;
        vHere = position;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
        varying float vCover;
        varying vec2 vRow;
        varying vec3 vHere;
        ${SPOT_NOISE}`,
    )
    .replace('#include <color_fragment>', `#include <color_fragment>\n${PELT}`);
}

const PELT = /* glsl */ `
if (vCover > 1.5) {
  // Hair lies along the body, thin enough to let the hide shine through.
  float fine = 1.0 - smoothstep(0.004, 0.016, fwidth(vHere.y) + fwidth(vHere.z));
  float hair = spotNoise(vec2(vHere.y * 70.0 + vHere.x * 30.0, vHere.z * 14.0));
  float mud = spotNoise(vHere.zy * 4.2 + vHere.x * 2.0);
  diffuseColor.rgb *= 0.9 + mud * 0.2 + (hair - 0.5) * 0.26 * fine;
} else if (vCover > 0.75) {
  vec2 row = vRow;
  row.x += step(1.0, mod(row.y, 2.0)) * 0.5;
  // Each feather is a scale with its rounded tip over the root of the next one.
  vec2 at = vec2(fract(row.x) - 0.5, 1.0 - fract(row.y));
  float scale = length(vec2(at.x * 1.25, at.y * 0.9));
  float tip = smoothstep(0.6, 0.95, scale) * 0.17 - smoothstep(0.3, 0.6, scale) * 0.06;
  float quill = (1.0 - smoothstep(0.0, 0.07, abs(at.x))) * 0.035;
  float blur = 1.0 - smoothstep(0.25, 0.8, fwidth(vRow.y) + fwidth(vRow.x));
  diffuseColor.rgb *= 1.0 - (tip + quill) * blur;
}
`;
