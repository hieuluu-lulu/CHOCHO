import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashOf, placeOf, placeOfReview } from '../../src/studio/place';
import { DESK_URL, keepOnDesk } from '../../src/studio/review/deskFile';
import {
  NO_REVIEW,
  readReviews,
  reportOf,
  REVIEWS_KEY,
  ReviewStore,
  type Review,
} from '../../src/studio/review/reviewStore';

const PIN = { x: 1, y: 2, z: -3, text: 'tối quá' };
const review = (part: Partial<Review>): Review => ({ ...NO_REVIEW, title: 'Nhà', at: 1, ...part });

/** What a browser keeps, as far as the reviews ask for it. */
function shelf(kept: Record<string, string> = {}): Pick<Storage, 'getItem' | 'setItem'> {
  return {
    getItem: (key) => kept[key] ?? null,
    setItem: (key, value) => {
      kept[key] = value;
    },
  };
}

describe('what is thought of the things in the studio', () => {
  it('is kept, and is there again the next time', () => {
    const storage = shelf();
    const store = new ReviewStore(storage, () => 7);
    store.change('assets:nha', 'Nhà ba gian', { verdict: 'good' });
    expect(new ReviewStore(storage).of('assets:nha')).toEqual({
      ...{ verdict: 'good', note: '', pins: [], title: 'Nhà ba gian', at: 7 },
    });
    expect(store.of('assets:khac')).toBe(NO_REVIEW);
  });

  it('takes whoever complains to want it mended, unless they say otherwise', () => {
    const store = new ReviewStore(null);
    store.change('a', 'A', { note: 'mái thấp quá' });
    expect(store.of('a').verdict).toBe('fix');
    store.change('b', 'B', { pins: [PIN] });
    expect(store.of('b').verdict).toBe('fix');
    store.change('c', 'C', { verdict: 'good' });
    store.change('c', 'C', { note: 'đẹp' });
    expect(store.of('c').verdict).toBe('good');
    store.change('d', 'D', { note: '  ' });
    expect(store.of('d').verdict).toBe('new');
  });

  it('tells whoever listens, until they stop', () => {
    const store = new ReviewStore(null);
    const heard = vi.fn();
    const stop = store.subscribe(heard);
    store.change('a', 'A', { verdict: 'fix' });
    store.forget('a');
    expect(heard).toHaveBeenCalledTimes(2);
    expect(store.getSnapshot()).toEqual({});
    stop();
    store.change('a', 'A', { verdict: 'fix' });
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('believes the later of two who speak of the same thing', () => {
    const store = new ReviewStore(null, () => 5);
    store.change('a', 'A', { verdict: 'good' });
    store.merge({ a: review({ verdict: 'fix', at: 4 }), b: review({ verdict: 'fix', at: 1 }) });
    expect(store.of('a').verdict).toBe('good');
    expect(store.of('b').verdict).toBe('fix');
    store.merge({ a: review({ verdict: 'fix', at: 6 }) });
    expect(store.of('a').verdict).toBe('fix');
  });

  it('reads nothing but reviews', () => {
    expect(readReviews(null)).toEqual({});
    expect(readReviews('{')).toEqual({});
    expect(readReviews('[1, 2]')).toEqual({});
    const read = readReviews(
      JSON.stringify({
        good: { verdict: 'good' },
        odd: { verdict: 'toString' },
        pinned: { verdict: 'fix', note: 3, pins: [PIN, { x: 'a' }, null], title: 'T', at: 'x' },
      }),
    );
    expect(read).toEqual({
      good: { ...NO_REVIEW, verdict: 'good' },
      pinned: { verdict: 'fix', note: '', pins: [PIN], title: 'T', at: 0 },
    });
  });

  it('does without a browser that keeps things', () => {
    const store = new ReviewStore({
      getItem: () => null,
      setItem: () => {
        throw new Error('full');
      },
    });
    store.change('a', 'A', { verdict: 'good' });
    expect(store.of('a').verdict).toBe('good');
  });

  it('is put into words, what is to be mended first', () => {
    const text = reportOf({
      'assets:b': review({ verdict: 'good', title: 'Bếp', at: 9 }),
      'assets:a': review({ verdict: 'fix', title: 'Nhà', note: ' mái thấp ', pins: [PIN] }),
      'assets:c': review({ verdict: 'new' }),
    });
    expect(text.split('\n')).toEqual([
      'CẦN SỬA (1)',
      '- Nhà [assets:a]: mái thấp',
      '   ghim 1 (1.00; 2.00; -3.00): tối quá',
      'ĐẠT (1)',
      '- Bếp [assets:b]',
    ]);
  });
});

describe('the desk of the project', () => {
  const said: string[] = [];
  let there = '{}';
  beforeEach(() => {
    vi.useFakeTimers();
    said.length = 0;
    there = '{}';
    vi.stubGlobal('fetch', (url: string, { method, body }: RequestInit = {}) => {
      expect(url).toBe(DESK_URL);
      if (method !== 'PUT') return Promise.resolve(new Response(there));
      said.push(body as string);
      return Promise.resolve(new Response(null, { status: 204 }));
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('is not troubled as long as nothing is said', async () => {
    const kept = vi.fn();
    keepOnDesk(new ReviewStore(null), kept);
    await vi.advanceTimersByTimeAsync(5000);
    expect(kept).toHaveBeenCalledExactlyOnceWith(true);
    expect(said).toEqual([]);
  });

  it('hears of everything once, when the writing stops, and of what was said before', async () => {
    const store = new ReviewStore(null, () => 3);
    store.change('a', 'A', { note: 'x' });
    there = JSON.stringify({ b: review({ verdict: 'good' }) });
    const stop = keepOnDesk(store, () => undefined);
    await vi.advanceTimersByTimeAsync(5000);
    expect(Object.keys(readReviews(said.at(-1) ?? null)).sort()).toEqual(['a', 'b']);
    said.length = 0;
    for (const note of ['x', 'xa', 'xau']) store.change('a', 'A', { note });
    await vi.advanceTimersByTimeAsync(5000);
    expect(said).toHaveLength(1);
    expect(readReviews(said[0] ?? null).a?.note).toBe('xau');
    stop();
    store.change('a', 'A', { note: 'nữa' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(said).toHaveLength(1);
  });

  it('is said not to be there where it is not', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    const kept = vi.fn();
    const storage: Record<string, string> = {};
    const store = new ReviewStore(shelf(storage));
    keepOnDesk(store, kept);
    store.change('a', 'A', { verdict: 'good' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(kept).toHaveBeenLastCalledWith(false);
    expect(storage[REVIEWS_KEY]).toContain('good');
  });
});

describe('the addresses of the studio', () => {
  it('lead back to where they were taken', () => {
    for (const place of [
      { room: 'map', item: null },
      { room: 'motion', item: 'di' },
      { room: 'flows', item: 'a.b/c d' },
    ] as const)
      expect(placeOf(hashOf(place))).toEqual(place);
    expect(placeOfReview('assets:nha-chu-l')).toEqual({ room: 'assets', item: 'nha-chu-l' });
  });

  it('lead to the assets if they lead nowhere', () => {
    expect(placeOf('')).toEqual({ room: 'assets', item: null });
    expect(placeOf('#/nowhere/x')).toEqual({ room: 'assets', item: null });
    expect(placeOf('#/map/%E0%A4%A')).toEqual({ room: 'map', item: null });
    expect(placeOfReview('gone')).toEqual({ room: 'reviews', item: null });
  });
});
