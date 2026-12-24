import type { Bounds, CollisionWorld } from '../../physics/CollisionWorld';
import type { Spot } from '../../navigation/Spot';

interface RoamOptions {
  readonly count: number;
  /** Room that whoever roams needs around it, and its height. */
  readonly radius: number;
  readonly height: number;
}

/** A few free spots within a range, and which of them can be walked to straight from each. */
export class RoamMap {
  readonly spots: readonly Spot[];
  readonly #links: readonly (readonly number[])[];
  readonly #range: Bounds;

  /** Looks at the world once, before anything that moves is put into it. */
  constructor(
    world: CollisionWorld,
    range: Bounds,
    { count, radius, height }: RoamOptions,
    random: () => number,
  ) {
    const { minX, maxX, minZ, maxZ } = range;
    this.#range = range;
    const spots: Spot[] = [];
    for (let attempt = 0; attempt < count * 12 && spots.length < count; attempt += 1) {
      const spot = { x: minX + random() * (maxX - minX), z: minZ + random() * (maxZ - minZ) };
      const y = world.terrainHeight(spot.x, spot.z);
      const isDry = !world.isMire({ ...spot, y });
      const isApart = spots.every(({ x, z }) => Math.hypot(x - spot.x, z - spot.z) > radius * 2);
      if (isDry && isApart && world.isCircleFree(spot.x, spot.z, radius, y + 0.1, y + height))
        spots.push(spot);
    }
    this.spots = spots;
    this.#links = spots.map((from, index) =>
      spots.flatMap((to, other) => {
        if (other === index) return [];
        const y = world.terrainHeight(from.x, from.z);
        const clear = world.isSegmentClear(from.x, from.z, to.x, to.z, radius, y + 0.1, y + height);
        return clear ? [other] : [];
      }),
    );
  }

  /** Whether a place lies within the range. */
  holds(x: number, z: number): boolean {
    const { minX, maxX, minZ, maxZ } = this.#range;
    return x >= minX && x <= maxX && z >= minZ && z <= maxZ;
  }

  /** The spots that can be walked to from one of them. */
  from(index: number): readonly number[] {
    return this.#links[index] ?? [];
  }

  /** The spot closest to a place, leaving out those that are taken. */
  nearest(x: number, z: number, taken: readonly number[] = []): number {
    let [best, least] = [0, Infinity];
    this.spots.forEach((spot, index) => {
      if (taken.includes(index)) return;
      const distance = Math.hypot(spot.x - x, spot.z - z);
      if (distance < least) [best, least] = [index, distance];
    });
    return best;
  }
}
