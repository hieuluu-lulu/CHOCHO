import { PALETTE } from '../../../data/palette';
import { addBicycle } from '../kit/bicycle';
import { addCountryHouse } from '../kit/countryHouse';
import { addClayJar } from '../kit/farmyard';
import {
  addAltarTable,
  addFeastKitchen,
  addFeastTable,
  addFeastTent,
  addPalmGate,
  addSpeaker,
} from '../kit/feast';
import { addArecaPalm } from '../kit/palms';
import { addBananaPlant } from '../kit/banana';
import { addPottedPlant } from '../kit/props';
import { addBunting } from '../kit/streetLife';
import { FEAST_GATE, FEAST_HOUSE, FEAST_YARD, ISLET, STREET } from '../countryside/isletLayout';
import { addFence } from '../neighborhood/compounds';
import { FACING, HEDGE } from '../neighborhood/layout';
import type { WorldBuilder } from '../WorldBuilder';
import {
  ALTAR_TABLE,
  FEAST_ALTAR,
  FEAST_BICYCLES,
  FEAST_KITCHEN,
  FEAST_SPEAKER,
  FEAST_TABLES,
  FEAST_TENT,
} from './feastPlan';

const { minX: WEST, maxX: EAST, minZ: NORTH, maxZ: SOUTH } = FEAST_YARD;
const BICYCLE_COLORS = [
  PALETTE.plasticBlue,
  PALETTE.plasticRed,
  PALETTE.accentTurquoise,
  PALETTE.gold,
] as const;

/**
 * Nhà có giỗ: a gate of palm leaves on the street, a brick yard under a striped tent full of
 * tables, the altar in front of the house, and behind the tent's corner the fires where it is
 * all cooked.
 */
export function buildFeast(world: WorldBuilder): void {
  world.within({ y: ISLET.height }, () => {
    addPalmGate(world, {
      x: FEAST_GATE.x,
      z: STREET.minZ - 0.5,
      yaw: FACING.south,
      width: FEAST_GATE.width - 0.5,
      text: 'ĐÁM GIỖ',
    });
    addCountryHouse(world, {
      ...FEAST_HOUSE,
      model: 'ruong',
      yaw: FACING.south,
      width: 11,
      wall: '#F6E3B4',
      annex: 'left',
    });
    addAltarTable(world, { ...FEAST_ALTAR, ...ALTAR_TABLE, yaw: FACING.south });
    addFeastTent(world, { ...FEAST_TENT, colors: ['#3F8FC4', '#FBF3DF'] });
    for (const table of FEAST_TABLES) addFeastTable(world, table);
    addFeastKitchen(world, { ...FEAST_KITCHEN, yaw: FACING.south });
    addSpeaker(world, { ...FEAST_SPEAKER, yaw: FACING.south });
    FEAST_BICYCLES.forEach((x, index) => {
      const color = BICYCLE_COLORS[index % BICYCLE_COLORS.length] ?? PALETTE.plasticRed;
      addBicycle(world, { x, z: SOUTH - 1.3, yaw: 0.1, color });
    });

    const half = HEDGE / 2;
    addFence(world, 'hedge', WEST + half, NORTH, WEST + half, SOUTH);
    addFence(world, 'hedge', EAST - half, NORTH, EAST - half, SOUTH);
    addFence(world, 'hedge', WEST, NORTH + half, EAST, NORTH + half);
    for (const [x, z, height] of [
      [WEST + 2, -29.4, 6.8],
      [WEST + 3.6, -31, 7.6],
      [EAST - 2.2, -31, 7.2],
    ] as const)
      addArecaPalm(world, { x, z, yaw: x, height });
    addBananaPlant(world, { x: WEST + 1.8, z: -25.6, yaw: 1, scale: 1.6, solid: true });
    addClayJar(world, { x: EAST - 1.8, z: -23.4 });
    addClayJar(world, { x: EAST - 1.8, z: -22.2, lid: false });
    for (const side of [-1, 1]) {
      addPottedPlant(world, { x: FEAST_ALTAR.x + side * 2, z: FEAST_ALTAR.z, kind: 'spiky' });
      // From the gate to the tent, over the passage between the shops.
      addBunting(world, {
        from: [FEAST_GATE.x + side * 2.2, 3.9, STREET.minZ - 1],
        to: [FEAST_GATE.x - side * 2.2, 3.9, SOUTH],
        sag: 0.4,
      });
    }
  });
}
