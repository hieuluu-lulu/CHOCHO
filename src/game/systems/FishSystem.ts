import { FISH_CONFIG as CONFIG, type FishWater } from '../../data/fish';
import { createRandom } from '../../utils/createRandom';
import { Fish } from '../entities/Fauna/Fish';

/** Fixes everything the fish do at random. */
const FISH_SEED = 27;
/** How many colours there are. */
export const FISH_COATS = 5;

/** What the surface of the water shows: a ring around where something went in or came out. */
export type OnRipple = (x: number, y: number, z: number, big: boolean) => void;

interface Shoal {
  readonly water: FishWater;
  readonly fish: readonly Fish[];
  untilJump: number;
}

/**
 * The fish of an area. They swim in fixed steps with chance from a seed, and only where the player
 * is near enough to see them. A float on the water draws the nearest one.
 */
export class FishSystem {
  readonly shoals: readonly { readonly water: FishWater; readonly fish: readonly Fish[] }[];
  readonly #shoals: readonly Shoal[];
  readonly #random = createRandom(FISH_SEED);
  readonly #ripple: OnRipple;
  #jumps = 0;

  constructor(waters: readonly FishWater[], ripple: OnRipple) {
    this.#ripple = ripple;
    const random = this.#random;
    this.#shoals = waters.map((water) => ({
      water,
      fish: Array.from({ length: water.count }, () => new Fish(water, random, FISH_COATS)),
      untilJump: 1 + random() * CONFIG.jump.spread,
    }));
    this.shoals = this.#shoals;
  }

  /** How often one of them has jumped. */
  get jumps(): number {
    return this.#jumps;
  }

  /** One step. `float` is where somebody's float lies on the water, if anywhere. */
  update(
    dt: number,
    visitor: { readonly x: number; readonly z: number },
    float: { readonly x: number; readonly z: number } | null,
  ): void {
    for (const shoal of this.#shoals) {
      for (const fish of shoal.fish) fish.remember();
      const { bounds, level } = shoal.water;
      const away = Math.hypot(
        Math.max(bounds.minX - visitor.x, 0, visitor.x - bounds.maxX),
        Math.max(bounds.minZ - visitor.z, 0, visitor.z - bounds.maxZ),
      );
      if (away > CONFIG.reach) continue;
      const curious = float ? this.#nearest(shoal, float) : null;
      for (const fish of shoal.fish) {
        const fell = fish.update(dt, visitor, fish === curious ? float : null);
        if (fell) this.#ripple(fish.x, level, fish.z, true);
      }
      this.#letJump(dt, shoal, curious);
    }
  }

  #nearest({ fish }: Shoal, float: { readonly x: number; readonly z: number }): Fish | null {
    let [nearest, closest]: [Fish | null, number] = [null, CONFIG.bait.distance];
    for (const each of fish) {
      const away = each.awayFrom(float);
      if (away < closest) [nearest, closest] = [each, away];
    }
    return nearest;
  }

  #letJump(dt: number, shoal: Shoal, curious: Fish | null): void {
    shoal.untilJump -= dt;
    if (shoal.untilJump > 0) return;
    const start = Math.floor(this.#random() * shoal.fish.length);
    for (let index = 0; index < shoal.fish.length; index += 1) {
      const fish = shoal.fish[(start + index) % shoal.fish.length];
      if (!fish || fish === curious || !fish.canJump) continue;
      fish.jump();
      this.#jumps += 1;
      this.#ripple(fish.x, shoal.water.level, fish.z, false);
      shoal.untilJump = CONFIG.jump.least + this.#random() * CONFIG.jump.spread;
      return;
    }
    // Nobody had room for it just now.
    shoal.untilJump = 0.4;
  }

  /** For the debug panel. */
  describe(info: Record<string, number | string | boolean>): void {
    info['fish.count'] = this.#shoals.reduce((sum, { fish }) => sum + fish.length, 0);
    info['fish.jumps'] = this.#jumps;
  }
}
