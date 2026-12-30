import { describe, expect, it } from 'vitest';
import type { ShownKid, ShownVictim } from '../../src/game/entities/Heist/ShownCrew';
import { Kid } from '../../src/game/pastimes/football/Kid';
import type { HeistWord } from '../../src/game/pastimes/heist/HeistCrew';
import { HeistTalk } from '../../src/scenes/heist/HeistTalk';

const STEP = 0.1;
const NEAR = { x: 0, z: 2 };

const child = (who: number, word: HeistWord): ShownKid => ({
  ...{ body: new Kid(0, 0, 0), who, mood: 'idle', since: 0, walks: false },
  ...{ flees: word === 'run', target: null, word },
});
const victims = (...words: ('lost' | 'found' | null)[]): ShownVictim[] =>
  words.map((word, who) => ({
    ...{ body: new Kid(0, 0, 0), who, mood: 'hopping', since: 0, walks: false },
    ...{ shod: word === 'found', word },
  }));

function setUp(position = NEAR) {
  const said: string[] = [];
  const talk = new HeistTalk(
    ({ line }) => {
      said.push(line);
    },
    { position },
  );
  const run = (seconds: number, kids: ShownKid[], others: ShownVictim[], gone = -1): void => {
    for (let time = 0; time < seconds; time += STEP)
      talk.step(STEP, kids, others, (index) => index === gone);
  };
  return { said, run };
}

describe('what is said round lấy lại dép', () => {
  it('is said once, and by one at a time', () => {
    const { said, run } = setUp();
    run(2, [], victims('lost', 'lost', null));
    expect(said).toEqual(['heist-lost-1']);
    run(10, [], victims('lost', 'lost', null));
    expect(said).toHaveLength(1);
  });

  it('has thanks right after a complaint, but not from all three at once', () => {
    const { said, run } = setUp();
    run(0.5, [], victims(null, null, 'lost'));
    run(0.5, [], victims('found', 'found', 'found'));
    expect(said).toEqual(['heist-lost-3', 'heist-found-1']);
    run(8, [], victims(null, null, null));
    run(0.5, [], victims(null, 'found', null));
    expect(said.at(-1)).toBe('heist-found-2');
  });

  it('has a warning before anything else, and a plan only when it is quiet', () => {
    const { said, run } = setUp();
    run(0.5, [], victims('lost', null, null));
    run(0.5, [child(64, 'lure')], victims(null, null, null));
    expect(said).toEqual(['heist-lost-1']);
    run(0.5, [child(64, 'run')], victims(null, null, null));
    expect(said).toEqual(['heist-lost-1', 'heist-run']);
  });

  it('is not heard from far away, nor from somebody who has gone home', () => {
    const far = setUp({ x: 0, z: 40 });
    far.run(1, [child(64, 'run')], victims('lost', 'found', null));
    expect(far.said).toEqual([]);
    const home = setUp();
    home.run(1, [], victims('lost', null, null), 0);
    expect(home.said).toEqual([]);
  });
});
