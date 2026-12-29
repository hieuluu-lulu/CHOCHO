import {
  Color,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
} from 'three';
import { createRandom } from '../../../utils/createRandom';
import { RAIN_GRID, type RainGround } from './RainGround';

const SPLASH_SEED = 31;
/** So many at once at most, this far around the eye; each is there for so long, and so large. */
const SPLASHES = { count: 900, reach: 9, lasts: 0.3, wide: 0.075, high: 0.075 } as const;
/** Just over the ground, so that the two do not fight for the same pixels. */
const LIFT = 0.025;
const WATER = new Color('#E3EEF4');

const VERTEX = /* glsl */ `
attribute vec3 seat;
attribute float upright;
uniform float uTime;
uniform sampler2D uGround;
varying vec2 vAt;
varying float vAge;
varying float vUp;
varying float vNear;
void main() {
  float beat = uTime / ${SPLASHES.lasts.toFixed(2)} + seat.z * 7.0;
  // Each one comes down somewhere else than the last.
  vec2 at = fract(seat.xy + floor(beat) * vec2(0.7548777, 0.5698403)) * ${(SPLASHES.reach * 2).toFixed(1)};
  vAge = fract(beat);
  vec3 spot = vec3(0.0);
  spot.xz = cameraPosition.xz + mod(at - cameraPosition.xz + ${SPLASHES.reach.toFixed(1)}, ${(SPLASHES.reach * 2).toFixed(1)}) - ${SPLASHES.reach.toFixed(1)};
  spot.y = texture2D(uGround, spot.xz / ${(RAIN_GRID.cells * RAIN_GRID.size).toFixed(1)}).r + ${LIFT.toFixed(3)};
  vAt = position.xy;
  vUp = upright;
  float wide = ${SPLASHES.wide.toFixed(2)};
  vec3 flat_ = vec3(position.x * wide, 0.0, position.y * wide);
  vec2 aside = normalize(cameraPosition.xz - spot.xz);
  vec3 tall = vec3(aside.y * position.x * wide, (position.y * 0.5 + 0.5) * ${SPLASHES.high.toFixed(2)}, -aside.x * position.x * wide);
  float away = distance(cameraPosition, spot);
  vNear = 1.0 - smoothstep(${(SPLASHES.reach * 0.6).toFixed(1)}, ${SPLASHES.reach.toFixed(1)}, away);
  gl_Position = spot.y > 1000.0 || vNear <= 0.0
    ? vec4(2.0, 2.0, 2.0, 1.0)
    : projectionMatrix * viewMatrix * vec4(spot + mix(flat_, tall, upright), 1.0);
}`;
const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uShine;
varying vec2 vAt;
varying float vAge;
varying float vUp;
varying float vNear;
void main() {
  float mark;
  if (vUp < 0.5) {
    // A ring that runs outwards.
    float edge = abs(length(vAt) - (0.15 + vAge * 0.8));
    mark = (1.0 - smoothstep(0.03, 0.15, edge)) * 0.5;
  } else {
    // Three drops that jump out of it and fall back.
    float high = 4.0 * vAge * (1.0 - vAge);
    vec2 at = vec2(vAt.x, vAt.y * 0.5 + 0.5);
    float drops = min(distance(at, vec2(0.0, high * 0.95)), min(
      distance(at, vec2(vAge * 0.75, high * 0.62)),
      distance(at, vec2(-vAge * 0.66, high * 0.7))
    ));
    mark = (1.0 - smoothstep(0.07, 0.16, drops)) * 0.85;
  }
  float alpha = mark * (1.0 - vAge * vAge) * vNear;
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(uColor * uShine, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Where the drops hit the ground, a roof or water it splashes: one draw call. */
export class Splashes {
  readonly object: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly #uniforms;

  constructor(ground: RainGround) {
    const random = createRandom(SPLASH_SEED);
    const geometry = new InstancedBufferGeometry();
    const corners = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
    geometry.setAttribute('position', new Float32BufferAttribute([...corners, ...corners], 3));
    geometry.setAttribute('upright', new Float32BufferAttribute([0, 0, 0, 0, 1, 1, 1, 1], 1));
    geometry.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7]);
    const seats = Float32Array.from({ length: SPLASHES.count * 3 }, random);
    geometry.setAttribute('seat', new InstancedBufferAttribute(seats, 3));
    this.#uniforms = {
      uTime: { value: 0 },
      uGround: { value: ground.texture },
      uColor: { value: WATER },
      uShine: { value: 1 },
    };
    this.object = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms: this.#uniforms,
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.object.name = 'rain-splashes';
    this.object.frustumCulled = false;
    this.object.visible = false;
  }

  show(hard: number, time: number, flash: number): void {
    this.object.visible = hard > 0;
    if (hard <= 0) return;
    this.object.geometry.instanceCount = Math.round(SPLASHES.count * hard);
    this.#uniforms.uTime.value = time;
    this.#uniforms.uShine.value = 0.8 + flash * 0.5;
  }
}
