import { describe, expect, it } from 'vitest';
import type { Word } from '../../src/data/words';
import { StockTalk } from '../../src/scenes/stock/StockTalk';

const STALL = { x: 0, z: 0 };

function market() {
  const world = { day: 1, free: true };
  const said: Word[] = [];
  const talk = new StockTalk({
    stall: STALL,
    calls: () => world.free,
    day: () => world.day,
    say: (word) => void said.push(word),
  });
  return { world, said, talk };
}

describe('what o Lành calls out', () => {
  it('is said once a day to whoever comes by', () => {
    const { world, said, talk } = market();
    talk.step({ x: 20, z: 0 });
    expect(said).toEqual([]);
    talk.step({ x: 6, z: 0 });
    talk.step({ x: 1, z: 0 });
    expect(said.map(({ who, line }) => [who, line])).toEqual([['o-lanh', 'stock-call']]);
    world.day = 2;
    talk.step({ x: 6, z: 0 });
    expect(said).toHaveLength(2);
  });

  it('is not said to somebody who has just handed a pig over to her', () => {
    const { world, said, talk } = market();
    world.free = false;
    talk.step({ x: 6, z: 0 });
    talk.step({ x: 1.5, z: 0 });
    world.free = true;
    talk.step({ x: 1.5, z: 0 });
    talk.step({ x: 6, z: 0 });
    expect(said).toEqual([]);
  });
});
