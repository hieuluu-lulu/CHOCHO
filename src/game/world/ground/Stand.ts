import {
  DynamicDrawUsage,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  Vector3,
  type Camera,
  type InstancedBufferGeometry,
  type Material,
} from 'three';
import type { Bounds } from '../../physics/CollisionWorld';
import { ViewCuller } from '../../rendering/ViewCuller';

/** The ground is planted in squares of this size, each when somebody first comes near it. */
export const SQUARE = 6;
/** So many squares are planted in one frame; what is close by is never kept waiting. */
const PER_FRAME = 2;
const AT_ONCE = 9;
/** Squares farther off than this are given up again. */
const KEEP = 70;

/** What grows somewhere, and how it is drawn. */
export interface StandPlan {
  readonly name: string;
  /** One plant at the origin; `attributes` are added to it. */
  readonly plant: InstancedBufferGeometry;
  readonly material: Material;
  /** Names of what the material is told about every plant, four numbers each; its spot first. */
  readonly attributes: readonly string[];
  /** More plants than this are never in view at once. */
  readonly most: number;
  /** Up to here round the player they are drawn, in meters. */
  readonly near: () => number;
  /** The numbers of every plant in a square, one after another. */
  readonly sow: (bounds: Bounds) => readonly number[];
}

interface Square {
  readonly x: number;
  readonly z: number;
  readonly plants: Float32Array;
}

/**
 * Whatever grows round the player plant by plant, like rice and grass, in one draw call. It is
 * sown square by square as the player comes near, the same every time, and only what is in view
 * is handed to the renderer.
 */
export class Stand {
  readonly object: Mesh<InstancedBufferGeometry>;
  readonly #plan: StandPlan;
  readonly #stride: number;
  readonly #buffer: InstancedInterleavedBuffer;
  readonly #squares = new Map<string, Square>();
  readonly #culler = new ViewCuller();
  readonly #middle = new Vector3();
  #x = 0;
  #z = 0;
  #shown = '';

  constructor(plan: StandPlan) {
    this.#plan = plan;
    this.#stride = plan.attributes.length * 4;
    this.#buffer = new InstancedInterleavedBuffer(
      new Float32Array(plan.most * this.#stride),
      this.#stride,
    );
    this.#buffer.setUsage(DynamicDrawUsage);
    plan.attributes.forEach((name, index) => {
      const attribute = new InterleavedBufferAttribute(this.#buffer, 4, index * 4);
      plan.plant.setAttribute(name, attribute);
    });
    plan.plant.instanceCount = 0;
    this.object = new Mesh(plan.plant, plan.material);
    this.object.name = plan.name;
    this.object.frustumCulled = false;
    // Nothing grows before it has been sown.
    this.object.visible = false;
  }

  /** How many plants are drawn at the moment. */
  get count(): number {
    return this.#plan.plant.instanceCount;
  }

  /** Sees to it that the squares round a spot are planted, a few at a time. */
  tend(x: number, z: number): void {
    [this.#x, this.#z] = [x, z];
    const near = this.#plan.near();
    const reach = Math.ceil(near / SQUARE);
    const [column, row] = [Math.floor(x / SQUARE), Math.floor(z / SQUARE)];
    let planted = 0;
    for (let i = column - reach; i <= column + reach; i += 1) {
      for (let j = row - reach; j <= row + reach; j += 1) {
        const key = `${String(i)}|${String(j)}`;
        if (this.#squares.has(key)) continue;
        const away = distanceTo(i, j, x, z);
        if (away > near || (planted >= PER_FRAME && away > AT_ONCE)) continue;
        this.#squares.set(key, this.#sow(i, j));
        planted += 1;
      }
    }
    if (planted === 0) return;
    this.#shown = '';
    for (const [key, square] of this.#squares)
      if (Math.hypot(square.x - x, square.z - z) > KEEP) this.#squares.delete(key);
  }

  /** Draws the squares that are near enough and in view. Call after the camera has been placed. */
  cull(camera: Camera): void {
    this.#culler.set(camera);
    const near = this.#plan.near();
    const visible: Square[] = [];
    let shown = '';
    for (const [key, square] of this.#squares) {
      if (square.plants.length === 0) continue;
      if (Math.hypot(square.x - this.#x, square.z - this.#z) > near + SQUARE * 0.71) continue;
      // The second number of a plant is the height it stands at.
      this.#middle.set(square.x, (square.plants[1] ?? 0) + 0.3, square.z);
      if (!this.#culler.sees(this.#middle, SQUARE * 0.8)) continue;
      visible.push(square);
      shown += `${key};`;
    }
    if (shown === this.#shown) return;
    this.#shown = shown;
    const { array } = this.#buffer;
    let at = 0;
    for (const { plants } of visible) {
      const room = Math.min(plants.length, array.length - at);
      (array as Float32Array).set(room < plants.length ? plants.subarray(0, room) : plants, at);
      at += room;
    }
    this.#plan.plant.instanceCount = at / this.#stride;
    this.object.visible = at > 0;
    this.#buffer.clearUpdateRanges();
    this.#buffer.addUpdateRange(0, at);
    this.#buffer.needsUpdate = true;
  }

  dispose(): void {
    this.#plan.plant.dispose();
    this.#plan.material.dispose();
  }

  #sow(column: number, row: number): Square {
    const [minX, minZ] = [column * SQUARE, row * SQUARE];
    const plants = this.#plan.sow({ minX, maxX: minX + SQUARE, minZ, maxZ: minZ + SQUARE });
    return { x: minX + SQUARE / 2, z: minZ + SQUARE / 2, plants: new Float32Array(plants) };
  }
}

/** How far a spot is from a square. */
function distanceTo(column: number, row: number, x: number, z: number): number {
  const [minX, minZ] = [column * SQUARE, row * SQUARE];
  const dx = Math.max(minX - x, 0, x - minX - SQUARE);
  const dz = Math.max(minZ - z, 0, z - minZ - SQUARE);
  return Math.hypot(dx, dz);
}
