import { SRGBColorSpace, TextureLoader } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { AssetLoaders } from './assetTypes';
import { createSignAtlas } from './signAtlas';

export function createAssetLoaders(): AssetLoaders {
  const textureLoader = new TextureLoader();
  const modelLoader = new GLTFLoader();

  return {
    texture: async (url) => {
      const texture = await textureLoader.loadAsync(url);
      // Standalone textures are colour maps by convention; data maps ship inside GLB files.
      texture.colorSpace = SRGBColorSpace;
      return texture;
    },
    model: (url) => modelLoader.loadAsync(url),
    signs: () => createSignAtlas(),
  };
}
