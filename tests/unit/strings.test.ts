import { describe, expect, it } from 'vitest';
import { NAME_LENGTH } from '../../shared/roomCode';
import { DIALOGUE_LINES } from '../../src/data/dialogues';
import { LANGUAGES } from '../../src/data/settings';
import { language, storedLanguage, strings, stringsOf } from '../../src/ui/strings';

const stored = (settings: object): string => JSON.stringify({ version: 1, settings });

/** Every string of a locale with the path to it, e.g. `play.prompt.tease`. */
function leaves(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) =>
    leaves(child, path === '' ? key : `${path}.${key}`),
  );
}

/** What two people call themselves and each other goes by their age, but only in Vietnamese. */
const ADDRESS = ['{me}', '{you}', '{Me}', '{You}'];

const placeholders = (text: string): string[] =>
  [...text.matchAll(/\{(\w+)\}/g)]
    .map(([all]) => all)
    .filter((all) => !ADDRESS.includes(all))
    .sort();

describe('the language of a visit', () => {
  it('is the one stored with the settings, and Vietnamese where that says nothing sensible', () => {
    expect(LANGUAGES[0]).toBe('vi');
    expect(storedLanguage(null)).toBe('vi');
    expect(storedLanguage(stored({ language: 'en' }))).toBe('en');
    expect(storedLanguage(stored({ language: 'vi' }))).toBe('vi');
    for (const text of [
      '',
      '{',
      'null',
      '[]',
      '7',
      stored({}),
      stored({ language: 'tlh' }),
      stored({ language: 3 }),
    ])
      expect(storedLanguage(text), text).toBe('vi');
  });

  it('is Vietnamese in a browser that has stored nothing, as in these tests', () => {
    expect(language).toBe('vi');
    expect(strings).toBe(stringsOf('vi'));
    expect(strings.hud.pause).toBe('Tạm dừng');
    expect(stringsOf('en').hud.pause).toBe('Pause');
  });
});

describe('the English words', () => {
  const [vi, en] = [new Map(leaves(stringsOf('vi'))), new Map(leaves(stringsOf('en')))];

  it('are there for everything the Vietnamese ones say, and for nothing else', () => {
    expect([...en.keys()].sort()).toEqual([...vi.keys()].sort());
    expect(vi.size).toBeGreaterThan(300);
    for (const [path, text] of en) expect(text.trim().length, path).toBeGreaterThan(0);
  });

  it('fill in the same things: no name, count or score is lost in translation', () => {
    for (const [path, text] of vi)
      expect(placeholders(en.get(path) ?? ''), path).toEqual(placeholders(text));
  });

  it('are English: translated wherever a translation is due', () => {
    // Names of the game, of keys and of people stay; nearly everything else differs.
    const same = [...vi].filter(([path, text]) => en.get(path) === text).map(([path]) => path);
    expect(same.length).toBeLessThan(60);
    const diacritics = /[ăâđêôơưĂÂĐÊÔƠƯạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/;
    // Money is written as it is everywhere in the country.
    const vietnamese = [...en]
      .filter(([path, text]) => path !== 'play.money' && diacritics.test(text))
      .map(([path]) => path);
    // What is left in Vietnamese are names: the game, the hamlet, people, dogs, Tết and its
    // cakes, the other language, and what one sings to a rope.
    for (const path of vietnamese) {
      expect(en.get(path), path).toMatch(
        /CHỌC CHÓ|Xóm Quẹo|Tí|Tư|Bảy|Hạnh|Sáu|Lái|Vện|Vàng|Mực|Ú|Bông|Lu|Đốm|Mít|Bờm|Tèo|Bin|Thơm|Năm|Địa|Sún|Tết|bánh chưng|xóm Đồng|dô|Tiếng Việt/,
      );
    }
  });

  it('keep every line of the story to what fits the box', () => {
    const lines = stringsOf('en').story.lines;
    for (const { textKey } of DIALOGUE_LINES) {
      expect(lines[textKey]?.length, textKey).toBeGreaterThan(10);
      const longest = lines[textKey]?.replace('{name}', 'M'.repeat(NAME_LENGTH));
      expect(longest?.length, textKey).toBeLessThanOrEqual(120);
    }
    expect(Object.keys(lines).sort()).toEqual(DIALOGUE_LINES.map((line) => line.textKey).sort());
  });
});
