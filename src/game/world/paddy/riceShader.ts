import { Vector2, type IUniform } from 'three';
import { createBreeze } from '../foliage/sheetMaterial';
import { SPOT_NOISE } from '../ground/spotNoise';

/** What the rice near the player and the fields far off share: the wind, and who wades there. */
export interface RiceUniforms extends Record<string, IUniform> {
  readonly uTime: IUniform<number>;
  readonly uGale: IUniform<number>;
  /** Where the player is on the ground. */
  readonly uFocus: IUniform<Vector2>;
  /** Up to here round the player every clump is drawn by itself. */
  readonly uNear: IUniform<number>;
}

export function createRiceUniforms(): RiceUniforms {
  return {
    ...createBreeze(),
    uFocus: { value: new Vector2() },
    uNear: { value: 20 },
  };
}

/** The gusts that run across the fields as waves; made of the noise of `SPOT_NOISE`. */
export const RICE_GUSTS = /* glsl */ `
uniform float uTime;
/** How hard the wind blows at a spot, from 0 to 1. */
float riceGust(vec2 p) {
  vec2 drift = vec2(0.62, 0.36) * uTime;
  float broad = spotNoise(p * 0.13 - drift * 0.42);
  float fine = spotNoise(p * vec2(0.5, 0.34) - drift * 1.3);
  return smoothstep(0.38, 0.86, broad * 0.7 + fine * 0.42);
}
`;

/** All that the shaders of the rice have in common. */
export const RICE_NOISE = /* glsl */ `
${SPOT_NOISE}
uniform vec2 uFocus;
uniform float uNear;
${RICE_GUSTS}
`;
