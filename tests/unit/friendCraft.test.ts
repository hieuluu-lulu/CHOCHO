// @vitest-environment jsdom
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createMotion, readMotion, writeMotion } from '../../shared/motion';
import { CRAFTED_KINDS, craftCode, craftOf, LANTERN_STEPS } from '../../src/data/fair';
import { FriendCraft } from '../../src/game/entities/Friend/FriendCraft';
import { createPose } from '../../src/game/entities/Player/PlayerAnimator';

const DT = 1 / 60;
const FEET = new Vector3(3, 0.4, -2);

describe('a lantern that a friend makes', () => {
  it('is told as one number, and read again as the same work', () => {
    expect(craftCode(null)).toBe(0);
    expect(craftOf(0)).toBeNull();
    const codes = new Set<number>();
    for (const kind of CRAFTED_KINDS)
      for (const work of [0, 0.4, 1, 2.5, 4.9, LANTERN_STEPS.length]) {
        const code = craftCode({ kind, work });
        codes.add(code);
        const told = craftOf(code);
        expect(told?.kind).toBe(kind);
        expect(told?.work).toBeCloseTo(work, 1);
      }
    expect(codes.size).toBe(CRAFTED_KINDS.length * 6);
  });

  it('gets to the others in a report, the highest number of all as well', () => {
    const motion = createMotion();
    motion.craft = craftCode({ kind: 'dog', work: LANTERN_STEPS.length });
    const read = readMotion(writeMotion(motion));
    expect(craftOf(read?.craft ?? 0)).toEqual({ kind: 'dog', work: LANTERN_STEPS.length });
  });

  it('grows with the work, without a jump, and is gone when they get up', () => {
    const craft = new FriendCraft();
    const show = (work: number | null): void => {
      const code = craftCode(work === null ? null : { kind: 'carp', work });
      craft.update(code, FEET, 0.3, createPose(), DT);
    };
    show(null);
    expect([craft.place, craft.shown, craft.object.children.length]).toEqual([null, null, 0]);
    // Whoever comes along later sees at once what is done.
    show(2);
    expect([craft.kind, craft.laid, craft.progress]).toEqual(['carp', 2, 1]);
    expect(craft.place).toEqual({ x: 3, z: -2, yaw: 0.3, floor: 0.4 });
    let before = craft.work;
    for (let step = 0; step < 90; step++) {
      show(2.5);
      expect(craft.work - before).toBeLessThan(0.1);
      expect(craft.work).toBeGreaterThanOrEqual(before);
      before = craft.work;
    }
    expect(craft.work).toBeCloseTo(2.5, 5);
    expect([craft.laid, craft.progress]).toEqual([3, 0.5]);
    expect(craft.shown?.object.visible).toBe(true);
    const { shown } = craft;
    show(null);
    expect([craft.place, craft.shown, shown?.object.visible]).toEqual([null, null, false]);
    craft.dispose();
  });
});
