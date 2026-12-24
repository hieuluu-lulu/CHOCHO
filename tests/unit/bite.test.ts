import { Mesh, Vector3, type BufferGeometry, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { DOG_AI_CONFIG, DOG_PROFILES } from '../../src/data/dogs';
import { ENCOUNTER_CONFIG } from '../../src/data/encounters';
import { OUTFITS } from '../../src/data/outfits';
import { PLAYER_COLORS } from '../../src/data/playerColors';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { createPatch, createScrap } from '../../src/game/entities/Cloth/clothShapes';
import { StretchedCloth } from '../../src/game/entities/Cloth/StretchedCloth';
import { createToneRamp } from '../../src/game/entities/celShading';
import { DOG_LEGS } from '../../src/game/entities/Dog/dogRig';
import { PlayerAnimator } from '../../src/game/entities/Player/PlayerAnimator';
import { PlayerCharacter } from '../../src/game/entities/Player/PlayerCharacter';
import type { SoundRequest } from '../../src/game/systems/SoundDirector';
import { DT, playHamlet } from './hamletPlay';
import { createNeighborhoodNav } from './neighborhoodMap';

const { nav } = createNeighborhoodNav();
const VANG = DOG_PROFILES.vang;

function named(root: Object3D, name: string): Mesh[] {
  const found: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh && object.name === name) found.push(object as Mesh);
  });
  return found;
}

/** Whether an object and everything it hangs on is shown. */
function shown(object: Object3D | null | undefined): boolean {
  for (let at = object; at; at = at.parent) if (!at.visible) return false;
  return object !== null && object !== undefined;
}

function sizeOf(geometry: BufferGeometry): Vector3 {
  geometry.computeBoundingBox();
  const size = new Vector3();
  geometry.boundingBox?.getSize(size);
  return size;
}

/** A visitor who walks into Vàng's yard, stays there, and has just been caught. */
function caught(calm = false) {
  const heard: (SoundRequest & { at: number })[] = [];
  const game: ReturnType<typeof playHamlet> = playHamlet(nav, undefined, {
    calm,
    onSound: (sound) => heard.push({ ...sound, at: game.time() }),
  });
  game.goTo(0, -3);
  game.goTo(-0.4, -13.8);
  game.goTo(-4.2, -13.8, false, 0.6);
  game.until('caught', () => game.info().held === true, 15);
  return { ...game, heard, bitten: game.time() };
}

describe('caught by the seat of the shorts', () => {
  it('turns the back to the dog, runs and gets nowhere, while the cloth stretches between them', () => {
    const { scene, run, read, info, hud } = caught();
    expect(hud().result?.outcome).toBe('caught');
    run(0.4, { moveX: 1, sprint: true });
    const [cloth] = named(scene.scene, 'stretched-cloth');
    const lengths: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      scene.interpolate(1);
      expect(shown(cloth)).toBe(true);
      lengths.push(Math.hypot(read('x') - read('vang.x'), read('z') - read('vang.z')));
      // The way from the dog to the player is the way the player looks, give or take a wriggle.
      const away = Math.atan2(read('vang.x') - read('x'), read('vang.z') - read('z'));
      const off = Math.atan2(Math.sin(away - read('facing')), Math.cos(away - read('facing')));
      expect(Math.abs(off)).toBeLessThan(0.35);
      // It reaches from the shorts to the teeth, and is nowhere else.
      const size = sizeOf(cloth?.geometry ?? createScrap());
      expect(Math.hypot(size.x, size.z)).toBeGreaterThan(0.12);
      expect(size.length()).toBeLessThan(0.9);
      run(0.25, { moveX: 1, sprint: true });
    }
    // Further and further, but never by much.
    lengths.slice(1).forEach((length, index) => {
      expect(length).toBeGreaterThanOrEqual((lengths[index] ?? 0) - 1e-6);
    });
    expect(lengths.at(-1)).toBeGreaterThan((lengths[0] ?? 0) + 0.15);
    expect(lengths.at(-1)).toBeLessThan(VANG.radius + PLAYER_CONFIG.radius + 0.5);
    expect(info().held).toBe(true);
    scene.dispose();
  });

  it('is watched from the side, where there is room for it, unless the player looks elsewhere', () => {
    const { scene, run, read, info } = caught();
    run(1.5);
    expect(info().held).toBe(true);
    const away = Math.atan2(read('vang.x') - read('x'), read('vang.z') - read('z'));
    const aside = Math.abs(Math.sin(read('cameraYaw') - away));
    expect(aside).toBeGreaterThan(0.75);
    scene.dispose();

    const other = caught();
    const yaw = other.read('cameraYaw');
    other.run(1.5, { lookX: 1e-6 });
    expect(other.read('cameraYaw')).toBeCloseTo(yaw, 2);
    other.scene.dispose();
  });

  it('gives: a scrap for the dog, a patch for the shorts, a hop away from it, and no harm done', () => {
    const { scene, run, until, read, info, hud } = caught();
    scene.interpolate(1);
    expect(named(scene.scene, 'player-patch').some(shown)).toBe(false);
    until('the rip', () => info().torn === 1, DOG_AI_CONFIG.tugDuration + 0.1);
    const [x, z] = [read('x'), read('z')];
    const [dogX, dogZ] = [read('vang.x'), read('vang.z')];
    run(0.12);
    expect(info()).toMatchObject({ held: false, startled: true, grounded: false });
    run(ENCOUNTER_CONFIG.stumbleDuration);
    const flown = Math.hypot(read('x') - x, read('z') - z);
    expect(flown).toBeGreaterThan(0.3);
    expect(flown).toBeLessThan(1.6);
    expect(Math.hypot(read('x') - dogX, read('z') - dogZ)).toBeGreaterThan(
      Math.hypot(x - dogX, z - dogZ),
    );
    scene.interpolate(1);
    expect(shown(named(scene.scene, 'stretched-cloth')[0])).toBe(false);
    expect(named(scene.scene, 'player-patch').filter(({ visible }) => visible)).toHaveLength(1);
    // The scrap hangs from the dog's own mouth.
    const [scrap] = named(scene.scene, 'scrap');
    expect(shown(scrap)).toBe(true);
    let owner: Object3D | null | undefined = scrap;
    while (owner && !owner.name.startsWith('dog-')) owner = owner.parent;
    expect(owner?.name).toBe('dog-vang');
    expect(hud().result).toMatchObject({ outcome: 'caught', points: 0 });

    // It takes it home, and has forgotten all about it by the time it goes for a stroll.
    until('home', () => info()['vang.state'] === 'IDLE', 25);
    scene.interpolate(1);
    expect(scrap?.visible).toBe(true);
    until('off again', () => info()['vang.state'] !== 'IDLE', 25);
    scene.interpolate(1);
    expect(scrap?.visible).toBe(false);
    // A new game begins in whole shorts.
    scene.restart();
    scene.interpolate(1);
    expect(info().torn).toBe(0);
    expect(named(scene.scene, 'player-patch').some(shown)).toBe(false);
    scene.dispose();
  });

  it('is heard: growls and creaking cloth, three cries, a rip, and one more cry', () => {
    const { scene, run, heard, bitten, info } = caught();
    run(DOG_AI_CONFIG.tugDuration + 1);
    expect(info().torn).toBe(1);
    const after = heard.filter(({ at }) => at >= bitten - DT);
    const when = (cue: string): number[] =>
      after.filter((sound) => sound.cue === cue).map(({ at }) => at - bitten);
    const [rip = 0] = when('rip');
    expect(when('rip')).toHaveLength(1);
    expect(rip).toBeCloseTo(DOG_AI_CONFIG.tugDuration, 1);
    const cries = ['ow-1', 'ow-3', 'ow-4', 'ow-2'].map((cue) => when(cue));
    expect(cries.map(({ length }) => length)).toEqual([1, 1, 1, 1]);
    const times = cries.flat();
    // One after the other, and only the last of them after the rip.
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times[2]).toBeLessThan(rip);
    expect(times[3]).toBeGreaterThan(rip);
    expect(when('growl').length).toBeGreaterThanOrEqual(3);
    expect(when('creak').length).toBeGreaterThanOrEqual(5);
    // Nobody barks or pants with their mouth full.
    const full = after.filter(({ at }) => at - bitten > 0.1);
    expect(full.some(({ cue }) => cue.startsWith('bark-') || cue === 'pant')).toBe(false);
    scene.dispose();
  });
});

describe('the player held by the shorts', () => {
  const still = { horizontalSpeed: 0, grounded: true } as const;

  it('never has a foot anywhere near the dog: it is running, not kicking', () => {
    const character = new PlayerCharacter();
    const animator = new PlayerAnimator();
    animator.held = true;
    const foot = new Vector3();
    let furthest = -Infinity;
    for (let step = 0; step < 120; step += 1) {
      animator.step(DT, still);
      character.applyPose(animator.pose);
      character.object.updateMatrixWorld(true);
      for (const side of ['left', 'right']) {
        const shin = character.object.getObjectByName(`player-${side}-shin`);
        if (!shin) throw new Error('No shin');
        // Behind the player is +Z.
        furthest = Math.max(furthest, shin.localToWorld(foot.set(0, -0.2, 0.08)).z);
      }
    }
    // The dog's forepaws, at the closest that it ever stands.
    const paws = VANG.radius + PLAYER_CONFIG.radius + DOG_LEGS.shoulderZ - 0.1;
    expect(furthest).toBeLessThan(paws);
    character.dispose();
  });

  it('has both hands behind the back once the fright is over, and waves with one all the same', () => {
    const animator = new PlayerAnimator();
    const run = (seconds: number): void => {
      for (let i = 0; i < seconds / DT; i += 1) animator.step(DT, still);
    };
    animator.startStartle(0.7);
    animator.startCover(3);
    run(0.6);
    expect(animator.pose.leftArmSpread).toBeGreaterThan(1.5);
    run(1);
    expect(animator.pose.leftArm).toBeLessThan(-0.4);
    expect(animator.pose.rightArm).toBeLessThan(-0.4);
    animator.startWave();
    run(0.5);
    expect(animator.pose.rightArmSpread).toBeGreaterThan(1.5);
    run(3);
    expect(Math.abs(animator.pose.leftArm)).toBeLessThan(0.05);
  });

  it('gets a patch in another place every time, up to three, until they change clothes', () => {
    const character = new PlayerCharacter();
    const places = new Set<unknown>();
    for (const patches of [1, 2, 3, 3]) {
      places.add(character.grip);
      character.tear();
      expect(character.patches).toBe(patches);
      expect(named(character.object, 'player-patch').filter(shown)).toHaveLength(patches);
    }
    expect(places.size).toBe(3);
    expect(character.shorts).toBe(PLAYER_COLORS.shorts);
    const [, other] = OUTFITS;
    character.wear(other.id);
    expect(character.patches).toBe(0);
    expect(character.shorts).toBe(other.colors.shorts);
    character.dispose();
  });
});

describe('cloth', () => {
  it('is a patch as large as it is said to be, or a scrap with a torn edge', () => {
    const patch = createPatch({ radius: 0.12, depth: 1, width: 0.1, height: 0.08 });
    const size = sizeOf(patch);
    expect(size.x).toBeGreaterThan(0.09);
    expect(size.x).toBeLessThan(0.13);
    expect(size.y).toBeGreaterThan(0.08);
    expect(size.y).toBeLessThan(0.12);
    // All of it is at the back.
    expect(patch.boundingBox?.min.z).toBeGreaterThan(0.09);

    const scrap = createScrap();
    const places = scrap.getAttribute('position');
    const hem: number[] = [];
    for (let i = places.count - 10; i < places.count; i += 1) hem.push(places.getY(i));
    expect(Math.max(...hem) - Math.min(...hem)).toBeGreaterThan(0.04);
    expect(scrap.boundingBox).toBeNull();
    expect(sizeOf(scrap).y).toBeLessThan(0.3);
  });

  it('stretches from the shorts to the teeth, however they stand to each other', () => {
    const tones = createToneRamp();
    const cloth = new StretchedCloth(tones);
    const from = new Vector3(1, 0.35, 2);
    for (const to of [new Vector3(1.4, 0.3, 2), new Vector3(1, 0.5, 1.7), new Vector3(1, 0.1, 2)]) {
      cloth.stretch(from, to, 0.3);
      const places = cloth.object.geometry.getAttribute('position');
      expect(Array.from(places.array).every(Number.isFinite)).toBe(true);
      const box = cloth.object.geometry;
      box.computeBoundingBox();
      expect(box.boundingBox?.distanceToPoint(from)).toBeLessThan(0.03);
      expect(box.boundingBox?.distanceToPoint(to)).toBeLessThan(0.03);
    }
    tones.dispose();
  });
});
