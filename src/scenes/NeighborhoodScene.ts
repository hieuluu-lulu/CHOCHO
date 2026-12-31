import type { LoadedAssets } from '../game/assets/assetTypes';
import type { BOOT_ASSETS } from '../game/assets/manifest';
import { PlayerCharacter } from '../game/entities/Player/PlayerCharacter';
import {
  createNeighborhood,
  raiseNeighborhood,
} from '../game/world/neighborhood/createNeighborhood';
import { between, Works, type Steps } from '../utils/Works';
import { AreaScene, type AreaSceneOptions } from './AreaScene';

/** Xóm Quẹo, the neighbourhood the game plays in, with the player and the dogs that live there. */
export class NeighborhoodScene extends AreaScene {
  constructor(assets: LoadedAssets<typeof BOOT_ASSETS>, options: AreaSceneOptions = {}) {
    super(createNeighborhood(assets), options);
  }
}

/** The same step by step, and without what nobody sees behind the title: see `leftovers`. */
export function* openNeighborhood(
  assets: LoadedAssets<typeof BOOT_ASSETS>,
  options: AreaSceneOptions = {},
): Steps<AreaScene> {
  const area = yield* between(0, 0.85, raiseNeighborhood(assets, new Works()));
  yield 0.85;
  const character = new PlayerCharacter();
  yield 0.86;
  const scene = new AreaScene(area, { ...options, character });
  yield 0.9;
  yield* between(0.9, 1, scene.opening());
  return scene;
}
