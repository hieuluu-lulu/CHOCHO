import { MathUtils, Vector3, type Camera, type Object3D } from 'three';
import type { Dog } from '../game/entities/Dog/Dog';
import { BREATH, Slumber, type Dreamer } from '../game/entities/Night/Slumber';
import type { Villager } from '../game/entities/Villager/Villager';
import type { Spot } from '../game/navigation/Spot';
import type { Hush } from '../game/systems/Hush';

export interface SlumberSources {
  /** What everybody else goes by; this stage keeps it up to date. */
  readonly hush: Hush;
  readonly villagers: readonly Villager[];
  /** Whoever else sleeps in a house that the player can go into, at the moment. */
  readonly others: () => readonly Villager[];
  readonly dogs: readonly Dog[];
  /** Somebody draws a deep breath, for whoever makes it heard. */
  readonly onSnore: (spot: Spot) => void;
}

/** The lamps behind the windows go out, or on, within so many seconds. */
const LAMPS_OUT = 9;
/** Zs rise from over what somebody has to say, if they have, and from the brow of a dog. */
const OVER = { sign: 0.25, dog: 0.42 } as const;
const DOG_SIZE = 0.62;
/** Whoever has woken up so far no longer snores. */
const STIRS = 0.08;

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/**
 * The village asleep: it knows when, by what the player sees who can go to bed unseen, has the
 * windows go dark, and shows and tells who snores behind which door.
 */
export class SlumberStage {
  readonly #sources: SlumberSources;
  readonly #view = new Slumber();
  readonly #dreamers: Mutable<Dreamer>[] = [];
  readonly #shown: Dreamer[] = [];
  readonly #look = new Vector3();
  #time = 0;
  #dark = 0;

  constructor(sources: SlumberSources) {
    this.#sources = sources;
  }

  get object(): Object3D {
    return this.#view.object;
  }

  /** How many of the lamps behind windows are out, from 0 to 1. */
  get dark(): number {
    return this.#dark;
  }

  /**
   * One step. `asleep` says whether it is the time for it; `blind` whether the player's own eyes
   * are shut, and nobody has to wait for them to look away.
   */
  step(dt: number, asleep: boolean, blind: boolean, camera: Camera): void {
    const { hush, villagers, onSnore } = this.#sources;
    const look = camera.getWorldDirection(this.#look);
    hush.look(camera.position.x, camera.position.z, look.x, look.z);
    hush.asleep = asleep;
    // At the very first nobody has been seen up yet: whoever ought to be in bed is.
    hush.blind = blind || this.#time === 0;
    const change = hush.blind ? 1 : dt / LAMPS_OUT;
    this.#dark = MathUtils.clamp(this.#dark + (asleep ? change : -change), 0, 1);
    const before = this.#time;
    this.#time += dt;
    villagers.forEach(({ asleep: sleeps, placement, waking }, index) => {
      if (!sleeps || waking.up > STIRS) return;
      const phase = index * 0.37 * BREATH;
      const breaths = (time: number): number => Math.floor((time + phase) / BREATH);
      if (breaths(this.#time) !== breaths(before)) onSnore(placement);
    });
  }

  /** Shows whoever sleeps, seen by a camera that looks along `yaw` near a spot. */
  update(time: number, yaw: number, around: Spot): void {
    this.#shown.length = 0;
    const { villagers, others } = this.#sources;
    for (const people of [villagers, others()])
      for (const { bed, waking } of people) {
        if (!bed || waking.up > STIRS) continue;
        const { x, y = 0, z } = bed.sign ?? bed;
        this.#show(x, y + OVER.sign, z, 1);
      }
    for (const { asleep, body } of this.#sources.dogs) {
      if (!asleep) continue;
      const { x, y, z } = body.position;
      this.#show(x, y + OVER.dog, z, DOG_SIZE);
    }
    this.#view.update(time, yaw, this.#shown, around);
  }

  #show(x: number, y: number, z: number, size: number): void {
    const index = this.#shown.length;
    let dreamer = this.#dreamers[index];
    if (!dreamer) this.#dreamers.push((dreamer = { x, y, z, size }));
    Object.assign(dreamer, { x, y, z, size });
    this.#shown.push(dreamer);
  }
}
