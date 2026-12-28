import { describe, expect, it } from 'vitest';
import { SCHOOL } from '../../src/data/school';
import { SCHOOL_VOICES } from '../../src/game/audio/recordings';
import { School } from '../../src/game/school/School';
import { Hush } from '../../src/game/systems/Hush';
import { SoundDirector, type SoundRequest } from '../../src/game/systems/SoundDirector';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { SCHOOL_PLAN as PLAN } from '../../src/game/world/countryside/schoolPlan';
import { SchoolSounds } from '../../src/scenes/SchoolSounds';
import { createFakeAssets } from './fakeAssets';

const DT = 1 / 60;
const area = createNeighborhood(createFakeAssets());
const IN_THE_YARD = { x: 132, z: -8 };

/** Everything heard at the school from an hour of the day on, by whoever stands at a place. */
function heardFrom(hour: number, seconds: number, { x, z } = IN_THE_YARD): SoundRequest[] {
  const hush = new Hush();
  const school = new School({
    plan: PLAN,
    world: area.world,
    hush,
    ways: null,
    onStroke: () => undefined,
    onCheer: () => undefined,
  });
  const heard: SoundRequest[] = [];
  const director = new SoundDirector(
    (sound) => heard.push(sound),
    () => 0.5,
  );
  const sounds = new SchoolSounds(school, director);
  director.listen(x, z, 0);
  // The game begins behind a dark screen, where everybody is put where they are at that hour.
  hush.blind = true;
  school.step(DT, hour, { x: -400, z: 400 });
  hush.blind = false;
  for (let step = 0; step < seconds / DT; step += 1) {
    school.step(DT, hour + step * DT, { x: -400, z: 400 });
    sounds.step();
    director.step(DT);
  }
  return heard;
}

const loudest = (heard: readonly SoundRequest[], cue: SoundRequest['cue']): number =>
  Math.max(0, ...heard.filter((sound) => sound.cue === cue).map(({ gain }) => gain));

describe('what is heard of the school', () => {
  it('has children shouting in a break, with the rope and the shuttlecock among them', () => {
    const heard = heardFrom(150, 20);
    const yard = heard.filter(({ cue }) => cue === SCHOOL_VOICES.yard);
    expect(yard.every(({ held }) => held)).toBe(true);
    // Asked for without a gap that would make it fade.
    expect(yard.length).toBeGreaterThan(150);
    expect(loudest(heard, SCHOOL_VOICES.yard)).toBeGreaterThan(0.9);
    expect(loudest(heard, 'rope')).toBeGreaterThan(0);
    expect(loudest(heard, 'ball-tap')).toBeGreaterThan(0);
    expect(loudest(heard, SCHOOL_VOICES.reading)).toBe(0);
  });

  it('is quiet in the yard during a lesson, and the class reads aloud and claps', () => {
    const heard = heardFrom(230, 45, PLAN.room.aisle);
    expect(loudest(heard, SCHOOL_VOICES.reading)).toBeGreaterThan(0.5);
    expect(loudest(heard, 'claps')).toBeGreaterThan(0);
    expect(loudest(heard, 'rope')).toBe(0);
    // Whoever reads begins at the first line, and stops before the recording goes round.
    const lines = heard.filter(({ cue }) => cue === SCHOOL_VOICES.reading);
    expect(lines[0]?.from).toBeLessThan(0.2);
    expect(Math.max(...lines.map(({ from }) => from ?? 0))).toBeLessThan(8);
  });

  it('is not heard from far away, nor when nobody is there', () => {
    expect(heardFrom(150, 5, { x: 0, z: 0 })).toEqual([]);
    expect(heardFrom(SCHOOL.holiday, 5)).toEqual([]);
  });
});
