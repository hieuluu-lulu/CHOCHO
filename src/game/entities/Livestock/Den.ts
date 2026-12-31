import { MathUtils } from 'three';
import type { FowlId } from '../../../data/livestock';
import type { Spot } from '../../navigation/Spot';
import type { BackyardPlace } from '../../pastimes/HomePlaces';
import type { Bounds, CollisionWorld, Point3 } from '../../physics/CollisionWorld';
import { yawTowards } from '../Fauna/AnimalBody';
import type { StockBody } from './StockBody';

/** The straw lies so much higher than the floor on which one walks: in the coop, and in the hut. */
const STRAW = { chicken: 0.1, duck: 0.05 } as const;
/** The ladder to the coop begins so far before its little door. */
const LADDER = 0.75;
/** Two of them on the ladder keep so far apart; and so far from the way in the others wait. */
const APART = 0.44;

/** A spot in a den: so far in from its door, and so far to the side of whoever comes in. */
type Berth = readonly [inwards: number, aside: number];

/**
 * Where each of them sleeps, against the middle of it. In the coop that is round the nest, `aside`
 * towards the back: along it the way in leads past the nest. Nobody lies on the eggs of the ducks.
 */
const BERTHS: Readonly<Record<FowlId, readonly Berth[]>> = {
  chicken: [
    [0.5, -0.34],
    [0.5, 0.04],
    [0.48, 0.42],
    [0.14, 0.44],
    [-0.2, 0.44],
  ],
  duck: [
    [0.3, -0.31],
    [0.32, 0],
    [0.3, 0.31],
    [-0.1, -0.27],
    [-0.1, 0.27],
  ],
};
/** Past the nest: corners of that way. */
const PAST_NEST: readonly Berth[] = [
  [-0.5, 0.12],
  [-0.36, 0.27],
  [0.3, 0.27],
];

/** The way from the ground before it to where somebody sleeps, with how far along each corner is. */
interface WayIn {
  readonly corners: readonly Point3[];
  readonly along: readonly number[];
  readonly length: number;
  /** Which way they look once they are there. */
  readonly yaw: number;
}

/** The coop, or the hut: how the fowls of a yard go in and out, one after the other. */
export class Den {
  /** Where they go in, on the ground. */
  readonly hatch: Spot;
  /** So far along the way in one is through the door. */
  readonly door: number;
  readonly #ways: readonly WayIn[];
  readonly #brooding: WayIn;
  /** Whoever is about to step onto the ladder; the others wait until they are up. */
  guest: object | null = null;

  constructor(id: FowlId, place: BackyardPlace, world: CollisionWorld) {
    const { hatch, nest, stand } = id === 'chicken' ? place.coop : place.hut;
    this.hatch = hatch;
    const box = place.solid.find((each) => holds(each, nest)) ?? around(nest);
    const land = world.terrainHeight(hatch.x, hatch.z);
    const middle = { x: (box.minX + box.maxX) / 2, z: (box.minZ + box.maxZ) / 2 };
    const door = {
      x: MathUtils.clamp(hatch.x, box.minX, box.maxX),
      z: MathUtils.clamp(hatch.z, box.minZ, box.maxZ),
    };
    // Straight in by the door; and to the side, away from where somebody stands to reach in.
    const [inX, inZ] = straight(door.x - hatch.x, door.z - hatch.z);
    const side = -inZ * (middle.x - stand.x) + inX * (middle.z - stand.z) < 0 ? -1 : 1;
    const [asideX, asideZ] = [-inZ * side, inX * side];
    const floor = nest.y - STRAW[id];
    const at = ([inwards, aside]: Berth, y = floor): Point3 => ({
      x: middle.x + inX * inwards + asideX * aside,
      y,
      z: middle.z + inZ * inwards + asideZ * aside,
    });
    const run = Math.hypot(door.x - hatch.x, door.z - hatch.z);
    const foot = MathUtils.clamp(1 - LADDER / Math.max(run, 1e-3), 0, 1);
    const isCoop = id === 'chicken';
    const outside: Point3[] = [{ ...hatch, y: land }];
    if (isCoop && foot > 0)
      outside.push({
        x: MathUtils.lerp(hatch.x, door.x, foot),
        y: land + 0.02,
        z: MathUtils.lerp(hatch.z, door.z, foot),
      });
    outside.push({ ...door, y: isCoop ? floor : land + 0.03 });
    this.#ways = BERTHS[id].map((berth) => {
      const past = isCoop ? PAST_NEST.slice(0, berth[0] > 0 ? 3 : 2) : [];
      const corners = [
        ...outside,
        ...past.map((each) => at(each)),
        at(berth, isCoop ? floor : nest.y - 0.03),
      ];
      // The hens look out by the front, the ducks by their door.
      const yaw = isCoop ? yawTowards(-asideX, -asideZ) : yawTowards(-inX, -inZ);
      return wayThrough(corners, yaw);
    });
    const { x, z } = nest;
    // She sits a little to the back of the nest: whoever reaches in finds the other eggs before her.
    const seat = { x: x + asideX * 0.07, y: nest.y - 0.035, z: z + asideZ * 0.07 };
    this.#brooding = wayThrough([...outside, seat], yawTowards(-asideX, -asideZ));
    this.door = this.#ways[0]?.along[outside.length - 1] ?? 0;
  }

  /** How far it is to where somebody sleeps, by their place among their kind. */
  depth(slot: number, broods: boolean): number {
    return this.#way(slot, broods).length;
  }

  /** Puts somebody so far along their way in, looking the way they go, or out once they are there. */
  place(body: StockBody, slot: number, broods: boolean, along: number, inwards: boolean): number {
    const { corners, along: marks, length, yaw } = this.#way(slot, broods);
    let corner = 1;
    while (corner < corners.length - 1 && along > (marks[corner] ?? 0)) corner += 1;
    const [from, to] = [corners[corner - 1], corners[corner]];
    if (!from || !to) return yaw;
    const start = marks[corner - 1] ?? 0;
    const share = MathUtils.clamp(
      (along - start) / Math.max((marks[corner] ?? 1) - start, 1e-3),
      0,
      1,
    );
    body.x = MathUtils.lerp(from.x, to.x, share);
    body.y = MathUtils.lerp(from.y, to.y, share);
    body.z = MathUtils.lerp(from.z, to.z, share);
    if (inwards && along >= length - 1e-3) return yaw;
    const way = inwards ? 1 : -1;
    return yawTowards((to.x - from.x) * way, (to.z - from.z) * way);
  }

  /** Whether somebody may go on along their way in or out, with others before them on the ladder. */
  isClear(
    self: { readonly along: number },
    others: Iterable<{ readonly along: number }>,
    way: number,
  ) {
    if (self.along > this.door + APART) return true;
    for (const other of others) {
      if (other === self || other.along <= 0 || other.along > this.door + APART) continue;
      const ahead = (other.along - self.along) * way;
      if (ahead > 0 && ahead < APART) return false;
    }
    return true;
  }

  #way(slot: number, broods: boolean): WayIn {
    return (broods ? undefined : this.#ways[slot % this.#ways.length]) ?? this.#brooding;
  }
}

const holds = ({ minX, maxX, minZ, maxZ }: Bounds, { x, z }: Spot): boolean =>
  x > minX && x < maxX && z > minZ && z < maxZ;

const around = ({ x, z }: Spot): Bounds => ({
  ...{ minX: x - 0.55, maxX: x + 0.55 },
  ...{ minZ: z - 0.55, maxZ: z + 0.55 },
});

/** The one of the four ways along the axes that comes closest to a direction. */
function straight(x: number, z: number): readonly [number, number] {
  return Math.abs(x) > Math.abs(z) ? [Math.sign(x), 0] : [0, Math.sign(z) || 1];
}

function wayThrough(corners: readonly Point3[], yaw: number): WayIn {
  const along = [0];
  for (const [index, { x, y, z }] of corners.entries()) {
    const last = corners[index - 1];
    if (last) along.push((along[index - 1] ?? 0) + Math.hypot(x - last.x, y - last.y, z - last.z));
  }
  return { corners, along, length: along[along.length - 1] ?? 0, yaw };
}
