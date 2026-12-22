/** A way to a goal: spots to walk to, in order. Reused between plans, so planning does not allocate. */
export class Route {
  /** Whether the route ends on the goal itself. If not, it ends as close as the waypoints get. */
  reachesGoal = false;
  /** Waypoint the route starts with; -1 when it leads straight to the goal. */
  firstWaypoint = -1;
  readonly #xs: number[] = [];
  readonly #zs: number[] = [];
  #count = 0;
  #cursor = 0;

  /** Number of spots that are still ahead, the current one included. */
  get remaining(): number {
    return this.#count - this.#cursor;
  }

  /** The spot to walk to now. Only meaningful while something remains. */
  get x(): number {
    return this.#xs[this.#cursor] ?? 0;
  }

  get z(): number {
    return this.#zs[this.#cursor] ?? 0;
  }

  /** A spot further along; 0 is the current one. */
  aheadX(offset: number): number {
    return this.#xs[this.#cursor + offset] ?? 0;
  }

  aheadZ(offset: number): number {
    return this.#zs[this.#cursor + offset] ?? 0;
  }

  clear(): void {
    this.#count = 0;
    this.#cursor = 0;
    this.reachesGoal = false;
    this.firstWaypoint = -1;
  }

  add(x: number, z: number): void {
    this.#xs[this.#count] = x;
    this.#zs[this.#count] = z;
    this.#count += 1;
  }

  /** The current spot has been reached. */
  advance(): void {
    if (this.#cursor < this.#count) this.#cursor += 1;
  }
}
