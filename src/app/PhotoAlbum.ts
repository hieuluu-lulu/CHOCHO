import { ALBUM_SIZE } from '../data/photo';
import type { PhotoFacts } from '../game/photo/PhotoView';
import { EMPTY_ALBUM, type AlbumSource, type AlbumView } from '../ui/photo/AlbumView';
import { describePhoto, type PostcardWords } from '../ui/photo/postcardWords';
import { createValueStore } from './gameStore';

interface Darkroom {
  /** The page the game is played on, for the foot of the card. */
  readonly page: Pick<Location, 'host' | 'pathname'>;
  readonly compose: (picture: HTMLCanvasElement, words: PostcardWords) => Promise<Blob>;
  /** Addresses for pictures: every one that is made is given back in the end. */
  readonly urls: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>;
}

/**
 * The last few postcards of this visit. They live in memory only: together they would take more
 * than a browser lets a page store beside the progress of the game. Nothing leaves the device.
 */
export class PhotoAlbum {
  readonly #darkroom: Darkroom;
  readonly #store = createValueStore<AlbumView>(EMPTY_ALBUM);
  #last = 0;
  /** The last one that the player took themselves. */
  #own: number | null = null;

  constructor(darkroom: Darkroom) {
    this.#darkroom = darkroom;
  }

  get source(): AlbumSource {
    return this.#store;
  }

  /** A picture has been taken. It is listed at once, and to be seen as soon as it is developed. */
  async add(picture: HTMLCanvasElement, facts: PhotoFacts): Promise<void> {
    this.#last += 1;
    const id = this.#last;
    const { by } = facts;
    if (by === null) this.#own = id;
    const { compose, urls, page } = this.#darkroom;
    const words = describePhoto(facts, page);
    this.#change(({ cards }) => ({ cards: [{ id, by, words, print: null }, ...cards] }));
    this.#clearOut();
    try {
      const blob = await compose(picture, words);
      // So many more may have been taken meanwhile that there is no room for it.
      if (!this.#store.getSnapshot().cards.some((card) => card.id === id)) return;
      const print = { blob, url: urls.createObjectURL(blob) };
      this.#change(({ cards, news }) => ({
        cards: cards.map((card) => (card.id === id ? { ...card, print } : card)),
        news: by === null ? news : id,
      }));
    } catch {
      // Nothing has become of it, and whoever waits for it is told so.
      this.#change(({ cards }) => ({ cards: cards.filter((card) => card.id !== id) }));
    }
  }

  /** Opens the one that the player has just taken. */
  showOwn(): void {
    this.#change(() => ({ shown: this.#own }));
  }

  /** Opens another one; null closes it. */
  show(id: number | null): void {
    this.#change(({ news }) => ({ shown: id, news: news === id ? null : news }));
  }

  /** The player does not want to look at the new one now. */
  dismiss(): void {
    this.#change(() => ({ news: null }));
  }

  #change(to: (view: AlbumView) => Partial<AlbumView>): void {
    const view = this.#store.getSnapshot();
    this.#store.set({ ...view, ...to(view) });
  }

  /** Makes room: what is not kept gives its memory back. */
  #clearOut(): void {
    const { cards, news } = this.#store.getSnapshot();
    const gone = cards.slice(ALBUM_SIZE);
    if (gone.length === 0) return;
    for (const { print } of gone) if (print) this.#darkroom.urls.revokeObjectURL(print.url);
    this.#change(() => ({
      cards: cards.slice(0, ALBUM_SIZE),
      news: gone.some(({ id }) => id === news) ? null : news,
    }));
  }
}
