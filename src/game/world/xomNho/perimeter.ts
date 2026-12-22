import { PALETTE } from '../../../data/palette';
import { ALLEYS, COURTYARD } from '../../../data/xomNho';
import type { UvRect } from '../../assets/signAtlas';
import { addBicycle } from '../kit/bicycle';
import { addPottedPlant, addStool, addTire } from '../kit/props';
import { addTree } from '../kit/trees';
import { FACING, type BuildContext } from './context';
import { addRow, type RowHouse } from './lots';

/**
 * Terraces around the outside of the alleys. Their fronts are the edge of the neighborhood:
 * together with the south wall they leave no way out.
 */
export function buildPerimeter({ level, signs }: BuildContext): void {
  const { west, east, lower, upperWest } = ALLEYS;
  const sign = (region: UvRect, width: number): NonNullable<RowHouse['sign']> => ({
    region,
    width,
    height: 0.6,
  });

  // West side, from the upper alley down to the south wall.
  addRow(level.chunk('row-west'), { x: west.minX, z: upperWest.minZ, yaw: FACING.east }, [
    { width: 7, floors: 2, wall: PALETTE.wallWhite, roof: 'gable' },
    {
      width: 6.5,
      floors: 3,
      wall: PALETTE.sunlitCream,
      roof: 'gable',
      ground: 'shutter',
      awning: PALETTE.plasticRed,
      sign: sign(signs.noodles, 2.4),
    },
    { width: 6.5, floors: 2, wall: PALETTE.wallMint, roof: 'flat', balcony: 'parapet', tank: true },
    { width: 7, floors: 2, wall: PALETTE.wallPink, roof: 'gable', laundry: true },
    {
      width: 6,
      floors: 3,
      wall: PALETTE.wallBlue,
      roof: 'flat',
      ground: 'shutter',
      awning: PALETTE.accentTurquoise,
      sign: sign(signs.barber, 2.4),
      tank: true,
    },
    { width: 7.15, floors: 2, wall: PALETTE.limewash, roof: 'gable' },
  ]);

  // East side, from the south wall up to the upper alley.
  const eastRow = level.chunk('row-east');
  addRow(eastRow, { x: east.maxX, z: lower.maxZ + 0.3, yaw: FACING.west }, [
    { width: 6.5, floors: 2, wall: PALETTE.wallMint, roof: 'gable' },
    {
      width: 7,
      floors: 3,
      wall: PALETTE.limewash,
      roof: 'flat',
      ground: 'shutter',
      sign: sign(signs.bikeRepair, 2),
      tank: true,
    },
    {
      width: 6,
      floors: 2,
      wall: PALETTE.wallWhite,
      roof: 'gable',
      balcony: 'parapet',
      laundry: true,
    },
    { width: 7.15, floors: 2, wall: PALETTE.wallPink, roof: 'flat' },
    { width: 6.5, floors: 3, wall: PALETTE.wallBlue, roof: 'gable' },
    {
      width: 7,
      floors: 2,
      wall: PALETTE.sunlitCream,
      roof: 'gable',
      ground: 'shutter',
      awning: PALETTE.warningOrange,
    },
  ]);
  // The repair shop's work spills onto the alley.
  addTire(eastRow, { x: 25.4, z: -8, yaw: 0.3 });
  addBicycle(eastRow, { x: 25.3, z: -10.4, color: PALETTE.gateCharcoal });
  addStool(eastRow, { x: 25.5, z: -12.1, color: PALETTE.plasticRed });

  // North side: beyond the upper alley on either side, and behind the courtyard in the middle.
  const north = level.chunk('row-north');
  addRow(north, { x: COURTYARD.minX, z: upperWest.minZ, yaw: FACING.south }, [
    { width: 7, floors: 2, wall: PALETTE.limewash, roof: 'gable', sides: ['left'] },
    { width: 7.5, floors: 3, wall: PALETTE.wallPink, roof: 'flat', tank: true },
  ]);
  addRow(north, { x: east.maxX + 0.5, z: upperWest.minZ, yaw: FACING.south }, [
    { width: 7.5, floors: 2, wall: PALETTE.wallMint, roof: 'gable' },
    {
      width: 7,
      floors: 3,
      wall: PALETTE.sunlitCream,
      roof: 'flat',
      balcony: 'parapet',
      sides: ['right'],
    },
  ]);
  addRow(north, { x: COURTYARD.maxX, z: COURTYARD.minZ, yaw: FACING.south }, [
    { width: 8, floors: 2, wall: PALETTE.wallWhite, roof: 'gable', laundry: true },
    { width: 8, floors: 2, wall: PALETTE.limewash, roof: 'gable', balcony: 'parapet' },
    { width: 8, floors: 3, wall: PALETTE.wallBlue, roof: 'flat', tank: true },
  ]);
  addPottedPlant(north, { x: 6.6, z: COURTYARD.minZ + 0.5, kind: 'bush' });
  addPottedPlant(north, { x: -1.4, z: COURTYARD.minZ + 0.5, kind: 'spiky' });
  north.place({ x: -18, z: upperWest.minZ + 0.012 }, (prop) => {
    prop.sign(signs.alleyWest, 0.9, 0.28, { y: 1.9, yaw: Math.PI });
  });
  north.place({ x: 18, z: upperWest.minZ + 0.012 }, (prop) => {
    prop.sign(signs.alleyEast, 0.9, 0.28, { y: 1.9, yaw: Math.PI });
  });

  // What shows above the roofs and the forecourt's hedge. Out of reach, so without collision.
  const backdrop = level.chunk('backdrop', { castShadow: false });
  addRow(
    backdrop,
    { x: -19, z: 17.5, yaw: FACING.north },
    [
      { width: 6, floors: 3, wall: PALETTE.wallPink, roof: 'flat', tank: true },
      { width: 7, floors: 2, wall: PALETTE.limewash, roof: 'gable' },
      { width: 6.5, floors: 4, wall: PALETTE.wallBlue, roof: 'flat' },
      { width: 7, floors: 3, wall: PALETTE.wallWhite, roof: 'gable' },
      { width: 6, floors: 2, wall: PALETTE.wallMint, roof: 'flat', tank: true },
      { width: 6.5, floors: 3, wall: PALETTE.sunlitCream, roof: 'gable' },
    ],
    { solid: false },
  );
  for (const [x, z, crown] of [
    [-11, 14.6, 2.6],
    [10.5, 14.4, 2.4],
    [-22, -58, 3.2],
    [-4, -60, 3.6],
    [16, -59, 3],
    [-40, -20, 3.2],
    [40, -28, 3.4],
  ] as const) {
    addTree(backdrop, { x, z, trunk: 3.5, crown, kind: 'shade' });
  }
}
