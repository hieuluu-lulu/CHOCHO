import type { FolkGroup } from '../../../data/folk';
import { PAGODA_FOLK } from '../countryside/pagodaFolk';
import { COAST_FOLK } from '../countryside/coastFieldFolk';
import { GARDEN_FOLK } from '../countryside/gardenFolk';
import { GROVE_FOLK } from '../countryside/groveFolk';
import { SEA_FOLK } from '../countryside/seaFolk';
import { TEA_FOLK } from '../countryside/teaFolk';
import { ISLET_FOLK } from '../islet/isletFolk';
import { FIELD_FOLK } from './fieldFolk';
import { GIFT_STALL_FOLK } from './giftStalls';
import { HAMLET_FOLK } from './hamletFolk';
import { MARKET_FOLK } from './marketFolk';
import { MARKET_SOUTH_FOLK } from './marketSouthFolk';
import { NEIGHBOUR_KIN } from './neighbourHomes';
import { STOCK_STALL_FOLK } from './stockStall';
import { WORK_FOLK } from './workPlaces';

/** Everybody who fills the streets and fields of xóm Quẹo without a part in the story. */
export const NEIGHBORHOOD_FOLK: readonly FolkGroup[] = [
  ...MARKET_FOLK,
  ...MARKET_SOUTH_FOLK,
  ...FIELD_FOLK,
  ...GARDEN_FOLK,
  ...PAGODA_FOLK,
  ...TEA_FOLK,
  ...COAST_FOLK,
  ...SEA_FOLK,
  ...GROVE_FOLK,
  ...ISLET_FOLK,
  ...HAMLET_FOLK,
  GIFT_STALL_FOLK,
  STOCK_STALL_FOLK,
  ...WORK_FOLK,
  ...NEIGHBOUR_KIN,
];
