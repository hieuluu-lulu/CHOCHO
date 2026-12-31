import type { Farm } from './Farm';
import type { Garden } from './Garden';
import type { Livestock } from './Livestock';

type Basket = Pick<Garden | Farm | Livestock, 'produce' | 'worth' | 'sell'>;

/** Everything the player has grown and not sold yet, from the yard at home, from the fields and from under their hens. */
export class Stock implements Basket {
  readonly #baskets: readonly Basket[];

  constructor(...baskets: readonly Basket[]) {
    this.#baskets = baskets;
  }

  get produce(): number {
    return this.#baskets.reduce((sum, { produce }) => sum + produce, 0);
  }

  get worth(): number {
    return this.#baskets.reduce((sum, { worth }) => sum + worth, 0);
  }

  sell(): number {
    let sum = 0;
    for (const basket of this.#baskets) sum += basket.sell();
    return sum;
  }
}
