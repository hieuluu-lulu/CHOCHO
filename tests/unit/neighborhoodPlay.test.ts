import { describe, expect, it } from 'vitest';
import { DOG_AI_CONFIG, DOG_PROFILES } from '../../src/data/dogs';
import { BICYCLE_CONFIG } from '../../src/data/bicycle';
import { KEEPSAKE_IDS } from '../../src/data/collectibles';
import { ENCOUNTER_CONFIG } from '../../src/data/encounters';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { EMPTY_HUD } from '../../src/game/GameplayHud';
import type { PlayerActions } from '../../src/game/input/PlayerActions';
import { Route } from '../../src/game/navigation/Route';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { NEIGHBORHOOD_SPAWN, ROAD_END } from '../../src/game/world/neighborhood/layout';
import {
  NEIGHBORHOOD_DOG_AREA,
  NEIGHBORHOOD_DOGS,
} from '../../src/game/world/neighborhood/neighborhoodDogs';
import {
  NEIGHBORHOOD_BICYCLE,
  NEIGHBORHOOD_ENCOUNTERS,
  NEIGHBORHOOD_NOTICES,
  NEIGHBORHOOD_SAFE_ZONE,
  NOTICE_BOARD,
} from '../../src/game/world/neighborhood/neighborhoodPlay';
import {
  directionTo,
  ROUND_WITH_MUC,
  SHORTCUT_RUN,
  WAY_REACH,
  WAY_TO_MUC,
} from '../e2e/pursuitPath';
import { strings } from '../../src/ui/strings';
import { DT, playHamlet } from './hamletPlay';
import { createNeighborhoodNav } from './neighborhoodMap';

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

/**
 * Plays with a keyboard: eight directions, as seen with the camera looking north, and a decision
 * ten times a second.
 */
function atTheKeys({ read, step }: ReturnType<typeof play>) {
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
  return { hold, walk };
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
    expect(NEIGHBORHOOD_NOTICES.map(({ id }) => id)).toEqual(['village-board', 'fair-board']);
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

  it.each(NEIGHBORHOOD_NOTICES)('has a text, as $id has', ({ id }) => {
    const text = strings.play.notices[id];
    expect(text?.title.length).toBeGreaterThan(3);
    expect(text?.lines.length).toBeGreaterThanOrEqual(3);
  });
});

describe.each(['muc', 'bong'] as const)("%s's route", (id) => {
  const { markers, timeLimit } = NEIGHBORHOOD_ENCOUNTERS.pursuits[id] ?? {
    markers: [],
    timeLimit: 0,
  };
  const home = NEIGHBORHOOD_DOGS.find(({ profile }) => profile.id === id) ?? { x: 0, z: 0 };

  it('belongs to a dog that lives here and runs away', () => {
    expect(Object.keys(NEIGHBORHOOD_ENCOUNTERS.pursuits)).toEqual(['muc', 'bong']);
    expect(DOG_PROFILES[id].reaction).toBe('flee');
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

  it('keeps away from the safe zone, where it would be given up', () => {
    for (const { z } of markers) expect(z).toBeLessThan(NEIGHBORHOOD_SAFE_ZONE.minZ - 8);
  });
});

const play = () => playHamlet(nav);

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
      keepsakes: { found: 0, total: KEEPSAKE_IDS.length },
      objective: { mission: 'first-steps', done: 0, total: 5, lesson: 'walk', waits: false },
      sandals: 2,
      time: { part: 'morning', day: 1, fair: false },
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

  it('has a visitor who stays in the yard caught by the shorts, unharmed, for no points', () => {
    const game = play();
    const { scene, info, hud, goTo, until, run, read } = game;
    goToVangsGate(game);
    goTo(-4.2, -13.8, false, 0.6);
    until('the end', () => hud().result !== null, 15);
    expect(hud()).toMatchObject({
      result: { outcome: 'caught', dog: 'Vàng', score: 0, points: 0 },
    });
    expect(info()).toMatchObject({ held: true, torn: 0, 'vang.state': 'TUG' });

    // Held, the player gets no further than the cloth stretches, whatever they press.
    const from = (): number => Math.hypot(read('x') - read('vang.x'), read('z') - read('vang.z'));
    run(DOG_AI_CONFIG.tugDuration - 0.1, { moveY: 1, sprint: true, jumpPressed: true });
    expect(info()).toMatchObject({ held: true, torn: 0, grounded: true });
    expect(from()).toBeLessThan(DOG_PROFILES.vang.radius + PLAYER_CONFIG.radius + 0.5);

    // Then it rips; they fly off and flail, and a moment later they walk on.
    until('the rip', () => info().torn === 1, 0.3);
    expect(info()).toMatchObject({ held: false, startled: true, 'vang.state': 'COOLDOWN' });
    run(ENCOUNTER_CONFIG.stumbleDuration + 0.1, { moveY: 1, sprint: true });
    expect(info().startled).toBe(false);
    const [x, z] = [read('x'), read('z')];
    run(0.8, { moveY: 1, sprint: true });
    expect(Math.hypot(read('x') - x, read('z') - z)).toBeGreaterThan(1);

    // Vàng has had its run: standing next to it starts nothing, and there is nothing to tease.
    run(5);
    expect(info().encounter).toBe('none');
    expect(info().prompt).not.toBe('tease');
    scene.dispose();
  });

  it('is let go of at once, shorts and all, when the player goes back to the spawn', () => {
    const game = play();
    const { scene, info, hud, goTo, until, step, run, read } = game;
    goToVangsGate(game);
    goTo(-4.2, -13.8, false, 0.6);
    until('the end', () => hud().result !== null, 15);
    run(0.5);
    expect(info().held).toBe(true);
    step({ resetPressed: true });
    expect(info()).toMatchObject({ held: false, startled: false, torn: 0 });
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
    const { scene, info, hud, read } = game;
    const { hold, walk } = atTheKeys(game);
    const bolted = (): boolean => info().encounter === 'pursuit';
    walk(WAY_TO_MUC, bolted);
    for (let i = 0; i < 200 && !bolted(); i += 1) hold(read('muc.x'), read('muc.z'), false);
    expect(info().encounter).toBe('pursuit');

    walk(ROUND_WITH_MUC, () => hud().result !== null);
    expect(hud().result?.outcome).toBe('pursuit-complete');
    expect(hud().result?.points).toBeGreaterThan(ENCOUNTER_CONFIG.pursuitScore);
    scene.dispose();
  });

  it('is not needed to run the shortcuts with a keyboard, with Mực looking on', () => {
    const game = play();
    const { scene, info, hud, step } = game;
    const { walk } = atTheKeys(game);
    const isOffered = (): boolean => hud().prompt?.action === 'run';
    walk(
      [
        { x: 0, z: -4 },
        { x: -1.1, z: -20.9 },
      ],
      isOffered,
    );
    expect(isOffered()).toBe(true);
    step({ interactPressed: true });
    walk(SHORTCUT_RUN, () => hud().result !== null);
    expect(hud().result).toMatchObject({ outcome: 'run-complete', run: 'shortcut-run' });
    expect(info().encounter).toBe('none');
    expect([...game.ran]).toEqual([]);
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

describe('the bicycle and the sandals in the hamlet', () => {
  const BIKE = NEIGHBORHOOD_BICYCLE;

  /** Walks up to the bicycle and gets on. */
  function getOn(game: ReturnType<typeof play>): void {
    const { hud, goTo, step } = game;
    goTo(BIKE.x + 0.9, BIKE.z + 0.6, false, 0.4);
    expect(hud().prompt).toEqual({ action: 'mount', target: 'bicycle' });
    step({ interactPressed: true });
    expect(hud()).toMatchObject({ riding: true, prompt: null });
  }

  it('stands where nothing is in its way, in reach of nothing else, a few steps from the spawn', () => {
    const { radius, height, stepHeight } = PLAYER_CONFIG;
    expect(world.isCircleFree(BIKE.x, BIKE.z, radius + 0.3, stepHeight, height)).toBe(true);
    expect(world.groundHeight(BIKE.x, BIKE.z, radius, 1)).toBe(0);
    const fromSpawn = Math.hypot(BIKE.x - NEIGHBORHOOD_SPAWN.x, BIKE.z - NEIGHBORHOOD_SPAWN.z);
    expect(fromSpawn).toBeGreaterThan(BICYCLE_CONFIG.mountRange);
    expect(fromSpawn).toBeLessThan(5);
    for (const notice of NEIGHBORHOOD_NOTICES) {
      const apart = Math.hypot(BIKE.x - notice.x, BIKE.z - notice.z);
      expect(apart).toBeGreaterThan(BICYCLE_CONFIG.mountRange + 0.5);
    }
    // Outside the gate: getting on is always safe.
    expect(BIKE.z).toBeGreaterThan(NEIGHBORHOOD_SAFE_ZONE.minZ);
  });

  it('is ridden up the lane faster than anybody runs, and left where the rider gets off', () => {
    const game = play();
    const { scene, info, hud, read, goTo, step, run } = game;
    getOn(game);
    expect(info()).toMatchObject({ riding: true, x: BIKE.x, z: BIKE.z, waving: false });
    goTo(0, -3, true, 1.2);
    const start = { z: read('z'), time: game.time() };
    goTo(0, -17, true, 1.2);
    const pace = (start.z - read('z')) / (game.time() - start.time);
    expect(pace).toBeGreaterThan(PLAYER_CONFIG.sprintSpeed * 1.15);
    expect(read('speed')).toBeGreaterThan(PLAYER_CONFIG.sprintSpeed);
    // A ride is the first half of its mission.
    expect(scene.debugInfo()['progress.lesson']).not.toBe('ride');

    // Getting off stops it there. Pressed together with interact, it is still getting off: the
    // rider does not climb straight back on.
    step({ jumpPressed: true, interactPressed: true });
    expect(hud()).toMatchObject({ riding: false, prompt: { action: 'mount' } });
    expect(info()).toMatchObject({ grounded: true, 'bicycle.speed': 0 });
    const parked = { x: read('bicycle.x'), z: read('bicycle.z') };
    expect(Math.hypot(read('x') - parked.x, read('z') - parked.z)).toBeCloseTo(
      BICYCLE_CONFIG.dismountOffset,
      1,
    );
    run(1, { moveY: -1 });
    expect([read('bicycle.x'), read('bicycle.z')]).toEqual([parked.x, parked.z]);
    // Back at the spawn, the bicycle is back at its place too.
    scene.respawnPlayer();
    expect(info()).toMatchObject({ riding: false, 'bicycle.x': BIKE.x, 'bicycle.z': BIKE.z });
    scene.dispose();
  });

  it('never leaves the hamlet or gets into anything solid, however wildly it is ridden', () => {
    const game = play();
    const { scene, read, step, until } = game;
    getOn(game);
    const { radius, height, stepHeight } = PLAYER_CONFIG;
    let seed = 7;
    const random = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    let actions: Partial<PlayerActions> = { moveY: 1 };
    let [furthest, falls] = [0, 0];
    for (let i = 0; i < 60 * 150; i += 1) {
      if (i % 30 === 0) {
        actions = {
          moveX: random() * 2 - 1,
          moveY: random() * 1.6 - 0.4,
          sprint: random() < 0.8,
          lookX: random() < 0.2 ? random() - 0.5 : 0,
        };
      }
      step(actions);
      // At speed into the ditch: out of it again, back to the bicycle, and on.
      if (scene.debugInfo()['ditch.phase'] !== '') {
        falls += 1;
        until('out of the ditch', () => scene.debugInfo()['ditch.phase'] === '', 12);
        const by = { x: read('bicycle.x'), z: read('bicycle.z') };
        const { hud, stepTo } = game;
        for (let walk = 0; walk < 12 * 60 && hud().prompt?.action !== 'mount'; walk += 1)
          stepTo(by.x, by.z);
        step({ interactPressed: true });
      }
      if (scene.debugInfo().riding !== true) break;
      const [x, y, z] = [read('x'), read('y'), read('z')];
      expect(world.isOutOfBounds({ x, y, z })).toBe(false);
      // Down into a paddy, or onto the bed of a canal, at most.
      expect(y).toBeGreaterThanOrEqual(-0.75);
      expect(y).toBeLessThan(1.2);
      expect(
        world.isCircleFree(x, z, radius, y + stepHeight, y + height),
        `${String(x)}, ${String(z)}`,
      ).toBe(true);
      furthest = Math.max(furthest, Math.hypot(x - NEIGHBORHOOD_SPAWN.x, z - NEIGHBORHOOD_SPAWN.z));
    }
    // Nothing but the ditch threw the rider off, and they got well away.
    expect(falls).toBeLessThan(6);
    expect(scene.debugInfo().riding).toBe(true);
    expect(furthest).toBeGreaterThan(10);
    scene.dispose();
  });

  it('rings Vàng into a chase from the saddle, and gets away through the gate', () => {
    const game = play();
    const { scene, info, hud, step, until, stepTo } = game;
    getOn(game);
    goToVangsGate(game);
    until('the prompt', () => hud().prompt?.action === 'ring', 20);
    expect(hud().prompt).toEqual({ action: 'ring', target: 'Vàng' });
    step({ interactPressed: true });
    expect(info()).toMatchObject({ 'vang.state': 'BARK_REACT', 'vang.reason': 'teased' });
    // Ringing is not waving.
    expect(info().waving).toBe(false);
    let fastest = 0;
    for (let i = 0; i < 25 / DT && hud().result === null; i += 1) {
      stepTo(0, 2);
      if (info()['vang.state'] === 'CHASE_PLAYER')
        fastest = Math.max(fastest, game.read('vang.speed'));
    }
    expect(hud().result?.outcome).toBe('escaped-safe');
    // No dog can resist a bicycle: it ran faster than it ever does after somebody on foot.
    expect(fastest).toBeGreaterThan(DOG_PROFILES.vang.runSpeed + 0.5);
    expect(fastest).toBeLessThanOrEqual(DOG_PROFILES.vang.bicycleRunSpeed + 1e-6);
    expect(hud().riding).toBe(true);
    scene.dispose();
  });

  it('is stopped dead when Vàng gets hold of the rider, who keeps their seat but not that of the shorts', () => {
    const game = play();
    const { scene, info, hud, stepTo, read, run } = game;
    getOn(game);
    goToVangsGate(game);
    // Dawdling about in the middle of its yard.
    for (let i = 0; i < 20 / DT && hud().result === null; i += 1) stepTo(-4.4, -14.2, false);
    expect(hud().result).toMatchObject({ outcome: 'caught', points: 0 });
    expect(info()).toMatchObject({ held: true, riding: true, 'bicycle.speed': 0 });
    const [x, z] = [read('x'), read('z')];
    run(DOG_AI_CONFIG.tugDuration + 0.1, { moveY: 1, sprint: true });
    expect(info()).toMatchObject({ held: false, torn: 1, startled: true, riding: true });
    run(ENCOUNTER_CONFIG.stumbleDuration - 0.2, { moveY: 1, sprint: true });
    expect(Math.hypot(read('x') - x, read('z') - z)).toBeLessThan(0.05);
    scene.dispose();
  });

  it('sets Vàng off with a sandal from further than a wave reaches, and shakes it off with the other', () => {
    const game = play();
    const { scene, info, hud, step, until, run, goTo, read } = game;
    goToVangsGate(game);
    until('Vàng sees the visitor', () => info()['vang.sees'] === true, 15);
    expect(hud().sandals).toBe(2);
    step({ throwPressed: true });
    expect(hud().sandals).toBe(1);
    until('the sandal lands', () => String(info()['sandals.states']).startsWith('lying'), 2);
    // Whether it had begun to growl by itself or not: now it comes.
    expect(info()['vang.state']).toBe('BARK_REACT');
    expect(hud().warning).toEqual({ dog: 'Vàng', teased: true });
    until('the chase', () => hud().encounter?.kind === 'escape', 3, { moveY: -1, sprint: true });

    // Thrown over the shoulder while running away.
    run(0.6, { moveY: -1, sprint: true });
    step({ throwPressed: true, moveY: -1, sprint: true });
    expect(hud().sandals).toBe(0);
    until('it lands', () => !String(info()['sandals.states']).includes('flying'), 2, {
      moveY: -1,
      sprint: true,
    });
    expect(info()).toMatchObject({ 'vang.state': 'INSPECT_SANDAL', encounter: 'none' });
    expect(hud().result).toMatchObject({ outcome: 'escaped-distracted', dog: 'Vàng' });
    expect(hud().result?.points).toBeGreaterThanOrEqual(ENCOUNTER_CONFIG.escapeScore);
    expect(scene.debugInfo()['progress.missions']).toBeGreaterThanOrEqual(1);

    // Both are out: there is nothing to throw, until one is picked up again.
    run(0.5);
    step({ throwPressed: true });
    expect(hud().sandals).toBe(0);
    until('Vàng has had enough', () => info()['vang.state'] !== 'INSPECT_SANDAL', 6);
    goTo(read('sandals.x'), read('sandals.z'), false, 0.5, 20);
    until('one is back on', () => hud().sandals >= 1, 1);
    scene.dispose();
  });

  it('has Mực make off with a sandal, and gives it back to whoever runs its round', () => {
    const game = play();
    const { scene, info, hud, step, until, read, run } = game;
    for (const spot of WAY_TO_MUC) game.goTo(spot.x, spot.z, true, WAY_REACH, 60);
    until(
      'Mực sees the visitor',
      () => info()['muc.sees'] === true && read('muc.distance') > 4.6,
      10,
    );
    step({ throwPressed: true });
    until('Mực has it', () => String(info()['sandals.states']).startsWith('carried'), 4);
    expect(hud()).toMatchObject({ sandals: 1, encounter: { kind: 'pursuit', dog: 'Mực' } });
    expect(info()['muc.reason']).toBe('snatched');

    for (let i = 0; i < 45 / DT && hud().result === null; i += 1)
      game.stepTo(read('markers.nextX'), read('markers.nextZ'));
    expect(hud().result?.outcome).toBe('pursuit-complete');
    // Dropped at the finish, where the winner stands.
    expect(String(info()['sandals.states'])).toMatch(/^(lying|worn)/);
    run(1);
    until('it is back on', () => hud().sandals === 2, 25);
    scene.dispose();
  });
});

describe('beyond the hamlet', () => {
  const BIKE = NEIGHBORHOOD_BICYCLE;
  const route = (id: 'muc' | 'bong') =>
    NEIGHBORHOOD_ENCOUNTERS.pursuits[id] ?? { markers: [], timeLimit: 0 };

  const placesOf = (published: ReturnType<typeof play>['published']): string[] =>
    published.flatMap(({ news }) => (news?.kind === 'place' ? [news.id] : []));

  /** Gets on the bicycle and rides along the dike road to a spot on it. */
  function rideTo(game: ReturnType<typeof play>, x: number): void {
    const { hud, goTo, step } = game;
    goTo(BIKE.x + 0.9, BIKE.z + 0.6, false, 0.4);
    step({ interactPressed: true });
    expect(hud().riding).toBe(true);
    goTo(x, 6, true, 1.5, 60);
    step({ jumpPressed: true });
    expect(hud().riding).toBe(false);
  }

  it('lets the dike road be ridden to the market, and the orchard behind it be found', () => {
    const game = play();
    const { scene, info, read, goTo, published } = game;
    rideTo(game, 65);
    // The road is safe all the way, and nobody was after the rider.
    expect(info()).toMatchObject({ encounter: 'none', 'encounter.result': '' });
    goTo(65, -6, false, 0.8);
    goTo(65, -18.6, false, 0.8);
    // From the market's back into the orchard.
    goTo(65, -24, false, 0.8, 20);
    expect(read('z')).toBeLessThan(-22);
    expect(placesOf(published)).toContain('market');
    scene.dispose();
  });

  it('has the communal house right across the road from the village gate', () => {
    const { scene, read, goTo, step, towards, published } = play();
    goTo(-24, 6, false, 0.6);
    goTo(-24, 11, false, 0.6);
    goTo(-24, 18.4, false, 0.8);
    expect(placesOf(published)).toContain('communal-house');
    // Round the incense burner, and up the steps onto the platform of the hall.
    goTo(-22, 20.4, false, 0.5);
    goTo(-24, 21.8, false, 0.5);
    for (let i = 0; i < 90; i += 1) step(towards(-24, 24.4, false));
    expect(read('y')).toBeCloseTo(0.28);
    expect(read('z')).toBeGreaterThan(23.2);
    scene.dispose();
  });

  it('has Ú bark for a long time and then come after a visitor, who gets away onto the road', () => {
    const game = play();
    const { scene, info, hud, goTo, stepTo, published } = game;
    rideTo(game, 65);
    goTo(65, -6, false, 0.8);
    // Up to it, wherever it has strolled to, until it growls; then stand and take the warning.
    let warned = Infinity;
    for (let i = 0; i < 40 / DT && hud().encounter?.kind !== 'escape'; i += 1) {
      if (hud().warning?.dog === 'Ú') {
        warned = Math.min(warned, game.time());
        // Not from the very edge of its yard, where it leaves it at a bark.
        const away = Math.hypot(
          game.read('u.x') - game.read('x'),
          game.read('u.z') - game.read('z'),
        );
        if (away > 2.8) game.stepTo(game.read('u.x'), game.read('u.z'), false);
        else game.step();
      } else {
        game.stepTo(game.read('u.x'), game.read('u.z'), false);
      }
    }
    expect(hud().encounter?.kind).toBe('escape');
    // The longest warning of any dog: nobody is taken by surprise.
    expect(game.time() - warned).toBeGreaterThan(1.2);
    expect(hud().encounter).toMatchObject({ dog: 'Ú' });
    for (let i = 0; i < 20 / DT && hud().result === null; i += 1) stepTo(65, 3);
    expect(hud().result).toMatchObject({ outcome: 'escaped-safe', dog: 'Ú' });
    expect(hud().result?.points).toBeGreaterThanOrEqual(ENCOUNTER_CONFIG.escapeScore);
    expect(info()['u.state']).toBe('RETURN_HOME');
    // It is a record of its own, beside Vàng's and Mực's.
    expect(published.at(-1)?.score).toBeGreaterThanOrEqual(ENCOUNTER_CONFIG.escapeScore);
    scene.dispose();
  });

  it('has Bông lead a visitor once round the football field and wait at the end', () => {
    const game = play();
    const { scene, info, hud, read, goTo, stepTo } = game;
    rideTo(game, -61);
    goTo(-61, -6, false, 0.8);
    for (let i = 0; i < 30 / DT && info().encounter !== 'pursuit'; i += 1)
      stepTo(read('bong.x'), read('bong.z'), false);
    expect(hud().encounter).toMatchObject({
      kind: 'pursuit',
      dog: 'Bông',
      total: route('bong').markers.length,
    });
    const started = game.time();
    let furthest = 0;
    while (hud().result === null && game.time() - started < route('bong').timeLimit + 5) {
      stepTo(read('markers.nextX'), read('markers.nextZ'));
      if (info()['bong.state'] === 'FLEE_PLAYER')
        furthest = Math.max(furthest, read('bong.distance'));
    }
    expect(hud().result).toMatchObject({ outcome: 'pursuit-complete', dog: 'Bông' });
    expect(hud().result?.points).toBeGreaterThan(ENCOUNTER_CONFIG.pursuitScore);
    // It waited whenever it got too far ahead.
    expect(furthest).toBeLessThan(DOG_AI_CONFIG.fleeComfortDistance + 1.5);
    expect(read('z')).toBeLessThan(NEIGHBORHOOD_SAFE_ZONE.minZ - 8);
    scene.dispose();
  });

  it('ends at the river, on the landing, and in the sea at the other end', () => {
    const west = play();
    west.goTo(-70, 6, true, 1, 60);
    west.run(6, { moveX: -1, sprint: true });
    // Out on the planks, and no further.
    expect(west.read('x')).toBeLessThan(-84);
    expect(west.read('x')).toBeGreaterThan(-86.5);
    expect(west.read('y')).toBeCloseTo(0.24);
    expect(
      west.published.some(({ news }) => news?.kind === 'place' && news.id === 'river-landing'),
    ).toBe(true);
    west.scene.dispose();

    const progress = new ProgressSystem();
    const east = playHamlet(nav, progress);
    east.goTo(ROAD_END.east - 8, 6, true, 1, 60);
    // On through the dune, over the beach and out until there is no ground underfoot.
    for (const [x, z] of [
      [262, 5],
      [274, 2.6],
      [288, 1],
      [314, 0],
    ] as const)
      east.goTo(x, z, true, 1, 60);
    expect(east.info().swimming).toBe(true);
    const news = east.published.flatMap(({ news }) => (news?.kind === 'place' ? [news.id] : []));
    expect(news).toContain('beach');
    const along = east.towards(314, -40, true);
    east.until('a swim', () => progress.hasLesson('swim'), 12, along);
    east.scene.dispose();
  });
});
