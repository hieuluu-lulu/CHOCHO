/**
 * What the owner of the game thinks of each thing they are shown: whether it will do, what is
 * wrong with it, and pins stuck to the very places. Kept in this browser, and told to whoever
 * listens; `reportOf` puts it into words.
 */
export type Verdict = 'new' | 'good' | 'fix';

/** A pin on a model, in the model's own coordinates; what is wrong there. */
export interface Pin {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly text: string;
}

export interface Review {
  readonly verdict: Verdict;
  readonly note: string;
  readonly pins: readonly Pin[];
  /** What it is called, so that the report can be read without the workshop. */
  readonly title: string;
  /** When it was last changed, in milliseconds since 1970. */
  readonly at: number;
}

/** Everything that has been said, by the id of what it is about: `asset:nha-ba-gian`. */
export type Reviews = Readonly<Record<string, Review>>;

export const NO_REVIEW: Review = { verdict: 'new', note: '', pins: [], title: '', at: 0 };
export const REVIEWS_KEY = 'choc-cho.reviews';
export const VERDICT_NAMES: Readonly<Record<Verdict, string>> = {
  new: 'Chưa xem',
  good: 'Đạt',
  fix: 'Cần sửa',
};
const LONGEST_NOTE = 4000;
const MOST_PINS = 40;

type Listener = () => void;

export class ReviewStore {
  readonly #storage: Pick<Storage, 'getItem' | 'setItem'> | null;
  readonly #now: () => number;
  readonly #listeners = new Set<Listener>();
  #reviews: Reviews;

  constructor(storage: Pick<Storage, 'getItem' | 'setItem'> | null, now: () => number = Date.now) {
    this.#storage = storage;
    this.#now = now;
    this.#reviews = readReviews(storage?.getItem(REVIEWS_KEY) ?? null);
  }

  readonly getSnapshot = (): Reviews => this.#reviews;

  readonly subscribe = (listener: Listener): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  of(id: string): Review {
    return this.#reviews[id] ?? NO_REVIEW;
  }

  /** Changes what is thought of something; whoever has nothing to say about it has not seen it. */
  change(
    id: string,
    title: string,
    change: Partial<Pick<Review, 'verdict' | 'note' | 'pins'>>,
  ): void {
    const before = this.of(id);
    const next: Review = {
      ...before,
      ...change,
      note: (change.note ?? before.note).slice(0, LONGEST_NOTE),
      pins: (change.pins ?? before.pins).slice(0, MOST_PINS),
      title,
      at: this.#now(),
    };
    // Whoever writes down what is wrong, or sticks a pin into it, wants it mended.
    const complains = (change.note ?? '').trim() !== '' || (change.pins?.length ?? 0) > 0;
    const verdict =
      change.verdict ?? (complains && before.verdict === 'new' ? 'fix' : next.verdict);
    this.#set({ ...this.#reviews, [id]: { ...next, verdict } });
  }

  forget(id: string): void {
    this.#set(Object.fromEntries(Object.entries(this.#reviews).filter(([each]) => each !== id)));
  }

  /** Takes in what was said elsewhere: of two about the same thing, the later one counts. */
  merge(others: Reviews): void {
    const newer = Object.entries(others).filter(
      ([id, { at }]) => at > (this.#reviews[id]?.at ?? -1),
    );
    if (newer.length > 0) this.#set({ ...this.#reviews, ...Object.fromEntries(newer) });
  }

  /** Whether something has been said that `others` do not know of. */
  isAheadOf(others: Reviews): boolean {
    return Object.entries(this.#reviews).some(([id, { at }]) => at > (others[id]?.at ?? -1));
  }

  #set(reviews: Reviews): void {
    this.#reviews = reviews;
    try {
      this.#storage?.setItem(REVIEWS_KEY, JSON.stringify(reviews));
    } catch {
      // The browser keeps nothing, or no more: it is there until the page is closed.
    }
    for (const listener of this.#listeners) listener();
  }
}

/** Reads what was stored, or sent. Whatever is not a review is left out. */
export function readReviews(text: string | null): Reviews {
  if (text === null) return {};
  let stored: unknown;
  try {
    stored = JSON.parse(text);
  } catch {
    return {};
  }
  if (typeof stored !== 'object' || stored === null) return {};
  const reviews: Record<string, Review> = {};
  for (const [id, value] of Object.entries(stored)) {
    const review = readReview(value);
    if (review) reviews[id] = review;
  }
  return reviews;
}

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function readReview(value: unknown): Review | null {
  if (typeof value !== 'object' || value === null) return null;
  const { verdict, note, pins, title, at } = value as Partial<Record<keyof Review, unknown>>;
  if (typeof verdict !== 'string' || !Object.hasOwn(VERDICT_NAMES, verdict)) return null;
  return {
    verdict: verdict as Verdict,
    note: typeof note === 'string' ? note.slice(0, LONGEST_NOTE) : '',
    title: typeof title === 'string' ? title.slice(0, 200) : '',
    at: isNumber(at) ? at : 0,
    pins: Array.isArray(pins) ? pins.flatMap(readPin).slice(0, MOST_PINS) : [],
  };
}

function readPin(value: unknown): Pin[] {
  if (typeof value !== 'object' || value === null) return [];
  const { x, y, z, text } = value as Partial<Record<keyof Pin, unknown>>;
  if (!isNumber(x) || !isNumber(y) || !isNumber(z)) return [];
  return [{ x, y, z, text: typeof text === 'string' ? text.slice(0, 500) : '' }];
}

/** All that is to be mended, and then all that will do, as text to be sent to whoever mends it. */
export function reportOf(reviews: Reviews): string {
  const all = Object.entries(reviews).sort(([, one], [, other]) => other.at - one.at);
  const lines: string[] = [];
  const wrong = all.filter(([, { verdict }]) => verdict === 'fix');
  if (wrong.length > 0) lines.push(`CẦN SỬA (${String(wrong.length)})`);
  for (const [id, { title, note, pins }] of wrong) {
    lines.push(`- ${title || id} [${id}]${note.trim() ? `: ${note.trim()}` : ''}`);
    pins.forEach(({ x, y, z, text }, index) => {
      const at = [x, y, z].map((meters) => meters.toFixed(2)).join('; ');
      lines.push(`   ghim ${String(index + 1)} (${at}): ${text.trim() || 'chỗ này'}`);
    });
  }
  const good = all.filter(([, { verdict }]) => verdict === 'good');
  if (good.length > 0) lines.push(`ĐẠT (${String(good.length)})`);
  for (const [id, { title, note }] of good)
    lines.push(`- ${title || id} [${id}]${note.trim() ? `: ${note.trim()}` : ''}`);
  return lines.join('\n');
}
