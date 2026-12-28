import {
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MathUtils,
  MeshLambertMaterial,
  Object3D,
  Points,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Camera,
} from 'three';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { ViewCuller } from '../../rendering/ViewCuller';
import type { Hanging } from '../../world/kit/lanternLine';
import { turned } from '../../world/kit/shapes';
import { CandleLight } from '../Story/lanternModels';

const RED = '#E02A22';
const GOLD = '#FFC93C';
/** From where it hangs down to the middle of it, and how big it is. */
const DROP = 0.36;
const SIZE = 0.215;
const RIBS = 10;
/** They are lit as it gets dark: the first at the one, all by the other. */
const LIT = { from: 0.5, full: 1.05 } as const;
const GLOW = { size: 2.3, color: '#FF6A3C', air: 0.62, pool: 0.42, radius: 2.5 } as const;
/** From farther away than this one sees no ribs and no strands, and they are left out. */
const NEAR = 13;
const ROOM = 0.6;
const PAPER = { color: '#FF3B1E', by: 1.05 } as const;

/** Đèn lồng đỏ: round red silk over ribs, a cap at either end, and a long yellow tassel. */
function lanternParts(): ColoredPart[] {
  const silk = new SphereGeometry(SIZE, RIBS * 2, 10).scale(1, 0.84, 1);
  // Between two ribs the silk is pulled in a little.
  const spots = silk.getAttribute('position');
  for (let index = 0; index < spots.count; index += 1) {
    const [x, z] = [spots.getX(index), spots.getZ(index)];
    const pull = 1 - (1 - Math.abs(Math.cos(Math.atan2(z, x) * (RIBS / 2)))) * 0.07;
    spots.setX(index, x * pull);
    spots.setZ(index, z * pull);
  }
  silk.computeVertexNormals();
  const cap = (y: number, flip: number): ColoredPart => ({
    geometry: turned(
      [
        [0, 0.035],
        [SIZE * 0.36, 0.035],
        [SIZE * 0.44, 0.015],
        [SIZE * 0.44, -0.02],
        [SIZE * 0.36, -0.03],
      ],
      12,
    ).scale(1, flip, 1),
    color: GOLD,
    y,
  });
  const strands = Array.from({ length: 6 }, (_, index): ColoredPart => {
    const angle = (index / 6) * Math.PI * 2;
    return {
      geometry: new CylinderGeometry(0.008, 0.013, 0.24, 4),
      color: index % 2 === 0 ? GOLD : '#F2A21E',
      ...{ x: Math.cos(angle) * 0.016, y: -DROP - SIZE * 0.84 - 0.2, z: Math.sin(angle) * 0.016 },
    };
  });
  return [
    { geometry: new CylinderGeometry(0.005, 0.005, 0.18, 4), color: GOLD, y: -0.09 },
    { geometry: silk, color: RED, y: -DROP },
    ...Array.from({ length: RIBS / 2 }, (_, index): ColoredPart => ({
      geometry: new TorusGeometry(SIZE * 1.005, 0.0045, 4, 20)
        .scale(1, 0.84, 1)
        .rotateY((index / (RIBS / 2)) * Math.PI),
      color: '#F08A24',
      y: -DROP,
    })),
    cap(-DROP + SIZE * 0.84, 1),
    cap(-DROP - SIZE * 0.84, -1),
    { geometry: new SphereGeometry(0.03, 8, 6), color: RED, y: -DROP - SIZE * 0.84 - 0.06 },
    ...strands,
  ];
}

/** The same from afar: its outline and its colours. */
function plainParts(): ColoredPart[] {
  const cap = (y: number): ColoredPart => ({
    geometry: new CylinderGeometry(SIZE * 0.42, SIZE * 0.42, 0.05, 6),
    color: GOLD,
    y,
  });
  const end = SIZE * 0.84;
  return [
    { geometry: new SphereGeometry(SIZE, 10, 6).scale(1, 0.84, 1), color: RED, y: -DROP },
    ...[cap(-DROP + end), cap(-DROP - end)],
    { geometry: new ConeGeometry(0.034, 0.3, 4), color: GOLD, y: -DROP - end - 0.16 },
  ];
}

/** The red lanterns over the roads and lanes: they sway, and at night there is light in them. */
export class RedLanterns {
  readonly object = new Group();
  readonly #spots: readonly Hanging[];
  readonly #light = new CandleLight(GLOW.size, GLOW.color);
  readonly #silk = new MeshLambertMaterial({ vertexColors: true, emissive: PAPER.color });
  readonly #near: InstancedMesh;
  readonly #far: InstancedMesh;
  readonly #glow: Points;
  readonly #pools: InstancedMesh;
  readonly #pose = new Object3D();
  readonly #middle = new Vector3();
  readonly #culler = new ViewCuller();

  /** `floorAt` is how high the ground lies under each of them. */
  constructor(spots: readonly Hanging[], floorAt: (x: number, z: number) => number) {
    this.#spots = spots;
    this.#light.air.fog = true;
    this.#light.pool.fog = true;
    const all = (parts: ColoredPart[]): InstancedMesh =>
      new InstancedMesh(mergeColoredParts(parts), this.#silk, spots.length);
    [this.#near, this.#far] = [all(lanternParts()), all(plainParts())];
    this.#pools = new InstancedMesh(CandleLight.disc(GLOW.radius), this.#light.pool, spots.length);
    const air = new BufferGeometry().setAttribute(
      'position',
      new Float32BufferAttribute(
        spots.flatMap(({ x, y, z }) => [x, y - DROP, z]),
        3,
      ),
    );
    this.#glow = new Points(air, this.#light.air);
    const pose = this.#pose;
    spots.forEach(({ x, z }, index) => {
      pose.position.set(x, floorAt(x, z) + 0.045, z);
      pose.updateMatrix();
      this.#pools.setMatrixAt(index, pose.matrix);
    });
    this.object.name = 'red-lanterns';
    this.object.add(this.#near, this.#far, this.#glow, this.#pools);
    for (const child of this.object.children) child.frustumCulled = false;
    this.setDusk(0);
  }

  /** Lights them as it gets dark: 0 is late morning, 1 the evening, 2 the night. */
  setDusk(dusk: number): void {
    const lit = MathUtils.smoothstep(dusk, LIT.from, LIT.full);
    this.#silk.emissiveIntensity = lit * PAPER.by;
    this.#light.air.opacity = lit * GLOW.air;
    this.#light.pool.opacity = lit * GLOW.pool;
    this.#glow.visible = this.#pools.visible = lit > 0;
  }

  /**
   * The wind goes along the lines, and one after the other swings with it. Only those are drawn
   * which the camera sees. Call after it has been placed.
   */
  update(time: number, camera: Camera): void {
    const [pose, middle] = [this.#pose, this.#middle];
    let [near, far] = [0, 0];
    this.#culler.set(camera);
    this.#spots.forEach(({ x, y, z }, index) => {
      middle.set(x, y - DROP, z);
      if (!this.#culler.sees(middle, ROOM)) return;
      const gust = 0.06 + 0.05 * Math.sin(time * 0.37 + x * 0.05);
      const swing = Math.sin(time * 1.5 + index * 1.1) * gust;
      const other = Math.cos(time * 1.2 + index * 0.7) * gust;
      pose.position.set(x, y, z);
      pose.rotation.set(swing, index * 0.8, other);
      pose.updateMatrix();
      if (middle.distanceTo(camera.position) < NEAR) this.#near.setMatrixAt(near++, pose.matrix);
      else this.#far.setMatrixAt(far++, pose.matrix);
    });
    [this.#near.count, this.#far.count] = [near, far];
    this.#near.instanceMatrix.needsUpdate = this.#far.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.#light.dispose();
  }
}
