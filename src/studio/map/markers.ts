import { COURSES, TET } from './courses';
import { FINDS } from './finds';
import { FUN } from './fun';
import { JOBS } from './jobs';
import { LIVING } from './living';
import { LAYERS, type LayerId, type Marker } from './marker';
import { OWN } from './own';

/** Everything on the map, layer after layer. It is what the game has: nothing is written twice. */
export const MARKERS: readonly Marker[] = [
  ...FINDS,
  ...LIVING,
  ...JOBS,
  ...FUN,
  ...OWN,
  ...COURSES,
  ...TET,
];

const BY_ID: ReadonlyMap<string, Marker> = new Map(MARKERS.map((marker) => [marker.id, marker]));

export const markerOf = (id: string): Marker | undefined => BY_ID.get(id);

export const layerOf = (id: LayerId): (typeof LAYERS)[number] =>
  LAYERS.find((layer) => layer.id === id) ?? LAYERS[0];
