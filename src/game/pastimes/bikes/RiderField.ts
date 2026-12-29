import { MathUtils } from 'three';
import { courseOf, figureAt, type Course } from '../../../../shared/bikeCourses';
import { FIRST_RIDER, glanceOf, RIDER_COUNT, riderId } from '../../../../shared/bikePack';
import { placeInLane, type BikePlayer, type BikeState } from '../../../../shared/bikeRace';
import { BIKE_CONFIG as CONFIG } from '../../../data/bikeRace';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import type { Spot } from '../../navigation/Spot';
import type { Stand } from '../group/Stand';
import { standOf, type BikePlace } from './BikePlace';
import type { RaceClock } from './RaceClock';
import { Rider } from './Rider';

/** Somebody else on the course: whoever rides there keeps clear of them. */
export interface OnCourse {
  readonly gone: number;
  readonly aside: number;
}

export interface FieldSources {
  readonly place: BikePlace;
  readonly world: CollisionWorld;
  /** Whether the player would see it if somebody came or went there. */
  readonly sees: (x: number, z: number) => boolean;
  /** Whether one of them is wanted where they usually are, by their number: they stay there. */
  readonly wanted: (who: number) => boolean;
  /** Chú Bảy rings, over there. */
  readonly onBell: (spot: Spot) => void;
}

/** Where each of them likes to ride, to the right of the middle of the road. */
const LIKES = [0.62, -0.55, 0.3, -0.12] as const;
/** The first meters they keep to the lane they have stood in. */
const LANES = 9;
/** Room between two handlebars, and how far ahead of oneself one looks for others. */
const CLEAR = 0.82;
const AHEAD = { least: -0.7, most: 3.6 } as const;
/** So far from the edge of the road nobody rides. */
const EDGE = 0.3;
/** At these paces they come, roll up to the line, park, walk about, and ride home again. */
const PACE = { comes: 4.6, lines: 3.2, parks: 3, walks: 1.9, home: 4.2 } as const;
/** Steeper than this one stands up on the pedals. */
const STEEP = 0.045;
/** Over the line they let it roll until they are as slow as this. */
const ROLLED = 0.3;
/** Whoever is farther from the podium than this when it is put up is not seen getting there. */
const BEYOND = 34;
const RIDES_BELL = riderIndex('chu-bay');

function riderIndex(id: string): number {
  return Array.from({ length: RIDER_COUNT }, (_, index) => riderId(FIRST_RIDER + index)).findIndex(
    (one) => one === id,
  );
}

/**
 * Those of the village who ride along, in this window: they come out of the gate on their
 * bicycles, wait, roll up to the line, ride as far as the referee has them, side by side and
 * around each other, park, step onto the podium, and ride home when nobody plays any more. In
 * every window of a room they do the same.
 */
export class RiderField {
  readonly riders: readonly Rider[];
  readonly #sources: FieldSources;
  readonly #others: OnCourse[] = [];
  #state: BikeState | null = null;
  #sinceBell = 0;

  constructor(sources: FieldSources) {
    this.#sources = sources;
    const { world } = sources;
    const heightAt = (x: number, z: number, from: number): number =>
      world.groundHeight(x, z, 0.12, Math.max(from, world.terrainHeight(x, z) + 0.1));
    this.riders = Array.from(
      { length: RIDER_COUNT },
      (_, index) => new Rider(FIRST_RIDER + index, heightAt),
    );
  }

  /** Whether one of them is here, and not where they are otherwise. */
  isOut(index: number): boolean {
    return (this.riders[index]?.mood ?? 'gone') !== 'gone';
  }

  /**
   * One step. `people` are those of the players who are on the course; `cut` is whether the camera
   * has just been put somewhere else, so that nobody sees how anybody has got where they are.
   */
  step(
    dt: number,
    state: BikeState | null,
    clock: RaceClock,
    people: readonly OnCourse[],
    cut: boolean,
  ): void {
    const before = this.#state;
    this.#state = state;
    const turned = state?.phase !== before?.phase || state?.round !== before?.round;
    this.#sinceBell += dt;
    this.riders.forEach((rider, index) => {
      rider.step(dt);
      const player = state?.players.find(({ who }) => who === rider.who) ?? null;
      if (!state) this.#goHome(rider, index);
      else if (state.phase === 'gather') this.#wait(rider, index, state);
      else if (state.phase === 'podium') this.#honour(rider, player, state, turned && cut);
      else if (player?.lane == null) this.#wait(rider, index, state);
      else if (state.phase === 'ready' && clock.time < 0) this.#lineUp(rider, player.lane, cut);
      else this.#ride(dt, rider, player, state, clock, people);
    });
  }

  /** Somebody rings behind them: whoever is close ahead moves over, away from the ringer. */
  yieldTo({ gone, aside }: OnCourse): void {
    const { reach, lasts } = CONFIG.bell;
    for (const rider of this.riders) {
      const ahead = rider.gone - gone;
      if (rider.mood !== 'races' || ahead < 0 || ahead > reach) continue;
      rider.yields = lasts;
      rider.side = rider.aside >= aside ? 1 : -1;
    }
  }

  reset(): void {
    for (const rider of this.riders) rider.put({ x: 0, z: 0, yaw: 0 }, 'gone');
    this.#state = null;
  }

  /** Before a race, and between two: whoever is not here yet comes out of the gate. */
  #wait(rider: Rider, index: number, { round }: BikeState): void {
    const { place, sees, wanted } = this.#sources;
    if (rider.mood !== 'gone') return;
    const home = place.homes[index];
    // Nobody is in two places at once, nor vanishes in the middle of a talk.
    if (wanted(rider.who) || (home && sees(home.x, home.z))) return;
    const [start] = place.gate;
    const wait = place.waiting[index];
    if (!start || !wait) return;
    if (round > 0 || sees(start.x, start.z)) {
      if (!sees(wait.x, wait.z)) rider.put(wait, 'waits');
      return;
    }
    // One after the other, and not side by side through the gate.
    rider.put({ x: start.x, z: start.z - index * 2.4, yaw: Math.PI }, 'waits');
    rider.go(place.gate, wait, PACE.comes, 'rides', 'waits');
  }

  /** Into their lane: from where they are, or from close behind it if nobody sees that. */
  #lineUp(rider: Rider, number: number, cut: boolean): void {
    const lane = laneAt(number);
    if (cut || rider.mood === 'gone') rider.put(laneAt(number, CONFIG.runUp * 0.6), 'waits');
    if (rider.mood === 'waits' && rider.body.awayFrom(lane.x, lane.z) < 0.2) return;
    if (rider.mood === 'stands') rider.go([], rider.parked, PACE.walks, 'walks', 'waits');
    else if (rider.mood === 'waits' || (rider.mood === 'rides' && !isAt(rider.goal, lane)))
      rider.go([], lane, PACE.lines, 'rides', 'waits');
  }

  #ride(
    dt: number,
    rider: Rider,
    player: BikePlayer,
    state: BikeState,
    clock: RaceClock,
    people: readonly OnCourse[],
  ): void {
    const course = courseOf(state.course);
    const share = clock.shareOf(state);
    const pace = player.to - player.from;
    const goal = player.from + pace * share;
    const lane = placeInLane(player.lane ?? 0).aside;
    const over = goal >= course.length;
    if (over && rider.mood !== 'races') return;
    if (over && rider.gone > course.length + 1 && rider.speed < ROLLED && rider.since > 1) {
      this.#park(rider, player.lane ?? 0);
      return;
    }
    if (rider.mood !== 'races') rider.race(course, Math.max(goal, player.from), lane);
    this.#others.length = 0;
    this.#others.push(...people);
    for (const one of this.riders)
      if (one !== rider && one.mood === 'races') this.#others.push(one);
    rider.follow(dt, course, goal, pace, this.#lineOf(rider, lane, course));
    const looks = glanceOf(rider.who, clock.time);
    rider.glance = looks;
    const rises = !over && looks === null && this.#rises(rider, course, clock.time);
    rider.risen = MathUtils.damp(rider.risen, rises ? 1 : 0, 5, dt);
    this.#ring(rider, clock.time);
  }

  /** Whether they are up on the pedals: off the line, up a hill, or for the ribbon. */
  #rises({ who, gone }: Rider, course: Course, time: number): boolean {
    if (who === FIRST_RIDER + RIDES_BELL) return false;
    const steep = figureAt(course, 'grades', gone) > STEEP;
    const mad = riderId(who) === 'ti' && gone < course.length * 0.22;
    return steep || mad || time < 2.4 || gone > course.length - 30;
  }

  /** How far to the right of the middle of the road they want to be. */
  #lineOf(rider: Rider, lane: number, course: Course): number {
    const room = Math.max(figureAt(course, 'rooms', rider.gone + 1.5) - EDGE, 0.08);
    const likes = LIKES[rider.who - FIRST_RIDER] ?? 0;
    const settled = Math.min(Math.max(rider.gone / LANES, 0), 1);
    let line = lane + (likes - lane) * settled;
    if (rider.yields > 0) line = rider.side * (room - 0.05);
    for (const { gone, aside } of this.#others) {
      const ahead = gone - rider.gone;
      if (ahead < AHEAD.least || ahead > AHEAD.most || Math.abs(aside - line) >= CLEAR) continue;
      // Past them on the side where one is already, or where there is any room at all.
      const right = rider.aside >= aside ? 1 : -1;
      const fits = Math.abs(aside + right * CLEAR) <= room;
      line = aside + (fits ? right : -right) * CLEAR;
    }
    return MathUtils.clamp(line, -room, room);
  }

  /** Chú Bảy cannot keep his thumb off it, all the way round. */
  #ring(rider: Rider, time: number): void {
    const { every } = CONFIG.thumb;
    if (rider.who !== FIRST_RIDER + RIDES_BELL || time < 2 || this.#sinceBell < every) return;
    this.#sinceBell = 0;
    rider.rang = 0;
    this.#sources.onBell(rider.body);
  }

  /** Off the bicycle, and to where whoever has no place on the podium stands. */
  #park(rider: Rider, lane: number): void {
    const { parking, beside } = this.#sources.place;
    const spot = parking[lane % parking.length];
    const stand = beside[lane % beside.length];
    if (!spot || !stand) return;
    rider.goThenWalk(spot, PACE.parks, stand, PACE.walks);
  }

  /** Onto the podium, or beside it. */
  #honour(rider: Rider, player: BikePlayer | null, state: BikeState, cut: boolean): void {
    const { place } = this.#sources;
    if (player?.place == null || player.lane === null) return;
    const goal: Stand & { y: number } = standOf(place, player.place);
    const spot = place.parking[player.lane % place.parking.length];
    if (!spot) return;
    const far = rider.body.awayFrom(goal.x, goal.z);
    const lost = far > BEYOND && !this.#sources.sees(rider.body.x, rider.body.z);
    if (cut || rider.mood === 'gone' || lost) {
      rider.park(spot);
      rider.put(goal, 'stands');
    } else if (rider.onBicycle && rider.mood !== 'rides') {
      rider.goThenWalk(spot, PACE.parks, goal, PACE.walks);
    } else if (rider.mood === 'stands' && far > 0.2) {
      rider.go([], goal, PACE.walks, 'walks', 'stands');
    }
    if (rider.mood === 'stands' && far < 0.4) rider.lift = goal.y;
    rider.place = state.players.some(({ time }) => time !== null) ? player.place : null;
  }

  /** Nobody plays any more: onto the bicycle, and in through the gate. */
  #goHome(rider: Rider, index: number): void {
    const { place, sees } = this.#sources;
    const { mood, body } = rider;
    if (mood === 'gone') return;
    rider.place = null;
    if (!sees(body.x, body.z)) {
      const home = place.homes[index];
      // Not before their eyes either, whoever stands where they will be.
      if (!home || !sees(home.x, home.z)) rider.put({ x: 0, z: 0, yaw: 0 }, 'gone');
      return;
    }
    if (mood === 'stands' || mood === 'walks') {
      if (!isAt(rider.goal, rider.parked)) rider.go([], rider.parked, PACE.walks, 'walks', 'waits');
      return;
    }
    const [end, ...rest] = place.gate;
    if (!end || (mood === 'rides' && isAt(rider.goal, end))) return;
    const way = [{ x: body.x, z: 5.6 }, ...[...rest].reverse()];
    rider.go(way, { ...end, yaw: 0 }, PACE.home, 'rides', 'gone');
  }
}

const isAt = (one: Spot, other: Spot): boolean => one.x === other.x && one.z === other.z;

/** Where a lane is at the line, or so far behind that. */
export function laneAt(lane: number, back = 0): Stand {
  const { behind, aside } = placeInLane(lane);
  const course = courseOf('hall');
  const [x, z] = [course.xs[0] ?? 0, course.zs[0] ?? 0];
  // The road runs due west there.
  return { x: x + behind + back, z: z - aside, yaw: Math.PI / 2 };
}
