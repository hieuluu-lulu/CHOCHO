import { RACE_COLORS } from '../../data/race';
import { createRaceBoat, createSteeringOar } from '../../game/entities/Race/raceBoatModel';
import { addLanePole, addPennantLine, addTurningPost } from '../../game/world/kit/raceCourse';
import { built, shaped, table, type StudioAsset } from './asset';

const MODEL = 'entities/Race/raceBoatModel.ts';
const COURSE = 'world/kit/raceCourse.ts';

/** What there is to see at đua ghe, apart from its people. */
export const RACE_THINGS: readonly StudioAsset[] = table(
  'rides',
  [
    ['ghe-dua-do', 'Ghe đua đầu rồng (đỏ)', MODEL, shaped(() => createRaceBoat(RACE_COLORS[0]))],
    [
      'ghe-dua-xanh',
      'Ghe đua đầu rồng (xanh)',
      MODEL,
      shaped(() => createRaceBoat(RACE_COLORS[1])),
    ],
    ['cheo-lai', 'Chèo lái ghe đua', MODEL, shaped(() => createSteeringOar(RACE_COLORS[0].hull))],
    [
      'tieu-dua-ghe',
      'Tiêu đua ghe',
      COURSE,
      built((w) => {
        addTurningPost(w, { color: RACE_COLORS[0].cloth });
      }),
    ],
    [
      'co-duong-dua',
      'Cờ và cọc tre đường đua',
      COURSE,
      built((w) => {
        addLanePole(w, { x: 0, z: 1, color: RACE_COLORS[1].cloth });
        addPennantLine(
          w,
          [
            [-2, 0],
            [2, 0],
          ],
          2.6,
          Object.values(RACE_COLORS).map(({ cloth }) => cloth),
        );
      }),
    ],
  ],
  true,
);
