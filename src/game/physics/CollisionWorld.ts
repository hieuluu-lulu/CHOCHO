import type { Vector3 } from 'three';
import type { Solid } from './Solid';
import { FLAT_TERRAIN, MIRE_DEPTH, type Terrain } from './Terrain';

/** Horizontal limits of the playable area. */
export interface Bounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/** A position in space; a `Vector3` is one. */
export interface Point3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

const MAX_PUSH_ITERATIONS = 4;
const EPSILON = 1e-6;
/** Below this height something has gone wrong, whatever the horizontal position. */
const KILL_HEIGHT = -5;
/**
 * A body that rests against a wall is not exactly its radius away from it, so a spot counts as
 * free while it overlaps a solid by less than this.
 */
const CONTACT_SKIN = 0.02;
/** A body touching a solid may still move along it; this much of its heading may point inwards. */
const INWARD_TOLERANCE = 0.02;

/** Solids are looked up by squares of the ground this wide, in meters. */
const CELL = 8;
/** Whatever is asked about no farther than this from a spot is found in the square of the spot. */
const CELL_MARGIN = 1.5;
/** More squares than the widest world has in a row. */
const CELL_STRIDE = 4096;
const cellOf = (x: number, z: number): number =>
  Math.floor(x / CELL) * CELL_STRIDE + Math.floor(z / CELL);
const NO_SOLIDS: readonly Solid[] = [];

/** Half of what a solid takes up along X and along Z, however it is turned. */
function extentOf(solid: Solid): readonly [x: number, z: number] {
  if (solid.kind === 'cylinder') return [solid.radius, solid.radius];
  const [cos, sin] = [Math.abs(Math.cos(solid.yaw)), Math.abs(Math.sin(solid.yaw))];
  return [solid.halfX * cos + solid.halfZ * sin, solid.halfX * sin + solid.halfZ * cos];
}

/**
 * Collision geometry, static but for a few movers, on the lie of the land, which is a plane at
 * y = 0 unless a terrain is given; queried by upright round characters and by the camera. Hardly
 * any query allocates.
 */
export class CollisionWorld {
  readonly #solids: Solid[];
  /** What blocks the view: every solid that is not an invisible barrier. */
  readonly #opaque: Solid[];
  /** What the camera does not get out of at the back. */
  readonly #hollow: readonly Solid[];
  readonly #bounds: Bounds;
  readonly #terrain: Terrain;
  /** The solids that reach into each square or stand close to it, in their original order. */
  readonly #cells = new Map<number, Solid[]>();
  /** The squares in which each mover is filed. */
  readonly #moving = new Map<Solid, readonly Solid[][]>();
  // Results of the last #measure call.
  #distance = 0;
  #normalX = 0;
  #normalZ = 0;
  // Part of the ray that is still inside the solid while #rayEntry clips it.
  #enter = 0;
  #exit = 0;
  /** Direction of the sight line being tested; reused so that queries do not allocate. */
  readonly #sight = { x: 0, y: 0, z: 0 };

  constructor(solids: readonly Solid[], bounds: Bounds, terrain: Terrain = FLAT_TERRAIN) {
    this.#solids = [...solids];
    this.#opaque = solids.filter((solid) => solid.unseen !== true);
    this.#hollow = solids.filter((solid) => solid.hollow === true);
    this.#bounds = bounds;
    this.#terrain = terrain;
    for (const solid of solids) this.#file(solid);
  }

  /**
   * Adds something solid whose owner moves it about, like a grazing buffalo or a boat. It has to
   * stay within the given part of the ground, where it is looked for from now on.
   */
  addMover(solid: Solid, room: Bounds): void {
    this.#solids.push(solid);
    if (solid.unseen !== true) this.#opaque.push(solid);
    this.#moving.set(solid, this.#fileMover(solid, room));
  }

  /** From now on a mover keeps to another part of the ground. */
  moveMover(solid: Solid, room: Bounds): void {
    const cells = this.#moving.get(solid);
    if (!cells) return;
    for (const cell of cells) {
      const at = cell.indexOf(solid);
      if (at >= 0) cell.splice(at, 1);
    }
    this.#moving.set(solid, this.#fileMover(solid, room));
  }

  #fileMover(solid: Solid, { minX, maxX, minZ, maxZ }: Bounds): readonly Solid[][] {
    const [reachX, reachZ] = extentOf(solid);
    const reach = Math.max(reachX, reachZ) + CELL_MARGIN;
    return this.#fileWithin(solid, minX - reach, maxX + reach, minZ - reach, maxZ + reach);
  }

  /** Height of the bare land at a spot, whatever stands on it. */
  terrainHeight(x: number, z: number): number {
    return this.#terrain.heightAt(x, z);
  }

  /** Height of what one sees at a spot from above: the bare land, or the sea that covers it. */
  surfaceHeight(x: number, z: number): number {
    const land = this.#terrain.heightAt(x, z);
    return Math.max(land, this.#terrain.waterAt?.(x, z) ?? land);
  }

  /** How high the sea stands over somebody's feet; 0 wherever there is none. */
  depthOver({ x, y, z }: Point3): number {
    const water = this.#terrain.waterAt?.(x, z) ?? null;
    return water === null ? 0 : Math.max(water - y, 0);
  }

  /** Whether somebody at a spot is up to the ankles in mud or water, and not on something above. */
  isMire({ x, y, z }: Point3): boolean {
    const water = this.#terrain.waterAt?.(x, z) ?? null;
    if (water !== null) return y < water + MIRE_DEPTH;
    const mire = this.#terrain.mireAt?.(x, z) ?? MIRE_DEPTH;
    return y < mire && this.#terrain.heightAt(x, z) < mire;
  }

  isOutOfBounds({ x, y, z }: Point3): boolean {
    const { minX, maxX, minZ, maxZ } = this.#bounds;
    return x < minX || x > maxX || z < minZ || z > maxZ || y < KILL_HEIGHT;
  }

  /**
   * Pushes a circle out of every solid that overlaps the height range and removes the velocity that
   * points into them, so movement slides along walls. Returns false if no free spot was found.
   */
  resolveCircle(
    position: Vector3,
    velocity: Vector3,
    radius: number,
    minY: number,
    maxY: number,
  ): boolean {
    for (let iteration = 0; iteration < MAX_PUSH_ITERATIONS; iteration += 1) {
      let pushed = false;
      for (const solid of this.#near(position.x, position.z, radius)) {
        if (solid.maxY <= minY || solid.minY >= maxY) continue;
        this.#measure(solid, position.x, position.z);
        const overlap = radius - this.#distance;
        if (overlap <= EPSILON) continue;
        pushed = true;
        position.x += this.#normalX * overlap;
        position.z += this.#normalZ * overlap;
        const inward = velocity.x * this.#normalX + velocity.z * this.#normalZ;
        if (inward < 0) {
          velocity.x -= this.#normalX * inward;
          velocity.z -= this.#normalZ * inward;
        }
      }
      if (!pushed) return true;
    }
    return false;
  }

  /** Height of the highest surface under the circle that is not above `maxHeight`. */
  groundHeight(x: number, z: number, radius: number, maxHeight: number): number {
    let height = this.#terrain.heightAt(x, z);
    for (const solid of this.#near(x, z, radius)) {
      if (solid.maxY <= height || solid.maxY > maxHeight) continue;
      this.#measure(solid, x, z);
      if (this.#distance < radius) height = solid.maxY;
    }
    return height;
  }

  /**
   * Height of what rain falls on at a spot: a roof, the land, or the water that lies over it. It
   * comes through the leaves of a tree, and of whoever moves about it knows nothing.
   */
  skyHeight(x: number, z: number): number {
    const land = this.surfaceHeight(x, z);
    const shallow = this.#terrain.waterAt?.(x, z) == null ? this.#terrain.mireAt?.(x, z) : null;
    let height = Math.max(land, shallow ?? land);
    for (const solid of this.#near(x, z, 0)) {
      if (solid.maxY <= height || solid.unseen === true || solid.leafy === true) continue;
      if (this.#moving.has(solid)) continue;
      this.#measure(solid, x, z);
      if (this.#distance <= 0) height = solid.maxY;
    }
    return height;
  }

  /** Height of the lowest underside above the circle that is not below `minHeight`. */
  ceilingHeight(x: number, z: number, radius: number, minHeight: number): number {
    let height = Infinity;
    for (const solid of this.#near(x, z, radius)) {
      if (solid.minY >= height || solid.minY < minHeight) continue;
      this.#measure(solid, x, z);
      if (this.#distance < radius) height = solid.minY;
    }
    return height;
  }

  /**
   * Distance a sphere of radius `clearance` can travel from `origin` along the unit vector
   * `direction` before it touches something that can be seen, at most `maxDistance`.
   */
  castSphere(origin: Vector3, direction: Vector3, maxDistance: number, clearance: number): number {
    let nearest = maxDistance;
    for (const solid of this.#opaque) {
      // Twice, for the corners of a box that stands askew.
      if (isBeyond(solid, origin, maxDistance + 2 * clearance)) continue;
      let hit = this.#rayEntry(solid, origin, direction, clearance);
      if (hit < 0) {
        // The sphere already touches this solid. Fall back to its actual surface, so that a camera
        // looking away from a wall is not affected by it.
        hit = Math.max(this.#rayEntry(solid, origin, direction, 0) - clearance, 0);
      }
      if (hit < nearest) nearest = hit;
    }
    for (const solid of this.#hollow) {
      if (isBeyond(solid, origin, maxDistance)) continue;
      const enter = this.#rayEntry(solid, origin, direction, 0);
      if (enter < 0 || enter === Infinity) continue;
      nearest = Math.min(nearest, Math.max(this.#exit - clearance, enter));
    }
    return nearest;
  }

  /**
   * Whether a circle fits at a spot without touching a solid in the height range. `alone` is
   * without the people who stand about, who are in the way of feet but not of eyes.
   */
  isCircleFree(
    x: number,
    z: number,
    radius: number,
    minY: number,
    maxY: number,
    alone = false,
  ): boolean {
    const reach = radius - CONTACT_SKIN;
    for (const solid of this.#near(x, z, radius)) {
      if (solid.maxY <= minY || solid.minY >= maxY) continue;
      if (alone && solid.unseen === true) continue;
      this.#measure(solid, x, z);
      if (this.#distance < reach) return false;
    }
    return true;
  }

  /**
   * Whether a circle can slide straight from one spot to another without touching a solid in the
   * height range. This is how a walker asks if it may cut a corner. `alone` as above.
   */
  isSegmentClear(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    radius: number,
    minY: number,
    maxY: number,
    alone = false,
  ): boolean {
    const length = Math.hypot(toX - fromX, toZ - fromZ);
    if (length < EPSILON) return this.isCircleFree(fromX, fromZ, radius, minY, maxY, alone);
    const directionX = (toX - fromX) / length;
    const directionZ = (toZ - fromZ) / length;

    const stops = (solid: Solid): boolean =>
      solid.maxY > minY &&
      solid.minY < maxY &&
      !(alone && solid.unseen === true) &&
      this.#stops(solid, fromX, fromZ, directionX, directionZ, length, radius);
    if (radius > CELL_MARGIN) return !this.#solids.some(stops);
    // Whatever stands along the way is filed in one of the squares round it.
    const [west, east] = [Math.min(fromX, toX), Math.max(fromX, toX)];
    const [north, south] = [Math.min(fromZ, toZ), Math.max(fromZ, toZ)];
    for (let i = Math.floor(west / CELL); i <= Math.floor(east / CELL); i += 1)
      for (let j = Math.floor(north / CELL); j <= Math.floor(south / CELL); j += 1)
        if (this.#cells.get(i * CELL_STRIDE + j)?.some(stops) === true) return false;
    return true;
  }

  /** Whether a circle that slides from a spot, so far that way, runs into the side of a solid. */
  #stops(
    solid: Solid,
    fromX: number,
    fromZ: number,
    directionX: number,
    directionZ: number,
    length: number,
    radius: number,
  ): boolean {
    this.#measure(solid, fromX, fromZ);
    if (this.#distance < radius) {
      // Already touching: only heading further in is blocked. Footprints are convex, so a
      // circle that moves along or away from one does not meet it again.
      const inward = directionX * this.#normalX + directionZ * this.#normalZ;
      return inward < -INWARD_TOLERANCE;
    }
    const x = fromX - solid.x;
    const z = fromZ - solid.z;
    if (solid.kind === 'cylinder')
      return this.#crossesCircle(x, z, directionX, directionZ, solid.radius + radius, length);
    const cos = Math.cos(solid.yaw);
    const sin = Math.sin(solid.yaw);
    return this.#crossesRoundedBox(
      x * cos - z * sin,
      x * sin + z * cos,
      directionX * cos - directionZ * sin,
      directionX * sin + directionZ * cos,
      solid.halfX,
      solid.halfZ,
      radius,
      length,
    );
  }

  /** Whether nothing that can be seen lies on the straight line between two points. */
  hasLineOfSight(from: Point3, to: Point3): boolean {
    const sight = this.#sight;
    sight.x = to.x - from.x;
    sight.y = to.y - from.y;
    sight.z = to.z - from.z;
    // The direction spans the whole line, so an entry below 1 lies between the two points.
    for (const solid of this.#opaque) {
      if (this.#rayEntry(solid, from, sight, 0) < 1) return false;
    }
    return true;
  }

  /** Every solid within `reach` of a spot, and some more; all of them if that is far. */
  #near(x: number, z: number, reach: number): readonly Solid[] {
    if (reach > CELL_MARGIN) return this.#solids;
    return this.#cells.get(cellOf(x, z)) ?? NO_SOLIDS;
  }

  #file(solid: Solid): void {
    const [reachX, reachZ] = extentOf(solid);
    this.#fileWithin(
      solid,
      solid.x - reachX - CELL_MARGIN,
      solid.x + reachX + CELL_MARGIN,
      solid.z - reachZ - CELL_MARGIN,
      solid.z + reachZ + CELL_MARGIN,
    );
  }

  /** Files a solid in every square of a part of the ground. Returns those. */
  #fileWithin(
    solid: Solid,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
  ): readonly Solid[][] {
    const cells: Solid[][] = [];
    for (let i = Math.floor(minX / CELL); i <= Math.floor(maxX / CELL); i += 1) {
      for (let j = Math.floor(minZ / CELL); j <= Math.floor(maxZ / CELL); j += 1) {
        const key = i * CELL_STRIDE + j;
        let cell = this.#cells.get(key);
        if (!cell) this.#cells.set(key, (cell = []));
        cell.push(solid);
        cells.push(cell);
      }
    }
    return cells;
  }

  /** Signed distance and outward normal from a solid's footprint to a point. */
  #measure(solid: Solid, x: number, z: number): void {
    const dx = x - solid.x;
    const dz = z - solid.z;
    if (solid.kind === 'cylinder') {
      const length = Math.hypot(dx, dz);
      this.#distance = length - solid.radius;
      this.#normalX = length > EPSILON ? dx / length : 1;
      this.#normalZ = length > EPSILON ? dz / length : 0;
      return;
    }

    const cos = Math.cos(solid.yaw);
    const sin = Math.sin(solid.yaw);
    const localX = dx * cos - dz * sin;
    const localZ = dx * sin + dz * cos;
    const outsideX = Math.abs(localX) - solid.halfX;
    const outsideZ = Math.abs(localZ) - solid.halfZ;
    const signX = localX < 0 ? -1 : 1;
    const signZ = localZ < 0 ? -1 : 1;
    let normalX = 0;
    let normalZ = 0;
    if (outsideX > 0 && outsideZ > 0) {
      this.#distance = Math.hypot(outsideX, outsideZ);
      normalX = (signX * outsideX) / this.#distance;
      normalZ = (signZ * outsideZ) / this.#distance;
    } else if (outsideX > outsideZ) {
      this.#distance = outsideX;
      normalX = signX;
    } else {
      this.#distance = outsideZ;
      normalZ = signZ;
    }
    this.#normalX = normalX * cos + normalZ * sin;
    this.#normalZ = -normalX * sin + normalZ * cos;
  }
  /**
   * Distance along a ray to a solid grown by `margin`. Infinity if it misses, negative if the ray
   * starts inside.
   */
  #rayEntry(solid: Solid, origin: Point3, direction: Point3, margin: number): number {
    this.#enter = -Infinity;
    this.#exit = Infinity;
    const halfHeight = (solid.maxY - solid.minY) / 2 + margin;
    this.#clipSlab(origin.y - (solid.minY + solid.maxY) / 2, direction.y, halfHeight);

    const x = origin.x - solid.x;
    const z = origin.z - solid.z;
    if (solid.kind === 'cylinder') {
      this.#clipCircle(x, z, direction.x, direction.z, solid.radius + margin);
    } else {
      const cos = Math.cos(solid.yaw);
      const sin = Math.sin(solid.yaw);
      this.#clipSlab(
        x * cos - z * sin,
        direction.x * cos - direction.z * sin,
        solid.halfX + margin,
      );
      this.#clipSlab(
        x * sin + z * cos,
        direction.x * sin + direction.z * cos,
        solid.halfZ + margin,
      );
    }
    return this.#enter > this.#exit || this.#exit < 0 ? Infinity : this.#enter;
  }

  /**
   * Whether the first `length` meters of a ray on the ground pass through a box footprint grown by
   * `reach` with rounded corners, i.e. whether a circle of that radius would touch the box. The ray
   * is given in the box's own frame.
   */
  #crossesRoundedBox(
    x: number,
    z: number,
    directionX: number,
    directionZ: number,
    halfX: number,
    halfZ: number,
    reach: number,
    length: number,
  ): boolean {
    // The grown shape is two overlapping rectangles and a circle on every corner.
    if (this.#crossesRectangle(x, z, directionX, directionZ, halfX + reach, halfZ, length))
      return true;
    if (this.#crossesRectangle(x, z, directionX, directionZ, halfX, halfZ + reach, length))
      return true;
    if (reach <= 0) return false;
    return (
      this.#crossesCircle(x - halfX, z - halfZ, directionX, directionZ, reach, length) ||
      this.#crossesCircle(x - halfX, z + halfZ, directionX, directionZ, reach, length) ||
      this.#crossesCircle(x + halfX, z - halfZ, directionX, directionZ, reach, length) ||
      this.#crossesCircle(x + halfX, z + halfZ, directionX, directionZ, reach, length)
    );
  }

  #crossesRectangle(
    x: number,
    z: number,
    directionX: number,
    directionZ: number,
    halfX: number,
    halfZ: number,
    length: number,
  ): boolean {
    this.#enter = -Infinity;
    this.#exit = Infinity;
    this.#clipSlab(x, directionX, halfX);
    this.#clipSlab(z, directionZ, halfZ);
    return this.#isWithin(length);
  }

  #crossesCircle(
    x: number,
    z: number,
    directionX: number,
    directionZ: number,
    radius: number,
    length: number,
  ): boolean {
    this.#enter = -Infinity;
    this.#exit = Infinity;
    this.#clipCircle(x, z, directionX, directionZ, radius);
    return this.#isWithin(length);
  }

  /** Whether the clipped part of the ray reaches into its first `length` meters. */
  #isWithin(length: number): boolean {
    return this.#enter <= this.#exit && this.#exit > 0 && this.#enter < length;
  }

  /** Clips the ray to `[-half, half]` on one axis. */
  #clipSlab(origin: number, direction: number, half: number): void {
    if (Math.abs(direction) < EPSILON) {
      if (Math.abs(origin) >= half) this.#exit = -Infinity;
      return;
    }
    const a = (-half - origin) / direction;
    const b = (half - origin) / direction;
    this.#enter = Math.max(this.#enter, Math.min(a, b));
    this.#exit = Math.min(this.#exit, Math.max(a, b));
  }

  /** Clips the ray to an infinitely tall cylinder around the origin. */
  #clipCircle(x: number, z: number, dx: number, dz: number, radius: number): void {
    const a = dx * dx + dz * dz;
    const c = x * x + z * z - radius * radius;
    if (a < EPSILON) {
      if (c >= 0) this.#exit = -Infinity;
      return;
    }
    const b = x * dx + z * dz;
    const discriminant = b * b - a * c;
    if (discriminant < 0) {
      this.#exit = -Infinity;
      return;
    }
    const root = Math.sqrt(discriminant);
    this.#enter = Math.max(this.#enter, (-b - root) / a);
    this.#exit = Math.min(this.#exit, (-b + root) / a);
  }
}

/** Whether all of a solid is farther away than that: a quick look, which may say no too often. */
function isBeyond(solid: Solid, { x, z }: Point3, reach: number): boolean {
  const far = reach + (solid.kind === 'box' ? solid.halfX + solid.halfZ : solid.radius);
  return Math.abs(solid.x - x) > far || Math.abs(solid.z - z) > far;
}
