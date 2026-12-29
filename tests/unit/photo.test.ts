import { describe, expect, it } from 'vitest';
import {
  PHOTO_COUNTDOWN,
  readPhotoRequest,
  shortPose,
  Tripods,
  type CameraPose,
} from '../../shared/photo';
import { readClientMessage, readServerMessage, writeMessage } from '../../shared/protocol';
import { EXPRESSION_IDS, EXPRESSIONS } from '../../src/data/expressions';
import { PHOTO_CONFIG, PHOTO_POSES } from '../../src/data/photo';
import { LENS_HEIGHT } from '../../src/game/entities/Photo/TripodView';
import { isFramed, PICTURE_ASPECT, viewAround } from '../../src/game/photo/frame';
import { findStand } from '../../src/game/photo/findStand';
import { placeOf } from '../../src/game/photo/placeOf';
import { CollisionWorld, type Point3 } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import type { Terrain } from '../../src/game/physics/Terrain';
import { createHall, FakeWindow } from './fakeRoom';

/** At the origin, looking north, level. */
const POSE: CameraPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, view: 0.9 };
const at = (x: number, z: number, y = 0): Point3 => ({ x, y, z });

describe('what is told of a camera', () => {
  it('is read as it was written, and nothing that makes no sense is', () => {
    const set = { type: 'photo', act: 'set', pose: POSE } as const;
    const away = { type: 'photo', act: 'away', pose: null } as const;
    expect(readClientMessage(writeMessage(set))).toEqual(set);
    expect(readClientMessage(writeMessage(away))).toEqual(away);
    const told = { type: 'photographing', seat: 3, act: 'snap', pose: POSE } as const;
    expect(readServerMessage(writeMessage(told))).toEqual(told);
    expect(readServerMessage(writeMessage({ ...told, seat: -1 }))).toBeNull();

    expect(readPhotoRequest({ act: 'burn', pose: POSE })).toBeNull();
    expect(readPhotoRequest({ act: 'set' })).toBeNull();
    expect(readPhotoRequest({ act: 'snap', pose: null })).toBeNull();
    for (const wrong of [{ x: 9e9 }, { yaw: 'north' }, { pitch: 2 }, { view: 0 }, { y: null }])
      expect(readPhotoRequest({ act: 'set', pose: { ...POSE, ...wrong } })).toBeNull();
    // Whatever else is sent along goes no farther.
    expect(readPhotoRequest({ act: 'set', pose: { ...POSE, note: 'hi' }, more: 1 })).toEqual({
      act: 'set',
      pose: POSE,
    });
  });

  it('is short, and can always be read', () => {
    const long = { ...POSE, x: 12.3456789, yaw: 9 * Math.PI + 0.1 };
    const short = shortPose(long);
    expect(short.x).toBe(12.346);
    expect(Math.cos(short.yaw - long.yaw)).toBeCloseTo(1, 5);
    expect(readPhotoRequest({ act: 'set', pose: short })).not.toBeNull();
  });

  it('is one camera to a seat, which goes off once in a while and not all the time', () => {
    const tripods = new Tripods();
    expect(tripods.take(1, { act: 'set', pose: POSE }, 0)).toBe(true);
    expect(tripods.take(1, { act: 'snap', pose: POSE }, 1)).toBe(true);
    expect(tripods.take(1, { act: 'snap', pose: POSE }, 2)).toBe(false);
    expect(tripods.take(2, { act: 'snap', pose: POSE }, 2)).toBe(true);
    expect(tripods.take(1, { act: 'snap', pose: POSE }, 2 + PHOTO_COUNTDOWN)).toBe(true);
    expect(tripods.standing.map(([seat]) => seat)).toEqual([1, 2]);
    expect(tripods.take(1, { act: 'away', pose: null }, 9)).toBe(true);
    expect(tripods.take(1, { act: 'away', pose: null }, 9)).toBe(false);
    expect(tripods.forget(2)).toBe(true);
    expect(tripods.standing).toEqual([]);
    // Whoever gets that seat next has not taken a picture yet.
    expect(tripods.take(2, { act: 'snap', pose: POSE }, 3)).toBe(true);
  });
});

describe('a camera in a room', () => {
  const meet = () => {
    const made = createHall();
    const ti = new FakeWindow(made.hall).create('Tí');
    const { code } = ti.welcome;
    const na = new FakeWindow(made.hall).join(code, 'Na');
    ti.news();
    na.news();
    return { ...made, ti, na, code };
  };
  const cameras = (window: FakeWindow) =>
    window.news().filter(({ type }) => type === 'photographing');

  it('is seen by the others, and by whoever comes later', () => {
    const { hall, ti, na, code } = meet();
    ti.say({ type: 'photo', act: 'set', pose: POSE });
    expect(cameras(na)).toEqual([{ type: 'photographing', seat: 0, act: 'set', pose: POSE }]);
    expect(cameras(ti)).toEqual([]);
    ti.say({ type: 'photo', act: 'snap', pose: POSE });
    expect(cameras(na)).toMatchObject([{ act: 'snap' }]);
    const bo = new FakeWindow(hall).join(code, 'Bờm');
    // It stands there: that it has been set off is over by the time they look.
    expect(cameras(bo)).toEqual([{ type: 'photographing', seat: 0, act: 'set', pose: POSE }]);
    ti.say({ type: 'photo', act: 'away', pose: null });
    expect(cameras(na)).toEqual([{ type: 'photographing', seat: 0, act: 'away', pose: null }]);
  });

  it('goes with whoever loses their connection, and with whoever leaves', () => {
    const { ti, na, hall, code } = meet();
    ti.say({ type: 'photo', act: 'set', pose: POSE });
    na.say({ type: 'photo', act: 'set', pose: POSE });
    na.news();
    ti.vanish();
    expect(cameras(na)).toEqual([{ type: 'photographing', seat: 0, act: 'away', pose: null }]);
    na.say({ type: 'leave' });
    const bo = new FakeWindow(hall).join(code, 'Bờm');
    expect(cameras(bo)).toEqual([]);
  });
});

describe('what is on a picture', () => {
  it('is what the lens looks at, and not who is behind it, beside it or far off', () => {
    const head = PHOTO_CONFIG.lens;
    expect(isFramed(POSE, at(0, -3, head))).toBe(true);
    expect(isFramed(POSE, at(0, 3, head))).toBe(false);
    expect(isFramed(POSE, at(0, -0.2, head))).toBe(false);
    expect(isFramed(POSE, at(0, -PHOTO_CONFIG.seen - 1, head))).toBe(false);
    const edge = 3 * Math.tan(POSE.view / 2);
    expect(isFramed(POSE, at(edge * PICTURE_ASPECT - 0.01, -3, head))).toBe(true);
    expect(isFramed(POSE, at(edge * PICTURE_ASPECT + 0.01, -3, head))).toBe(false);
    expect(isFramed(POSE, at(edge * PICTURE_ASPECT + 0.01, -3, head), 1.2)).toBe(true);
    expect(isFramed(POSE, at(0, -3, head + edge + 0.01))).toBe(false);
    // Tilted up, what was above the picture is on it.
    expect(isFramed({ ...POSE, pitch: 0.3 }, at(0, -3, head + edge + 0.01))).toBe(true);
    // To the east of one that looks east.
    expect(isFramed({ ...POSE, yaw: -Math.PI / 2 }, at(3, 0, head))).toBe(true);
  });

  it('fits into every window, with some room around', () => {
    for (const aspect of [0.46, 1, 1.78, 2.2]) {
      const [high, wide] = [Math.tan(viewAround(0.9, aspect) / 2), Math.tan(0.45)];
      expect(high).toBeGreaterThan(wide);
      expect(high * aspect).toBeGreaterThan(wide * PICTURE_ASPECT);
    }
  });

  it('is taken from where the lens of the model is', () => {
    expect(LENS_HEIGHT).toBeCloseTo(PHOTO_CONFIG.lens, 1);
  });

  it('shows eyes that are open: whoever beams does not blink', () => {
    expect(EXPRESSIONS.beaming.steady).toBe(true);
    expect(EXPRESSION_IDS.indexOf('beaming')).toBe(EXPRESSION_IDS.length - 1);
    for (const { lead } of PHOTO_POSES) expect(lead).toBeLessThan(PHOTO_COUNTDOWN);
  });

  it('has the name of the place that it was taken at, or of the nearest', () => {
    const places = [
      { id: 'village-gate', x: 0, z: 0, radius: 6 },
      { id: 'market', x: 30, z: 0, radius: 9 },
    ] as const;
    expect(placeOf(places, { x: 2, z: 1 })).toBe('village-gate');
    expect(placeOf(places, { x: 18, z: 0 })).toBe('market');
    expect(placeOf(places, { x: 0, z: 90 })).toBeNull();
  });
});

const BOUNDS = { minX: -40, maxX: 40, minZ: -40, maxZ: 40 };
const wall = (x: number, z: number, halfX: number, halfZ: number): Solid => ({
  ...{ kind: 'box', x, z, halfX, halfZ, yaw: 0, minY: 0, maxY: 3 },
});

describe('where a camera is put up', () => {
  const stand = (solids: readonly Solid[] = [], terrain?: Terrain, people: Point3[] = []) =>
    findStand(new CollisionWorld(solids, BOUNDS, terrain), at(0, 0), 0, undefined, people);

  it('is right before the player, who steps back from it', () => {
    const found = stand();
    if (!found) throw new Error('Nowhere');
    const { reach, distances } = PHOTO_CONFIG.stand;
    expect(found.x).toBeCloseTo(0);
    expect(found.z).toBeCloseTo(-reach);
    expect(found.place.z - found.z).toBeCloseTo(distances[0]);
    // It looks back at them, and has them in the picture.
    expect(isFramed({ ...found, view: 0.9 }, at(found.place.x, found.place.z, 1))).toBe(true);
  });

  it('is nearer where a wall is behind the player, and never with one between', () => {
    const { distances, room } = PHOTO_CONFIG.stand;
    for (const solids of [
      [wall(0, 1.9, 9, 0.1)],
      [wall(0, -1.2, 9, 0.1)],
      [wall(0, 1.9, 9, 0.1), wall(0, -1.9, 9, 0.1)],
      [wall(1, 0, 0.1, 9), wall(-1, 0, 0.1, 9)],
    ]) {
      const found = stand(solids);
      if (!found) throw new Error('Nowhere');
      const world = new CollisionWorld(solids, BOUNDS);
      const { x, z, place } = found;
      expect(world.isCircleFree(x, z, room, 0.3, 1.5)).toBe(true);
      expect(world.isSegmentClear(x, z, place.x, place.z, 0.1, 0.3, 1.5)).toBe(true);
      const away = Math.hypot(place.x - x, place.z - z);
      expect(away).toBeGreaterThanOrEqual(Math.min(...distances) - 1e-6);
    }
  });

  it('is nowhere in a closet, and neither in the water nor on the other side of a door', () => {
    const closet = [
      wall(0, 1, 1, 0.1),
      wall(0, -1, 1, 0.1),
      wall(1, 0, 0.1, 1),
      wall(-1, 0, 0.1, 1),
    ];
    expect(stand(closet)).toBeNull();
    const shore: Terrain = {
      heightAt: (_, z) => (z < -0.5 ? -1 : 0),
      waterAt: (_, z) => (z < -0.5 ? -0.05 : null),
    };
    const dry = stand([], shore);
    expect(dry?.z).toBeGreaterThan(-0.5);
    expect(dry?.place.z).toBeGreaterThan(-0.5);
    const isIn = ({ z }: Point3): boolean => z > -0.5;
    const inside = findStand(new CollisionWorld([], BOUNDS), at(0, 0), 0, isIn);
    expect(inside?.z).toBeGreaterThan(-0.5);
    expect(inside?.place.z).toBeGreaterThan(-0.5);
  });

  it('is not where somebody has their back right before the lens', () => {
    const alone = stand();
    const crowded = stand([], undefined, [at(0.2, 0.6), at(-0.2, 1)]);
    if (!alone || !crowded) throw new Error('Nowhere');
    expect(Math.hypot(crowded.x - alone.x, crowded.z - alone.z)).toBeGreaterThan(0.3);
  });
});
