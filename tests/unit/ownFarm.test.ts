import { describe, expect, it } from 'vitest';
import { createMotion, readMotion, writeMotion } from '../../shared/motion';
import { FARM_LOOKS } from '../../shared/village';
import {
  FARM_CONFIG,
  FARM_LOOKS as LOOKS,
  FARM_ROOM,
  farmCode,
  farmFrom,
  PATCH_COUNT,
  PLOT_CROPS,
  PLOT_IDS,
  type PatchState,
  type PlotId,
} from '../../src/data/farm';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { Farming } from '../../src/game/pastimes/Farming';
import type { PastimeEvent } from '../../src/game/pastimes/Pastime';
import { Farm } from '../../src/game/systems/Farm';
import { Stock } from '../../src/game/systems/Stock';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { createFakeAssets } from './fakeAssets';
import { Child, finish } from './trading';

/** A farm on a day that can be turned over. */
function fields() {
  const now = { day: 1, changes: 0 };
  const farm = new Farm(
    () => now.day,
    () => {
      now.changes += 1;
    },
  );
  /** Does all there is to do at a patch today. */
  const tend = (plot: PlotId, patch = 0): (PatchState | null)[] => {
    const done: (PatchState | null)[] = [];
    while (done.length < 6) {
      const what = farm.tend(plot, patch);
      if (what === null) break;
      done.push(what);
      if (what === 'ripe') break;
    }
    return done;
  };
  return { now, farm, tend };
}

describe('a patch of one’s own', () => {
  it.each(PLOT_IDS)('goes from weeds to a harvest, day by day: %s', (plot) => {
    const { now, farm, tend } = fields();
    const { days, regrows, price } = PLOT_CROPS[plot];
    expect(farm.isEmpty).toBe(true);
    expect(tend(plot)).toEqual(['wild', 'dug', 'thirsty']);
    expect(farm.stateOf(plot, 0)).toBe('tended');
    expect(farm.nightsLeft(plot, 0)).toBe(days);
    for (let day = 1; day < days; day += 1) {
      now.day += 1;
      expect(tend(plot)).toEqual(['thirsty']);
    }
    now.day += 1;
    expect(farm.stateOf(plot, 0)).toBe('ripe');
    expect(farm.look[plot][0]).toEqual({ stage: 'ripe', wet: false });
    expect(tend(plot)).toEqual(['ripe']);
    expect([farm.produce, farm.worth]).toEqual([1, price]);
    // Tea grows on; everything else is planted anew.
    expect(farm.stateOf(plot, 0)).toBe(regrows > 0 ? 'thirsty' : 'dug');
  });

  it('does not grow on a day on which nobody looked after it, and does not wither either', () => {
    const { now, farm, tend } = fields();
    tend('rice');
    now.day = 2;
    expect(farm.stateOf('rice', 0)).toBe('thirsty');
    now.day = 9;
    expect([farm.stateOf('rice', 0), farm.nightsLeft('rice', 0)]).toEqual(['thirsty', 1]);
  });

  it('is left alone where there is none, and when the basket is full', () => {
    const { now, farm } = fields();
    expect([farm.tend('tea', -1), farm.tend('tea', PATCH_COUNT)]).toEqual([null, null]);
    expect(now.changes).toBe(0);
    farm.restore({ plots: { greens: [{ grown: 1, tendedOn: 0 }] }, produce: { rice: 999 } });
    expect([farm.produce, farm.room]).toEqual([FARM_ROOM, 0]);
    expect(farm.tend('greens', 0)).toBeNull();
    expect(farm.stateOf('greens', 0)).toBe('ripe');
  });

  it('comes back from a save as it was', () => {
    const { now, farm, tend } = fields();
    tend('greens', 2);
    farm.tend('tea', 5);
    now.day = 2;
    tend('greens', 2);
    const other = new Farm(() => 2);
    other.restore(farm.save());
    expect(other.save()).toEqual(farm.save());
    expect(other.look).toEqual(farm.look);
    expect(other.code).toBe(farm.code);
  });

  it('is sold together with what the garden at home has given', () => {
    const { now, farm, tend } = fields();
    tend('greens');
    now.day = 2;
    tend('greens');
    const garden = { produce: 2, worth: 7_000, sell: () => 7_000 };
    const stock = new Stock(garden, farm);
    const worth = 7_000 + PLOT_CROPS.greens.price;
    expect([stock.produce, stock.worth]).toEqual([3, worth]);
    expect(stock.sell()).toBe(worth);
    expect(farm.produce).toBe(0);
  });
});

describe('how the fields look, for friends', () => {
  it('goes into one number and comes out of a report as it was', () => {
    expect(LOOKS).toBe(FARM_LOOKS);
    expect(Number.isSafeInteger(FARM_LOOKS)).toBe(true);
    const { now, farm, tend } = fields();
    tend('greens', 0);
    tend('rice', 3);
    farm.tend('tea', PATCH_COUNT - 1);
    now.day = 2;
    tend('rice', 3);
    const motion = createMotion();
    motion.farm = farm.code;
    motion.tool = 6;
    const told = readMotion(JSON.parse(JSON.stringify(writeMotion(motion))));
    expect(told?.tool).toBe(6);
    expect(farmFrom(told?.farm ?? -1)).toEqual(farm.look);
    // Everything ripe is the largest number there is.
    const ripe = Object.fromEntries(
      PLOT_IDS.map((plot) => [
        plot,
        Array.from({ length: PATCH_COUNT }, () => ({ grown: PLOT_CROPS[plot].days, tendedOn: 0 })),
      ]),
    );
    farm.restore({ plots: ripe, produce: {} });
    expect(farm.code).toBe(FARM_LOOKS - 1);
    expect(farmCode(farmFrom(farm.code))).toBe(farm.code);
  });

  it('is wild for a number that is none', () => {
    for (const code of [-1, 0.5, Number.NaN, Infinity])
      expect(farmFrom(code).rice.every(({ stage }) => stage === 'wild')).toBe(true);
  });
});

describe('working in the fields', () => {
  const patches = {
    greens: [
      { x: 0, z: 0 },
      { x: 3, z: 0 },
    ],
    rice: [{ x: 0, z: 10 }],
    tea: [{ x: 0, z: 20 }],
  };
  function working(visiting = false) {
    const { now, farm } = fields();
    const heard: PastimeEvent[] = [];
    const farming = new Farming(patches, farm, { visiting }, (event) => heard.push(event));
    const child = new Child();
    const work = (): void => {
      expect(farming.distanceFrom(child.position, false)).toBeLessThan(Infinity);
      farming.interact(child);
      finish(farming, child);
    };
    return { now, farm, farming, child, heard, work };
  }

  it('takes a tool for each kind of work, and says what comes next', () => {
    const { now, farm, farming, child, heard, work } = working();
    child.goTo({ x: 0.3, z: 10.3 });
    expect(farming.distanceFrom(child.position, true)).toBe(Infinity);
    expect(farming.distanceFrom(child.position, false)).toBeLessThan(1);
    expect([farming.action, farming.target, farming.line]).toEqual(['dig', 'rice', 'rice-wild']);
    farming.interact(child);
    expect([farming.tool, farming.carries, farming.action]).toEqual(['hoe', 'standing', null]);
    expect(finish(farming, child)).toBeCloseTo(FARM_CONFIG.dig, 1);
    expect([farming.action, farming.line]).toEqual(['plantRice', 'rice-dug']);
    farming.interact(child);
    expect(farming.tool).toBe('seedlings');
    finish(farming, child);
    work();
    expect([farming.action, farming.line]).toEqual([null, 'later']);
    now.day = 2;
    work();
    expect(farming.line).toBe('tomorrow');
    now.day = 3;
    expect(farming.action).toBe('reap');
    farming.interact(child);
    expect(farming.tool).toBe('sickle');
    finish(farming, child);
    expect([farming.line, farming.count, farm.produce]).toEqual(['rice-in', 1, 1]);
    expect(heard).toEqual(['dig', 'plant', 'weed', 'weed', 'reap', 'done']);
  });

  it('is not done by halves: whoever drops the hoe has not dug', () => {
    const { farm, farming, child } = working();
    farming.distanceFrom(child.position, false);
    farming.interact(child);
    farming.leave();
    expect(farm.stateOf('greens', 0)).toBe('wild');
  });

  it('is the host’s business in somebody else’s fields', () => {
    const { farming, child } = working(true);
    expect(farming.distanceFrom(child.position, false)).toBe(Infinity);
    farming.update(0.1, child);
    expect(farming.line).toBe('guest');
  });
});

describe('the player’s plots in the village', () => {
  const area = createNeighborhood(createFakeAssets());
  const { farm, cropAt } = area.life;

  it('are six patches of each, with room beside every one, and not in anybody’s crops', () => {
    expect(farm).not.toBeNull();
    const { world } = area;
    const { radius, height, stepHeight } = PLAYER_CONFIG;
    for (const plot of PLOT_IDS) {
      const spots = farm?.patches[plot] ?? [];
      expect(spots).toHaveLength(PATCH_COUNT);
      for (const { x, z } of spots) {
        expect(cropAt(x, z), plot).toBeNull();
        const y = world.terrainHeight(x, z);
        const beside = [0, 1, 2, 3, 4, 5, 6, 7].filter((way) => {
          const [toX, toZ] = [x + Math.cos(way * 0.785) * 0.7, z + Math.sin(way * 0.785) * 0.7];
          const free = world.isCircleFree(toX, toZ, radius, y + stepHeight, y + height);
          return free && cropAt(toX, toZ) === null;
        });
        expect(beside.length, `${plot} ${String(x)} ${String(z)}`).toBeGreaterThan(1);
      }
    }
  });

  it('lie beside what the villagers grow, which is not to be walked on', () => {
    const { patches } = farm ?? { patches: null };
    if (!patches) throw new Error('No fields');
    for (const plot of PLOT_IDS) {
      const { x, z } = patches[plot][0] ?? { x: 0, z: 0 };
      let found = false;
      for (let dx = -14; dx <= 14 && !found; dx += 0.5)
        for (let dz = -14; dz <= 14 && !found; dz += 0.5) found = cropAt(x + dx, z + dz) === plot;
      expect(found, plot).toBe(true);
    }
  });
});
