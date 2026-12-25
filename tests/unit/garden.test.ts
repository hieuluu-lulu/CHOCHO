import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { createFolkLook } from '../../src/data/folk';
import { createBones, poseBones } from '../../src/game/entities/Figure/figureBones';
import { Folk } from '../../src/game/entities/Folk/Folk';
import { createFolkPose, poseFolk } from '../../src/game/entities/Folk/folkPoses';
import { pourOf, SPRINKLER } from '../../src/game/entities/Folk/watering';
import { WaterSpray } from '../../src/game/entities/Folk/WaterSpray';
import { COUNTRY_LANDSCAPE, COUNTRY_PADDIES } from '../../src/game/world/countryside/fields';
import { GARDEN_FOLK } from '../../src/game/world/countryside/gardenFolk';
import {
  ARBOUR,
  GARDEN_BEDS,
  GARDEN_EARTH,
  GARDEN_HUT,
  ROW_PITCH,
} from '../../src/game/world/countryside/gardenLayout';
import { GARDEN, LOOP_WEST } from '../../src/game/world/countryside/layout';
import { addGardenBed, BED, type Vegetable } from '../../src/game/world/kit/gardenBed';
import { addArbour } from '../../src/game/world/kit/trellis';
import { isPaved } from '../../src/game/world/neighborhood/ground';
import { EDGE, MEADOW, ROAD } from '../../src/game/world/neighborhood/layout';
import { build, cylinders } from './kitChecks';
import { createNeighborhoodNav, roam } from './neighborhoodMap';

const NOBODY = { x: 60, z: 0, facing: 0, speed: 0, riding: false } as const;
const crops = new Set(GARDEN_BEDS.flatMap(({ crop }) => (crop ? [crop] : [])));

describe('the vegetable garden', () => {
  it('lies in beds on both sides of the way, clear of its bank and of one another', () => {
    expect(GARDEN_BEDS.length).toBeGreaterThan(35);
    expect(new Set(GARDEN_BEDS.map(({ side }) => side)).size).toBe(2);
    expect(crops.size).toBe(8);
    for (const { minX, maxX, z, row, side } of GARDEN_BEDS) {
      const name = `${side} ${String(row)}`;
      expect(minX, name).toBeGreaterThan(GARDEN.minX);
      expect(maxX, name).toBeLessThan(GARDEN.maxX);
      for (let x = minX; x <= maxX; x += 0.25)
        for (const off of [-BED.width / 2, BED.width / 2])
          expect(COUNTRY_LANDSCAPE.heightAt(x, z + off), name).toBe(0);
      const beside = GARDEN_BEDS.filter((bed) => bed.side === side && bed.row === row + 1);
      for (const next of beside) expect(z - next.z).toBeCloseTo(ROW_PITCH);
    }
    // Room to put one's feet between two of them.
    expect(ROW_PITCH - BED.width).toBeGreaterThan(0.45);
  });

  it('has taken the place of the paddies there, and of no others', () => {
    for (const { id, plots } of COUNTRY_PADDIES) {
      expect(id).not.toBe('west-lane');
      expect(plots.length, id).toBeGreaterThan(0);
      for (const plot of plots) {
        const apart =
          plot.maxX <= GARDEN.minX ||
          plot.minX >= GARDEN.maxX ||
          plot.maxZ <= GARDEN.minZ ||
          plot.minZ >= GARDEN.maxZ;
        expect(apart, id).toBe(true);
      }
    }
  });

  it('is bare earth between the beds, in strips that do not overlap', () => {
    for (const { minX, maxX, z } of GARDEN_BEDS) expect(isPaved((minX + maxX) / 2, z)).toBe(true);
    GARDEN_EARTH.forEach((one, index) => {
      for (const other of GARDEN_EARTH.slice(index + 1)) {
        const [x, z] = [
          Math.min(one.maxX, other.maxX) - Math.max(one.minX, other.minX),
          Math.min(one.maxZ, other.maxZ) - Math.max(one.minZ, other.minZ),
        ];
        expect(Math.min(x, z)).toBeLessThan(1e-6);
      }
    });
  });

  it('can be walked through: along every furrow, over the beds and under the gourds', () => {
    const { world } = createNeighborhoodNav();
    const { x, z } = { x: LOOP_WEST, z: ROAD.north + 2 };
    const within = {
      minX: MEADOW.east,
      maxX: EDGE.west,
      minZ: EDGE.north,
      maxZ: ROAD.south,
    };
    const walking = roam(world, PLAYER_CONFIG.stepHeight, within, { x, y: 0, z });
    const missed = GARDEN_BEDS.flatMap(({ side, row, minX, maxX, z }) =>
      [minX + 0.6, (minX + maxX) / 2, maxX - 0.9]
        .filter((x) => !walking.reaches(x, z) || !walking.reaches(x, z + ROW_PITCH / 2))
        .map((x) => `${side} ${String(row)} at ${x.toFixed(1)}`),
    );
    expect(missed).toEqual([]);
    expect(walking.reaches(ARBOUR.x + 1, ARBOUR.z)).toBe(true);
    // One stands on a bed, not in it.
    const bed = GARDEN_BEDS[0];
    if (!bed) throw new Error('Nothing is planted');
    const top = world.groundHeight((bed.minX + bed.maxX) / 2, bed.z, 0.2, 0.3);
    expect(top).toBeCloseTo(BED.height);
  });

  it('leaves the hut of the gardeners alone', () => {
    for (const { side, minX, maxX, z } of GARDEN_BEDS) {
      if (side !== 'east') continue;
      const x = Math.min(Math.max(GARDEN_HUT.x, minX), maxX);
      expect(Math.hypot(x - GARDEN_HUT.x, z - GARDEN_HUT.z)).toBeGreaterThan(2.4);
    }
  });
});

describe('vegetables', () => {
  it.each([...crops])('grow in the bed and not in the furrows: %s', (crop: Vegetable) => {
    const { bounds, solids, triangles } = build((world) => {
      addGardenBed(world, { length: 5, crop, seed: 3 });
    });
    expect(bounds.min.y).toBeGreaterThan(0);
    expect(bounds.min.x).toBeGreaterThan(-2.75);
    expect(bounds.max.x).toBeLessThan(2.75);
    expect(Math.max(-bounds.min.z, bounds.max.z)).toBeLessThan(0.86);
    expect(bounds.max.y).toBeLessThan(crop === 'tomato' ? 1.9 : 1.4);
    expect(solids.map(({ maxY }) => maxY)).toEqual([BED.height]);
    // Each is a plant of its own, and still cheap enough for a garden full of them.
    expect(triangles).toBeGreaterThan(400);
    expect(triangles).toBeLessThan(3600);
  });

  it('hang from an arbour above the head of whoever walks under it', () => {
    const { vertices, solids } = build((world) => {
      addArbour(world, { width: 5, depth: 5, seed: 2 });
    });
    const posts = cylinders(solids);
    expect(posts.length).toBe(solids.length);
    for (const { maxY } of posts) expect(maxY).toBeGreaterThan(2.4);
    const low = vertices.filter(
      ({ x, y, z }) =>
        y < PLAYER_CONFIG.height + 0.15 &&
        posts.every((post) => Math.hypot(x - post.x, z - post.z) > 0.5),
    );
    expect(low).toEqual([]);
  });
});

describe('whoever waters the garden', () => {
  const placement = GARDEN_FOLK.flatMap(({ people }) => people).find(
    ({ task }) => task === 'water',
  );
  if (!placement) throw new Error('Nobody waters the garden');

  it('walks along the furrow and pours over the bed beside it', () => {
    expect(createFolkLook(placement).hold).toBe('can');
    const folk = new Folk(
      placement,
      () => 0.5,
      () => 0,
    );
    const bones = createBones('gardener');
    const pose = createFolkPose();
    const [rose, neck] = [new Vector3(), new Vector3()];
    let poured = 0;
    let [least, most] = [Infinity, -Infinity];
    for (let step = 0; step < 900; step += 1) {
      folk.update(1 / 30, NOBODY);
      [least, most] = [Math.min(least, folk.x), Math.max(most, folk.x)];
      poseFolk(folk, pose);
      poseBones(bones, pose);
      bones.body.updateMatrixWorld(true);
      bones['right-forearm'].localToWorld(rose.copy(SPRINKLER.rose));
      bones['right-forearm'].localToWorld(neck.copy(SPRINKLER.neck));
      const share = pourOf(folk);
      if (share < 1) {
        // Lifted, the can loses nothing.
        if (share === 0) expect(rose.y).toBeGreaterThan(neck.y);
        continue;
      }
      poured += 1;
      // In front of them and to their left, where the bed is, and well above the leaves.
      expect(rose.x).toBeLessThan(-0.2);
      expect(rose.z).toBeLessThan(0);
      expect(rose.y).toBeGreaterThan(0.25);
      expect(rose.y).toBeLessThan(0.9);
    }
    expect(poured).toBeGreaterThan(600);
    expect(most - least).toBeGreaterThan(3);
  });

  it('puts the can upright and stops the water to greet somebody', () => {
    const folk = new Folk(
      placement,
      () => 0.5,
      () => 0,
    );
    for (let step = 0; step < 60; step += 1) folk.update(1 / 30, NOBODY);
    const visitor = { ...NOBODY, x: folk.x + 2, z: folk.z + 1 };
    folk.hail(visitor.x, visitor.z);
    for (let step = 0; step < 30; step += 1) folk.update(1 / 30, visitor);
    expect(folk.attending).toBe(true);
    expect(pourOf(folk)).toBe(0);
  });

  it('lets fall no drop below the bed, and none when nothing is poured', () => {
    const spray = new WaterSpray(1);
    const { object } = spray;
    const [rose, ahead] = [new Vector3(0, 0.6, 0), new Vector3(0, -0.4, -0.9).normalize()];
    spray.begin();
    spray.pour(rose, ahead, 0.16, 1, 7.3);
    spray.end();
    expect(object.visible).toBe(true);
    expect(object.count).toBeGreaterThan(30);
    for (let drop = 0; drop < object.count; drop += 1) {
      const y = object.instanceMatrix.array[drop * 16 + 13] ?? NaN;
      expect(y).toBeGreaterThanOrEqual(0.16 - 1e-6);
      expect(y).toBeLessThan(0.8);
    }
    spray.begin();
    spray.pour(rose, ahead, 0.16, 0, 7.3);
    spray.end();
    expect(object.visible).toBe(false);
  });
});
