import type { AssetManifest } from './assetTypes';

/** Assets that must be ready before the first scene can be shown. */
export const BOOT_ASSETS = {
  paving: { kind: 'texture', path: 'textures/paving.png' },
  plaster: { kind: 'texture', path: 'textures/plaster.png' },
  brick: { kind: 'texture', path: 'textures/brick.png' },
  roofTiles: { kind: 'texture', path: 'textures/roof-tiles.png' },
  wood: { kind: 'texture', path: 'textures/wood.png' },
  foliage: { kind: 'texture', path: 'textures/foliage.png' },
} as const satisfies AssetManifest;
