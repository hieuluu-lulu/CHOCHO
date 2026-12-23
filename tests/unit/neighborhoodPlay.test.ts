import { describe, expect, it } from 'vitest';
import { DOG_AI_CONFIG, DOG_PROFILES } from '../../src/data/dogs';
import { ENCOUNTER_CONFIG } from '../../src/data/encounters';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { EMPTY_HUD, type GameplayHud } from '../../src/game/GameplayHud';
import type { PlayerActions } from '../../src/game/input/PlayerActions';
import { Route } from '../../src/game/navigation/Route';
import { NEIGHBORHOOD_SPAWN } from '../../src/game/world/neighborhood/layout';
import {
  NEIGHBORHOOD_DOG_AREA,
  NEIGHBORHOOD_DOGS,
} from '../../src/game/world/neighborhood/neighborhoodDogs';
import {
  NEIGHBORHOOD_ENCOUNTERS,
  NEIGHBORHOOD_NOTICES,
  NEIGHBORHOOD_SAFE_ZONE,
  NOTICE_BOARD,
} from '../../src/game/world/neighborhood/neighborhoodPlay';
import { NeighborhoodScene } from '../../src/scenes/NeighborhoodScene';
import { directionTo, ROUND_WITH_MUC, WAY_REACH, WAY_TO_MUC } from '../e2e/pursuitPath';
import { strings } from '../../src/ui/strings';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';
import { createNeighborhoodNav } from './neighborhoodMap';

const DT = 1 / 60;
const { nav, world } = createNeighborhoodNav();
const MUC_ROUTE = NEIGHBORHOOD_ENCOUNTERS.pursuits.muc ?? { markers: [], timeLimit: 0 };

/** Length of the way a dog takes from one spot to another; Infinity if there is none. */
function wayLength(fromX: number, fromZ: number, toX: number, toZ: number): number {
  const route = new Route();
  nav.plan(route, fromX, fromZ, toX, toZ);
  if (!route.reachesGoal) return Infinity;
  let [x, z, length] = [fromX, fromZ, 0];
  for (let i = 0; i < route.remaining; i += 1) {
    length += Math.hypot(route.aheadX(i) - x, route.aheadZ(i) - z);
    [x, z] = [route.aheadX(i), route.aheadZ(i)];
  }
  return length;
}

describe('where the hamlet is safe', () => {
  it('is everything outside the village gate, where no dog goes', () => {
    const { minZ, maxZ } = NEIGHBORHOOD_SAFE_ZONE;
    expect(minZ).toBeGreaterThan(NEIGHBORHOOD_DOG_AREA.maxZ + 1);
    expect(NEIGHBORHOOD_SPAWN.z).toBeGreaterThan(minZ);
    expect(NEIGHBORHOOD_SPAWN.z).toBeLessThan(maxZ);
    expect(NEIGHBORHOOD_ENCOUNTERS.safeZones).toEqual([NEIGHBORHOOD_SAFE_ZONE]);
    // No dog lives where a chase could not even start.
    for (const { z, profile } of NEIGHBORHOOD_DOGS)
      expect(z + profile.leashRadius, profile.id).toBeLessThan(minZ + profile.leashRadius - 10);
  });
});

describe('the village notice board', () => {
  const [board] = NEIGHBORHOOD_NOTICES;

  it('stands by the gate, off the way in, and can be walked up to from the road', () => {
    expect(NEIGHBORHOOD_NOTICES).toHaveLength(1);
    const { radius, height } = PLAYER_CONFIG;
    // Solid where it stands, free in front of it. The probe is a finger's width in front of the
    // bamboo, so it is the board that stops it: beside the board the same probe goes through.
    const probe = { z: NOTICE_BOARD.z + 0.1, radius: 0.04 };
    expect(world.isCircleFree(NOTICE_BOARD.x, probe.z, probe.radius, 0.1, height)).toBe(false);
    expect(world.isCircleFree(NOTICE_BOARD.x - 1.1, probe.z, probe.radius, 0.1, height)).toBe(true);
    expect(world.isCircleFree(board?.x ?? 0, board?.z ?? 0, radius, 0.1, height)).toBe(true);
    const { x, z } = NEIGHBORHOOD_SPAWN;
    expect(
      world.isSegmentClear(x, z, board?.x ?? 0, (board?.z ?? 0) + 0.4, radius, 0.1, height),
    ).toBe(true);
    // Whoever walks straight in through the gate is not asked to read it.
    expect(Math.abs(board?.x ?? 0)).toBeGreaterThan((board?.radius ?? 0) + 1);
    // And nobody at the spawn is.
    expect(Math.hypot((board?.x ?? 0) - x, (board?.z ?? 0) - z)).toBeGreaterThan(
      (board?.radius ?? 0) + 1,
    );
  });

  it('has a text', () => {
    const text = strings.play.notices[board?.id ?? ''];
    expect(text?.title.length).toBeGreaterThan(3);
    expect(text?.lines.length).toBeGreaterThanOrEqual(3);
  });
});

describe("Mực's route", () => {
  const { markers, timeLimit } = MUC_ROUTE;
  const home = NEIGHBORHOOD_DOGS.find(({ profile }) => profile.id === 'muc') ?? { x: 0, z: 0 };

  it('belongs to a dog that lives in the hamlet and runs away', () => {
    expect(Object.keys(NEIGHBORHOOD_ENCOUNTERS.pursuits)).toEqual(['muc']);
    expect(DOG_PROFILES.muc.reaction).toBe('flee');
    expect(markers.length).toBeGreaterThanOrEqual(5);
    expect(markers.length).toBeLessThanOrEqual(12);
  });

  it('has every marker on ground that a dog and the player can stand on', () => {
    const { radius, height } = PLAYER_CONFIG;
    for (const { x, z } of markers) {
      expect(nav.isFree(x, z), `${String(x)}, ${String(z)}`).toBe(true);
      expect(world.isCircleFree(x, z, radius, 0.1, height)).toBe(true);
      expect(world.groundHeight(x, z, radius, 0.5)).toBe(0);
    }
  });

  it('leads from marker to marker by ways a dog can take, without doubling back', () => {
    let [x, z] = [home.x, home.z];
    let total = 0;
    for (const marker of markers) {
      const length = wayLength(x, z, marker.x, marker.z);
      const direct = Math.hypot(marker.x - x, marker.z - z);
      // Each stretch is a real way, and nearly the straight line: no marker hides behind a detour.
      expect(length, `${String(marker.x)}, ${String(marker.z)}`).toBeLessThan(direct * 1.35 + 1);
      // Far enough apart that passing one does not collect the next.
      if (marker !== markers[0]) expect(direct).toBeGreaterThan(ENCOUNTER_CONFIG.markerRadius * 2);
      total += length;
      [x, z] = [marker.x, marker.z];
    }
    expect(total).toBeGreaterThan(60);
    expect(total).toBeLessThan(110);
    // A sprint makes it with time to spare; dawdling does not.
    expect(total / PLAYER_CONFIG.sprintSpeed).toBeLessThan(timeLimit * 0.55);
    expect(total / (PLAYER_CONFIG.walkSpeed * 0.6)).toBeGreaterThan(timeLimit);
  });

  it('ends inside the hamlet, away from the safe zone', () => {
    for (const { z } of markers) expect(z).toBeLessThan(NEIGHBORHOOD_SAFE_ZONE.minZ - 10);
  });
});

/** The scene as the game runs it, with a player steered by a script. */
function play() {
  const published: GameplayHud[] = [];
  const scene = new NeighborhoodScene(createFakeAssets(), { onHud: (hud) => published.push(hud) });
  const route = new Route();
  let seconds = 0;
  const info = () => scene.debugInfo();
  const read = (name: string): number => Number(info()[name]);
  const hud = (): GameplayHud => {
    const last = published.at(-1);
    if (!last) throw new Error('Nothing published');
    return last;
  };
  const step = (actions: Partial<PlayerActions> = {}): void => {
    scene.update(DT, actionsWith(actions));
    seconds += DT;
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
  /**
   * One step towards a spot, round whatever is in the way: along the dogs' waypoints inside the
   * hamlet, straight ahead outside it.
   */
  const stepTo = (x: number, z: number, sprint = true): void => {
    const [fromX, fromZ] = [read('x'), read('z')];
    const inside = fromZ < NEIGHBORHOOD_DOG_AREA.maxZ && z < NEIGHBORHOOD_DOG_AREA.maxZ;
    if (inside) nav.plan(route, fromX, fromZ, x, z);
    // A waypoint the player stands on already is behind them.
    while (inside && route.remaining > 1 && Math.hypot(route.x - fromX, route.z - fromZ) < 0.5)
      route.advance();
    const useRoute = inside && route.remaining > 0;
    step(towards(useRoute ? route.x : x, useRoute ? route.z : z, sprint));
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
  return { scene, published, info, read, hud, step, run, stepTo, goTo, until, time: () => seconds };
}

/** In through the gate and up the main lane to the opening of Vàng's yard. */
function goToVangsGate({ goTo }: ReturnType<typeof play>): void {
  goTo(0, -3);
  goTo(-0.4, -13.8);
}

describe('playing in the hamlet', () => {
  it('starts with nothing to do at the spawn but wave', () => {
    const { scene, info, hud, step } = play();
    expect(hud()).toEqual({
      ...EMPTY_HUD,
      keepsakes: { found: 0, total: 10 },
      objective: { mission: 'first-steps', done: 0, total: 5, lesson: 'walk' },
    });
    step({ interactPressed: true });
    expect(info()).toMatchObject({ waving: true, prompt: '', encounter: 'none', score: 0 });
    scene.dispose();
  });

  it('lets the visitor read the notice board by the gate and put it away again', () => {
    const { scene, info, hud, step, goTo, run } = play();
    const [board] = NEIGHBORHOOD_NOTICES;
    goTo(board?.x ?? 0, (board?.z ?? 0) + 0.6, false);
    expect(hud().prompt).toEqual({ action: 'read', target: 'village-board' });
    step({ interactPressed: true });
    expect(hud()).toMatchObject({ notice: 'village-board', prompt: { action: 'close' } });
    // Reading is not waving.
    expect(info().waving).toBe(false);
    step({ interactPressed: true });
    expect(hud()).toMatchObject({ notice: null, prompt: { action: 'read' } });

    // Open again, and walk away: it closes by itself.
    step({ interactPressed: true });
    expect(hud().notice).toBe('village-board');
    goTo(NEIGHBORHOOD_SPAWN.x, NEIGHBORHOOD_SPAWN.z + 1, true, 0.6);
    run(0.2);
    expect(hud()).toMatchObject({ notice: null, prompt: null });
    scene.dispose();
  });

  it('teases Vàng from the lane, runs for the gate and gets away with the points', () => {
    const game = play();
    const { scene, info, hud, step, goTo, until, stepTo } = game;
    goToVangsGate(game);
    until('the prompt', () => hud().prompt?.action === 'tease', 15);
    expect(hud().prompt).toEqual({ action: 'tease', target: 'Vàng' });
    step({ interactPressed: true });
    expect(info()).toMatchObject({ 'vang.state': 'BARK_REACT', 'vang.reason': 'teased' });
    expect(info().waving).toBe(true);
    expect(hud()).toMatchObject({
      warning: { dog: 'Vàng', teased: true },
      prompt: null,
      encounter: null,
    });

    // The bark is the head start.
    for (let i = 0; i < 20 / DT && hud().result === null; i += 1) stepTo(0, 2);
    expect(info()['encounter.result']).toBe('escaped-safe');
    const score = hud().result?.score ?? 0;
    expect(score).toBeGreaterThan(ENCOUNTER_CONFIG.escapeScore);
    expect(hud()).toMatchObject({
      encounter: null,
      warning: null,
      result: { outcome: 'escaped-safe', dog: 'Vàng', points: score, best: score },
    });
    expect(info()['vang.state']).toBe('RETURN_HOME');
    expect(game.read('z')).toBeGreaterThan(NEIGHBORHOOD_SAFE_ZONE.minZ);
    // The chase was shown while it ran.
    expect(game.published.some(({ encounter }) => encounter?.kind === 'escape')).toBe(true);

    // The result leaves the screen by itself; the score stays.
    goTo(NEIGHBORHOOD_SPAWN.x, NEIGHBORHOOD_SPAWN.z, false, 0.6);
    const total = hud().score;
    expect(total).toBeGreaterThanOrEqual(score);
    game.run(ENCOUNTER_CONFIG.resultDuration);
    expect(hud()).toMatchObject({ score: total, result: null });
    scene.dispose();
  });

  it('pays for Vàng only what beats the record, however often it is set off', () => {
    const game = play();
    const { scene, hud, step, until, stepTo } = game;
    let paid = 0;
    let best = 0;
    for (let round = 0; round < 3; round += 1) {
      goToVangsGate(game);
      until('the prompt', () => hud().prompt?.action === 'tease', 30);
      const before = hud().score;
      step({ interactPressed: true });
      for (let i = 0; i < 20 / DT && hud().result === null; i += 1) stepTo(0, 2);
      const result = hud().result;
      expect(result?.outcome).toBe('escaped-safe');
      best = Math.max(best, result?.score ?? 0);
      paid += result?.points ?? 0;
      expect(result?.best).toBe(best);
      // What the first win completes besides (a mission) comes only once, too.
      if (round > 0) expect(hud().score - before).toBe(result?.points);
      until('the result gone', () => hud().result === null, 10);
    }
    expect(paid).toBe(best);
    scene.dispose();
  });

  it('has a visitor who stays in the yard caught: startled for a moment, unharmed, no points', () => {
    const game = play();
    const { scene, info, hud, goTo, until, run, read } = game;
    goToVangsGate(game);
    goTo(-4.2, -13.8, false, 0.6);
    until('the end', () => hud().result !== null, 15);
    expect(hud()).toMatchObject({
      result: { outcome: 'caught', dog: 'Vàng', score: 0, points: 0 },
    });
    expect(info()).toMatchObject({ startled: true, 'vang.state': 'COOLDOWN' });

    // Startled, the player does not walk on; a moment later they do.
    const [x, z] = [read('x'), read('z')];
    run(ENCOUNTER_CONFIG.stumbleDuration - 0.1, { moveY: 1, sprint: true });
    expect(Math.hypot(read('x') - x, read('z') - z)).toBeLessThan(0.3);
    run(1, { moveY: 1, sprint: true });
    expect(info().startled).toBe(false);
    expect(Math.hypot(read('x') - x, read('z') - z)).toBeGreaterThan(1);

    // Vàng has had its run: standing next to it starts nothing, and there is nothing to tease.
    run(8);
    expect(info()).toMatchObject({ encounter: 'none', prompt: '' });
    scene.dispose();
  });

  it('is over the fright at once when the player goes back to the spawn', () => {
    const game = play();
    const { scene, info, hud, goTo, until, step, run, read } = game;
    goToVangsGate(game);
    goTo(-4.2, -13.8, false, 0.6);
    until('the end', () => hud().result !== null, 15);
    expect(info().startled).toBe(true);
    step({ resetPressed: true });
    expect(info().startled).toBe(false);
    expect([read('x'), read('z')]).toEqual([NEIGHBORHOOD_SPAWN.x, NEIGHBORHOOD_SPAWN.z]);
    // And walks on at once.
    run(0.4, { moveY: 1, sprint: true });
    expect(NEIGHBORHOOD_SPAWN.z - read('z')).toBeGreaterThan(0.5);
    scene.dispose();
  });

  it('offers nothing to tease from the spawn, however the player got back there', () => {
    const game = play();
    const { scene, info, hud, until, step, run, published } = game;
    goToVangsGate(game);
    const { score } = hud();
    until('the prompt', () => hud().prompt?.action === 'tease', 15);
    // The pause menu's way back, which happens between two steps.
    scene.respawnPlayer();
    expect(hud().prompt).toBeNull();
    // Interact in the very first step after it, before the dogs have looked again.
    step({ interactPressed: true });
    expect(info()).toMatchObject({ encounter: 'none', prompt: '', waving: true });
    expect(info()['vang.reason']).not.toBe('teased');
    run(4);
    expect(hud()).toMatchObject({ score, encounter: null, warning: null });
    expect(published.some(({ result, encounter }) => result !== null || encounter !== null)).toBe(
      false,
    );
    scene.dispose();
  });

  it('gives up a chase when the player resets to the spawn', () => {
    const game = play();
    const { scene, info, hud, goTo, until, step, run } = game;
    goToVangsGate(game);
    goTo(-4.2, -13.8, false, 0.6);
    until('the chase', () => info().encounter === 'escape', 10);
    step({ resetPressed: true });
    expect(hud()).toMatchObject({ encounter: null, result: { outcome: 'forfeit', points: 0 } });
    expect([game.read('x'), game.read('z')]).toEqual([NEIGHBORHOOD_SPAWN.x, NEIGHBORHOOD_SPAWN.z]);
    run(0.5);
    // Vàng had hardly left its spot: it is on its way back there, or there already.
    expect(['RETURN_HOME', 'IDLE']).toContain(info()['vang.state']);
    scene.dispose();
  });

  it('follows Mực along its paw prints, all the way round, within the time', () => {
    const game = play();
    const { scene, info, hud, goTo, read, stepTo, published } = game;
    goTo(0, -3);
    goTo(0, -31);
    // Towards the well, where Mực hangs around, until it bolts.
    for (let i = 0; i < 20 / DT && info().encounter !== 'pursuit'; i += 1)
      stepTo(read('muc.x'), read('muc.z'), false);
    expect(hud().encounter).toMatchObject({
      kind: 'pursuit',
      dog: 'Mực',
      collected: 0,
      total: MUC_ROUTE.markers.length,
    });
    expect(info()['muc.state']).toBe('FLEE_PLAYER');

    const started = game.time();
    let furthest = 0;
    let collectedInOrder = true;
    let collected = 0;
    while (hud().result === null && game.time() - started < MUC_ROUTE.timeLimit + 5) {
      stepTo(read('markers.nextX'), read('markers.nextZ'));
      furthest = Math.max(furthest, read('muc.distance'));
      const now = read('markers.collected');
      collectedInOrder &&=
        now === collected || now === collected + 1 || info().encounter === 'none';
      collected = now;
    }
    const took = game.time() - started;
    const { pursuitScore, pursuitBonus } = ENCOUNTER_CONFIG;
    const left = Math.floor(MUC_ROUTE.timeLimit - took);
    const score = pursuitScore + left * pursuitBonus;
    expect(hud()).toMatchObject({
      encounter: null,
      result: { outcome: 'pursuit-complete', dog: 'Mực', score, points: score },
    });
    expect(collectedInOrder).toBe(true);
    // A sprint leaves a comfortable margin, and the dog never ran out of sight for good.
    expect(took).toBeLessThan(MUC_ROUTE.timeLimit * 0.7);
    expect(furthest).toBeLessThan(DOG_AI_CONFIG.fleeComfortDistance + 1);
    // Every marker was counted on the HUD.
    const counts = new Set(
      published.flatMap(({ encounter }) =>
        encounter?.kind === 'pursuit' ? [encounter.collected] : [],
      ),
    );
    expect([...counts].sort((a, b) => a - b)).toEqual(MUC_ROUTE.markers.map((_, index) => index));
    // Mực is done running and stays put.
    expect(['COOLDOWN', 'RETURN_HOME']).toContain(info()['muc.state']);
    scene.dispose();
  });

  it('can be played with a keyboard: eight directions, a decision ten times a second', () => {
    const game = play();
    const { scene, info, hud, read, step } = game;
    /** Holds the keys for a direction, as seen with the camera looking north, for a tenth of a second. */
    const hold = (toX: number, toZ: number, sprint: boolean): void => {
      const { x, z } = directionTo({ x: read('x'), z: read('z') }, { x: toX, z: toZ });
      const length = Math.hypot(x, z) || 1;
      for (let i = 0; i < 6; i += 1) step({ moveX: x / length, moveY: -z / length, sprint });
    };
    const walk = (way: readonly { x: number; z: number }[], done: () => boolean): void => {
      for (const spot of way) {
        for (let i = 0; i < 300 && !done(); i += 1) {
          if (Math.hypot(spot.x - read('x'), spot.z - read('z')) <= WAY_REACH) break;
          hold(spot.x, spot.z, true);
        }
      }
    };
    const bolted = (): boolean => info().encounter === 'pursuit';
    walk(WAY_TO_MUC, bolted);
    for (let i = 0; i < 200 && !bolted(); i += 1) hold(read('muc.x'), read('muc.z'), false);
    expect(info().encounter).toBe('pursuit');

    walk(ROUND_WITH_MUC, () => hud().result !== null);
    expect(hud().result?.outcome).toBe('pursuit-complete');
    expect(hud().result?.points).toBeGreaterThan(ENCOUNTER_CONFIG.pursuitScore);
    scene.dispose();
  });

  it('runs out of time on a player who lets Mực run off alone', () => {
    const game = play();
    const { scene, info, hud, goTo, read, stepTo, until } = game;
    goTo(0, -3);
    goTo(0, -31);
    for (let i = 0; i < 20 / DT && info().encounter !== 'pursuit'; i += 1)
      stepTo(read('muc.x'), read('muc.z'), false);
    expect(info().encounter).toBe('pursuit');
    until('the end', () => hud().result !== null, MUC_ROUTE.timeLimit + 1);
    expect(hud().result).toMatchObject({ outcome: 'pursuit-timeout', points: 0 });
    // The dog waited for the player rather than finishing the round by itself.
    expect(info()).toMatchObject({ 'muc.state': 'COOLDOWN', 'muc.reason': 'called-off' });
    scene.dispose();
  });
});
