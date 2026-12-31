import { Group, type Camera, Vector3 } from 'three';
import { STOCK_IDS } from '../../../data/livestock';
import { ViewCuller } from '../../rendering/ViewCuller';
import { createToneRamp } from '../celShading';
import type { Barnyard } from './Barnyard';
import { EggView } from './EggView';
import { createStockMaterial } from './stockMaterial';
import type { StockBody, StockShape } from './StockBody';
import { StockMeshes } from './StockMeshes';

/** Farther off than this nobody makes out anybody in a yard; and how far it reaches from its middle. */
const YARD_SEEN = 62;
const YARD_REACH = 7;
/** How much earlier one of them blinks, twitches and beats its wings than the next. */
const APART = 1.37;

/**
 * Draws everybody who lives behind the houses, with one mesh for each part of each shape, whoever
 * they belong to. A shape is made once there is somebody who has it, and no more than one at a time:
 * a village in which nobody keeps a pig does without, and nothing jerks when a yard comes into view.
 */
export class LivestockView {
  readonly object = new Group();
  readonly #tones = createToneRamp();
  readonly #material = createStockMaterial(this.#tones);
  readonly #shapes = new Map<StockShape, StockMeshes>();
  readonly #eggs = new EggView(this.#tones);
  readonly #culler = new ViewCuller();
  readonly #middle = new Vector3();
  #outline = Infinity;
  /** Whether a new shape has been made for this picture. */
  #hasMade = false;

  constructor() {
    this.object.name = 'livestock';
    this.object.add(this.#eggs.object);
  }

  /** Poses all of these, `alpha` between their last two steps, at a point in simulation time. */
  update(yards: Iterable<Barnyard>, alpha: number, time: number, camera: Camera): void {
    this.#culler.set(camera);
    for (const meshes of this.#shapes.values()) meshes.begin(camera.position, this.#culler);
    this.#eggs.begin();
    this.#hasMade = false;
    for (const yard of yards) {
      const { pig } = yard;
      // One that is on its way to the market may be anywhere.
      if (pig.slot !== null) this.#add(pig.body, alpha, time + pig.slot * APART, camera);
      const { minX, maxX, minZ, maxZ } = yard.place.bounds;
      this.#middle.set((minX + maxX) / 2, pig.ground, (minZ + maxZ) / 2);
      const away = this.#middle.distanceTo(camera.position);
      if (away > YARD_SEEN || !this.#culler.sees(this.#middle, YARD_REACH)) continue;
      for (const { id, slot, body } of yard.critters) {
        if (id === 'pig' && slot === pig.slot) continue;
        const own = (slot + STOCK_IDS.indexOf(id) * 7) * APART;
        this.#add(body, alpha, time + own, camera);
      }
      for (const { busy, body } of yard.partings) if (busy) this.#add(body, alpha, time, camera);
      if (away < YARD_SEEN / 3) this.#eggs.lay(yard.nests);
    }
    for (const meshes of this.#shapes.values()) meshes.end();
    this.#eggs.end();
  }

  /** Up to how far away they have a dark line round them. */
  setOutlineDistance(distance: number): void {
    this.#outline = distance;
    for (const meshes of this.#shapes.values()) meshes.outline = distance;
  }

  dispose(): void {
    for (const meshes of this.#shapes.values()) meshes.dispose();
    this.#shapes.clear();
    this.#eggs.dispose();
    this.#material.dispose();
    this.#tones.dispose();
    this.object.removeFromParent();
  }

  #add(body: StockBody, alpha: number, time: number, camera: Camera): void {
    let meshes = this.#shapes.get(body.shape);
    if (!meshes) {
      if (this.#hasMade) return;
      this.#hasMade = true;
      meshes = new StockMeshes(body.shape, this.#material);
      meshes.outline = this.#outline;
      this.#shapes.set(body.shape, meshes);
      this.object.add(meshes.object);
      meshes.begin(camera.position, this.#culler);
    }
    meshes.add(body, alpha, time);
  }
}
