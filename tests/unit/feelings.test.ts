import { describe, expect, it } from 'vitest';
import { EXPRESSION_IDS, type ExpressionId } from '../../src/data/expressions';
import { WINDED } from '../../src/data/feelings';
import { FOLK_CONFIG, type FolkPlacement, type FolkTask } from '../../src/data/folk';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { createToneRamp } from '../../src/game/entities/celShading';
import type { Visitor } from '../../src/game/entities/Fauna/AnimalBody';
import { feelingOf, recites } from '../../src/game/entities/Folk/folkFeelings';
import { Feelings, faceOfEmote, type BodyCues } from '../../src/game/entities/Player/Feelings';
import { PlayerAnimator, type PlayerMotion } from '../../src/game/entities/Player/PlayerAnimator';
import { Villager } from '../../src/game/entities/Villager/Villager';
import { VillagersView } from '../../src/game/entities/Villager/VillagersView';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { FolkSystem } from '../../src/game/systems/FolkSystem';

const DT = 1 / 60;
const AT_EASE: BodyCues = {
  ...{ held: false, startled: false, covers: false, labour: null, deed: null },
  ...{ emote: null, emoteShare: 0, under: false, tumbling: null },
};
const STANDING: PlayerMotion = { horizontalSpeed: 0, grounded: true };
const RUNNING: PlayerMotion = { ...STANDING, horizontalSpeed: PLAYER_CONFIG.sprintSpeed };

describe('the face of the player', () => {
  const faceFor = (body: Partial<BodyCues>, motion: Partial<PlayerMotion> = {}): ExpressionId =>
    new Feelings().step(DT, { ...AT_EASE, ...body }, { ...STANDING, ...motion });

  it('shows what their body goes through before anything else', () => {
    expect(faceFor({ held: true, startled: true, deed: 'wave' }, { mood: 'happy' })).toBe(
      'yelping',
    );
    expect(faceFor({ startled: true, covers: true })).toBe('scared');
    expect(faceFor({ covers: true, labour: 'dig' })).toBe('embarrassed');
  });

  it('then what they do, then what is on their mind, and then how they move', () => {
    expect(faceFor({ labour: 'dig' }, { mood: 'scared' })).toBe('determined');
    expect(faceFor({ deed: 'tease' }, { mood: 'scared' })).toBe('taunting');
    expect(faceFor({}, { posture: 'praying', mood: 'happy' })).toBe('serene');
    expect(faceFor({}, { mood: 'scared', horizontalSpeed: 7 })).toBe('scared');
    expect(faceFor({}, { horizontalSpeed: PLAYER_CONFIG.sprintSpeed })).toBe('eager');
    expect(faceFor({}, { riding: true, horizontalSpeed: 6 })).toBe('happy');
    expect(faceFor({}, { creeping: true })).toBe('cheeky');
    expect(faceFor({})).toBe('calm');
  });

  it('is out of breath after a long run, until they have got it back', () => {
    const feelings = new Feelings();
    const after = (seconds: number, motion: PlayerMotion): ExpressionId => {
      let face: ExpressionId = 'calm';
      for (let time = 0; time < seconds; time += DT) face = feelings.step(DT, AT_EASE, motion);
      return face;
    };
    // A short dash is nothing.
    after(WINDED.after * 0.4, RUNNING);
    expect(after(0.1, STANDING)).toBe('calm');
    after(WINDED.after, RUNNING);
    expect(after(0.5, STANDING)).toBe('tired');
    expect(after(WINDED.over, STANDING)).toBe('calm');
  });

  it('changes on the way through a gesture', () => {
    expect(faceOfEmote('peek', 0)).toBe('serene');
    expect(faceOfEmote('peek', 0.5)).toBe('laughing');
    expect(faceOfEmote('peek', 0.95)).toBe('serene');
    expect(faceOfEmote('cry', 0.5)).toBe('crying');
  });

  it('goes with the wave that teases, and with the one that greets', () => {
    const animator = new PlayerAnimator();
    animator.step(DT, STANDING);
    expect(animator.expression).toBe('calm');
    animator.startWave(true);
    animator.step(DT, STANDING);
    expect(animator.expression).toBe('taunting');
    for (let time = 0; time < 4; time += DT) animator.step(DT, STANDING);
    expect(animator.expression).toBe('calm');
    animator.startWave();
    animator.step(DT, STANDING);
    expect(animator.expression).toBe('happy');
  });
});

describe('the faces of the crowd', () => {
  const NOBODY: Visitor = { x: 60, z: 0, facing: 0, speed: 0, riding: false };

  function somebody(task: FolkTask, more: Partial<FolkPlacement> = {}) {
    const world = new CollisionWorld([], { minX: -99, maxX: 99, minZ: -99, maxZ: 99 });
    const placement: FolkPlacement = { task, x: 0, z: 0, yaw: 0, seed: 2, ...more };
    const folk = new FolkSystem(world, [{ id: 'street', people: [placement] }]);
    const person = folk.groups[0]?.people[0];
    if (!person) throw new Error('nobody there');
    const faces = (seconds: number, visitor = NOBODY): Set<ExpressionId> => {
      const seen = new Set<ExpressionId>();
      for (let time = 0; time < seconds; time += DT) {
        folk.update(DT, visitor);
        seen.add(feelingOf(person));
      }
      return seen;
    };
    return { folk, person, faces };
  }

  it('show something for every kind of work', () => {
    const TASKS: readonly FolkTask[] = [
      ...(['plant', 'cook', 'carry', 'serve', 'stroll', 'sell', 'chat', 'sit', 'lounge'] as const),
      ...(['play', 'sweep', 'sing', 'dance', 'pray', 'kneel', 'chant'] as const),
    ];
    for (const task of TASKS)
      for (const face of somebody(task).faces(20)) expect(EXPRESSION_IDS, task).toContain(face);
    expect([...somebody('pray').faces(5)]).toEqual(['serene']);
    // They go on talking, laughing, listening; nobody has one face all day.
    expect(somebody('chat').faces(40).size).toBeGreaterThan(2);
  });

  it('are cross with whoever makes mischief, for as long as they scold', () => {
    const { person, faces } = somebody('stroll');
    person.scold(3);
    expect(faces(2)).toContain('scolding');
    expect(feelingOf(person)).toBe('scolding');
    faces(4);
    expect(feelingOf(person)).not.toBe('scolding');
  });

  it('start at a bell behind them, and look after it', () => {
    const { folk, person, faces } = somebody('stroll');
    const rider: Visitor = { x: 0, z: 9, facing: 0, speed: 5, riding: true };
    folk.ring();
    expect(faces(0.4, rider)).toContain('surprised');
    expect(person.aside.asked).toBe(true);
    expect(faces(3, rider)).toContain('curious');
  });

  it('move their lips at their prayers', () => {
    expect(recites(somebody('chant').person)).toBe(true);
    expect(recites(somebody('pray').person)).toBe(false);
  });
});

describe('the faces of the people of the story', () => {
  const TI = { id: 'ti', x: 3, z: -4, facing: 0.5, solid: true } as const;
  const NA = { id: 'na', x: 8, z: -4, facing: 0, solid: false } as const;

  function showing() {
    const tones = createToneRamp();
    const view = new VillagersView([new Villager(TI), new Villager(NA)], tones);
    const run = (seconds: number): void => {
      for (let time = 0; time < seconds; time += DT) {
        view.step(DT);
        view.interpolate(1);
      }
    };
    const done = (): void => {
      view.dispose();
      tones.dispose();
    };
    return { view, run, done };
  }

  it('go with what they say, and only with them', () => {
    const { view, run, done } = showing();
    view.speak({ speaker: 'ti', emotion: 'worried' });
    run(0.2);
    expect(view.expressionOf('ti')).toBe('upset');
    expect(['calm', 'happy']).toContain(view.expressionOf('na'));
    view.speak({ speaker: 'ti', emotion: null });
    run(0.2);
    expect(view.expressionOf('ti')).toBe('chatting');
    view.speak(null);
    run(0.2);
    expect(['calm', 'happy']).toContain(view.expressionOf('ti'));
    expect(view.expressionOf('mother')).toBeNull();
    done();
  });

  it('start at a bell, get out of the way, and look who that was', () => {
    const tones = createToneRamp();
    const ti = new Villager(TI);
    const view = new VillagersView([ti], tones);
    const seen: (ExpressionId | null)[] = [];
    ti.aside.hear();
    ti.aside.leave(TI, TI.x + 1.2, TI.z, 0);
    for (let time = 0; time < 2; time += DT) {
      ti.aside.fade(DT);
      ti.makeRoom(DT, { x: TI.x, z: TI.z + 3, riding: true }, () => 0);
      view.step(DT);
      view.interpolate(1);
      const face = view.expressionOf('ti');
      if (seen.at(-1) !== face) seen.push(face);
    }
    expect(seen.slice(0, 2)).toEqual(['surprised', 'curious']);
    expect(seen.slice(2)).not.toContain('surprised');
    view.dispose();
    tones.dispose();
  });

  it.each(['standing', 'walking'])(
    'are drawn where they go for a bell, in every picture: %s',
    (how) => {
      const ti = new Villager(TI);
      if (how === 'walking') {
        ti.setOut({ x: TI.x, z: TI.z, yaw: 0 }, 0);
        ti.walkTo({ x: TI.x, z: TI.z - 0.02, yaw: 0 }, 0, 1.2);
      }
      const { x, z } = ti.placement;
      ti.aside.leave({ x, z }, x + 1.2, z, 0);
      const drawn = { x, y: 0, z };
      const seen: number[] = [];
      // So that a picture falls now here and now there between two steps, and some steps have none.
      for (let step = 0, time = 0; time < 4; time += DT * 0.9) {
        for (; step * DT <= time; step += 1)
          ti.makeRoom(DT, { x, z: z + (time < 1.5 ? 1 : 30), riding: true }, () => 0);
        ti.positionAt(time / DT - (step - 1), drawn);
        expect(drawn.z).toBeCloseTo(z);
        seen.push(drawn.x - x);
      }
      const farthest = seen.indexOf(Math.max(...seen));
      expect(seen[farthest]).toBeCloseTo(1.2);
      // Out in one go and back in one go, never to and fro.
      const strides = seen.slice(1).map((at, index) => at - (seen[index] ?? 0));
      expect(Math.min(...strides.slice(0, farthest))).toBeGreaterThan(-1e-9);
      expect(Math.max(...strides.slice(farthest))).toBeLessThan(1e-9);
      expect(Math.max(...strides.map(Math.abs))).toBeLessThan(FOLK_CONFIG.bell.hurry * DT * 1.01);
      expect(ti.aside.active).toBe(false);
      expect(seen.at(-1)).toBeCloseTo(0);
    },
  );

  it('show what is on their heart until it is over', () => {
    const { view, run, done } = showing();
    const arm = view.object.getObjectByName('villager-na-right-arm');
    // She has only just waved; now a finger wags.
    view.greet('na');
    view.express('na', 'scolding');
    run(0.5);
    expect(view.expressionOf('na')).toBe('scolding');
    const raised = arm?.rotation.x ?? 0;
    expect(raised).toBeGreaterThan(0.6);
    // That somebody else has nothing on theirs is no reason to stop.
    view.express('ti', null);
    run(0.2);
    expect(view.expressionOf('na')).toBe('scolding');
    view.express('na', null);
    run(1);
    expect(view.expressionOf('na')).not.toBe('scolding');
    expect(arm?.rotation.x ?? 0).toBeLessThan(0.3);
    done();
  });
});
