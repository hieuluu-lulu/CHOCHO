import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { NameBoard, wordsFor } from '../../src/game/entities/Home/NameBoard';
import { NEIGHBORHOOD_HOME } from '../../src/game/world/neighborhood/home';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';
import { HOME_COMPOUND } from '../../src/game/world/neighborhood/compoundPlan';
import { gateApron } from '../../src/game/world/neighborhood/compounds';
import { MAIN, NEIGHBORHOOD_SPAWN } from '../../src/game/world/neighborhood/layout';
import { reportWith } from './fakeRoom';
import { DT, together } from './roomPlay';

describe('the boards at the gate', () => {
  const [gate, lane] = NEIGHBORHOOD_HOME.nameBoards;
  if (!gate || !lane) throw new Error('No boards');

  it('say whose home it is, also of somebody without a name', () => {
    expect(wordsFor('Tí')).toEqual(['Nhà của', 'Tí']);
    expect(wordsFor('')).toEqual(['Đây là', 'Nhà mình']);
  });

  it('hang over the way in and beside it, one looks at the lane and one along it', () => {
    const apron = gateApron(HOME_COMPOUND);
    expect(gate.z).toBeCloseTo((apron.minZ + apron.maxZ) / 2);
    expect(Math.sin(gate.yaw)).toBeCloseTo(1);
    expect(Math.cos(lane.yaw)).toBeCloseTo(1);
    // On the side of the village gate, out over the edge of the lane and no further.
    expect(lane.z).toBeGreaterThan(apron.maxZ);
    expect(lane.x).toBeGreaterThan(-MAIN);
    expect(lane.x).toBeLessThan(-MAIN + 1);
  });

  it('hang at the houses of Tí and of Na as well', () => {
    const { neighbours } = NEIGHBORHOOD_HOME;
    expect(neighbours.map(({ name }) => name)).toEqual(['Tí', 'Na']);
    const beds = NEIGHBORHOOD_STORY.beds ?? [];
    for (const [index, id] of (['ti', 'na'] as const).entries()) {
      const [board] = neighbours[index]?.boards ?? [];
      const door = beds.find((bed) => bed.id === id);
      if (!board || !door) throw new Error(`No board or no door: ${id}`);
      // Before the door behind which they sleep, and it looks at whoever comes that way.
      expect(Math.hypot(board.x - door.x, board.z - door.z), id).toBeLessThan(5);
      const [toX, toZ] = [board.x - door.x, board.z - door.z];
      expect(Math.sin(board.yaw) * toX + Math.cos(board.yaw) * toZ, id).toBeGreaterThan(0.8);
    }
  });

  it('are above whoever walks below, and are painted on both sides', () => {
    const others = NEIGHBORHOOD_HOME.neighbours.flatMap(({ boards }) => boards);
    const board = new NameBoard([gate, lane, ...others]);
    board.object.updateMatrixWorld(true);
    const box = new Box3().setFromObject(board.object);
    expect(box.min.y).toBeGreaterThan(PLAYER_CONFIG.height + 0.2);
    const letters = board.object.children[1];
    if (!(letters instanceof Mesh)) throw new Error('No letters');
    for (const { x, z, y, yaw } of [gate, lane, ...others])
      for (const side of [1, -1]) {
        const out = new Vector3(Math.sin(yaw) * side, 0, Math.cos(yaw) * side);
        const from = new Vector3(x, y + 0.2, z).addScaledVector(out, 0.5);
        const [hit] = new Raycaster(from, out.clone().negate()).intersectObject(letters);
        expect(hit?.distance).toBeLessThan(0.5);
      }
    board.dispose();
  });

  it('have the name of whoever lives there, and of nobody else', () => {
    const { scene, run, invite, room } = together(1);
    const name = (): string =>
      ['home.house', 'home.name', 'home.friends']
        .map((key) => String(scene.debugInfo()[key]))
        .join(' ');
    run(DT * 2);
    expect(name()).toBe('friend-1 Tí ');
    const { x, z } = NEIGHBORHOOD_SPAWN;
    invite(0, 'Na').track.push(reportWith({ time: 1, x: x + 10, z }));
    run(0.3);
    expect(name()).toBe('friend-1 Tí home:Na');
    room.friends = [];
    run(0.3);
    expect(name()).toBe('friend-1 Tí ');
    room.seat = null;
    run(0.3);
    expect(name()).toBe('home Tí ');
  });
});
