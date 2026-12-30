import { SHELTER_CONFIG as CONFIG } from '../../data/storm';
import { createRandom } from '../../utils/createRandom';
import type { Bounds, CollisionWorld } from '../physics/CollisionWorld';
import { Footway } from './Footway';
import { before, entryOf, inBy, type HomeRoads, type HouseDoor, type Start } from './HomeRoads';
import type { Spot } from './Spot';

/** Where it stays dry: under the eaves of every house, and under the roofs that are everybody's. */
export interface ShelterPlan {
  readonly doors: readonly HouseDoor[];
  readonly roofs: readonly Bounds[];
}

/** The way to a dry place, and which way one looks from there. */
export interface ShelterTrip {
  readonly way: Footway;
  /** The door that they go in by; null for whoever stays outside, under the roof. */
  readonly door: HouseDoor | null;
  readonly yaw: number;
  /** Their place is free again. */
  readonly leave: () => void;
}

/** A spot to stand on under a roof, beside a waypoint. */
interface Stand extends Spot {
  readonly yaw: number;
  /** How far it is from the waypoint. */
  readonly lead: number;
  taken: boolean;
}

/** All that is dry and can be got to from one waypoint. */
interface Place {
  readonly node: number;
  readonly stands: Stand[];
  readonly door: HouseDoor | null;
}

/** Something overhead is no lower, and no higher, than this over the floor. */
const OVERHEAD = { low: 1.75, high: 7, floor: 0.9 } as const;
/** What somebody takes up who stands there, and what they step over. */
const BODY = { radius: 0.27, step: 0.45, height: 1.5 } as const;
/** Before a house: so far from the wall, and so far to either side of its door. */
const EAVES = { out: [0.62, 1.15], along: [0.95, 1.8, 2.65, -0.95, -1.8, -2.65] } as const;
/** Under a large roof people stand where they can look out, in rows that are not quite straight. */
const EDGE = [1.3, 1.9, 2.6] as const;
const ROW = { pitch: 1.05, crooked: 0.24 } as const;
const WAYS_OUT = 12;
const WAYS_IN = 8;
/** So many of those who live behind a door go in rather than stand before it. */
const GO_IN = 0.4;
/** So many spots are looked at in one step. */
const LOOKS = 10;
/** Whoever is in deep water looks for land this far off, in steps of so much. */
const LAND = { reach: 70, step: 2, ways: 16 } as const;
const SEED = 919;

/**
 * Whether there is something over a spot that keeps the rain off, higher than `low` over it: the
 * rain that is drawn has to agree.
 */
export function isCovered(
  world: Pick<CollisionWorld, 'groundHeight' | 'terrainHeight' | 'isCircleFree' | 'skyHeight'>,
  x: number,
  z: number,
  low: number = OVERHEAD.low,
): boolean {
  const floor = world.groundHeight(x, z, 0.1, world.terrainHeight(x, z) + OVERHEAD.floor);
  if (world.isCircleFree(x, z, 0.05, floor + low, floor + OVERHEAD.high)) return false;
  return world.skyHeight(x, z) > floor + low;
}

/**
 * Every dry place of a village and the shortest way to one: whoever asks is led under the nearest
 * roof that still has room, by lanes that can be walked, or through the door of a house. It is
 * worked out a little at a time, long before it rains.
 */
export class Shelters {
  readonly #world: CollisionWorld;
  readonly #roads: HomeRoads;
  readonly #places = new Map<number, Place>();
  #work: Generator<undefined> | null;
  /** Per waypoint: how far it is to the nearest place with room, and which waypoint comes next. */
  readonly #far: Float64Array;
  readonly #next: Int16Array;
  /** Whether a place has been filled, or left, since that was worked out. */
  #stale = true;

  constructor(world: CollisionWorld, roads: HomeRoads, plan: ShelterPlan) {
    [this.#world, this.#roads] = [world, roads];
    this.#far = new Float64Array(roads.graph.size);
    this.#next = new Int16Array(roads.graph.size);
    this.#work = this.#look(plan);
  }

  /** How many can stand under a roof altogether, as far as that is known by now. */
  get room(): number {
    let room = 0;
    for (const { stands } of this.#places.values()) room += stands.length;
    return room;
  }

  /** Whether all of it has been worked out. */
  get ready(): boolean {
    return this.#work === null;
  }

  /** Works out a little more of it. */
  prepare(): void {
    if (this.#work?.next().done === true) this.#work = null;
  }

  isCovered(x: number, z: number): boolean {
    return isCovered(this.#world, x, z);
  }

  /**
   * The first steps from a spot, out from behind a counter or out of the water: null for whoever
   * cannot get anywhere on foot. It takes a while, and can be worked out ahead of time.
   */
  setOut(from: Spot, afloat = false): Start | null {
    const shore = afloat ? this.#shoreFrom(from) : null;
    if (afloat && !shore) return null;
    const start = this.#roads.setOut(shore ?? from);
    if (!start || !shore) return start;
    return { corners: [{ x: from.x, z: from.z }, ...start.corners], nodes: start.nodes };
  }

  /** From a spot to the nearest dry place, which is theirs from now on; null if there is none. */
  lead(from: Spot, seed: number, start: Start | null = this.setOut(from)): ShelterTrip | null {
    while (this.#work) this.prepare();
    if (!start) return null;
    if (this.#stale) this.#aim();
    const [node, meters] = entryOf(start, this.#far);
    if (meters === Infinity) return null;
    let last = node;
    for (let at = node; at >= 0; at = this.#next[at] ?? -1) last = at;
    const place = this.#places.get(last);
    if (!place) return null;
    const random = createRandom(seed * 57 + SEED);
    const line = this.#roads.follow(start, node, this.#next, random() * 2 - 1);
    const { door } = place;
    const free = place.stands.filter(({ taken }) => !taken);
    const stand = free[Math.floor(random() * free.length)];
    if (door?.swings === true && (!stand || random() < GO_IN)) {
      line.push(...inBy(door));
      return { way: new Footway(line), door, yaw: door.yaw, leave: () => undefined };
    }
    if (!stand) return null;
    line.push({ x: stand.x, z: stand.z });
    this.#take(place, stand, true);
    let theirs = true;
    const leave = (): void => {
      if (theirs) this.#take(place, stand, false);
      theirs = false;
    };
    return { way: new Footway(line), door: null, yaw: stand.yaw, leave };
  }

  #take(place: Place, stand: Stand, taken: boolean): void {
    const before = hasRoom(place);
    stand.taken = taken;
    if (hasRoom(place) !== before) this.#stale = true;
  }

  /** The nearest places with room, and the way there from everywhere. */
  #aim(): void {
    this.#stale = false;
    this.#far.fill(Infinity);
    for (const place of this.#places.values())
      if (hasRoom(place))
        this.#far[place.node] = Math.min(
          ...place.stands.filter(({ taken }) => !taken).map(({ lead }) => lead),
          place.door?.swings === true ? 2 : Infinity,
        );
    this.#roads.graph.spread(this.#far, this.#next);
  }

  *#look({ doors, roofs }: ShelterPlan): Generator<undefined> {
    const random = createRandom(SEED);
    let looks = 0;
    for (const door of doors) {
      const foot = this.#roads.graph.waypoints.findIndex(({ id }) => id === `door-${door.id}`);
      if (foot < 0) continue;
      const place: Place = { node: foot, stands: [], door };
      for (const along of EAVES.along) {
        const out = EAVES.out[along > 0 ? 0 : 1] + random() * 0.12;
        const { x, z } = before(door, out);
        const at = { x: x + Math.cos(door.yaw) * along, z: z - Math.sin(door.yaw) * along };
        this.#stand(place, at, door.yaw);
        looks += 1;
        if (looks % LOOKS === 0) yield;
      }
      this.#places.set(foot, place);
    }
    for (const { minX, maxX, minZ, maxZ } of roofs)
      for (let x = minX; x <= maxX; x += ROW.pitch)
        for (let z = minZ; z <= maxZ; z += ROW.pitch) {
          const [aside, on] = [random() - 0.5, random() - 0.5].map((off) => off * ROW.crooked);
          this.#findNode({ x: x + (aside ?? 0), z: z + (on ?? 0) });
          looks += 1;
          if (looks % LOOKS === 0) yield;
        }
  }

  /** Under a large roof: whoever can stand at a spot gets there from the nearest waypoint. */
  #findNode(at: Spot): void {
    const yaw = this.#isDry(at) && this.#isWellIn(at) ? this.#wayOut(at) : null;
    if (yaw === null) return;
    let [node, least] = [-1, Infinity];
    for (const [each, meters] of this.#roads.inSight(at))
      if (meters < least) [node, least] = [each, meters];
    if (node < 0) return;
    let place = this.#places.get(node);
    if (!place) this.#places.set(node, (place = { node, stands: [], door: null }));
    this.#stand(place, at, yaw);
  }

  #stand(place: Place, at: Spot, yaw: number): void {
    const from = this.#roads.graph.waypoints[place.node];
    if (!from || !this.#isDry(at) || !this.#roads.canWalk(from, at)) return;
    const { apart } = CONFIG;
    for (const { stands } of this.#places.values())
      if (stands.some(({ x, z }) => Math.hypot(x - at.x, z - at.z) < apart)) return;
    const lead = Math.hypot(from.x - at.x, from.z - at.z);
    place.stands.push({ ...at, yaw, lead, taken: false });
  }

  /** Whether somebody can stand there, with a roof over their head. */
  #isDry({ x, z }: Spot): boolean {
    const world = this.#world;
    if (!this.isCovered(x, z)) return false;
    const y = world.groundHeight(x, z, 0.1, world.terrainHeight(x, z) + OVERHEAD.floor);
    if (world.isMire({ x, y, z })) return false;
    return world.isCircleFree(x, z, BODY.radius, y + BODY.step, y + BODY.height);
  }

  /** Whether the roof goes on for a while on all sides: at its very edge one gets wet all the same. */
  #isWellIn({ x, z }: Spot): boolean {
    for (let way = 0; way < WAYS_IN; way += 1) {
      const angle = (way / WAYS_IN) * Math.PI * 2;
      const { inside } = CONFIG;
      if (!this.isCovered(x + Math.cos(angle) * inside, z + Math.sin(angle) * inside)) return false;
    }
    return true;
  }

  /** Which way one looks out into the rain; null for a spot that is too far in for it. */
  #wayOut({ x, z }: Spot): number | null {
    for (const off of EDGE)
      for (let way = 0; way < WAYS_OUT; way += 1) {
        const yaw = (way / WAYS_OUT) * Math.PI * 2;
        if (!this.isCovered(x - Math.sin(yaw) * off, z - Math.cos(yaw) * off)) return yaw;
      }
    return null;
  }

  /** Straight to the nearest spot on dry land. */
  #shoreFrom({ x, z }: Spot): Spot | null {
    const world = this.#world;
    for (let off: number = LAND.step; off <= LAND.reach; off += LAND.step)
      for (let way = 0; way < LAND.ways; way += 1) {
        const angle = (way / LAND.ways) * Math.PI * 2;
        const at = { x: x + Math.cos(angle) * off, z: z + Math.sin(angle) * off };
        const y = world.terrainHeight(at.x, at.z);
        if (!world.isMire({ ...at, y }) && this.#roads.inSight(at).length > 0) return at;
      }
    return null;
  }
}

/** Whether there is room for one more: behind a door that is theirs there always is. */
const hasRoom = ({ stands, door }: Place): boolean =>
  door?.swings === true || stands.some(({ taken }) => !taken);
