import type { PlotId } from '../../data/farm';
import type { FieldCrop } from '../../data/scolding';
import type { Spot } from '../navigation/Spot';
import type { FarmPatches } from '../pastimes/Farming';
import type { FeastSpot } from '../pastimes/Feast';
import type { NameBoardPlace } from '../pastimes/HomePlaces';
import type { MealSeat } from '../systems/MealCompany';

/** What everyday life in an area goes by: whose field is whose, and where the family eats. */
export interface AreaLife {
  /** What grows at a spot that somebody lives on; null on ways, bare ground and in one's own. */
  readonly cropAt: (x: number, z: number) => FieldCrop | null;
  /** The player's own patches, and the boards that say so; null where they have none. */
  readonly farm: {
    readonly patches: FarmPatches;
    readonly boards: Readonly<Record<PlotId, NameBoardPlace>>;
  } | null;
  /**
   * The table at home: the stools, and those of them that mother may take, with her way there from
   * where she stands; null where nobody cooks for the player.
   */
  readonly meal: {
    readonly stools: readonly FeastSpot[];
    readonly seats: readonly MealSeat[];
    /** Per stool, the way one looks at the table to see everybody at it. */
    readonly views: readonly number[];
  } | null;
  /** Where a second broom stands for whoever helps to sweep the pagoda's court; null for none. */
  readonly broom: (Spot & { readonly yaw: number }) | null;
}

export const NO_LIFE: AreaLife = { cropAt: () => null, farm: null, meal: null, broom: null };
