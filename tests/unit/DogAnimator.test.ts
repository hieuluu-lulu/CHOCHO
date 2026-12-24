import { describe, expect, it } from 'vitest';
import { DOG_PROFILES, type DogProfile } from '../../src/data/dogs';
import { DogAnimator, type DogMotion, type DogPose } from '../../src/game/entities/Dog/DogAnimator';
import { DOG_STATES, type DogState } from '../../src/game/entities/Dog/DogState';

const DT = 1 / 60;
const { vang, muc } = DOG_PROFILES;

/** Steps an animator with constant input and returns the pose after every step. */
function animate(
  animator: DogAnimator,
  state: DogState,
  seconds: number,
  motion: Partial<DogMotion> = {},
): DogPose[] {
  const poses: DogPose[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    animator.step(DT, { state, speed: 0, turnSpeed: 0, attention: null, ...motion });
    poses.push({ ...animator.pose });
  }
  return poses;
}

/** The pose once a state has had `seconds` to settle. */
function settled(
  profile: DogProfile,
  state: DogState,
  motion: Partial<DogMotion> = {},
  seconds = 2,
): DogPose {
  const last = animate(new DogAnimator(profile), state, seconds, motion).at(-1);
  if (!last) throw new Error('No pose');
  return last;
}

function values(poses: readonly DogPose[], key: keyof DogPose): number[] {
  return poses.map((pose) => pose[key]);
}

function range(numbers: readonly number[]): number {
  return Math.max(...numbers) - Math.min(...numbers);
}

/** Average of the product of two joints: positive if they move together, negative if opposed. */
function together(poses: readonly DogPose[], a: keyof DogPose, b: keyof DogPose): number {
  return poses.reduce((sum, pose) => sum + pose[a] * pose[b], 0) / poses.length;
}

/** How often the jaw snaps open. */
function countBarks(poses: readonly DogPose[]): number {
  return poses.filter((pose, i) => pose.jaw >= 0.5 && (poses[i - 1]?.jaw ?? 1) < 0.5).length;
}

describe('at rest', () => {
  it('sits when balanced: tipped back, rump down, hind legs folded', () => {
    const fresh = new DogAnimator(vang).pose;
    const pose = settled(vang, 'IDLE');
    // It starts out seated instead of sitting down on the first frames.
    expect(fresh.bodyPitch).toBeCloseTo(pose.bodyPitch, 1);
    expect(pose.bodyPitch).toBeGreaterThan(0.4);
    expect(pose.bodyLift).toBeLessThan(-0.05);
    expect(pose.hindLeftKnee).toBeGreaterThan(1.5);
    expect(pose.hindLeftKnee).toBeCloseTo(pose.hindRightKnee);
    // The forelegs stay upright under the tilted body, and the head stays level.
    expect(pose.frontLeftLeg).toBeCloseTo(-pose.bodyPitch, 1);
    expect(pose.headPitch).toBeLessThan(-0.2);
  });

  it('stands and fidgets when a sprinter', () => {
    const poses = animate(new DogAnimator(muc), 'IDLE', 3);
    const last = poses.at(-1);
    expect(last?.bodyPitch).toBeCloseTo(0, 2);
    expect(last?.frontLeftLeg).toBeCloseTo(0, 2);
    expect(last?.hindLeftKnee).toBeCloseTo(0, 2);
    expect(range(values(poses, 'bodyLift'))).toBeGreaterThan(0.005);
    expect(range(values(poses, 'bodyLift'))).toBeLessThan(0.03);
  });

  it('looks around slowly, wags, and keeps its mouth shut', () => {
    const poses = animate(new DogAnimator(vang), 'IDLE', 12);
    expect(range(values(poses, 'headYaw'))).toBeGreaterThan(0.6);
    expect(range(values(poses, 'tailWag'))).toBeGreaterThan(0.3);
    expect(Math.max(...values(poses, 'jaw'))).toBeCloseTo(0);
  });
});

describe('gaits', () => {
  it('trots on diagonal pairs', () => {
    const poses = animate(new DogAnimator(vang), 'WANDER', 3, { speed: vang.walkSpeed }).slice(60);
    for (const pose of poses) {
      expect(pose.frontLeftLeg).toBeCloseTo(pose.hindRightLeg);
      expect(pose.frontRightLeg).toBeCloseTo(pose.hindLeftLeg);
      expect(pose.frontLeftLeg).toBeCloseTo(-pose.frontRightLeg);
      expect(pose.frontLeftKnee).toBeGreaterThanOrEqual(0);
    }
    expect(range(values(poses, 'frontLeftLeg'))).toBeGreaterThan(0.5);
    expect(Math.max(...values(poses, 'frontLeftKnee'))).toBeGreaterThan(0.4);
  });

  it('gallops at full speed: front pair and hind pair bounding against each other', () => {
    const poses = animate(new DogAnimator(vang), 'CHASE_PLAYER', 3, {
      speed: vang.runSpeed,
    }).slice(60);
    expect(together(poses, 'frontLeftLeg', 'frontRightLeg')).toBeGreaterThan(0.2);
    expect(together(poses, 'hindLeftLeg', 'hindRightLeg')).toBeGreaterThan(0.2);
    expect(together(poses, 'frontLeftLeg', 'hindLeftLeg')).toBeLessThan(-0.2);
    // The body rocks and bounds with it.
    expect(range(values(poses, 'bodyPitch'))).toBeGreaterThan(0.2);
    expect(range(values(poses, 'bodyLift'))).toBeGreaterThan(0.05);
    expect(range(values(poses, 'frontLeftLeg'))).toBeGreaterThan(1.4);
  });

  it('takes quicker steps when small', () => {
    const strides = (profile: DogProfile): number => {
      const legs = values(
        animate(new DogAnimator(profile), 'RETURN_HOME', 4, { speed: 1.5 }),
        'frontLeftLeg',
      );
      return legs.filter((angle, i) => angle >= 0 && (legs[i - 1] ?? 0) < 0).length;
    };
    expect(strides(muc)).toBeGreaterThan(strides(vang));
  });

  it('leans into turns', () => {
    const turning = (turnSpeed: number): DogPose =>
      settled(vang, 'CHASE_PLAYER', { speed: vang.runSpeed, turnSpeed });
    expect(turning(3).bodyRoll).toBeGreaterThan(0.1);
    expect(turning(-3).bodyRoll).toBeLessThan(-0.1);
    expect(turning(0).bodyRoll).toBeCloseTo(0);
    expect(Math.abs(turning(40).bodyRoll)).toBeLessThanOrEqual(0.35);
  });

  it('lays the ears back and opens the mouth on the run', () => {
    const pose = settled(vang, 'CHASE_PLAYER', { speed: vang.runSpeed });
    expect(pose.earLeft).toBeLessThan(-0.5);
    expect(pose.jaw).toBeGreaterThan(0.3);
  });
});

describe('reactions', () => {
  it('freezes with pricked ears and turns its head to what it noticed', () => {
    const pose = settled(vang, 'NOTICE_PLAYER', { attention: 0.6 });
    expect(pose.headYaw).toBeCloseTo(0.6, 2);
    expect(pose.headPitch).toBeGreaterThan(0.2);
    expect(pose.earLeft).toBeGreaterThan(0.8);
    expect(pose.headTilt).toBeGreaterThan(0.2);
    expect(pose.tailLift).toBeGreaterThan(0.5);
    expect(pose.tailWag).toBeCloseTo(0, 2);
    expect(pose.bodyPitch).toBeCloseTo(0, 2);
    expect(pose.frontLeftLeg).toBeCloseTo(0, 2);
  });

  it('turns the head no further than the neck allows', () => {
    expect(settled(vang, 'NOTICE_PLAYER', { attention: 2.5 }).headYaw).toBeCloseTo(1.2, 2);
    const left = settled(vang, 'NOTICE_PLAYER', { attention: -2.5 });
    expect(left.headYaw).toBeCloseTo(-1.2, 2);
    expect(left.headTilt).toBeLessThan(-0.2);
  });

  it('barks in pulses with a hop', () => {
    const poses = animate(new DogAnimator(vang), 'BARK_REACT', 2, { attention: 0.4 });
    expect(countBarks(poses)).toBeGreaterThanOrEqual(5);
    expect(countBarks(poses)).toBeLessThanOrEqual(7);
    // The mouth shuts between barks.
    expect(Math.min(...values(poses.slice(30), 'jaw'))).toBeLessThan(0.1);
    expect(Math.max(...values(poses, 'bodyLift'))).toBeGreaterThan(0.03);
    expect(Math.min(...values(poses, 'bodyLift'))).toBeLessThan(-0.015);
    expect(poses.at(-1)?.headYaw).toBeCloseTo(0.4, 1);
  });

  it('yips from half a play bow when it is the kind that runs away', () => {
    expect(settled(muc, 'BARK_REACT').bodyPitch).toBeLessThan(-0.15);
    expect(Math.abs(settled(vang, 'BARK_REACT').bodyPitch)).toBeLessThan(0.12);
  });

  it('bays at a player it cannot reach, but not while running', () => {
    const baying = animate(new DogAnimator(vang), 'CHASE_PLAYER', 2, { speed: 0, attention: 0 });
    expect(countBarks(baying)).toBeGreaterThanOrEqual(5);
    const running = animate(new DogAnimator(vang), 'CHASE_PLAYER', 2, { speed: vang.runSpeed });
    expect(countBarks(running)).toBe(0);
  });

  it('pants while it cools down, seated', () => {
    const poses = animate(new DogAnimator(muc), 'COOLDOWN', 3).slice(60);
    expect(Math.min(...values(poses, 'jaw'))).toBeGreaterThan(0.3);
    expect(range(values(poses, 'jaw'))).toBeGreaterThan(0.15);
    expect(range(values(poses, 'bodyLift'))).toBeGreaterThan(0.005);
    expect(poses.at(-1)?.bodyPitch).toBeGreaterThan(0.4);
  });

  it('carries the tail lower fleeing than chasing', () => {
    const fleeing = settled(muc, 'FLEE_PLAYER', { speed: muc.runSpeed });
    const chasing = settled(muc, 'CHASE_PLAYER', { speed: muc.runSpeed });
    expect(fleeing.tailLift).toBeLessThan(chasing.tailLift - 0.5);
    expect(fleeing.tailLift).toBeLessThan(-0.5);
    expect(fleeing.earLeft).toBeLessThan(-0.7);
  });

  it('bows and wags when it stops to look back', () => {
    const poses = animate(new DogAnimator(muc), 'FLEE_PLAYER', 2, { speed: 0, attention: -0.8 });
    const last = poses.at(-1);
    expect(last?.bodyPitch).toBeLessThan(-0.35);
    expect(last?.frontLeftLeg).toBeGreaterThan(1.2);
    expect(last?.headYaw).toBeCloseTo(-0.8, 1);
    expect(last?.tailLift).toBeGreaterThan(0.7);
    expect(range(values(poses.slice(60), 'tailWag'))).toBeGreaterThan(1);
  });

  it('follows a trail nose down and sweeps its head when it stops', () => {
    expect(settled(vang, 'SEARCH', { speed: vang.walkSpeed }).headPitch).toBeLessThan(-0.5);
    const scanning = animate(new DogAnimator(vang), 'SEARCH', 4);
    expect(range(values(scanning, 'headYaw'))).toBeGreaterThan(1.2);
    expect(scanning.at(-1)?.headPitch).toBeGreaterThan(0);
  });

  it('lowers its nose only now and then on a stroll', () => {
    const pitches = values(
      animate(new DogAnimator(vang), 'WANDER', 20, { speed: vang.walkSpeed }),
      'headPitch',
    );
    expect(Math.min(...pitches)).toBeLessThan(-0.5);
    expect(Math.max(...pitches)).toBeGreaterThan(-0.1);
  });
});

describe('with the shorts of the player between its teeth', () => {
  it('digs its paws in, chest low and rump high, shakes its head and heaves', () => {
    const poses = animate(new DogAnimator(vang), 'TUG', 2).slice(30);
    const deep = poses.at(-1);
    expect(deep?.bodyPitch).toBeLessThan(-0.35);
    // The body leans back from paws that stay where they are.
    expect(Math.min(...values(poses, 'bodyBack'))).toBeGreaterThan(0.05);
    expect(range(values(poses, 'bodyBack'))).toBeGreaterThan(0.04);
    expect(range(values(poses, 'headYaw'))).toBeGreaterThan(0.6);
    // It never lets go, and it has never been happier.
    expect(Math.max(...values(poses, 'jaw'))).toBeLessThan(0.3);
    expect(range(values(poses, 'tailWag'))).toBeGreaterThan(1.2);
    expect(Math.min(...values(poses, 'tailLift'))).toBeGreaterThan(0.8);
  });

  it('sits there with its scrap, head high, instead of panting; and trots home the same way', () => {
    const panting = settled(vang, 'COOLDOWN');
    const proud = settled(vang, 'COOLDOWN', { trophy: true });
    expect(proud.bodyPitch).toBeCloseTo(panting.bodyPitch, 1);
    expect(proud.jaw).toBeLessThan(0.2);
    expect(panting.jaw).toBeGreaterThan(0.4);
    expect(proud.headPitch).toBeGreaterThan(panting.headPitch + 0.2);
    const homeward = settled(vang, 'RETURN_HOME', { speed: vang.walkSpeed });
    const parade = settled(vang, 'RETURN_HOME', { speed: vang.walkSpeed, trophy: true });
    expect(parade.tailLift).toBeGreaterThan(homeward.tailLift + 0.5);
    expect(parade.headPitch).toBeGreaterThan(homeward.headPitch + 0.2);
  });
});

describe('blending', () => {
  const speedIn = (state: DogState): number => {
    if (state === 'CHASE_PLAYER' || state === 'FLEE_PLAYER') return vang.runSpeed;
    return state === 'WANDER' || state === 'SEARCH' || state === 'RETURN_HOME' ? vang.walkSpeed : 0;
  };
  const pairs = DOG_STATES.flatMap((from) =>
    DOG_STATES.filter((to) => to !== from).map((to) => [from, to] as const),
  );

  it.each(pairs)('eases from %s into %s without a snap', (from, to) => {
    const animator = new DogAnimator(vang);
    const before = animate(animator, from, 1, { speed: speedIn(from), attention: -1 });
    // The worst case: speed, state and what it looks at all change in the same step.
    const after = animate(animator, to, 1, { speed: speedIn(to), attention: 1.2, turnSpeed: 2 });
    const poses = [...before.slice(-1), ...after];
    for (let i = 1; i < poses.length; i += 1) {
      const [previous, current] = [poses[i - 1], poses[i]];
      if (!previous || !current) throw new Error('Missing pose');
      for (const key of Object.keys(current) as (keyof DogPose)[]) {
        // Meters for the body's height, where a bark's hop is the quickest move; radians otherwise.
        const limit = key === 'bodyLift' ? 0.05 : 0.5;
        expect(Math.abs(current[key] - previous[key]), key).toBeLessThan(limit);
      }
    }
  });

  it('keeps every joint within what the model can show', () => {
    for (const profile of [vang, muc]) {
      const animator = new DogAnimator(profile);
      for (const state of DOG_STATES) {
        for (const speed of [0, profile.walkSpeed, profile.runSpeed]) {
          for (const pose of animate(animator, state, 1.5, { speed, attention: 3, turnSpeed: 9 })) {
            expect(pose.jaw).toBeGreaterThanOrEqual(0);
            expect(pose.jaw).toBeLessThanOrEqual(1);
            expect(Math.abs(pose.earLeft)).toBeLessThanOrEqual(1);
            expect(Math.abs(pose.earRight)).toBeLessThanOrEqual(1);
            expect(Math.abs(pose.headYaw)).toBeLessThan(1.6);
            expect(pose.frontLeftKnee).toBeGreaterThanOrEqual(0);
            expect(pose.hindRightKnee).toBeGreaterThanOrEqual(0);
            expect(Object.values(pose).every(Number.isFinite)).toBe(true);
          }
        }
      }
    }
  });

  it('is reproducible: the same input gives the same poses', () => {
    const run = (): DogPose[] => {
      const animator = new DogAnimator(muc);
      return [
        ...animate(animator, 'IDLE', 0.7),
        ...animate(animator, 'NOTICE_PLAYER', 0.35, { attention: 0.9 }),
        ...animate(animator, 'BARK_REACT', 0.7, { attention: 0.9 }),
        ...animate(animator, 'FLEE_PLAYER', 1.3, { speed: muc.runSpeed, turnSpeed: -4 }),
        ...animate(animator, 'COOLDOWN', 0.5),
      ];
    };
    expect(run()).toEqual(run());
  });

  it('gives each dog its own idle rhythm', () => {
    const yaw = (profile: DogProfile): number => settled(profile, 'IDLE', {}, 1.7).headYaw;
    expect(yaw(vang)).not.toBeCloseTo(yaw(muc), 2);
  });
});
