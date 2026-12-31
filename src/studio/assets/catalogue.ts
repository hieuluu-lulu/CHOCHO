import { HOUSE_MODELS, HOUSE_MODULES } from '../../game/world/kit/house/catalogue';
import { ASSET_GROUPS, AT, built, table, type StudioAsset } from './asset';
import { BUILDINGS, MARKET } from './buildings';
import { CHOI_CARD_THINGS } from './cards';
import { FACES } from './faces';
import { FAIR_THINGS } from './fair';
import { FARM, TREES } from './nature';
import { ANIMALS, CROWD, DOGS, PEOPLE } from './people';
import { HEIST_PEOPLE, HEIST_THINGS } from './heist';
import { RACE_THINGS } from './race';
import { FESTIVE, PAGODA, SCHOOL, SEA } from './sacred';
import { STOCK_BEASTS, STOCK_ITEMS, STOCK_MARKET, STOCK_TOOLS, STOCK_YARD } from './stock';
import {
  BIKE_RACE_THINGS,
  ITEMS,
  RIDES,
  SCHOOL_THINGS,
  TET_THINGS,
  TOOLS,
  VILLAGE_RIDES,
} from './things';
import { BOARDS, HOME_THINGS, YARD } from './yard';

const HOUSES = [
  ...table(
    'houses',
    HOUSE_MODELS.map(
      ({ id, name, add }) =>
        [
          `nha-${id}`,
          name,
          'world/kit/house/models.ts',
          built((world) => {
            add(world, AT);
          }),
        ] as const,
    ),
    true,
  ),
  ...table(
    'modules',
    HOUSE_MODULES.map(
      ({ id, name, add }) =>
        [`khoi-${id}`, name, 'world/kit/house/catalogue.ts', built(add)] as const,
    ),
    true,
  ),
];

const ALL: readonly StudioAsset[] = [
  ...[
    ...PEOPLE,
    ...FACES,
    ...CROWD,
    ...HEIST_PEOPLE,
    ...DOGS,
    ...ANIMALS,
    ...HOUSES,
    ...BUILDINGS,
    ...MARKET,
    ...TREES,
  ],
  ...[
    ...FARM,
    ...YARD,
    ...BOARDS,
    ...HOME_THINGS,
    ...VILLAGE_RIDES,
    ...BIKE_RACE_THINGS,
    ...RIDES,
    ...TOOLS,
    ...ITEMS,
    ...CHOI_CARD_THINGS,
    ...HEIST_THINGS,
    ...PAGODA,
    ...TET_THINGS,
  ],
  ...[...FESTIVE, ...FAIR_THINGS, ...SCHOOL, ...SCHOOL_THINGS, ...SEA, ...RACE_THINGS],
  ...[...STOCK_BEASTS, ...STOCK_YARD, ...STOCK_TOOLS, ...STOCK_ITEMS, ...STOCK_MARKET],
];

/** Everything there is to judge, group after group. */
export const STUDIO_ASSETS: readonly StudioAsset[] = ASSET_GROUPS.flatMap(({ id }) =>
  ALL.filter(({ group }) => group === id),
);
