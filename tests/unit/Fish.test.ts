import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { FISH_CONFIG, type FishWater } from '../../src/data/fish';
import { FishView } from '../../src/game/entities/Fauna/FishView';
import { FishSystem } from '../../src/game/systems/FishSystem';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { NEIGHBORHOOD_WATERS } from '../../src/game/world/neighborhood/neighborhoodWaters';

const DT = 1 / 60;
const WATER: FishWater = {
  id: 'test',
  bounds: { minX: -6, maxX: 6, minZ: -4, maxZ: 4 },
  level: 0.1,
  count: 14,
  closed: [{ minX: -6, maxX: -4, minZ: -1, maxZ: 1 }],
};
const FAR = { x: 30, z: 0 };

function inWater({ bounds, closed = [] }: FishWater, x: number, z: number): boolean {
  const within = ({ minX, maxX, minZ, maxZ }: FishWater['bounds']): boolean =>
    x > minX && x < maxX && z > minZ && z < maxZ;
  return within(bounds) && !closed.some(within);
}

describe('fish', () => {
  it('swim about, turn before the shore and never leave their water', () => {
    const system = new FishSystem([WATER], () => undefined);
    const [shoal] = system.shoals;
    if (!shoal) throw new Error('No fish');
    const before = shoal.fish.map(({ x, z }) => ({ x, z }));
    for (let tick = 0; tick < 120 / DT; tick += 1) {
      system.update(DT, FAR, null);
      if (tick % 20 !== 0) continue;
      for (const { x, z } of shoal.fish)
        expect(inWater(WATER, x, z), `${String(x)},${String(z)}`).toBe(true);
    }
    const moved = shoal.fish.filter((fish, index) => fish.awayFrom(before[index] ?? fish) > 0.5);
    expect(moved.length).toBeGreaterThan(10);
  });

  it('jump every few seconds: out of the water in an arc, and back in with a splash', () => {
    const splashes: boolean[] = [];
    const system = new FishSystem([WATER], (_x, y, _z, fell) => {
      expect(y).toBe(WATER.level);
      splashes.push(fell);
    });
    let highest = 0;
    let atOnce = 0;
    for (let tick = 0; tick < 60 / DT; tick += 1) {
      system.update(DT, FAR, null);
      const jumping = system.shoals[0]?.fish.filter((fish) => fish.jumping) ?? [];
      atOnce = Math.max(atOnce, jumping.length);
      for (const { lift } of jumping) highest = Math.max(highest, lift);
    }
    expect(system.jumps).toBeGreaterThan(7);
    expect(system.jumps).toBeLessThan(25);
    expect(splashes.filter((fell) => fell).length).toBeGreaterThanOrEqual(system.jumps - 1);
    expect(highest).toBeGreaterThan(FISH_CONFIG.jump.height * FISH_CONFIG.size.least * 0.9);
    expect(atOnce).toBeLessThanOrEqual(2);
  });

  it('dart away from whoever steps up to the edge', () => {
    const system = new FishSystem([WATER], () => undefined);
    for (let tick = 0; tick < 8 / DT; tick += 1) system.update(DT, { x: 0, z: 4.2 }, null);
    const near = system.shoals[0]?.fish.filter((fish) => fish.awayFrom({ x: 0, z: 4.2 }) < 1.2);
    expect(near).toEqual([]);
  });

  it('come to a float: the nearest one noses at it for as long as it lies there', () => {
    const system = new FishSystem([WATER], () => undefined);
    const float = { x: 2, z: 0.5 };
    for (let tick = 0; tick < 12 / DT; tick += 1) system.update(DT, FAR, float);
    const nearest = Math.min(...(system.shoals[0]?.fish.map((fish) => fish.awayFrom(float)) ?? []));
    expect(nearest).toBeLessThan(0.3);
  });

  it('are found at every place to fish in the village and by the lake', () => {
    const { fishing } = NEIGHBORHOOD_PASTIMES;
    const pond = NEIGHBORHOOD_WATERS.find(({ id }) => id === 'pond');
    if (!pond) throw new Error('No pond');
    const floats = fishing.map(({ x, z, yaw, cast }) => ({
      x: x - Math.sin(yaw) * cast,
      z: z - Math.cos(yaw) * cast,
    }));
    expect(floats.filter(({ x, z }) => inWater(pond, x, z))).toHaveLength(6);
    const without = floats.filter(({ x, z }) => !NEIGHBORHOOD_WATERS.some((w) => inWater(w, x, z)));
    expect(without).toEqual([]);
  });

  it('cost two draw calls and few triangles, and are not drawn far off', () => {
    const system = new FishSystem([WATER], () => undefined);
    const view = new FishView(system);
    const camera = new PerspectiveCamera(50, 1.6, 0.1, 200);
    camera.position.set(0, 3, 9);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    view.ripple(0, 0.1, 0, true);
    view.update(1, 0.1, camera);
    expect(view.object.children.filter(({ visible }) => visible)).toHaveLength(2);
    camera.position.set(0, 3, 90);
    camera.updateMatrixWorld();
    view.update(1, 9, camera);
    expect(view.object.children.filter(({ visible }) => visible)).toHaveLength(0);
    view.dispose();
  });
});
