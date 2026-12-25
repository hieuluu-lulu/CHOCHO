import { ISLET, ISLET_LANDING, ISLET_SHALLOWS } from '../countryside/isletLayout';
import { COUNTRY_LANDSCAPE } from '../countryside/fields';
import { onLand } from '../countryside/onLand';
import { addFishingPlace } from '../kit/fishingPlace';
import { addArecaPalm } from '../kit/palms';
import { addStoneBench } from '../kit/props';
import { NORTH_WHARF, SOUTH_WHARF } from '../countryside/riverLayout';
import { addFishRack, addJetty, addReeds, JETTY_HEIGHT } from '../kit/riverside';
import { addStiltHouse } from '../kit/stiltHouse';
import { addWharf } from '../kit/wharf';
import { FACING } from '../neighborhood/layout';
import type { WorldBuilder } from '../WorldBuilder';

/** The shallows are closed by so many straight pieces, thick enough to hold a runner. */
const PIECES = 72;
const BARRIER = { height: 12, thickness: 0.5 } as const;
/** Half the width of the walk of a wharf. */
const WALK = 1;

/** Houses on stilts along the river: how far round the island they stand, in degrees. */
const STILT_HOUSES: readonly {
  readonly at: number;
  readonly width: number;
  readonly wall: string;
  readonly roof: string;
}[] = [
  { at: 32.5, width: 4, wall: '#D9A05B', roof: '#A65A45' },
  { at: 38, width: 4.6, wall: '#8DB58A', roof: '#8FA9B0' },
  { at: 43.5, width: 4.2, wall: '#C98A6A', roof: '#5B8FA8' },
  { at: 49, width: 4.4, wall: '#D8C07A', roof: '#A65A45' },
  { at: -5, width: 4.4, wall: '#7FA9B8', roof: '#A65A45' },
  { at: -10.5, width: 4.2, wall: '#D8C07A', roof: '#5B8FA8' },
  { at: -16, width: 4.6, wall: '#C98A6A', roof: '#8FA9B0' },
  { at: -21.5, width: 4.2, wall: '#7FA9B8', roof: '#A65A45' },
  { at: -27, width: 4.4, wall: '#8DB58A', roof: '#8FA9B0' },
  { at: -32.5, width: 4, wall: '#D9A05B', roof: '#5B8FA8' },
  { at: 172, width: 4.4, wall: '#8DB58A', roof: '#A65A45' },
  { at: 178, width: 4.2, wall: '#D9A05B', roof: '#8FA9B0' },
  { at: 184, width: 4.4, wall: '#7FA9B8', roof: '#5B8FA8' },
];

/** The edge of the island: its landing and wharves, houses on stilts and reeds. */
export function buildShore(world: WorldBuilder): void {
  closeShallows(world);
  addLanding(world);
  for (const [index, { at, ...house }] of STILT_HOUSES.entries())
    addStiltHouse(world, { ...onShore(at, 0.7), ...house, seed: index });
  addWharves(world);
  addGrowth(world);
}

/** A spot at the water's edge, so far out from it, facing the river. */
function onShore(degrees: number, out: number): { x: number; z: number; yaw: number } {
  const angle = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [nx, nz] = [cos / ISLET.halfX, sin / ISLET.halfZ];
  const length = Math.hypot(nx, nz);
  return {
    x: ISLET.x + cos * ISLET.halfX + (nx / length) * out,
    z: ISLET.z + sin * ISLET.halfZ + (nz / length) * out,
    yaw: Math.atan2(-nx, -nz),
  };
}

/** Where the shallows end the river is too deep: a ring that only the landings lead through. */
function closeShallows(world: WorldBuilder): void {
  const [reachX, reachZ] = [ISLET.halfX + ISLET_SHALLOWS, ISLET.halfZ + ISLET_SHALLOWS];
  const angleOf = (z: number): number => Math.asin((z - ISLET.z) / reachZ);
  // From north to south: each gap as the angles at which it begins and ends.
  const gaps = [
    { z: NORTH_WHARF.z, half: WALK },
    { z: ISLET_LANDING.z, half: ISLET_LANDING.width / 2 },
    { z: SOUTH_WHARF.z, half: WALK },
  ].map(({ z, half }) => [angleOf(z - half), angleOf(z + half)] as const);
  gaps.forEach(([, from], index) => {
    const next = gaps[(index + 1) % gaps.length];
    if (!next) return;
    const to = next[0] + (index === gaps.length - 1 ? Math.PI * 2 : 0);
    const pieces = Math.max(Math.round(((to - from) / (Math.PI * 2)) * PIECES), 1);
    for (let piece = 0; piece < pieces; piece += 1) {
      const [a, b] = [piece, piece + 1].map((at) => from + ((to - from) * at) / pieces) as [
        number,
        number,
      ];
      const [x1, z1] = [ISLET.x + Math.cos(a) * reachX, ISLET.z + Math.sin(a) * reachZ];
      const [x2, z2] = [ISLET.x + Math.cos(b) * reachX, ISLET.z + Math.sin(b) * reachZ];
      const length = Math.hypot(x2 - x1, z2 - z1);
      const yaw = Math.atan2(-(z2 - z1), x2 - x1);
      world.place({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, yaw }, (prop) => {
        prop.barrierBox(length + 0.1, BARRIER.height, BARRIER.thickness, { y: -1 });
      });
    }
  });
}

/** Where the boats of the river put in: north and south of the ferry's landing. */
function addWharves(world: WorldBuilder): void {
  for (const [plan, goods] of [
    [NORTH_WHARF, ['fruit', 'greens']],
    [SOUTH_WHARF, ['fish', 'fruit']],
  ] as const)
    onLand(world, plan, () => {
      addWharf(world, { ...plan, yaw: FACING.east, goods });
    });
}

function addLanding(world: WorldBuilder): void {
  onLand(world, ISLET_LANDING, () => {
    addJetty(world, { ...ISLET_LANDING, yaw: FACING.east });
    addFishingPlace(world, {
      x: ISLET_LANDING.x + ISLET_LANDING.length - 0.7,
      y: JETTY_HEIGHT,
      z: ISLET_LANDING.z - 0.5,
      yaw: FACING.east,
      seed: 11,
    });
  });
  const bench = { x: -182.6, z: -1.4 };
  onLand(world, bench, () => {
    addStoneBench(world, { ...bench, yaw: FACING.east });
  });
}

/** Reeds in the shallows wherever nobody lives, and palms on the beach. */
function addGrowth(world: WorldBuilder): void {
  const stands = 54;
  for (let index = 0; index < stands; index += 1) {
    const at = (index / stands) * 360 + (index % 3) * 3;
    const { x, z } = onShore(at, 1.2);
    if (x > ISLET.x && Math.abs(z - ISLET_LANDING.z) < 9) continue;
    if (x > ISLET.x && [NORTH_WHARF, SOUTH_WHARF].some((wharf) => Math.abs(z - wharf.z) < 8))
      continue;
    const taken = STILT_HOUSES.some((house) => {
      const off = Math.abs(((at - house.at + 540) % 360) - 180);
      return off < 3.4;
    });
    if (!taken) addReeds(world, { x, z, count: 6 + (index % 3) * 2, spread: 0.8 });
  }
  for (const [at, height] of [
    [55, 7.2],
    [-3.6, 6.2],
    [-38, 7],
    [96, 6.4],
    [140, 7.2],
    [250, 6.8],
    [262, 6.2],
  ] as const) {
    const { x, z } = onShore(at, -1.5);
    onLand(world, { x, z }, () => {
      addArecaPalm(world, { x, z, yaw: at, height });
    });
  }
  const rack = onShore(17.6, -2.6);
  world.within({ y: COUNTRY_LANDSCAPE.heightAt(rack.x, rack.z) }, () => {
    addFishRack(world, rack);
  });
}
