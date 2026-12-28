import { describe, expect, it } from 'vitest';
import { SWEEPING_CONFIG as CONFIG } from '../../src/data/sweeping';
import { LeafFall, type Broom, type Walker } from '../../src/game/entities/Leaves/LeafFall';
import { LeafSweeping } from '../../src/game/pastimes/LeafSweeping';
import type { PastimeEvent } from '../../src/game/pastimes/Pastime';
import { Child, DT } from './trading';

const PLACE = { x: 0, z: 0, yaw: 0.4 };
const HEAP = { x: 5, z: 0 };

function court() {
  const heard: PastimeEvent[] = [];
  const state = { brought: 7, night: false };
  const sweeping = new LeafSweeping({
    place: PLACE,
    heap: HEAP,
    brought: () => state.brought,
    closed: () => state.night,
    emit: (event) => heard.push(event),
  });
  const child = new Child();
  child.goTo({ x: 0.8, z: 0 });
  const wait = (seconds: number): void => {
    for (let step = 0; step < seconds / DT; step += 1) sweeping.update(DT, child);
  };
  return { sweeping, child, state, heard, wait };
}

describe('sweeping the leaves of the pagoda', () => {
  it('begins with the broom at the banyan, on foot and by day', () => {
    const { sweeping, child, state } = court();
    expect(sweeping.distanceFrom(child.position, false)).toBeLessThan(CONFIG.reach);
    expect(sweeping.distanceFrom(child.position, true)).toBe(Infinity);
    state.night = true;
    expect(sweeping.distanceFrom(child.position, false)).toBe(Infinity);
    state.night = false;
    expect([sweeping.rest?.leans, sweeping.action]).toEqual([true, 'takeBroom']);
    sweeping.interact(child);
    // One walks wherever one likes with it, slowly.
    expect([sweeping.rest, sweeping.active, sweeping.carries]).toEqual([null, true, null]);
    expect([sweeping.count, sweeping.gauge]).toEqual([0, 0]);
  });

  it('is done once enough leaves are on the heap, and goes on for whoever likes it', () => {
    const { sweeping, child, state, heard, wait } = court();
    sweeping.interact(child);
    state.brought += CONFIG.leaves - 1;
    wait(0.5);
    expect([sweeping.line, sweeping.count]).toEqual(['sweep', CONFIG.leaves - 1]);
    state.brought += 5;
    wait(0.5);
    expect([sweeping.line, sweeping.count, sweeping.gauge]).toEqual(['done', CONFIG.leaves, 1]);
    // It is said once.
    expect(heard).toEqual(['broom', 'won', 'done']);
    expect(sweeping.active).toBe(true);
    sweeping.interact(child);
    expect([sweeping.active, sweeping.rest?.leans]).toEqual([false, true]);
  });

  it('lets one lay the broom down anywhere, and pick it up there', () => {
    const { sweeping, child } = court();
    sweeping.interact(child);
    child.goTo({ x: 5, z: 2 });
    sweeping.interact(child);
    expect(sweeping.rest).toMatchObject({ x: 5, z: 2, leans: false });
    expect(sweeping.distanceFrom(child.position, false)).toBe(0);
  });

  it('keeps the broom in the pagoda, and drops it when a dog comes', () => {
    const { sweeping, child, wait } = court();
    sweeping.interact(child);
    child.goTo({ x: HEAP.x + CONFIG.strays + 1, z: 0 });
    wait(0.1);
    expect([sweeping.active, sweeping.line, sweeping.attended]).toEqual([false, 'strayed', true]);
    expect(sweeping.rest).toMatchObject({ x: PLACE.x, z: PLACE.z, leans: true });
    child.goTo({ x: 0.5, z: 0 });
    sweeping.interact(child);
    sweeping.leave();
    expect([sweeping.active, sweeping.rest?.leans]).toEqual([false, true]);
  });
});

describe('the player’s broom', () => {
  it('counts what it has brought to the heap itself, and nothing that others have', () => {
    const plant = (): LeafFall =>
      new LeafFall(
        {
          trees: [{ kind: 'banyan', x: 0, z: 0, reach: 5, from: 4, to: 7, trunk: 1 }],
          heap: { x: 4, z: 0, radius: 0.7, height: 0.3 },
          clear: [],
        },
        () => 0,
      );
    const still: Walker = { x: 30, z: 0, speed: 0, facing: 0, riding: false, grounded: true };
    const sweep = (fall: LeafFall, own: boolean): void => {
      // Stroke after stroke across the court, and always towards the heap.
      for (let lane = -3; lane <= 3; lane += 0.5)
        for (let x = -4; x < 4; x += 2.4 * DT) {
          const z = lane * (1 - (x + 4) / 8);
          const broom: Broom = { x, z, velocityX: 2.4, velocityZ: (-lane / 8) * 2.4, own };
          fall.update(DT, still, [broom]);
        }
    };
    const [mine, theirs] = [plant(), plant()];
    const before = mine.heaped;
    sweep(mine, true);
    sweep(theirs, false);
    expect(mine.brought).toBeGreaterThan(10);
    expect(mine.heaped).toBeGreaterThan(before);
    expect(theirs.brought).toBe(0);
  });
});
