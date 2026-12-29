import { describe, expect, it, vi } from 'vitest';
import { twoWindows, type GameWindow } from './twoWindows';

vi.setConfig({ testTimeout: 180_000 });

const PLACE = { spawn: { x: 0, y: 0, z: 6, yaw: 0 } } as const;
const phase = ({ scene }: GameWindow): unknown => scene.debugInfo()['photo.phase'];
const face = ({ scene }: GameWindow): unknown => scene.debugInfo().face;
const emotes = ({ scene }: GameWindow): unknown => scene.debugInfo().emoting;

describe('chụp hình chung, in two windows', () => {
  it('is seen, counted and taken in both of them at once', async () => {
    const { ti, na, run, step, until, dispose } = await twoWindows(PLACE);
    run(0.5);
    step({ photoPressed: true });
    until('it stands there for the friend', () => na.read('photo.cameras') === 1, 4);
    until('it is looked through', () => phase(ti) === 'framing', 9);
    run(0.5);
    expect(na.hud().photo).toMatchObject({ kind: 'friend', by: 'Tí', count: null });
    // Na goes and stands beside Tí, who is before the lens.
    const beside = (): { x: number; z: number } => ({ x: ti.read('x') + 0.8, z: ti.read('z') });
    until(
      'Na is there',
      () => na.distanceTo(beside().x, beside().z) < 0.2,
      8,
      {},
      () => na.towards(beside().x, beside().z),
    );
    run(0.4);
    expect(na.hud().photo).toMatchObject({ kind: 'friend', framed: true });
    expect(ti.read('photo.heads')).toBeGreaterThanOrEqual(2);

    step({ interactPressed: true });
    run(0.3);
    expect(na.hud().photo).toMatchObject({ kind: 'friend', by: 'Tí', count: 4, framed: true });
    // Neither of them presses anything, and both of them pose and beam.
    until('Na poses', () => emotes(na) === true, 3.5);
    expect(face(na)).toBe('beaming');
    const facts = { ti: ti.scene.expose(1), na: na.scene.expose(1) };
    expect(facts).toEqual({ ti: null, na: null });
    const taken: Record<string, unknown> = {};
    until(
      'it is taken in both',
      () => {
        taken.ti ??= ti.scene.expose(1) ?? undefined;
        taken.na ??= na.scene.expose(1) ?? undefined;
        return taken.ti !== undefined && taken.na !== undefined;
      },
      3,
    );
    // These windows have not been told what their own player is called.
    expect(taken.ti).toMatchObject({ by: null, place: 'village-gate', names: ['Na'] });
    expect(taken.na).toMatchObject({ by: 'Tí', place: 'village-gate', names: ['Tí'] });
    // It is Tí's lesson: Tí has asked somebody to be on it.
    expect([ti, na].map(({ progress }) => progress.isDone('group-photo'))).toEqual([true, false]);

    until('the laugh is over', () => phase(ti) === 'framing', 4);
    step({ throwPressed: true });
    until('it is gone for both', () => na.read('photo.cameras') === 0, 8);
    expect(na.hud().photo).toBeNull();
    dispose();
  });

  it('is not the picture of whoever is not on it, and goes with whoever leaves', async () => {
    const { ti, na, run, step, until, dispose } = await twoWindows(PLACE);
    run(0.5);
    // Na runs off, behind where the camera is going to be.
    until(
      'Na is away',
      () => na.distanceTo(0, -4) < 1,
      12,
      {},
      () => na.towards(0, -4),
    );
    step({ photoPressed: true });
    until('it is looked through', () => phase(ti) === 'framing', 9);
    step({ interactPressed: true });
    until('it is taken', () => phase(ti) === 'laughing', 6);
    run(0.2);
    expect(ti.scene.expose(1)).toMatchObject({ by: null });
    expect(na.scene.expose(1)).toBeNull();
    expect(na.read('photo.cameras')).toBe(1);
    ti.room.leave();
    until('it is gone', () => na.read('photo.cameras') === 0, 4);
    dispose();
  });
});
