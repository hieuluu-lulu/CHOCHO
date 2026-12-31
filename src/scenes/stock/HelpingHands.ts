import { CARE_DEEDS, STOCK_CONFIG as CONFIG, type CareDeed } from '../../data/livestock';
import type { Barnyard } from '../../game/entities/Livestock/Barnyard';
import type { Breakout } from '../../game/pastimes/stock/Breakout';
import { lies } from '../../game/pastimes/stock/yardDeeds';
import type { Livestock } from '../../game/systems/Livestock';
import type { StockFriend } from './FriendYards';

export interface HelpingHandsSources {
  readonly livestock: Livestock;
  readonly barn: () => Barnyard;
  readonly breakout: Breakout;
  /** A friend has done something for the player's animals. */
  readonly onHelp: (friend: StockFriend, deed: CareDeed) => void;
}

/** By the last that was heard of them they may be this far outside of the yard, and not farther. */
const BEYOND = 6;

/**
 * What friends do for the player's animals: they say so, and here it is done for real, as if the
 * player had done it. Nobody feeds a hen from the other end of the village, nor twice a day.
 */
export class HelpingHands {
  readonly #sources: HelpingHandsSources;

  constructor(sources: HelpingHandsSources) {
    this.#sources = sources;
  }

  /** `deed`: its place in `CARE_DEEDS`, as a friend has told it. */
  hear(deed: number, friend: StockFriend | undefined): void {
    const { barn, breakout, onHelp } = this.#sources;
    const what = CARE_DEEDS[deed];
    if (!what || !friend || !lies(friend.feet, barn().place.bounds, BEYOND)) return;
    if (what === 'catch-pig') breakout.help(friend);
    else if (this.#do(what)) onHelp(friend, what);
  }

  /** Returns whether there was anything to be done. */
  #do(deed: Exclude<CareDeed, 'catch-pig'>): boolean {
    const { livestock } = this.#sources;
    const barn = this.#sources.barn();
    const { pan, pond, sty } = barn.place;
    switch (deed) {
      case 'feed-chicken':
        if (!livestock.feed('chicken')) return false;
        barn.strew('chicken', pan, CONFIG.meal);
        return true;
      case 'feed-duck':
        if (!livestock.feed('duck')) return false;
        barn.strew('duck', pond.bank, CONFIG.meal);
        return true;
      case 'feed-pig':
        if (!livestock.feed('pig')) return false;
        barn.fill(CONFIG.meal);
        return true;
      case 'wash-pig':
      case 'scratch-pig': {
        const pig = barn.nearest('pig', sty.trough, Infinity);
        if (!pig || (deed === 'wash-pig' && !livestock.wash())) return false;
        const [how, seconds] =
          deed === 'wash-pig'
            ? (['wash', CONFIG.wash] as const)
            : (['scratch', CONFIG.scratch] as const);
        barn.tend(pig.slot, how, seconds);
        return true;
      }
    }
  }
}
