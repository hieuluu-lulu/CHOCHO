import type { PaperLantern } from '../../entities/Fair/PaperLanterns';
import type { AreaFair } from '../Area';
import { BAND_HOOKS, BAND_HUT, BAND_LAMPS } from '../kit/bandHut';
import { addCulm, addTie } from '../kit/bambooWork';
import { addSmallFlag, FAIR_GATE_HOOK } from '../kit/fairGate';
import { HUT, HUT_HOOK, HUT_LAMP } from '../kit/fairHut';
import { addFairMat, addLanternRack, FAIR_RACK_HOOKS } from '../kit/fairMat';
import { addFairStall, FAIR_STALL, FAIR_STALL_WIDTH } from '../kit/fairStalls';
import { hangOn, stringOf, type Hanging } from '../kit/lanternLine';
import { addStormLamp } from '../kit/oilLamp';
import type { SurfaceMaterials } from '../surfaces';
import { WorldBuilder, type Offset } from '../WorldBuilder';
import { FAIR_GATE } from './buildFairGround';
import { NEIGHBORHOOD_FAIR } from './fairGround';
import { FACING } from './layout';

const { lines, mat, sellers, huts, bandHut } = NEIGHBORHOOD_FAIR;
/** The rack stands behind those who make lanterns, against the fence. */
const RACK = { x: mat.middle.x - 0.1, z: 12.24, yaw: FACING.south } as const;
/** Two flags by the road show from afar that there is something on. */
const FLAGPOLES = [
  { x: -49.7, z: 9.5, side: -1 },
  { x: -43.2, z: 9.5, side: 1 },
] as const;
const FLAG = { pole: 4.6, size: 0.86 } as const;
/** A flag flies so high above a line of lanterns, on every other pole. */
const MAST = 0.95;

const RED = '#E8362C';
const AMBER = '#F7A81E';
/** Red and yellow are most of them, as everywhere; the others come in between. */
const PAPERS = [
  ...[RED, AMBER, '#E8488A', '#3FA64B', RED, '#F2701D', '#2F86D6', AMBER, '#8B56C8'],
] as const;
const paperOf = (index: number): string => PAPERS[index % PAPERS.length] ?? RED;

/** A spot of something that stands at `origin` and is turned, on the map. */
function onMap({ x = 0, y = 0, z = 0, yaw = 0 }: Offset, spot: Hanging): Hanging {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  return {
    x: x + spot.x * cos + spot.z * sin,
    y: y + spot.y,
    z: z - spot.x * sin + spot.z * cos,
  };
}

/** The lanterns: over the lane, at the huts and the stalls, and those on the rack. */
function hangLanterns(): PaperLantern[] {
  const overLane = lines.flatMap(hangOn).map((spot, index): PaperLantern => ({
    ...spot,
    ...{ shape: index % 5 < 3 ? 'globe' : 'bulb', color: paperOf(index), yaw: index * 0.8 },
    pool: index % 2 === 0,
  }));
  const atHuts = huts.map((hut, index): PaperLantern => ({
    ...onMap(hut, HUT_HOOK),
    ...{ shape: 'bulb', color: index % 2 ? RED : AMBER, yaw: index, pool: true },
  }));
  const atBand = BAND_HOOKS.map((hook): PaperLantern => ({
    ...onMap(bandHut, hook),
    ...{ shape: 'globe', color: RED, yaw: 0, pool: true },
  }));
  const atStalls = sellers.map((seller, index): PaperLantern => ({
    ...onMap(stallOf(seller), { x: -FAIR_STALL_WIDTH / 2 + 0.08, y: 2.44, z: -1 }),
    ...{ shape: 'globe', color: index ? AMBER : '#E8488A', yaw: 0, pool: false },
  }));
  const finished = FAIR_RACK_HOOKS.map(([x, y, z], index): PaperLantern => ({
    ...onMap(RACK, { x, y, z }),
    ...{ shape: index < 4 ? 'star' : index % 2 ? 'globe' : 'bulb', color: paperOf(index + 4) },
    ...{ yaw: RACK.yaw, pool: false },
  }));
  const atGate = [-1, 1].map((side): PaperLantern => ({
    ...onMap(FAIR_GATE, { x: side * FAIR_GATE_HOOK.x, y: FAIR_GATE_HOOK.y, z: 0 }),
    ...{ shape: 'globe', color: RED, yaw: side, pool: true },
  }));
  return [...overLane, ...atHuts, ...atBand, ...atStalls, ...finished, ...atGate];
}

const stallOf = ({ x, z }: { readonly x: number; readonly z: number }) => ({
  ...{ x, z: z + FAIR_STALL.seller, yaw: FACING.south },
});

/** In every hut, on both sides of the band, over the goods of the stalls, and before the gate. */
function shining(): Hanging[] {
  return [
    ...huts.map((hut) => onMap(hut, HUT_LAMP)),
    ...BAND_LAMPS.map((lamp) => onMap(bandHut, { ...lamp, z: lamp.z - 0.3 })),
    ...sellers.map((seller) => onMap(stallOf(seller), { x: 0, y: 1.1, z: -0.1 })),
    ...[-0.8, 0.8].map((x) => onMap(FAIR_GATE, { x, y: 3.3, z: -0.5 })),
  ];
}

/** The poles, one where lines meet, with flags on some of them; and the strings between them. */
function addLines(world: WorldBuilder): void {
  const poles = new Map<string, readonly [x: number, z: number, height: number]>();
  for (const { from, to, height } of lines)
    for (const { x, z } of [from, to]) {
      // At the gate they are tied to its posts.
      const atGate = Math.abs(x - FAIR_GATE.x) < 2 && Math.abs(z - FAIR_GATE.z) < 0.3;
      const key = `${String(x)} ${String(z)}`;
      if (!atGate) poles.set(key, [x, z, Math.max(height, poles.get(key)?.[2] ?? 0)]);
    }
  [...poles.values()].forEach(([x, z, height], index) => {
    world.place({ x, z }, (prop) => {
      const isMast = index % 2 === 0 && height > 3.7;
      const top = height + (isMast ? MAST : 0.14);
      addCulm(prop, [0, 0, 0], [0, top, 0], 0.046, undefined, 7);
      addTie(prop, [0, height, 0], 0.06, 'y');
      prop.solidCylinder(0.06, height);
      if (isMast) addSmallFlag(prop, { x: 0, y: top - 0.04, z: 0 }, 0.56, x < FAIR_GATE.x ? 1 : -1);
    });
  });
  for (const line of lines)
    world.place({}, (prop) => {
      for (const { geometry, color } of stringOf(line)) prop.shape(geometry, color);
    });
}

/** Everything that is put up in the afternoon before a fair, and taken down the morning after. */
export const raiseFair = (materials: SurfaceMaterials): ReturnType<AreaFair['raise']> => {
  const world = new WorldBuilder();
  addLines(world);
  for (const { side, ...at } of FLAGPOLES)
    world.place(at, (prop) => {
      addCulm(prop, [0, -0.2, 0], [side * 0.05, FLAG.pole, 0], 0.05, undefined, 7);
      addSmallFlag(prop, { x: side * 0.05, y: FLAG.pole - 0.05, z: 0 }, FLAG.size, side);
      prop.solidCylinder(0.07, FLAG.pole);
    });
  const [toys, sweets] = sellers.map(stallOf);
  if (toys) addFairStall(world, { ...toys, goods: 'toys' });
  if (sweets) addFairStall(world, { ...sweets, goods: 'sweets' });
  // A lamp under every roof, so that the players see their cards and are seen themselves.
  for (const { x, z, yaw } of huts)
    world.place({ x, z, yaw }, (prop) => {
      addStormLamp(prop, HUT_LAMP, { drop: HUT_LAMP.y - HUT.floor - 0.03, reach: 0.92 });
    });
  world.place({ x: bandHut.x, z: bandHut.z, yaw: bandHut.yaw }, (prop) => {
    for (const lamp of BAND_LAMPS)
      addStormLamp(prop, lamp, { drop: lamp.y - BAND_HUT.floor - 0.03, reach: 1.05 });
  });
  addFairMat(world, mat.middle);
  addLanternRack(world, RACK);
  return {
    object: world.build('fair', materials),
    ...{ solids: world.solids, lights: world.lights, lanterns: hangLanterns(), shine: shining() },
  };
};
