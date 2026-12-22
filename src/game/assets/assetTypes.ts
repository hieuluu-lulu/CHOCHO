import type { Texture } from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { SignAtlas } from './signAtlas';

/** Maps each asset kind to the type its loader produces. */
export interface AssetTypes {
  texture: Texture;
  model: GLTF;
  /** The world's signage, painted at load time. Its `path` is only a name. */
  signs: SignAtlas;
}

export type AssetKind = keyof AssetTypes;

export interface AssetDefinition<K extends AssetKind = AssetKind> {
  readonly kind: K;
  /** Path below `public/assets/`, lower-case, e.g. `textures/paving.png`. */
  readonly path: string;
}

export type AssetManifest = Readonly<Record<string, AssetDefinition>>;

/** The loaded counterpart of a manifest, keyed and typed the same way. */
export type LoadedAssets<M extends AssetManifest> = {
  readonly [Key in keyof M]: AssetTypes[M[Key]['kind']];
};

export type AssetLoaders = {
  readonly [K in AssetKind]: (url: string) => Promise<AssetTypes[K]>;
};

export class AssetLoadError extends Error {
  override readonly name = 'AssetLoadError';
  readonly path: string;

  constructor(path: string, cause: unknown) {
    super(`Failed to load asset "${path}".`, { cause });
    this.path = path;
  }
}
