import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { frameHouse, HOUSE_MODELS_BY_ID, raiseHouse, type HouseModelId } from './house/models';
import type { HousePaint } from './house/site';

export { COUNTRY_HOUSE_ANNEX, COUNTRY_HOUSE_VERANDA } from './countryHouseFrame';

const DEFAULT_DEPTH = 4.6;

export interface CountryHouseOptions extends Offset {
  /** Width of the body along X: 6.5 to 11 m. */
  readonly width: number;
  /** Depth of the body along Z, without the veranda. */
  readonly depth?: number;
  /** What kind of house it is; nhà ba gian if left out. */
  readonly model?: HouseModelId;
  /** The side for what is not in the middle of its kind: a bay, an upper floor. 1 is towards +X. */
  readonly side?: 1 | -1;
  /** Limewash of the walls; where they are of clay it is not seen. */
  readonly wall: string;
  /** Tint of the roof tiles, which are terracotta by themselves; a darker one weathers them. */
  readonly roof?: string;
  /** Colour of the shutters, if not that of its kind. */
  readonly paint?: HousePaint;
  /** Whether somebody's washing is out on it, as there is if left out. */
  readonly washing?: boolean;
  /** Kitchen wing against the gable wall on the house's left (-X) or right (+X). */
  readonly annex?: 'left' | 'right';
  /** Where along the rear wall there is a window; as its kind has them if left out. */
  readonly rear?: readonly number[];
  /** And where in the gable towards +X. */
  readonly gable?: number;
  /** Where along the rear wall there is a door to the yard behind, if the house is `open`. */
  readonly back?: number;
  /**
   * Whether the door stands open and one can go in. This is only the outside of such a house: walls,
   * porch and roof. The floor and everything on it is `addCountryRoom`.
   */
  readonly open?: boolean;
  /**
   * Whether the house blocks movement and the camera. Without it the house is backdrop and has to
   * stay out of reach.
   */
  readonly solid?: boolean;
}

/**
 * A country house, its front towards -Z, of one of six kinds that are put together from the modules
 * in `house/`. The origin is the middle of the body; the veranda lies `COUNTRY_HOUSE_VERANDA` in
 * front of the front wall, behind a row of columns, and the door is in the middle. A solid house
 * blocks as one box up to its ridge, plus the veranda floor, which can be walked onto, its columns
 * and the roof above it.
 */
export function addCountryHouse(
  world: WorldBuilder,
  {
    width,
    depth = DEFAULT_DEPTH,
    model = 'gian',
    side = 1,
    wall,
    roof = PALETTE.white,
    paint = HOUSE_MODELS_BY_ID[model].paint,
    washing = true,
    annex,
    open = false,
    solid = true,
    rear = open ? [] : HOUSE_MODELS_BY_ID[model].rear.map((share) => share * width),
    gable,
    back,
    ...origin
  }: CountryHouseOptions,
): void {
  const frame = frameHouse(model, width, depth);
  world.within(origin, () => {
    raiseHouse(
      world,
      model,
      { frame, look: { wall, roof, paint, washing }, side, open, solid, rear, gable, back },
      annex,
    );
  });
}
