import { describe, expect, it } from 'vitest';
import { LESSON_IDS, type LessonId } from '../../src/data/missions';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import type { SoundRequest } from '../../src/game/systems/SoundDirector';
import { PAGODA_GATE, PRAYER_CUSHION } from '../../src/game/world/countryside/pagodaLayout';
import { FEAST_GATE, insideIslet, KITE_STAND } from '../../src/game/world/countryside/isletLayout';
import { NORTH_WHARF, SOUTH_WHARF } from '../../src/game/world/countryside/riverLayout';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { NEIGHBORHOOD_BICYCLE } from '../../src/game/world/neighborhood/neighborhoodPlay';
import { DT, playHamlet } from './hamletPlay';
import { createNeighborhoodNav } from './neighborhoodMap';
import { playAlone } from './playAlone';

const { nav } = createNeighborhoodNav();
const { ferry } = NEIGHBORHOOD_PASTIMES;

/** A visit of somebody who knows the controls, with what they learned before. */
function visit(...lessons: LessonId[]) {
  const progress = new ProgressSystem();
  for (const lesson of [...LESSON_IDS.slice(0, 5), ...lessons]) progress.learn(lesson);
  const heard = new Set<string>();
  const sounds: SoundRequest[] = [];
  const game = playHamlet(nav, progress, {
    onSound: (sound) => {
      heard.add(sound.cue);
      sounds.push(sound);
    },
  });
  return { ...game, progress, heard, sounds };
}

/** Waits on the landing for the ferry, and calls for it if it is on the other side. */
function awaitFerry({ step, until, hud }: ReturnType<typeof visit>): void {
  if (hud().prompt?.action === 'call') step({ interactPressed: true });
  until('the ferry is offered', () => hud().prompt?.action === 'ferry', 60);
}

describe('over the river', () => {
  it('goes by ferry with the bicycle: it leaks, one bails, and the islet can be explored', () => {
    const game = visit();
    const { goTo, step, run, until, hud, info, read, progress, heard } = game;
    const { board } = ferry?.village ?? { board: { x: 0, z: 0 } };
    goTo(NEIGHBORHOOD_BICYCLE.x + 0.8, NEIGHBORHOOD_BICYCLE.z);
    until('the bicycle is offered', () => hud().prompt?.action === 'mount', 2);
    step({ interactPressed: true });
    goTo(-70, 6);
    goTo(board.x + 1, board.z, false, 1.4);
    awaitFerry(game);
    expect(hud()).toMatchObject({ riding: true, prompt: { target: 'islet' } });
    step({ interactPressed: true });
    run(0.2);
    // Aboard: off the saddle, and told how the crossing goes.
    expect(hud()).toMatchObject({ riding: false, pastime: { id: 'ferry', line: 'board' } });
    let [bailed, last] = [0, read('x')];
    for (let i = 0; i < 40 / DT && hud().pastime !== null; i += 1) {
      const bails = hud().prompt?.action === 'bail' && i % 20 === 0;
      if (bails) bailed += 1;
      // Nobody walks off a boat, nor throws their sandals from it.
      step({ moveX: 1, sprint: true, throwPressed: i === 200, interactPressed: bails });
      if (hud().pastime !== null) expect(Math.abs(read('x') - last)).toBeLessThan(0.2);
      last = read('x');
    }
    expect(bailed).toBeGreaterThan(3);
    expect(hud().sandals).toBe(2);
    expect(heard).toContain('splash');
    expect(heard).toContain('oar');
    // Ashore, and back in the saddle.
    expect(progress.hasLesson('cross-river')).toBe(true);
    expect(read('x')).toBeLessThan(-170);
    expect(hud().riding).toBe(true);
    goTo(-188, 2.4, false, 1.2);
    expect(insideIslet(read('x'), read('z'))).toBeGreaterThan(5);
    // The way back to the safe spot is as short as ever, and the ferry is there again.
    run(0.4);
    step({ resetPressed: true });
    run(0.2);
    expect(Math.abs(read('x'))).toBeLessThan(1);
    expect(info()['ride.riding'] ?? false).toBe(false);
    expect(hud().pastime).toBeNull();
  });

  it('is a calm crossing for whoever has been there, and leads to the kites', () => {
    const game = visit('cross-river');
    const { goTo, step, run, until, hud, progress, read } = game;
    const { board } = ferry?.village ?? { board: { x: 0, z: 0 } };
    goTo(board.x, board.z);
    awaitFerry(game);
    step({ interactPressed: true });
    until('the far side', () => progress.hasLesson('cross-river') && read('x') < -172, 40);
    expect(hud().pastime?.id ?? 'none').toBe('none');
    goTo(-186, 0);
    goTo(KITE_STAND.x + 0.4, KITE_STAND.z + 1.1, true, 0.5);
    until('a kite is offered', () => hud().prompt?.action === 'launch', 2);
    step({ interactPressed: true });
    run(3, { moveY: -1, sprint: true });
    expect(hud().pastime).toMatchObject({ id: 'kite' });
    expect(hud().pastime?.count ?? 0).toBeGreaterThan(6);
  });

  it('is fetched by the nearest boat where the ferry is away, bicycle and all', () => {
    const game = visit('cross-river');
    const { goTo, step, run, until, hud, info, read, sounds, progress } = game;
    const { stalls, altar } = NEIGHBORHOOD_PASTIMES.gifts;
    const [stall] = stalls;
    if (!stall || !altar) throw new Error('Nowhere to get or to put a gift');
    const { board } = ferry?.village ?? { board: { x: 0, z: 0 } };
    goTo(NEIGHBORHOOD_BICYCLE.x + 0.8, NEIGHBORHOOD_BICYCLE.z);
    until('the bicycle is offered', () => hud().prompt?.action === 'mount', 2);
    step({ interactPressed: true });
    // Past the stall at the end of the road: they get off to buy a basket, and on again.
    progress.purse.earn('tea', 50_000);
    goTo(stall.x + 1, stall.z + 1.2);
    until('there is a stall', () => hud().prompt?.action === 'shop', 2);
    step({ interactPressed: true });
    until('a basket is held up', () => hud().prompt?.action === 'gift', 4);
    expect(hud()).toMatchObject({ riding: false, pastime: { id: 'shop' } });
    step({ interactPressed: true });
    until('they ride on', () => hud().riding, 6);
    const { gift } = progress.purse;
    expect(gift).not.toBeNull();
    goTo(-73, 6);
    until('they are told where it goes', () => hud().pastime?.id === 'gift', 6);
    expect(hud()).toMatchObject({ riding: true, pastime: { line: gift } });
    // To the end of the landing, where a boat comes that is not the ferry.
    goTo(board.x - 3, board.z - 0.8, false, 1.2);
    until('the ferry is away', () => hud().prompt?.action === 'call', 90);
    step({ interactPressed: true });
    run(0.3);
    expect(hud()).toMatchObject({ riding: true, prompt: null, pastime: { id: 'lift' } });
    expect(['called', 'near']).toContain(hud().pastime?.line);
    until(
      'somebody is there',
      () => hud().prompt?.action === 'lift' || hud().prompt?.action === 'ferry',
      70,
    );
    expect(hud().prompt?.action).toBe('lift');
    expect(['north', 'south']).toContain(hud().prompt?.target);
    step({ interactPressed: true });
    run(0.2);
    expect(hud()).toMatchObject({ riding: false, pastime: { id: 'lift', line: 'board' } });
    until('it is over', () => hud().pastime?.id !== 'lift', 110);
    expect(insideIslet(read('x'), read('z'))).toBeGreaterThan(-13);
    expect(hud().riding).toBe(true);
    expect(info()['river.called']).toBe(0);

    // Back in the saddle on the boards of the wharf, and off it over its walk.
    expect(read('y')).toBeGreaterThan(0.2);
    const wharf = read('z') > 6 ? SOUTH_WHARF : NORTH_WHARF;
    goTo(wharf.x, wharf.z, false, 0.6);
    goTo(wharf.x - 7, wharf.z, false, 0.8);

    // The feast is heard over there: a band that plays on, no longer the tune.
    goTo(-190, 6);
    run(0.5);
    const band = sounds.filter(({ cue }) => cue === 'feast');
    expect(band.length).toBeGreaterThan(0);
    expect(band.at(-1)?.gain ?? 0).toBeGreaterThan(0.05);

    // And the basket is still there to be put onto the altar of the family.
    goTo(FEAST_GATE.x, 5, true, 1);
    goTo(FEAST_GATE.x, altar.z + 4, true, 1);
    step({ jumpPressed: true });
    goTo(altar.x, altar.z, false, 0.6);
    until('it can be given', () => hud().prompt?.action === 'present', 2);
    step({ interactPressed: true });
    until('the family says thank you', () => progress.hasLesson('bring-offering'), 15);
  }, 40000);
});

describe('at the pagoda', () => {
  it('a monk chants: faintly at the gate, clearly in the hall, loudest while one prays', () => {
    const { goTo, step, run, until, hud, sounds } = visit();
    /** How loud the chanting is by now, as the last half second had it; 0 if there is none. */
    const chanting = (): number => {
      sounds.length = 0;
      run(0.5);
      const heard = sounds.filter(({ cue }) => cue === 'chant');
      expect(heard.every(({ held }) => held === true)).toBe(true);
      return heard.at(-1)?.gain ?? 0;
    };
    expect(chanting()).toBe(0);
    for (const x of [20, 90, PAGODA_GATE.x + 6]) goTo(x, 6, true, 1);
    expect(chanting()).toBe(0);
    goTo(PAGODA_GATE.x + 6, PAGODA_GATE.z);
    const atTheGate = chanting();
    expect(atTheGate).toBeGreaterThan(0.02);
    goTo(PAGODA_GATE.x - 8, PAGODA_GATE.z + 3);
    goTo(PRAYER_CUSHION.x + 6, PRAYER_CUSHION.z);
    goTo(PRAYER_CUSHION.x, PRAYER_CUSHION.z, false, 0.3);
    const inTheHall = chanting();
    expect(inTheHall).toBeGreaterThan(atTheGate * 3);
    until('one can kneel', () => hud().prompt?.action === 'kneel', 2);
    step({ interactPressed: true });
    run(3);
    const praying = chanting();
    expect(hud().pastime?.id).toBe('worship');
    expect(praying).toBeGreaterThan(inTheHall * 1.4);
    // It comes from where the monk sits, to one side, and the wooden fish with it.
    expect(sounds.some(({ cue }) => cue === 'woodfish')).toBe(true);
    // Often enough that it never breaks off.
    expect(sounds.filter(({ cue }) => cue === 'chant').length).toBeGreaterThanOrEqual(4);
  });
});

describe('Vàng, and whoever presses against the wall beside its gate', () => {
  it('comes round the wall and has them by the shorts, wherever they stand', () => {
    for (const [x, z] of [
      [-2.252, -17.405],
      [-3, -17.4],
    ] as const) {
      const { until, ask, scene } = playAlone({ x, z });
      until('Vàng has them', () => ask('vang.state') === 'TUG', 8);
      expect(ask('vang.reason')).toBe('caught');
      scene.dispose();
    }
  });
});
