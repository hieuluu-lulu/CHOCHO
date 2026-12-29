import { Layers } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { PHOTO_COUNTDOWN } from '../../shared/photo';
import { PHOTO_CONFIG } from '../../src/data/photo';
import { NEIGHBORHOOD_BICYCLE } from '../../src/game/world/neighborhood/neighborhoodPlay';
import { playAlone, type Alone } from './playAlone';

vi.setConfig({ testTimeout: 180_000 });

const DT = 1 / 60;
const PHOTO = { photoPressed: true };
const PRESS = { interactPressed: true };
const phase = ({ ask }: Alone): unknown => ask('photo.phase');

/** Puts the camera up, and waits until it is looked through. */
function setUp(game: Alone): void {
  game.run(DT, PHOTO);
  game.until('it is looked through', () => phase(game) === 'framing', 9);
}

/** How often something has been heard. */
const heard = ({ sounds }: Alone, cue: string): number =>
  sounds.filter((sound) => sound.cue === cue).length;

describe('chụp hình chung, on foot in the village', () => {
  it('puts the camera up, counts, takes one picture, and folds it again', () => {
    const game = playAlone({ x: 0, z: 6 });
    const { scene, ask, read, run, until, hud } = game;
    run(0.5);
    run(DT, PHOTO);
    expect(hud().photo).toMatchObject({ kind: 'mine', phase: 'setting' });
    // They have stepped back from it, and look into the lens.
    until('it is looked through', () => phase(game) === 'framing', 9);
    const away = (): number => Math.hypot(read('x') - read('photo.x'), read('z') - read('photo.z'));
    expect(away()).toBeGreaterThan(PHOTO_CONFIG.stand.distances[0] - 0.3);
    run(0.6);
    expect(read('photo.heads')).toBeGreaterThan(0);

    run(DT, PRESS);
    expect(hud().photo).toMatchObject({ kind: 'mine', phase: 'counting', count: PHOTO_COUNTDOWN });
    run(1.5);
    expect(hud().photo).toMatchObject({ count: 3 });
    // Nobody has pressed anything: they think of something by themselves, and beam.
    until('a pose', () => ask('emoting') === true, 2.4);
    scene.interpolate(1);
    expect(ask('face')).toBe('beaming');
    expect(scene.expose(1)).toBeNull();
    until('it is taken', () => phase(game) === 'laughing', 4);
    expect(heard(game, 'shutter')).toBe(1);
    expect(heard(game, 'tick')).toBeGreaterThanOrEqual(PHOTO_COUNTDOWN);
    const facts = scene.expose(1);
    expect(facts).toMatchObject({ by: null, place: 'village-gate' });
    // Whoever draws it now sees no names and no golden rings; the player does again after that.
    const hints = new Layers();
    hints.set(2);
    expect(scene.camera.layers.test(hints)).toBe(false);
    scene.interpolate(1);
    expect(scene.camera.layers.test(hints)).toBe(true);
    // One picture, and not one in every frame.
    expect(scene.expose(1)).toBeNull();

    until('the laugh is over', () => phase(game) === 'framing', 4);
    run(DT, { throwPressed: true });
    until('it is folded', () => phase(game) === '', 6);
    expect(hud().photo).toBeNull();
    until('nothing is left of it', () => read('photo.cameras') === 0, 3);
    // And the sandals are still on: that key was for the camera.
    expect(hud().sandals).toBe(2);
    scene.dispose();
  });

  it('is a lesson learned with somebody else on it, and not alone', () => {
    const missions = (game: Alone): boolean => game.progress.isDone('group-photo');
    // Behind the beach nobody is about; at the market there always is somebody.
    const shoot = (x: number, z: number, yaw: number): boolean[] => {
      const game = playAlone({ x, z, yaw });
      game.run(0.5);
      setUp(game);
      game.run(0.4);
      const heads = game.read('photo.heads');
      game.run(DT, PRESS);
      game.until('it is taken', () => phase(game) === 'laughing', 6);
      game.scene.dispose();
      return [heads > 1, missions(game)];
    };
    expect(shoot(283, 0, Math.PI / 2)).toEqual([false, false]);
    expect(shoot(63, -8, 0.6)[1]).toBe(true);
  });

  it('turns and zooms the lens, while the player walks about before it', () => {
    const game = playAlone({ x: 0, z: 6 });
    const { run, read, hud, scene } = game;
    run(0.5);
    setUp(game);
    const zoomOf = (): unknown => {
      const { photo } = hud();
      return photo?.kind === 'mine' ? photo.zoom : null;
    };
    const before = zoomOf();
    run(DT, { resetPressed: true });
    expect(zoomOf()).toBe(Number(before) + 1);
    run(DT, { skipPressed: true });
    run(DT, { skipPressed: true });
    run(DT, { skipPressed: true });
    expect(zoomOf()).toBe(0);
    const [x, z] = [read('x'), read('z')];
    // Shift and the keys turn the camera, not the player.
    run(0.5, { moveX: 1, sprint: true });
    expect(Math.hypot(read('x') - x, read('z') - z)).toBeLessThan(0.1);
    run(0.6, { moveX: 1 });
    expect(Math.hypot(read('x') - x, read('z') - z)).toBeGreaterThan(0.5);
    expect(phase(game)).toBe('framing');
    scene.dispose();
  });

  it('is put away when the player goes off, and gone when they are somewhere else', () => {
    const game = playAlone({ x: 0, z: 6 });
    const { run, until, hud, scene, read } = game;
    run(0.5);
    setUp(game);
    until('too far', () => phase(game) === '', 12, { moveY: 1 });
    expect(hud().photo).toBeNull();
    until('nothing is left', () => read('photo.cameras') === 0, 3);
    setUp(game);
    scene.respawnPlayer();
    run(DT);
    expect(phase(game)).toBe('');
    expect(read('photo.cameras')).toBe(0);
    scene.dispose();
  });
});

describe('when there is no picture to be taken', () => {
  it('says so to whoever sits on a bicycle', () => {
    const game = playAlone({ x: NEIGHBORHOOD_BICYCLE.x - 0.7, z: NEIGHBORHOOD_BICYCLE.z });
    const { run, hud, scene, ask, read } = game;
    run(0.4);
    run(DT, PRESS);
    run(0.3);
    expect(ask('riding')).toBe(true);
    run(DT, PHOTO);
    expect(hud().photo).toEqual({ kind: 'refused', why: 'riding' });
    expect(read('photo.cameras')).toBe(0);
    run(PHOTO_CONFIG.refusal + 0.1);
    expect(hud().photo).toBeNull();
    scene.dispose();
  });

  it('is put away by a storm, and not taken out again in one', () => {
    const game = playAlone({ x: 0, z: 6 });
    const { run, until, hud, scene } = game;
    run(1);
    setUp(game);
    until('room for a storm', () => scene.bring('shower'), 30);
    until('it is put away', () => phase(game) === '', 12);
    expect(hud().photo).toEqual({ kind: 'refused', why: 'storm' });
    run(PHOTO_CONFIG.refusal + 0.1);
    run(DT, PHOTO);
    expect(hud().photo).toEqual({ kind: 'refused', why: 'storm' });
    scene.dispose();
  });

  it('is put away when a dog gives chase', () => {
    // Before Vàng's gate, whom nobody has to provoke.
    const game = playAlone({ x: -4.2, z: -13.6 });
    const { run, until, hud, scene, ask } = game;
    run(DT, PHOTO);
    expect(phase(game)).not.toBe('');
    until('the chase', () => ask('encounter') === 'escape', 25);
    run(2 * DT);
    expect(phase(game)).toBe('');
    expect(hud().photo).toEqual({ kind: 'refused', why: 'chase' });
    scene.dispose();
  });
});
