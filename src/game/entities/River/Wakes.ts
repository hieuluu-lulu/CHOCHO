import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Mesh,
  MeshLambertMaterial,
  type Camera,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { SPOT_NOISE } from '../../world/ground/spotNoise';

/** Something that ploughs through the water: where its bow is now, and how fast it goes there. */
export interface Plough {
  x: number;
  z: number;
  /** Meters per second; what lies still leaves no trace. */
  speed: number;
  /** Half the width of the hull. */
  readonly beam: number;
}

/** A trace is so many places long, one every so many seconds: this is how long it lasts. */
const PLACES = 34;
const EVERY = 0.2;
const LIFE = (PLACES - 2) * EVERY;
/** For every meter that the boat goes on, the waves at its bow run out so far to either side. */
const SPREAD = 0.34;
/** Just over the water, and clear of what is painted on it. */
const LEVEL = 0.052;
/** Slower than this there is nothing to be seen; at this speed the waves are as high as they get. */
const CALM = 0.35;
const BRISK = 2.6;
const FAR = 85;

interface Trace {
  /** Newest first: where the bow was, how fast it went, and when; seconds of simulation. */
  readonly x: Float32Array;
  readonly z: Float32Array;
  readonly speed: Float32Array;
  readonly born: Float64Array;
  /** Meters that it had gone by then. */
  readonly gone: Float32Array;
  count: number;
}

/**
 * The waves that boats leave behind them: from the bow a crest runs out to either side, between
 * them lie the ripples of the wash, and behind the stern the water is churned up. Each boat draws
 * a ribbon along the way it has come, which widens and dies away; all of them are one draw call.
 */
export class Wakes {
  readonly object: Mesh<BufferGeometry, MeshLambertMaterial>;
  readonly #traces: readonly Trace[];
  readonly #positions: BufferAttribute;
  /** What the shader wants to know: age from 0 to 1, height of the waves, meters gone, half width. */
  readonly #states: BufferAttribute;
  readonly #uniforms = { uTime: { value: 0 } };

  constructor(count: number) {
    this.#traces = Array.from({ length: count }, () => ({
      x: new Float32Array(PLACES),
      z: new Float32Array(PLACES),
      speed: new Float32Array(PLACES),
      born: new Float64Array(PLACES),
      gone: new Float32Array(PLACES),
      count: 0,
    }));
    const corners = count * PLACES * 2;
    this.#positions = new BufferAttribute(new Float32Array(corners * 3), 3);
    this.#states = new BufferAttribute(new Float32Array(corners * 4), 4);
    const [sides, up] = [new Float32Array(corners), new Float32Array(corners * 3)];
    for (let corner = 0; corner < corners; corner += 1) {
      sides[corner] = corner % 2 === 0 ? -1 : 1;
      up[corner * 3 + 1] = 1;
    }
    const triangles: number[] = [];
    for (let trace = 0; trace < count; trace += 1)
      for (let place = 0; place < PLACES - 1; place += 1) {
        const at = (trace * PLACES + place) * 2;
        triangles.push(at, at + 2, at + 1, at + 1, at + 2, at + 3);
      }
    const geometry = new BufferGeometry();
    for (const attribute of [this.#positions, this.#states]) attribute.setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', this.#positions);
    geometry.setAttribute('normal', new BufferAttribute(up, 3));
    geometry.setAttribute('side', new BufferAttribute(sides, 1));
    geometry.setAttribute('state', this.#states);
    geometry.setIndex(triangles);
    this.object = new Mesh(geometry, createWakeMaterial(this.#uniforms));
    this.object.name = 'wakes';
    this.object.frustumCulled = false;
  }

  /** Draws them for a point in simulation time; `ploughs` are always the same, in one order. */
  update(ploughs: readonly Plough[], time: number, camera: Camera): void {
    this.#uniforms.uTime.value = time;
    let shown = 0;
    ploughs.forEach((plough, index) => {
      const trace = this.#traces[index];
      if (!trace) return;
      follow(trace, plough, time);
      const away = Math.hypot(plough.x - camera.position.x, plough.z - camera.position.z);
      if (away < FAR && this.#lay(trace, plough, index, time)) shown += 1;
      else this.#flatten(index);
    });
    this.object.visible = shown > 0;
    if (shown === 0) return;
    this.#positions.needsUpdate = true;
    this.#states.needsUpdate = true;
  }

  /** Lays the ribbon along the way a boat has come. Returns whether there is any of it to see. */
  #lay(trace: Trace, { beam }: Plough, index: number, time: number): boolean {
    let seen = false;
    for (let place = 0; place < PLACES; place += 1) {
      const at = Math.min(place, trace.count - 1);
      const [x, z] = [trace.x[at] ?? 0, trace.z[at] ?? 0];
      // Across the way it goes here, taken from the places before and behind.
      const [front, back] = [Math.max(at - 1, 0), Math.min(at + 1, trace.count - 1)];
      const dx = (trace.x[front] ?? 0) - (trace.x[back] ?? 0);
      const dz = (trace.z[front] ?? 0) - (trace.z[back] ?? 0);
      const length = Math.hypot(dx, dz);
      const [ahead, aside] = length > 1e-4 ? [dx / length, dz / length] : [0, 0];
      const age = Math.max(time - (trace.born[at] ?? 0), 0);
      const speed = trace.speed[at] ?? 0;
      // It begins as sharp as the bow that cuts it.
      const half =
        0.03 + Math.min(age * 2.5, 1) * beam * 0.35 + age * Math.max(speed, 0.7) * SPREAD;
      // The very end of it is nothing.
      const ends = place > at || place === PLACES - 1;
      const height = ends ? 0 : Math.min(Math.max((speed - CALM) / (BRISK - CALM), 0), 1.25);
      seen ||= height > 0 && age < LIFE;
      for (const side of [0, 1]) {
        const corner = (index * PLACES + place) * 2 + side;
        const out = (side === 0 ? -1 : 1) * half;
        this.#positions.setXYZ(corner, x - aside * out, LEVEL, z + ahead * out);
        this.#states.setXYZW(corner, Math.min(age / LIFE, 1), height, trace.gone[at] ?? 0, half);
      }
    }
    return seen;
  }

  #flatten(index: number): void {
    for (let corner = index * PLACES * 2; corner < (index + 1) * PLACES * 2; corner += 1) {
      this.#positions.setXYZ(corner, 0, -5, 0);
      this.#states.setXYZW(corner, 1, 0, 0, 1);
    }
  }
}

/** The first place of a trace goes along with the bow; every so often it stays where it is. */
function follow(trace: Trace, { x, z, speed }: Plough, time: number): void {
  const { count } = trace;
  const jumped = count > 0 && Math.hypot(x - (trace.x[0] ?? 0), z - (trace.z[0] ?? 0)) > 6;
  // Put somewhere else, or time has been turned back: a new trace.
  if (count === 0 || jumped || time < (trace.born[0] ?? 0)) {
    trace.count = 1;
    trace.gone[0] = 0;
  } else {
    const step = Math.hypot(x - (trace.x[0] ?? 0), z - (trace.z[0] ?? 0));
    const gone = (trace.gone[0] ?? 0) + step;
    if (count === 1 || time - (trace.born[1] ?? 0) >= EVERY) {
      for (const row of [trace.x, trace.z, trace.speed, trace.gone]) row.copyWithin(1, 0);
      trace.born.copyWithin(1, 0);
      trace.count = Math.min(count + 1, PLACES);
    }
    trace.gone[0] = gone;
  }
  trace.x[0] = x;
  trace.z[0] = z;
  trace.speed[0] = speed;
  trace.born[0] = time;
}

function createWakeMaterial(uniforms: { uTime: { value: number } }): MeshLambertMaterial {
  const material = new MeshLambertMaterial({
    color: PALETTE.white,
    transparent: true,
    depthWrite: false,
    // It lies on the water: from afar the two are too close to tell apart.
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float side;
        attribute vec4 state;
        varying float vSide;
        varying vec4 vState;
        varying vec2 vWater;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSide = side * state.w;
        vState = state;
        vWater = position.xz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying float vSide;
        varying vec4 vState;
        varying vec2 vWater;
        ${SPOT_NOISE}`,
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${PAINT}`);
  };
  return material;
}

/**
 * `off` is how far a spot lies from the middle, in meters, and `edge` how far from the crest. A
 * crest is light on the side of the sky and dark in its lee, which is what makes it look high.
 */
const PAINT = /* glsl */ `
{
  float half_ = max(vState.w, 0.05);
  float off = abs(vSide);
  float share = off / half_;
  float age = vState.x;
  float height = vState.y;
  float lasting = pow(1.0 - age, 1.35);
  float rough = spotNoise(vWater * 2.3 + uTime * 0.4);
  float fine = spotNoise(vWater * 7.0 - uTime * 0.7);
  // The crests that run out from the bow: three behind one another, each lower than the last.
  float crest = 0.0;
  float lee = 0.0;
  float width = 0.075 + 0.05 * age;
  for (int i = 0; i < 3; i++) {
    float at = 0.9 - float(i) * 0.24 + (rough - 0.5) * 0.09;
    float d = (share - at) / width;
    float low = 1.0 - float(i) * 0.3;
    crest += exp(-d * d) * low;
    float s = d + 1.7;
    lee += exp(-s * s) * low;
  }
  // The ripples between them, bent like bows, one after another.
  float bow = vState.z * 3.6 + share * share * 4.2;
  float swell = sin(bow + (rough - 0.5) * 1.6);
  float inside = smoothstep(0.92, 0.55, share);
  crest += smoothstep(0.35, 1.0, swell) * inside * 0.42;
  lee += smoothstep(0.35, 1.0, -swell) * inside * 0.5;
  // Churned up right behind the hull.
  float churn = exp(-off * off * 3.4) * smoothstep(0.5, 0.05, age) * smoothstep(0.3, 0.8, fine * 0.6 + rough * 0.6);
  float light = clamp(crest * (0.62 + fine * 0.5) + churn, 0.0, 1.0);
  float dark = clamp(lee * 0.55, 0.0, 1.0) * (1.0 - light);
  diffuseColor.rgb = mix(vec3(0.13, 0.27, 0.27), vec3(0.86, 0.95, 0.93), light / max(light + dark, 0.001));
  diffuseColor.a = clamp(light * 0.8 + dark * 0.5, 0.0, 0.85) * lasting * min(height, 1.0) * smoothstep(1.06, 0.98, share) * smoothstep(0.0, 0.045, age);
}
`;
