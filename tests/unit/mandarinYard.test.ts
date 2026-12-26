// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { MANDARIN_CONFIG as CONFIG } from '../../src/data/mandarin';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { spotOf, stoolOf } from '../../src/game/pastimes/mandarin/boardPlan';
import { PILES, RING } from '../../src/game/pastimes/mandarin/rules';
import { GAME_BOARD } from '../../src/game/world/neighborhood/buildCommunalYard';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { NEIGHBORHOOD_FOLK } from '../../src/game/world/neighborhood/neighborhoodFolk';
import { createNeighborhoodNav } from './neighborhoodMap';
import { twoWindows, type GameWindow } from './twoWindows';

describe('the board in the yard of the communal house', () => {
  const { world } = createNeighborhoodNav();

  it('has room for its squares, its stools, and whoever stands up from them', () => {
    expect(NEIGHBORHOOD_PASTIMES.board).toBe(GAME_BOARD);
    const { x, z, floor } = GAME_BOARD;
    const isFree = (at: { x: number; z: number }, radius: number): boolean =>
      world.isCircleFree(x + at.x, z + at.z, radius, floor + 0.05, floor + 1.4);
    expect(world.terrainHeight(x, z)).toBeCloseTo(floor);
    for (let place = 0; place < RING; place += 1)
      expect(isFree(spotOf(place), 0.2), String(place)).toBe(true);
    for (const pile of PILES) expect(isFree(spotOf(pile), 0.3), String(pile)).toBe(true);
    for (const side of [0, 1, null] as const) {
      const stool = stoolOf(side);
      expect(isFree(stool, PLAYER_CONFIG.radius), String(side)).toBe(true);
      const [behind, over] = [Math.sin(stool.yaw) * 0.62, Math.cos(stool.yaw) * 0.62];
      const up = { x: stool.x + behind, z: stool.z + over };
      expect(isFree(up, PLAYER_CONFIG.radius), `behind ${String(side)}`).toBe(true);
    }
  });

  it('is in nobody’s way', () => {
    for (const { people } of NEIGHBORHOOD_FOLK)
      for (const person of people)
        expect(Math.hypot(person.x - GAME_BOARD.x, person.z - GAME_BOARD.z)).toBeGreaterThan(
          CONFIG.reach,
        );
  });
});

describe('two windows at one board', () => {
  it('play one game, hear it, and see each other sit', async () => {
    const spawn = { x: GAME_BOARD.x - 0.6, y: 0, z: GAME_BOARD.z + 1.4, yaw: 0 };
    const { ti, na, run, until, dispose } = await twoWindows({ spawn });
    const ask = ({ scene }: GameWindow, name: string): unknown => scene.debugInfo()[name];
    const press = { interactPressed: true };
    run(0.3);
    expect(ask(ti, 'board.side')).toBe(-1);
    run(1 / 60, press, press);
    run(0.6);
    // Both went for the same stool: one of them has moved over by now.
    run(1);
    expect([ask(ti, 'board.side'), ask(na, 'board.side')]).toEqual([0, 1]);
    expect(ti.hud().pastime).toMatchObject({ id: 'mandarin', subject: 'Na', line: 'first' });
    expect(na.hud().pastime).toMatchObject({ id: 'mandarin', subject: 'Tí', other: null });
    expect(ti.hud().prompt?.action).toBe('sowLeft');
    const before = na.sounds.length;
    run(1 / 60, press);
    until('Na sees it', () => ask(na, 'board.busy') === true, 2);
    until('and may answer', () => na.hud().prompt?.action === 'sowLeft', 20);
    expect(na.sounds.slice(before).filter(({ cue }) => cue === 'clink').length).toBeGreaterThan(4);
    // Whoever looks at the board does not look at their own back.
    expect(Number(ask(na, 'cameraPitch'))).toBeGreaterThan(0.5);
    expect(Math.abs(Math.abs(Number(ask(na, 'cameraYaw'))) - Math.PI)).toBeLessThan(0.3);
    run(1 / 60, {}, { throwPressed: true });
    run(1);
    expect(String(ask(ti, 'board.moves'))).toMatch(/^4\d$/);
    expect(ask(na, 'board.moves')).toBe(ask(ti, 'board.moves'));
    expect(ask(ti, 'board.keeper')).toBe(-1);
    dispose();
  }, 60_000);
});
