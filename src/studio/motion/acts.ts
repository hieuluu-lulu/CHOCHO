import type { AnimalKind } from '../../data/animals';
import type { DogId } from '../../data/dogs';
import { LANTERN_STEPS } from '../../data/fair';
import {
  EMOTE_TIME,
  EMOTES,
  GESTURE_SHEETS,
  PLAY_EMOTES,
  SPOKEN_EMOTES,
  type EmoteId,
} from '../../data/emotes';
import type { PuppyCoat, PuppyDoing } from '../../data/puppy';
import type { DogState } from '../../game/entities/Dog/DogState';
import { giveAway, handGame, jumpForJoy, pointAhead } from '../../game/entities/Figure/hidePoses';
import { laugh, lookOut, pant, shakeFist, wagFinger } from '../../game/entities/Figure/raidPoses';
import {
  cheerOn,
  kickShuttle,
  pickUp,
  readTogether,
  shootMarble,
} from '../../game/entities/Figure/recessPoses';
import {
  clapHands,
  crewPose,
  drumInBoat,
  SPLASH_TIME,
  splashWithHat,
  steer,
  waveHat,
} from '../../game/entities/Race/racePoses';
import { viGestures } from '../../ui/strings/viGestures';
import type { RaceDoing } from '../../game/pastimes/race/raceDoing';
import { strokeAt } from '../../game/pastimes/race/raceBeat';
import {
  animalModel,
  dogModel,
  playerModel,
  puppyModel,
  villagerModel,
  type AnimalAct,
  type Performer,
  type PlayerAct,
  type VillagerAct,
} from '../stage/actors';
import type { Kit } from '../stage/kit';
import { RACE_ROWS as BIKE_ROWS } from './raceActs';
import type { StudioModel } from '../stage/model';
import { busyFor, withCamera } from '../stage/oldCamera';
import { seated, type SeatId } from '../stage/seats';
import { DITCH_ACTS } from './ditchActs';
import { HEIST_ACTS } from './heistActs';
import { STOCK_ACTS } from './stockActs';
import { STOCK_ANIMALS } from './stockAnimals';

/** Who can be seen in a motion: people on the player's bones, and those who move in one way only. */
export type Cast = 'performer' | 'barefoot' | 'seller' | 'villager' | 'dog' | 'puppy' | 'animal';

export interface Act {
  /** Reviews go by it: never rename one. */
  readonly id: string;
  readonly name: string;
  readonly sheet: string;
  readonly cast: Cast;
  readonly fresh?: boolean;
  /** So many seconds of it are on the bar under the picture. */
  readonly lasts: number;
  readonly make: (kit: Kit, who: string) => StudioModel;
}

/** What lasts for as long as they like is watched for so long. */
const WATCHED = 8;
const { sin, abs, PI } = Math;

const settled = (kit: Kit, model: StudioModel, seat?: SeatId): StudioModel =>
  seat ? seated(kit, model, seat) : model;

const performer =
  (act: PlayerAct): Act['make'] =>
  (kit, who) =>
    settled(kit, playerModel(kit, who as Performer, act), act.seat);

const emoteAct = (id: EmoteId, name: string, sheet: string, fresh = false): Act => {
  const time = id === 'wave' ? 0.9 : EMOTE_TIME[id];
  const passes = Number.isFinite(time);
  const lasts = passes ? time + 0.8 : WATCHED;
  return {
    ...{ id: `tu-the-${id}`, name, sheet, cast: 'performer', lasts },
    ...(fresh && { fresh }),
    make: performer({
      start: (animator) => {
        animator.startEmote(id);
      },
      // Two of the fingers of a hand that has none otherwise.
      ...(id === 'peace' && { tool: 'fingers' as const }),
      ...(passes && { every: lasts }),
    }),
  };
};

const EMOTE_NAMES: Readonly<
  Record<
    (typeof EMOTES)[number] | (typeof SPOKEN_EMOTES)[number] | (typeof PLAY_EMOTES)[number],
    string
  >
> = {
  wave: 'Vẫy tay',
  clap: 'Vỗ tay',
  cheer: 'Reo hò',
  greet: 'Khoanh tay chào',
  laugh: 'Cười ngặt nghẽo',
  dance: 'Nhảy múa',
  sneak: 'Rón rén rủ rê',
  peek: 'Ú oà',
  beckon: 'Vẫy lại đây',
  halt: 'Đợi với',
  refuse: 'Lắc đầu từ chối',
  slump: 'Ôm đầu tiếc hùi hụi',
};

const GESTURE_ACTS = GESTURE_SHEETS.flatMap(({ id, gestures }) =>
  gestures.map((gesture) =>
    emoteAct(
      gesture,
      viGestures.names[gesture],
      `Tư thế mới: ${viGestures.sheets[id].toLocaleLowerCase('vi')}`,
      true,
    ),
  ),
);
const EMOTE_ACTS = [
  ...[...EMOTES, ...SPOKEN_EMOTES].map((id) => emoteAct(id, EMOTE_NAMES[id], 'Cử chỉ đã có')),
  ...PLAY_EMOTES.map((id) => emoteAct(id, EMOTE_NAMES[id], 'Đá banh', true)),
];

type PlayerRow = readonly [id: string, name: string, lasts: number, act: PlayerAct];
const players = (sheet: string, rows: readonly PlayerRow[], fresh = false): Act[] =>
  rows.map(([id, name, lasts, act]) => ({
    ...{ id, name, sheet, lasts, cast: 'performer' as const },
    ...(fresh && { fresh }),
    make: performer(act),
  }));

/** Up in the air for the second half of every second. */
const jumping = (time: number): { grounded: boolean; horizontalSpeed: number } => ({
  grounded: time % 1.2 < 0.6,
  horizontalSpeed: 0,
});
const wavering = (time: number): number => 0.5 - 0.5 * Math.cos(time * 1.6);

const MOVES = players('Đi lại', [
  ['dung', 'Đứng yên', 6, {}],
  ['di', 'Đi bộ', 4, { motion: () => ({ horizontalSpeed: 3.2 }) }],
  ['chay', 'Chạy', 4, { motion: () => ({ horizontalSpeed: 6 }) }],
  ['nhay', 'Nhảy lên, chạm đất', 2.4, { motion: jumping }],
  ['ron-ren', 'Đi rón rén', 5, { motion: () => ({ horizontalSpeed: 1.2, creeping: true }) }],
  ['om-do', 'Ôm đồ chạy', 4, { motion: () => ({ horizontalSpeed: 3, armful: true }) }],
  ['xach-do', 'Xách đồ đi', 4, { motion: () => ({ horizontalSpeed: 2.4, laden: true }) }],
  ['dap-xe', 'Đạp xe', 6, { rides: 5 }],
  ['boi-ech', 'Bơi ếch', 6, { motion: () => ({ horizontalSpeed: 0.9, afloat: 0.62 }) }],
  ['boi-sai', 'Bơi sải', 6, { motion: () => ({ horizontalSpeed: 2, afloat: 0.62 }) }],
  ['phao', 'Nổi trên phao', 6, { motion: () => ({ afloat: 0.62, ringed: true }) }],
  ['nhay-bom', 'Nhảy ùm xuống nước', 3, { motion: () => ({ grounded: false, plunging: true }) }],
]);

const OUTDOORS = { wet: false, dry: false, fright: 0 } as const;
const STORM = players(
  'Mưa giông',
  [
    [
      'che-dau-chay',
      'Che đầu chạy mưa',
      4,
      { motion: () => ({ horizontalSpeed: 5, weather: { ...OUTDOORS, wet: true } }) },
    ],
    [
      'tru-mua',
      'Đứng trú mưa',
      20,
      { motion: () => ({ horizontalSpeed: 0, weather: { ...OUTDOORS, dry: true } }) },
    ],
    [
      'giat-minh-sam',
      'Giật mình vì sấm',
      3,
      {
        motion: (time) => ({
          horizontalSpeed: 0,
          weather: { ...OUTDOORS, dry: true, fright: Math.max(1 - (time % 3) / 1.5, 0) },
        }),
      },
    ],
  ],
  true,
);

const WORK = players(
  'Làm vườn, làm ruộng',
  [
    [
      'cuoc-dat',
      'Cuốc đất',
      2.4,
      {
        tool: 'hoe',
        every: 2.4,
        start: (a) => {
          a.startLabour('dig', 1.6);
        },
      },
    ],
    [
      'tuoi-cay',
      'Tưới cây',
      2.8,
      {
        tool: 'can',
        every: 2.8,
        start: (a) => {
          a.startLabour('pour', 2);
        },
      },
    ],
    [
      'gat-hai',
      'Gặt bằng liềm',
      2.2,
      {
        tool: 'sickle',
        every: 2.2,
        start: (a) => {
          a.startLabour('cut', 1.4);
        },
      },
    ],
    [
      'cay-ma',
      'Cúi cấy mạ, nhổ cỏ',
      2,
      {
        tool: 'seedlings',
        every: 2,
        start: (a) => {
          a.startStoop();
        },
      },
    ],
    [
      'quet-la',
      'Quét lá',
      6,
      { tool: 'broom', motion: (time) => ({ horizontalSpeed: 0.8, sweeping: time }) },
    ],
    [
      'phat-khan-do',
      'Phất khăn đỏ chọc trâu',
      2.6,
      {
        tool: 'cloth',
        every: 2.6,
        start: (a) => {
          a.startLabour('taunt', 1.9);
        },
      },
    ],
    [
      'xoa-mong',
      'Xoa mông sau cú húc',
      2.6,
      {
        every: 2.6,
        start: (a) => {
          a.startLabour('sore', 1.8);
        },
      },
    ],
    [
      'om-bung-doi',
      'Đói quá, ôm bụng',
      3,
      {
        every: 3,
        start: (a) => {
          a.startLabour('belly', 2.2);
        },
      },
    ],
    [
      'vuot-meo',
      'Ngồi xuống vuốt ve mèo',
      4,
      {
        every: 4,
        start: (a) => {
          a.startLabour('stroke', 3.4);
        },
      },
    ],
    [
      'dat-xe',
      'Dắt xe mượn về chỗ cũ',
      1.6,
      {
        every: 1.6,
        start: (a) => {
          a.startLabour('wheel', 1.5);
        },
      },
    ],
  ],
  true,
);

const cameraAct = (id: string, name: string, what: 'setup' | 'fold'): Act => ({
  ...{ id, name, sheet: 'Chụp hình chung', cast: 'performer', fresh: true, lasts: busyFor(what) },
  make: (kit, who) => withCamera(kit, who, what),
});
const PHOTO = [
  cameraAct('dung-may-anh', 'Dựng máy ảnh', 'setup'),
  cameraAct('xep-may-anh', 'Xếp máy ảnh', 'fold'),
];

const DEEDS = players('Việc và trò chơi', [
  [
    'hai-che',
    'Hái chè',
    1.6,
    {
      every: 1.6,
      start: (a) => {
        a.startPluck();
      },
    },
  ],
  [
    'nem-dep',
    'Ném dép',
    1.6,
    {
      every: 1.6,
      start: (a) => {
        a.startThrow();
      },
    },
  ],
  [
    'sut-banh',
    'Sút banh',
    1.6,
    {
      every: 1.6,
      start: (a) => {
        a.startKick();
      },
    },
  ],
  [
    'chi-tay',
    'Chỉ tay: thấy rồi!',
    2,
    {
      every: 2,
      start: (a) => {
        a.startPoint();
      },
    },
  ],
  [
    'mang',
    'Mắng, lắc ngón tay',
    3,
    {
      every: 3,
      start: (a) => {
        a.startScold();
      },
    },
  ],
  [
    'goi-day',
    'Lay người ngủ dậy',
    2.6,
    {
      every: 2.6,
      start: (a) => {
        a.startRousing('nudge');
      },
    },
  ],
  [
    'go-cua',
    'Gõ cửa',
    2.6,
    {
      every: 2.6,
      start: (a) => {
        a.startRousing('knock');
      },
    },
  ],
  ['cau-ca', 'Ngồi câu cá', 6, { motion: () => ({ posture: 'angling' }), seat: 'wall' }],
  [
    'cheo-ghe',
    'Chèo ghe',
    2,
    {
      motion: () => ({ posture: 'paddling' }),
      seat: 'stool',
      every: 1,
      start: (a) => {
        a.startStroke();
      },
    },
  ],
  [
    'keo-co',
    'Kéo co',
    4,
    { motion: (time) => ({ posture: 'hauling', gesture: wavering(time * 2) }) },
  ],
  [
    'keo-co-nga',
    'Kéo co: ngã bật ngửa',
    3,
    { motion: (time) => ({ posture: 'toppled', gesture: Math.min((time % 3) / 0.5, 1) }) },
  ],
  ['up-mat', 'Úp mặt đếm trốn tìm', 5, { motion: () => ({ posture: 'counting' }) }],
  [
    'goi-banh',
    'Gói bánh chưng',
    5,
    { motion: (time) => ({ posture: 'wrapping', gesture: wavering(time) }) },
  ],
  [
    'lam-long-den',
    'Làm lồng đèn, năm bước',
    LANTERN_STEPS.length * 2,
    { motion: (time) => ({ posture: 'crafting', gesture: (time / 2) % LANTERN_STEPS.length }) },
  ],
]);

const BIKE_RACE = players('Đua xe đạp', BIKE_ROWS, true);

const HOME = players('Sinh hoạt', [
  ['ngoi', 'Ngồi thòng chân', 6, { motion: () => ({ posture: 'perched' }), seat: 'wall' }],
  [
    'an-com',
    'Ăn cơm',
    2,
    {
      motion: () => ({ posture: 'dining' }),
      seat: 'stool',
      every: 2,
      start: (a) => {
        a.startBite();
      },
    },
  ],
  ['nam-ngu', 'Nằm ngủ', 6, { motion: () => ({ posture: 'lying' }), asleep: true }],
  ['che-mat', 'Ngồi mép giường che mắt', 5, { motion: () => ({ posture: 'dozing' }), seat: 'bed' }],
  [
    'chap-tay',
    'Chắp tay khấn',
    5,
    { motion: (time) => ({ posture: 'praying', gesture: wavering(time) }) },
  ],
  [
    'lay-phat',
    'Quỳ lạy',
    5,
    { motion: (time) => ({ posture: 'kneeling', gesture: wavering(time) }) },
  ],
  [
    'cung-duong',
    'Dâng lễ',
    5,
    { motion: (time) => ({ posture: 'offering', gesture: wavering(time) }) },
  ],
  ['xin-loi', 'Khoanh tay xin lỗi', 5, { motion: () => ({ posture: 'sorry' }) }],
  [
    'chuc-tet',
    'Cúi chào chúc Tết',
    4,
    { motion: (time) => ({ posture: 'wishing', gesture: wavering(time) }) },
  ],
]);

const MISHAPS = players('Bị rượt, bị cắn', [
  [
    'giat-minh',
    'Giật mình quơ tay',
    2.4,
    {
      every: 2.4,
      start: (a) => {
        a.startStartle(1.2);
      },
    },
  ],
  [
    'bi-can-quan',
    'Bị chó ngoạm quần',
    4,
    {
      start: (a) => {
        a.held = true;
      },
    },
  ],
  [
    'che-mong',
    'Che mông chạy về',
    3,
    {
      motion: () => ({ horizontalSpeed: 2.4 }),
      every: 3,
      start: (a) => {
        a.startCover(2.4);
      },
    },
  ],
]);

const CHILDREN = players('Trẻ con và trò trong xóm', [
  [
    'da-cau',
    'Đá cầu',
    4,
    {
      face: 'eager',
      pose: (pose, time) => {
        kickShuttle(pose, Math.max(sin(time * 5), 0), time);
      },
    },
  ],
  [
    'ban-bi',
    'Bắn bi',
    4,
    {
      face: 'focused',
      pose: (pose, time) => {
        shootMarble(pose, 1, Math.max(sin(time * 2.4), 0), time);
      },
    },
  ],
  [
    'nhat-do',
    'Cúi nhặt đồ',
    2.4,
    {
      pose: (pose, time) => {
        pickUp(pose, abs(sin((time * PI) / 2.4)));
      },
    },
  ],
  [
    'vo-tay-co-vu',
    'Vỗ tay cổ vũ',
    4,
    {
      face: 'happy',
      pose: (pose, time) => {
        cheerOn(pose, time);
      },
    },
  ],
  [
    'doc-sach',
    'Đọc sách chung',
    5,
    {
      face: 'focused',
      pose: (pose, time) => {
        readTogether(pose, true, time);
      },
    },
  ],
  [
    'oan-tu-ti',
    'Oẳn tù tì',
    4,
    {
      face: 'eager',
      pose: (pose, time) => {
        handGame(pose, time);
      },
    },
  ],
  [
    'khuc-khich',
    'Trốn mà khúc khích cười',
    5,
    {
      face: 'laughing',
      pose: (pose, time) => {
        giveAway(pose, time, 1);
      },
    },
  ],
  [
    'nhay-cang',
    'Nhảy cẫng lên',
    4,
    {
      face: 'happy',
      pose: (pose, time) => {
        jumpForJoy(pose, time);
      },
    },
  ],
  [
    'chi-thay-roi',
    'Chỉ thẳng: thấy rồi',
    3,
    {
      face: 'happy',
      pose: (pose) => {
        pointAhead(pose, 1);
      },
    },
  ],
  [
    'ngo-quanh',
    'Che tay ngó quanh',
    5,
    {
      face: 'curious',
      pose: (pose, time) => {
        lookOut(pose, time, 1);
      },
    },
  ],
  [
    'duoi-gio-nam-dam',
    'Vừa đuổi vừa giơ nắm đấm',
    4,
    {
      face: 'angry',
      motion: () => ({ horizontalSpeed: 4 }),
      pose: (pose, time) => {
        shakeFist(pose, time, 1);
      },
    },
  ],
  [
    'lac-ngon-tay',
    'Chống nạnh mắng',
    4,
    {
      face: 'angry',
      pose: (pose, time) => {
        wagFinger(pose, time, 1);
      },
    },
  ],
  [
    'tho-doc',
    'Chống gối thở dốc',
    5,
    {
      face: 'tired',
      pose: (pose, time) => {
        pant(pose, time);
      },
    },
  ],
  [
    'om-bung-cuoi',
    'Ôm bụng cười',
    4,
    {
      face: 'laughing',
      pose: (pose, time) => {
        laugh(pose, time);
      },
    },
  ],
]);

/** On a bench of a racing boat, at the beat of the last stretch. */
const RACE_BEAT = 0.9;
const crew = (doing: RaceDoing): NonNullable<PlayerAct['pose']> => {
  const moment = { doing, port: false, across: 1 } as const;
  return (pose, time) => {
    crewPose(pose, moment, strokeAt((time / RACE_BEAT) % 1), time);
  };
};
const RACE = players(
  'Đua ghe',
  [
    [
      'dua-ghe-cheo',
      'Chèo theo trống',
      3.6,
      { face: 'straining', pose: crew('rows'), seat: 'stool' },
    ],
    [
      'dua-ghe-san-sang',
      'Giơ dầm chờ trống',
      5,
      { face: 'determined', pose: crew('up'), seat: 'stool' },
    ],
    [
      'dua-ghe-thang',
      'Thắng: giơ dầm reo',
      5,
      { face: 'laughing', pose: crew('cheers'), seat: 'stool' },
    ],
    [
      'dua-ghe-thua',
      'Thua: gục xuống thở',
      5,
      { face: 'tired', pose: crew('slumps'), seat: 'stool' },
    ],
    ['dua-ghe-chao', 'Chào ghe bạn', 5, { face: 'happy', pose: crew('greets'), seat: 'stool' }],
    [
      'dua-ghe-trong',
      'Đánh trống thúc ghe',
      3.6,
      {
        face: 'eager',
        pose: (pose, time) => {
          drumInBoat(pose, (time / RACE_BEAT) % 1, time);
        },
      },
    ],
    [
      'dua-ghe-lai',
      'Đứng lái ghe',
      5,
      {
        face: 'determined',
        pose: (pose, time) => {
          steer(pose, time, 0);
        },
      },
    ],
    [
      'dua-ghe-te-nuoc',
      'Té nước bằng nón cổ vũ',
      SPLASH_TIME * 3,
      {
        face: 'laughing',
        pose: (pose, time) => {
          splashWithHat(pose, (time / SPLASH_TIME) % 1, 1);
        },
      },
    ],
    [
      'dua-ghe-vay-non',
      'Vẫy nón cổ vũ',
      5,
      {
        face: 'eager',
        pose: (pose, time) => {
          waveHat(pose, time, 1);
        },
      },
    ],
    [
      'dua-ghe-vo-tay',
      'Vỗ tay cổ vũ',
      5,
      {
        face: 'eager',
        pose: (pose, time) => {
          clapHands(pose, time, 1);
        },
      },
    ],
  ],
  true,
);

type VillagerRow = readonly [id: string, name: string, act: VillagerAct];
const VILLAGER_ROWS: readonly VillagerRow[] = [
  ['cay-lua', 'Cấy lúa', { at: { task: 'plant' } }],
  ['gat-lua', 'Gặt lúa', { at: { task: 'reap' } }],
  ['bo-lua', 'Bó lúa', { at: { task: 'bundle' } }],
  ['ganh-lua', 'Gánh đi', { at: { task: 'carry' }, speed: 1.4 }],
  ['hai-che', 'Hái chè', { at: { task: 'pick' } }],
  ['tuoi-rau', 'Tưới rau', { at: { task: 'water' }, speed: 0.4 }],
  ['cao-muoi', 'Cào muối', { at: { task: 'rake' } }],
  ['dan-thung', 'Ngồi đan thúng', { at: { task: 'weave', seat: 0.26 } }],
  ['di-dao', 'Đi dạo', { at: { task: 'stroll' }, speed: 1.3 }],
  ['ban-hang', 'Đứng bán hàng', { at: { task: 'sell' } }],
  ['noi-chuyen', 'Đứng nói chuyện', { at: { task: 'chat' } }],
  ['ngoi-hang', 'Ngồi bán', { at: { task: 'sit' }, seat: 'folk-stool' }],
  ['ngoi-choi', 'Ngồi chơi', { at: { task: 'lounge' }, seat: 'deckchair' }],
  ['quet-san', 'Quét sân', { at: { task: 'sweep' }, speed: 0.5 }],
  ['cheo-do', 'Chèo ghe', { at: { task: 'row' } }],
  ['tre-choi', 'Trẻ con chơi đùa', { at: { task: 'play', child: true } }],
  ['nau-an', 'Nấu ăn', { at: { task: 'cook' } }],
  ['bung-mam', 'Bưng mâm', { at: { task: 'serve' }, speed: 1.2 }],
  ['hat', 'Hát đám giỗ', { at: { task: 'sing' } }],
  ['nhay', 'Nhảy theo nhạc', { at: { task: 'dance' } }],
  ['khan', 'Đứng khấn', { at: { task: 'pray', robe: 'lay' } }],
  ['quy', 'Quỳ lạy', { at: { task: 'kneel', robe: 'lay' } }],
  ['tung-kinh', 'Gõ mõ tụng kinh', { at: { task: 'chant', robe: 'monk' } }],
  ['danh-bong-chuyen', 'Đánh bóng chuyền', { at: { task: 'volley' } }],
];
const FEELINGS: readonly VillagerRow[] = [
  [
    'vay-tay',
    'Vẫy tay chào lại',
    {
      at: { task: 'chat' },
      mood: (folk) => {
        [folk.wave, folk.heed] = [1, 1];
      },
    },
  ],
  [
    'lac-dau',
    'Lắc đầu chán nản',
    {
      at: { task: 'chat' },
      mood: (folk) => {
        folk.dismay = 1;
      },
    },
  ],
  [
    'gian-du',
    'Giơ nắm đấm la mắng',
    {
      at: { task: 'stroll' },
      mood: (folk) => {
        folk.anger = 1;
      },
    },
  ],
  [
    'cuoi-nguoi-te',
    'Cười người té mương',
    {
      at: { task: 'chat' },
      mood: (folk) => {
        folk.mirth = 1;
      },
    },
  ],
  [
    'tre-chi-cuoi',
    'Trẻ con chỉ tay cười người té',
    {
      at: { task: 'play', child: true },
      mood: (folk) => {
        folk.mirth = 1;
      },
    },
  ],
  [
    'keo-nguoi-len',
    'Cúi xuống kéo người lên',
    {
      at: { task: 'chat' },
      mood: (folk, time) => {
        [folk.lent, folk.pull] = [1, Math.min(Math.max((time % 3) - 1, 0) * 1.6, 1)];
      },
    },
  ],
];
const villagers = (sheet: string, rows: readonly VillagerRow[], fresh: boolean): Act[] =>
  rows.map(([id, name, act]) => ({
    ...{ id: `dan-${id}`, name, sheet, cast: 'villager' as const, lasts: WATCHED },
    ...(fresh && { fresh }),
    make: (kit, who) => settled(kit, villagerModel(kit, Number(who), act), act.seat),
  }));

type DogRow = readonly [
  id: string,
  name: string,
  state: DogState,
  speed?: number,
  extra?: {
    readonly trophy?: true;
    readonly asleep?: true;
    readonly puzzled?: true;
    readonly lies?: true;
  },
];
const DOG_ROWS: readonly DogRow[] = [
  ['nghi', 'Nghỉ ở nhà', 'IDLE'],
  ['di-dao', 'Đi dạo', 'WANDER', 1.2],
  ['de-y', 'Để ý thấy người', 'NOTICE_PLAYER'],
  ['sua', 'Sủa cảnh cáo', 'BARK_REACT'],
  ['duoi', 'Rượt', 'CHASE_PLAYER', 6],
  ['ngoam-quan', 'Ngoạm quần giằng co', 'TUG'],
  ['bo-chay', 'Bỏ chạy', 'FLEE_PLAYER', 6],
  ['tim', 'Đánh hơi tìm', 'SEARCH', 1],
  ['ngui-dep', 'Ngửi chiếc dép', 'INSPECT_SANDAL'],
  ['ve-nha', 'Đi về', 'RETURN_HOME', 1.6],
  ['tha-vai', 'Tha mảnh quần về khoe', 'RETURN_HOME', 1.6, { trophy: true }],
  ['tho-doc', 'Nằm thở dốc', 'COOLDOWN'],
  ['ngu', 'Ngủ', 'IDLE', 0, { asleep: true }],
  ['nghieng-dau', 'Nghiêng đầu ngó người té mương', 'IDLE', 0, { puzzled: true }],
  ['nam-canh', 'Nằm canh, ngó quanh', 'IDLE', 0, { lies: true }],
  ['xin-an', 'Xin ăn', 'BEG'],
  ['venh-tai', 'Vểnh tai nghe ngóng', 'LISTEN'],
  ['an', 'Ăn', 'EAT'],
];
const DOG_ACTS: readonly Act[] = DOG_ROWS.map(([id, name, state, speed = 0, extra = {}]) => ({
  ...{ id: `cho-${id}`, name, sheet: 'Chó', cast: 'dog', lasts: WATCHED },
  make: (kit, who) =>
    dogModel(kit, who as DogId, (time) => ({
      state,
      speed,
      ...extra,
      attention: sin(time * 0.7) * 0.3,
    })),
}));

const DOING_NAMES: Readonly<Record<PuppyDoing, string>> = {
  rests: 'Ngồi ngó quanh',
  sits: 'Ngồi ngoan',
  follows: 'Chạy theo',
  lies: 'Nằm xuống',
  sleeps: 'Ngủ',
  eats: 'Ăn cơm',
  puzzled: 'Nghiêng đầu không hiểu',
  paw: 'Bắt tay',
  speaks: 'Sủa theo lệnh',
  spins: 'Xoay vòng',
  bows: 'Cúi chào',
  happy: 'Vui mừng',
  rides: 'Ngồi giỏ xe',
};
const PUPPY_ACTS: readonly Act[] = (Object.keys(DOING_NAMES) as PuppyDoing[]).map((doing) => ({
  ...{ id: `cun-${doing}`, name: DOING_NAMES[doing], sheet: 'Cún nuôi', cast: 'puppy', lasts: 6 },
  make: (kit, who) =>
    puppyModel(
      kit,
      { coat: who as PuppyCoat, stage: 1, name: 'khoai' },
      doing,
      doing === 'follows' ? 2.4 : 0,
    ),
}));

type AnimalRow = readonly [id: string, kind: AnimalKind, name: string, act: AnimalAct];
const walk =
  (speed: number, stride: number): AnimalAct =>
  (body, _time, dt) => {
    body.walk(speed * dt, stride, dt);
  };
const ANIMAL_ROWS: readonly AnimalRow[] = [
  [
    'trau-gam',
    'buffalo',
    'Trâu gặm cỏ',
    (body, time) => {
      body.bow = 0.7 + 0.3 * sin(time * 0.6);
    },
  ],
  ['trau-di', 'buffalo', 'Trâu đi', walk(0.8, 1.6)],
  [
    'trau-hung',
    'buffalo',
    'Trâu lao tới',
    (body, _time, dt) => {
      body.walk(4.6 * dt, 2.4, dt);
      body.bow = 0.55;
    },
  ],
  [
    'bo-gam',
    'cow',
    'Bò gặm cỏ',
    (body, time) => {
      body.bow = 0.7 + 0.3 * sin(time * 0.5);
    },
  ],
  ['bo-di', 'cow', 'Bò đi', walk(0.8, 1.6)],
  [
    'ga-mo',
    'chicken',
    'Gà mổ thóc',
    (body, time) => {
      body.bow = Math.max(sin(time * 5), 0);
    },
  ],
  [
    'ga-chay',
    'chicken',
    'Gà chạy đập cánh',
    (body, _time, dt) => {
      body.walk(1.8 * dt, 0.3, dt);
      body.wings = 1;
    },
  ],
  ['vit-di', 'duck', 'Vịt đi lạch bạch', walk(0.5, 0.3)],
  [
    'vit-boi',
    'duck',
    'Vịt bơi',
    (body) => {
      body.afloat = true;
    },
  ],
  [
    'co-dung',
    'egret',
    'Cò đứng rình',
    (body, time) => {
      body.bow = Math.max(sin(time * 0.8), 0) ** 6;
    },
  ],
  [
    'co-bay',
    'egret',
    'Cò bay',
    (body, time) => {
      // In the air its legs go behind it.
      body.wings = body.pace = 1;
      body.glide = sin(time * 0.7) > 0.4 ? 1 : 0;
    },
  ],
  [
    'meo-ngoi',
    'cat',
    'Mèo ngồi',
    (body, time) => {
      body.sit = 1;
      body.look = sin(time * 0.6) * 0.6;
    },
  ],
  [
    'meo-nam',
    'cat',
    'Mèo nằm',
    (body) => {
      body.lie = 1;
      body.bow = 1;
    },
  ],
  ['meo-di', 'cat', 'Mèo đi', walk(0.7, 0.5)],
];
const ANIMAL_ACTS: readonly Act[] = ANIMAL_ROWS.map(([id, kind, name, act]) => ({
  ...{ id: `thu-${id}`, name, sheet: 'Động vật', cast: 'animal', lasts: WATCHED },
  make: (_kit, who) => animalModel(kind, Number(who), act),
}));

/** Every motion of the game that can be looked at by itself. */
export const ACTS: readonly Act[] = [
  ...STOCK_ACTS,
  ...STOCK_ANIMALS,
  ...HEIST_ACTS,
  ...[
    ...BIKE_RACE,
    ...GESTURE_ACTS,
    ...RACE,
    ...PHOTO,
    ...STORM,
    ...WORK,
    ...villagers('Dân làng: tâm trạng', FEELINGS, true),
  ],
  ...DITCH_ACTS,
  ...[...EMOTE_ACTS, ...MOVES, ...DEEDS, ...HOME, ...MISHAPS, ...CHILDREN],
  ...[...villagers('Dân làng: công việc', VILLAGER_ROWS, false), ...DOG_ACTS, ...PUPPY_ACTS],
  ...ANIMAL_ACTS,
];
