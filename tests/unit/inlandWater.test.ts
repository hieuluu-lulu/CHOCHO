import { Mesh, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { NEIGHBORHOOD_GROUND } from '../../src/game/world/neighborhood/ground';
import { INLAND_WATERS } from '../../src/game/world/neighborhood/inlandWaters';
import { MEADOW } from '../../src/game/world/neighborhood/layout';
import { bankFor, waterlineOf } from '../../src/game/world/terrain/Channel';
import { createInlandWater } from '../../src/game/world/water/createInlandWater';
import { layWater, type InlandWater } from '../../src/game/world/water/waterSheet';

const byId = (id: string): InlandWater => {
  const found = INLAND_WATERS.find((water) => water.id === id);
  if (!found) throw new Error(`No water ${id}`);
  return found;
};

const inside = (x: number, z: number): InlandWater | undefined =>
  INLAND_WATERS.find(({ minX, maxX, minZ, maxZ }) => x > minX && x < maxX && z > minZ && z < maxZ);

interface Corner {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly flowX: number;
  readonly flowZ: number;
  readonly shore: number;
  readonly edge: number;
}

function cornersOf(geometry: BufferGeometry): Corner[] {
  const at = geometry.getAttribute('position');
  const stream = geometry.getAttribute('stream');
  return Array.from({ length: at.count }, (_, corner) => ({
    x: at.getX(corner),
    y: at.getY(corner),
    z: at.getZ(corner),
    flowX: stream.getX(corner),
    flowZ: stream.getY(corner),
    shore: stream.getZ(corner),
    edge: stream.getW(corner),
  }));
}

describe('water inland', () => {
  it('lies flat within its banks and is seen from above', () => {
    for (const water of INLAND_WATERS) {
      const geometry = layWater(water, INLAND_WATERS);
      const corners = cornersOf(geometry);
      for (const { x, y, z, shore } of corners) {
        expect(y, water.id).toBeCloseTo(water.level, 5);
        expect(x, water.id).toBeGreaterThan(water.minX - 1e-3);
        expect(x, water.id).toBeLessThan(water.maxX + 1e-3);
        expect(z, water.id).toBeGreaterThan(water.minZ - 1e-3);
        expect(z, water.id).toBeLessThan(water.maxZ + 1e-3);
        // Under the banks of a canal it goes on a little, out of sight.
        expect(shore, water.id).toBeGreaterThan(water.edge === 'bank' ? -0.6 : -1e-3);
      }
      const index = [...(geometry.index?.array ?? [])];
      expect(index.length, water.id).toBeGreaterThan(0);
      for (let face = 0; face < index.length; face += 3) {
        const [a, b, c] = [0, 1, 2].map((step) => corners[index[face + step] ?? -1]);
        if (!a || !b || !c) throw new Error('A face without corners');
        const up = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
        expect(up, `${water.id}, face ${String(face / 3)}`).toBeGreaterThan(-1e-6);
      }
    }
  });

  it('is not buried: only where the grass is dug out does it lie lower than that', () => {
    const { dug = [] } = NEIGHBORHOOD_GROUND.plan;
    for (const water of INLAND_WATERS) {
      const isDug = dug.some(
        ({ minX, maxX, minZ, maxZ }) =>
          minX === water.minX && maxX === water.maxX && minZ === water.minZ && maxZ === water.maxZ,
      );
      if (!isDug) expect(water.level, water.id).toBeGreaterThan(0.02);
    }
  });

  it('knows how far it is to the bank', () => {
    const canal = byId('canal-1');
    const corners = cornersOf(layWater(canal, INLAND_WATERS));
    const middle = (canal.minX + canal.maxX) / 2;
    const half = (canal.maxX - canal.minX) / 2;
    const halfway = corners.filter(({ z }) => z > -120 && z < -100);
    expect(halfway.length).toBeGreaterThan(0);
    for (const { x, shore } of halfway)
      expect(shore).toBeCloseTo(half - Math.abs(x - middle) - waterlineOf(bankFor(canal)), 4);
  });

  it('runs down to the river, and stands still in the ponds', () => {
    for (const water of INLAND_WATERS) {
      if (!water.id.startsWith('canal')) {
        expect(water.current, water.id).toBe(0);
        continue;
      }
      let here: InlandWater | undefined = water;
      let [x, z] = [(water.minX + water.maxX) / 2, (water.minZ + water.maxZ) / 2];
      const passed: string[] = [];
      while (here) {
        expect(passed, `${water.id} runs in a circle`).not.toContain(here.id);
        passed.push(here.id);
        expect(Math.abs(here.current), here.id).toBeGreaterThan(0.2);
        const on = here.current > 0;
        if (here.maxX - here.minX >= here.maxZ - here.minZ)
          x = on ? here.maxX + 0.3 : here.minX - 0.3;
        else z = on ? here.maxZ + 0.3 : here.minZ - 0.3;
        // Under the market, the way to the communal house and the road it goes on through pipes.
        here = inside(x, z) ?? inside(x - 7, z) ?? inside(x - 17, z) ?? inside(x, z - 8);
      }
      expect(x, `${water.id} by ${passed.join(', ')}`).toBeLessThan(MEADOW.west + 1);
    }
  });

  it('tells the shader what its edge is, and how fast it runs', () => {
    for (const water of INLAND_WATERS)
      for (const { edge, flowX, flowZ } of cornersOf(layWater(water, INLAND_WATERS))) {
        expect(edge, water.id).toBe({ mud: 0, brick: 1, bank: 2 }[water.edge ?? 'mud']);
        expect(Math.hypot(flowX, flowZ), water.id).toBeCloseTo(Math.abs(water.current), 5);
      }
  });

  it('is painted by one material for all of it', () => {
    const { object } = createInlandWater(INLAND_WATERS, { value: 0 });
    const materials = new Set(
      object.children.flatMap((child) => (child instanceof Mesh ? [(child as Mesh).material] : [])),
    );
    expect(object.children).toHaveLength(INLAND_WATERS.length);
    expect(materials.size).toBe(1);
  });
});
