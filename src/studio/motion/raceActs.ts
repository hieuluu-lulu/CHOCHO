import { SERVED, sipAt } from '../../game/pastimes/bikes/Manner';
import {
  cheerAlong,
  drumRoll,
  fanOneself,
  raiseFlag,
  waveHat,
} from '../../game/entities/Figure/racePoses';
import { AT_EASE, READY_CRANK, type Cycling } from '../../game/entities/Figure/saddlePoses';
import type { PlayerAct } from '../stage/actors';

/** Somebody on a bicycle who does this besides pedalling, at so many meters a second. */
const cycling = (rides: number, ways: (time: number) => Partial<Cycling>): PlayerAct => ({
  rides,
  motion: (time) => ({
    cycling: { ...AT_EASE, clock: time, ...ways(time) },
    ...(rides === 0 && { crank: READY_CRANK }),
  }),
});
/** For a moment in every few seconds, eased in and out. */
const nowAndThen = (time: number): number =>
  Math.min(Math.max(Math.sin(time * 1.5) * 2.2 - 0.5, 0), 1);
/** The count and the flag, over and over. */
const COUNTED = 5;

/** Đua xe đạp: in the saddle, on the podium, and beside the road. */
export const RACE_ROWS: readonly (readonly [
  id: string,
  name: string,
  lasts: number,
  act: PlayerAct,
])[] = [
  [
    'dua-xe-vach',
    'Chờ ở vạch, một chân chống đất',
    6,
    cycling(0, (time) => ({ footed: 1, braced: nowAndThen(time) })),
  ],
  ['dua-xe-nuoc-rut', 'Đứng lên đạp nước rút', 5, cycling(9, () => ({ risen: 1 }))],
  [
    'dua-xe-ngoai-lai',
    'Ngoái lại cười người phía sau',
    5,
    { ...cycling(5, (time) => ({ glance: nowAndThen(time) })), face: 'laughing' },
  ],
  [
    'dua-xe-hut-hoi',
    'Hụt hơi trên xe',
    5,
    { ...cycling(2.6, () => ({ spent: 1 })), face: 'breathless' },
  ],
  [
    'dua-xe-ve-dich',
    'Qua dây băng, buông tay reo',
    5,
    { ...cycling(5, () => ({ cheer: 1 })), face: 'laughing' },
  ],
  [
    'dua-xe-nuoc-mia',
    'Uống ly nước mía',
    3.8,
    { motion: (time) => ({ sipping: sipAt(SERVED + time) }) },
  ],
  [
    'dua-xe-phat-co',
    'Phất cờ xuất phát',
    COUNTED + 2,
    {
      pose: (pose, time) => {
        raiseFlag(pose, (time % (COUNTED + 2)) - COUNTED, 0, time);
      },
    },
  ],
  [
    'dua-xe-danh-trong',
    'Đánh trống đón người về',
    5,
    {
      pose: (pose, time) => {
        drumRoll(pose, time, 1, time);
      },
    },
  ],
  [
    'dua-xe-vay-non',
    'Vẫy nón cổ vũ bên đường',
    5,
    {
      pose: (pose, time) => {
        waveHat(pose, time, 1);
      },
      face: 'laughing',
    },
  ],
  [
    'dua-xe-co-vu',
    'Nhảy lên cổ vũ',
    5,
    {
      pose: (pose, time) => {
        cheerAlong(pose, Math.floor(time / 2.5) % 3, time, 1);
      },
      face: 'laughing',
    },
  ],
  [
    'dua-xe-quat-non',
    'Quạt nón chờ đua',
    5,
    {
      pose: (pose, time) => {
        fanOneself(pose, time, 1);
      },
    },
  ],
];
