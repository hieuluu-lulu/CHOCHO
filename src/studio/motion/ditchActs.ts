import { balance, dabble } from '../../game/entities/Figure/ditchPoses';
import type { Performer } from '../stage/actors';
import { playerModel } from '../stage/actors';
import { ditchModel, type DitchAct } from '../stage/ditch';
import type { Act } from './acts';

/** Té xuống mương, from the slip of a foot until they are dry on the bank again. */

const SHEET = 'Té mương';
/** All of a fall, and a moment on the bank after that. */
const ON_FOOT = 5.6;
const FROM_WHEELS = 5.8;

type DitchRow = readonly [id: string, name: string, act: DitchAct];
const ROWS: readonly DitchRow[] = [
  ['te-ngoi-bet', 'Chạy trượt chân, té ngồi bệt', { style: 'behind', every: ON_FOOT }],
  ['te-sap', 'Chạy trượt chân, té sấp', { style: 'belly', every: ON_FOOT }],
  ['te-xoay-vong', 'Quơ tay xoay nửa vòng rồi té', { style: 'spin', every: ON_FOOT }],
  [
    'lon-qua-ghi-dong',
    'Đạp xe lao xuống, lộn qua ghi đông',
    { style: 'somersault', every: FROM_WHEELS },
  ],
  ['nhao-qua-ghi-dong', 'Đạp xe lao xuống, nhào ùm', { style: 'dive', every: FROM_WHEELS }],
  [
    'ngoi-duoi-muong',
    'Ngồi dưới mương, phun nước, lắc đầu',
    { style: 'behind', from: 'sit', every: 4.4 },
  ],
  ['leo-len-bo', 'Leo lên bờ, vắt áo', { style: 'behind', from: 'climb', every: 3 }],
  ['duoc-keo-len', 'Được bạn kéo lên', { style: 'behind', helped: true, every: 5.6 }],
];

export const DITCH_ACTS: readonly Act[] = [
  ...ROWS.map(([id, name, act]): Act => ({
    ...{ id, name, sheet: SHEET, cast: 'performer', fresh: true, lasts: act.every },
    make: (kit, who) => ditchModel(kit, who as Performer, act),
  })),
  {
    ...{ id: 'di-thang-bang', name: 'Dang tay đi thăng bằng trên bờ', sheet: SHEET, lasts: 6 },
    ...{ cast: 'performer', fresh: true },
    make: (kit, who) =>
      playerModel(kit, who as Performer, {
        face: 'happy',
        motion: () => ({ horizontalSpeed: 1.6 }),
        pose: balance,
      }),
  },
  {
    ...{ id: 'nghich-nuoc', name: 'Ngồi dưới nước đập tay', sheet: SHEET, lasts: 5 },
    ...{ cast: 'performer', fresh: true },
    make: (kit, who) => playerModel(kit, who as Performer, { face: 'laughing', pose: dabble }),
  },
];
