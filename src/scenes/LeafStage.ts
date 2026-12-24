import type { Camera } from 'three';
import { LEAF_CONFIG } from '../data/leaves';
import type { Folk } from '../game/entities/Folk/Folk';
import { isSweeping, strokeOf, SWEEP } from '../game/entities/Folk/sweeping';
import {
  LeafFall,
  type Broom,
  type LeafGround,
  type Walker,
} from '../game/entities/Leaves/LeafFall';
import { LeafFallView } from '../game/entities/Leaves/LeafFallView';
import type { Spot } from '../game/navigation/Spot';

interface LeafSources {
  readonly ground: LeafGround;
  readonly floorAt: (x: number, z: number) => number;
  /** Everybody with a broom; only who sweeps near the trees has a say here. */
  readonly sweepers: readonly Folk[];
  readonly onRustle: (what: 'leaves' | 'broom', spot: Spot) => void;
}

/** A broom in somebody's hands, and where its tips were a step ago. */
interface Held extends Broom {
  readonly person: Folk;
  x: number;
  z: number;
  velocityX: number;
  velocityZ: number;
}

/**
 * The leaves under the old trees in a scene: they fall, the novice sweeps them onto a heap, and
 * whoever runs through that has to live with the look they get.
 */
export class LeafStage {
  readonly #fall: LeafFall;
  readonly #view: LeafFallView;
  readonly #brooms: readonly Held[];
  readonly #onRustle: LeafSources['onRustle'];

  constructor({ ground, floorAt, sweepers, onRustle }: LeafSources) {
    this.#fall = new LeafFall(ground, floorAt);
    const { heap } = ground;
    this.#view = new LeafFallView(this.#fall, floorAt(heap.x, heap.z));
    this.#onRustle = onRustle;
    const { x, z } = this.#fall.middle;
    this.#brooms = sweepers
      .filter(
        ({ placement }) => Math.hypot(placement.x - x, placement.z - z) < LEAF_CONFIG.reach / 2,
      )
      .map((person) => ({ person, x: person.x, z: person.z, velocityX: 0, velocityZ: 0 }));
  }

  get object(): LeafFallView['object'] {
    return this.#view.object;
  }

  /** One step, after the player and the people have moved. */
  step(dt: number, walker: Walker): void {
    for (const broom of this.#brooms) this.#swing(dt, broom);
    const { stirred, undone } = this.#fall.update(dt, walker, this.#brooms);
    if (stirred > 0) this.#onRustle('leaves', walker);
    if (undone >= LEAF_CONFIG.heap.undone) for (const { person } of this.#brooms) person.deplore();
  }

  update(alpha: number): void {
    if (this.object.visible) this.#view.update(alpha);
  }

  cull(camera: Camera): void {
    this.#view.cull(camera);
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['leaves.heaped'] = this.#fall.heaped;
  }

  /** Works out where the tips of a broom are now, and how fast they got there. */
  #swing(dt: number, broom: Held): void {
    const { person } = broom;
    const stroke = strokeOf(person.clock);
    const angle = person.yaw + stroke * SWEEP.twist;
    const x = person.x - Math.sin(angle) * SWEEP.ahead;
    const z = person.z - Math.cos(angle) * SWEEP.ahead;
    const sweeping = isSweeping(person);
    broom.velocityX = sweeping ? (x - broom.x) / dt : 0;
    broom.velocityZ = sweeping ? (z - broom.z) / dt : 0;
    broom.x = x;
    broom.z = z;
    // Heard in the middle of a stroke, where it is fastest.
    if (sweeping && Math.abs(stroke) < 0.12) this.#onRustle('broom', broom);
  }
}
