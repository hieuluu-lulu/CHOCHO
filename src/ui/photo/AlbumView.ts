import type { ValueSource } from '../../app/gameStore';
import type { PostcardWords } from './postcardWords';

/** One postcard of this visit. */
export interface PhotoCard {
  readonly id: number;
  /** Whose camera it was; null for the player's own. */
  readonly by: string | null;
  readonly words: PostcardWords;
  /** Null while it is being developed. */
  readonly print: { readonly blob: Blob; readonly url: string } | null;
}

export interface AlbumView {
  /** The newest first. */
  readonly cards: readonly PhotoCard[];
  /** The one that has been opened. If it is not among the cards, nothing has become of it. */
  readonly shown: number | null;
  /** A picture that somebody else took of the player, and that they have not looked at. */
  readonly news: number | null;
}

export type AlbumSource = ValueSource<AlbumView>;
export const EMPTY_ALBUM: AlbumView = { cards: [], shown: null, news: null };
