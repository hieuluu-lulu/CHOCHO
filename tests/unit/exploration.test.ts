import { InstancedMesh, Matrix4, Mesh, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { EXPLORATION_CONFIG, KEEPSAKE_IDS, PLACE_IDS } from '../../src/data/collectibles';
import { OUTFITS } from '../../src/data/outfits';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { KeepsakeView } from '../../src/game/entities/Keepsakes/KeepsakeView';
import { createKeepsakeGeometry } from '../../src/game/entities/Keepsakes/keepsakeModels';
import { PlayerCharacter } from '../../src/game/entities/Player/PlayerCharacter';
import { LessonSystem } from '../../src/game/systems/LessonSystem';
import { NewsFeed } from '../../src/game/systems/NewsFeed';
import { ExplorationSystem } from '../../src/game/systems/ExplorationSystem';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { insideIslet, ISLET_SHALLOWS } from '../../src/game/world/countryside/isletLayout';
import { NEIGHBORHOOD_SPAWN } from '../../src/game/world/neighborhood/layout';
import { NEIGHBORHOOD_FINDS } from '../../src/game/world/neighborhood/neighborhoodFinds';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { NeighborhoodScene } from '../../src/scenes/NeighborhoodScene';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';
import { createNeighborhoodNav, roam } from './neighborhoodMap';

const DT = 1 / 60;
const { pickupRadius, pickupHeight, newsDuration } = EXPLORATION_CONFIG;

describe('what there is to find in the hamlet', () => {
  const { world } = createNeighborhoodNav();
  const walk = roam(world, PLAYER_CONFIG.stepHeight);
  /** Over the river goes only the ferry: there one walks from its landing. */
  const { ashore } = NEIGHBORHOOD_PASTIMES.ferry?.islet ?? { ashore: { x: 0, y: 0, z: 0 } };
  const boards = world.groundHeight(ashore.x, ashore.z, PLAYER_CONFIG.radius, ashore.y + 0.1);
  const overThere = roam(world, PLAYER_CONFIG.stepHeight, undefined, { ...ashore, y: boards });
  const { keepsakes, places } = NEIGHBORHOOD_FINDS;

  it('is all there, once each', () => {
    expect(keepsakes.map(({ id }) => id).sort()).toEqual([...KEEPSAKE_IDS].sort());
    expect(places.map(({ id }) => id).sort()).toEqual([...PLACE_IDS].sort());
  });

  it.each(keepsakes)('$id lies in the open and can be walked to without a jump', ({ x, y, z }) => {
    const { radius, height } = PLAYER_CONFIG;
    const floor = y ?? 0;
    expect(world.isCircleFree(x, z, radius, floor + 0.1, floor + height)).toBe(true);
    expect(world.groundHeight(x, z, radius, floor + 0.5)).toBe(floor);
    expect(
      walk.spots.some((spot) => spot.y === floor && Math.hypot(spot.x - x, spot.z - z) < 0.6),
    ).toBe(true);
  });

  it.each(places)('$id is entered on foot', ({ id, x, z, radius }) => {
    const { spots } = id === 'river-islet' ? overThere : walk;
    const inside = spots.filter((spot) => Math.hypot(spot.x - x, spot.z - z) < radius);
    expect(inside.length).toBeGreaterThan(12);
  });

  it('leaves nobody stuck on the islet, or wading off into the river', () => {
    expect(overThere.traps).toEqual([]);
    const ashoreOnly = overThere.spots.filter(({ x }) => x < ashore.x - 6);
    expect(ashoreOnly.length).toBeGreaterThan(5000);
    // The water around it counts from the shorter half of the oval.
    const farthest = Math.min(...ashoreOnly.map(({ x, z }) => insideIslet(x, z)));
    expect(farthest).toBeGreaterThan(-ISLET_SHALLOWS - 1);
  });

  it('is spread out, and nothing is found by standing at the spawn', () => {
    for (const [index, a] of keepsakes.entries()) {
      for (const b of keepsakes.slice(index + 1))
        expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.id}, ${b.id}`).toBeGreaterThan(7);
      expect(Math.hypot(a.x - NEIGHBORHOOD_SPAWN.x, a.z - NEIGHBORHOOD_SPAWN.z)).toBeGreaterThan(8);
    }
    for (const [index, a] of places.entries()) {
      for (const b of places.slice(index + 1))
        expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.id}, ${b.id}`).toBeGreaterThan(
          Math.max(a.radius, b.radius),
        );
      const fromSpawn = Math.hypot(a.x - NEIGHBORHOOD_SPAWN.x, a.z - NEIGHBORHOOD_SPAWN.z);
      expect(fromSpawn, a.id).toBeGreaterThan(a.radius + 0.5);
    }
  });
});

describe('ExplorationSystem', () => {
  const finds = {
    keepsakes: [{ id: 'kite' as const, x: 5, y: 1, z: 0 }],
    places: [{ id: 'shop' as const, x: -5, z: 0, radius: 2 }],
  };

  it('picks up what is within reach, at the same height', () => {
    const progress = new ProgressSystem();
    const exploration = new ExplorationSystem(finds, progress);
    exploration.update({ x: 5 - pickupRadius - 0.05, y: 1, z: 0 });
    exploration.update({ x: 5, y: 1 + pickupHeight + 0.05, z: 0 });
    expect(progress.hasKeepsake('kite')).toBe(false);
    exploration.update({ x: 5 - pickupRadius + 0.05, y: 1, z: 0 });
    expect(progress.hasKeepsake('kite')).toBe(true);
  });

  it('discovers a place by walking into it', () => {
    const progress = new ProgressSystem();
    const exploration = new ExplorationSystem(finds, progress);
    exploration.update({ x: -5, y: 0, z: 2.1 });
    expect(progress.hasPlace('shop')).toBe(false);
    exploration.update({ x: -5, y: 0, z: 1.9 });
    expect(progress.hasPlace('shop')).toBe(true);
  });
});

describe('LessonSystem', () => {
  const ashore = { grounded: true, swimming: false, plunging: false, velocity: { y: 0 } };
  const still = { ...ashore, horizontalSpeed: 0 };
  const running = { ...ashore, horizontalSpeed: 6 };

  it('notices each control once it was really used', () => {
    const progress = new ProgressSystem();
    const lessons = new LessonSystem(progress);
    const run = (seconds: number, ...step: [Parameters<typeof actionsWith>[0], typeof still]) => {
      for (let i = 0; i < seconds / DT; i += 1) lessons.update(DT, actionsWith(step[0]), step[1]);
    };
    // Pushing against a wall, sliding to a halt, and a jump that did not happen teach nothing.
    run(5, { moveY: 1, sprint: true }, still);
    run(5, { sprint: true }, running);
    lessons.update(DT, actionsWith({ jumpPressed: true }), still);
    expect(progress.getSnapshot().objective).toMatchObject({ done: 0 });

    run(1, { moveY: 1 }, { ...still, horizontalSpeed: 3.2 });
    expect([progress.hasLesson('walk'), progress.hasLesson('sprint')]).toEqual([true, false]);
    run(1, { moveY: 1, sprint: true }, running);
    expect(progress.hasLesson('sprint')).toBe(true);
    run(0.5, { lookX: -0.05 }, still);
    expect(progress.hasLesson('look')).toBe(true);
    lessons.update(DT, actionsWith({ jumpPressed: true }), { ...still, grounded: false });
    expect(progress.hasLesson('jump')).toBe(true);
    lessons.greet();
    expect(progress.getSnapshot().missions[0]?.state).toBe('completed');
  });

  it('knows a swim from a paddle, and a jump from the jetty from a leap in the water', () => {
    const progress = new ProgressSystem();
    const lessons = new LessonSystem(progress);
    const swimming = { ...still, swimming: true, horizontalSpeed: 2 };
    const falling = (speed: number) => ({
      ...{ ...still, grounded: false, plunging: true },
      velocity: { y: -speed },
    });
    lessons.update(1, actionsWith({ moveY: 1 }), swimming);
    lessons.update(DT, actionsWith({}), falling(3.4));
    lessons.update(DT, actionsWith({}), swimming);
    // From the jetty onto the boards of the jetty is no jump into the sea either.
    lessons.update(DT, actionsWith({}), { ...falling(7), plunging: false });
    lessons.update(DT, actionsWith({}), swimming);
    expect([progress.hasLesson('swim'), progress.hasLesson('jump-in')]).toEqual([false, false]);
    lessons.update(DT, actionsWith({}), falling(7));
    lessons.update(DT, actionsWith({}), swimming);
    expect(progress.hasLesson('jump-in')).toBe(true);
    for (let i = 0; i < 4; i += 1) lessons.update(1, actionsWith({ moveY: 1 }), swimming);
    expect(progress.hasLesson('swim')).toBe(true);
  });

  it('counts a ride once it has gone somewhere, and a throw, a ring and a lure as they happen', () => {
    const progress = new ProgressSystem();
    const lessons = new LessonSystem(progress);
    const mission = (id: string) =>
      progress.getSnapshot().missions.find((entry) => entry.id === id);
    lessons.ride(5);
    expect(progress.hasLesson('ride')).toBe(false);
    lessons.ride(6);
    expect(mission('bike-and-sandals')).toMatchObject({ state: 'active', done: 1, total: 2 });
    lessons.did('throw');
    expect(mission('bike-and-sandals')?.state).toBe('completed');
    // The next one was waiting for it.
    expect(mission('mischief')).toMatchObject({ state: 'active', done: 0, total: 2 });
    lessons.did('ring');
    lessons.did('lure');
    lessons.did('lure');
    expect(mission('mischief')?.state).toBe('completed');
    expect(progress.score).toBe(150);
  });
});

describe('NewsFeed', () => {
  it('shows one piece after the other and waits while it is held', () => {
    const progress = new ProgressSystem({ missions: [] });
    const feed = new NewsFeed(progress);
    progress.collect('kite');
    progress.discover('shop');
    feed.update(DT, true);
    expect(feed.current).toBeNull();
    feed.update(DT, false);
    expect(feed.current).toMatchObject({ id: 'kite' });
    feed.update(newsDuration - 0.1, false);
    // Time spent hidden behind something else does not count.
    feed.update(10, true);
    expect(feed.current).toMatchObject({ id: 'kite' });
    feed.update(0.2, false);
    expect(feed.current).toMatchObject({ id: 'shop' });
    feed.update(newsDuration, false);
    expect(feed.current).toBeNull();
  });
});

describe('KeepsakeView', () => {
  it.each(KEEPSAKE_IDS)('builds %s about half a metre tall, centred, with sound normals', (id) => {
    const geometry = createKeepsakeGeometry(id);
    geometry.computeBoundingBox();
    const size = geometry.boundingBox?.getSize(new Vector3()) ?? new Vector3();
    const center = geometry.boundingBox?.getCenter(new Vector3()) ?? new Vector3(9, 9, 9);
    expect(Math.max(size.x, size.y)).toBeGreaterThan(0.3);
    expect(Math.max(size.x, size.y, size.z)).toBeLessThan(0.75);
    expect(center.length()).toBeLessThan(0.12);
    expect(geometry.getAttribute('position').count).toBeLessThan(18_000);
    const normals = geometry.getAttribute('normal').array;
    expect(normals.every((value) => Number.isFinite(value))).toBe(true);
  });

  it('shows what is left to find, and lets a taken one leap up and vanish', () => {
    const taken = new Set(['kite']);
    const placements = [
      { id: 'kite' as const, x: 0, z: 0 },
      { id: 'marbles' as const, x: 3, z: 1 },
    ];
    const view = new KeepsakeView(placements, (id) => taken.has(id));
    const item = (name: string) => view.object.getObjectByName(`keepsake-${name}`);
    const rings = view.object.children.find((child) => child instanceof InstancedMesh);
    const ringSize = (index: number): number => {
      const matrix = new Matrix4();
      if (rings instanceof InstancedMesh) rings.getMatrixAt(index, matrix);
      return new Vector3().setFromMatrixScale(matrix).x;
    };
    view.update(1);
    expect([item('kite')?.visible, item('marbles')?.visible]).toEqual([false, true]);
    expect(ringSize(0)).toBe(0);
    expect(ringSize(1)).toBeGreaterThan(0.8);

    const resting = item('marbles')?.position.y ?? 0;
    taken.add('marbles');
    view.update(1.1);
    view.update(1.3);
    expect(item('marbles')?.visible).toBe(true);
    expect(item('marbles')?.position.y).toBeGreaterThan(resting + 0.2);
    expect(ringSize(1)).toBe(0);
    view.update(2);
    expect(item('marbles')?.visible).toBe(false);

    // After a reset everything lies there again.
    taken.clear();
    view.update(2.1);
    expect([item('kite')?.visible, item('marbles')?.visible]).toEqual([true, true]);
    view.dispose();
  });
});

describe('outfits', () => {
  it('recolour the clothes, leave the rest alone, and can be changed back', () => {
    const character = new PlayerCharacter();
    const colors = (): number[] => {
      const all: number[] = [];
      character.object.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        const geometry = object.geometry as BufferGeometry;
        if (geometry.hasAttribute('color')) all.push(...geometry.getAttribute('color').array);
      });
      return all;
    };
    const original = colors();
    for (const { id } of OUTFITS.slice(1)) {
      character.wear(id);
      const changed = colors().filter((value, index) => value !== original[index]).length;
      expect(changed / original.length, id).toBeGreaterThan(0.15);
      expect(changed / original.length, id).toBeLessThan(0.75);
    }
    character.wear('football');
    expect(colors()).toEqual(original);
    character.dispose();
  });
});

describe('exploring in the scene', () => {
  it('keeps the progress it was given, collects, dresses the player and starts over', () => {
    const progress = new ProgressSystem();
    const hud: { score: number; news: unknown }[] = [];
    const scene = new NeighborhoodScene(createFakeAssets(), {
      progress,
      onHud: (state) => hud.push(state),
    });
    const run = (seconds: number, actions: Parameters<typeof actionsWith>[0]): void => {
      for (let i = 0; i < seconds / DT; i += 1) scene.update(DT, actionsWith(actions));
    };
    run(1.4, { moveY: 1, sprint: true });
    expect(progress.hasPlace('village-gate')).toBe(true);
    expect(hud.at(-1)).toMatchObject({ score: 10, news: { kind: 'place', id: 'village-gate' } });
    expect(scene.debugInfo()).toMatchObject({ score: 10, 'progress.places': 1 });

    progress.reset();
    scene.restart();
    expect(hud.at(-1)).toMatchObject({ score: 0, news: null });
    expect(scene.debugInfo()).toMatchObject({ x: 0, z: NEIGHBORHOOD_SPAWN.z, score: 0 });
    // The lessons start over too: what was walked before does not count.
    run(DT, { moveY: 1 });
    expect(progress.hasLesson('walk')).toBe(false);
    scene.dispose();
  });
});
