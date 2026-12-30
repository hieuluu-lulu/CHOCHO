import { CHOI_CONFIG } from '../../../data/choi';
import type { SungVerse } from '../../GameplayHud';
import type { Spot } from '../../navigation/Spot';

/**
 * What anh Hiệu sings, for whoever stands by and plays nothing: from close to him one follows it
 * word for word. The same object until he gets on with it, since the HUD goes by that.
 */
export class Overheard {
  readonly #singer: Spot;
  #heard: SungVerse | null = null;
  #near = false;

  constructor(singer: Spot) {
    this.#singer = singer;
  }

  listen(calling: SungVerse | null, { x, z }: Spot): SungVerse | null {
    const away = Math.hypot(x - this.#singer.x, z - this.#singer.z);
    // Whoever stands just where one begins to hear him does not hear every other word.
    this.#near = away < (this.#near ? CHOI_CONFIG.lost : CHOI_CONFIG.heard);
    const now = this.#near ? calling : null;
    const last = this.#heard;
    const same =
      now !== null && last?.card === now.card && last.sung === now.sung && last.named === now.named;
    if (!same) this.#heard = now && { ...now };
    return this.#heard;
  }
}
