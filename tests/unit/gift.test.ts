import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FEAST_BEAT, FEAST_MUSIC, GIFT_CONFIG, GIFTS } from '../../src/data/feast';
import { ISLET } from '../../src/game/world/countryside/isletLayout';
import { unpackAdpcm } from '../../src/game/audio/adpcm';
import { FEAST_TUNE, RECORDINGS } from '../../src/game/audio/recordings';
import { hasHandFor } from '../../src/game/entities/Pastimes/GiftView';
import { createPose, PlayerAnimator } from '../../src/game/entities/Player/PlayerAnimator';
import { Folk } from '../../src/game/entities/Folk/Folk';
import { createFolkPose, poseFolk } from '../../src/game/entities/Folk/folkPoses';
import { Feast } from '../../src/game/pastimes/Feast';
import { GiftGiving } from '../../src/game/pastimes/GiftGiving';
import type { PastimeEvent, Performer } from '../../src/game/pastimes/Pastime';
import { PastimeSystem } from '../../src/game/systems/PastimeSystem';
import { GIFT_HANDLE, giftParts } from '../../src/game/world/kit/gifts';
import { ALTAR_TABLE, FEAST_ALTAR } from '../../src/game/world/islet/feastPlan';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { mergeColoredParts } from '../../src/utils/mergeColoredParts';

const DT = 1 / 60;
const STILL = { moveX: 0, moveY: 0, cameraYaw: 0 };
const { gifts, feast } = NEIGHBORHOOD_PASTIMES;
const altar = gifts.altar;
if (!altar) throw new Error('No altar at the feast');

class Guest implements Performer {
  readonly position = new Vector3();
  facing = 0;
  horizontalSpeed = 0;
  face(facing: number): void {
    this.facing = facing;
  }
  carry(position: Vector3, _velocity: Vector3, facing: number): void {
    this.placeAt(position, facing);
  }
  placeAt(position: Vector3, facing: number): void {
    this.position.copy(position);
    this.facing = facing;
  }
}

const visit = () => {
  const events: PastimeEvent[] = [];
  const giving = new GiftGiving(gifts, (event) => events.push(event));
  const system = new PastimeSystem([giving]);
  const guest = new Guest();
  const wait = (seconds: number, moveY = 0): void => {
    for (let step = 0; step < seconds / DT; step += 1)
      system.update(DT, guest, { ...STILL, moveY });
  };
  const goTo = ({ x, z }: { readonly x: number; readonly z: number }): void => {
    guest.position.set(x, 0, z);
    system.look(guest.position, false);
  };
  const press = (): void => {
    system.interact(guest);
    system.look(guest.position, false);
  };
  const [stall] = gifts.stalls;
  if (!stall) throw new Error('No stall');
  return { events, giving, system, guest, wait, goTo, press, stall };
};
/** All of it, from raising the basket to the last bow. */
const RITE = GIFT_CONFIG.raise + GIFT_CONFIG.place + GIFT_CONFIG.bow * GIFT_CONFIG.bows + 0.2;

describe('a gift for the feast', () => {
  it('is taken from a stall, and swapped there for as long as one likes', () => {
    const { events, giving, system, goTo, press, stall } = visit();
    goTo({ x: stall.x, z: stall.z + 4 });
    expect(system.action).toBeNull();
    goTo(stall);
    expect([system.action, giving.attended]).toEqual(['gift', false]);
    const seen = GIFTS.map(() => {
      press();
      return giving.carried;
    });
    expect(seen).toEqual([...GIFTS]);
    expect(system.action).toBe('swap');
    press();
    expect([giving.carried, events.length]).toEqual([GIFTS[0], GIFTS.length + 1]);
    // Their hands are free for everything else, and they are told where it goes.
    expect([system.active, system.carries, system.view?.line]).toEqual([false, null, GIFTS[0]]);
    // Whoever comes by bicycle is handed one up to the saddle, but gets off before the altar.
    expect(giving.distanceFrom({ ...stall, y: 0 }, true)).toBeLessThan(GIFT_CONFIG.stall);
    expect(giving.distanceFrom({ x: altar.x, y: 0, z: altar.z }, false)).toBe(0);
    expect(giving.distanceFrom({ x: altar.x, y: 0, z: altar.z }, true)).toBe(Infinity);
  });

  it('goes onto the altar with three bows, and the family says thank you', () => {
    const { events, giving, system, guest, wait, goTo, press, stall } = visit();
    goTo(altar);
    // With empty hands there is nothing to put there.
    expect(system.action).toBeNull();
    goTo(stall);
    press();
    goTo(altar);
    expect(system.action).toBe('present');
    press();
    expect([system.active, system.carries, giving.phase]).toEqual([true, 'offering', 'raising']);
    let [highest, bows, before] = [0, 0, 0];
    for (let step = 0; step < RITE / DT; step += 1) {
      wait(DT / 2);
      if (giving.phase === 'raising') highest = Math.max(highest, giving.gesture);
      if (giving.phase === 'bowing') {
        if (before < 0.9 && giving.gesture >= 0.9) bows += 1;
        before = giving.gesture;
      }
    }
    expect(highest).toBeGreaterThan(0.95);
    expect(bows).toBe(GIFT_CONFIG.bows);
    expect(events).toEqual(['take', 'raise', 'offer', 'done']);
    expect([giving.carried, giving.has('sweets'), giving.given]).toEqual([null, true, true]);
    expect([system.active, system.view?.line]).toEqual([false, 'thanks']);
    expect(guest.position.y).toBeCloseTo(ISLET.height);
    wait(GIFT_CONFIG.thanks + 0.1);
    expect(system.view).toBeNull();
    // The next one is another one.
    goTo(stall);
    press();
    expect(giving.carried).toBe('fruit');
  });

  it('is never lost: neither by walking off with it nor by being put elsewhere', () => {
    const { events, giving, system, wait, goTo, press, stall } = visit();
    goTo(stall);
    press();
    goTo(altar);
    press();
    wait(0.5);
    wait(0.4, 1);
    expect([system.active, giving.carried, giving.given]).toEqual([false, 'sweets', false]);
    goTo(altar);
    press();
    wait(0.5);
    system.reset();
    expect([system.active, giving.carried]).toEqual([false, 'sweets']);
    expect(events).not.toContain('offer');
    // Once it is on the table it counts, however soon somebody goes to eat.
    goTo(altar);
    press();
    wait(GIFT_CONFIG.raise + GIFT_CONFIG.place + 0.1);
    wait(0.4, 1);
    expect([giving.given, events.includes('done')]).toEqual([true, true]);
  });

  it('is there to be seen on the table, clear of its edge and of the other baskets', () => {
    const spots = GIFTS.map((gift) => altar.spots[gift]);
    for (const { x, y, z } of spots) {
      expect(y).toBeCloseTo(ISLET.height + ALTAR_TABLE.height);
      expect(Math.abs(x - FEAST_ALTAR.x)).toBeLessThan(ALTAR_TABLE.width / 2 - 0.2);
      expect(Math.abs(z - FEAST_ALTAR.z)).toBeLessThan(ALTAR_TABLE.depth / 2 - 0.15);
    }
    for (const gift of GIFTS) {
      const geometry = mergeColoredParts(giftParts(gift));
      geometry.computeBoundingBox();
      const box = geometry.boundingBox;
      if (!box) throw new Error('No basket');
      expect(box.min.y).toBeGreaterThan(-0.01);
      expect(box.max.y).toBeLessThan(GIFT_HANDLE + 0.03);
      expect(box.max.x - box.min.x).toBeLessThan(0.46);
      expect(geometry.getAttribute('position').count / 3).toBeLessThan(2600);
    }
  });

  it('is greeted at the table one way or another', () => {
    let guest: 'welcome' | 'laden' | 'empty-handed' = 'empty-handed';
    const meal = new Feast(
      feast,
      () => undefined,
      () => guest,
    );
    expect(meal.line).toBe('empty-handed');
    guest = 'laden';
    expect(meal.line).toBe('laden');
    guest = 'welcome';
    expect(meal.line).toBe('welcome');
  });
});

describe('carrying it', () => {
  it('takes the left arm and leaves the legs and the right arm to themselves', () => {
    const [free, laden] = [new PlayerAnimator(), new PlayerAnimator()];
    let least = Infinity;
    for (let step = 0; step < 120; step += 1) {
      const motion = { horizontalSpeed: 3, grounded: true };
      free.step(DT, motion);
      laden.step(DT, { ...motion, laden: true });
      if (step > 40) least = Math.min(least, laden.pose.leftElbow);
    }
    expect(least).toBeGreaterThan(1);
    expect(laden.pose.leftLeg).toBeCloseTo(free.pose.leftLeg);
    expect(laden.pose.rightArm).toBeCloseTo(free.pose.rightArm);
    expect(Object.keys(laden.pose)).toEqual(Object.keys(createPose()));
  });

  it('is put down by whoever needs both hands', () => {
    for (const posture of [null, 'perched', 'pillion'] as const)
      expect(hasHandFor(posture), String(posture)).toBe(true);
    for (const posture of ['angling', 'dining', 'paddling', 'praying', 'kneeling'] as const)
      expect(hasHandFor(posture), posture).toBe(false);
  });
});

describe('the band at the feast', () => {
  const { rate, samples } = unpackAdpcm(
    new Uint8Array(readFileSync(`public/assets/audio/${FEAST_TUNE}.wav`)).buffer,
  );
  const loudness = (from: number, to: number): number => {
    const part = samples.subarray(Math.round(from * rate), Math.round(to * rate));
    return Math.sqrt(part.reduce((sum, sample) => sum + sample * sample, 0) / part.length);
  };

  it('plays whole bars, so that it goes round in time', () => {
    const length = (FEAST_MUSIC.bars * 4) / FEAST_BEAT;
    expect(samples.length / rate).toBeCloseTo(length, 3);
    expect(readFileSync(`public/assets/audio/${FEAST_TUNE}.wav`).byteLength).toBeLessThan(360_000);
    const peak = samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
    expect(peak).toBeLessThan(0.95);
    expect(RECORDINGS[FEAST_TUNE]).toBeLessThanOrEqual(0.8);
  });

  it('has a beat: every beat is louder than what comes between', () => {
    const beat = 1 / FEAST_BEAT;
    let [on, off] = [0, 0];
    for (let index = 0; index < (FEAST_MUSIC.bars - 1) * 4; index += 1) {
      const at = index * beat;
      on += loudness(at, at + beat / 4);
      off += loudness(at + beat / 2, at + (beat * 3) / 4);
      // And no hole in it anywhere.
      expect(loudness(at, at + beat), `beat ${String(index)}`).toBeGreaterThan(0.08);
    }
    expect(on / off).toBeGreaterThan(1.3);
  });

  it('has everybody dance in step, whenever they began', () => {
    const dancers = [0.1, 0.7].map(
      (chance) =>
        new Folk(
          { task: 'dance', x: 0, z: 0, yaw: 0, seed: 3 },
          () => chance,
          () => 0,
        ),
    );
    const [one, two] = [createFolkPose(), createFolkPose()];
    const [first, second] = dancers;
    if (!first || !second) throw new Error('Nobody dances');
    const twists: number[] = [];
    for (let half = 0; half < 16; half += 1) {
      const time = (half * 0.5 + 0.25) / FEAST_BEAT;
      poseFolk(first, one, time);
      poseFolk(second, two, time);
      expect(one.twist).toBeCloseTo(two.twist);
      twists.push(one.twist);
    }
    expect(Math.max(...twists)).toBeGreaterThan(0.4);
    expect(Math.min(...twists)).toBeLessThan(-0.4);
  });
});
