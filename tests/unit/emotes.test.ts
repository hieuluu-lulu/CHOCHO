// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  EMOTE_STILL,
  EMOTE_TIME,
  EMOTES,
  GESTURE_SHEETS,
  GESTURES,
  PLAY_EMOTES,
  SPOKEN_EMOTES,
  type EmoteId,
} from '../../src/data/emotes';
import {
  createPose,
  PlayerAnimator,
  type PlayerMotion,
  type PlayerPose,
} from '../../src/game/entities/Player/PlayerAnimator';
import { wrapAngle } from '../../shared/table';
import { reportWith } from './fakeRoom';
import { DT, together } from './roomPlay';

const STILL: PlayerMotion = { horizontalSpeed: 0, grounded: true };
const ALL: readonly EmoteId[] = [...EMOTES, ...SPOKEN_EMOTES, ...PLAY_EMOTES, ...GESTURES];
const SHOWN = ALL.filter((id) => id !== 'wave');
/** What is over by itself, and what lasts until they walk off. */
const LASTING = SHOWN.filter((id) => !Number.isFinite(EMOTE_TIME[id]));
const PASSING = SHOWN.filter((id) => Number.isFinite(EMOTE_TIME[id]));
/** For so long somebody is watched who does something for as long as they like. */
const watched = (id: (typeof SHOWN)[number]): number => Math.min(EMOTE_TIME[id], 25);
const JOINTS = Object.keys(createPose()) as (keyof PlayerPose)[];

function animate() {
  const animator = new PlayerAnimator();
  const run = (seconds: number, motion: PlayerMotion = STILL): void => {
    for (let step = 0; step < Math.round(seconds / DT); step += 1) animator.step(DT, motion);
  };
  /** How far the pose is from another one, over all joints. */
  const apart = (other: PlayerPose): number =>
    JOINTS.reduce((sum, joint) => sum + Math.abs(animator.pose[joint] - other[joint]), 0);
  run(1);
  return { animator, run, apart, rest: { ...animator.pose } };
}

describe('what the player shows off', () => {
  it.each(PASSING)('%s is seen, and over when its time is up', (id) => {
    const { animator, run, apart, rest } = animate();
    animator.startEmote(id);
    expect(animator.emoting).toBe(true);
    let most = 0;
    for (let time = 0; time < EMOTE_TIME[id]; time += 0.1) {
      run(0.1);
      most = Math.max(most, apart(rest));
    }
    expect(most).toBeGreaterThan(1.5);
    run(0.1);
    expect(animator.emoting).toBe(false);
    run(1);
    // Back as they stood, but for the breath they take.
    expect(apart(rest)).toBeLessThan(0.1);
  });

  it.each(LASTING)('%s goes on until they walk off, and then they are up at once', (id) => {
    const { animator, run, apart, rest } = animate();
    animator.startEmote(id);
    run(40);
    expect(animator.emoting).toBe(true);
    expect(apart(rest)).toBeGreaterThan(1.5);
    run(1, { horizontalSpeed: 3, grounded: true });
    expect(animator.emoting).toBe(false);
    run(1.5);
    expect(apart(rest)).toBeLessThan(0.1);
  });

  it('puts no more on a sheet than there are numbers to press, and nothing twice', () => {
    expect(GESTURE_SHEETS.length).toBeLessThanOrEqual(9);
    for (const { gestures } of GESTURE_SHEETS) expect(gestures.length).toBeLessThanOrEqual(9);
    expect(new Set(ALL).size).toBe(ALL.length);
  });

  it('turns head over heels once and lands on both feet, whichever way that is counted', () => {
    const { animator, run } = animate();
    animator.startEmote('flip');
    let [before, turned, highest] = [0, 0, 0];
    for (let time = 0; time < EMOTE_TIME.flip + 0.5; time += DT) {
      run(DT);
      const { tilt, bob } = animator.pose;
      expect(Math.abs(tilt)).toBeLessThanOrEqual(Math.PI + 1e-6);
      turned += wrapAngle(tilt - before);
      before = tilt;
      highest = Math.max(highest, bob);
    }
    expect(turned).toBeCloseTo(-Math.PI * 2, 1);
    expect(highest).toBeGreaterThan(0.45);
    expect(before).toBeCloseTo(0, 2);
  });

  it('never bends a joint further than a report can tell', () => {
    for (const id of SHOWN) {
      const { animator, run } = animate();
      animator.startEmote(id);
      for (let time = 0; time < watched(id); time += DT) {
        run(DT);
        for (const joint of JOINTS) expect(Math.abs(animator.pose[joint])).toBeLessThan(8);
      }
    }
  });

  it('cheers with both hands up, and greets with a bow', () => {
    const { animator, run } = animate();
    animator.startEmote('cheer');
    run(0.6);
    expect(animator.pose.leftArmSpread).toBeGreaterThan(2);
    expect(animator.pose.rightArmSpread).toBeGreaterThan(2);
    animator.startEmote('greet');
    run(EMOTE_TIME.greet / 2);
    expect(animator.pose.lean).toBeGreaterThan(0.45);
    expect(animator.pose.leftElbow).toBeGreaterThan(1.5);
  });

  it('waves as it always has, and one thing takes the place of the other', () => {
    const { animator, run } = animate();
    animator.startEmote('wave');
    expect([animator.waving, animator.emoting]).toEqual([true, false]);
    animator.startEmote('dance');
    expect([animator.waving, animator.emoting]).toEqual([false, true]);
    animator.startWave();
    expect([animator.waving, animator.emoting]).toEqual([true, false]);
    run(2);
    expect(animator.waving).toBe(false);
  });

  it('is over for whoever walks on, jumps, gets on a bicycle or throws', () => {
    const ends: [string, (animator: PlayerAnimator) => PlayerMotion][] = [
      ['walks', () => ({ horizontalSpeed: EMOTE_STILL + 0.5, grounded: true })],
      ['jumps', () => ({ horizontalSpeed: 0, grounded: false })],
      ['rides', () => ({ horizontalSpeed: 0, grounded: true, riding: true })],
      ['sits', () => ({ horizontalSpeed: 0, grounded: true, posture: 'angling' })],
      [
        'throws',
        (animator) => {
          animator.startThrow();
          return STILL;
        },
      ],
    ];
    for (const [what, motion] of ends) {
      const { animator, run } = animate();
      animator.startEmote('dance');
      run(0.3);
      run(DT, motion(animator));
      expect(animator.emoting, what).toBe(false);
    }
    // A slow step to the side is no reason to stop.
    const { animator, run } = animate();
    animator.startEmote('dance');
    run(0.5, { horizontalSpeed: EMOTE_STILL / 2, grounded: true });
    expect(animator.emoting).toBe(true);
  });
});

describe('showing off and talking, in the hamlet', () => {
  const spread = ({ told }: ReturnType<typeof together>): number =>
    told.at(-1)?.motion.leftArmSpread ?? 0;

  it('tells the friends how the player moves, so that they see it too', () => {
    const game = together();
    game.invite(1);
    game.run(0.5);
    expect(spread(game)).toBeLessThan(1);
    game.run(DT, { emote: 'cheer' });
    game.run(0.6);
    expect(spread(game)).toBeGreaterThan(2);
    game.run(EMOTE_TIME.cheer + 0.5);
    expect(spread(game)).toBeLessThan(1);
  });

  it.each(ALL)('does %s alone as well, in no room at all', (emote: EmoteId) => {
    const { run, scene } = together(null);
    run(0.3);
    expect(scene.debugInfo()).toMatchObject({ waving: false, emoting: false });
    run(DT, { emote });
    run(0.3);
    const wave = emote === 'wave';
    expect(scene.debugInfo()).toMatchObject({ waving: wave, emoting: !wave });
    // Whoever walks off has their hands back.
    run(0.4, { moveY: 1 });
    expect(scene.debugInfo().emoting).toBe(false);
  });

  it('hangs what a friend says over them for a while, and what was said before is old news', () => {
    const { run, invite, scene } = together();
    const friend = invite(1);
    friend.said = { id: 4, text: 'nói từ hồi nãy' };
    friend.track.push(reportWith({ time: 5, x: 2, z: 3, grounded: 1 }));
    run(0.2);
    expect(scene.debugInfo()['friend1.says']).toBe('');
    friend.said = { id: 5, text: 'ra đình chơi đi' };
    run(0.2);
    expect(scene.debugInfo()['friend1.says']).toBe('ra đình chơi đi');
    run(3);
    expect(scene.debugInfo()['friend1.says']).toBe('ra đình chơi đi');
    run(3);
    expect(scene.debugInfo()['friend1.says']).toBe('');
    // The same words again are said again.
    friend.said = { id: 6, text: 'ra đình chơi đi' };
    run(0.2);
    expect(scene.debugInfo()['friend1.says']).toBe('ra đình chơi đi');
  });

  it('hangs what the player says over their own head', () => {
    const { run, room, scene } = together();
    run(0.2);
    expect(scene.debugInfo()['company.says']).toBe('');
    room.said = { id: 1, text: 'đợi tí' };
    run(0.2);
    expect(scene.debugInfo()['company.says']).toBe('đợi tí');
    run(5);
    expect(scene.debugInfo()['company.says']).toBe('');
  });
});
