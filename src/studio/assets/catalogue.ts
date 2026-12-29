import { HOUSE_MODELS, HOUSE_MODULES } from '../../game/world/kit/house/catalogue';
import { ASSET_GROUPS, AT, built, table, type StudioAsset } from './asset';
import { BUILDINGS, MARKET } from './buildings';
import { FACES } from './faces';
import { FARM, TREES } from './nature';
import { ANIMALS, CROWD, DOGS, PEOPLE } from './people';
import { FESTIVE, PAGODA, SCHOOL, SEA } from './sacred';
import { ITEMS, RIDES, SCHOOL_THINGS, TET_THINGS, TOOLS } from './things';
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
    ...RIDES,
    ...TOOLS,
    ...ITEMS,
    ...PAGODA,
    ...TET_THINGS,
  ],
  ...[...FESTIVE, ...SCHOOL, ...SCHOOL_THINGS, ...SEA],
];

/** Everything there is to judge, group after group. */
export const STUDIO_ASSETS: readonly StudioAsset[] = ASSET_GROUPS.flatMap(({ id }) =>
  ALL.filter(({ group }) => group === id),
);
