import { wrapAngle } from '../entities/Fauna/AnimalBody';
import type { Bounds, CollisionWorld } from '../physics/CollisionWorld';
import { Footway } from './Footway';
import { NavGraph, type Link, type Waypoint } from './NavGraph';
import type { Spot } from './Spot';

/** The front door of a house: its middle in the wall, whose outside looks along -Z of `yaw`. */
export interface HouseDoor extends Spot {
  readonly id: string;
  readonly yaw: number;
  /** How many of the crowd live behind it. */
  readonly beds: number;
  /** Whether it is a double door that swings open; the others are slipped through. */
  readonly swings: boolean;
}

/** What the ways home are made of. */
export interface HomeRoadPlan {
  /** Lanes and yards that are laid out already, with the links between them. */
  readonly lanes: Pick<NavGraph, 'waypoints' | 'links'>;
  /** Roads and footpaths, each as a line of spots. */
  readonly roads: readonly (readonly Spot[])[];
  /** Open ground that is crossed anywhere, and how far apart its waypoints are. */
  readonly greens: readonly (Bounds & { readonly pitch: number })[];
  readonly doors: readonly HouseDoor[];
  /** Where the roads go on to other hamlets: whoever has no door here goes that way. */
  readonly beyond: readonly (Spot & { readonly id: string })[];
}

/** Where somebody goes, and how. */
export interface Trip {
  readonly way: Footway;
  /** The door that they go in by; null for whoever lives beyond. */
  readonly door: HouseDoor | null;
}

/** The way home, to a door or to the end of a road that is known by its name. */
export interface HomeTrip extends Trip {
  readonly to: string;
}

/** A person on foot: how wide, what they step over, and how tall. */
const BODY = { radius: 0.24, step: 0.45, height: 1.5 } as const;
/** The ground is felt for with so wide a foot; a deck is no higher than this above the land. */
const FOOT = 0.1;
const DECK = 0.9;
/** Farther apart than this two spots are not linked, nor is anybody's way to the first of them. */
const REACH = 11;
/** Between a waypoint of open ground and whatever stands there is so much room. */
const ELBOW = 0.45;
/** The ground is looked at so often, in meters, and nobody jumps down farther than this. */
const LOOK = { every: 0.9, drop: 0.7 } as const;
/** Before a door: the foot of the veranda, the sill, and where nobody sees one any more. */
const DOORWAY = { foot: 2.15, sill: 0.45, inside: -0.75 } as const;
/** People keep to one side or the other of the middle of a road: this far, where there is room. */
const SIDES = [1.15, 0.75, 0.4] as const;
/**
 * Whoever is hemmed in looks for a way out on a grid like this, no farther than so many cells. To
 * get past a counter, which is no higher than this, takes as long as so many cells.
 */
const MAZE = { cell: 0.4, reach: 28, counter: 1.1, effort: 6 } as const;
const AROUND = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

interface Goal {
  readonly id: string;
  readonly node: number;
  readonly door: HouseDoor | null;
  /** Per waypoint how far it is from there, and which one comes next; worked out when needed. */
  tree: { readonly far: Float64Array; readonly next: Int16Array } | null;
}

/**
 * The ways by which people go home in the evening: the lanes of the hamlet, the roads between the
 * fields and the open ground of the squares, put together into one net, with the door of every
 * house on it. Whoever asks gets a way that can be walked, from where they are to their door.
 */
export class HomeRoads {
  readonly graph: NavGraph;
  readonly #world: CollisionWorld;
  readonly #goals: readonly Goal[];
  /** Waypoints by squares of `REACH`. */
  readonly #squares = new Map<string, number[]>();
  /** Of so many goals the ways have been worked out ahead of time. */
  #prepared = 0;
  /** How far to either side of a link there is room, by the two waypoints it joins. */
  readonly #rooms = new Map<number, number>();

  constructor(world: CollisionWorld, { lanes, roads, greens, doors, beyond }: HomeRoadPlan) {
    this.#world = world;
    const waypoints: Waypoint[] = [...lanes.waypoints];
    const links: Link[] = [...lanes.links];
    const laid = waypoints.length;
    roads.forEach((road, index) => {
      road.forEach(({ x, z }, at) => {
        waypoints.push({ id: `road-${String(index)}-${String(at)}`, x, z });
      });
    });
    greens.forEach((green, index) => {
      waypoints.push(...this.#strew(green, `green-${String(index)}`));
    });
    const goals: Goal[] = [];
    for (const door of doors) {
      goals.push({ id: door.id, node: waypoints.length, door, tree: null });
      waypoints.push({ id: `door-${door.id}`, ...before(door, DOORWAY.foot) });
    }
    for (const { id, x, z } of beyond) {
      goals.push({ id: `beyond-${id}`, node: waypoints.length, door: null, tree: null });
      waypoints.push({ id: `beyond-${id}`, x, z });
    }
    this.#goals = goals;
    waypoints.forEach((spot, index) => {
      const key = squareOf(spot.x, spot.z);
      const square = this.#squares.get(key);
      if (square) square.push(index);
      else this.#squares.set(key, [index]);
    });
    for (let index = laid; index < waypoints.length; index += 1) {
      const from = waypoints[index];
      if (!from) continue;
      for (const other of this.#near(from)) {
        const to = waypoints[other];
        // Each pair once; those of the lanes are linked already.
        if (!to || (other >= laid && other >= index)) continue;
        if (Math.hypot(to.x - from.x, to.z - from.z) > REACH) continue;
        if (this.canWalk(from, to)) links.push([other, index]);
      }
    }
    this.graph = new NavGraph(waypoints, links);
  }

  /**
   * The way home of somebody at a spot, whom `random` tells apart from their neighbours: through
   * the door of a house with a bed left, `taken` says how many are gone. Only if there is none, or
   * for some of those who have a `long` evening before them, out along a road. Null for whoever
   * cannot get anywhere on foot.
   */
  leadHome(
    from: Spot,
    random: () => number,
    taken: (door: HouseDoor) => number,
    long = false,
  ): HomeTrip | null {
    const start = this.setOut(from);
    if (!start) return null;
    let best: { goal: Goal; node: number } | null = null;
    let least = Infinity;
    // Which side of the road they keep to, and which house is theirs.
    const side = random() * 2 - 1;
    for (const goal of this.#goals) {
      const whim = random();
      const gone = goal.door ? taken(goal.door) : 0;
      if (goal.door && gone >= goal.door.beds) continue;
      const [node, length] = entryOf(start, this.#treeOf(goal).far);
      if (length === Infinity) continue;
      const effort = goal.door
        ? length * (0.75 + whim * 0.5) + gone * CROWDED
        : ELSEWHERE.effort * (0.6 + whim) +
          Math.max(length - ELSEWHERE.far, ELSEWHERE.near - length, 0) * 2 +
          (long ? 0 : HOMELESS);
      if (effort >= least) continue;
      least = effort;
      best = { goal, node };
    }
    return best && this.#trip(start, best.node, best.goal, side);
  }

  /** Works out one of the ways that are still to be worked out: ahead of time, a little a step. */
  prepare(): void {
    const goal = this.#goals[this.#prepared];
    if (!goal) return;
    this.#prepared += 1;
    this.#treeOf(goal);
  }

  /**
   * The way from a spot to a door, or to the end of a road, on one `side` of the lanes, -1 to 1, or
   * down their middle; null if there is none.
   */
  leadTo(id: string, from: Spot, side = 0): HomeTrip | null {
    const goal = this.#goals.find((each) => each.id === id);
    const start = this.setOut(from);
    if (!goal || !start) return null;
    const [node, length] = entryOf(start, this.#treeOf(goal).far);
    return length === Infinity ? null : this.#trip(start, node, goal, side);
  }

  /**
   * From the end of a road on to the end of another one, for whoever came there facing `yaw` and
   * walks on: the way that turns off least from where they are going.
   */
  leadOn(id: string, from: Spot, yaw: number, side = 0): HomeTrip | null {
    const start = this.setOut(from);
    if (!start) return null;
    let best: HomeTrip | null = null;
    let least = Infinity;
    const footing = { x: 0, z: 0, yaw: 0 };
    for (const goal of this.#goals) {
      if (goal.door || goal.id === id) continue;
      const [node, length] = entryOf(start, this.#treeOf(goal).far);
      if (length === Infinity || length < ONWARD.least) continue;
      const trip = this.#trip(start, node, goal, side);
      trip.way.at(ONWARD.look, footing);
      const [dx, dz] = [footing.x - from.x, footing.z - from.z];
      const off = Math.abs(wrapAngle(Math.atan2(-dx, -dz) - yaw));
      const effort = off * ONWARD.turn + length;
      if (effort >= least) continue;
      least = effort;
      best = trip;
    }
    return best;
  }

  /** Whether one can walk straight from one spot to another: nothing in between, and no water. */
  canWalk(from: Spot, to: Spot, room = 0): boolean {
    const world = this.#world;
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const steps = Math.max(Math.ceil(length / LOOK.every), 1);
    const start = this.#floorAt(from.x, from.z);
    const isClear = (lowest: number, highest: number): boolean =>
      world.isSegmentClear(
        ...([from.x, from.z, to.x, to.z, BODY.radius + room] as const),
        ...([lowest + BODY.step, highest + BODY.height] as const),
      );
    // What is in the way is found much sooner than a hole in the ground.
    if (!isClear(start, start)) return false;
    let floor = start;
    let [low, high] = [floor, floor];
    for (let step = 1; step <= steps; step += 1) {
      const share = step / steps;
      const [x, z] = [from.x + (to.x - from.x) * share, from.z + (to.z - from.z) * share];
      const y = world.groundHeight(x, z, FOOT, floor + BODY.step);
      if (y < floor - LOOK.drop || world.isMire({ x, y, z })) return false;
      floor = y;
      [low, high] = [Math.min(low, y), Math.max(high, y)];
    }
    return (low === start && high === start) || isClear(low, high);
  }

  /** Waypoints strewn over open ground, wherever there is room to stand. */
  #strew({ minX, maxX, minZ, maxZ, pitch }: HomeRoadPlan['greens'][number], id: string) {
    const strewn: Waypoint[] = [];
    const [columns, rows] = [(maxX - minX) / pitch, (maxZ - minZ) / pitch].map(Math.round);
    for (let i = 0; i <= (columns ?? 0); i += 1)
      for (let j = 0; j <= (rows ?? 0); j += 1) {
        const [x, z] = [minX + i * pitch, minZ + j * pitch];
        if (this.#hasRoom(x, z, BODY.radius + ELBOW))
          strewn.push({ id: `${id}-${String(i)}-${String(j)}`, x, z });
      }
    return strewn;
  }

  /** What somebody stands on at a spot: the land, or a floor or a deck not far above it. */
  #floorAt(x: number, z: number): number {
    const world = this.#world;
    return world.groundHeight(x, z, FOOT, world.terrainHeight(x, z) + DECK);
  }

  #hasRoom(x: number, z: number, radius: number): boolean {
    const world = this.#world;
    const y = this.#floorAt(x, z);
    if (world.isMire({ x, y, z })) return false;
    return world.isCircleFree(x, z, radius, y + BODY.step, y + BODY.height);
  }

  /** The waypoints round a spot, no farther than `REACH` and some that are. */
  *#near({ x, z }: Spot): Generator<number> {
    for (let i = -1; i <= 1; i += 1)
      for (let j = -1; j <= 1; j += 1)
        yield* this.#squares.get(squareOf(x + i * REACH, z + j * REACH)) ?? [];
  }

  /** The first steps from a spot: the corners up to where some waypoints can be walked to. */
  setOut(from: Spot): Start | null {
    return this.#squeezeOut(from);
  }

  /** Every waypoint that can be walked to straight from a spot, and how far it is. */
  inSight(from: Spot): [node: number, meters: number][] {
    const seen: [number, number][] = [];
    for (const node of this.#near(from)) {
      const to = this.graph.waypoints[node];
      if (!to) continue;
      const meters = Math.hypot(to.x - from.x, to.z - from.z);
      if (meters <= REACH && this.canWalk(from, to)) seen.push([node, meters]);
    }
    return seen;
  }

  /** Out from behind a counter or between stools: the easiest way to where the open begins. */
  #squeezeOut(from: Spot): Start | null {
    const { cell, reach, effort } = MAZE;
    interface Cell {
      readonly i: number;
      readonly j: number;
      readonly back: Cell | null;
    }
    const spotOf = ({ i, j }: Pick<Cell, 'i' | 'j'>): Spot => ({
      x: from.x + i * cell,
      z: from.z + j * cell,
    });
    const keyOf = ({ i, j }: Pick<Cell, 'i' | 'j'>): number => i * (2 * reach + 1) + j;
    const known = new Set<number>();
    // What one stands on in a cell is asked from all sides.
    const floors = new Map<number, number>();
    const floorOf = (cell: Pick<Cell, 'i' | 'j'>, { x, z }: Spot): number => {
      const key = keyOf(cell);
      let floor = floors.get(key);
      if (floor === undefined) floors.set(key, (floor = this.#floorAt(x, z)));
      return floor;
    };
    // The cells that are so many steps away, and those that take longer.
    const rounds: Cell[][] = [[{ i: 0, j: 0, back: null }]];
    for (let round = 0; round < rounds.length; round += 1) {
      for (const here of rounds[round] ?? []) {
        const key = keyOf(here);
        if (known.has(key)) continue;
        known.add(key);
        const spot = spotOf(here);
        const nodes = this.inSight(spot);
        if (nodes.length > 0) {
          const corners: Spot[] = [];
          for (let step: Cell | null = here; step; step = step.back) corners.unshift(spotOf(step));
          return { corners: this.#straighten(corners), nodes };
        }
        for (const [di, dj] of AROUND) {
          const [i, j] = [here.i + di, here.j + dj];
          if (Math.max(Math.abs(i), Math.abs(j)) > reach || known.has(keyOf({ i, j }))) continue;
          const next = spotOf({ i, j });
          const floor = floorOf({ i, j }, next);
          const steps = this.#isPassable(spot, next, floor)
            ? 1
            : this.#isPassable(spot, next, floor, MAZE.counter)
              ? effort
              : 0;
          if (steps > 0) (rounds[round + steps] ??= []).push({ i, j, back: here });
        }
      }
    }
    return null;
  }

  /** One can wade, and squeeze by, for the first few steps; and lift what is no higher than so. */
  #isPassable(from: Spot, to: Spot, floor: number, over: number = BODY.step): boolean {
    const [low, high] = [floor + over, floor + BODY.height];
    return this.#world.isSegmentClear(from.x, from.z, to.x, to.z, BODY.radius * 0.7, low, high);
  }

  /** Leaves out the corners that nobody would turn at. */
  #straighten(corners: readonly Spot[]): Spot[] {
    const [first] = corners;
    if (!first) return [];
    const kept = [first];
    for (let at = 0; at < corners.length - 1;) {
      const from = corners[at];
      let next = at + 1;
      for (let far = corners.length - 1; from && far > next; far -= 1) {
        const to = corners[far];
        if (to && this.#isPassable(from, to, this.#floorAt(to.x, to.z))) next = far;
      }
      const corner = corners[next];
      if (corner) kept.push(corner);
      at = next;
    }
    return kept;
  }

  #treeOf(goal: Goal): NonNullable<Goal['tree']> {
    if (goal.tree) return goal.tree;
    const far = new Float64Array(this.graph.size).fill(Infinity);
    const next = new Int16Array(this.graph.size);
    far[goal.node] = 0;
    this.graph.spread(far, next);
    return (goal.tree = { far, next });
  }

  /** Along the waypoints to a goal, and in by its door. */
  #trip(start: Start, node: number, goal: Goal, side: number): HomeTrip {
    const line = this.follow(start, node, this.#treeOf(goal).next, side);
    const { id, door } = goal;
    if (door) line.push(...inBy(door));
    return { to: id, way: new Footway(line), door };
  }

  /**
   * From the first steps on from waypoint to waypoint, each of which knows the `next` one, as far
   * to the `side`, -1 to 1, as there is room for.
   */
  follow({ corners }: Start, node: number, next: Int16Array, side: number): Spot[] {
    const chain: number[] = [];
    for (let at = node; at >= 0; at = next[at] ?? -1) chain.push(at);
    const spots = chain.flatMap((index) => this.graph.waypoints[index] ?? []);
    const line: Spot[] = [...corners];
    spots.forEach((spot, index) => {
      const [before, after] = [spots[index - 1], spots[index + 1]];
      if (!before || !after || side === 0) {
        line.push({ x: spot.x, z: spot.z });
        return;
      }
      const room = Math.min(
        this.#roomBeside(chain[index - 1] ?? -1, chain[index] ?? -1),
        this.#roomBeside(chain[index] ?? -1, chain[index + 1] ?? -1),
      );
      const [dx, dz] = [after.x - before.x, after.z - before.z];
      const length = Math.max(Math.hypot(dx, dz), 1e-6);
      const off = (side * room) / length;
      line.push({ x: spot.x - dz * off, z: spot.z + dx * off });
    });
    return line;
  }

  /** How far to either side of a link one can walk along it. */
  #roomBeside(one: number, other: number): number {
    const key = Math.min(one, other) * this.graph.size + Math.max(one, other);
    const known = this.#rooms.get(key);
    if (known !== undefined) return known;
    const [from, to] = [this.graph.waypoints[one], this.graph.waypoints[other]];
    const room = from && to ? (SIDES.find((each) => this.#isWide(from, to, each)) ?? 0) : 0;
    this.#rooms.set(key, room);
    return room;
  }

  #isWide(from: Spot, to: Spot, room: number): boolean {
    if (!this.canWalk(from, to, room)) return false;
    const [dx, dz] = [to.x - from.x, to.z - from.z];
    const length = Math.max(Math.hypot(dx, dz), 1e-6);
    const [asideX, asideZ] = [(-dz / length) * room, (dx / length) * room];
    // Nor off the edge of a dyke, or into the ditch.
    return [1, -1].every((side) =>
      this.canWalk(
        { x: from.x + asideX * side, z: from.z + asideZ * side },
        { x: to.x + asideX * side, z: to.z + asideZ * side },
      ),
    );
  }
}

/** Every one who lives in a house already makes it so much farther away, in meters. */
const CROWDED = 7;
/**
 * What it takes to live elsewhere: as much as a walk of so many meters. Nobody lives nearer, or
 * farther, than this if they can help it.
 */
const ELSEWHERE = { effort: 105, near: 50, far: 190 } as const;
/**
 * Whoever walks on past the end of a road goes at least so far, in meters. Where the way leads is
 * seen so many meters ahead; and to turn by one radian is as bad as so many meters more.
 */
const ONWARD = { least: 30, look: 9, turn: 160 } as const;
/** And whoever sets off when it gets dark goes to any house rather than out along the roads. */
const HOMELESS = 1e4;

/** The first steps of a way, and the waypoints that can be walked to from the last of them. */
export interface Start {
  readonly corners: readonly Spot[];
  readonly nodes: readonly (readonly [node: number, meters: number])[];
}

/** By which of the first waypoints a goal is nearest, and how far that is altogether. */
export function entryOf(
  { nodes }: Start,
  far: Float64Array,
): readonly [node: number, meters: number] {
  let [best, least] = [-1, Infinity];
  for (const [node, meters] of nodes) {
    const length = meters + (far[node] ?? Infinity);
    if (length < least) [best, least] = [node, length];
  }
  return [best, least];
}

const squareOf = (x: number, z: number): string =>
  `${String(Math.floor(x / REACH))}|${String(Math.floor(z / REACH))}`;

/** Over the sill of a door, and on until nobody sees one any more. */
export const inBy = (door: HouseDoor): readonly Spot[] => [
  before(door, DOORWAY.sill),
  before(door, DOORWAY.inside),
];

/** A spot so many meters outside a door. */
export function before({ x, z, yaw }: HouseDoor, meters: number): Spot {
  return { x: x - Math.sin(yaw) * meters, z: z - Math.cos(yaw) * meters };
}
