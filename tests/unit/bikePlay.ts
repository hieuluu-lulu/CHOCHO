import { MathUtils } from 'three';
import { COURSE_IDS, figureAt, pointOn, type CourseId } from '../../shared/bikeCourses';
import { PlayerController } from '../../src/game/entities/Player/PlayerController';
import type { PlayerActions } from '../../src/game/input/PlayerActions';
import { BikeRace, type TimeKeeper } from '../../src/game/pastimes/bikes/BikeRace';
import type { BikeRoom } from '../../src/game/pastimes/bikes/BikeTable';
import type { Fellow } from '../../src/game/pastimes/group/Fellow';
import type { PastimeEvent } from '../../src/game/pastimes/Pastime';
import type { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { RideSystem } from '../../src/game/systems/RideSystem';
import { BIKE_GROUND } from '../../src/game/world/neighborhood/bikeGround';
import { createSaddle } from '../../src/scenes/createSaddle';
import { createRandom } from '../../src/utils/createRandom';
import { actionsWith } from './actionsWith';
import { createNeighborhoodNav } from './neighborhoodMap';

export const STEP = 1 / 60;
/** The village as it is built, once for all windows. */
export const NAV = createNeighborhoodNav();

/** Best times, as the save keeps them. */
export function keepTimes(): TimeKeeper & { readonly known: Map<CourseId, number> } {
  const known = new Map<CourseId, number>();
  return {
    known,
    bestOf: (course) => known.get(course) ?? null,
    record(course, time) {
      const best = known.get(course);
      if (best !== undefined && best <= time) return false;
      known.set(course, time);
      return true;
    },
  };
}

export interface PlayOptions {
  readonly seed?: number;
  readonly room?: BikeRoom | null;
  readonly seat?: () => number | null;
  readonly fellows?: () => readonly Fellow[];
  readonly world?: CollisionWorld;
}

/** One window on the real map, with a player on foot before the board, and what they press. */
export function openRace({ seed = 5, room = null, seat, fellows, world }: PlayOptions = {}) {
  const ground = world ?? NAV.world;
  const { meeting } = BIKE_GROUND;
  const player = new PlayerController(ground, { x: meeting.x, y: 0, z: meeting.z, yaw: 0 });
  const ride = new RideSystem(ground, { x: -1.4, z: 4.3, yaw: 0 }, player);
  const sky = { open: true, storm: false, wet: 0 };
  const events: PastimeEvent[] = [];
  const camera = { yaw: Math.PI / 2, cuts: 0 };
  const bells: { x: number; z: number }[] = [];
  const times = keepTimes();
  const race = new BikeRace({
    ...{ place: BIKE_GROUND, world: ground, random: createRandom(seed), room, times },
    seat: seat ?? (() => null),
    name: () => 'Tôi',
    fellows: fellows ?? (() => []),
    open: () => sky.open && !sky.storm,
    storm: () => sky.storm,
    wet: () => sky.wet,
    sees: () => true,
    wanted: () => false,
    saddle: createSaddle(
      ride,
      () => undefined,
      (yaw) => {
        camera.yaw = yaw;
        camera.cuts += 1;
      },
    ),
    onBell: ({ x, z }) => bells.push({ x, z }),
    emit: (event) => events.push(event),
  });
  const step = (actions: PlayerActions = actionsWith({})): void => {
    if (ride.riding) {
      ride.update(STEP, race.steer(STEP, actions, camera.yaw), camera.yaw);
      const { bicycle } = ride;
      if (bicycle)
        camera.yaw += MathUtils.clamp(wrap(bicycle.facing - camera.yaw), -1.5 * STEP, 1.5 * STEP);
    } else {
      ride.update(STEP, actions, camera.yaw);
      if (race.carries === null) player.step(STEP, actions, camera.yaw);
    }
    race.update(STEP, player);
  };
  return { race, ride, player, step, events, sky, camera, bells, times };
}
export type Race = ReturnType<typeof openRace>;

const wrap = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/** How somebody plays: how much of the way they sprint, and how close to the middle they ride. */
export interface Skill {
  readonly sprint: boolean;
  /** Seconds after the flag at which they push off; null for never. */
  readonly push: number | null;
  /** The share of full speed they ride at. */
  readonly pace?: number;
}
const point = { x: 0, z: 0, yaw: 0 };

/** One step of somebody who knows the course, and rides towards a point a little ahead of them. */
export function rideOn(window: Race, { sprint, push, pace = 1 }: Skill): void {
  const { race, ride, camera } = window;
  const { bicycle } = ride;
  const { course, gone } = race.pedals.track;
  if (!bicycle || !course || !race.rides) {
    window.step();
    return;
  }
  if (push !== null && race.action === 'pushOff' && race.time >= push) race.interact();
  pointOn(course, gone + 1.6 + bicycle.speed * 0.42, 0, point);
  const [dx, dz] = [point.x - bicycle.position.x, point.z - bicycle.position.z];
  const breath = race.pedals.breath;
  const wants = sprint && !breath.puffed && breath.left > 0.12;
  const limit = figureAt(course, 'limits', gone + 1) / (wants ? 9 : 5.6);
  const amount = (Math.min(1, limit) * pace) / (Math.hypot(dx, dz) || 1);
  const [sin, cos] = [Math.sin(camera.yaw), Math.cos(camera.yaw)];
  const [x, z] = [dx * amount, dz * amount];
  window.step(actionsWith({ moveX: x * cos - z * sin, moveY: -x * sin - z * cos, sprint: wants }));
}

/** Calls for a race and waits until everybody is at the line. */
export function callRace(window: Race, course: CourseId = 'hall'): void {
  window.step();
  window.race.interact();
  window.step();
  // Once round all of them at most; a press is only heard with the next step.
  let presses = 0;
  while (window.race.state?.course !== course && presses < COURSE_IDS.length) {
    window.race.interactOther();
    window.step();
    presses += 1;
  }
  window.race.interact();
  while (window.race.state?.phase === 'gather') window.step();
}
