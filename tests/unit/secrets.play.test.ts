import { afterEach, describe, expect, it } from 'vitest';
import type { SecretId } from '../../src/data/secrets';
import { PLANK_BRIDGE } from '../../src/game/world/countryside/eastLayout';
import { BRIDGE } from '../../src/game/world/countryside/layout';
import { BEACH } from '../../src/game/world/countryside/seaLayout';
import { NEIGHBORHOOD_SECRETS } from '../../src/game/world/neighborhood/neighborhoodSecrets';
import { TEA_PLACES } from '../../src/game/world/neighborhood/workPlaces';
import { actionsWith } from './actionsWith';
import { createHall } from './fakeRoom';
import { createWires } from './fakeWires';
import { DT, openWindow, twoWindows, type Changes } from './twoWindows';

type Point = readonly [x: number, z: number];
type Actions = Parameters<typeof actionsWith>[0];

/** Each builds the whole village first, which takes a while on a busy machine. */
const LIMIT = 90_000;

const open: { dispose: () => void }[] = [];
afterEach(() => {
  for (const game of open.splice(0)) game.dispose();
});

/** Somebody who plays by themselves, from the spot that they start at. */
function alone(changes: Changes) {
  const window = openWindow(createWires(createHall().hall).open, changes, []);
  const { scene, progress, towards, distanceTo } = window;
  open.push(scene);
  const step = (actions: Actions = {}): void => {
    scene.update(DT, actionsWith(actions));
  };
  const run = (seconds: number): void => {
    for (let index = 0; index < Math.round(seconds / DT); index += 1) step();
  };
  /**
   * Goes from point to point, steering ten times a second, until a hidden mission is found on the
   * way. Fails if it is not.
   */
  const find = (id: SecretId, way: readonly Point[], limit = 40): void => {
    let next = 0;
    let steering: Actions = {};
    for (let index = 0; index < limit / DT; index += 1) {
      if (progress.hasSecret(id)) return;
      if (index % 6 === 0) {
        const goal = way[next];
        if (goal) steering = towards(...goal, true);
        if (goal && next < way.length - 1 && distanceTo(...goal) < 2.5) next += 1;
      }
      step(steering);
    }
    throw new Error(`Not found: ${id}`);
  };
  return { ...window, step, run, find };
}

const spawn = (x: number, z: number, yaw = 0): Pick<Changes, 'spawn'> => ({
  spawn: { x, y: 0, z, yaw },
});

describe('hidden missions, in the village itself', () => {
  it(
    'lets the tea hill be ridden down fast enough',
    () => {
      const { step, hud, find } = alone({
        ...spawn(177, -106.5, Math.PI / 2),
        bicycle: { x: 176, z: -106.5, yaw: Math.PI / 2 },
      });
      step();
      step({ interactPressed: true });
      expect(hud().riding).toBe(true);
      find('tea-rush', [
        [167.5, -101],
        [162, -90],
        [161, -78],
        [160, -66],
      ]);
    },
    LIMIT,
  );

  it(
    'knows the sand from the village, for whoever has thrown both sandals',
    () => {
      const { step, run, find, read, progress } = alone(spawn(BEACH.x - 3, BEACH.z));
      run(0.2);
      step({ throwPressed: true });
      run(1.2);
      step({ throwPressed: true });
      run(0.5);
      expect(read('sandals')).toBe(0);
      expect(progress.hasSecret('bare-sand')).toBe(false);
      find('bare-sand', [[BEACH.x - 3, BEACH.z + 12]], 6);
    },
    LIMIT,
  );

  it(
    'lets one swim out from the chairs until the shore is only a line',
    () => {
      const { find, read } = alone(spawn(BEACH.x, BEACH.z));
      const { x, z } = NEIGHBORHOOD_SECRETS['open-sea'] ?? { x: 0, z: 0 };
      find('far-swim', [[x, z]], 60);
      expect(read('x') - BEACH.x).toBeGreaterThan(35);
    },
    LIMIT,
  );

  it(
    'lets a basket of tea be carried from the scales over the plank bridge',
    () => {
      const { stand } = TEA_PLACES;
      const { scene, hud, step, run, find } = alone(spawn(stand.x, stand.z));
      run(0.2);
      expect(hud().prompt?.action).toBe('shoulder');
      step({ interactPressed: true });
      run(2);
      expect(scene.debugInfo()['work.load']).toBe('basket');
      // Up over the hill, as the tea once came down to the village.
      const way: Point[] = [
        [161, -78],
        [162, -90],
        [167.5, -101],
        [178, -106.5],
        [190, -106.5],
        [202, -113],
        [205, -127],
        [196, -141],
        [180, -147.5],
        [163, -147],
        [148, -140],
        [137, -129.6],
        [126, -122.6],
        [PLANK_BRIDGE.x, PLANK_BRIDGE.z],
      ];
      find('tea-basket', way, 80);
    },
    LIMIT,
  );
});

describe('hidden missions for two, in the village itself', () => {
  it(
    'has two on one bicycle rattle over the bamboo bridge',
    async () => {
      const west = BRIDGE.x - BRIDGE.length / 2 - 8;
      const game = await twoWindows({
        ...spawn(west, BRIDGE.z, -Math.PI / 2),
        bicycle: { x: west + 1.6, z: BRIDGE.z, yaw: -Math.PI / 2 },
      });
      open.push(game);
      const { ti, na, step, until } = game;
      const bicycle = (): Point => [ti.read('bicycle.x'), ti.read('bicycle.z')];
      until(
        'Tí reaches the bicycle',
        () => ti.hud().prompt?.action === 'mount',
        10,
        () => ti.towards(...bicycle()),
      );
      step({ interactPressed: true });
      until(
        'Na reaches Tí',
        () => na.hud().prompt?.action === 'hop',
        10,
        {},
        () => na.towards(...bicycle()),
      );
      step({}, { interactPressed: true });
      until(
        'both have found it',
        () => [ti, na].every(({ progress }) => progress.hasSecret('two-on-bridge')),
        20,
        () => ti.towards(BRIDGE.x + 8, BRIDGE.z),
      );
    },
    LIMIT,
  );
});
