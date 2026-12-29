import { MathUtils } from 'three';
import { Route } from '../../navigation/Route';
import type { NavigationSystem } from '../../systems/NavigationSystem';

/**
 * `moving`: on the way. `arrived`: at the goal. `blocked`: as close as it gets, or stuck. `idle`:
 * going nowhere.
 */
export type TravelStatus = 'idle' | 'moving' | 'arrived' | 'blocked';

/** Time between two plans; also how soon a corner that came into view is cut. */
const REPLAN_INTERVAL = 0.3;
/** A goal that has moved this far since the last plan is planned for at once. */
const GOAL_SHIFT = 1.5;
/**
 * A goal that has moved no farther than this since the last plan stays where it is: then a dog goes
 * right up to it, also where it does not fit itself. One on the run is worth no such trouble.
 */
const GOAL_AT_REST = 0.2;
/** Passing a waypoint this closely counts as having been there. */
const WAYPOINT_REACH = 0.4;
/** Less progress than this in the given time means the way is blocked by something unforeseen. */
const STUCK_PROGRESS = 0.12;
const STUCK_TIME = 1;
/** Number of times in a row it may get stuck before reaching a waypoint; then it gives up. */
const MAX_DETOURS = 3;

/**
 * Takes one dog to a goal: plans a route, keeps it up to date while the goal moves, steps through
 * its waypoints and notices when the dog gets nowhere.
 */
export class DogNavigator {
  status: TravelStatus = 'idle';
  readonly #nav: NavigationSystem;
  readonly #route = new Route();
  #traveling = false;
  #goalX = 0;
  #goalZ = 0;
  #arriveDistance = 0;
  #plannedGoalX = 0;
  #plannedGoalZ = 0;
  #replanTimer = 0;
  #stuckTimer = 0;
  #checkpointX = 0;
  #checkpointZ = 0;
  #detours = 0;
  #avoid = -1;
  /** Where the goal was when the dog ran out of other ways to try. */
  #stuckGoalX = 0;
  #stuckGoalZ = 0;

  constructor(nav: NavigationSystem) {
    this.#nav = nav;
  }

  /** The spot to head for right now. Only meaningful while `moving`. */
  get targetX(): number {
    return this.isOnLastLeg ? this.#goalX : this.#route.x;
  }

  get targetZ(): number {
    return this.isOnLastLeg ? this.#goalZ : this.#route.z;
  }

  /** Whether the next stop is the goal itself, as opposed to a waypoint to run through. */
  get isOnLastLeg(): boolean {
    return this.#route.remaining === 1 && this.#route.reachesGoal;
  }

  /** Whether the next stop is where a route ends that does not get to the goal. */
  get isOnDeadEnd(): boolean {
    return this.#route.remaining === 1 && !this.#route.reachesGoal;
  }

  /** The planned route, for the debug overlay. */
  get route(): Route {
    return this.#route;
  }

  /** Sets or moves the goal. Being within `arriveDistance` of it counts as having arrived. */
  travelTo(x: number, z: number, arriveDistance: number): void {
    const { minX, maxX, minZ, maxZ } = this.#nav.area;
    this.#goalX = MathUtils.clamp(x, minX, maxX);
    this.#goalZ = MathUtils.clamp(z, minZ, maxZ);
    this.#arriveDistance = arriveDistance;
    if (this.#traveling) return;
    this.#traveling = true;
    this.#forgetTrouble();
    this.#replanTimer = 0;
  }

  /** Gives up the goal. */
  stop(): void {
    this.#traveling = false;
    this.status = 'idle';
    this.#route.clear();
  }

  /** Brings route and status up to date for a dog at the given spot. */
  update(dt: number, x: number, z: number): void {
    if (!this.#traveling) return;

    if (this.#detours >= MAX_DETOURS) {
      // Stuck for good, until the goal moves somewhere else.
      const moved = Math.hypot(this.#goalX - this.#stuckGoalX, this.#goalZ - this.#stuckGoalZ);
      if (moved <= GOAL_SHIFT) {
        this.status = 'blocked';
        return;
      }
      this.#forgetTrouble();
    }

    const shift = Math.hypot(this.#goalX - this.#plannedGoalX, this.#goalZ - this.#plannedGoalZ);
    this.#replanTimer -= dt;
    // At the end of a route there is nothing left to follow. A goal that has moved out of reach
    // since then needs a plan at once, or the dog would count as having arrived where it is not.
    const stale =
      this.#route.remaining === 0 &&
      this.#route.reachesGoal &&
      shift > 0 &&
      Math.hypot(this.#goalX - x, this.#goalZ - z) > this.#arriveDistance;
    if (this.#replanTimer <= 0 || shift > GOAL_SHIFT || stale) this.#plan(x, z);

    const route = this.#route;
    while (route.remaining > 0) {
      const reach = this.isOnLastLeg ? this.#arriveDistance : WAYPOINT_REACH;
      if (Math.hypot(this.targetX - x, this.targetZ - z) > reach) break;
      route.advance();
      // Getting somewhere: the detours it took are behind it.
      this.#detours = 0;
    }
    if (route.remaining === 0) {
      this.status = route.reachesGoal ? 'arrived' : 'blocked';
      this.#stuckTimer = 0;
      return;
    }
    this.status = 'moving';
    this.#watchProgress(dt, x, z);
  }

  #plan(x: number, z: number): void {
    this.#replanTimer = REPLAN_INTERVAL;
    const [movedX, movedZ] = [this.#goalX - this.#plannedGoalX, this.#goalZ - this.#plannedGoalZ];
    const close = Math.hypot(movedX, movedZ) <= GOAL_AT_REST;
    this.#plannedGoalX = this.#goalX;
    this.#plannedGoalZ = this.#goalZ;
    const preferred = this.#route.firstWaypoint;
    this.#nav.plan(this.#route, x, z, this.#goalX, this.#goalZ, preferred, this.#avoid, close);
  }

  /** Tries another way whenever the dog has hardly moved for a while. */
  #watchProgress(dt: number, x: number, z: number): void {
    if (this.#stuckTimer === 0) {
      this.#checkpointX = x;
      this.#checkpointZ = z;
    }
    this.#stuckTimer += dt;
    if (this.#stuckTimer < STUCK_TIME) return;
    this.#stuckTimer = 0;
    // Moving is not yet getting anywhere: a dog that runs from one dead end to the next has to
    // run out of detours too, so only a waypoint reached takes them off the count.
    if (Math.hypot(x - this.#checkpointX, z - this.#checkpointZ) >= STUCK_PROGRESS) return;
    this.#detours += 1;
    if (this.#detours >= MAX_DETOURS) {
      this.#stuckGoalX = this.#goalX;
      this.#stuckGoalZ = this.#goalZ;
      this.status = 'blocked';
      return;
    }
    this.#avoid = this.#route.firstWaypoint;
    this.#plan(x, z);
  }

  #forgetTrouble(): void {
    this.#detours = 0;
    this.#avoid = -1;
    this.#stuckTimer = 0;
  }
}
