import type { DataTexture } from 'three';
import { AssetManager } from '../../game/assets/AssetManager';
import { createAssetLoaders } from '../../game/assets/createAssetLoaders';
import { BOOT_ASSETS } from '../../game/assets/manifest';
import type { LoadedAssets } from '../../game/assets/assetTypes';
import { createToneRamp } from '../../game/entities/celShading';
import { createSurfaceMaterials, type SurfaceMaterials } from '../../game/world/surfaces';

/** What everything in the game is painted with, loaded once for the whole workshop. */
export interface Kit {
  readonly textures: LoadedAssets<typeof BOOT_ASSETS>;
  readonly materials: SurfaceMaterials;
  /** The shading ramp of people and animals. */
  readonly tones: DataTexture;
}

let loading: Promise<Kit> | null = null;

export function loadKit(): Promise<Kit> {
  loading ??= load().catch((error: unknown) => {
    // Whoever asks again tries again.
    loading = null;
    throw error;
  });
  return loading;
}

async function load(): Promise<Kit> {
  const assets = new AssetManager(createAssetLoaders(), `${import.meta.env.BASE_URL}assets/`);
  const textures = await assets.load(BOOT_ASSETS, () => undefined);
  return { textures, materials: createSurfaceMaterials(textures), tones: createToneRamp() };
}
