import { PALETTE } from '../../../data/palette';
import {
  addBeachNet,
  addChangingHuts,
  addLookout,
  addRingStand,
  addThatchedParasol,
} from '../kit/bathing';
import { addBasketBoat } from '../kit/basketBoat';
import { addBeachShelter } from '../kit/beachShelter';
import { addDeckchair, addDriftwood, addSandcastle } from '../kit/beachThings';
import { addCoconutStall } from '../kit/coconutStall';
import { addDivingJetty } from '../kit/divingJetty';
import { addKiteStand } from '../kit/kiteStand';
import { addLighthouse } from '../kit/lighthouse';
import { addParasol, addStoolTable } from '../kit/streetLife';
import { FACING } from '../neighborhood/layout';
import type { WorldBuilder } from '../WorldBuilder';
import { layFlotsam, plantDune, stand } from './buildSea';
import { onLand } from './onLand';
import {
  BAY,
  BEACH_CHAIRS,
  BEACH_HUTS,
  BEACH_KITES,
  BEACH_NET,
  BEACH_SHELTERS,
  COCONUT_STALL,
  LIGHTHOUSE,
  LOOKOUT,
  RING_STAND,
  SANDCASTLE,
  SEA_JETTY,
} from './seaLayout';

/** The northern end: hardly anybody comes here, but for the lighthouse. */
export function buildFarNorthBeach(world: WorldBuilder): void {
  plantDune(world, 'far-north');
  onLand(world, LIGHTHOUSE, () => {
    addLighthouse(world, { ...LIGHTHOUSE, yaw: FACING.south });
  });
  for (const [x, z, yaw] of [
    [285.4, -92, 1.1],
    [286.8, -121, 1.9],
    [284.2, -147, 0.6],
  ] as const)
    stand(world, [x, z], (at) => {
      addDriftwood(world, { ...at, yaw });
    });
  // Somebody has left their basket boat up on the sand.
  stand(world, [281.4, -108.4], (at) => {
    addBasketBoat(world, { ...at, yaw: 1.2, over: true });
  });
  layFlotsam(world, BAY.north + 8, -78);
}

/** Where the road comes to the sea: coconuts to drink, parasols, kites, and a castle of sand. */
export function buildBathingBeach(world: WorldBuilder): void {
  plantDune(world, 'north');
  onLand(world, COCONUT_STALL, () => {
    addCoconutStall(world, { ...COCONUT_STALL, yaw: FACING.east });
  });
  stand(world, [277.4, -3.4], (at) => {
    addStoolTable(world, { ...at, color: PALETTE.plasticBlue });
  });
  stand(world, [277.8, -8.8], (at) => {
    addStoolTable(world, { ...at, color: PALETTE.plasticRed });
  });
  onLand(world, BEACH_KITES, () => {
    addKiteStand(world, BEACH_KITES);
  });
  layChairs(world, (z) => z < 0);
  raiseShelter(world, 0);
  onLand(world, SANDCASTLE, () => {
    addSandcastle(world, { ...SANDCASTLE, yaw: 0.5 });
  });
  stand(world, [284.8, -33], (at) => {
    addDriftwood(world, { ...at, yaw: 1.3 });
  });
  stand(world, [286, -56], (at) => {
    addDriftwood(world, { ...at, yaw: 2 });
  });
  layFlotsam(world, -70, 4);
}

/** The busiest part: the jumping jetty, swim rings, where one changes, and the lifeguard. */
export function buildJettyBeach(world: WorldBuilder): void {
  plantDune(world, 'south');
  addDivingJetty(world, { ...SEA_JETTY, yaw: FACING.east });
  onLand(world, RING_STAND, () => {
    addRingStand(world, { ...RING_STAND, yaw: FACING.east });
  });
  onLand(world, BEACH_HUTS, () => {
    addChangingHuts(world, { ...BEACH_HUTS, yaw: FACING.east });
  });
  onLand(world, LOOKOUT, () => {
    addLookout(world, { ...LOOKOUT, yaw: FACING.east });
  });
  layChairs(world, (z) => z > 0 && z < 42);
  raiseShelter(world, 1);
  layFlotsam(world, 6, 40);
}

/** The south: more parasols, and room to play ball. */
export function buildFarSouthBeach(world: WorldBuilder): void {
  plantDune(world, 'far-south');
  layChairs(world, (z) => z > 42);
  raiseShelter(world, 2);
  onLand(world, BEACH_NET, () => {
    addBeachNet(world, { ...BEACH_NET, yaw: 0 });
  });
  stand(world, [285.6, 83], (at) => {
    addDriftwood(world, { ...at, yaw: 1.6 });
  });
  stand(world, [282.6, 104.4], (at) => {
    addDriftwood(world, { ...at, yaw: 0.9 });
  });
  layFlotsam(world, 44, BAY.south - 8);
}

/** The long roof of one part of the beach, looking at the sea. */
function raiseShelter(world: WorldBuilder, index: 0 | 1 | 2): void {
  const spot = BEACH_SHELTERS[index];
  onLand(world, spot, () => {
    addBeachShelter(world, { ...spot, yaw: FACING.east });
  });
}

/** Parasols, each between two chairs; every other pair sits in the shade of palm leaves. */
function layChairs(world: WorldBuilder, here: (z: number) => boolean): void {
  for (const { x, z, color, thatched } of BEACH_CHAIRS) {
    if (!here(z)) continue;
    stand(world, [x, z], (at) => {
      if (thatched) addThatchedParasol(world, at);
      else
        world.place(at, (prop) => {
          addParasol(prop, color, { x: 0, z: 0 });
        });
    });
    for (const side of [-1, 1])
      stand(world, [x + 0.25, z + side * 0.95], (at) => {
        addDeckchair(world, { ...at, yaw: FACING.east, color });
      });
  }
}
