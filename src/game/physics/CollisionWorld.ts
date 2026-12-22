import type { Vector3 } from 'three';
import type { Solid } from './Solid';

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

/**
 * Static collision geometry on a flat ground plane at y = 0, queried by upright round characters and
 * by the camera. Queries do not allocate.
 */
export class CollisionWorld {
  readonly #solids: readonly Solid[];
  /** What blocks the view: every solid that is not an invisible barrier. */
  readonly #opaque: readonly Solid[];
  readonly #bounds: Bounds;
  // Results of the last #measure call.
  #distance = 0;
  #normalX = 0;
  #normalZ = 0;
  // Part of the ray that is still inside the solid while #rayEntry clips it.
  #enter = 0;
  #exit = 0;
  /** Direction of the sight line being tested; reused so that queries do not allocate. */
  readonly #sight = { x: 0, y: 0, z: 0 };

  constructor(solids: readonly Solid[], bounds: Bounds) {
    this.#solids = solids;
    this.#opaque = solids.filter((solid) => solid.unseen !== true);
    this.#bounds = bounds;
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
      for (const solid of this.#solids) {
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
    let height = 0;
    for (const solid of this.#solids) {
      if (solid.maxY <= height || solid.maxY > maxHeight) continue;
      this.#measure(solid, x, z);
      if (this.#distance < radius) height = solid.maxY;
    }
    return height;
  }

  /** Height of the lowest underside above the circle that is not below `minHeight`. */
  ceilingHeight(x: number, z: number, radius: number, minHeight: number): number {
    let height = Infinity;
    for (const solid of this.#solids) {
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
      let hit = this.#rayEntry(solid, origin, direction, clearance);
      if (hit < 0) {
        // The sphere already touches this solid. Fall back to its actual surface, so that a camera
        // looking away from a wall is not affected by it.
        hit = Math.max(this.#rayEntry(solid, origin, direction, 0) - clearance, 0);
      }
      if (hit < nearest) nearest = hit;
    }
    return nearest;
  }

  /** Whether a circle fits at a spot without touching a solid in the height range. */
  isCircleFree(x: number, z: number, radius: number, minY: number, maxY: number): boolean {
    const reach = radius - CONTACT_SKIN;
    for (const solid of this.#solids) {
      if (solid.maxY <= minY || solid.minY >= maxY) continue;
      this.#measure(solid, x, z);
      if (this.#distance < reach) return false;
    }
    return true;
  }

  /**
   * Whether a circle can slide straight from one spot to another without touching a solid in the
   * height range. This is how a walker asks if it may cut a corner.
   */
  isSegmentClear(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    radius: number,
    minY: number,
    maxY: number,
  ): boolean {
    const length = Math.hypot(toX - fromX, toZ - fromZ);
    if (length < EPSILON) return this.isCircleFree(fromX, fromZ, radius, minY, maxY);
    const directionX = (toX - fromX) / length;
    const directionZ = (toZ - fromZ) / length;

    for (const solid of this.#solids) {
      if (solid.maxY <= minY || solid.minY >= maxY) continue;
      this.#measure(solid, fromX, fromZ);
      if (this.#distance < radius) {
        // Already touching: only heading further in is blocked. Footprints are convex, so a
        // circle that moves along or away from one does not meet it again.
        const inward = directionX * this.#normalX + directionZ * this.#normalZ;
        if (inward < -INWARD_TOLERANCE) return false;
        continue;
      }
      const x = fromX - solid.x;
      const z = fromZ - solid.z;
      if (solid.kind === 'cylinder') {
        if (this.#crossesCircle(x, z, directionX, directionZ, solid.radius + radius, length))
          return false;
        continue;
      }
      const cos = Math.cos(solid.yaw);
      const sin = Math.sin(solid.yaw);
      const blocked = this.#crossesRoundedBox(
        x * cos - z * sin,
        x * sin + z * cos,
        directionX * cos - directionZ * sin,
        directionX * sin + directionZ * cos,
        solid.halfX,
        solid.halfZ,
        radius,
        length,
      );
      if (blocked) return false;
    }
    return true;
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
