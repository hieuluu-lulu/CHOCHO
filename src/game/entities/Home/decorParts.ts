import { BoxGeometry, CylinderGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';

/** The colours that the things for the house have in common. */
export const TINT = {
  wood: PALETTE.wood,
  dark: PALETTE.woodDark,
  gold: PALETTE.gold,
  red: '#C8312B',
  bright: '#D94F3D',
  pink: '#E76F9A',
  yellow: '#F2C230',
  green: '#2F8F5B',
  blue: '#3E7CB8',
  cream: '#F3EBD8',
  white: '#F7F7F2',
  ink: '#2B2B2B',
  steel: '#C9CDD2',
} as const;

export const part = (
  geometry: BufferGeometry,
  color: string,
  x = 0,
  y = 0,
  z = 0,
): ColoredPart => ({
  geometry,
  color,
  x,
  y,
  z,
});

/** A box around a point. */
export const box = (
  color: string,
  [wide, tall, deep]: readonly [number, number, number],
  x = 0,
  y = 0,
  z = 0,
): ColoredPart => part(new BoxGeometry(wide, tall, deep), color, x, y, z);

/** A round plate that looks along Z, as what hangs on a wall does. */
export const plate = (
  color: string,
  radius: number,
  x: number,
  y: number,
  z: number,
  sides = 16,
): ColoredPart =>
  part(new CylinderGeometry(radius, radius, 0.006, sides).rotateX(Math.PI / 2), color, x, y, z);

/** A square on its corner that lies flat, so wide and so long, as they are woven into cloth. */
export const lozenge = (
  color: string,
  wide: number,
  long: number,
  x: number,
  y: number,
  z: number,
): ColoredPart => {
  const side = Math.SQRT1_2;
  const flat = new BoxGeometry(side, 0.004, side).rotateY(Math.PI / 4).scale(wide, 1, long);
  return part(flat, color, x, y, z);
};

/** A round patch that lies flat. */
export const patch = (
  color: string,
  radius: number,
  x: number,
  y: number,
  z: number,
  stretch = 1,
): ColoredPart =>
  part(new CylinderGeometry(radius, radius, 0.004, 18).scale(stretch, 1, 1), color, x, y, z);
