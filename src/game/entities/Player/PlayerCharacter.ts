import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { DEFAULT_OUTFIT, OUTFITS, type OutfitId } from '../../../data/outfits';
import { Figure } from '../Figure/Figure';

export { HAT_RADIUS } from '../Figure/figureModel';
export { HAND_DROP } from './playerRig';

/**
 * Neighborhood kid in chibi proportions: a big head with a bowl cut under a leaf hat, a football
 * shirt with the number 10, shorts and honeycomb sandals. A `Figure` in the player's look, which
 * can change into the outfits the player has unlocked.
 */
export class PlayerCharacter extends Figure {
  #outfit: OutfitId = DEFAULT_OUTFIT;

  constructor() {
    super('player', FIGURE_LOOKS.player);
  }

  /** Changes clothes: recolours shirt, shorts, sandals and hat. Does nothing if already worn. */
  wear(outfit: OutfitId): void {
    if (outfit === this.#outfit) return;
    this.#outfit = outfit;
    const definition = OUTFITS.find(({ id }) => id === outfit);
    if (definition) this.dye(definition.colors);
  }
}
