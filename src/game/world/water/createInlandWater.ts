import { Color, Group, Mesh, MeshLambertMaterial, type IUniform } from 'three';
import { PALETTE } from '../../../data/palette';
import { nightfall } from '../daytime';
import { mirrorSky, OPEN_WATER } from './openWater';
import { layWater, type InlandWater } from './waterSheet';

export interface InlandWaters {
  readonly object: Group;
  /** Colours what of the sky lies in them, for a time of the day and so many dark clouds. */
  setDusk(dusk: number, gloom?: number): void;
}

/**
 * Canals, ditches, ponds and lakes. A canal runs: long streaks and small waves go down it, quicker
 * in the middle than along the banks, and take leaves with them. A pond lies still until a breath of
 * wind wrinkles it. Both have an edge of mud that no spade has cut straight, duckweed in the quiet
 * corners, the bank dark in the water beside it, and the sky in the rest.
 */
export function createInlandWater(
  waters: readonly InlandWater[],
  clock: IUniform<number>,
  isOpen?: (x: number, z: number) => boolean,
): InlandWaters {
  const sky = mirrorSky();
  const uniforms = {
    uTime: clock,
    uDeep: { value: new Color(PALETTE.canalDeep) },
    uShallow: { value: new Color(PALETTE.canalShallow) },
    uMud: { value: new Color(PALETTE.soil) },
    uGrass: { value: new Color(PALETTE.grassDark) },
    uWeed: { value: new Color(PALETTE.duckweed) },
    uGlow: { value: 0 },
    ...sky.uniforms,
  };
  const material = new MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 stream;\nvarying vec3 vSpot;\nvarying vec4 vStream;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSpot = (modelMatrix * vec4(position, 1.0)).xyz;
        vStream = stream;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${STREAMS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${PAINT}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glitter;');
  };
  const object = new Group();
  object.name = 'inland-water';
  for (const water of waters) {
    const mesh = new Mesh(layWater(water, waters, isOpen), material);
    mesh.name = `water-${water.id}`;
    mesh.receiveShadow = true;
    object.add(mesh);
  }
  return {
    object,
    setDusk(dusk, gloom = 0) {
      sky.setDusk(dusk, gloom);
      // The gold of the evening goes again as night falls.
      uniforms.uGlow.value = (dusk - 2 * nightfall(dusk)) * (1 - gloom);
    },
  };
}

const STREAMS = /* glsl */ `
varying vec3 vSpot;
/** Which way it runs and how fast, how far it is to the bank, and what that is, see WaterEdge. */
varying vec4 vStream;
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uMud;
uniform vec3 uGrass;
uniform vec3 uWeed;
uniform float uGlow;
${OPEN_WATER}
/** Waves of one size, across and along the stream, that have gone so far down it. */
vec3 runs(vec2 q, vec2 size, float gone) {
  vec3 wave = waveNoise(vec2(q.x, q.y - gone) * size);
  return vec3(wave.x, wave.yz * size);
}
`;

const PAINT = /* glsl */ `
vec3 glitter = vec3(0.0);
{
  vec2 p = vSpot.xz;
  float pace = length(vStream.xy);
  bool still = pace < 0.01;
  vec2 dir = still ? vec2(0.83, 0.56) : vStream.xy / pace;
  vec2 side = vec2(-dir.y, dir.x);
  float shore = vStream.z;
  bool mud = vStream.w < 0.5;
  bool brick = !mud && vStream.w < 1.5;
  vec3 sight = cameraPosition - vSpot;
  float away = length(sight);
  sight /= away;
  float near = 1.0 - smoothstep(9.0, 30.0, away);
  float middle = 1.0 - smoothstep(28.0, 90.0, away);

  // The edge: here the bank has slipped in, there the water has eaten into it.
  float ragged = (spotNoise(p * 1.3) - 0.5) * 0.42 + (spotNoise(p * 4.7) - 0.5) * 0.16;
  float inside = brick ? shore + 0.3 : mud ? shore - 0.24 - ragged : shore + 0.06 - ragged * 0.12;
  if (mud && inside < 0.0) discard;
  inside = max(inside, 0.0);

  // Along the stream and across it, with a slight bend of its own.
  vec2 q = vec2(dot(p, side), dot(p, dir));
  q.x += sin(q.y * 0.45) * 0.16 + sin(q.y * 1.3 + 2.0) * 0.05;
  vec2 slope;
  float light;
  if (still) {
    // Breaths of wind wander over it; between them it is as smooth as a mirror.
    float breath = smoothstep(0.35, 0.75, spotNoise(p * 0.085 - dir * uTime * 0.09));
    vec3 swell = runs(q, vec2(0.34, 0.6), uTime * 0.3);
    vec3 chop = runs(q + 40.0, vec2(1.1, 2.3), uTime * 0.42);
    vec3 fine = near > 0.0 ? runs(q + 90.0, vec2(3.4, 7.0), uTime * 0.5) : vec3(0.5, 0.0, 0.0);
    slope = swell.yz * 0.1 + chop.yz * (0.012 + 0.05 * breath) * (0.3 + 0.7 * middle) + fine.yz * 0.018 * breath * near;
    light = (swell.x - 0.5) * 0.12 + (chop.x - 0.5) * (0.05 + 0.2 * breath);
  } else {
    // Quick in the middle, slow along the banks, where it drags.
    float quick = smoothstep(0.25, 1.1, shore);
    float gone = uTime * pace;
    vec3 streak = mix(runs(q + 20.0, vec2(3.0, 0.5), gone * 0.45), runs(q, vec2(2.4, 0.42), gone), quick);
    vec3 chop = mix(runs(q + 60.0, vec2(2.6, 1.9), gone * 0.55), runs(q + 40.0, vec2(1.7, 1.5), gone * 1.35), quick);
    vec3 fine = near > 0.0 ? runs(q + 90.0, vec2(5.2, 4.2), gone * 1.7) : vec3(0.5, 0.0, 0.0);
    slope = streak.yz * 0.075 + chop.yz * (0.03 + 0.05 * middle) + fine.yz * 0.02 * near;
    light = (streak.x - 0.5) * 0.3 + (chop.x - 0.5) * 0.24 * (0.3 + 0.7 * middle);
  }
  slope = side * slope.x + dir * slope.y;
  vec3 bent = normalize(vec3(-slope.x, 1.0, -slope.y));

  float depth = smoothstep(0.0, still ? 6.0 : 1.5, inside);
  // Clouds of silt go along with it.
  vec2 cloud = p * 0.32 - vStream.xy * uTime * 0.26;
  float silt = spotNoise(cloud) * 0.65 + spotNoise(cloud * 2.7) * 0.35;
  vec3 water = mix(uShallow, uDeep, depth * (0.74 + silt * 0.34));
  water *= (1.0 + light) * (1.0 - 0.45 * uGlow);
  // Through the last bit of it one sees the mud.
  water = mix(uMud * 0.86, water, smoothstep(0.02, 0.42, inside));
  vec3 color = mirrored(water, bent, sight);
  // Beside the bank not the sky lies in it, but grass and trees.
  float graze = pow(1.0 - clamp(sight.y, 0.0, 1.0), 1.5);
  float lee = 1.0 - smoothstep(0.1, still ? 3.4 : 1.7, shore + (light + slope.x) * 1.4);
  color = mix(color, uDeep * vec3(0.5, 0.62, 0.46), lee * graze * (brick ? 0.31 : 0.62));

  // The bank runs out into it: grass first, then wet mud, here a hand wide and there hardly at all.
  // Now and then the water licks at it, and for a moment that is a bright line.
  if (!brick) {
    float wet = 0.07 + 0.3 * smoothstep(0.35, 0.8, spotNoise(p * 0.7 + 11.0));
    vec3 bank = mud ? mix(uGrass * 0.8, uMud * 1.08, smoothstep(0.0, 0.05 + wet * 0.3, inside + ragged * 0.08)) : uMud;
    color = mix(bank, color, smoothstep(wet * 0.25, wet, inside + light * 0.05));
    float lap = wet * 0.85 + 0.04 * sin(uTime * 1.1 + q.y * 1.6) + light * 0.1;
    float licks = smoothstep(0.55, 0.8, spotNoise(vec2(q.y * 0.9 - uTime * (0.12 + pace * 0.5), 3.0)));
    float line = smoothstep(0.05, 0.0, abs(inside - lap)) * licks * middle;
    color = mix(color, vec3(0.78, 0.86, 0.8), line * 0.3);
  }

  // Duckweed gathers where nothing drives it away.
  vec2 raft = p - vStream.xy * uTime * 0.12;
  float quiet = 1.0 - smoothstep(0.15, still ? 2.4 : 0.95, inside + (spotNoise(raft * 1.9) - 0.5) * 0.9);
  float weed = quiet * smoothstep(0.52, 0.66, spotNoise(raft * 0.36 + 7.0));
  if (weed > 0.02) {
    vec2 cell = raft * 13.0;
    vec2 id = floor(cell);
    vec2 at = fract(cell) - 0.5 - (vec2(spotHash(id), spotHash(id + 31.0)) - 0.5) * 0.4;
    float leaf = step(1.0 - weed * 0.95, spotHash(id + 5.0)) * smoothstep(0.46, 0.34, length(at));
    float blur = smoothstep(0.5, 1.6, fwidth(cell.x) + fwidth(cell.y));
    leaf = mix(leaf, weed * 0.6, blur);
    color = mix(color, uWeed * (0.72 + 0.4 * spotHash(id + 11.0)), leaf);
  }

  // Leaves and bits of straw that drift by, which tell how fast it runs.
  if (!still && near > 0.0) {
    vec2 drift = vec2(q.x * 1.5, (q.y - uTime * pace) * 0.62);
    vec2 id = floor(drift);
    float turn = spotHash(id + 3.0) * 6.28 + uTime * 0.25;
    vec2 at = (fract(drift) - 0.5 - (vec2(spotHash(id + 7.0), spotHash(id + 13.0)) - 0.5) * 0.6) / vec2(1.5, 0.62);
    at = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * at;
    float leaf = step(0.8, spotHash(id)) * smoothstep(1.0, 0.7, length(at / vec2(0.095, 0.034)));
    color = mix(color, mix(vec3(0.62, 0.55, 0.24), vec3(0.42, 0.5, 0.18), spotHash(id + 17.0)), leaf * near * smoothstep(0.15, 0.3, inside));
  }
  diffuseColor.rgb = color;

  float street = sunStreet(bent, sight);
  float spark = runs(q + 17.0, still ? vec2(2.4, 6.4) : vec2(4.4, 2.6), uTime * (still ? 0.4 : pace * 1.5)).x;
  // From close by it falls apart into small sparks.
  float crisp = near > 0.0 ? smoothstep(0.56, 0.8, runs(q + 29.0, still ? vec2(6.0, 15.0) : vec2(12.0, 7.0), uTime * (still ? 0.5 : pace * 1.8)).x) : 1.0;
  float blink = spotNoise(p * 0.9 + vec2(uTime * 0.35, -uTime * 0.2));
  float glint = smoothstep(0.74, 0.88, spark) * mix(1.0, crisp, near) * smoothstep(0.45, 0.75, blink) * smoothstep(0.1, 0.5, inside);
  // In the evening the light is on the sky, not on the water: what lies in it glows by itself.
  vec3 above = mix(uSkyLow, uSkyHigh, smoothstep(0.02, 0.42, reflect(-sight, bent).y));
  float mirror = pow(1.0 - clamp(dot(bent, sight), 0.0, 1.0), 2.2) * smoothstep(0.05, 0.5, inside);
  glitter = above * (0.16 + mirror) * uGlow * 0.72 * (1.0 - lee * 0.5) * smoothstep(0.0, 0.4, inside);
  glitter += vec3(1.0, 0.97, 0.86) * glint * (0.1 * middle + street * 1.2);
}
`;
