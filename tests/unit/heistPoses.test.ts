import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  bareActOf,
  goHopping,
  ON,
  putOnSandal,
  showOff,
  STICK_GRIP,
  type BareAct,
} from '../../src/game/entities/Figure/barefootPoses';
import { Hands } from '../../src/game/entities/Figure/Hands';
import {
  catchBreath,
  crawl,
  crouch,
  dangleFish,
  holdHead,
  hugSandals,
  peerOver,
  runScared,
  TAKEN,
  takePair,
  whistleOut,
} from '../../src/game/entities/Figure/heistPoses';
import { FOOT } from '../../src/game/entities/Heist/sandalPairs';
import { HeistGestures, type HeistActing } from '../../src/game/entities/Player/HeistGestures';
import { createPose, type PlayerPose } from '../../src/game/entities/Player/PlayerAnimator';

const hands = new Hands(1);
const at = new Vector3();
/** Bends somebody who stands at the origin and looks towards -Z. */
const bent = (bend: (pose: PlayerPose) => void): PlayerPose => {
  const pose = createPose();
  bend(pose);
  hands.take(pose);
  return pose;
};
const fist = (side: -1 | 1): Vector3 => hands.at(side, new Vector3());
const spot = (bone: Parameters<Hands['bone']>[0], x: number, y: number, z: number): Vector3 =>
  at.set(x, y, z).applyMatrix4(hands.bone(bone)).clone();
/** Where the mouth is painted on a head, and the eyebrows. */
const mouth = (): Vector3 => spot('head', 0, -0.13, -0.3);
const brow = (side: -1 | 1): Vector3 => spot('head', side * 0.17, 0.07, -0.29);
const sole = (side: -1 | 1): Vector3 =>
  spot(side < 0 ? 'left-shin' : 'right-shin', 0, FOOT.sole, FOOT.middle);

describe('the gestures of lấy lại dép', () => {
  it('have two fingers in the mouth for as long as somebody whistles', () => {
    for (const progress of [0.3, 0.5, 0.7]) {
      bent((pose) => {
        whistleOut(pose, progress, 1);
      });
      // Two fingers are this long.
      expect(fist(1).distanceTo(mouth()), String(progress)).toBeLessThan(0.2);
    }
  });

  it('have a hand over the eyes on the bricks, wherever one looks', () => {
    for (let clock = 0; clock < 8; clock += 0.5) {
      bent((pose) => {
        peerOver(pose, clock, 1);
      });
      expect(fist(1).distanceTo(brow(1)), String(clock)).toBeLessThan(0.2);
    }
  });

  it('hold the fish out before them, and higher with every wave', () => {
    const still = bent((pose) => {
      dangleFish(pose, 0, 1, 1);
    });
    const rest = fist(1);
    expect(rest.z).toBeLessThan(-0.25);
    expect(still.leftArm).toBeDefined();
    let [highest, lowest] = [-Infinity, Infinity];
    for (let wave = 0; wave < 1; wave += 0.05) {
      bent((pose) => {
        dangleFish(pose, 0, wave, 1);
      });
      const { y } = fist(1);
      [highest, lowest] = [Math.max(highest, y), Math.min(lowest, y)];
    }
    expect(highest - lowest).toBeGreaterThan(0.12);
  });

  it('crouch before the hole on both feet, with a hand on each knee', () => {
    for (let clock = 0; clock < 6; clock += 0.5) {
      bent((pose) => {
        crouch(pose, clock, 1);
      });
      expect(spot('head', 0, 0.3, 0).y, String(clock)).toBeLessThan(1.2);
      for (const side of [-1, 1] as const) {
        expect(Math.abs(sole(side).y)).toBeLessThan(0.05);
        const knee = spot(side < 0 ? 'left-shin' : 'right-shin', 0, 0, 0);
        expect(fist(side).distanceTo(knee)).toBeLessThan(0.18);
      }
    }
  });

  it('have both hands on the knees while somebody gets their breath back', () => {
    for (let clock = 0; clock < 1; clock += 0.1) {
      bent((pose) => {
        catchBreath(pose, clock);
      });
      for (const side of [-1, 1] as const) {
        const knee = spot(side < 0 ? 'left-shin' : 'right-shin', 0, 0, 0);
        expect(fist(side).distanceTo(knee), String(clock)).toBeLessThan(0.18);
      }
    }
  });

  it('bend low enough for the hole, with both hands on the ground in turn', () => {
    let [left, right] = [Infinity, Infinity];
    for (let stride = 0; stride < 6; stride += 0.2) {
      bent((pose) => {
        crawl(pose, stride, 1, 1);
      });
      expect(spot('head', 0, 0.3, 0).y).toBeLessThan(1.05);
      [left, right] = [Math.min(left, fist(-1).y), Math.min(right, fist(1).y)];
      expect(Math.min(fist(-1).y, fist(1).y)).toBeGreaterThan(-0.02);
    }
    expect(left).toBeLessThan(0.16);
    expect(right).toBeLessThan(0.16);
  });

  it('have both hands at the pair on the ground, and up again with it', () => {
    bent((pose) => {
      takePair(pose, (TAKEN[0] + TAKEN[1]) / 2, 1);
    });
    for (const side of [-1, 1] as const) {
      expect(fist(side).y).toBeLessThan(0.16);
      expect(fist(side).z).toBeLessThan(-0.25);
    }
    const after = bent((pose) => {
      takePair(pose, 1, 1);
    });
    expect(after).toEqual(createPose());
    bent((pose) => {
      hugSandals(pose, 1);
    });
    expect(fist(-1).distanceTo(fist(1))).toBeLessThan(0.36);
    expect(fist(1).y).toBeGreaterThan(0.5);
  });

  it('throw up their arms when it has gone wrong, and hold their heads in the end', () => {
    bent((pose) => {
      runScared(pose, 1, 1);
    });
    for (const side of [-1, 1] as const) expect(fist(side).y).toBeGreaterThan(0.95);
    bent((pose) => {
      holdHead(pose, 1, 1);
    });
    for (const side of [-1, 1] as const)
      expect(fist(side).distanceTo(spot('head', 0, 0, 0))).toBeLessThan(0.48);
  });
});

describe('somebody with one foot bare', () => {
  it('holds it up through all that they do, and each of that in turn', () => {
    const seen = new Set<BareAct>();
    for (let clock = 0; clock < 13; clock += 0.1) {
      seen.add(bareActOf(clock)[0]);
      bent((pose) => {
        goHopping(pose, clock, false);
      });
      expect(sole(1).y - sole(-1).y, clock.toFixed(1)).toBeGreaterThan(0.06);
    }
    expect([...seen].sort()).toEqual(['call', 'hop', 'look', 'wring']);
  });

  it('has the sandal at the foot as it goes on, and stands on both feet then', () => {
    bent((pose) => {
      putOnSandal(pose, ON * 0.75, false);
    });
    // The sandal is held by its heel, between the two.
    expect(fist(1).distanceTo(sole(1))).toBeLessThan(0.23);
    bent((pose) => {
      putOnSandal(pose, 1, false);
    });
    expect(Math.abs(sole(1).y - sole(-1).y)).toBeLessThan(0.03);
  });

  it('never lets go of a stick', () => {
    for (let clock = 0; clock < 13; clock += 0.4)
      for (const pose of [goHopping, showOff]) {
        bent((each) => {
          pose(each, clock, true);
        });
        const { x, y, z } = fist(-1);
        expect(Math.hypot(x - STICK_GRIP.x, y - STICK_GRIP.y, z - STICK_GRIP.z)).toBeLessThan(0.09);
      }
  });
});

describe('what the player does at each post', () => {
  const NOTHING: HeistActing = { lures: false, watches: false, crawls: 0, laden: false };
  const run = (own: HeistGestures, seconds: number, acting: HeistActing, speed = 0): void => {
    for (let time = 0; time < seconds; time += 1 / 60) own.step(1 / 60, acting, speed);
  };

  it('shows only there, and is over once they have left', () => {
    const own = new HeistGestures();
    run(own, 1, NOTHING);
    expect(
      bent((pose) => {
        own.pose(pose, 0);
      }),
    ).toEqual(createPose());
    expect(own.deed).toBeNull();
    run(own, 1, { ...NOTHING, lures: true });
    expect(own.deed).toBe('lure');
    expect(
      bent((pose) => {
        own.pose(pose, 0);
      }).rightArm,
    ).toBeGreaterThan(0.3);
    run(own, 2, { ...NOTHING, watches: true });
    expect(own.deed).toBe('watch');
    // Whoever walks about up there looks where they go.
    run(own, 2, { ...NOTHING, watches: true }, 2);
    expect(own.deed).toBeNull();
    run(own, 2, NOTHING);
    const over = bent((pose) => {
      own.pose(pose, 0);
    });
    const upright = createPose();
    for (const joint of Object.keys(upright) as (keyof PlayerPose)[])
      expect(over[joint], joint).toBeCloseTo(upright[joint], 2);
  });

  it('is one whistle at a time, and hands that hold on for a moment', () => {
    const own = new HeistGestures();
    own.startWhistle();
    run(own, 0.3, NOTHING);
    expect(own.whistling).toBe(true);
    expect(own.deed).toBe('whistle');
    run(own, 1.2, NOTHING);
    expect(own.whistling).toBe(false);
    own.startTake();
    expect(own.taking).toBe(false);
    run(own, 0.5, NOTHING);
    expect(own.taking).toBe(true);
    run(own, 1.2, NOTHING);
    expect(own.taking).toBe(false);
  });
});
