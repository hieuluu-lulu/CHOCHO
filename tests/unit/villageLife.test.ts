import { describe, expect, it } from 'vitest';
import { LESSON_IDS, type LessonId } from '../../src/data/missions';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import type { SoundRequest } from '../../src/game/systems/SoundDirector';
import { PAGODA_GATE, PRAYER_CUSHION } from '../../src/game/world/countryside/pagodaLayout';
import { insideIslet, KITE_STAND } from '../../src/game/world/countryside/isletLayout';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { NEIGHBORHOOD_BICYCLE } from '../../src/game/world/neighborhood/neighborhoodPlay';
import { DT, playHamlet } from './hamletPlay';
import { createNeighborhoodNav } from './neighborhoodMap';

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

describe('over the river', () => {
  it('goes by ferry with the bicycle: it leaks, one bails, and the islet can be explored', () => {
    const { goTo, step, run, until, hud, info, read, progress, heard } = visit();
    const { board } = ferry?.village ?? { board: { x: 0, z: 0 } };
    goTo(NEIGHBORHOOD_BICYCLE.x + 0.8, NEIGHBORHOOD_BICYCLE.z);
    until('the bicycle is offered', () => hud().prompt?.action === 'mount', 2);
    step({ interactPressed: true });
    goTo(-70, 6);
    goTo(board.x + 1, board.z, false, 1.4);
    until('the ferry is offered', () => hud().prompt?.action === 'ferry', 2);
    expect(hud()).toMatchObject({ riding: true, prompt: { target: 'islet' } });
    step({ interactPressed: true });
    run(0.2);
    // Aboard: off the saddle, and told how the crossing goes.
    expect(hud()).toMatchObject({ riding: false, pastime: { id: 'ferry', line: 'leave' } });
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
    expect(read('x')).toBeLessThan(-140);
    expect(hud().riding).toBe(true);
    goTo(-158, 2.4, false, 1.2);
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
    const { goTo, step, run, until, hud, progress, read } = visit('cross-river');
    const { board } = ferry?.village ?? { board: { x: 0, z: 0 } };
    goTo(board.x, board.z);
    step({ interactPressed: true });
    until('the far side', () => progress.hasLesson('cross-river') && read('x') < -142, 30);
    expect(hud().pastime?.id ?? 'none').toBe('none');
    goTo(-156, 0);
    goTo(KITE_STAND.x + 0.4, KITE_STAND.z + 1.1, true, 0.5);
    until('a kite is offered', () => hud().prompt?.action === 'launch', 2);
    step({ interactPressed: true });
    run(3, { moveY: -1, sprint: true });
    expect(hud().pastime).toMatchObject({ id: 'kite' });
    expect(hud().pastime?.count ?? 0).toBeGreaterThan(6);
  });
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
