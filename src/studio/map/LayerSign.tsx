import type { CSSProperties } from 'react';
import type { LayerId } from './marker';
import { layerOf } from './markers';

/** The colour of a layer, for the styles of whatever belongs to it. */
export const tint = (layer: LayerId): CSSProperties => ({
  ['--tint' as string]: layerOf(layer).color,
});

/** The sign of a layer, white on its colour. */
export function LayerSign({ layer }: { readonly layer: LayerId }) {
  return (
    <svg className="sign" viewBox="-14 -14 28 28" style={tint(layer)} aria-hidden="true">
      <circle r="12.4" />
      <path d={layerOf(layer).sign} fillRule="evenodd" transform="scale(0.84)" />
    </svg>
  );
}
