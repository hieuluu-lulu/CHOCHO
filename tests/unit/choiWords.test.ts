import { describe, expect, it } from 'vitest';
import { CHOI_CARDS, CHOI_CONFIG, type ChoiLine } from '../../src/data/choi';
import { CHOI_ART } from '../../src/data/choiArt';
import { SHEET } from '../../src/data/choiArt/pen';
import { LANTERN_KINDS, LANTERN_STEPS } from '../../src/data/fair';
import { Overheard } from '../../src/game/pastimes/fair/Overheard';
import { stringsOf } from '../../src/ui/strings';
import { enFair } from '../../src/ui/strings/enFair';
import { viFair } from '../../src/ui/strings/viFair';

/** Everything the game may say, once each: the compiler sees to it that none is forgotten. */
const CHOI_LINES: Readonly<Record<ChoiLine, true>> = {
  ...{ called: true, waiting: true, full: true, ready: true, listen: true, mine: true },
  ...{ flag: true, early: true, wrong: true, theirs: true, nobody: true, missed: true },
  ...{ last: true, nextRound: true, won: true, lost: true, brokenOff: true, late: true },
};
const has = <Key extends string>(lines: Partial<Record<Key, string>>, key: Key): boolean =>
  (lines[key] ?? '').trim() !== '';

const TONES = { '\u0300': 'level', '\u0301': 'sharp', '\u0303': 'sharp' } as const;
/** Bằng or trắc: without a mark, or with the falling one, a syllable is level. */
function toneOf(syllable: string): 'level' | 'sharp' {
  for (const mark of syllable.normalize('NFD'))
    if (mark === '\u0309' || mark === '\u0323') return 'sharp';
    else if (mark in TONES) return TONES[mark as keyof typeof TONES];
  return 'level';
}
const syllables = (line: string): string[] => line.match(/\p{L}+/gu) ?? [];

describe('the words of the fair', () => {
  it('are there for whatever the game has to say, in both languages', () => {
    for (const { choi, lantern, lanterns } of [viFair, enFair]) {
      for (const line of Object.keys(CHOI_LINES) as ChoiLine[])
        expect(has(choi.lines, line), line).toBe(true);
      const others = ['choosing', 'made', 'soon', 'join', 'walking', 'walked'] as const;
      for (const line of [...LANTERN_STEPS, ...others])
        expect(has(lantern.lines, line), line).toBe(true);
      for (const kind of LANTERN_KINDS) expect(has(lanterns, kind), kind).toBe(true);
    }
  });

  it('name every card once, and are what the board has', () => {
    for (const language of ['vi', 'en'] as const) {
      const { cards } = stringsOf(language).play.games.choi;
      expect(Object.keys(cards).sort()).toEqual([...CHOI_CARDS].sort());
      expect(new Set(CHOI_CARDS.map((card) => cards[card].name)).size).toBe(CHOI_CARDS.length);
      for (const card of CHOI_CARDS)
        for (const line of cards[card].verse) {
          expect(line.trim(), card).not.toBe('');
          // Whatever is longer does not fit the strip on the smallest phone.
          expect(line.length, line).toBeLessThanOrEqual(43);
          expect(cards[card].verse.join(' '), card).not.toContain(cards[card].name);
        }
    }
  });

  it('are lục bát: six syllables and eight, with the tones where they belong', () => {
    for (const card of CHOI_CARDS) {
      const [six, eight] = viFair.cards[card].verse.map(syllables);
      expect([six?.length, eight?.length], card).toEqual([6, 8]);
      const tones = (line: readonly string[] = [], ...at: readonly number[]) =>
        at.map((order) => toneOf(line[order - 1] ?? ''));
      expect(tones(six, 2, 4, 6), card).toEqual(['level', 'sharp', 'level']);
      expect(tones(eight, 2, 4, 6, 8), card).toEqual(['level', 'sharp', 'level', 'level']);
    }
  });
});

describe('the pictures on the cards', () => {
  it('are there for each of them, and no two are alike', () => {
    expect(Object.keys(CHOI_ART).sort()).toEqual([...CHOI_CARDS].sort());
    const drawn = CHOI_CARDS.map((card) => JSON.stringify(CHOI_ART[card]));
    expect(new Set(drawn).size).toBe(CHOI_CARDS.length);
  });

  it('are printed in black and red, on their sheet', () => {
    for (const card of CHOI_CARDS) {
      const inks = new Set(CHOI_ART[card].map(({ ink }) => ink));
      expect(inks.has('black') && inks.has('red'), card).toBe(true);
      for (const { d, at } of CHOI_ART[card]) {
        expect(d, card).toMatch(/^M[-\d. A-Za-z]+$/);
        expect(d, card).not.toContain('NaN');
        if (!at) continue;
        const [, , , , x, y] = at;
        expect(x > -SHEET.width / 2 && x < SHEET.width * 1.5, card).toBe(true);
        expect(y > -SHEET.height / 2 && y < SHEET.height * 1.5, card).toBe(true);
      }
    }
  });
});

describe('what whoever stands by hears of the verses', () => {
  const singer = { x: 10, z: 0 };
  const verse = { card: 'ga', sung: 1, named: false } as const;
  const off = (away: number) => ({ x: singer.x + away, z: 0 });

  it('is told near anh Hiệu, and nothing farther away', () => {
    const ears = new Overheard(singer);
    expect(ears.listen(verse, off(CHOI_CONFIG.heard + 0.1))).toBeNull();
    expect(ears.listen(verse, off(CHOI_CONFIG.heard - 0.1))).toEqual(verse);
    // On the edge it does not come and go with every step.
    expect(ears.listen(verse, off(CHOI_CONFIG.lost - 0.1))).toEqual(verse);
    expect(ears.listen(verse, off(CHOI_CONFIG.lost + 0.1))).toBeNull();
    expect(ears.listen(verse, off(CHOI_CONFIG.heard + 0.1))).toBeNull();
  });

  it('stays the same until he gets on with it', () => {
    const ears = new Overheard(singer);
    const before = ears.listen({ ...verse }, off(1));
    expect(ears.listen({ ...verse }, off(2))).toBe(before);
    expect(ears.listen({ ...verse, sung: 2 }, off(2))).toEqual({ ...verse, sung: 2 });
    expect(ears.listen(null, off(2))).toBeNull();
  });
});
