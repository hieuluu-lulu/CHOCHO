import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Vector3,
  CylinderGeometry,
  type Camera,
} from 'three';
import { SHOWER_CONFIG as CONFIG } from '../../data/chances';
import { DustPuffs } from '../../game/entities/Effects/DustPuffs';
import type { Folk } from '../../game/entities/Folk/Folk';
import type { Point3 } from '../../game/physics/CollisionWorld';
import type { Chance } from '../../game/systems/Chances';
import type { Voices } from '../../game/systems/Voices';
import { createRandom } from '../../utils/createRandom';
import type { LifePart } from './LifePart';

/** Fixes where the drops fall. */
const SHOWER_SEED = 29;
/** Drops fall round the camera: so many, so far out, from so high, and this fast. */
const RAIN = { count: 1500, reach: 9.5, high: 9, speed: 12, long: 0.5, slant: 0.09 } as const;
const DROPS = '#D9EEF7';
/** Where they hit the ground water jumps up, so often. */
const SPLASHES = { every: 0.022, reach: 6, size: 0.09 } as const;
/**
 * The bow stands this far off, opposite the sun, its foot below the edge of the land; seven colours
 * from the outside in.
 */
const BOW = { away: 165, radius: 88, wide: 13, down: 22, shine: 0.42 } as const;
const COLORS = [
  '#E8493C',
  '#F28C28',
  '#F7D038',
  '#59B25A',
  '#3E9BD6',
  '#3E5FC0',
  '#8A4FB0',
] as const;
/** The sun stands on this side at noon, as the scene's light does. */
const SUN = { x: 0.55, z: -0.83 } as const;
/** Whoever is out in it looks up, this near. */
const LOOKS_UP = 20;

export interface ShowerStageSources {
  readonly folk: readonly Folk[];
  readonly player: Point3;
  readonly floorAt: (x: number, z: number) => number;
  /** Whether the player is under a roof, where one sees no drops. */
  readonly indoors: () => boolean;
  readonly random: () => number;
  readonly voices: Voices;
  readonly onRain: (gain: number) => void;
}

/** Mưa bóng mây, in a scene: it rains with the sun out, and then there is a rainbow. */
export class ShowerStage implements LifePart, Chance {
  readonly id = 'shower';
  readonly pastimes = [] as const;
  readonly object = new Group();
  readonly #sources: ShowerStageSources;
  readonly #drops: InstancedMesh;
  readonly #falls: readonly { readonly x: number; readonly z: number; readonly from: number }[];
  readonly #pose = new Object3D();
  readonly #splash: DustPuffs;
  readonly #bow: Mesh<BufferGeometry, MeshBasicMaterial>;
  readonly #eye = new Vector3();
  #time = -1;
  #untilHiss = 0;
  #untilSplash = 0;
  #told = false;

  constructor(sources: ShowerStageSources) {
    this.#sources = sources;
    const random = createRandom(SHOWER_SEED);
    this.#falls = Array.from({ length: RAIN.count }, () => ({
      x: (random() * 2 - 1) * RAIN.reach,
      z: (random() * 2 - 1) * RAIN.reach,
      from: random() * RAIN.high,
    }));
    this.#drops = new InstancedMesh(
      new CylinderGeometry(0.009, 0.009, RAIN.long, 3).rotateZ(RAIN.slant),
      new MeshBasicMaterial({ color: DROPS, transparent: true, opacity: 0.7, depthWrite: false }),
      RAIN.count,
    );
    this.#drops.name = 'rain';
    this.#drops.frustumCulled = false;
    this.#splash = new DustPuffs(random, DROPS, { life: 0.22, rise: 0.12 });
    this.#bow = new Mesh(
      createBow(),
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        side: DoubleSide,
        depthWrite: false,
        fog: false,
      }),
    );
    this.#bow.name = 'rainbow';
    this.#bow.frustumCulled = false;
    this.object.name = 'shower';
    this.object.add(this.#drops, this.#splash.object, this.#bow);
    this.#drops.visible = this.#bow.visible = false;
  }

  get on(): boolean {
    return this.#time >= 0;
  }

  /** How hard it rains, from 0 to 1. */
  get rain(): number {
    if (!this.on) return 0;
    const { lasts, fades } = CONFIG;
    return MathUtils.clamp(Math.min(this.#time / fades, (lasts - this.#time) / fades), 0, 1);
  }

  /** How bright the rainbow is, from 0 to 1. */
  get rainbow(): number {
    if (!this.on) return 0;
    const { from, lasts, fades } = CONFIG.rainbow;
    const at = this.#time - from;
    return MathUtils.clamp(Math.min(at / fades, (lasts - at) / fades), 0, 1);
  }

  begin(): boolean {
    if (this.on || this.#sources.indoors()) return false;
    this.#time = 0;
    this.#untilHiss = 0;
    this.#told = false;
    const { voices, folk, player } = this.#sources;
    voices.say({ who: 'self', line: 'rain', tone: 'note' }, 4);
    for (const person of folk)
      if (Math.hypot(person.x - player.x, person.z - player.z) < LOOKS_UP) person.hear();
    return true;
  }

  step(dt: number): void {
    this.#splash.step(dt);
    if (!this.on) return;
    this.#time += dt;
    const { voices, player, floorAt, random, indoors, onRain } = this.#sources;
    const { rainbow } = CONFIG;
    const { rain } = this;
    if (rain > 0) {
      this.#untilHiss -= dt;
      if (this.#untilHiss <= 0) {
        this.#untilHiss = CONFIG.hisses;
        onRain(rain * (indoors() ? 0.45 : 1));
      }
      this.#untilSplash -= dt;
      if (this.#untilSplash <= 0 && !indoors()) {
        this.#untilSplash = SPLASHES.every / Math.max(rain, 0.2);
        const [angle, out] = [random() * Math.PI * 2, Math.sqrt(random()) * SPLASHES.reach];
        const [x, z] = [player.x + Math.cos(angle) * out, player.z + Math.sin(angle) * out];
        this.#splash.burst(x, floorAt(x, z), z, 1, SPLASHES.size);
      }
    }
    if (!this.#told && this.#time > CONFIG.lasts) {
      this.#told = true;
      voices.say({ who: 'self', line: 'rainbow', tone: 'note' }, 4.5);
    }
    if (this.#time >= rainbow.from + rainbow.lasts) this.reset();
  }

  update(): void {
    this.#splash.update();
  }

  cull(camera: Camera): void {
    const { rain, rainbow } = this;
    this.#bow.visible = rainbow > 0;
    this.#drops.visible = rain > 0 && !this.#sources.indoors();
    if (rainbow > 0) {
      const { x, z } = camera.position;
      this.#bow.position.set(x - SUN.x * BOW.away, -BOW.down, z - SUN.z * BOW.away);
      this.#bow.rotation.y = Math.atan2(SUN.x, SUN.z);
      this.#bow.material.opacity = rainbow * BOW.shine;
    }
    if (this.#drops.visible) this.#fall(camera, rain);
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['shower.rain'] = this.rain;
    info['shower.rainbow'] = this.rainbow;
  }

  reset(): void {
    this.#time = -1;
  }

  dispose(): void {
    this.#drops.dispose();
  }

  /** The drops stay where they are in the world while the camera goes on: they come round again. */
  #fall(camera: Camera, rain: number): void {
    const eye = this.#eye.copy(camera.position);
    const pose = this.#pose;
    const { count, reach, high, speed, slant } = RAIN;
    this.#drops.count = Math.round(count * rain);
    for (let index = 0; index < this.#drops.count; index += 1) {
      const fall = this.#falls[index];
      if (!fall) continue;
      const down = (fall.from + this.#time * speed) % high;
      const x = fall.x + down * slant;
      pose.position.set(
        eye.x + around(x - eye.x, reach),
        eye.y + high * 0.55 - down,
        eye.z + around(fall.z - eye.z, reach),
      );
      pose.updateMatrix();
      this.#drops.setMatrixAt(index, pose.matrix);
    }
    this.#drops.instanceMatrix.needsUpdate = true;
  }
}

/** Brought into the range from -reach to reach. */
const around = (value: number, reach: number): number =>
  MathUtils.euclideanModulo(value + reach, reach * 2) - reach;

/** Half a ring of seven bands, each shading into the next, and into nothing at both rims. */
function createBow(): BufferGeometry {
  const steps = 48;
  const rows = COLORS.length + 2;
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const color = new Color();
  for (let row = 0; row < rows; row += 1) {
    const radius = BOW.radius - (row / (rows - 1)) * BOW.wide;
    color.set(COLORS[Math.min(Math.max(row - 1, 0), COLORS.length - 1)] ?? '#FFFFFF');
    const alpha = row === 0 || row === rows - 1 ? 0 : 1;
    for (let step = 0; step <= steps; step += 1) {
      const angle = (step / steps) * Math.PI;
      positions.push(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      colors.push(color.r, color.g, color.b, alpha);
      if (row === 0 || step === 0) continue;
      const here = row * (steps + 1) + step;
      const above = here - steps - 1;
      index.push(above - 1, here - 1, here, above - 1, here, above);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 4));
  geometry.setIndex(index);
  return geometry;
}
