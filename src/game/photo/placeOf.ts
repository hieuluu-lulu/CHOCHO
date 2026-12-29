import type { PlaceId } from '../../data/collectibles';
import type { Spot } from '../navigation/Spot';

/** So far beyond where one finds a place its name still holds, in meters. */
const AROUND = 16;

interface Place extends Spot {
  readonly id: PlaceId;
  readonly radius: number;
}

/** What the village calls a spot: the place that it is in, or that is nearest; null far from any. */
export function placeOf(places: readonly Place[], { x, z }: Spot): PlaceId | null {
  let named: PlaceId | null = null;
  let least = AROUND;
  for (const place of places) {
    const away = Math.hypot(place.x - x, place.z - z) - place.radius;
    if (away < least) [named, least] = [place.id, away];
  }
  return named;
}
