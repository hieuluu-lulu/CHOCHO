import { DirectionalLight, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DOG_PROFILES } from '../../src/data/dogs';
import { QUALITY_PRESETS } from '../../src/data/settings';
import { TitleCamera, type TitleShot } from '../../src/game/camera/TitleCamera';
import { createToneRamp } from '../../src/game/entities/celShading';
import { Stroller } from '../../src/game/entities/Dog/Stroller';
import type { GameplayHud } from '../../src/game/GameplayHud';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { NEIGHBORHOOD_SPAWN } from '../../src/game/world/neighborhood/layout';
import { NEIGHBORHOOD_TITLE } from '../../src/game/world/neighborhood/neighborhoodPlay';
import type { GameScene } from '../../src/scenes/GameScene';
import { NeighborhoodScene } from '../../src/scenes/NeighborhoodScene';
import { PracticeScene } from '../../src/scenes/PracticeScene';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';

const DT = 1 / 60;
const SHOT: TitleShot = {
  focus: { x: 2, y: 1, z: -4 },
  distance: 10,
  height: 3,
  yaw: 0,
  swing: 0.2,
  period: 20,
  aside: 3,
  below: 2,
  stroll: null,
};

describe('the camera behind the title', () => {
  /** Where the focus is in the picture: 0 is the middle, 1 the right or the top edge. */
  function focusIn(camera: PerspectiveCamera): Vector3 {
    camera.updateMatrixWorld();
    const { x, y, z } = SHOT.focus;
    return new Vector3(x, y, z).project(camera);
  }

  it('looks from one side and sways slowly to either side of it', () => {
    // An upright screen, on which it looks straight at the focus from the side it is on.
    const camera = new PerspectiveCamera(50, 0.6, 0.1, 200);
    const title = new TitleCamera(camera, SHOT);
    expect(title.yawAt(0)).toBe(0);
    expect(title.yawAt(5)).toBeCloseTo(0.2);
    expect(title.yawAt(15)).toBeCloseTo(-0.2);
    expect(title.yawAt(20)).toBeCloseTo(0);
    title.apply(0);
    // South of the focus, above it, the given distance away on the ground.
    expect(camera.position.y).toBe(4);
    expect(camera.position.z).toBeCloseTo(6);
    title.apply(5);
    expect(camera.position.x).toBeGreaterThan(SHOT.focus.x);
  });

  it('keeps the focus clear of the menu: to its right on a wide screen, above it on an upright one', () => {
    const wide = new PerspectiveCamera(50, 16 / 9, 0.1, 200);
    new TitleCamera(wide, SHOT).apply(0);
    expect(focusIn(wide).x).toBeGreaterThan(0.2);
    expect(focusIn(wide).x).toBeLessThan(0.8);
    expect(Math.abs(focusIn(wide).y)).toBeLessThan(0.25);

    const upright = new PerspectiveCamera(50, 9 / 16, 0.1, 200);
    new TitleCamera(upright, SHOT).apply(0);
    expect(Math.abs(focusIn(upright).x)).toBeLessThan(0.01);
    expect(focusIn(upright).y).toBeGreaterThan(0.2);
    expect(focusIn(upright).y).toBeLessThan(0.9);
  });
});

describe('the dog that strolls through the title', () => {
  const [from, to] = [
    { x: -4, z: 2 },
    { x: 4, z: 2 },
  ];

  function strolling() {
    const tones = createToneRamp();
    const dog = new Stroller(DOG_PROFILES.bong, from, to, tones);
    const run = (seconds: number): void => {
      for (let i = 0; i < Math.round(seconds / DT); i += 1) dog.step(DT);
      dog.interpolate(1);
    };
    return { dog, run, tones };
  }

  it('trots from one spot to the other, nose first, and never off the line between them', () => {
    const { dog, run, tones } = strolling();
    dog.interpolate(1);
    expect(dog.object.position.toArray()).toEqual([-4, 0, 2]);
    // East is to the right of somebody who looks north.
    expect(dog.object.rotation.y).toBeCloseTo(-Math.PI / 2);
    run(2);
    const speed = DOG_PROFILES.bong.walkSpeed;
    expect(dog.object.position.x).toBeCloseTo(-4 + speed * 2, 1);
    expect(dog.object.position.z).toBe(2);
    for (let second = 0; second < 40; second += 1) {
      run(1);
      expect(dog.object.position.x).toBeGreaterThanOrEqual(-4);
      expect(dog.object.position.x).toBeLessThanOrEqual(4);
      expect(dog.object.position.y).toBe(0);
    }
    dog.dispose();
    tones.dispose();
  });

  it('stands a moment at the end, comes round, and trots back', () => {
    const { dog, run, tones } = strolling();
    const crossing = 8 / DOG_PROFILES.bong.walkSpeed;
    run(crossing + 0.3);
    expect(dog.object.position.x).toBeCloseTo(4, 3);
    const turning = dog.object.rotation.y;
    expect(turning).not.toBeCloseTo(-Math.PI / 2);
    run(1);
    // Still there, and further round.
    expect(dog.object.position.x).toBeCloseTo(4, 3);
    expect(Math.abs(dog.object.rotation.y - turning)).toBeGreaterThan(0.5);
    run(3);
    expect(dog.object.position.x).toBeLessThan(3.5);
    expect(Math.cos(dog.object.rotation.y - Math.PI / 2)).toBeCloseTo(1);
    // Across, a rest at the other end, and on its way east again.
    run(crossing + 3);
    expect(Math.cos(dog.object.rotation.y + Math.PI / 2)).toBeCloseTo(1);
    dog.dispose();
    tones.dispose();
  });
});

describe('the world behind the title', () => {
  function showing() {
    const published: GameplayHud[] = [];
    const progress = new ProgressSystem();
    const scene = new NeighborhoodScene(createFakeAssets(), {
      onHud: (hud) => published.push(hud),
      progress,
    });
    const run = (seconds: number, actions = actionsWith({})): void => {
      for (let i = 0; i < Math.round(seconds / DT); i += 1) scene.update(DT, actions);
      scene.interpolate(1);
    };
    const part = (name: string) => scene.scene.getObjectByName(name);
    return { scene, progress, published, run, part, info: () => scene.debugInfo() };
  }
  const BUSY = actionsWith({
    moveY: 1,
    sprint: true,
    jumpPressed: true,
    interactPressed: true,
    throwPressed: true,
    lookX: 0.2,
  });

  it("idles: nobody plays, nothing is found or told, and the camera is the title's", () => {
    const { scene, progress, published, run, part, info } = showing();
    expect(info().view).toBe('play');
    scene.present('title');
    const told = published.length;
    const fresh = progress.getSnapshot();
    // A wave at whoever looks, soon after the title comes up.
    run(1.8, BUSY);
    expect(info().waving).toBe(true);
    run(4, BUSY);
    expect(info()).toMatchObject({ view: 'title', x: 0, z: NEIGHBORHOOD_SPAWN.z, sandals: 2 });
    // Standing in the village gate's place of discovery, and yet nothing is discovered.
    expect(progress.getSnapshot()).toBe(fresh);
    expect(fresh.started).toBe(false);
    expect(published).toHaveLength(told);

    // The camera is where the title's shot puts it, not behind the player.
    const { focus, height } = NEIGHBORHOOD_TITLE;
    expect(scene.camera.position.y).toBeCloseTo(focus.y + height);
    expect(scene.camera.position.z).toBeGreaterThan(NEIGHBORHOOD_SPAWN.z + 4);
    // The player looks at whoever looks at the game, and can be seen.
    expect(part('player')?.visible).toBe(true);
    expect(Math.cos(Number(info().facing) - NEIGHBORHOOD_TITLE.yaw - Math.PI)).toBeCloseTo(1);
    scene.dispose();
  });

  it('has a dog stroll through it, and the dogs of the hamlet go about their day', () => {
    const { scene, run, part, info } = showing();
    scene.present('title');
    run(0.1);
    const stage = part('title-stage');
    const stroller = part('dog-stroller-bong');
    expect(stage?.visible).toBe(true);
    const start = stroller?.position.clone() ?? new Vector3();
    const muc = [info()['muc.x'], info()['muc.z']];
    run(20);
    expect(stroller?.position.distanceTo(start)).toBeGreaterThan(5);
    expect([info()['muc.x'], info()['muc.z']]).not.toEqual(muc);
    expect(info().encounter).toBe('none');
    scene.dispose();
  });

  it('is left for the game with one call: the spawn, the camera behind, and input that counts', () => {
    const { scene, progress, published, run, part, info } = showing();
    scene.present('title');
    run(3);
    const told = published.length;
    scene.present('play');
    // Presenting the same again changes nothing.
    scene.present('play');
    expect(info()).toMatchObject({ view: 'play', x: 0, z: NEIGHBORHOOD_SPAWN.z, facing: 0 });
    expect(part('title-stage')?.visible).toBe(false);
    run(1, actionsWith({ moveY: 1 }));
    // The HUD hears of the play again.
    expect(published.length).toBeGreaterThan(told);
    expect(Number(info().z)).toBeLessThan(NEIGHBORHOOD_SPAWN.z - 1);
    expect(Number(info().cameraDistance)).toBeGreaterThan(2);
    // Now the gate counts as found.
    expect(progress.getSnapshot().started).toBe(true);
    scene.dispose();
  });

  it('gives up a running game when the title is shown again', () => {
    const { scene, run, info } = showing();
    run(0.5, actionsWith({ moveY: 1 }));
    scene.present('title');
    expect(info()).toMatchObject({ view: 'title', z: NEIGHBORHOOD_SPAWN.z, encounter: 'none' });
    scene.dispose();
  });
});

describe('quality in a scene', () => {
  const scenes: readonly (readonly [string, () => GameScene])[] = [
    ['the hamlet', () => new NeighborhoodScene(createFakeAssets())],
    ['the practice yard', () => new PracticeScene(createFakeAssets())],
  ];

  it.each(scenes)('draws the shadows of %s as finely as it is told, or not at all', (_, create) => {
    const scene = create();
    const suns: DirectionalLight[] = [];
    scene.scene.traverse((object) => {
      if (object instanceof DirectionalLight) suns.push(object);
    });
    const [sun] = suns;
    if (!sun) throw new Error('No sun');
    expect([sun.castShadow, sun.shadow.mapSize.x]).toEqual([true, 2048]);
    scene.setQuality(QUALITY_PRESETS.medium);
    expect([sun.castShadow, sun.shadow.mapSize.x, sun.shadow.mapSize.y]).toEqual([
      true,
      1024,
      1024,
    ]);
    scene.setQuality(QUALITY_PRESETS.low);
    expect(sun.castShadow).toBe(false);
    scene.setQuality(QUALITY_PRESETS.high);
    expect([sun.castShadow, sun.shadow.mapSize.x]).toEqual([true, 2048]);
    // The game goes on whatever the level.
    scene.update(DT, actionsWith({}));
    scene.interpolate(1);
    scene.dispose();
  });
});
