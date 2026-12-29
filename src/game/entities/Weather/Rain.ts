import {
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector2,
  type Camera,
} from 'three';
import { createRandom } from '../../../utils/createRandom';
import { RAIN_GRID, type RainGround } from './RainGround';

/** Fixes where the drops fall. */
const RAIN_SEED = 29;
/** So many drops at most, so far around the eye, from so high above it, this fast and this long. */
const RAIN = { count: 5200, reach: 12, high: 11, speed: 16, long: 0.55, wide: 0.0062 } as const;
/** The wind blows them aside, so far for each meter that they fall. */
const WIND = new Vector2(0.17, 0.06);
const DROPS = new Color('#D3E2EC');

const VERTEX = /* glsl */ `
attribute vec4 drop;
uniform float uTime;
uniform vec2 uWind;
uniform sampler2D uGround;
varying float vNear;
void main() {
  float down = fract(drop.z + uTime * ${(RAIN.speed / RAIN.high).toFixed(4)} * drop.w) * ${RAIN.high.toFixed(1)};
  vec3 spot = vec3(0.0, cameraPosition.y + ${(RAIN.high * 0.6).toFixed(2)} - down, 0.0);
  // They stay where they are in the world while the eye goes on, and come round again.
  vec2 at = drop.xy + uWind * down - cameraPosition.xz + ${RAIN.reach.toFixed(1)};
  spot.xz = cameraPosition.xz + mod(at, ${(RAIN.reach * 2).toFixed(1)}) - ${RAIN.reach.toFixed(1)};
  float ground = texture2D(uGround, spot.xz / ${(RAIN_GRID.cells * RAIN_GRID.size).toFixed(1)}).r;
  vec3 fall = normalize(vec3(-uWind.x, 1.0, -uWind.y));
  vec3 sight = normalize(cameraPosition - spot);
  vec3 side = normalize(cross(fall, sight));
  vec3 corner = spot + fall * position.y * ${RAIN.long.toFixed(2)} + side * position.x * ${RAIN.wide.toFixed(3)};
  float away = distance(cameraPosition, spot);
  // Right before the eye a drop would be as wide as a post.
  vNear = smoothstep(1.1, 4.2, away) * (1.0 - smoothstep(${(RAIN.reach * 0.62).toFixed(1)}, ${RAIN.reach.toFixed(1)}, away) * 0.75);
  gl_Position = spot.y < ground ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(corner, 1.0);
}`;
const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uShine;
varying float vNear;
void main() {
  gl_FragColor = vec4(uColor * uShine, 0.5 * vNear);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** The rain around whoever looks on, down to the ground or the next roof: one draw call. */
export class Rain {
  readonly object: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly #ground: RainGround;
  readonly #uniforms;

  constructor(ground: RainGround) {
    this.#ground = ground;
    const random = createRandom(RAIN_SEED);
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute(
      'position',
      new Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3),
    );
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    const drops = new Float32Array(RAIN.count * 4);
    for (let index = 0; index < drops.length; index += 4)
      drops.set(
        [random() * RAIN.reach * 2, random() * RAIN.reach * 2, random(), 0.85 + random() * 0.3],
        index,
      );
    geometry.setAttribute('drop', new InstancedBufferAttribute(drops, 4));
    this.#uniforms = {
      uTime: { value: 0 },
      uWind: { value: WIND },
      uGround: { value: ground.texture },
      uColor: { value: DROPS },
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
    this.object.name = 'rain';
    this.object.frustumCulled = false;
    this.object.visible = false;
  }

  /** So hard, from 0 to 1, at a moment of the storm, lit up by so much lightning. */
  show(hard: number, time: number, flash: number, camera: Camera): void {
    this.object.visible = hard > 0;
    if (hard <= 0) return;
    this.#ground.tend(camera.position.x, camera.position.z);
    this.object.geometry.instanceCount = Math.round(RAIN.count * hard);
    this.#uniforms.uTime.value = time;
    this.#uniforms.uShine.value = 0.86 + flash * 0.5;
  }
}
