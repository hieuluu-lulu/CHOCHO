/**
 * Where the land runs out into the sea in the east: from the last canal it climbs over a dune,
 * and from there the beach falls away to the water and goes on under it.
 */
export interface CoastPlan {
  /** Where the dune begins to rise from the fields. */
  readonly foot: number;
  /** Where the water's edge lies on average, and the height of the sea. */
  readonly shore: number;
  readonly level: number;
  /** Height of the dune. */
  readonly crest: number;
  /** Heads of rock, where the land reaches out farther: the bay lies between them. */
  readonly heads: readonly { readonly z: number; readonly reach: number }[];
  /** Here a path leads through the dune, which is lower there. */
  readonly gap: { readonly z: number; readonly half: number; readonly depth: number };
}

/** How wide the dune is on the side of the land, and where the beach begins to climb up to it. */
const LANDWARD = 13;
const SEAWARD = { from: 9, to: 18 } as const;
/** How steeply the beach rises from the water, in meters per meter. */
const BEACH = 0.055;
/** Under water it goes on falling: gently at first, then faster, until the sea is so deep. */
const SHELF = { slope: 0.045, from: 4, steeper: 0.035, deep: 1.08 } as const;
/** How far a head of rock is to be felt along the shore. */
const HEAD = 9;

const smooth = (share: number): number => {
  const t = Math.min(Math.max(share, 0), 1);
  return t * t * (3 - 2 * t);
};

/** How deep the still sea is, so far out from its edge. */
const depthAt = (out: number): number =>
  Math.min(out * SHELF.slope + Math.max(out - SHELF.from, 0) * SHELF.steeper, SHELF.deep);

/** The lie of the coast. Queries do not allocate. */
export class Coast {
  readonly plan: CoastPlan;

  constructor(plan: CoastPlan) {
    this.plan = plan;
  }

  /** Where the still water ends along a line across the beach. */
  shoreAt(z: number): number {
    let shore = this.plan.shore + 2.2 * Math.sin(z * 0.047 + 0.8) + 0.9 * Math.sin(z * 0.113 + 2.1);
    for (const head of this.plan.heads) shore += head.reach * near(z - head.z, HEAD);
    return shore;
  }

  /** How far a spot lies inland from the water's edge; negative in the sea. */
  inland(x: number, z: number): number {
    return this.shoreAt(z) - x;
  }

  /** Height of the ground: 0 where the fields begin, and below that on the bed of the sea. */
  heightAt(x: number, z: number): number {
    const { foot, level } = this.plan;
    if (x <= foot) return 0;
    const inland = this.inland(x, z);
    if (inland <= 0) return level - depthAt(-inland);
    const crest = this.#crestAt(x, z);
    const beach = level + Math.min(inland, SEAWARD.from) * BEACH;
    const climb = smooth((inland - SEAWARD.from) / (SEAWARD.to - SEAWARD.from));
    const fromSea = beach + (Math.max(crest, beach) - beach) * climb;
    return Math.min(fromSea, crest * smooth((x - foot) / LANDWARD));
  }

  /** Whether one stands in the sea here. */
  isSea(x: number, z: number): boolean {
    return x > this.plan.foot && this.inland(x, z) < -0.35;
  }

  /** The dune rises and falls along the shore, and dips where the path goes through. */
  #crestAt(x: number, z: number): number {
    const { crest, gap } = this.plan;
    const waves = 0.24 * Math.sin(z * 0.09 + 0.6) + 0.16 * Math.sin(z * 0.23 + x * 0.09);
    return crest + waves * (1 - near(z - gap.z, gap.half)) - gap.depth * near(z - gap.z, gap.half);
  }
}

/** 1 at a spot, falling off to nothing around it. */
const near = (away: number, reach: number): number => Math.exp(-((away / reach) ** 2));
