import { PALETTE } from '../../../data/palette';
import { addBicycle } from '../kit/bicycle';
import {
  addBarrel,
  addCrate,
  addPottedPlant,
  addStoneBench,
  addStool,
  addWaterJar,
} from '../kit/props';
import { addGroceryShop } from '../kit/shop';
import { addTree } from '../kit/trees';
import { FACING, type BuildContext } from './context';
import { addHouseLot, type HouseLot } from './lots';

const DARK_RED = '#8A2F2A';

/**
 * The two blocks between the alleys: the corner shop and nine houses behind fenced yards. Houses
 * stand back to back and wall to wall, so a block can only be crossed where a path is left open.
 */
export function buildBlocks({ level, signs, random }: BuildContext): void {
  const shop = level.chunk('shop');
  addGroceryShop(shop, {
    x: -2.5,
    z: -9,
    yaw: FACING.east,
    width: 8,
    depth: 9.5,
    signs: { front: signs.shop, side: signs.shopSide, price: signs.teaPrice },
    random,
  });
  // Stock left outside, along the lower alley.
  addCrate(shop, { x: -9.6, z: -4.5, size: 0.9, yaw: 0.15 });
  addBarrel(shop, { x: -10.7, z: -4.6 });
  shop.place({ x: -4.6, z: -4.98 }, (prop) => {
    prop.sign(signs.alleyMain, 0.9, 0.28, { y: 1.3, yaw: Math.PI });
  });

  const westOfMain = level.chunk('block-west-inner');
  const eastOfWest = level.chunk('block-west-outer');
  const eastOfMain = level.chunk('block-east-inner');
  const westOfEast = level.chunk('block-east-outer');
  const lots: readonly (readonly [chunk: typeof shop, lot: HouseLot])[] = [
    [
      westOfMain,
      {
        x: -2.5,
        z: -17,
        yaw: FACING.east,
        frontage: 8,
        depth: 9.5,
        yard: 3,
        house: { floors: 2, wall: PALETTE.wallMint, roof: 'gable', sides: ['left'] },
        fence: 'railing',
        paint: PALETTE.turquoiseDeep,
        gate: { at: 1.4, width: 2.4, state: 'open', style: 'sunburst' },
        sideFences: { left: 3 },
        plate: signs.number3,
        warning: signs.dogWarning,
        furnish: (yard) => {
          addWaterJar(yard, { x: -3.2, z: 2.3 });
          addPottedPlant(yard, { x: -2.1, z: 2.55, kind: 'bush' });
          addPottedPlant(yard, { x: -3.4, z: 0.85, kind: 'spiky' });
          addBicycle(yard, { x: 3.45, z: 1.35, color: PALETTE.plasticRed });
        },
      },
    ],
    [
      westOfMain,
      {
        x: -2.5,
        z: -27,
        yaw: FACING.east,
        frontage: 8,
        depth: 9.5,
        yard: 3.5,
        house: {
          floors: 3,
          wall: PALETTE.wallPink,
          roof: 'flat',
          tank: true,
          balcony: 'parapet',
          sides: ['left', 'right'],
        },
        fence: 'wall',
        paint: DARK_RED,
        gate: { at: -1.2, width: 2.2, state: 'closed', style: 'spears' },
        sideFences: { left: 3.5, right: 3.5 },
        plate: signs.number5,
        furnish: (yard) => {
          addTree(yard, { x: 2.4, z: 1.9, trunk: 2.5, crown: 1.5, kind: 'shade' });
        },
      },
    ],
    [
      eastOfWest,
      {
        x: -22,
        z: -9,
        yaw: FACING.west,
        frontage: 8,
        depth: 10,
        yard: 3,
        house: { floors: 2, wall: PALETTE.limewash, roof: 'gable', laundry: true, sides: ['left'] },
        fence: 'railing',
        paint: PALETTE.binGreen,
        gate: { at: 0, width: 2.4, state: 'closed', style: 'spears' },
        sideFences: { left: 3 },
        plate: signs.number8,
        furnish: (yard) => {
          addPottedPlant(yard, { x: -3.2, z: 0.9, kind: 'bush' });
          addPottedPlant(yard, { x: -2.3, z: 0.9, kind: 'spiky' });
          addWaterJar(yard, { x: 3.2, z: 2.2 });
          addBicycle(yard, { x: 2.6, z: 0.8, yaw: FACING.west, color: PALETTE.accentTurquoise });
        },
      },
    ],
    [
      eastOfWest,
      {
        x: -22,
        z: -17,
        yaw: FACING.west,
        frontage: 8,
        depth: 10,
        yard: 2.5,
        house: { floors: 1, wall: PALETTE.wallWhite, roof: 'gable', sides: ['right'] },
        fence: 'wall',
        paint: PALETTE.plasticBlue,
        gate: { at: 1.5, width: 2.2, state: 'open', style: 'spears' },
        sideFences: { left: 2.5, right: 2.5 },
        plate: signs.number11,
        furnish: (yard) => {
          addWaterJar(yard, { x: -3.1, z: 1.75 });
          addStool(yard, { x: -2.1, z: 1.5, color: PALETTE.plasticBlue });
          addPottedPlant(yard, { x: -3.3, z: 0.7, kind: 'bush' });
          addPottedPlant(yard, { x: 3.45, z: 1.95, kind: 'spiky' });
        },
      },
    ],
    [
      eastOfWest,
      {
        x: -22,
        z: -29.5,
        yaw: FACING.west,
        frontage: 13,
        depth: 10,
        yard: 4,
        house: {
          floors: 2,
          wall: PALETTE.wallBlue,
          roof: 'flat',
          tank: true,
          width: 9,
          offset: 2,
          sides: ['left', 'right'],
        },
        fence: 'railing',
        paint: PALETTE.gateCharcoal,
        gate: { at: -3.5, width: 3, state: 'open', style: 'sunburst' },
        sideFences: { left: 10, right: 4 },
        floor: PALETTE.courtTile,
        plate: signs.number12,
        warning: signs.dogWarning,
        furnish: (yard) => {
          addTree(yard, { x: -4.5, z: 7, trunk: 2.7, crown: 2, kind: 'shade' });
          addStoneBench(yard, { x: 4.6, z: 0.8, yaw: Math.PI });
          addBicycle(yard, { x: 0.3, z: 0.8, yaw: FACING.west, color: PALETTE.plasticBlue });
          addPottedPlant(yard, { x: 6, z: 3.4, kind: 'bush' });
          addPottedPlant(yard, { x: -6, z: 4.7, kind: 'spiky' });
        },
      },
    ],
    [
      eastOfMain,
      {
        x: 2.5,
        z: -9.5,
        yaw: FACING.west,
        frontage: 9,
        depth: 9.5,
        yard: 3,
        house: { floors: 2, wall: PALETTE.limewash, roof: 'gable', sides: ['left', 'right'] },
        fence: 'railing',
        paint: PALETTE.plasticBlue,
        gate: { at: 1.8, width: 2.4, state: 'open', style: 'spears' },
        sideFences: { left: 3, right: 3 },
        plate: signs.number7,
        furnish: (yard) => {
          addStoneBench(yard, { x: -3, z: 2.45 });
          addPottedPlant(yard, { x: -4, z: 0.8, kind: 'bush' });
          addPottedPlant(yard, { x: 3.9, z: 2.45, kind: 'spiky' });
          addWaterJar(yard, { x: 3.85, z: 0.9 });
        },
      },
    ],
    [
      eastOfMain,
      {
        x: 2.5,
        z: -27.5,
        yaw: FACING.west,
        frontage: 7,
        depth: 9.5,
        yard: 2.5,
        house: {
          floors: 3,
          wall: PALETTE.sunlitCream,
          roof: 'flat',
          balcony: 'parapet',
          sides: ['left', 'right'],
        },
        fence: 'wall',
        paint: PALETTE.gateCharcoal,
        gate: { at: 0, width: 2.2, state: 'closed', style: 'sunburst' },
        sideFences: { left: 2.5, right: 2.5 },
        plate: signs.number14,
      },
    ],
    [
      westOfEast,
      {
        x: 22,
        z: -9.5,
        yaw: FACING.east,
        frontage: 9,
        depth: 10,
        yard: 3,
        house: {
          floors: 2,
          wall: PALETTE.wallPink,
          roof: 'gable',
          laundry: true,
          sides: ['left', 'right'],
        },
        fence: 'railing',
        paint: DARK_RED,
        gate: { at: -1.5, width: 2.4, state: 'closed', style: 'sunburst' },
        sideFences: { left: 3, right: 3 },
        plate: signs.number16,
        furnish: (yard) => {
          addStoneBench(yard, { x: 2.6, z: 2.45 });
          addPottedPlant(yard, { x: 3.9, z: 0.8, kind: 'bush' });
          addPottedPlant(yard, { x: -3.9, z: 2.4, kind: 'spiky' });
          addBicycle(yard, { x: 1.2, z: 0.8, yaw: FACING.west, color: PALETTE.plasticRed });
        },
      },
    ],
    [
      westOfEast,
      {
        x: 22,
        z: -30,
        yaw: FACING.east,
        frontage: 12,
        depth: 10,
        yard: 4,
        house: {
          floors: 2,
          wall: PALETTE.wallMint,
          roof: 'gable',
          width: 8.5,
          offset: -1.75,
          sides: ['left', 'right'],
        },
        fence: 'railing',
        paint: PALETTE.binGreen,
        gate: { at: 3.2, width: 3, state: 'open', style: 'spears' },
        sideFences: { left: 4, right: 10 },
        plate: signs.number19,
        warning: signs.dogWarning,
        furnish: (yard) => {
          addTree(yard, { x: 4.25, z: 7, trunk: 2.6, crown: 1.9, kind: 'shade' });
          addWaterJar(yard, { x: -5.2, z: 3.3 });
          addPottedPlant(yard, { x: -5.3, z: 0.85, kind: 'bush' });
          addPottedPlant(yard, { x: 0.4, z: 0.8, kind: 'spiky' });
        },
      },
    ],
  ];
  for (const [chunk, lot] of lots) addHouseLot(chunk, lot);
}
