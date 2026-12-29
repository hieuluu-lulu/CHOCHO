import { SOAK } from '../../data/ditch';
import type { DitchWater } from '../../game/entities/Ditch/DitchWater';
import type { CollisionWorld } from '../../game/physics/CollisionWorld';

/** Somebody who may have fallen into a ditch, as far as the water has to do with them. */
export interface Bathing {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly facing: number;
  /** Whether they sit in it, and how wet they are. */
  readonly sunk: boolean;
  readonly soak: number;
  /** Whether they have their feet on the ground, and are not carried by anything. */
  readonly afoot: boolean;
}

/** A mouthful is spat out so long after the splash, for so long. */
const SPIT = { after: 0.6, lasts: 0.34 } as const;
/** Their mouth, over their feet while they sit there, and ahead of them. */
const MOUTH = { y: 0.86, ahead: 0.36 } as const;
/** They shake themselves so long after they have got out, for so long. */
const SHAKE = { after: 1.42, lasts: 0.66 } as const;
const STRIDE = 0.4;
/** Farther than this in one step they did not walk. */
const LEAP = 2;

/**
 * Follows one person, the player or anybody else, from the splash until they are dry, and has the
 * water do what goes with that. It goes by what is known of a friend as well as of the player:
 * where they are, whether they sit in a ditch, and how wet they are.
 */
export class Bather {
  readonly #water: DitchWater;
  readonly #world: Pick<CollisionWorld, 'terrainHeight' | 'isMire'>;
  readonly #onSplash: (x: number, z: number) => void;
  /** Whether anything has been seen of them yet: whoever was there already does not fall in. */
  #known = false;
  #sunk = false;
  /** Seconds since they fell in, and since they left the water. */
  #since = Infinity;
  #rose = Infinity;
  #dripped = 0;
  #stride = 0;
  #foot = 1;
  #x = 0;
  #z = 0;

  constructor(
    water: DitchWater,
    world: Pick<CollisionWorld, 'terrainHeight' | 'isMire'>,
    onSplash: (x: number, z: number) => void,
  ) {
    this.#water = water;
    this.#world = world;
    this.#onSplash = onSplash;
  }

  /** For how long they have sat in the water; Infinity for whoever does not. */
  get since(): number {
    return this.#sunk ? this.#since : Infinity;
  }

  step(dt: number, who: Bathing): void {
    const { x, y, z, sunk, soak } = who;
    const moved = Math.hypot(x - this.#x, z - this.#z);
    [this.#x, this.#z] = [x, z];
    if (sunk && !this.#sunk) {
      this.#since = 0;
      if (this.#known) {
        this.#water.splash(x, z, 1);
        this.#onSplash(x, z);
      }
    } else if (!sunk && this.#sunk) this.#rose = 0;
    this.#known = true;
    this.#sunk = sunk;
    this.#since += dt;
    this.#rose += dt;
    if (soak === SOAK.dry) return;
    if (sunk) {
      this.#sit(who, dt);
      return;
    }
    const floor = this.#world.terrainHeight(x, z);
    this.#drip(who, dt, floor);
    if (!who.afoot || moved > LEAP || this.#world.isMire(who)) return;
    this.#stride += moved;
    if (this.#stride < STRIDE) return;
    this.#stride = 0;
    this.#foot = -this.#foot;
    if (soak >= SOAK.wet) this.#water.tread(x, y, z, who.facing, this.#foot, soak >= 3 ? 1 : 0.8);
  }

  #sit({ x, y, z, facing }: Bathing, dt: number): void {
    const spits = (this.#since - SPIT.after) / SPIT.lasts;
    if (spits >= 0 && spits < 1) {
      const [mouthX, mouthZ] = [
        x - Math.sin(facing) * MOUTH.ahead,
        z - Math.cos(facing) * MOUTH.ahead,
      ];
      this.#water.spit(mouthX, y + MOUTH.y, mouthZ, facing, spits);
      // Where it comes down again.
      if (spits + dt / SPIT.lasts >= 1)
        this.#water.ripple(x - Math.sin(facing) * 0.85, z - Math.cos(facing) * 0.85, 0.3);
    }
    this.#dripped += dt;
    if (this.#dripped < 0.9) return;
    this.#dripped = 0;
    this.#water.ripple(x, z, 0.55);
  }

  /** The wetter, the more of it comes off them; most of all while they shake themselves. */
  #drip({ x, y, z, soak }: Bathing, dt: number, floor: number): void {
    const shakes = this.#rose - SHAKE.after;
    if (shakes >= 0 && shakes < SHAKE.lasts) this.#water.shake(x, y + 0.72, z, 2, floor);
    if (shakes >= 0 && shakes - dt < 0) this.#water.puddle(x, floor, z);
    if (soak < SOAK.wet) return;
    this.#dripped += dt * (this.#rose < 3 ? 26 : soak >= SOAK.muddy ? 5 : 2);
    while (this.#dripped >= 1) {
      this.#dripped -= 1;
      this.#water.drip(x, y + 0.46 + (this.#dripped % 0.4), z, floor);
    }
  }
}
