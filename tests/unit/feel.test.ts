import { Mesh, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { BARKS } from '../../src/game/audio/recordings';
import { ThirdPersonCamera } from '../../src/game/camera/ThirdPersonCamera';
import { DustPuffs } from '../../src/game/entities/Effects/DustPuffs';
import { EncounterMarkers } from '../../src/game/entities/Markers/EncounterMarkers';
import { PlayerAnimator } from '../../src/game/entities/Player/PlayerAnimator';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import { HEARING, SoundDirector, type SoundRequest } from '../../src/game/systems/SoundDirector';
import { surfaceOf } from '../../src/game/world/createGround';
import { NEIGHBORHOOD_GROUND } from '../../src/game/world/neighborhood/ground';
import { NEIGHBORHOOD_BICYCLE } from '../../src/game/world/neighborhood/neighborhoodPlay';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';
import { createRandom } from '../../src/utils/createRandom';
import { setupField } from './encounterField';
import { DT, playHamlet } from './hamletPlay';
import { createNeighborhoodNav } from './neighborhoodMap';

function directing(seed = 3) {
  const heard: SoundRequest[] = [];
  const director = new SoundDirector((sound) => heard.push(sound), createRandom(seed));
  return { director, heard };
}

describe('what is heard of the play', () => {
  it('is as loud as it is where the player is, and in the middle', () => {
    const { director, heard } = directing();
    expect(director.near('land', { gain: 0.7, rate: 1.1 })).toBe(true);
    expect(heard).toEqual([{ cue: 'land', pan: 0, gain: 0.7, rate: 1.1 }]);
  });

  it('gets quieter with distance, and comes from the side it is on', () => {
    const { director, heard } = directing();
    // The listener looks north, along negative z.
    director.listen(0, 0, 0);
    director.at('yip', { x: 0, z: -HEARING.near });
    director.at('yip', { x: 12, z: 0 });
    director.at('yip', { x: -12, z: 0 });
    director.at('yip', { x: 0, z: -30 });
    const [close, right, left, far] = heard;
    expect([close?.gain, close?.pan]).toEqual([1, 0]);
    expect(right?.pan).toBeCloseTo(HEARING.widest);
    expect(left?.pan).toBeCloseTo(-HEARING.widest);
    expect(right?.gain).toBeLessThan(1);
    expect(far?.gain).toBeLessThan(right?.gain ?? 0);
    expect(Math.abs(far?.pan ?? 1)).toBeLessThan(1e-9);
    // Looking east, what was to the right is ahead, and north is to the left.
    director.listen(0, 0, -Math.PI / 2);
    director.at('yip', { x: 12, z: 0 });
    director.at('yip', { x: 0, z: -12 });
    expect(Math.abs(heard[4]?.pan ?? 1)).toBeLessThan(1e-9);
    expect(heard[5]?.pan).toBeLessThan(-0.5);
    // Beyond earshot there is nothing to hear.
    expect(director.at('yip', { x: 0, z: -HEARING.far })).toBe(false);
    // What is turned up further carries further, and says how far into it it is.
    const reach = { near: 7, far: 78 };
    expect(director.at('feast', { x: 0, z: -HEARING.far }, { reach, held: true, from: 3 })).toBe(
      true,
    );
    expect(heard.at(-1)).toMatchObject({ cue: 'feast', held: true, from: 3 });
    expect(director.at('feast', { x: 0, z: -78 }, { reach })).toBe(false);
    expect(heard).toHaveLength(7);
  });

  it('lets nothing repeat faster than it is told to', () => {
    const { director, heard } = directing();
    const choice = { key: 'paws:vang', every: 0.13 };
    for (let step = 0; step < 60; step += 1) {
      director.near('paws', choice);
      director.near('paws', { key: 'paws:muc', every: 0.5 });
      director.step(DT);
    }
    // One second: eight of the one at the most, two of the other.
    expect(heard.filter(({ cue }) => cue === 'paws')).toHaveLength(10);
    expect(director.due('dust', 1)).toBe(true);
    expect(director.due('dust', 1)).toBe(false);
    director.step(1.01);
    expect(director.due('dust', 1)).toBe(true);
  });

  it("gives a dog the barks of its size, never one twice running, at the dog's own pitch", () => {
    const { director, heard } = directing();
    const small = { id: 'u', voice: { bark: 'small', pitch: 1.6, loudness: 1 } } as const;
    const big = { id: 'vang', voice: { bark: 'big', pitch: 1, loudness: 0.9 } } as const;
    const here = { x: 0, z: 0 };
    for (let bark = 0; bark < 60; bark += 1) {
      expect(director.bark(small, here)).toBe(true);
      // A dog that has only just barked does not bark again at once; another dog may.
      expect(director.bark(small, here)).toBe(false);
      director.bark(big, here);
      director.step(0.35);
    }
    const of = (pitch: number) => heard.filter(({ rate }) => Math.abs(rate - pitch) < pitch * 0.06);
    const [high, low] = [of(1.6), of(1)];
    expect([high.length, low.length]).toEqual([60, 60]);
    for (const [barks, kind] of [
      [high, 'small'],
      [low, 'big'],
    ] as const) {
      barks.slice(1).forEach(({ cue }, index) => {
        expect(cue).not.toBe(barks[index]?.cue);
      });
      expect(new Set(barks.map(({ cue }) => cue))).toEqual(new Set(BARKS[kind]));
      // A little chance in the pitch: not one bark played sixty times.
      expect(new Set(barks.map(({ rate }) => rate.toFixed(3))).size).toBeGreaterThan(20);
    }
    expect(low.every(({ gain }) => gain === 0.9)).toBe(true);
  });
});

describe('dust', () => {
  it('puffs up, drifts out and is gone in half a second, in one mesh', () => {
    const dust = new DustPuffs(createRandom(2));
    expect([dust.object.visible, dust.active, dust.object.count]).toEqual([false, 0, 40]);
    dust.step(1);
    dust.burst(3, 0, -4, 4, 0.2);
    expect(dust.active).toBe(4);
    dust.step(0.15);
    dust.update();
    expect(dust.object.visible).toBe(true);
    const at = new Vector3();
    const size = new Vector3();
    const first = dust.object.instanceMatrix.array;
    at.fromArray(first, 12);
    size.set(first[0] ?? 0, first[1] ?? 0, first[2] ?? 0);
    // Near where it began, off the ground, and of a size that can be seen.
    expect(Math.hypot(at.x - 3, at.z + 4)).toBeLessThan(0.3);
    expect(at.y).toBeGreaterThan(0.05);
    expect(size.length()).toBeGreaterThan(0.03);
    expect(size.length()).toBeLessThan(0.2);
    dust.step(0.45);
    dust.update();
    expect([dust.object.visible, dust.active]).toEqual([false, 0]);
  });

  it('never grows: the oldest puffs make way, and a clear leaves none', () => {
    const dust = new DustPuffs(createRandom(2));
    for (let burst = 0; burst < 30; burst += 1) dust.burst(burst, 0, 0, 6, 0.2);
    expect(dust.active).toBe(40);
    expect(dust.object.count).toBe(40);
    dust.clear();
    dust.step(0.1);
    dust.update();
    expect([dust.active, dust.object.visible]).toEqual([0, false]);
  });
});

describe('what is underfoot', () => {
  it('is paving, a trodden lane or grass, by the plan of the ground', () => {
    const surface = surfaceOf({
      grass: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
      paved: [{ minX: 0, maxX: 2, minZ: 0, maxZ: 2 }],
      earth: [{ minX: 2, maxX: 6, minZ: 0, maxZ: 2 }],
      curbs: [],
      dirt: [],
    });
    expect([surface(1, 1), surface(4, 1), surface(4, 5)]).toEqual(['stone', 'earth', 'grass']);
  });

  it('is told apart in the hamlet: the lanes, the dike road and the grass beside them', () => {
    const surface = surfaceOf(NEIGHBORHOOD_GROUND.plan);
    const found = new Set([surface(0, -10), surface(0, 6), surface(10, -20), surface(-18, -6)]);
    expect(surface(-18, -6)).toBe('grass');
    expect(surface(0, -10)).not.toBe('grass');
    expect(found.size).toBeGreaterThanOrEqual(2);
  });
});

describe('the camera when something goes wrong', () => {
  function shooting() {
    const lens = new PerspectiveCamera(50, 16 / 9, 0.1, 200);
    const open = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
    const rig = new ThirdPersonCamera(lens, new CollisionWorld([], open));
    const target = new Vector3(0, 0, 0);
    rig.snapTo(target, 0);
    const frame = (): Vector3 => {
      rig.follow(DT, target);
      rig.apply(1);
      return lens.position.clone();
    };
    return { rig, frame };
  }

  it('jolts a few centimeters for a quarter of a second, and is steady again', () => {
    const { rig, frame } = shooting();
    const steady = frame();
    rig.jolt(1);
    const thrown = Array.from({ length: 12 }, () => frame().distanceTo(steady));
    expect(Math.max(...thrown)).toBeGreaterThan(0.01);
    // Never far: nobody is made ill by it.
    expect(Math.max(...thrown)).toBeLessThan(0.11);
    for (let i = 0; i < 12; i += 1) frame();
    expect(frame().distanceTo(steady)).toBeLessThan(1e-9);
  });

  it('does not add jolts up beyond the hardest one', () => {
    const { rig, frame } = shooting();
    const steady = frame();
    for (let i = 0; i < 10; i += 1) rig.jolt(1);
    rig.jolt(7);
    expect(frame().distanceTo(steady)).toBeLessThan(0.11);
  });
});

describe("the player's stride and head", () => {
  const running = { horizontalSpeed: PLAYER_CONFIG.sprintSpeed, grounded: true };

  it('counts steps: about two a second walking, more at a sprint, none standing', () => {
    const stepsIn = (speed: number): number => {
      const animator = new PlayerAnimator();
      for (let i = 0; i < 120; i += 1)
        animator.step(DT, { horizontalSpeed: speed, grounded: true });
      return Math.floor(animator.stride / Math.PI);
    };
    const [standing, walking, sprinting] = [
      0,
      PLAYER_CONFIG.walkSpeed,
      PLAYER_CONFIG.sprintSpeed,
    ].map(stepsIn);
    expect(standing).toBe(0);
    expect(walking).toBeGreaterThanOrEqual(3);
    expect(walking).toBeLessThanOrEqual(8);
    expect(sprinting).toBeGreaterThan(walking ?? 0);
    expect(sprinting).toBeLessThanOrEqual(18);
  });

  it('turns the head to what holds the eye, over a moment and no further than a neck goes', () => {
    const animator = new PlayerAnimator();
    animator.lookAt(0.8);
    animator.step(DT, running);
    // Not at once.
    expect(animator.pose.headYaw).toBeGreaterThan(0);
    expect(animator.pose.headYaw).toBeLessThan(0.2);
    for (let i = 0; i < 60; i += 1) animator.step(DT, running);
    expect(animator.pose.headYaw).toBeCloseTo(0.8, 2);
    // Something right behind: over the shoulder, not round the back.
    animator.lookAt(-3);
    for (let i = 0; i < 90; i += 1) animator.step(DT, running);
    expect(animator.pose.headYaw).toBeCloseTo(-1.1, 2);
    animator.lookAt(0);
    for (let i = 0; i < 90; i += 1) animator.step(DT, running);
    expect(animator.pose.headYaw).toBeCloseTo(0, 2);
  });
});

describe('the feel of the play in the hamlet', () => {
  const { nav } = createNeighborhoodNav();
  const listening = (calm = false) => {
    const heard: (SoundRequest & { at: number })[] = [];
    const game: ReturnType<typeof playHamlet> = playHamlet(nav, undefined, {
      calm,
      onSound: (sound) => heard.push({ ...sound, at: game.time() }),
    });
    const cues = (from = 0): string[] => heard.filter(({ at }) => at >= from).map(({ cue }) => cue);
    return { ...game, heard, cues };
  };

  it('is silent while nothing moves, and has a step for every stride once somebody walks', () => {
    const { scene, run, cues, heard } = listening();
    run(3);
    // Except for the fish in the ditch, who do as they like, and the cocks: the sun has just risen.
    const apart = (cue: string): boolean => cue !== 'plop' && !cue.startsWith('crow-');
    expect(cues().filter(apart)).toEqual([]);
    // Up the dike road towards the gate, at a walk and then at a run.
    run(2, { moveY: 1 });
    const walked = cues().filter((cue) => cue.startsWith('step-'));
    expect(walked.length).toBeGreaterThanOrEqual(3);
    expect(walked.length).toBeLessThanOrEqual(8);
    run(2, { moveY: 1, sprint: true });
    const ran = cues(5).filter((cue) => cue.startsWith('step-'));
    expect(ran.length).toBeGreaterThan(walked.length);
    // Steps are the player's own: in the middle, louder at a run, never quite the same pitch.
    const steps = heard.filter(({ cue }) => cue.startsWith('step-'));
    expect(steps.every(({ pan }) => pan === 0)).toBe(true);
    expect(steps.at(-1)?.gain).toBeGreaterThan(steps[0]?.gain ?? 1);
    expect(new Set(steps.map(({ rate }) => rate)).size).toBeGreaterThan(steps.length / 2);
    scene.dispose();
  });

  it('sounds different on the road, in the lane and in the grass', () => {
    const { scene, goTo, cues } = listening();
    goTo(0, -3);
    goTo(0, -16);
    goTo(-12, -30, true, 1.5);
    const grounds = new Set(cues().filter((cue) => cue.startsWith('step-')));
    expect(grounds.size).toBeGreaterThanOrEqual(2);
    scene.dispose();
  });

  it('has a jump and a landing, a sandal that whooshes and slaps, and dust for each', () => {
    const { scene, run, step, cues, info } = listening();
    step({ jumpPressed: true });
    run(1.2);
    expect(cues().filter((cue) => cue === 'jump' || cue === 'land')).toEqual(['jump', 'land']);
    expect(info()['feel.dust']).toBe(0);
    step({ jumpPressed: true });
    run(0.75);
    // Just landed: the dust is still in the air.
    expect(Number(info()['feel.dust'])).toBeGreaterThan(0);
    step({ throwPressed: true });
    run(2.5);
    const thrown = cues().filter((cue) => cue === 'whoosh' || cue === 'slap');
    expect(thrown).toEqual(['whoosh', 'slap']);
    scene.dispose();
  });

  it('has a bicycle that clicks as it rolls, a bell, and a crash with dust; and no steps', () => {
    const game = listening();
    const { scene, goTo, step, run, towards, cues, heard, info, time } = game;
    goTo(NEIGHBORHOOD_BICYCLE.x + 0.9, NEIGHBORHOOD_BICYCLE.z + 0.6, false, 0.4);
    step({ interactPressed: true });
    expect(info().riding).toBe(true);
    const mounted = time();
    run(1);
    // Standing in the saddle nothing is heard; the bell is, once for a press.
    expect(cues(mounted)).toEqual([]);
    step({ interactPressed: true });
    run(0.5);
    expect(cues(mounted)).toEqual(['bell']);

    // West along the dike road: slowly, then as fast as it goes.
    const count = (from: number, to = Infinity): number =>
      heard.filter(({ at, cue }) => at >= from && at < to && cue === 'freewheel').length;
    const ride = (seconds: number, sprint: boolean): void => {
      for (let i = 0; i < seconds / DT; i += 1) step(towards(-60, NEIGHBORHOOD_BICYCLE.z, sprint));
    };
    const slow = time();
    ride(2, false);
    const fast = time();
    ride(1, true);
    const sprinting = time();
    ride(2, true);
    expect(count(slow, fast)).toBeGreaterThanOrEqual(6);
    expect(count(sprinting)).toBeGreaterThan(count(slow, fast));
    // Ten notches a second at the most, each of them soft and in the middle.
    expect(count(sprinting)).toBeLessThanOrEqual(22);
    expect(cues(mounted).some((cue) => cue.startsWith('step-'))).toBe(false);

    // Ridden straight at a pillar of the gate it does not get past it: that is heard, and seen.
    for (let i = 0; i < 60 * 30 && !cues(mounted).includes('crash'); i += 1)
      step(towards(-2.3, 0, true));
    expect(cues(mounted)).toContain('crash');
    expect(Number(info()['feel.dust'])).toBeGreaterThanOrEqual(6);
    scene.dispose();
  });

  it('has Vàng growl, then bark in its own voice from where it stands, with barks that differ', () => {
    const game = listening();
    const { scene, goTo, until, hud, heard, info, run } = game;
    goTo(0, -3);
    goTo(-0.4, -13.8);
    until('Vàng warns', () => hud().warning !== null, 30);
    run(1.2);
    const voice = heard.filter(({ cue }) => cue === 'growl' || cue.startsWith('bark-'));
    expect(voice[0]?.cue).toBe('growl');
    const barks = voice.filter(({ cue }) => cue.startsWith('bark-'));
    expect(barks.length).toBeGreaterThanOrEqual(1);
    // Vàng is off to one side of the camera and a few meters away: neither centred nor full.
    for (const { gain, pan } of barks) {
      expect(gain).toBeGreaterThan(0.2);
      expect(gain).toBeLessThanOrEqual(0.9);
      expect(Math.abs(pan)).toBeLessThanOrEqual(0.85);
    }

    // Into the yard, which is closer than Vàng puts up with.
    until(
      'Vàng gives chase',
      () => {
        game.stepTo(-3.6, -13.8, false);
        return info().encounter === 'escape';
      },
      30,
    );
    run(4);
    const chase = heard.filter(({ cue }) => cue.startsWith('bark-'));
    chase.slice(1).forEach(({ cue, at }, index) => {
      expect(cue).not.toBe(chase[index]?.cue);
      expect(at - (chase[index]?.at ?? 0)).toBeGreaterThanOrEqual(0.3 - 1e-6);
    });
    expect(heard.some(({ cue }) => cue === 'paws')).toBe(true);
    scene.dispose();
  });

  it('has each speaker begin a line in a voice of their own', () => {
    const { scene, goTo, run, step, heard } = listening();
    goTo(0, -3);
    goTo(1.9, -19.6, true, 0.4);
    run(0.2);
    step({ interactPressed: true });
    step({ interactPressed: true });
    step({ interactPressed: true });
    const blips = heard.filter(({ cue }) => cue === 'blip').map(({ rate }) => rate);
    // Tí, Na, Tí.
    expect(blips).toHaveLength(3);
    expect(blips[0]).toBe(blips[2]);
    expect(blips[1]).not.toBe(blips[0]);
    scene.dispose();
  });

  it("turns the player's head to whoever speaks, and back when the talk is over", () => {
    const { scene, goTo, run, step } = listening();
    const head = () => scene.scene.getObjectByName('player-head');
    goTo(0, -3);
    // Past the friends, so that they are behind and to the side when the talk begins.
    goTo(1.9, -19.6, true, 0.4);
    run(0.3);
    const [ti] = NEIGHBORHOOD_STORY.villagers;
    expect(ti?.id).toBe('ti');
    step({ interactPressed: true });
    // The body has turned to Tí already; then Na speaks, who stands beside him.
    step({ interactPressed: true });
    run(1);
    scene.interpolate(1);
    expect(Math.abs(head()?.rotation.y ?? 0)).toBeGreaterThan(0.1);
    step({ skipPressed: true });
    run(1.5);
    scene.interpolate(1);
    expect(Math.abs(head()?.rotation.y ?? 1)).toBeLessThan(0.02);
    scene.dispose();
  });

  it('widens the view with speed and lets it settle again; not for whoever asked for calm', () => {
    const fovAfter = (calm: boolean): number[] => {
      const { scene, run } = listening(calm);
      scene.resize(16 / 9);
      scene.interpolate(1);
      const base = scene.camera.fov;
      run(2.5, { moveY: 1, sprint: true });
      scene.interpolate(1);
      const fast = scene.camera.fov;
      run(3);
      scene.interpolate(1);
      const result = [fast - base, scene.camera.fov - base];
      scene.dispose();
      return result;
    };
    const [wider, settled] = fovAfter(false);
    expect(wider).toBeGreaterThan(2);
    expect(wider).toBeLessThanOrEqual(4);
    expect(Math.abs(settled ?? 1)).toBeLessThan(0.05);
    expect(fovAfter(true)).toEqual([0, 0]);
  });

  it('never spams: five minutes of anything, and nothing comes faster than it may', () => {
    const { scene, step, heard, time } = listening();
    const random = createRandom(11);
    for (let second = 0; second < 300; second += 1) {
      const actions = {
        moveX: random() * 2 - 1,
        moveY: random() * 2 - 1,
        sprint: random() < 0.6,
        lookX: (random() - 0.5) * 0.04,
      };
      for (let frame = 0; frame < 60; frame += 1) {
        step({
          ...actions,
          jumpPressed: random() < 0.01,
          interactPressed: random() < 0.02,
          throwPressed: random() < 0.005,
          skipPressed: random() < 0.01,
        });
      }
    }
    expect(time()).toBeGreaterThan(299);
    expect(heard.length).toBeGreaterThan(200);
    for (const { pan, gain, rate } of heard) {
      expect(Math.abs(pan)).toBeLessThanOrEqual(0.85 + 1e-9);
      expect(gain).toBeGreaterThanOrEqual(0);
      expect(gain).toBeLessThanOrEqual(1);
      expect(rate).toBeGreaterThan(0.5);
      expect(rate).toBeLessThan(2);
    }
    // In no second are there more sounds than a running player and a chasing dog can make.
    const perSecond = new Map<number, number>();
    for (const { at } of heard)
      perSecond.set(Math.floor(at), (perSecond.get(Math.floor(at)) ?? 0) + 1);
    expect(Math.max(...perSecond.values())).toBeLessThanOrEqual(24);
    // No two barks of the game closer together than a dog can bark.
    const barks = heard.filter(({ cue }) => cue.startsWith('bark-'));
    const tooClose = barks.slice(1).filter(({ at }, index) => at - (barks[index]?.at ?? 0) < 0.15);
    expect(tooClose.length).toBeLessThanOrEqual(barks.length * 0.1);
    scene.dispose();
  }, 120_000);
});

describe('the mark over a dog', () => {
  it('warns, then chases, then wonders where the player went, and goes with the game', () => {
    // A long, tall wall north of where Vàng lives, to get out of its sight behind.
    const wall: Solid = {
      kind: 'box',
      x: 0,
      z: -6,
      halfX: 9,
      halfZ: 0.3,
      yaw: 0,
      minY: 0,
      maxY: 3,
    };
    const { encounters, teaseVang, until, stand, dog, results } = setupField({ solids: [wall] });
    const markers = new EncounterMarkers(encounters);
    const mark = markers.object.getObjectByName('dog-mark');
    if (!(mark instanceof Mesh)) throw new Error('No mark');
    const look = (): unknown => {
      markers.update(0, 1);
      return markers.mood;
    };
    expect(look()).toBeNull();
    expect(mark.visible).toBe(false);

    teaseVang();
    expect(look()).toBe('warn');
    const exclamation: unknown = mark.geometry;
    until('the chase', () => encounters.kind === 'escape');
    expect(look()).toBe('chase');
    expect(mark.geometry).toBe(exclamation);
    // It floats over the dog's back, wherever the dog is.
    const { x, z } = dog('vang').body.position;
    expect([mark.position.x, mark.position.z]).toEqual([x, z]);
    expect(mark.position.y).toBeGreaterThan(dog('vang').profile.height);

    stand(0, -16);
    until('Vàng searches', () => dog('vang').brain.state === 'SEARCH');
    expect(look()).toBe('search');
    expect(mark.geometry).not.toBe(exclamation);
    // A question mark keeps its face to the camera, swaying a little, whenever it is looked at.
    for (const time of [0, 0.7, 1.9, 4.2]) {
      markers.update(time, 1, 2);
      expect(Math.abs(mark.rotation.y - 2)).toBeLessThanOrEqual(0.5);
    }

    until('the end', () => results.length > 0);
    expect(look()).toBeNull();
    expect(mark.visible).toBe(false);
  });
});
