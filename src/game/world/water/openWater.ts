import { Color, type IUniform } from 'three';
import { PALETTE } from '../../../data/palette';
import { colorAt, daytimeColors } from '../daytime';
import { SPOT_NOISE } from '../ground/spotNoise';
import { overcast, STORM_COLORS } from '../weather/weather';

const HIGH = daytimeColors(PALETTE.skyHigh, PALETTE.duskHigh, PALETTE.nightHigh);
const LOW = daytimeColors(PALETTE.skyHorizon, PALETTE.duskHorizon, PALETTE.nightHorizon);

const STORM_HIGH = new Color(STORM_COLORS.zenith);
const STORM_LOW = new Color(STORM_COLORS.horizon);

/**
 * The two colours of the sky that lie in open water, from late morning, 0, to night, 2, and under
 * so many dark clouds, from 0 to 1.
 */
export interface MirroredSky {
  readonly uniforms: {
    readonly uSkyLow: IUniform<Color>;
    readonly uSkyHigh: IUniform<Color>;
  };
  readonly setDusk: (dusk: number, gloom?: number) => void;
}

export function mirrorSky(): MirroredSky {
  const [low, high] = [new Color(), new Color()];
  const setDusk = (dusk: number, gloom = 0): void => {
    const storm = overcast(gloom, dusk);
    colorAt(high, HIGH, dusk).lerp(STORM_HIGH, storm);
    // As pale as the horizon itself, it would look like banks of sand.
    colorAt(low, LOW, dusk).lerp(STORM_LOW, storm).lerp(high, 0.3);
  };
  setDusk(0);
  return { uniforms: { uSkyLow: { value: low }, uSkyHigh: { value: high } }, setDusk };
}

/**
 * What river and sea have in common: waves out of smooth noise, the sky that lies in them, and the
 * light that jumps from crest to crest.
 */
export const OPEN_WATER = /* glsl */ `
uniform vec3 uSkyLow;
uniform vec3 uSkyHigh;
${SPOT_NOISE}
/** Smooth noise with its slope: height, and how it rises towards +X and +Z. */
vec3 waveNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = spotHash(i);
  float b = spotHash(i + vec2(1.0, 0.0));
  float c = spotHash(i + vec2(0.0, 1.0));
  float d = spotHash(i + vec2(1.0, 1.0));
  float k = a - b - c + d;
  return vec3(
    a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y,
    du * (vec2(b - a, c - a) + k * u.yx)
  );
}
/** Water with the sky in it: pale near the horizon, blue from above. */
vec3 mirrored(vec3 water, vec3 bent, vec3 sight) {
  float facing = clamp(dot(bent, sight), 0.0, 1.0);
  float mirror = 0.05 + 0.95 * pow(1.0 - facing, 4.0);
  vec3 sky = mix(uSkyLow, uSkyHigh, smoothstep(0.02, 0.42, reflect(-sight, bent).y));
  // The far haze of the horizon would wash the water out: it keeps some of its own colour.
  return mix(water, sky * 0.62, clamp(mirror, 0.0, 0.62));
}
/** How much of the sun's light a crest throws back: a street of it leads to the sun. */
float sunStreet(vec3 bent, vec3 sight) {
  vec3 seen = reflect(-sight, bent);
  vec3 sun = normalize(vec3(12.0, 20.0, 12.0));
  return pow(max(dot(normalize(vec3(seen.x, seen.y * 0.7, seen.z)), sun), 0.0), 22.0);
}
`;
