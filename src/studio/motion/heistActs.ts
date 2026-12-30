import type { ExpressionId } from '../../data/expressions';
import { tiptoe } from '../../game/entities/Figure/raidPoses';
import {
  bareActOf,
  goHopping,
  ON,
  putOnSandal,
  SHOE_TIME,
  showOff,
  type BareAct,
} from '../../game/entities/Figure/barefootPoses';
import {
  catchBreath,
  crawl,
  crouch,
  dangleFish,
  holdHead,
  hugSandals,
  peerOver,
  runScared,
  TAKE_TIME,
  takePair,
  WAVE_TIME,
  WHISTLE_TIME,
  whistleOut,
} from '../../game/entities/Figure/heistPoses';
import type { PlayerAct } from '../stage/actors';
import { barefootModel, heistModel, type BarefootAct, type HeistHold } from '../stage/heist';
import type { Act } from './acts';

/** Lấy lại dép: what the players do, each at their post, and how those with one bare foot wait. */

const SHEET = 'Lấy lại dép';
/** Between two of something that is over soon. */
const REST = 0.9;
/** The legs swing so far in a second, on tiptoe and on all fours. */
const PACE = 5;

/** From 0 to 1 while it lasts, over and over, with a rest after each. */
const again = (time: number, lasts: number, rest = REST): number =>
  Math.min((time % (lasts + rest)) / lasts, 1);

type Row = readonly [
  id: string,
  name: string,
  lasts: number,
  hold: HeistHold,
  act: PlayerAct & Required<Pick<PlayerAct, 'pose'>>,
];

const PLAYERS: readonly Row[] = [
  [
    'lay-dep-du-ca',
    'Nhử cá khô trước cổng',
    6,
    'fish',
    {
      face: 'cheeky',
      pose: (pose, time) => {
        dangleFish(pose, time, again(time, WAVE_TIME), 1);
      },
    },
  ],
  [
    'lay-dep-huyt-sao',
    'Huýt sáo báo động',
    WHISTLE_TIME + REST,
    'fingers',
    {
      face: 'breathless',
      pose: (pose, time) => {
        whistleOut(pose, again(time, WHISTLE_TIME), 1);
      },
    },
  ],
  [
    'lay-dep-ngo-qua-rao',
    'Đứng trên gạch ngó qua rào',
    7,
    null,
    {
      face: 'curious',
      pose: (pose, time) => {
        peerOver(pose, time, 1);
      },
    },
  ],
  [
    'lay-dep-chui-rao',
    'Bò qua lỗ hổng bờ rào',
    5,
    null,
    {
      face: 'determined',
      pose: (pose, time) => {
        crawl(pose, time * PACE, 1, 1);
      },
    },
  ],
  [
    'lay-dep-nhon-chan',
    'Nhón chân trong sân',
    5,
    null,
    {
      face: 'focused',
      pose: (pose, time) => {
        tiptoe(pose, time * PACE, 1, 1);
      },
    },
  ],
  [
    'lay-dep-ngoi-rinh',
    'Ngồi rình trước lỗ hổng',
    5,
    null,
    {
      face: 'focused',
      pose: (pose, time) => {
        crouch(pose, time, 1);
      },
    },
  ],
  [
    'lay-dep-cui-luom',
    'Cúi lượm đôi dép',
    TAKE_TIME + REST,
    null,
    {
      face: 'determined',
      pose: (pose, time) => {
        takePair(pose, again(time, TAKE_TIME), 1);
      },
    },
  ],
  [
    'lay-dep-om-hai-doi',
    'Ôm hai đôi chạy về',
    4,
    [0, 5],
    {
      face: 'eager',
      motion: () => ({ horizontalSpeed: 4 }),
      pose: (pose) => {
        hugSandals(pose, 1);
      },
    },
  ],
  [
    'lay-dep-bo-chay',
    'Bể rồi: giơ hai tay chạy',
    4,
    null,
    {
      face: 'yelping',
      motion: () => ({ horizontalSpeed: 5.4 }),
      pose: (pose, time) => {
        runScared(pose, time, 1);
      },
    },
  ],
  [
    'lay-dep-tho-doc',
    'Thoát rồi: chống gối thở dốc',
    4,
    null,
    {
      face: 'breathless',
      pose: (pose, time) => {
        catchBreath(pose, time);
      },
    },
  ],
  [
    'lay-dep-om-dau',
    'Hết giờ: ôm đầu tiếc',
    5,
    null,
    {
      face: 'upset',
      pose: (pose, time) => {
        holdHead(pose, time, 1);
      },
    },
  ],
];

const FACES: Readonly<Record<BareAct, ExpressionId>> = {
  ...{ hop: 'straining', look: 'crying', wring: 'upset', call: 'scolding' },
};
const SHOEING = SHOE_TIME + REST;

const BAREFOOT: readonly (readonly [id: string, name: string, lasts: number, act: BarefootAct])[] =
  [
    [
      'lay-dep-lo-co',
      'Một chân đất: lò cò, xoa chân, kêu',
      12.4,
      {
        pose: goHopping,
        face: (time) => FACES[bareActOf(time)[0]],
        sandal: () => null,
      },
    ],
    [
      'lay-dep-xo-dep',
      'Xỏ dép vô, dậm dậm',
      SHOEING,
      {
        pose: (pose, time, leans) => {
          putOnSandal(pose, again(time, SHOE_TIME), leans);
        },
        face: (time) => (time % SHOEING < ON * SHOE_TIME ? 'eager' : 'happy'),
        sandal: (time) => (time % SHOEING < ON * SHOE_TIME ? 'hand' : 'foot'),
      },
    ],
    [
      'lay-dep-khoe-dep',
      'Đủ dép rồi: khoe hai chân',
      5,
      { pose: showOff, face: () => 'beaming', sandal: () => 'foot' },
    ],
  ];

export const HEIST_ACTS: readonly Act[] = [
  ...PLAYERS.map(([id, name, lasts, hold, act]): Act => ({
    ...{ id, name, sheet: SHEET, cast: 'performer', fresh: true, lasts },
    make: (kit, who) => heistModel(kit, who, act, hold),
  })),
  ...BAREFOOT.map(([id, name, lasts, act]): Act => ({
    ...{ id, name, sheet: SHEET, cast: 'barefoot', fresh: true, lasts },
    make: (kit, who) => barefootModel(kit, Number(who), act),
  })),
];
