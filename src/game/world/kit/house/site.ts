import type { WorldBuilder } from '../../WorldBuilder';
import type { CountryHouseFrame } from '../countryHouseFrame';
import type { WindowStyle } from './windows';

/** What the shutters of a house are painted with, and, paler, a band along the foot of its walls. */
export const HOUSE_PAINTS = {
  turquoise: { shutter: '#4D9A91', slat: '#2F6F68', band: '#86B9B1' },
  green: { shutter: '#5C8A58', slat: '#3E653F', band: '#8FB08A' },
  blue: { shutter: '#4E84AE', slat: '#335F86', band: '#83AAC6' },
  brown: { shutter: '#8E5A34', slat: '#6A4024', band: '#B58E6C' },
  red: { shutter: '#A8503C', slat: '#7C3527', band: '#C48A79' },
} as const;
export type HousePaint = keyof typeof HOUSE_PAINTS;

/** How a house is coloured. */
export interface HouseLook {
  /** Limewash of the walls. */
  readonly wall: string;
  /** Tint of the roof tiles, which are terracotta by themselves; a darker one weathers them. */
  readonly roof: string;
  readonly paint: HousePaint;
  /** The mortar over its ridge and its hips; fresh limewash if left out. */
  readonly ridge?: string;
  /** Whether a family's washing is out, where such a house has a line for it. */
  readonly washing: boolean;
}

/**
 * A house that is being put together, in its own coordinates: the middle of its body is the origin
 * and its front looks towards -Z. Every module takes what it needs from here, so that a wall, a
 * porch and a roof fit whichever way they are combined.
 */
export interface HouseSite {
  readonly frame: CountryHouseFrame;
  readonly look: HouseLook;
  /** The side on which whatever is not in the middle stands: 1 towards +X. */
  readonly side: 1 | -1;
  /** Whether one can go in: there are a doorway and openings for windows then, and four walls. */
  readonly open: boolean;
  /** Whether it blocks movement and the camera. */
  readonly solid: boolean;
  /** Where along the rear wall there are windows, and where in the gable towards +X. */
  readonly rear: readonly number[];
  readonly gable: number | undefined;
  /** Where along the rear wall there is a door as well; only in a house that is `open`. */
  readonly back?: number | undefined;
}

/** One part of a house: it adds itself to the world, whose frame is that of the house. */
export type HouseModule = (world: WorldBuilder, site: HouseSite) => void;

/** The windows of a house: its paint on the shutters, behind bars of wood or of iron. */
export function windowsOf(
  { look }: HouseSite,
  grille: WindowStyle['grille'] = 'wood',
): WindowStyle {
  const { shutter, slat } = HOUSE_PAINTS[look.paint];
  return { shutter, slat, grille };
}
