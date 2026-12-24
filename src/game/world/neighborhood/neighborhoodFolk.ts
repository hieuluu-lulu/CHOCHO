import type { FolkGroup } from '../../../data/folk';
import { PAGODA_FOLK } from '../countryside/pagodaFolk';
import { ISLET_FOLK } from '../islet/isletFolk';
import { FIELD_FOLK } from './fieldFolk';
import { MARKET_FOLK } from './marketFolk';
import { MARKET_SOUTH_FOLK } from './marketSouthFolk';

/** Everybody who fills the streets and fields of xóm Quẹo without a part in the story. */
export const NEIGHBORHOOD_FOLK: readonly FolkGroup[] = [
  ...MARKET_FOLK,
  ...MARKET_SOUTH_FOLK,
  ...FIELD_FOLK,
  ...PAGODA_FOLK,
  ...ISLET_FOLK,
];
