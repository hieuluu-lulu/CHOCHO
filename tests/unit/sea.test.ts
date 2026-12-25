import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BICYCLE_CONFIG } from '../../src/data/bicycle';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { Bicycle } from '../../src/game/entities/Bicycle/Bicycle';
import { PlayerController } from '../../src/game/entities/Player/PlayerController';
import type { PlayerActions } from '../../src/game/input/PlayerActions';
import { SEA_FOLK } from '../../src/game/world/countryside/seaFolk';
import {
  BAY,
  COAST,
  LIGHTHOUSE,
  RING_LENDER,
  SEA_JETTY,
} from '../../src/game/world/countryside/seaLayout';
import { JUMP_DECK, TOWER_TOP } from '../../src/game/world/kit/divingJetty';
import { FACING } from '../../src/game/world/neighborhood/layout';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { NEIGHBORHOOD_WATERS } from '../../src/game/world/neighborhood/neighborhoodWaters';
import { BeachCrabs } from '../../src/game/world/sea/BeachCrabs';
import { SWELL, SWELL_GLSL, swellAt, wavesBroken } from '../../src/game/world/sea/swell';
import { ballAt, reachFor, VOLLEY_POSTS } from '../../src/game/world/sea/volley';
import { actionsWith } from './actionsWith';
import { createNeighborhoodNav, HOP, roam } from './neighborhoodMap';

const DT = 1 / 60;
const { swim } = PLAYER_CONFIG;
const { world } = createNeighborhoodNav();
const LEVEL = COAST.plan.level;
const onLand = (x: number, z: number) => ({ x, y: world.terrainHeight(x, z), z });
/** The whole of the coast, from the bridge over the last canal to the floats. */
const SHORE = { minX: 240, maxX: 345.9, minZ: -200, maxZ: 123.9 };
/** Whoever comes along the dike road gets here. */
const walking = roam(world, PLAYER_CONFIG.stepHeight, SHORE, onLand(244, 6));
const stoodAt = (x: number, z: number, reach = 0.6): boolean =>
  walking.spots.some((spot) => Math.hypot(spot.x - x, spot.z - z) < reach);
const END = SEA_JETTY.x + SEA_JETTY.length;

/** Somebody at a spot of the coast; the camera looks out to sea unless it is told otherwise. */
function bather(x: number, z: number, y = world.terrainHeight(x, z)) {
  const player = new PlayerController(world, { x, y, z, yaw: FACING.east });
  const run = (
    seconds: number,
    actions: Partial<PlayerActions> = {},
    yaw: number = FACING.east,
  ) => {
    for (let i = 0; i < Math.round(seconds / DT); i += 1)
      player.step(DT, actionsWith(actions), yaw);
  };
  return { player, run };
}

describe('the beach', () => {
  it('is reached by the dike road, and can be walked from one end to the other', () => {
    for (let z = BAY.north + 14; z <= BAY.south - 12; z += 8) {
      const x = COAST.shoreAt(z) - 4;
      expect(stoodAt(x, z, 1.2), `${x.toFixed(0)},${String(z)}`).toBe(true);
    }
    expect(stoodAt(LIGHTHOUSE.x, LIGHTHOUSE.z, 5)).toBe(true);
    expect(BAY.south - BAY.north).toBeGreaterThan(280);
  });

  it('ends at the floats, the heads of rock and the canal, and has no traps', () => {
    const out = walking.spots.filter(
      ({ x, z }) =>
        x > COAST.plan.foot &&
        (z < BAY.north - 8 || z > BAY.south + 6 || x > COAST.shoreAt(z) + BAY.swim + 14),
    );
    expect(out).toEqual([]);
    expect(walking.traps).toEqual([]);
    // Nor for whoever jumps about on the rocks, the chairs and the jetty.
    const jumping = roam(world, HOP, SHORE, onLand(244, 6));
    expect(jumping.traps).toEqual([]);
    expect(jumping.spots.filter(({ x }) => x > COAST.plan.shore + BAY.swim + 16)).toEqual([]);
    // One can swim: there is room out there, for the length of the bay.
    for (const z of [-120, -60, 0, 60, 100])
      expect(stoodAt(COAST.shoreAt(z) + 30, z, 1), String(z)).toBe(true);
  });

  it('falls away gently: from the sand one wades in, and then swims', () => {
    for (const z of [-90, -20, 40, 90]) {
      const shore = COAST.shoreAt(z);
      const depth = (out: number): number => LEVEL - world.terrainHeight(shore + out, z);
      for (let out = -20; out < 40; out += 0.5)
        expect(Math.abs(depth(out + 0.5) - depth(out))).toBeLessThan(0.12);
      expect(depth(5)).toBeLessThan(swim.depth - 0.2);
      expect(depth(20)).toBeGreaterThan(swim.depth);
    }
  });

  it('is a place to bathe, not to fish', () => {
    const { fishing, kites, bathing } = NEIGHBORHOOD_PASTIMES;
    expect(fishing.filter(({ x }) => x > COAST.plan.foot)).toEqual([]);
    expect(kites.some(({ x }) => x > COAST.plan.foot)).toBe(true);
    expect(bathing).not.toBeNull();
    // Nor are there any fish to swim into.
    expect(NEIGHBORHOOD_WATERS.filter(({ bounds }) => bounds.maxX > COAST.plan.foot)).toEqual([]);
  });
});

describe('swimming', () => {
  it('begins where the feet leave the ground, and ends where they touch it again', () => {
    const { player, run } = bather(COAST.shoreAt(-6) - 2, -6);
    let changes = 0;
    let before = false;
    const go = (seconds: number, yaw: number): void => {
      for (let step = 0; step < seconds / DT; step += 1) {
        run(DT, { moveY: 1 }, yaw);
        if (player.swimming !== before) changes += 1;
        before = player.swimming;
        expect(player.position.y).toBeCloseTo(
          world.terrainHeight(player.position.x, player.position.z),
          1,
        );
      }
    };
    expect(player.swimming).toBe(false);
    go(22, FACING.east);
    expect(player.swimming).toBe(true);
    expect(player.depth).toBeGreaterThan(swim.depth);
    go(26, FACING.west);
    expect([player.swimming, changes]).toEqual([false, 2]);
    expect(player.position.x).toBeLessThan(COAST.shoreAt(-6));
  });

  it('is slower than walking; a crawl is faster, and a swim ring holds one back', () => {
    const { player, run } = bather(312, -6);
    run(2, { moveY: 1 }, FACING.north);
    expect(player.horizontalSpeed).toBeCloseTo(swim.speed);
    run(2, { moveY: 1, sprint: true }, FACING.south);
    expect(player.horizontalSpeed).toBeCloseTo(swim.sprintSpeed);
    expect(swim.sprintSpeed).toBeLessThan(PLAYER_CONFIG.walkSpeed + 0.1);
    player.ringed = true;
    run(2, { moveY: 1, sprint: true }, FACING.north);
    expect(player.horizontalSpeed).toBeCloseTo(swim.sprintSpeed * swim.ringed);
  });

  it('goes no farther than the floats', () => {
    const { player, run } = bather(330, -70);
    run(20, { moveY: 1, sprint: true });
    expect(player.position.x).toBeLessThan(COAST.shoreAt(-70) + BAY.swim + 4);
    expect(world.isOutOfBounds(player.position)).toBe(false);
  });
});

describe('the jumping jetty', () => {
  it('is walked out on from the sand, and climbed back onto out of the water', () => {
    const onDeck = walking.spots.filter(
      ({ x, y, z }) => x > END - 5 && x < END && Math.abs(z - SEA_JETTY.z) < 3 && y > 0.8,
    );
    expect(onDeck.some(({ y }) => Math.abs(y - JUMP_DECK) < 0.03)).toBe(true);
    expect(onDeck.some(({ y }) => Math.abs(y - TOWER_TOP) < 0.03)).toBe(true);
    // Up the steps, from the water.
    const back = roam(world, PLAYER_CONFIG.stepHeight, SHORE, onLand(END + 6, SEA_JETTY.z));
    expect(back.spots.some(({ x, y }) => x > END - 5 && Math.abs(y - JUMP_DECK) < 0.03)).toBe(true);
  });

  it('is jumped from into deep water', () => {
    const { player, run } = bather(END - 2, SEA_JETTY.z, JUMP_DECK);
    // Hopping on its boards is no jump into the sea.
    run(0.2, { jumpPressed: true });
    expect([player.grounded, player.plunging, player.swimming]).toEqual([false, false, false]);
    run(1);
    expect(player.position.y).toBeCloseTo(JUMP_DECK);
    run(0.45, { moveY: 1, sprint: true });
    run(0.1, { moveY: 1, sprint: true, jumpPressed: true });
    let plunged = false;
    for (let step = 0; step < 90 && !player.swimming; step += 1) {
      run(DT, { moveY: 1 });
      plunged ||= player.plunging;
    }
    expect([plunged, player.swimming, player.plunging]).toEqual([true, true, false]);
    expect(player.position.x).toBeGreaterThan(END);
  });

  it('has room on it and round it for whoever stands there', () => {
    const { bathing } = NEIGHBORHOOD_PASTIMES;
    if (!bathing) throw new Error('Nobody bathes');
    const { rings, jetty } = bathing;
    expect(stoodAt(rings.x, rings.z)).toBe(true);
    expect(stoodAt(jetty.x, jetty.z)).toBe(true);
    expect(rings.x - RING_LENDER.x).toBeLessThan(1.2);
    expect(bathing.inland).toBeLessThan(rings.x - 12);
  });
});

describe('a bicycle at the beach', () => {
  const ride = (x: number, z: number, y = world.terrainHeight(x, z)): Bicycle => {
    const bicycle = new Bicycle(world, { x, y, z, yaw: FACING.east });
    bicycle.mount();
    for (let step = 0; step < 14 / DT; step += 1)
      bicycle.step(DT, actionsWith({ moveY: 1, sprint: true }), FACING.east);
    return bicycle;
  };

  it('is ridden through the foam, and no farther', () => {
    const { position } = ride(276, -44);
    expect(position.x).toBeGreaterThan(COAST.shoreAt(-44) - 1);
    expect(LEVEL - position.y).toBeLessThanOrEqual(BICYCLE_CONFIG.fordDepth);
    expect(LEVEL - position.y).toBeGreaterThan(0);
  });

  it('does not go over the end of the jetty', () => {
    const { position } = ride(SEA_JETTY.x + 4, SEA_JETTY.z, JUMP_DECK);
    expect(position.y).toBeCloseTo(JUMP_DECK);
    expect(position.x).toBeGreaterThan(END - 4);
  });
});

describe('who is at the beach', () => {
  it('leaves room to pass, and stands where there is ground, or swims where there is none', () => {
    for (const { id, people } of SEA_FOLK) {
      for (const { task, x, z, route = [] } of people) {
        const depth = LEVEL - world.terrainHeight(x, z);
        const name = `${id} ${task} ${x.toFixed(0)},${z.toFixed(0)}`;
        if (task === 'swim')
          for (const [atX, atZ] of route) {
            expect(LEVEL - world.terrainHeight(atX, atZ), name).toBeGreaterThan(0.8);
            expect(world.isCircleFree(atX, atZ, 0.4, LEVEL - 0.6, LEVEL + 0.6), name).toBe(true);
          }
        else if (task === 'float') expect(depth, name).toBeGreaterThan(0.6);
        else if (task === 'splash') expect(depth, name).toBeGreaterThan(0.1);
        if (task === 'splash') expect(depth, name).toBeLessThan(0.55);
      }
    }
  });

  it('keeps the ball in the air', () => {
    const ball = { x: 0, y: 0, z: 0 };
    let last: { x: number; y: number; z: number } | null = null;
    for (let time = 0; time < 24; time += 1 / 60) {
      ballAt(time, ball);
      expect(ball.y).toBeGreaterThan(1.6);
      if (last)
        expect(Math.hypot(ball.x - last.x, ball.y - last.y, ball.z - last.z)).toBeLessThan(0.2);
      last = { ...ball };
      // Whoever has their hands right up is where the ball is.
      for (const [index, post] of VOLLEY_POSTS.entries())
        if (reachFor(index, time).up > 0.995)
          expect(Math.hypot(ball.x - post.x, ball.z - post.z)).toBeLessThan(0.6);
    }
  });

  it('includes crabs, that are gone before anybody gets to them', () => {
    const crabs = new BeachCrabs(COAST);
    const bodies = crabs.object.children[0];
    if (!(bodies instanceof InstancedMesh)) throw new Error('There are no crabs');
    const [matrix, at, size] = [new Matrix4(), new Vector3(), new Vector3()];
    const closest = (around: { x: number; z: number }): number => {
      let nearest = Infinity;
      for (let index = 0; index < bodies.count; index += 1) {
        bodies.getMatrixAt(index, matrix);
        size.setFromMatrixScale(matrix);
        at.setFromMatrixPosition(matrix);
        if (size.x > 0.1) nearest = Math.min(nearest, Math.hypot(at.x - around.x, at.z - around.z));
      }
      return nearest;
    };
    const far = onLand(COAST.shoreAt(-40) - 30, -40);
    for (let step = 1; step < 60; step += 1) crabs.pose(step / 30, far);
    bodies.getMatrixAt(0, matrix);
    at.setFromMatrixPosition(matrix);
    const visitor = onLand(at.x, at.z);
    expect(closest(visitor)).toBeLessThan(0.5);
    for (let step = 60; step < 90; step += 1) crabs.pose(step / 30, visitor);
    expect(closest(visitor)).toBeGreaterThan(2.5);
    // They are out again once nobody is there.
    for (let step = 90; step < 240; step += 1) crabs.pose(step / 30, far);
    expect(closest(visitor)).toBeLessThan(1.5);
  });
});

describe('the waves', () => {
  it('are low at the edge, higher far out, and the same for whoever draws them', () => {
    const highest = (out: number): number => {
      let most = 0;
      for (let time = 0; time < 60; time += 0.25) most = Math.max(most, swellAt(out, 12, time));
      return most;
    };
    expect(highest(0)).toBeLessThan(0.1);
    expect(highest(40)).toBeGreaterThan(0.18);
    expect(highest(40)).toBeLessThan(0.3);
    for (const value of [SWELL.edge, SWELL.open, SWELL.grown, SWELL.length, SWELL.pace])
      expect(SWELL_GLSL).toContain(value.toFixed(4));
    for (const value of Object.values(SWELL.cross)) expect(SWELL_GLSL).toContain(value.toFixed(4));
  });

  it('break one after the other', () => {
    let before = wavesBroken(0, 0);
    let broken = 0;
    for (let time = 0; time < 60; time += 0.1) {
      const now = wavesBroken(0, time);
      expect(now - before).toBeGreaterThanOrEqual(0);
      expect(now - before).toBeLessThanOrEqual(1);
      broken += now - before;
      before = now;
    }
    expect(broken).toBeGreaterThan(6);
    expect(broken).toBeLessThan(12);
  });
});
