import type { SecretPlaces } from '../../systems/SecretSystem';
import { HILL_TOP, PLANK_BRIDGE, TEA_HILL } from '../countryside/eastLayout';
import { BIRD_HUT } from '../countryside/groveLayout';
import { ISLET_LANDING } from '../countryside/isletLayout';
import { BRIDGE, MOUND } from '../countryside/layout';
import { BEACH, LIGHTHOUSE } from '../countryside/seaLayout';

/**
 * Where the hidden missions of the village are done. Each is a place that somebody comes by, and
 * wide enough that whoever has read the riddle does not have to look for the right tile.
 */
export const NEIGHBORHOOD_SECRETS: SecretPlaces = {
  'bird-hut': { ...at(BIRD_HUT), radius: 4.5 },
  // All round its foot.
  lighthouse: { ...at(LIGHTHOUSE), radius: 13 },
  'tea-hill': { ...at(HILL_TOP), radius: TEA_HILL.halfX },
  beach: { ...at(BEACH), radius: 16 },
  'bamboo-bridge': { ...at(BRIDGE), radius: BRIDGE.length / 2 + 0.6 },
  // In front of the communal house.
  'communal-yard': { x: -24, z: 18.4, radius: 7 },
  // From some 25 m off the shore on, in front of the chairs.
  'open-sea': { x: 378, z: -2, radius: 52 },
  'plank-bridge': { ...at(PLANK_BRIDGE), radius: PLANK_BRIDGE.length / 2 },
  'field-shrine': { ...at(MOUND), radius: 6 },
  'salt-pans': { x: 214, z: 28, radius: 10 },
  'islet-landing': { ...at(ISLET_LANDING), radius: 9 },
};

function at({ x, z }: { readonly x: number; readonly z: number }): { x: number; z: number } {
  return { x, z };
}
