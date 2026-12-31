import type { Spot } from '../../navigation/Spot';
import type { Stand } from '../HomePlaces';

/** Where o Lành sits among her bamboo cages at the market. */
export interface StockPlace {
  /** Where one stands to look at the young ones, and to hand over grown ones. */
  readonly stall: Spot;
  /** Where a pig is tied up that has been handed over; left out: where it stands just then. */
  readonly rest?: Spot;
  /** Her stool, for whoever draws what is about it; left out where nobody does. */
  readonly seller?: Stand;
}
