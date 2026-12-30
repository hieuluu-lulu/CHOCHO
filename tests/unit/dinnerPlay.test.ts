// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { APPETITE_CONFIG } from '../../src/data/appetite';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { createFakeAssets } from './fakeAssets';
import { playAlone, type Alone } from './playAlone';

/** Nobody waits a whole day here: a belly is empty in two minutes. Its real pace is in `appetite`. */
vi.mock(import('../../src/data/appetite'), async (load) => {
  const original = await load();
  return {
    ...original,
    APPETITE_CONFIG: { ...original.APPETITE_CONFIG, lasts: 120 as 720 },
  };
});
vi.setConfig({ testTimeout: 60_000 });

const meal = createNeighborhood(createFakeAssets()).homesteads[0]?.meal;
if (!meal) throw new Error('There is no table at home');
const [stool] = meal.stools;
if (!stool) throw new Error('No stool');

const press = ({ run }: Alone): void => {
  run(1 / 60, { interactPressed: true });
};

describe('dinner at home', () => {
  it('is eaten with mother by whoever is worn out, who can run again after it', () => {
    const game = playAlone({ x: stool.x, z: stool.z - 0.7, y: stool.floor ?? 0 });
    const { run, ask, read, hud, until } = game;
    expect(hud().hunger).toBeNull();
    // A whole day of play, in which nothing else happens.
    run(APPETITE_CONFIG.lasts + 1);
    expect(read('life.fullness')).toBe(0);
    expect(hud().hunger).toBe(0);
    until('the table is offered', () => {
      run(0.1, game.towards(stool.x, stool.z));
      return Math.hypot(stool.x - read('x'), stool.z - read('z')) < 0.8;
    });
    press(game);
    until('mother sits there as well', () => ask('meal.company') === true, 25);
    expect(ask('meal.mother')).toBe(true);
    // It empties between the mouthfuls as well, and here it does so quickly.
    for (let bite = 0; bite < 40 && read('life.fullness') < 0.97; bite += 1) {
      press(game);
      run(0.6);
    }
    expect(read('life.fullness')).toBeGreaterThan(0.96);
    run(1, { moveY: 1 });
    until('mother is back at her place', () => ask('meal.mother') === false, 40);
    expect(hud().hunger).toBeNull();
  });
});
