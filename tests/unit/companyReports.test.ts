// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { BICYCLE_LEFT, BICYCLE_RIDDEN, type Motion } from '../../shared/motion';
import { seatOf } from '../../src/data/company';
import { EXPRESSION_IDS } from '../../src/data/expressions';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { NEIGHBORHOOD_SPAWN } from '../../src/game/world/neighborhood/layout';
import { DT, together } from './roomPlay';

describe('what the others are told of a player', () => {
  it('reports how the player looks twenty times a second, and nothing without a room', () => {
    const { run, told, room, scene } = together(null);
    const reports = (): Motion[] => told.map(({ motion }) => motion);
    run(1);
    expect(told).toHaveLength(0);
    room.seat = 0;
    run(1, { moveY: 1 });
    expect(reports().length).toBeGreaterThanOrEqual(19);
    expect(reports().length).toBeLessThanOrEqual(21);
    const last = reports().at(-1);
    expect(last?.z).toBeCloseTo(Number(scene.debugInfo().z), 0);
    expect(last).toMatchObject({ grounded: 1, settled: 0, sandals: 2, bicycle: BICYCLE_LEFT });
    // The legs are on their way too, and time goes on.
    expect(Math.max(...reports().map(({ leftLeg }) => leftLeg))).toBeGreaterThan(0.3);
    const times = reports().map(({ time }) => time);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('reports a jump, a wave, and a ride with its bell, until the bicycle is left behind', () => {
    const { run, told, scene } = together();
    const reports = (): Motion[] => told.map(({ motion }) => motion);
    run(0.1, { jumpPressed: true });
    run(0.2);
    expect(reports().at(-1)?.grounded).toBe(0);
    expect(reports().at(-1)?.y).toBeGreaterThan(0.3);
    run(1);
    run(DT, { interactPressed: true });
    run(0.4);
    expect(Math.max(...reports().map(({ rightArmSpread }) => rightArmSpread))).toBeGreaterThan(1);
    // Glad to see whoever that is; and nothing on their mind once it is over.
    expect(EXPRESSION_IDS[reports().at(-1)?.face ?? 0]).toBe('happy');

    run(1);
    expect(EXPRESSION_IDS[reports().at(-1)?.face ?? 0]).toBe('calm');
    run(0.55, { moveX: -1 });
    run(DT, { interactPressed: true });
    run(1, { moveY: 1 });
    expect(scene.debugInfo().riding).toBe(true);
    expect(reports().at(-1)).toMatchObject({ bicycle: BICYCLE_RIDDEN, bells: 0 });
    expect(reports().at(-1)?.bicycleZ).toBeCloseTo(reports().at(-1)?.z ?? 0);
    run(DT, { interactPressed: true });
    run(0.2);
    expect(reports().at(-1)?.bells).toBe(1);
    run(DT, { jumpPressed: true });
    run(0.3);
    expect(reports().at(-1)?.bicycle).toBe(BICYCLE_LEFT);
  });

  it('gives everybody a spot of their own at the spawn, with room to stand', () => {
    const { scene, run, room } = together();
    const spots = Array.from({ length: 4 }, (_, seat) => {
      room.seat = seat;
      scene.respawnPlayer();
      const before = scene.debugInfo();
      run(0.3);
      const { x, z, grounded } = scene.debugInfo();
      // Nothing solid pushes them away.
      expect([x, z, grounded]).toEqual([before.x, before.z, true]);
      expect(x).toBeCloseTo(NEIGHBORHOOD_SPAWN.x + seatOf(seat).side);
      return Number(x);
    });
    const { radius } = PLAYER_CONFIG;
    spots.forEach((x, seat) => {
      for (const other of spots.slice(seat + 1))
        expect(Math.abs(x - other)).toBeGreaterThan(2 * radius);
    });
  });
});
