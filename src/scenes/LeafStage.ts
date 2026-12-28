import type { Camera } from 'three';
import { LEAF_CONFIG } from '../data/leaves';
import { SWEEPING_CONFIG } from '../data/sweeping';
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

/** A broom, and where its tips were a step ago. */
interface Tips extends Broom {
  x: number;
  z: number;
  velocityX: number;
  velocityZ: number;
}

/** One in somebody's hands. */
interface Held extends Tips {
  readonly person: Folk;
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
  /** The clock by which the player sweeps as well; null while they do not. */
  sweeping: number | null = null;
  /** The player's own broom, and with it those of the others. */
  readonly #own: Tips = {
    ...{ x: 0, z: 0, velocityX: 0, velocityZ: 0 },
    ...{ radius: SWEEPING_CONFIG.radius, own: true },
  };
  readonly #all: readonly Tips[];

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
    this.#all = [...this.#brooms, this.#own];
  }

  get object(): LeafFallView['object'] {
    return this.#view.object;
  }

  /** Where the leaves are swept together, and how many the player has brought there. */
  get heap(): Spot {
    return this.#fall.heap;
  }

  get brought(): number {
    return this.#fall.brought;
  }

  /** One step, after the player and the people have moved. */
  step(dt: number, walker: Walker): void {
    for (const broom of this.#brooms) {
      const { person } = broom;
      this.#swing(dt, broom, person, person.yaw, isSweeping(person) ? person.clock : null);
    }
    this.#swing(dt, this.#own, walker, walker.facing, this.sweeping);
    const { stirred, undone } = this.#fall.update(dt, walker, this.#all);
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
    info['leaves.brought'] = this.#fall.brought;
  }

  /**
   * Works out where the tips of a broom are now, and how fast they got there, by whoever has it in
   * their hands, and the clock by which they sweep; null while they do not.
   */
  #swing(dt: number, broom: Tips, by: Spot, yaw: number, clock: number | null): void {
    const stroke = clock === null ? 0 : strokeOf(clock);
    const angle = yaw + stroke * SWEEP.twist;
    const x = by.x - Math.sin(angle) * SWEEP.ahead;
    const z = by.z - Math.cos(angle) * SWEEP.ahead;
    broom.velocityX = clock === null ? 0 : (x - broom.x) / dt;
    broom.velocityZ = clock === null ? 0 : (z - broom.z) / dt;
    broom.x = x;
    broom.z = z;
    // Heard in the middle of a stroke, where it is fastest.
    if (clock !== null && Math.abs(stroke) < 0.12) this.#onRustle('broom', broom);
  }
}
