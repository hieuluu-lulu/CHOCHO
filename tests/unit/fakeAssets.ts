import { Texture } from 'three';
import type { LoadedAssets } from '../../src/game/assets/assetTypes';
import type { BOOT_ASSETS } from '../../src/game/assets/manifest';
import { createSurfaceMaterials, type SurfaceMaterials } from '../../src/game/world/surfaces';

/** Blank stand-ins for every boot asset. */
export function createFakeAssets(): LoadedAssets<typeof BOOT_ASSETS> {
  return {
    paving: new Texture(),
    plaster: new Texture(),
    brick: new Texture(),
    roofTiles: new Texture(),
    wood: new Texture(),
    foliage: new Texture(),
  };
}

export function createFakeMaterials(): SurfaceMaterials {
  return createSurfaceMaterials(createFakeAssets());
}
