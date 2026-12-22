import type { AssetManifest } from './assetTypes';

/** Assets that must be ready before the first scene can be shown. */
export const BOOT_ASSETS = {
  paving: { kind: 'texture', path: 'textures/paving.png' },
  plaster: { kind: 'texture', path: 'textures/plaster.png' },
  brick: { kind: 'texture', path: 'textures/brick.png' },
  roofTiles: { kind: 'texture', path: 'textures/roof-tiles.png' },
  wood: { kind: 'texture', path: 'textures/wood.png' },
  yardTiles: { kind: 'texture', path: 'textures/yard-tiles.png' },
  metal: { kind: 'texture', path: 'textures/metal.png' },
  signs: { kind: 'signs', path: 'signs' },
} as const satisfies AssetManifest;
