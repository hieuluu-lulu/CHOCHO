/** Chance and smooth noise over the ground, for every shader that paints or plants it. */
export const SPOT_NOISE = /* glsl */ `
float spotHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float spotNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(spotHash(i), spotHash(i + vec2(1.0, 0.0)), f.x),
    mix(spotHash(i + vec2(0.0, 1.0)), spotHash(i + vec2(1.0, 1.0)), f.x),
    f.y);
}
`;
