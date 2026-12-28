import { afterEach, describe, expect, it, vi } from 'vitest';
import { DRUM_CONFIG } from '../../src/data/pastimes';
import { SCHOOL_VOICES } from '../../src/game/audio/recordings';
import { SCHOOL_PLAN as PLAN } from '../../src/game/world/countryside/schoolPlan';
import { VERANDA_FLOOR } from '../../src/game/world/kit/countryHouseFrame';
import { playAlone, type Alone } from './playAlone';

vi.setConfig({ testTimeout: 120_000 });

const open: (() => void)[] = [];
afterEach(() => {
  for (const close of open.splice(0)) close();
});

const { room, keeper } = PLAN;

/** The hamlet at an hour, with a player who stands somewhere at the school. */
function atSchool(time: number, spot: { x: number; z: number; yaw?: number }): Alone {
  const game = playAlone(spot);
  open.push(() => {
    game.scene.dispose();
  });
  game.progress.clock.restore({ day: 1, time });
  game.run(0.5);
  return game;
}

const heard = ({ sounds }: Alone, cue: string) => sounds.filter((sound) => sound.cue === cue);

describe('the village school, played', () => {
  it('can be walked into, where the class stands up and then goes on reading', () => {
    const game = atSchool(212, { x: room.porch.x, z: room.porch.z + 1.4 });
    const { ask, read, run, towards, until } = game;
    expect(ask('school.part')).toBe('lesson');
    const goTo = ({ x, z }: { x: number; z: number }): void => {
      for (let step = 0; step < 600; step += 1) {
        if (Math.hypot(read('x') - x, read('z') - z) < 0.25) return;
        run(1 / 60, towards(x, z));
      }
      throw new Error(`Stuck at ${String(read('x'))} ${String(read('z'))}`);
    };
    goTo(room.porch);
    expect(ask('school.greeting')).toBe(false);
    goTo(room.entry);
    expect(read('y')).toBeCloseTo(VERANDA_FLOOR, 1);
    expect(ask('school.greeting')).toBe(true);
    // To the last row along the aisle, and not through a desk.
    goTo(room.aisle);
    goTo({ x: room.aisle.x + 2.6, z: room.aisle.z });
    run(1.5, towards(read('x'), read('z') + 5));
    expect(Math.abs(read('z') - room.aisle.z)).toBeLessThan(0.5);
    until('they read', () => ask('school.stage') === 'read', 30);
    game.sounds.length = 0;
    run(2);
    const reading = heard(game, SCHOOL_VOICES.reading);
    expect(reading.length).toBeGreaterThan(10);
    expect(reading.every(({ held, from = -1 }) => held && from >= 0 && from < 8)).toBe(true);
    expect(Math.max(...reading.map(({ gain }) => gain))).toBeGreaterThan(0.4);
  });

  it('runs out at nine strokes of the player’s, with a hooray, and is heard all over the yard', () => {
    const { x, z, yaw } = keeper.drum;
    const game = atSchool(236, { x, z, yaw });
    const { ask, hud, run, sounds } = game;
    expect(hud().prompt?.target).toBe('drum');
    run(3);
    sounds.length = 0;
    for (let beat = 0; beat < DRUM_CONFIG.beats; beat += 1) {
      run(1 / 60, { interactPressed: true });
      run(0.6);
    }
    expect(hud().pastime?.line).toBe('out');
    expect(heard(game, 'drum').length).toBeGreaterThanOrEqual(DRUM_CONFIG.beats);
    expect(heard(game, SCHOOL_VOICES.cheer)).toHaveLength(1);
    expect(String(ask('school.moods'))).toContain('lesson');
    run(14);
    expect(String(ask('school.moods'))).not.toContain('lesson');
    expect(ask('school.teacher')).toMatch(/running|scold/);
    const noise = heard(game, SCHOOL_VOICES.yard);
    expect(noise.length).toBeGreaterThan(50);
    expect(noise.at(-1)?.gain).toBeGreaterThan(noise[0]?.gain ?? 1);
  });

  it('plays to be heard in the break: the rope, the shuttlecock, and all of them together', () => {
    const [turner] = PLAN.games.rope.turners;
    const game = atSchool(150, { x: turner?.x ?? 0, z: (turner?.z ?? 0) + 2 });
    game.run(12);
    expect(heard(game, 'rope').length).toBeGreaterThan(7);
    expect(heard(game, SCHOOL_VOICES.yard).length).toBeGreaterThan(80);
    expect(heard(game, SCHOOL_VOICES.reading)).toHaveLength(0);
  });

  it('is over at once when it is Tết, and nobody beats a drum for it', () => {
    const { yard } = PLAN.teacher;
    const game = atSchool(125, yard);
    expect(game.ask('school.part')).toBe('lesson');
    game.scene.setTet({ on: true, year: 2027 });
    game.sounds.length = 0;
    game.run(14);
    expect(game.ask('school.part')).toBe('closed');
    expect(heard(game, 'drum')).toHaveLength(0);
    // They were seen: so they get up and walk home, one by one.
    expect(String(game.ask('school.moods')).match(/running/g)?.length).toBeGreaterThan(3);
  });

  it('is empty at night', () => {
    const game = atSchool(800, { x: 0, z: 0 });
    game.run(1);
    expect(game.read('school.present')).toBe(0);
  });
});
