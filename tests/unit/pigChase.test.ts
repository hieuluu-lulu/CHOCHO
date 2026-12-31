import { describe, expect, it } from 'vitest';
import { STOCK_CONFIG } from '../../src/data/livestock';
import { BarnGround } from '../../src/game/entities/Livestock/BarnGround';
import type { PastimeEvent } from '../../src/game/pastimes/Pastime';
import { Breakout } from '../../src/game/pastimes/stock/Breakout';
import { Runaway } from '../../src/game/pastimes/stock/Runaway';
import { Livestock } from '../../src/game/systems/Livestock';
import { createRandom } from '../../src/utils/createRandom';
import { DAY, DT, flatWorld, PLACE, raise, someone } from './livestock-yard';
import { Child, STILL } from './trading';

const { chase, grab } = { ...STOCK_CONFIG, ...STOCK_CONFIG.escape };
const world = flatWorld();
const ground = new BarnGround(PLACE, world);

/** The owner of a pig that is grown enough to get out. */
function farmer(): Livestock {
  const calendar = { day: 1 };
  const livestock = new Livestock(
    () => calendar.day,
    () => undefined,
  );
  livestock.buy('pig');
  livestock.open();
  for (let day = 0; day < 3; day += 1) {
    livestock.feed('pig');
    calendar.day += 1;
  }
  return livestock;
}

/**
 * Somebody runs after it at such a speed, throws themselves at it whenever they may, and carries it
 * back to the gap. They see where it is a quarter of a second late. Returns how it went.
 */
function catchIt(seed: number, speed: number) {
  const { barn } = raise(seed, world);
  const livestock = farmer();
  barn.show(livestock.look);
  const events: PastimeEvent[] = [];
  const breakout = new Breakout({
    ...{ livestock, barn: () => barn, random: createRandom(seed * 31), sees: () => true },
    ...{ quiet: () => true, late: () => false, onOut: () => undefined, onIn: () => undefined },
  });
  const runaway = new Runaway({
    ...{ breakout, yardAt: () => ({ barn, host: null }), tell: () => undefined },
    ...{ lures: () => false, soil: () => undefined },
    emit: (event) => {
      events.push(event);
    },
  });
  const me = new Child();
  me.goTo(PLACE.door);
  const seen = someone(0, 0);
  const been: { x: number; z: number }[] = [];
  const next = { x: 0, z: 0 };
  let began = Infinity;
  for (let time = 0; time < 150; time += DT) {
    runaway.update(DT, me, STILL);
    if (breakout.out) began = Math.min(began, time);
    [seen.x, seen.z] = [me.position.x, me.position.z];
    [seen.facing, seen.speed] = [me.facing, me.horizontalSpeed];
    barn.step(DT, [seen], DAY);
    barn.pig.step(DT, [seen]);
    breakout.step(DT, me.position, []);
    been.push({ x: barn.pig.body.x, z: barn.pig.body.z });
    if (began === Infinity) continue;
    if (barn.pig.slot === null) return { took: time - began, events };
    const { action } = runaway;
    const away = barn.pig.body.distanceTo(me.position.x, me.position.z);
    if (action === 'pushIn' || (action === 'grabPig' && away < grab * 1.4)) {
      runaway.interact(me);
      continue;
    }
    const carries = runaway.pace !== null;
    me.horizontalSpeed = 0;
    if (runaway.active && !carries) continue;
    const { gap } = PLACE.sty;
    const goal = carries ? { x: gap.x - 0.5, z: gap.z } : (been.at(-15) ?? gap);
    ground.aim('pig', me.position, goal, next);
    const [dx, dz] = [next.x - me.position.x, next.z - me.position.z];
    const far = Math.max(Math.hypot(dx, dz), 1e-3);
    me.horizontalSpeed = carries ? Math.min(speed, 2.7) : speed;
    const step = Math.min(me.horizontalSpeed * DT, far);
    me.position.x += (dx / far) * step;
    me.position.z += (dz / far) * step;
    me.facing = Math.atan2(-dx, -dz);
  }
  return { took: Infinity, events };
}

describe('running after the pig, by the rules of the game', () => {
  it.each([
    ['at a walk', 3.2],
    ['at a run', 6],
  ])('it slips away a few times, and is back in its sty before long, %s', (_, speed) => {
    const chases = [1, 2, 3, 4, 5, 6, 7].map((seed) => catchIt(seed, speed));
    const took = chases.map((each) => each.took).toSorted((one, other) => one - other);
    expect(took.at(-1)).toBeLessThan(40);
    expect(took[3]).toBeGreaterThan(8);
    expect(took[3]).toBeLessThan(25);
    const slips = chases.map(({ events }) => events.filter((event) => event === 'slip').length);
    expect(Math.max(...slips)).toBeGreaterThan(1);
    expect(chase.near).toBeGreaterThan(grab);
  });
});
