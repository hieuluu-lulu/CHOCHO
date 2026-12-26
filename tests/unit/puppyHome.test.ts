// @vitest-environment jsdom
import { Box3, InstancedMesh, Object3D, PerspectiveCamera, SkinnedMesh, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PUPPY_BODY,
  PUPPY_COATS,
  PUPPY_CONFIG,
  PUPPY_DOINGS,
  PUPPY_STAGES,
  puppyCode,
  type PuppyDoing,
} from '../../src/data/puppy';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { createToneRamp } from '../../src/game/entities/celShading';
import {
  createBowlGeometry,
  createMealGeometry,
  createNestGeometry,
} from '../../src/game/entities/Puppy/nestModel';
import { PuppyView } from '../../src/game/entities/Puppy/PuppyView';
import { NEIGHBORHOOD_HOME } from '../../src/game/world/neighborhood/home';
import { NEIGHBORHOOD_FINDS } from '../../src/game/world/neighborhood/neighborhoodFinds';
import { reportWith } from './fakeRoom';
import { createNeighborhoodNav, roam } from './neighborhoodMap';
import { DT, together } from './roomPlay';

vi.setConfig({ testTimeout: 120_000 });

const { nest: NEST, bowl: BOWL } = NEIGHBORHOOD_HOME.puppy;
const ATHAND = { speed: 0, turnSpeed: 0 } as const;

describe('a puppy as it is drawn', () => {
  function shown(coat: (typeof PUPPY_COATS)[number] = 'golden', stage = 1) {
    const tones = createToneRamp();
    const view = new PuppyView(tones);
    view.show({ coat, stage, name: 'khoai' });
    const pose = (doing: PuppyDoing, seconds = 1.5) => {
      for (let i = 0; i < seconds / DT; i += 1) view.update(doing, ATHAND, 0.2, DT);
      const { pose } = view;
      if (!pose) throw new Error('No puppy');
      return { ...pose };
    };
    return { view, pose };
  }
  const bodies = (view: PuppyView): number => {
    let count = 0;
    view.object.traverse((object) => {
      if (object instanceof SkinnedMesh) count += 1;
    });
    return count;
  };

  it('is there or not, and is shaped anew only when it has grown', () => {
    const { view } = shown();
    const [drawn] = view.object.children.filter(({ name }) => name !== 'hearts');
    view.show({ coat: 'golden', stage: 1, name: 'keo' });
    expect(view.object.children).toContain(drawn);
    view.show({ coat: 'golden', stage: 2, name: 'keo' });
    expect(view.object.children).not.toContain(drawn);
    expect(bodies(view)).toBeGreaterThan(0);
    view.show(null);
    expect([view.object.visible, view.pose, bodies(view)]).toEqual([false, null, 0]);
    view.dispose();
  });

  it('is told apart by what it does', () => {
    const { view, pose } = shown();
    const [sits, paw, bows, lies, eats] = (['sits', 'paw', 'bows', 'lies', 'eats'] as const).map(
      (doing) => pose(doing),
    );
    if (!sits || !paw || !bows || !lies || !eats) throw new Error('Not posed');
    expect(sits.bodyPitch).toBeGreaterThan(0.3);
    // One forepaw held out, the other one on the ground.
    expect(paw.frontRightLeg - paw.frontLeftLeg).toBeGreaterThan(1);
    // Chest down and rump up, forelegs stretched out before it, all the way to the ground.
    expect(bows.bodyPitch).toBeLessThan(-0.5);
    expect([bows.frontLeftKnee, bows.hindLeftKnee].every((knee) => Math.abs(knee) < 0.1)).toBe(
      true,
    );
    expect(bows.frontLeftLeg).toBeGreaterThan(1);
    expect(lies.bodyLift).toBeLessThan(-0.12);
    expect(eats.headPitch).toBeLessThan(0);
    // It is itself again afterwards.
    const again = pose('sits');
    expect(again.bodyPitch).toBeCloseTo(sits.bodyPitch, 1);
    expect(again.frontRightLeg - again.frontLeftLeg).toBeCloseTo(0, 1);
    for (const doing of PUPPY_DOINGS)
      for (const value of Object.values(pose(doing, 0.3))) expect(value).toBeLessThan(4);
    view.dispose();
  });

  it('sits wherever the basket is, and leans with it', () => {
    const { view } = shown();
    const [bicycle, basket] = [new Object3D(), new Object3D()];
    bicycle.position.set(3, 0, 4);
    bicycle.rotation.set(0, 1, 0.2);
    basket.position.set(0, 0.5, -0.4);
    bicycle.add(basket);
    view.sitIn(basket);
    const spot = basket.getWorldPosition(new Vector3());
    expect(view.object.position.distanceTo(spot)).toBeLessThan(1e-6);
    // Back on its feet it stands upright.
    view.place(new Vector3(1, 0, 1), 0.5);
    expect([view.object.rotation.x, view.object.rotation.z]).toEqual([0, 0]);
    expect(view.object.rotation.y).toBeCloseTo(0.5);
    view.dispose();
  });

  it('is left out where it cannot be made out', () => {
    const { view, pose } = shown();
    pose('happy', 0.2);
    const camera = new PerspectiveCamera(50, 1, 0.1, 200);
    const look = (z: number): boolean => {
      camera.position.set(0, 1, z);
      camera.lookAt(0, 0, z > 0 ? 0 : 2 * z);
      camera.updateMatrixWorld();
      view.cull(camera);
      return view.object.visible;
    };
    expect([look(4), look(100), look(-4)]).toEqual([true, false, false]);
    view.dispose();
  });
});

describe('its place in the yard', () => {
  const { radius, height, stepHeight } = PLAYER_CONFIG;

  it('is on open ground before the house, where one gets to', () => {
    const { world } = createNeighborhoodNav();
    const land = roam(world, stepHeight, { minX: -16, maxX: 3, minZ: -20, maxZ: 6 });
    for (const [name, { x, z }] of Object.entries({ nest: NEST, bowl: BOWL })) {
      const y = world.terrainHeight(x, z);
      expect(world.groundHeight(x, z, radius, 0.5), name).toBeCloseTo(y, 1);
      expect(world.isCircleFree(x, z, radius, y + 0.1, y + height), name).toBe(true);
      expect(land.reaches(x, z, y), name).toBe(true);
      // It is nowhere near a vegetable bed, or something that is to be found.
      for (const other of [...NEIGHBORHOOD_HOME.garden.beds, ...NEIGHBORHOOD_FINDS.keepsakes])
        expect(Math.hypot(other.x - x, other.z - z), name).toBeGreaterThan(1);
    }
    const apart = Math.hypot(NEST.x - BOWL.x, NEST.z - BOWL.z);
    expect(apart).toBeGreaterThan(0.6);
    expect(apart).toBeLessThan(1.4);
  });

  it('has a basket with room for all four, and a bowl that is filled', () => {
    const size = (geometry: ReturnType<typeof createNestGeometry>): Box3 => {
      expect(geometry.getAttribute('color').count).toBe(geometry.getAttribute('position').count);
      geometry.computeBoundingBox();
      const box = geometry.boundingBox?.clone() ?? new Box3();
      geometry.dispose();
      return box;
    };
    const nest = size(createNestGeometry());
    expect(nest.max.x - nest.min.x).toBeGreaterThan(0.8);
    expect(nest.max.y).toBeLessThan(0.4);
    const [bowl, meal] = [size(createBowlGeometry()), size(createMealGeometry())];
    expect(meal.max.x).toBeLessThan(bowl.max.x);
    expect(meal.max.y).toBeGreaterThan(bowl.min.y);
  });
});

describe('a puppy in the hamlet', () => {
  const open: (() => void)[] = [];
  afterEach(() => {
    for (const close of open.splice(0)) close();
  });

  function visit(seat: number | null = 0) {
    const game = together(seat);
    open.push(() => {
      game.scene.dispose();
    });
    const info = (): Record<string, number | string | boolean> => game.scene.debugInfo();
    const read = (name: string): number => Number(info()[name]);
    const walk = (x: number, z: number, near = 0.25): void => {
      const there = (): boolean => Math.hypot(x - read('x'), z - read('z')) < near;
      for (let i = 0; i < 20 / DT && !there(); i += 1) {
        const [dx, dz] = [x - read('x'), z - read('z')];
        const [length, yaw] = [Math.max(Math.hypot(dx, dz), 1e-6), read('cameraYaw')];
        game.run(DT, {
          moveX: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / length,
          moveY: (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / length,
        });
      }
      expect(there(), `${String(x)}, ${String(z)}`).toBe(true);
    };
    const press = (actions: Record<string, boolean>, seconds = 0.15): void => {
      game.run(DT, actions);
      game.run(seconds);
    };
    const home = (): void => {
      walk(0, -4.05);
      walk(-3.6, -4.05);
    };
    const puppies = (): Object3D[] => {
      const found: Object3D[] = [];
      game.scene.scene.traverse((object) => {
        if (object.name === 'puppy' && object.visible) found.push(object);
      });
      return found;
    };
    return { ...game, info, read, walk, press, home, puppies };
  }
  const E = { interactPressed: true };
  const F = { throwPressed: true };

  it('is chosen from the litter, named, fed, and comes along', () => {
    const { info, read, walk, press, home, puppies, progress, run, told, invite } = visit();
    invite(1);
    run(0.1);
    expect(told.at(-1)?.motion.puppy).toBe(0);
    home();
    // The four of them sit in their basket.
    walk(NEST.x + 0.9, NEST.z);
    run(0.3);
    expect(info()).toMatchObject({ prompt: 'seePuppies', 'pastime.line': 'litter' });
    press(E);
    press(E);
    expect(info()).toMatchObject({ prompt: 'nextPuppy', 'pastime.line': 'inky' });
    press(F);
    expect(info()).toMatchObject({ prompt: 'nextName', 'pastime.line': 'name' });
    const sandals = info().sandals;
    press(F, 0.5);
    expect(progress.puppy.look).toMatchObject({ coat: 'inky', stage: 0 });
    // No sandal has been thrown, and the others have gone to the neighbours.
    expect(info().sandals).toBe(sandals);
    expect(puppies()).toHaveLength(1);
    expect(info()['puppy.hungry']).toBe(true);
    // Its bowl is filled.
    walk(BOWL.x + 0.2, BOWL.z - 0.6, 0.3);
    run(0.3);
    expect(info()).toMatchObject({ prompt: 'feed', 'prompt.target': progress.puppy.name });
    press(E);
    expect(info()).toMatchObject({ 'puppy.hungry': false, 'pastime.line': 'fed' });
    for (let i = 0; i < 5 / DT && info()['puppy.doing'] !== 'eats'; i += 1) run(DT);
    expect(info()['puppy.doing']).toBe('eats');
    expect(Math.hypot(read('puppy.x') - BOWL.x, read('puppy.z') - BOWL.z)).toBeLessThan(0.7);
    run(PUPPY_CONFIG.meal + 0.5);
    // And off it goes with the player, out of the yard; friends are told where it is.
    walk(-3.6, -4.05, 0.4);
    walk(0, -4.05, 0.4);
    walk(0, 4, 0.4);
    run(1);
    expect(Math.hypot(read('puppy.x') - read('x'), read('puppy.z') - read('z'))).toBeLessThan(2);
    const motion = told.at(-1)?.motion;
    expect(motion).toMatchObject({
      puppy: puppyCode(progress.puppy.look),
      puppyDoing: PUPPY_DOINGS.indexOf('sits'),
    });
    expect(motion?.puppyX).toBeCloseTo(read('puppy.x'), 1);
  });

  it('is played with where one stands, and rides along in the basket', () => {
    const { info, read, walk, press, progress, run, puppies } = visit(null);
    progress.puppy.adopt('golden', 'khoai');
    progress.puppy.feed();
    run(0.5);
    walk(4, 9);
    run(1);
    expect(info()).toMatchObject({ prompt: 'playPuppy', 'prompt.target': 'Khoai' });
    press(E, 1);
    expect(info()).toMatchObject({ prompt: 'nextTrick', 'pastime.line': 'pet' });
    press(F);
    expect(info()).toMatchObject({ 'puppy.doing': 'happy', 'pastime.line': 'petted' });
    run(PUPPY_CONFIG.happy);
    press(E);
    press(F);
    expect(info()).toMatchObject({ 'puppy.doing': 'puzzled', 'pastime.line': 'puzzled' });
    run(PUPPY_CONFIG.puzzled);
    press(F);
    expect(info()).toMatchObject({ 'puppy.doing': 'sits', 'pastime.line': 'learned' });
    // The bicycle comes first where both are near.
    walk(read('bicycle.x') + 0.2, read('bicycle.z') - 0.9, 0.3);
    run(1);
    expect(info().prompt).toBe('mount');
    press(E, 0.5);
    expect(info()).toMatchObject({ riding: true, 'puppy.doing': 'rides' });
    const [puppy] = puppies();
    // In the basket: above the ground, and before whoever rides.
    expect(puppy?.position.y).toBeGreaterThan(0.4);
    run(1.5, { moveY: 1 });
    expect(Math.hypot(read('puppy.x') - read('x'), read('puppy.z') - read('z'))).toBeLessThan(0.1);
  });

  it('shows the puppies of friends, which can be petted as well', () => {
    const { info, puppies, run, invite, press, sounds, progress } = visit(0);
    const friend = invite(1);
    const code = puppyCode({ coat: 'patched', stage: 3, name: 'com' });
    const { x, z } = { x: Number(info().x), z: Number(info().z) };
    const report = (time: number, puppyDoing: PuppyDoing = 'sits'): void => {
      const stands = { x: x + 2, z: z - 2, grounded: 1 };
      const pup = { puppy: code, puppyX: x + 0.9, puppyZ: z - 0.4 };
      const doing = PUPPY_DOINGS.indexOf(puppyDoing);
      friend.track.push(reportWith({ time, ...stands, ...pup, puppyDoing: doing }));
    };
    report(1);
    run(0.3);
    report(1.3);
    run(0.3);
    // The player has none, and the litter is at home in its basket.
    expect(progress.puppy.exists).toBe(false);
    const theirs = puppies().filter(
      ({ position }) => Math.hypot(position.x - x, position.z - z) < 2,
    );
    expect(theirs).toHaveLength(1);
    expect(info()).toMatchObject({ prompt: 'petPuppy', 'prompt.target': 'Cốm' });
    const before = sounds.length;
    press(E);
    expect(info()).toMatchObject({ pastime: 'puppy', 'pastime.line': 'petted' });
    expect(sounds.length).toBeGreaterThan(before);
  });

  it('waits at home when it was told to, also on the next visit', () => {
    const { info, read, run, progress } = visit(null);
    progress.puppy.adopt('brown', 'gao');
    progress.puppy.send(false);
    // It was taken in before the scene has looked: it begins in its bed.
    run(0.5);
    expect(Math.hypot(read('puppy.x') - NEST.x, read('puppy.z') - NEST.z)).toBeLessThan(0.1);
    expect(info().prompt).not.toBe('playPuppy');
  });

  it('is a small thing: one body more, and it fits through every door', () => {
    expect(PUPPY_BODY.radius).toBeLessThan(PLAYER_CONFIG.radius);
    expect(PUPPY_BODY.climb).toBeLessThanOrEqual(PLAYER_CONFIG.stepHeight);
    expect(PUPPY_STAGES.length).toBeGreaterThan(2);
    const { puppies, progress, run } = visit(null);
    run(0.2);
    expect(puppies()).toHaveLength(PUPPY_COATS.length);
    progress.puppy.adopt('golden', 'khoai');
    run(0.2);
    const [puppy] = puppies();
    let drawn = 0;
    puppy?.traverseVisible((object) => {
      if (object instanceof SkinnedMesh || object instanceof InstancedMesh) drawn += 1;
    });
    expect(drawn).toBeLessThanOrEqual(3);
  });
});
