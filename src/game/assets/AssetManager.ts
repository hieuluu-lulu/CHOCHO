import { disposeObject3D } from '../../utils/disposeObject3D';
import {
  AssetLoadError,
  type AssetDefinition,
  type AssetKind,
  type AssetLoaders,
  type AssetManifest,
  type AssetTypes,
  type LoadedAssets,
} from './assetTypes';

type LoadedAsset = AssetTypes[AssetKind];

/** Loads, caches and owns every file-based asset. Scenes borrow assets and never dispose them. */
export class AssetManager {
  readonly #loaders: AssetLoaders;
  readonly #baseUrl: string;
  readonly #cache = new Map<string, Promise<LoadedAsset>>();

  /** `baseUrl` is the public URL of `public/assets/`, with a trailing slash. */
  constructor(loaders: AssetLoaders, baseUrl: string) {
    this.#loaders = loaders;
    this.#baseUrl = baseUrl;
  }

  /**
   * Loads a manifest in parallel. Rejects with an {@link AssetLoadError} on the first failure; calling
   * it again only requests what is still missing.
   */
  async load<M extends AssetManifest>(
    manifest: M,
    onProgress: (loaded: number, total: number) => void,
  ): Promise<LoadedAssets<M>> {
    const entries = Object.entries(manifest);
    let loaded = 0;
    let failed = false;
    onProgress(loaded, entries.length);

    const results = await Promise.all(
      entries.map(async ([key, definition]) => {
        try {
          const asset = await this.#loadOne(definition);
          loaded += 1;
          // Stragglers must not report progress after the caller has seen the failure.
          if (!failed) onProgress(loaded, entries.length);
          return [key, asset] as const;
        } catch (error) {
          failed = true;
          throw error;
        }
      }),
    );
    // Object.fromEntries cannot express the per-key types; #loadOne guarantees them by kind.
    return Object.fromEntries(results) as LoadedAssets<M>;
  }

  /** Releases every asset, including ones whose download is still in flight. */
  dispose(): void {
    for (const pending of this.#cache.values()) {
      pending.then(disposeAsset, () => undefined);
    }
    this.#cache.clear();
  }

  #loadOne({ kind, path }: AssetDefinition): Promise<LoadedAsset> {
    const cached = this.#cache.get(path);
    if (cached) return cached;

    const pending = this.#loaders[kind](this.#baseUrl + path).catch((cause: unknown) => {
      this.#cache.delete(path);
      throw new AssetLoadError(path, cause);
    });
    this.#cache.set(path, pending);
    return pending;
  }
}

function disposeAsset(asset: LoadedAsset): void {
  if ('scene' in asset) disposeObject3D(asset.scene, { textures: true });
  else if ('regions' in asset) asset.texture.dispose();
  else asset.dispose();
}
