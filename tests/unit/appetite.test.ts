import { describe, expect, it } from 'vitest';
import { APPETITE_CONFIG as CONFIG, DINNER } from '../../src/data/appetite';
import { Feast } from '../../src/game/pastimes/Feast';
import { Appetite, type Rumble } from '../../src/game/systems/Appetite';
import { MealCompany } from '../../src/game/systems/MealCompany';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { createFakeAssets } from './fakeAssets';
import { Child, DT, STILL } from './trading';

function belly() {
  const rumbles: Rumble[] = [];
  const appetite = new Appetite((what) => rumbles.push(what));
  const go = (seconds: number, speed = 3.2): void => {
    for (let step = 0; step < seconds; step += 1) appetite.update(1, speed);
  };
  return { appetite, rumbles, go };
}

describe('a belly', () => {
  it('lasts for so long on foot, and empties sooner at a run', () => {
    const [walker, runner] = [belly(), belly()];
    walker.go(100, 3.2);
    runner.go(100, 6);
    expect(1 - walker.appetite.fullness).toBeCloseTo(100 / CONFIG.lasts, 5);
    expect(1 - runner.appetite.fullness).toBeCloseTo(
      (100 / CONFIG.lasts) * CONFIG.running.times,
      5,
    );
  });

  it('rumbles once when it is hungry, and every so often with nothing left in it', () => {
    const { appetite, rumbles, go } = belly();
    go(CONFIG.lasts * (1 - CONFIG.hungry) - 2);
    expect([appetite.hungry, rumbles]).toEqual([false, []]);
    go(5);
    expect([appetite.hungry, appetite.starving, rumbles]).toEqual([true, false, ['hungry']]);
    go(CONFIG.lasts * CONFIG.hungry);
    expect([appetite.starving, appetite.fullness]).toEqual([true, 0]);
    expect(rumbles).toEqual(['hungry', 'starving']);
    go(CONFIG.again * 2);
    expect(rumbles).toEqual(['hungry', 'starving', 'starving', 'starving']);
  });

  it('is filled mouthful by mouthful, no fuller than full, and there is breakfast', () => {
    const { appetite, go } = belly();
    go(CONFIG.lasts * 2);
    appetite.feed(CONFIG.mouthful);
    expect(appetite.fullness).toBeCloseTo(CONFIG.mouthful);
    appetite.wake();
    expect(appetite.fullness).toBe(CONFIG.morning);
    appetite.feed(3);
    appetite.wake();
    expect(appetite.fullness).toBe(1);
  });
});

describe('dinner at home', () => {
  const meal = createNeighborhood(createFakeAssets()).homesteads[0]?.meal;
  if (!meal) throw new Error('No table at home');
  const [north, west] = meal.stools;
  if (!north || !west) throw new Error('Too few stools');
  const { floor = 0 } = north;

  it('has three dishes, and is over once they are eaten', () => {
    const feast = new Feast([north, west], () => undefined, undefined, undefined, DINNER);
    const child = new Child();
    child.position.set(north.x, floor, north.z - 0.5);
    expect(feast.distanceFrom(child.position, false)).toBeLessThan(DINNER.reach);
    expect([feast.id, feast.action]).toEqual(['meal', 'dine']);
    feast.interact(child);
    const dishes = new Set<string>();
    for (let step = 0; step < 90 / DT && feast.phase !== 'full'; step += 1) {
      feast.update(DT, child, STILL);
      if (step % 24 !== 0 || feast.phase !== 'eating') continue;
      dishes.add(feast.line);
      feast.interact(child);
    }
    expect(feast.phase).toBe('full');
    expect([...dishes]).toEqual([...DINNER.dishes]);
    expect(feast.total).toBe(DINNER.dishes.length);
  });

  it('is seen from a way of its own for each stool', () => {
    expect(meal.views).toHaveLength(meal.stools.length);
  });

  it('brings mother to the table, down onto a stool of her own, and back to her place', () => {
    const from = { x: -9.2, y: floor, z: -4.4, facing: 1 };
    let bites = 0;
    const company = new MealCompany(from, meal.seats, () => {
      bites += 1;
    });
    const step = (seconds: number, table: typeof north | null, free = true): number => {
      let furthest = 0;
      for (let time = 0; time < seconds; time += DT) {
        const [x, z] = [company.x, company.z];
        company.step(DT, table, free);
        furthest = Math.max(furthest, Math.hypot(company.x - x, company.z - z));
      }
      return furthest;
    };
    // Whoever is busy stays where she is.
    step(1, north, false);
    expect(company.away).toBe(false);
    let pace = step(14, north);
    expect([company.away, company.seated]).toEqual([true, true]);
    expect(Math.hypot(company.x - north.x, company.z - north.z)).toBeGreaterThan(0.9);
    expect(company.height).toBeGreaterThan(0.2);
    step(CONFIG.company.bites * 3, north);
    expect(bites).toBeGreaterThan(2);
    // She does not jump from one place to another, and does get home.
    pace = Math.max(pace, step(20, null));
    expect(pace).toBeLessThan(0.06);
    expect(company.away).toBe(false);
    expect([company.x, company.z, company.yaw]).toEqual([from.x, from.z, from.facing]);
  });
});
