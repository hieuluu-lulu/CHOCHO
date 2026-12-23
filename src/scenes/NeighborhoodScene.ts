import type { LoadedAssets } from '../game/assets/assetTypes';
import type { BOOT_ASSETS } from '../game/assets/manifest';
import { createNeighborhood } from '../game/world/neighborhood/createNeighborhood';
import { AreaScene, type AreaSceneOptions } from './AreaScene';

/** Xóm Quẹo, the neighbourhood the game plays in, with the player and the dogs that live there. */
export class NeighborhoodScene extends AreaScene {
  constructor(assets: LoadedAssets<typeof BOOT_ASSETS>, options: AreaSceneOptions = {}) {
    super(createNeighborhood(assets), options);
  }
}
