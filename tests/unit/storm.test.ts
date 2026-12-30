import { LineSegments, PerspectiveCamera } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { STORM_CONFIG } from '../../src/data/storm';
import { SkyKites } from '../../src/game/entities/Pastimes/SkyKites';
import { StormGesture } from '../../src/game/entities/Player/StormGesture';
import { createPose } from '../../src/game/entities/Player/PlayerAnimator';
import { RAIN_GRID, RainGround } from '../../src/game/entities/Weather/RainGround';
import { isCovered } from '../../src/game/navigation/Shelters';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { CylinderSolid, Solid } from '../../src/game/physics/Solid';
import { clapOf, Storm, strikesOf, type Clap } from '../../src/game/systems/Storm';

const DT = 1 / 60;
const LIMITS = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };

/** A storm from its beginning to its end: what there was of everything, second by second. */
function whole(seed: number) {
  const [flashes, claps]: [number[], Clap[]] = [[], []];
  const storm = new Storm({
    onFlash: ({ at }) => flashes.push(at),
    onThunder: (_, clap) => claps.push(clap),
  });
  storm.begin(seed);
  const seconds: { gloom: number; rain: number; rainbow: number; drives: boolean }[] = [];
  let brightest = 0;
  for (let step = 0; storm.on; step += 1) {
    if (step % 60 === 0) {
      const { gloom, rain, rainbow, drives } = storm;
      seconds.push({ gloom, rain, rainbow, drives });
    }
    brightest = Math.max(brightest, storm.flash);
    storm.step(DT);
  }
  return { storm, seconds, flashes, claps, brightest };
}

describe('a thunderstorm', () => {
  it('darkens the sky, thunders, drives people in, pours, and leaves a rainbow, in that order', () => {
    const { storm, seconds, flashes } = whole(7);
    const first = (so: (second: (typeof seconds)[number]) => boolean): number =>
      seconds.findIndex(so);
    const dark = first(({ gloom }) => gloom > 0.2);
    const driven = first(({ drives }) => drives);
    const falls = first(({ rain }) => rain > 0);
    const bow = first(({ rainbow }) => rainbow > 0);
    expect(dark).toBeGreaterThan(0);
    expect(flashes[0]).toBeLessThan(driven);
    expect(dark).toBeLessThanOrEqual(driven);
    // They have a few seconds to get anywhere before it comes down.
    expect(falls - driven).toBeGreaterThanOrEqual(8);
    expect(bow).toBeGreaterThan(seconds.findLastIndex(({ rain }) => rain === 1));
    // Nobody comes out before the last drop has fallen.
    for (const { rain, drives } of seconds) if (rain > 0) expect(drives).toBe(true);
    expect(seconds.length).toBeCloseTo(STORM_CONFIG.over, -1);
    expect([storm.on, storm.gloom, storm.rain, storm.flash, storm.drives]).toEqual([
      ...[false, 0, 0, 0],
      false,
    ]);
  });

  it('is the same for the same seed, from whatever moment on one gets to it', () => {
    expect(strikesOf(12)).toEqual(strikesOf(12));
    expect(strikesOf(12)).not.toEqual(strikesOf(13));
    const [one, late] = [new Storm(), new Storm()];
    one.begin(12);
    for (let step = 0; step < 60 * 30; step += 1) one.step(DT);
    late.begin(12, 30);
    expect(late.rain).toBeCloseTo(one.rain, 3);
    expect(late.gloom).toBeCloseTo(one.gloom, 3);
  });

  it('is heard after it is seen, the later the farther off, and is close by when it pours', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const strikes = strikesOf(seed);
      expect(strikes.length).toBeGreaterThan(5);
      strikes.forEach((strike, index) => {
        expect(strike.heard).toBeGreaterThan(strike.at);
        // Never a flicker: seconds lie between one flash and the next.
        const next = strikes[index + 1];
        if (next) expect(next.at - strike.at).toBeGreaterThan(4);
        if (clapOf(strike) === 'near') {
          expect(strike.at).toBeGreaterThan(STORM_CONFIG.people.runs);
          expect(strike.heard - strike.at).toBeLessThan(2);
        }
      });
      expect(strikes.some((strike) => clapOf(strike) === 'near')).toBe(true);
      expect(strikes.some((strike) => clapOf(strike) === 'far')).toBe(true);
    }
    const { flashes, claps, brightest } = whole(3);
    expect(claps).toHaveLength(flashes.length);
    expect(brightest).toBeLessThanOrEqual(1);
  });
});

describe('a roof in the rain', () => {
  const roof: Solid = {
    ...{ kind: 'box', x: 6, z: 6, halfX: 2, halfZ: 2, yaw: 0, minY: 2.6, maxY: 3 },
  };

  it('keeps it off whoever stands under it, and it falls on the tiles', () => {
    const world = new CollisionWorld([roof], LIMITS);
    expect([isCovered(world, 6, 6), isCovered(world, 10, 6)]).toEqual([true, false]);
    expect([world.skyHeight(6, 6), world.skyHeight(10, 6)]).toEqual([3, 0]);
  });

  it('is not what somebody has for a head', () => {
    const world = new CollisionWorld([], LIMITS);
    const body: CylinderSolid = { kind: 'cylinder', x: 0, z: 0, radius: 0.3, minY: 0, maxY: 2.4 };
    world.addMover(body, { minX: -1, maxX: 1, minZ: -1, maxZ: 1 });
    expect(world.skyHeight(0, 0)).toBe(0);
    expect(isCovered(world, 0, 0, 2.45)).toBe(false);
  });

  it('is known round the player a little at a time, and wherever they go', () => {
    const heightAt = vi.fn((x: number, z: number) => (x > 4 && x < 8 && z > 4 && z < 8 ? 3 : 0));
    const ground = new RainGround(heightAt);
    ground.tend(6, 6, 100);
    expect(heightAt.mock.calls.length).toBeLessThanOrEqual(100);
    for (let step = 0; step < 60; step += 1) ground.tend(6, 6);
    expect([ground.at(6, 6), ground.at(1, 1)]).toEqual([3, 0]);
    const { calls } = heightAt.mock;
    const looked = calls.length;
    ground.tend(6, 6);
    // Nothing is looked at twice.
    expect(calls.length).toBe(looked);
    const { cells, size } = RAIN_GRID;
    expect(ground.at(6 + cells * size, 6)).toBeNull();
    for (let step = 0; step < 60; step += 1) ground.tend(40, 6);
    expect(ground.at(40, 6)).toBe(0);
    ground.dispose();
  });
});

describe('the player in a storm', () => {
  const weather = { wet: false, dry: false, fright: 0 };
  const stand = { horizontalSpeed: 0, grounded: true } as const;
  /** How high the arms are after so long; more than 2 is over the head. */
  const arms = (motion: Parameters<StormGesture['step']>[1], seconds = 2): number => {
    const gesture = new StormGesture();
    const pose = createPose();
    for (let time = 0; time < seconds; time += DT) gesture.step(DT, motion);
    gesture.pose(pose);
    return Math.max(pose.leftArm, pose.rightArm);
  };

  it('holds a hand over their head in the rain, and hugs themselves under a roof', () => {
    const fair = arms({ ...stand, weather: null });
    expect(arms({ ...stand, weather: { ...weather, wet: true } })).toBeGreaterThan(2);
    const waits = arms({ ...stand, weather: { ...weather, dry: true } }, 6);
    expect(waits).toBeGreaterThan(fair + 0.4);
  });

  it('starts at a clap, and does nothing of it with their hands full', () => {
    const scared = { ...weather, fright: 1 };
    expect(arms({ ...stand, weather: scared }, 0.1)).toBeGreaterThan(1.5);
    const wet = { ...weather, wet: true };
    expect(arms({ ...stand, riding: true, weather: wet })).toBeLessThan(0.5);
  });
});

describe('the kites over the fields', () => {
  it('are pulled in before it pours, and let out again after it', () => {
    const hush = { storm: false };
    const kites = new SkyKites([{ x: 0, z: 0 }], hush);
    const camera = new PerspectiveCamera(70, 1, 0.1, 400);
    camera.position.set(0, 30, 60);
    camera.lookAt(0, 20, 0);
    camera.updateMatrixWorld();
    let time = 0;
    const pass = (seconds: number): number => {
      for (const until = time + seconds; time < until; time += 0.1) kites.update(time, camera);
      const lines = kites.object.children.find((child) => child instanceof LineSegments);
      const { geometry } = lines as LineSegments;
      const corners = geometry.getAttribute('position');
      let highest = 0;
      for (let at = 0; at < geometry.drawRange.count; at += 1)
        highest = Math.max(highest, corners.getY(at));
      return highest;
    };
    const up = pass(20);
    expect(up).toBeGreaterThan(12);
    hush.storm = true;
    expect(pass(9)).toBeLessThan(5);
    hush.storm = false;
    expect(pass(30)).toBeGreaterThan(up - 6);
  });
});
