import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createMotion } from '../../shared/motion';
import { restingArms } from '../../src/game/entities/Figure/dealPoses';
import { Hands } from '../../src/game/entities/Figure/Hands';
import { HUG, hugPig, leadPig } from '../../src/game/entities/Figure/pigPoses';
import {
  carryBucket,
  gather,
  ladle,
  POURED,
  pourOut,
  SCOOP,
  STREWN,
  strew,
} from '../../src/game/entities/Figure/stockPoses';
import { TOOLS } from '../../src/game/entities/Player/HandTools';
import { createPose, type PlayerPose } from '../../src/game/entities/Player/PlayerAnimator';
import {
  StockGestures,
  type StockActing,
  type YardDeed,
} from '../../src/game/entities/Player/StockGestures';
import { DeedEffects } from '../../src/game/entities/Stock/DeedEffects';
import { toolOfDeed } from '../../src/game/entities/Stock/deedTools';
import { Scatter, type StuffId } from '../../src/game/entities/Stock/Scatter';
import { StuffSounds } from '../../src/game/entities/Stock/StuffSounds';
import { BUCKET } from '../../src/game/entities/Stock/toolShapes';
import { TIPS } from '../../src/game/entities/Stock/toolHold';
import { JAR_LID } from '../../src/game/entities/Stock/YardProps';
import { BRAN_JAR } from '../../src/game/world/kit/farmyard';
import { HOME } from '../../src/game/world/neighborhood/homePlan';
import { FriendDeeds } from '../../src/scenes/stock/FriendDeeds';
import { createRandom } from '../../src/utils/createRandom';

const STEP = 1 / 60;
const DEEDS: Readonly<Record<YardDeed, number>> = {
  ...{ uncage: 2, strew: 2.2, ladle: 3, pour: 2, gather: 2.2, brood: 2, wash: 5, scratch: 3 },
  ...{ cage: 2.4, tie: 1.6, lunge: 0.6, hold: 2, sprawl: 2.4, push: 1.8 },
};
const NOTHING: StockActing = { deed: null, at: 0, high: 0.5, aside: 1, carries: null, taut: 0 };
const hands = new Hands(1);
/** Bends somebody who stands at the origin and looks towards -Z. */
const bent = (bend: (pose: PlayerPose) => void): PlayerPose => {
  const pose = createPose();
  bend(pose);
  hands.take(pose);
  return pose;
};
const fist = (side: -1 | 1): Vector3 => hands.at(side, new Vector3());
const raised = ({ rightArm, rightElbow }: PlayerPose): number => rightArm + rightElbow;

describe('what one does for animals', () => {
  it('is done with hands that stay above the ground, and do not leap from spot to spot', () => {
    for (const [deed, lasts] of Object.entries(DEEDS) as [YardDeed, number][]) {
      const own = new StockGestures();
      const before = [new Vector3(), new Vector3()];
      for (let time = 0; time < lasts; time += STEP) {
        own.step(STEP, { ...NOTHING, deed, at: time / lasts }, 0);
        const pose = bent((each) => {
          own.pose(each, 0);
        });
        for (const joint of Object.values(pose)) expect(Number.isFinite(joint), deed).toBe(true);
        for (const [index, side] of ([-1, 1] as const).entries()) {
          const at = fist(side);
          const where = `${deed} ${(time / lasts).toFixed(2)}`;
          // Flat on their belly in the mud there is mud on the hands as well.
          expect(at.y, where).toBeGreaterThan(deed === 'sprawl' || deed === 'lunge' ? -0.2 : -0.03);
          if (time > 0)
            expect(before[index]?.distanceTo(at), where).toBeLessThan(deed === 'lunge' ? 0.3 : 0.2);
          before[index]?.copy(at);
        }
      }
    }
  });

  it('goes over into standing there again as soon as it is done', () => {
    const own = new StockGestures();
    for (let time = 0; time < 1; time += STEP)
      own.step(STEP, { ...NOTHING, deed: 'pour', at: time }, 0);
    expect(own.face).toBe('happy');
    for (let time = 0; time < 1.5; time += STEP) own.step(STEP, NOTHING, 0);
    expect(own.face).toBeNull();
    const upright = createPose();
    const over = bent((pose) => {
      own.pose(pose, 0);
    });
    for (const joint of Object.keys(upright) as (keyof PlayerPose)[])
      expect(over[joint], joint).toBeCloseTo(upright[joint], 2);
  });

  it('throws the grain in an arc from the left to the right, away from the body', () => {
    let last = -Infinity;
    const [from, to]: readonly [number, number] = STREWN;
    for (let at = from; at <= to; at += 0.02) {
      bent((pose) => {
        strew(pose, at, 1);
      });
      const { x, y, z } = fist(1);
      const turn = Math.atan2(x, -z);
      expect(turn).toBeGreaterThan(last);
      expect(Math.hypot(x, z)).toBeGreaterThan(0.35);
      expect(y).toBeGreaterThan(0.45);
      last = turn;
    }
    expect(last).toBeGreaterThan(1);
  });

  it('scoops bran from inside of the jar, over its rim, and lets it slide out higher up', () => {
    const { from, lasts, slides } = SCOOP;
    bent((pose) => {
      ladle(pose, from + lasts * 0.29, 1);
    });
    const deep = fist(1);
    // The jar stands where the yard has it, seen from where one stands before it.
    const { bran, jar } = HOME.back;
    const away = Math.hypot(bran.x - jar.x, bran.z - jar.z);
    expect(away).toBeCloseTo(-JAR_LID.z, 2);
    // Its nearest edge is this far away; the hand is over it, and the dipper goes down behind it.
    expect(-deep.z).toBeGreaterThan(away - BRAN_JAR.radius - 0.1);
    expect(deep.y).toBeGreaterThan(BRAN_JAR.rim - 0.04);
    expect(deep.y).toBeLessThan(BRAN_JAR.rim + 0.16);
    const pours = bent((pose) => {
      ladle(pose, from + lasts * slides, 1);
    });
    expect(raised(pours)).toBeGreaterThan(TIPS.dipper.from);
    expect(fist(1).y).toBeGreaterThan(deep.y);
  });

  it('carries a full bucket clear of the ground, and tips it only over the trough', () => {
    for (let stride = 0; stride < 6; stride += 0.3) {
      const pose = bent((each) => {
        carryBucket(each, stride, 1, 1, 1);
      });
      expect(fist(1).y - BUCKET.drop, String(stride)).toBeGreaterThan(0);
      expect(raised(pose)).toBeLessThan(TIPS.bucket.from);
    }
    const [from, to] = POURED;
    const over = bent((pose) => {
      pourOut(pose, (from + to) / 2, 1);
    });
    expect(raised(over)).toBeGreaterThan(TIPS.bucket.from);
    expect(fist(1).z).toBeLessThan(-0.25);
  });

  it('reaches into the straw where the eggs lie, high up in the coop and low in the hut', () => {
    for (const high of [HOME.back.coop.nest.y, HOME.back.hut.nest.y]) {
      let nearest = Infinity;
      for (let at = 0.15; at < 0.5; at += 0.02) {
        bent((pose) => {
          gather(pose, at, high, 1, 1);
        });
        const { y, z } = fist(1);
        if (z < -0.3) nearest = Math.min(nearest, Math.abs(y - high));
      }
      expect(nearest, String(high)).toBeLessThan(0.14);
    }
  });

  it('has both arms round a pig that kicks, and leans into its rope', () => {
    for (let clock = 0; clock < 4; clock += 0.25) {
      bent((pose) => {
        hugPig(pose, clock, 0, 1);
      });
      for (const side of [-1, 1] as const) {
        expect(Math.abs(fist(side).y - HUG.y), String(clock)).toBeLessThan(0.2);
        expect(fist(side).z).toBeLessThan(-0.1);
      }
      bent((pose) => {
        leadPig(pose, clock, 1, 1);
      });
      // It is behind them: they lean away from it, with the rope at their right hip.
      expect(fist(1).x).toBeGreaterThan(0.1);
      expect(fist(1).z - hands.body(new Vector3(0, 0.4, 0)).z).toBeGreaterThan(0.1);
    }
  });

  it('is done with what belongs to it, which friends can be told of', () => {
    const seen = new Set<string>();
    for (const deed of Object.keys(DEEDS) as YardDeed[])
      for (let at = 0; at <= 1; at += 0.01) {
        const tool = toolOfDeed({ ...NOTHING, deed, at });
        if (tool === null) continue;
        expect(TOOLS).toContain(tool);
        seen.add(tool);
      }
    expect([...seen].sort()).toEqual([
      ...['bait', 'dipper', 'egg-basket', 'empty-bucket'],
      ...['loofah', 'rice-basket', 'rope', 'scoop'],
    ]);
    expect(toolOfDeed({ ...NOTHING, carries: 'pole' })).toBe('pole');
    expect(toolOfDeed({ ...NOTHING, deed: 'pour', carries: 'bucket' })).toBe('bucket');
    expect(restingArms().stroke).toBe(0);
  });
});

describe('what friends do for theirs', () => {
  /** What flies about in this window while a friend does it, whose joints are all that it knows. */
  const seenOf = (deed: YardDeed, carries: StockActing['carries'] = null): Set<StuffId> => {
    const scatter = new Scatter(createRandom(5), new StuffSounds(vi.fn()));
    const fling = vi.spyOn(scatter, 'fling');
    const deeds = new FriendDeeds(new DeedEffects(scatter), () => 0);
    const theirs = new StockGestures();
    const lasts = DEEDS[deed];
    for (let time = 0; time < lasts; time += STEP) {
      const acting: StockActing = { ...NOTHING, deed, at: time / lasts, carries };
      theirs.step(STEP, acting, 0);
      const pose = createPose();
      theirs.pose(pose, 0);
      deeds.step(STEP, 3, { ...createMotion(), ...pose }, toolOfDeed(acting));
    }
    return new Set(fling.mock.calls.filter(([, count]) => count > 0).map(([what]) => what));
  };

  it('is seen by what flies about: grain, bran, water and lather', () => {
    expect([...seenOf('strew')]).toEqual(['grain']);
    expect([...seenOf('ladle')]).toEqual(['bran']);
    expect([...seenOf('pour', 'bucket')]).toEqual(['bran']);
    expect(seenOf('wash')).toContain('water');
    expect(seenOf('wash')).toContain('lather');
    expect([...seenOf('lunge')]).toEqual(['mud']);
    expect(seenOf('tie').size).toBe(0);
  });
});
