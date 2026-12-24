import { describe, expect, it } from 'vitest';
import { BICYCLE_CONFIG } from '../../src/data/bicycle';
import { RUN_IDS } from '../../src/data/collectibles';
import { ENCOUNTER_CONFIG } from '../../src/data/encounters';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import type { RunRoute } from '../../src/game/systems/EncounterSystem';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { NEIGHBORHOOD_ENCOUNTERS } from '../../src/game/world/neighborhood/neighborhoodPlay';
import { NEIGHBORHOOD_SAFE_ZONE } from '../../src/game/world/neighborhood/neighborhoodPlay';
import { DT, MUC_HOME, NOWHERE, ROUTE, SAFE_ZONE, setupField } from './encounterField';
import { playHamlet } from './hamletPlay';
import { createNeighborhoodNav } from './neighborhoodMap';

const { runScore, runBonus, bellRadius, runStartRange } = ENCOUNTER_CONFIG;
const FOOT: RunRoute = {
  id: 'shortcut-run',
  start: { x: 0, z: 30 },
  markers: [
    { x: 6, z: 30 },
    { x: 12, z: 30 },
    { x: 12, z: 24 },
  ],
  timeLimit: 10,
};
const RIDE: RunRoute = {
  ...FOOT,
  id: 'bell-ride',
  start: { x: 0, z: 20 },
  bicycle: { x: 1, z: 20, yaw: 0 },
  bell: true,
};

/** The open field with two runs in it. */
const field = () =>
  setupField({ rules: { safeZones: [SAFE_ZONE], pursuits: { muc: ROUTE }, runs: [FOOT, RIDE] } });

describe('a run against the clock', () => {
  it('is offered at its post, and set off with the interact action', () => {
    const { interactions, encounters, player, stand, step } = field();
    stand(FOOT.start.x + runStartRange + 0.2, FOOT.start.z);
    step();
    expect(interactions.action).toBeNull();
    stand(FOOT.start.x + runStartRange - 0.2, FOOT.start.z);
    step();
    expect([interactions.action, interactions.target]).toEqual(['run', 'shortcut-run']);
    expect(interactions.trigger(player.position)).toBe('run');
    expect([encounters.kind, encounters.dog, encounters.secondsLeft]).toEqual(['run', null, 10]);
    expect(encounters.markers).toBe(FOOT.markers);
    // One game at a time: it is not offered again while it is on.
    step();
    expect(interactions.action).toBeNull();
  });

  it('is won by passing every marker in order, and pays for the time that is left', () => {
    const { encounters, results, stand, step, run, progress } = field();
    expect(encounters.startRun(FOOT)).toBe(true);
    const [first, second, last] = FOOT.markers;
    // A marker passed out of turn does not count.
    stand(second?.x ?? 0, second?.z ?? 0);
    step();
    expect(encounters.collected).toBe(0);
    for (const [index, marker] of [first, second].entries()) {
      stand(marker?.x ?? 0, marker?.z ?? 0);
      step();
      expect(encounters.collected).toBe(index + 1);
    }
    run(3);
    stand(last?.x ?? 0, last?.z ?? 0);
    step();
    const score = runScore + 6 * runBonus;
    expect(results).toEqual([
      { outcome: 'run-complete', dog: '', run: 'shortcut-run', score, points: score, best: score },
    ]);
    expect(encounters.kind).toBe('none');
    // The same again pays nothing.
    expect(progress.recordChallenge('shortcut-run', score).points).toBe(0);
  });

  it('is lost when the time is up, and can be tried again at once', () => {
    const { encounters, results, run } = field();
    encounters.startRun(FOOT);
    run(FOOT.timeLimit + 0.1);
    expect(results).toMatchObject([{ outcome: 'run-timeout', score: 0, points: 0 }]);
    expect(encounters.startRun(FOOT)).toBe(true);
    encounters.forfeit();
    expect(results.at(-1)).toMatchObject({ outcome: 'forfeit', run: 'shortcut-run' });
  });

  it('goes on in the safe zone and past dogs that have something to say about it', () => {
    const { encounters, stand, step, run, until, dog, results } = field();
    encounters.startRun({ ...FOOT, timeLimit: 60 });
    stand(SAFE_ZONE.maxX - 3, 0);
    run(1);
    expect(encounters.kind).toBe('run');
    // Up to Mực, who bolts: that is its own affair now.
    stand(MUC_HOME.x + 2, MUC_HOME.z);
    until('Mực bolts', () => dog('muc').brain.state === 'FLEE_PLAYER');
    step();
    expect([encounters.kind, encounters.run?.id]).toEqual(['run', 'shortcut-run']);
    expect(results).toEqual([]);
  });

  it('counts the bell and not the passing, where it is ridden', () => {
    const { encounters, stand, step, player, results } = field();
    stand(RIDE.start.x - 8, RIDE.start.z);
    encounters.startRun(RIDE);
    const [first, second, last] = RIDE.markers;
    if (!first || !second || !last) throw new Error('Three markers');
    encounters.rang(player.position);
    expect(encounters.collected).toBe(0);
    stand(first.x - bellRadius + 0.1, first.z);
    step();
    expect([encounters.bellInReach, encounters.collected]).toEqual([true, 0]);
    encounters.rang(player.position);
    expect([encounters.bellInReach, encounters.collected]).toEqual([false, 1]);
    for (const { x, z } of [second, last]) {
      stand(x, z);
      step();
      encounters.rang(player.position);
    }
    expect(results).toMatchObject([{ outcome: 'run-complete', run: 'bell-ride' }]);
    // Ringing after the finish does nothing.
    encounters.rang(player.position);
    expect(results).toHaveLength(1);
  });
});

describe('leaving a dog that runs ahead', () => {
  function following() {
    const all = field();
    all.stand(MUC_HOME.x + 2, MUC_HOME.z);
    all.until('the pursuit', () => all.encounters.kind === 'pursuit');
    return all;
  }

  it('is no defeat: no outcome, and the dog goes its way', () => {
    const { encounters, results, run, dog } = following();
    expect(encounters.leaveDog()).toBe(true);
    expect([encounters.kind, encounters.dog, encounters.markers.length]).toEqual(['none', null, 0]);
    expect(encounters.result).toBeNull();
    run(1);
    expect(results).toEqual([]);
    expect(dog('muc').brain.state).not.toBe('CHASE_PLAYER');
  });

  it('is what starting a run does', () => {
    const { encounters, interactions, player, results, stand, step } = following();
    stand(FOOT.start.x, FOOT.start.z);
    step();
    expect(interactions.action).toBe('run');
    interactions.trigger(player.position);
    expect([encounters.kind, encounters.run?.id]).toEqual(['run', 'shortcut-run']);
    expect(results).toEqual([]);
  });

  it('cannot be done to a dog that is after the player', () => {
    const { encounters, teaseVang, until, interactions, stand, step } = field();
    teaseVang();
    until('the chase', () => encounters.kind === 'escape');
    expect(encounters.leaveDog()).toBe(false);
    stand(FOOT.start.x, FOOT.start.z);
    step();
    expect(interactions.action).toBeNull();
    expect(encounters.startRun(FOOT)).toBe(false);
    expect(NOWHERE.z).toBe(FOOT.start.z);
  });
});

describe('what a run does not go with', () => {
  it('is a dog that was teased and is about to come: its chase would be nobody’s game', () => {
    const { encounters, teaseVang, interactions, stand, step, dog } = field();
    teaseVang();
    expect(dog('vang').brain.state).toBe('BARK_REACT');
    stand(FOOT.start.x, FOOT.start.z);
    step();
    expect([encounters.canStartRun, interactions.action]).toEqual([false, null]);
    expect([encounters.startRun(FOOT), encounters.kind]).toEqual([false, 'none']);
  });

  it('is the bicycle, unless it is lent for it', () => {
    const { encounters, interactions, ride, player, step } = field();
    ride.bicycle = { position: player.position };
    ride.canMount = () => true;
    step();
    expect(interactions.action).toBe('mount');
    encounters.startRun(FOOT);
    step();
    expect([interactions.action, interactions.target]).toEqual([null, null]);
    encounters.forfeit();
    // Whoever got off on the ride gets on again.
    encounters.startRun(RIDE);
    step();
    expect([interactions.action, interactions.target]).toEqual(['mount', 'bicycle']);
  });
});

describe('the runs of the hamlet', () => {
  const { nav, world } = createNeighborhoodNav();
  const { radius, height, sprintSpeed, walkSpeed } = PLAYER_CONFIG;
  const runs = NEIGHBORHOOD_ENCOUNTERS.runs ?? [];
  const routeOf = (id: string): RunRoute => {
    const found = runs.find((run) => run.id === id);
    if (!found) throw new Error(`No run ${id}`);
    return found;
  };
  const lengthOf = ({ start, markers }: RunRoute): number =>
    markers.reduce(
      ({ length, from }, to) => ({
        length: length + Math.hypot(to.x - from.x, to.z - from.z),
        from: to,
      }),
      { length: 0, from: start },
    ).length;

  it('are all there, on open ground, with markers that cannot be taken two at once', () => {
    expect(runs.map(({ id }) => id).sort()).toEqual([...RUN_IDS].sort());
    for (const { id, start, markers, bicycle, bell } of runs) {
      const { markerRadius, rideRadius } = ENCOUNTER_CONFIG;
      const reach = bell ? bellRadius : bicycle ? rideRadius : markerRadius;
      for (const [index, spot] of [start, ...markers].entries()) {
        const at = `${id} ${String(index)}`;
        const land = Math.max(world.terrainHeight(spot.x, spot.z), 0);
        expect(world.isCircleFree(spot.x, spot.z, radius, land + 0.1, land + height), at).toBe(
          true,
        );
        expect(world.groundHeight(spot.x, spot.z, radius, land + 0.5), at).toBeCloseTo(land, 2);
        const before = markers[index - 2];
        if (before)
          expect(Math.hypot(spot.x - before.x, spot.z - before.z), at).toBeGreaterThan(reach);
      }
    }
  });

  it('lead home along the pond with nothing in the way, once out of the big house’s gate', () => {
    const [from, corner, home] = routeOf('shortcut-run').markers.slice(-3);
    if (!from || !corner || !home) throw new Error('The run is too short');
    // Some room to spare: nobody runs along a line.
    const room = radius + 0.05;
    expect(world.isSegmentClear(from.x, from.z, corner.x, corner.z, room, 0.02, height)).toBe(true);
    expect(world.isSegmentClear(corner.x, corner.z, home.x, home.z, room, 0.02, height)).toBe(true);
  });

  it('leave time to spare for a sprint, and none for dawdling', () => {
    const foot = routeOf('shortcut-run');
    expect(lengthOf(foot) / sprintSpeed).toBeLessThan(foot.timeLimit * 0.5);
    expect(lengthOf(foot) / (walkSpeed * 0.6)).toBeGreaterThan(foot.timeLimit);
    const ride = routeOf('bell-ride');
    expect(lengthOf(ride) / BICYCLE_CONFIG.sprintSpeed).toBeLessThan(ride.timeLimit * 0.55);
    // Round the village the climb up the dyke and two dogs take their share.
    const loop = routeOf('village-loop');
    expect(lengthOf(loop) / BICYCLE_CONFIG.sprintSpeed).toBeLessThan(loop.timeLimit * 0.65);
    expect(lengthOf(loop) / BICYCLE_CONFIG.cruiseSpeed).toBeLessThan(loop.timeLimit);
  });

  it('keep the ride on the dike road, where no dog comes', () => {
    const { markers, start, bicycle } = routeOf('bell-ride');
    for (const { z } of [...markers, start, bicycle ?? start])
      expect(z).toBeGreaterThan(NEIGHBORHOOD_SAFE_ZONE.minZ + 1);
  });

  it('lend the bicycle for the bell ride, which is won by ringing at every mark', () => {
    const progress = new ProgressSystem();
    const game = playHamlet(nav, progress);
    const { scene, hud, info, read, step, goTo, until } = game;
    const { start, markers } = routeOf('bell-ride');
    goTo(start.x, start.z, true, 0.6, 60);
    until('the ride is offered', () => hud().prompt?.action === 'run', 2);
    expect(hud().prompt?.target).toBe('bell-ride');
    step({ interactPressed: true });
    step();
    expect(hud()).toMatchObject({
      riding: true,
      encounter: { kind: 'run', run: 'bell-ride', collected: 0, total: markers.length },
    });
    for (let i = 0; i < 50 / DT && hud().result === null; i += 1) {
      const next = game.towards(read('markers.nextX'), read('markers.nextZ'), true);
      step({ ...next, interactPressed: hud().prompt?.action === 'bell' });
    }
    expect(hud().result).toMatchObject({ outcome: 'run-complete', run: 'bell-ride' });
    // At full speed there is more than half of the time left.
    expect(hud().result?.score).toBeGreaterThan(runScore + 15 * runBonus);
    expect(info().riding).toBe(true);
    expect(progress.getSnapshot().missions.find(({ id }) => id === 'bell-ride')?.state).toBe(
      'completed',
    );
    scene.dispose();
  });

  it('run out on whoever gets off the bicycle', () => {
    const game = playHamlet(nav);
    const { scene, hud, step, goTo, run } = game;
    const { start, timeLimit } = routeOf('bell-ride');
    goTo(start.x, start.z, true, 0.6, 60);
    run(0.2);
    step({ interactPressed: true });
    run(0.5);
    step({ jumpPressed: true });
    expect(hud()).toMatchObject({ riding: false, encounter: { kind: 'run' } });
    run(timeLimit);
    expect(hud().result).toMatchObject({ outcome: 'run-timeout', run: 'bell-ride' });
    scene.dispose();
  });
});
