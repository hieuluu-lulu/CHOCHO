import { describe, expect, it } from 'vitest';
import { PhotoAlbum } from '../../src/app/PhotoAlbum';
import { ALBUM_SIZE } from '../../src/data/photo';
import type { PhotoFacts } from '../../src/game/photo/PhotoView';
import { stringsOf } from '../../src/ui/strings';
import {
  addressOf,
  altOf,
  describePhoto,
  fileNameOf,
  listNames,
} from '../../src/ui/photo/postcardWords';

const FACTS: PhotoFacts = {
  ...{ by: null, place: 'communal-house', names: ['Tí', 'Na'], day: 3, part: 'morning' },
};
const PAGE = { host: 'xom-queo.example', pathname: '/choi/index.html' };
const picture = {} as HTMLCanvasElement;

/** An album whose darkroom takes as long as it is told to, and that keeps count of addresses. */
function album() {
  const open = new Set<string>();
  const waiting: { readonly done: () => void; readonly ruined: () => void }[] = [];
  let made = 0;
  const kept = new PhotoAlbum({
    page: PAGE,
    compose: () =>
      new Promise((resolve, reject) => {
        waiting.push({
          done: () => {
            resolve(new Blob(['x'], { type: 'image/jpeg' }));
          },
          ruined: () => {
            reject(new Error('No canvas'));
          },
        });
      }),
    urls: {
      createObjectURL: () => {
        const url = `blob:${String((made += 1))}`;
        open.add(url);
        return url;
      },
      revokeObjectURL: (url) => {
        if (!open.delete(url)) throw new Error(`${url} was given back twice`);
      },
    },
  });
  const view = () => kept.source.getSnapshot();
  const take = async (facts: Partial<PhotoFacts> = {}): Promise<void> => {
    const added = kept.add(picture, { ...FACTS, ...facts });
    waiting.shift()?.done();
    await added;
  };
  return { kept, view, take, open, waiting };
}

describe('the album of a visit', () => {
  it('keeps the last few, and gives the memory of all others back', async () => {
    const { take, view, open } = album();
    for (let index = 0; index < ALBUM_SIZE + 3; index += 1) await take();
    const { cards } = view();
    expect(cards.map(({ id }) => id)).toEqual(
      Array.from({ length: ALBUM_SIZE }, (_, index) => ALBUM_SIZE + 3 - index),
    );
    expect([...open].sort()).toEqual(cards.map(({ print }) => print?.url).sort());
  });

  it('shows a picture of the player as it is developed, and that of a friend as news', async () => {
    const { kept, take, view, waiting } = album();
    const added = kept.add(picture, FACTS);
    kept.showOwn();
    expect(view()).toMatchObject({ shown: 1, news: null, cards: [{ id: 1, print: null }] });
    waiting.shift()?.done();
    await added;
    expect(view().cards[0]?.print).not.toBeNull();

    await take({ by: 'Bờm' });
    // It interrupts nobody.
    expect(view()).toMatchObject({ shown: 1, news: 2 });
    kept.showOwn();
    expect(view().shown).toBe(1);
    kept.show(2);
    expect(view()).toMatchObject({ shown: 2, news: null });
    await take({ by: 'Na' });
    kept.dismiss();
    expect(view()).toMatchObject({ news: null });
    expect(view().cards).toHaveLength(3);
  });

  it('forgets one that nothing has become of, and one that came out too late', async () => {
    const { kept, view, take, open, waiting } = album();
    const ruined = kept.add(picture, FACTS);
    kept.showOwn();
    waiting.shift()?.ruined();
    await ruined;
    expect(view()).toMatchObject({ cards: [], shown: 1 });

    const late = kept.add(picture, FACTS);
    const slow = waiting.shift();
    for (let index = 0; index < ALBUM_SIZE; index += 1) await take();
    slow?.done();
    await late;
    expect(view().cards).toHaveLength(ALBUM_SIZE);
    expect(open.size).toBe(ALBUM_SIZE);
  });
});

describe('what is written on a postcard', () => {
  const text = stringsOf('vi').photo.card;

  it('is where, who, when, and where to play, without a room or anything else that was asked', () => {
    const words = describePhoto(FACTS, PAGE);
    expect(words.title).toBe('Sân đình, Xóm Quẹo');
    expect(words.people).toBe('Trong hình: Tí và Na');
    expect(words.when).toBe('Sáng, ngày thứ 3');
    expect(words.address).toBe('xom-queo.example/choi');
    const page = { ...PAGE, search: '?room=AB2CD', hash: '#x', href: 'https://a/?room=AB2CD' };
    expect(JSON.stringify(describePhoto(FACTS, page))).not.toContain('AB2CD');
    expect(addressOf({ host: 'localhost:5173', pathname: '/' })).toBe('localhost:5173');
    expect(altOf(words)).toContain('Tí và Na');
  });

  it('has a name for every place, for a house, and for the middle of nowhere', () => {
    const titleAt = (place: PhotoFacts['place']): string =>
      describePhoto({ ...FACTS, place }, PAGE).title;
    // It says itself whose market it is.
    expect(titleAt('market')).toBe('Chợ Xóm Quẹo');
    expect(titleAt('home')).toBe('Ở nhà, Xóm Quẹo');
    expect(titleAt('house')).toBe('Nhà bạn, Xóm Quẹo');
    expect(titleAt(null)).toBe('Xóm Quẹo');
    expect(describePhoto({ ...FACTS, names: [] }, PAGE).people).toBe(text.nobody);
  });

  it('lists a crowd by the first few of its names', () => {
    expect(listNames([])).toBe('');
    expect(listNames(['Tí'])).toBe('Tí');
    expect(listNames(['Tí', 'Na', 'Bờm'])).toBe('Tí, Na và Bờm');
    const crowd = Array.from({ length: 12 }, (_, index) => `B${String(index)}`);
    expect(listNames(crowd)).toMatch(/^B0, B1, .* và \d+ bạn nữa$/u);
  });

  it('is in the name of the file, in plain letters', () => {
    const words = describePhoto(FACTS, PAGE);
    expect(fileNameOf(words, 3)).toBe('chup-hinh-san-dinh-xom-queo-3.jpg');
  });
});
