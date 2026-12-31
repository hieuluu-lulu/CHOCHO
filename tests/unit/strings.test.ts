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

  it('leave no gap beside the key that nothing would ever fill', () => {
    const filled = ['{amount}', '{name}'];
    for (const [action, said] of Object.entries(stringsOf('vi').play.prompt))
      for (const gap of placeholders(said)) expect(filled, action).toContain(gap);
  });

  it('are English: translated wherever a translation is due', () => {
    // Names of the game and of people stay, and so does what is printed on a key, or is only
    // filled in; nearly everything else differs.
    const onKey = /^(?:[A-Z0-9]|Shift|Enter|Esc|…)$/;
    const hasWords = (text: string): boolean => /\p{L}/u.test(text.replace(/\{\w+\}/g, ''));
    const same = [...vi]
      .filter(([path, text]) => en.get(path) === text && !onKey.test(text) && hasWords(text))
      .map(([path]) => path);
    expect(same.length).toBeLessThan(30);
    const diacritics = /[ăâđêôơưĂÂĐÊÔƠƯạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/;
    // Money is written as it is everywhere in the country.
    const vietnamese = [...en]
      .filter(([path, text]) => path !== 'play.money' && diacritics.test(text))
      .map(([path]) => path);
    // What is left in Vietnamese are names: the game, the hamlet, people, dogs, Tết and its
    // cakes, bài chòi, the other language, and what one sings to a rope or calls out at "tới".
    for (const path of vietnamese) {
      expect(en.get(path), path).toMatch(
        /CHỌC CHÓ|Xóm Quẹo|Tí|Tư|Bảy|Hạnh|Sáu|Lái|Vện|Vàng|Mực|Ú|Bông|Lu|Đốm|Mít|Bờm|Tèo|Nô|Bin|Thơm|Năm|Địa|Sún|Tết|bánh chưng|xóm Đồng|dô|Tiếng Việt|Hiệu|Bé Cam|[Bb]ài chòi|TỚI|[Ôô]ng Cửu|Bé Rơm|Mệ Nậy|O Lụa|Dượng Thể/,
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

describe('the way people talk in Xóm Quẹo, which lies in the middle of the country', () => {
  const { story, life, village, play, progress, hud, controls, menu, gestures, together } =
    stringsOf('vi');
  /** The words of a line, in small letters; what only looks like a word of the dialect is left out. */
  const words = (text: string): string[] => {
    const plain = text.toLowerCase().replace(/bên hông|(?:dấu|sún|đủ) răng/g, '');
    return plain.match(/\p{L}+/gu) ?? [];
  };
  const saidWith = (lines: [string, string][], unwanted: readonly string[]): string[] =>
    lines
      .filter(([, text]) => words(text).some((word) => unwanted.includes(word)))
      .map(([path, text]) => `${path}: ${text}`);

  // What is said aloud: the talks, what is called out, what strangers say, and all that is quoted.
  const quoted = [...leaves(play.pastimes), ...leaves(play.prompt)].flatMap(([path, text]) =>
    [...text.matchAll(/“([^”]*)”/g)].map(([, said = '']): [string, string] => [path, said]),
  );
  const spoken = [
    ...[...leaves(story.lines), ...leaves(life.lines), ...leaves(village.phrases)],
    ...quoted,
  ];

  it('has none of the little words of the south, nor of the north', () => {
    expect(quoted.length).toBeGreaterThan(30);
    const south = ['nghen', 'nha', 'nè', 'hổng', 'hông', 'vậy', 'vầy', 'kìa', 'chớ', 'hen', 'bển'];
    expect(saidWith(spoken, south)).toEqual([]);
    expect(saidWith(spoken, ['nhé', 'đấy', 'thế', 'nhỉ', 'tớ', 'cậu', 'mẹ'])).toEqual([]);
    for (const [path, text] of spoken) expect(text, path).not.toMatch(/quá trời|quá xá|dữ thần/);
  });

  it('is heard in most talks, and never so thick that the rest of the country is lost', () => {
    const local = [
      ...['mô', 'tê', 'tề', 'ni', 'nì', 'nớ', 'ri', 'rứa', 'răng', 'chi', 'chừ', 'hí', 'hè', 'chơ'],
      ...['hung', 'hắn', 'tui', 'mi', 'mạ', 'mệ', 'ôn', 'ngó', 'nghe', 'miết', 'thiệt', 'mần'],
    ];
    const talks = leaves(story.lines);
    expect(saidWith(talks, local).length).toBeGreaterThan(talks.length * 0.8);
    for (const [path, text] of spoken)
      for (const sentence of text.split(/[.!?…:]/)) {
        const thick = words(sentence).filter((word) => local.includes(word));
        expect(thick.length, `${path}: ${sentence}`).toBeLessThanOrEqual(4);
      }
  });

  it('is kept out of buttons, missions and settings, which everybody has to understand', () => {
    const { missions, lessons, news, journal, saving } = progress;
    const written = [hud, controls, play.prompt, missions, lessons, news, journal, saving, menu];
    const plain = [...written, gestures, together, village.talk].flatMap((group) => leaves(group));
    expect(plain.length).toBeGreaterThan(300);
    expect(saidWith(plain, ['mô', 'tê', 'răng', 'rứa'])).toEqual([]);
  });
});
