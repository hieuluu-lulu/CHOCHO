import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  MathUtils,
  MeshLambertMaterial,
  Object3D,
  Points,
  Vector3,
  type Camera,
} from 'three';
import { ViewCuller } from '../../rendering/ViewCuller';
import type { Hanging } from '../../world/kit/lanternLine';
import { CandleLight } from '../Story/lanternModels';
import {
  createPaperLantern,
  PAPER_DROP,
  PAPER_SHAPES,
  type PaperShape,
} from './paperLanternModels';

/** One of them: where it hangs, what it looks like, and the colour of its paper. */
export interface PaperLantern extends Hanging {
  readonly shape: PaperShape;
  readonly color: string;
  /** Which way it looks; the wind turns it a little. */
  readonly yaw: number;
  /** Whether it throws light on the ground below it. */
  readonly pool: boolean;
}

/** They are lit as it gets dark: the first at the one, all by the other. */
const LIT = { from: 0.45, full: 1 } as const;
const GLOW = { size: 2, air: 0.55, pool: 0.46, radius: 2.6 } as const;
const PAPER = 0.95;
/** From farther away than this one sees no ribs and no fringes, and they are left out. */
const NEAR = 11;
const ROOM = 0.6;

/** The lanterns of one shape, as seen from near by or from afar, each in its own colour. */
interface Batch {
  readonly mesh: InstancedMesh;
  readonly paper: InstancedBufferAttribute;
}

/**
 * Paper takes the colour of its lantern, sticks and tassels keep their own; and at night it is the
 * paper that shines, brightest where one looks straight at the candle behind it.
 */
function createPaperMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true, emissive: '#FFFFFF' });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float dye;\nattribute vec3 paper;\nvarying vec3 vPaper;',
      )
      .replace(
        '#include <color_vertex>',
        '#include <color_vertex>\nvColor.rgb *= mix(vec3(1.0), paper, dye);\nvPaper = paper * dye;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPaper;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float candle = pow(abs(dot(normal, normalize(vViewPosition))), 3.0);
        float lit = max(vPaper.r, max(vPaper.g, vPaper.b));
        totalEmissiveRadiance *= mix(vPaper, vec3(1.0, 0.78, 0.42) * lit, candle * 0.42);`,
      );
  };
  return material;
}

/** The coloured lanterns over the ground of the fair: they sway, and at night there is light in them. */
export class PaperLanterns {
  readonly object = new Group();
  readonly #lanterns: readonly PaperLantern[];
  readonly #colors: readonly Color[];
  readonly #material = createPaperMaterial();
  readonly #light = new CandleLight(GLOW.size, '#FFFFFF');
  readonly #near: Readonly<Record<PaperShape, Batch>>;
  readonly #far: Readonly<Record<PaperShape, Batch>>;
  readonly #glow: Points;
  readonly #pools: InstancedMesh;
  readonly #pose = new Object3D();
  readonly #middle = new Vector3();
  readonly #culler = new ViewCuller();

  /** `floorAt` is how high the ground lies under each of them. */
  constructor(lanterns: readonly PaperLantern[], floorAt: (x: number, z: number) => number) {
    this.#lanterns = lanterns;
    this.#colors = lanterns.map(({ color }) => new Color(color));
    for (const light of [this.#light.air, this.#light.pool]) light.fog = true;
    this.#light.air.vertexColors = true;
    [this.#near, this.#far] = [this.#batches(true), this.#batches(false)];
    this.#glow = this.#createGlow();
    this.#pools = this.#createPools(floorAt);
    this.object.name = 'paper-lanterns';
    this.object.add(
      ...[this.#near, this.#far].flatMap((batches) =>
        PAPER_SHAPES.map((shape) => batches[shape].mesh),
      ),
      this.#glow,
      this.#pools,
    );
    for (const child of this.object.children) child.frustumCulled = false;
    this.setDusk(0);
  }

  /** Lights them as it gets dark: 0 is late morning, 1 the evening, 2 the night. */
  setDusk(dusk: number): void {
    const lit = MathUtils.smoothstep(dusk, LIT.from, LIT.full);
    this.#material.emissiveIntensity = lit * PAPER;
    this.#light.air.opacity = lit * GLOW.air;
    this.#light.pool.opacity = lit * GLOW.pool;
    this.#glow.visible = this.#pools.visible = lit > 0;
  }

  /**
   * The wind goes over the ground, and one after the other swings with it. Only those are drawn
   * which the camera sees. Call after it has been placed.
   */
  update(time: number, camera: Camera): void {
    const [pose, middle] = [this.#pose, this.#middle];
    this.#culler.set(camera);
    for (const shape of PAPER_SHAPES)
      this.#near[shape].mesh.count = this.#far[shape].mesh.count = 0;
    this.#lanterns.forEach(({ x, y, z, yaw, shape }, index) => {
      middle.set(x, y - PAPER_DROP, z);
      if (!this.#culler.sees(middle, ROOM)) return;
      const gust = 0.05 + 0.045 * Math.sin(time * 0.41 + x * 0.3 + z * 0.12);
      pose.position.set(x, y, z);
      pose.rotation.set(
        Math.sin(time * 1.45 + index * 1.1) * gust,
        yaw + Math.sin(time * 0.33 + index * 2.3) * 0.22,
        Math.cos(time * 1.15 + index * 0.7) * gust,
      );
      pose.updateMatrix();
      const batches = middle.distanceTo(camera.position) < NEAR ? this.#near : this.#far;
      const { mesh, paper } = batches[shape];
      const color = this.#colors[index];
      mesh.setMatrixAt(mesh.count, pose.matrix);
      if (color) paper.setXYZ(mesh.count, color.r, color.g, color.b);
      mesh.count += 1;
    });
    for (const shape of PAPER_SHAPES)
      for (const { mesh, paper } of [this.#near[shape], this.#far[shape]]) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = paper.needsUpdate = true;
      }
  }

  dispose(): void {
    for (const child of this.object.children)
      if (child instanceof InstancedMesh || child instanceof Points) {
        (child.geometry as BufferGeometry).dispose();
        if (child instanceof InstancedMesh) child.dispose();
      }
    this.#material.dispose();
    this.#light.dispose();
  }

  #batches(isNear: boolean): Record<PaperShape, Batch> {
    const batch = (shape: PaperShape): Batch => {
      const count = this.#lanterns.filter((lantern) => lantern.shape === shape).length;
      const paper = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
      const geometry = createPaperLantern(shape, isNear).setAttribute('paper', paper);
      return { mesh: new InstancedMesh(geometry, this.#material, count), paper };
    };
    return { globe: batch('globe'), bulb: batch('bulb'), star: batch('star') };
  }

  /** A halo round every one of them, in its colour, and warm. */
  #createGlow(): Points {
    const air = new BufferGeometry();
    const spots = this.#lanterns.flatMap(({ x, y, z }) => [x, y - PAPER_DROP, z]);
    const warm = new Color('#FFB45E');
    const tints = this.#colors.flatMap((color) => color.clone().lerp(warm, 0.45).toArray());
    air.setAttribute('position', new Float32BufferAttribute(spots, 3));
    air.setAttribute('color', new Float32BufferAttribute(tints, 3));
    return new Points(air, this.#light.air);
  }

  #createPools(floorAt: (x: number, z: number) => number): InstancedMesh {
    const shining = this.#lanterns.flatMap((lantern, index) => (lantern.pool ? [index] : []));
    const pools = new InstancedMesh(
      CandleLight.disc(GLOW.radius),
      this.#light.pool,
      shining.length,
    );
    const [pose, warm] = [this.#pose, new Color('#FFB45E')];
    const tint = new Color();
    shining.forEach((index, pool) => {
      const { x = 0, z = 0 } = this.#lanterns[index] ?? {};
      pose.position.set(x, floorAt(x, z) + 0.045, z);
      pose.rotation.set(0, 0, 0);
      pose.updateMatrix();
      pools.setMatrixAt(pool, pose.matrix);
      pools.setColorAt(pool, tint.copy(this.#colors[index] ?? warm).lerp(warm, 0.62));
    });
    return pools;
  }
}
