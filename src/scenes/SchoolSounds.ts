import { SCHOOL } from '../data/school';
import { SCHOOL_VOICES } from '../game/audio/recordings';
import type { PupilMood } from '../game/school/roster';
import { marblesClicked, ropeTurns } from '../game/school/recessClocks';
import type { School } from '../game/school/School';
import type { SoundDirector } from '../game/systems/SoundDirector';

/** Distances in meters, times in seconds. */
const VOICES = {
  /** The yard at play is heard down the road, and is as loud as it gets with so many in it. */
  yard: { every: 0.1, reach: { near: 9, far: 58 }, many: 9 },
  /** The class that reads aloud is heard through the windows. */
  reading: { every: 0.1, reach: { near: 3.5, far: 24 } },
  /** They breathe at the end of the last line, and that is where it stops. */
  breath: 0.5,
  rope: { reach: { near: 2.5, far: 17 }, gain: 0.8 },
  shuttle: { reach: { near: 2.5, far: 17 }, gain: 0.9 },
  marbles: { reach: { near: 1.5, far: 9 }, gain: 0.5 },
  claps: { reach: { near: 4, far: 24 } },
} as const;
/** What is heard of somebody in the yard: whoever reads there, or does gymnastics, is quiet. */
const QUIET: readonly (PupilMood | 'idle' | 'running')[] = ['lesson', 'drill', 'read', 'idle'];

/**
 * What is heard of the school beside its drum: the children in the yard, more of them the more
 * there are, the class that reads together and claps for whoever knew the answer, and the rope,
 * the shuttlecock and the marbles. It reads the school after each step and changes nothing in it.
 */
export class SchoolSounds {
  readonly #school: School;
  readonly #sounds: SoundDirector;
  #turns = 0;
  #clicks = 0;
  #claps = 0;
  #kicked = false;

  constructor(school: School, sounds: SoundDirector) {
    this.#school = school;
    this.#sounds = sounds;
  }

  step(): void {
    this.#hearYard();
    this.#hearClass();
    this.#hearGames();
  }

  #hearYard(): void {
    const { pupils, plan } = this.#school;
    let playing = 0;
    pupils.forEach(({ mood }, index) => {
      if (!this.#school.isAway(index) && !QUIET.includes(mood)) playing += 1;
    });
    if (playing === 0) return;
    const { every, reach, many } = VOICES.yard;
    const { minX, maxX, minZ, maxZ } = plan.yard;
    this.#sounds.at(
      SCHOOL_VOICES.yard,
      { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 },
      ...[{ gain: Math.min(playing / many, 1), key: 'school-yard', every, reach, held: true }],
    );
  }

  #hearClass(): void {
    const { classwork, plan, seated, clock } = this.#school;
    const claps = Math.floor(clock * SCHOOL.claps);
    const clapped = claps !== this.#claps;
    this.#claps = claps;
    if (!this.#school.attentive || seated.length === 0) return;
    const { what, since, left } = classwork.stage;
    const here = plan.room.aisle;
    if (what === 'read') {
      const { every, reach } = VOICES.reading;
      const gain = left < VOICES.breath ? 0.03 : seated.length / SCHOOL.pupils.length;
      const choice = { gain, key: 'school-reading', every, reach, held: true, from: since };
      this.#sounds.at(SCHOOL_VOICES.reading, here, choice);
    } else if (what === 'clap' && clapped) {
      this.#sounds.at('claps', here, { ...VOICES.claps, rate: this.#sounds.vary(0.14) });
    }
  }

  #hearGames(): void {
    const { plan, clock, shuttle } = this.#school;
    const { rope, shuttle: ring, marbles } = plan.games;
    const turns = ropeTurns(clock);
    const clicks = marblesClicked(clock);
    const kicked = shuttle.justKicked;
    const [turner, other] = rope.turners;
    if (turns !== this.#turns && turner && other && this.#school.playing('rope').length === 4) {
      const middle = { x: (turner.x + other.x) / 2, z: turner.z };
      this.#sounds.at('rope', middle, { ...VOICES.rope, rate: this.#sounds.vary(0.1) });
    }
    if (clicks !== this.#clicks && this.#school.playing('marbles').length === 2)
      this.#sounds.at('clink', marbles.hole, { ...VOICES.marbles, rate: 1.25 });
    if (kicked && !this.#kicked && this.#school.playing('shuttle').length === ring.length)
      this.#sounds.at('ball-tap', shuttle.position, { ...VOICES.shuttle, rate: 1.7 });
    [this.#turns, this.#clicks, this.#kicked] = [turns, clicks, kicked];
  }
}
