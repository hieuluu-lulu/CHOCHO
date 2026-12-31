import { STOCK_CONFIG as CONFIG, type CareDeed } from '../../data/livestock';
import type { Word, WordLine } from '../../data/words';
import type { Spot } from '../../game/navigation/Spot';
import { away } from '../../game/pastimes/Pastime';

export interface StockTalkSources {
  /** Where o Lành has her cages; null where nobody sells any. */
  readonly stall: Spot | null;
  /** Whether she is there, with nobody to talk to. */
  readonly calls: () => boolean;
  readonly day: () => number;
  readonly say: (word: Word, seconds: number) => void;
}

const LINES: Readonly<Record<CareDeed, WordLine>> = {
  'feed-chicken': 'stock-fed-chicken',
  'feed-duck': 'stock-fed-duck',
  'feed-pig': 'stock-fed-pig',
  'wash-pig': 'stock-washed',
  'scratch-pig': 'stock-scratched',
  'catch-pig': 'stock-caught',
};

/** What is called out over the animals: by o Lành, once a day, and by friends who have helped. */
export class StockTalk {
  readonly #sources: StockTalkSources;
  #calledOn = 0;

  constructor(sources: StockTalkSources) {
    this.#sources = sources;
  }

  /** She has a word for whoever comes by, but not for the same one again and again. */
  step(player: Spot): void {
    const { stall, calls, day, say } = this.#sources;
    const today = day();
    if (!stall || this.#calledOn === today) return;
    const distance = away(player, stall);
    if (distance > CONFIG.calls.near) return;
    // Whoever has come up to her, with a pig on a rope say, need not be called any more.
    if (distance <= CONFIG.stall) this.#calledOn = today;
    if (!calls()) return;
    this.#calledOn = today;
    say({ who: 'o-lanh', line: 'stock-call', tone: 'kind' }, CONFIG.calls.lasts);
  }

  /** A friend tells what they have done for the player's animals. */
  helped(friend: string, deed: CareDeed): void {
    const word: Word = { who: 'friend', line: LINES[deed], tone: 'kind', child: friend };
    this.#sources.say(word, CONFIG.told);
  }
}
