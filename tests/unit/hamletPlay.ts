import type { GameplayHud } from '../../src/game/GameplayHud';
import type { PlayerActions } from '../../src/game/input/PlayerActions';
import { Route } from '../../src/game/navigation/Route';
import type { NavigationSystem } from '../../src/game/systems/NavigationSystem';
import type { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import {
  NEIGHBORHOOD_DOG_AREA,
  NEIGHBORHOOD_DOGS,
} from '../../src/game/world/neighborhood/neighborhoodDogs';
import type { AreaSceneOptions } from '../../src/scenes/AreaScene';
import { NeighborhoodScene } from '../../src/scenes/NeighborhoodScene';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';

export const DT = 1 / 60;

/**
 * The hamlet as the game runs it, with a player steered by a script. `nav` finds the ways round
 * what is solid; `progress` is what the player has achieved before, e.g. on an earlier visit;
 * `extra` is whatever else the scene is to be told, e.g. who listens to its sounds.
 */
export function playHamlet(
  nav: NavigationSystem,
  progress?: ProgressSystem,
  extra: Partial<AreaSceneOptions> = {},
) {
  const published: GameplayHud[] = [];
  const scene = new NeighborhoodScene(createFakeAssets(), {
    onHud: (hud) => published.push(hud),
    ...(progress ? { progress } : {}),
    ...extra,
  });
  const route = new Route();
  let seconds = 0;
  const info = () => scene.debugInfo();
  const read = (name: string): number => Number(info()[name]);
  const hud = (): GameplayHud => {
    const last = published.at(-1);
    if (!last) throw new Error('Nothing published');
    return last;
  };
  /** The dogs that ran, after the player or from them; looked up ten times a second. */
  const ran = new Set<string>();
  let steps = 0;
  const step = (actions: Partial<PlayerActions> = {}): void => {
    scene.update(DT, actionsWith(actions));
    seconds += DT;
    steps += 1;
    if (steps % 6 !== 0) return;
    const now = info();
    for (const { profile } of NEIGHBORHOOD_DOGS) {
      const state = String(now[`${profile.id}.state`]);
      if (state === 'CHASE_PLAYER' || state === 'FLEE_PLAYER') ran.add(profile.id);
    }
  };
  const run = (duration: number, actions: Partial<PlayerActions> = {}): void => {
    for (let i = 0; i < Math.round(duration / DT); i += 1) step(actions);
  };
  /** Input that moves the player towards a spot, whichever way the camera looks. */
  const towards = (x: number, z: number, sprint: boolean): Partial<PlayerActions> => {
    const [dx, dz] = [x - read('x'), z - read('z')];
    const length = Math.max(Math.hypot(dx, dz), 1e-6);
    const yaw = read('cameraYaw');
    return {
      moveX: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / length,
      moveY: (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / length,
      sprint,
    };
  };
  /** Where the player was half a second ago, and for how long they still go round somebody. */
  const stuck = { x: Infinity, z: Infinity, since: 0, aside: 0, side: 1, last: 0 };
  /**
   * Whoever does not get on, because somebody stands in the way whom the waypoints know nothing
   * of, goes round them: aside for a moment, and the next time to the other side.
   */
  const round = (x: number, z: number): readonly [number, number] => {
    const [atX, atZ] = [read('x'), read('z')];
    // Whoever has only just set off is not stuck yet.
    if (seconds - stuck.last > DT * 2.5) [stuck.x, stuck.z, stuck.since] = [atX, atZ, -0.5];
    stuck.last = seconds;
    stuck.since += DT;
    if (stuck.since > 0.5) {
      const arrived = Math.hypot(x - atX, z - atZ) < 0.8;
      if (!arrived && stuck.aside <= 0 && Math.hypot(atX - stuck.x, atZ - stuck.z) < 0.05) {
        stuck.aside = 0.8;
        stuck.side *= -1;
      }
      [stuck.x, stuck.z, stuck.since] = [atX, atZ, 0];
    }
    if (stuck.aside <= 0) return [x, z];
    stuck.aside -= DT;
    const [dx, dz] = [x - atX, z - atZ];
    return [atX - dz * stuck.side - dx * 0.3, atZ + dx * stuck.side - dz * 0.3];
  };
  /**
   * One step towards a spot, round whatever is in the way: along the dogs' waypoints inside the
   * hamlet, straight ahead outside it.
   */
  const stepTo = (x: number, z: number, sprint = true): void => {
    const [fromX, fromZ] = [read('x'), read('z')];
    const { minX, maxX, minZ, maxZ } = NEIGHBORHOOD_DOG_AREA;
    const inside =
      Math.max(fromZ, z) < maxZ &&
      Math.min(fromZ, z) > minZ &&
      Math.min(fromX, x) > minX &&
      Math.max(fromX, x) < maxX;
    if (inside) nav.plan(route, fromX, fromZ, x, z);
    // A waypoint the player stands on already is behind them.
    while (inside && route.remaining > 1 && Math.hypot(route.x - fromX, route.z - fromZ) < 0.5)
      route.advance();
    const useRoute = inside && route.remaining > 0;
    const [goalX, goalZ] = round(useRoute ? route.x : x, useRoute ? route.z : z);
    step(towards(goalX, goalZ, sprint));
  };
  /** Walks to within reach of a spot. Fails if that takes too long. */
  const goTo = (x: number, z: number, sprint = true, reach = 0.5, limit = 40): void => {
    for (let i = 0; i < limit / DT; i += 1) {
      if (Math.hypot(x - read('x'), z - read('z')) <= reach) return;
      stepTo(x, z, sprint);
    }
    throw new Error(
      `Did not get to ${String(x)}, ${String(z)}: at ${String(read('x'))}, ${String(read('z'))}`,
    );
  };
  /** Steps until the condition holds. Fails if it does not within the time. */
  const until = (
    what: string,
    condition: () => boolean,
    limit = 20,
    actions: Partial<PlayerActions> = {},
  ): void => {
    for (let i = 0; i < limit / DT; i += 1) {
      if (condition()) return;
      step(actions);
    }
    throw new Error(`Never happened: ${what}`);
  };
  return {
    scene,
    published,
    info,
    ran,
    read,
    hud,
    step,
    run,
    towards,
    stepTo,
    goTo,
    until,
    time: () => seconds,
  };
}

export type HamletPlay = ReturnType<typeof playHamlet>;
