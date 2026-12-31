import { Box3, MathUtils, Vector3 } from 'three';
import { STOCK_CONFIG, type Cage } from '../../data/livestock';
import { BASIN_STANDS } from '../../game/entities/Figure/pigPoses';
import {
  AT_FEET,
  BUCKET_STANDS,
  CAGE_STANDS,
  CAUGHT,
  DIPPER_LIES,
  POURED,
  UNCAGED,
} from '../../game/entities/Figure/stockPoses';
import type { YardDeed } from '../../game/entities/Player/StockGestures';
import { COCK } from '../../game/entities/Livestock/stockParts';
import { StockBody } from '../../game/entities/Livestock/StockBody';
import {
  guzzles,
  inArms,
  later,
  pecks,
  pigOut,
  poised,
  scratched,
  tread,
  washed,
} from '../stage/beasts';
import {
  AT_GAP,
  AT_JAR,
  AT_NEST,
  AT_TROUGH,
  NEST_HEIGHT,
  raiseCoop,
  raiseJar,
  raiseSty,
} from '../stage/corner';
import type { Beast, Moment } from '../stage/herd';
import { sellerModel, type Customer } from '../stage/seller';
import { lengthOf, stockModel, type StockAct } from '../stage/stock';
import type { Act } from './acts';

/** Nuôi gà, vịt, heo: what one does for them, each as it is done behind the houses. */

const SHEET = 'Nuôi gà, vịt, heo';
/** Between two of something that is over soon. */
const REST = 1.1;
/** What one does all the time is watched for so long. */
const WATCHED = 6;
const { sin, PI } = Math;
const TIMES = STOCK_CONFIG;
/** The floor of the sty lies so high, and a pig at the trough has its middle so far away. */
const IN_STY = { y: 0.05, z: -1.36 } as const;
const WALK = 1.9;

const once = (deed: YardDeed, seconds: number): StockAct['course'] => [
  [deed, seconds],
  [null, REST],
];
const always: StockAct['course'] = [[null, WATCHED]];

const fowls = (): readonly Beast[] => [
  poised(new StockBody('hen', -0.35, 0, -1.35, 2.6, 1, 0), later(0.6, pecks)),
  poised(new StockBody('hen', 0.42, 0, -1.6, -2.7, 1, COCK), later(0.68, pecks)),
  poised(new StockBody('chick', 0, 0, -1.15, 2.2), later(0.62, pecks)),
  poised(new StockBody('chick', 0.2, 0, -1.25, -2.4), later(0.72, pecks)),
];

/** One of those from the cage: over the rim with a hop, and then a look at the yard. */
function hopsOut(index: number): Beast {
  const [x, z] = [-0.42 + index * 0.4, -1.02 - (index % 2) * 0.16];
  const body = new StockBody('chick', x, 0, z, PI - 0.5 + index * 0.4, 1, index);
  const from = UNCAGED.open + 0.08 + index * 0.1;
  return poised(body, (stance, now, _body, dt) => {
    const out = now.deed === null ? 1 : MathUtils.clamp((now.at - from) / 0.2, 0, 1);
    body.away = out === 0;
    body.x = MathUtils.lerp(CAGE_STANDS.x, x, out);
    body.z = MathUtils.lerp(CAGE_STANDS.z, z, out);
    body.y = sin(out * PI) * 0.2 + (1 - out) * 0.1;
    stance.wings = out < 1 ? 1 : 0;
    if (out === 1) pecks(stance, { ...now, time: now.time + index }, body, dt);
  });
}

/** She comes for a few grains, and is gone from there once she is in both hands. */
function lured(): Beast {
  const body = new StockBody('hen', -0.03, 0, -0.62, PI, 1, 1);
  return poised(body, (stance, now, _body, dt) => {
    body.away = now.deed === null || now.at >= CAUGHT.shut;
    body.z = -0.62 - 0.5 * (1 - MathUtils.smoothstep(now.at, 0, 0.2));
    tread(body, now.at < 0.2 ? 0.8 : 0, dt);
    if (now.at > 0.18) pecks(stance, now, body, dt);
  });
}

const CHICKS: Cage = { id: 'chicken', grown: false, count: 3 };
const HENS: Cage = { id: 'chicken', grown: true, count: 2 };

/** With arms stretched out, through the air, and flat on the belly where they come down. */
const FLIES = 1.15;
const leaps = ({ deed, at }: Moment): readonly [number, number] => {
  if (deed === 'lunge') return [at * FLIES, sin(at * PI) * TIMES.chase.high];
  return [deed === 'sprawl' ? FLIES : FLIES * (1 - at), 0];
};

/** Off it goes between their hands, and is far away by the time that they look up. */
function escapes(): Beast {
  const body = new StockBody('shoat', 0.1, 0, -1.5, -0.35);
  const beast = pigOut(body, ({ deed }) => ({
    doing: deed === 'sprawl' ? 'bolts' : 'stands',
    speed: deed === 'sprawl' ? 4 : 0,
  }));
  return {
    body,
    act(now, dt) {
      const ran = now.deed === 'sprawl' ? now.at * 2.6 : now.deed === null ? 2.6 : 0;
      const back = now.deed === null ? MathUtils.smoothstep(now.at, 0.2, 1) : 0;
      body.x = 0.1 + ran * (1 - back) * 0.35;
      body.z = -1.5 - ran * (1 - back);
      beast.act?.(now, dt);
    },
  };
}

/** In a row before the pole, one a little behind the other. */
const driven = (): readonly Beast[] =>
  (['duck', 'duckling', 'duckling', 'duckling'] as const).map((shape, index) => {
    const body = new StockBody(shape, -0.25 + (index % 2) * 0.4, 0, -2.1 + index * 0.3, 0.1);
    return poised(body, (stance, { time }, _body, dt) => {
      tread(body, 0.5, dt);
      body.bank = sin(time * 9 + index) * 0.1;
      stance.look = sin(time * 1.6 + index * 2) * 0.6;
    });
  });

const wide = (minX: number, minZ: number, maxX: number, maxZ: number): Box3 =>
  new Box3(new Vector3(minX, 0, minZ), new Vector3(maxX, 1.45, maxZ));

/** Past the edge of the thatch, over their left shoulder: what they take out is in the right hand. */
const BY_NEST = { from: new Vector3(-0.95, 0.4, 0.62).normalize() } as const;
/** Over the low wall in front, from behind their right shoulder: the one at the side is high. */
const BY_WALL = { from: new Vector3(0.95, 0.72, 0.42).normalize() } as const;

type Row = readonly [id: string, name: string, act: StockAct];
const ROWS: readonly Row[] = [
  [
    'mo-long',
    'Mở lồng thả gà con ra sân',
    {
      course: once('uncage', TIMES.uncage),
      cage: ({ deed, at }) => (deed === 'uncage' && at < UNCAGED.open + 0.08 ? CHICKS : null),
      beasts: () => [0, 1, 2].map(hopsOut),
    },
  ],
  [
    'vai-thoc',
    'Vãi thóc cho gà',
    {
      course: once('strew', TIMES.strew),
      beasts: fowls,
      things: [{ id: 'rice-basket', at: AT_FEET }],
      box: wide(-0.9, -1.8, 0.9, 0.4),
    },
  ],
  [
    'xuc-cam',
    'Xúc cám trong lu ra xô',
    {
      course: once('ladle', TIMES.ladle),
      raise: raiseJar(AT_JAR),
      things: [
        { id: 'empty-bucket', at: BUCKET_STANDS, yaw: 0.7 },
        { id: 'scoop', at: DIPPER_LIES, up: 0.012, yaw: -0.5 },
      ],
      jar: true,
      aside: -1,
    },
  ],
  [
    'xach-xo-day',
    'Xách xô cám đầy',
    { course: always, carries: 'bucket', speed: () => WALK, aside: -1 },
  ],
  [
    'xach-xo-khong',
    'Vung vẩy cái xô không',
    { course: always, carries: 'empty-bucket', speed: () => WALK, aside: -1 },
  ],
  [
    'do-cam',
    'Đổ cám vô máng heo',
    {
      course: once('pour', TIMES.pour),
      carries: ({ deed, at }) =>
        deed === 'pour' && at < (POURED[0] + POURED[1]) / 2 ? 'bucket' : 'empty-bucket',
      raise: raiseSty(AT_TROUGH),
      ...BY_WALL,
      beasts: () => [guzzles(new StockBody('pig', 0.1, IN_STY.y, IN_STY.z, PI), 0.5)],
      box: wide(-0.9, -1.7, 0.9, 0.5),
    },
  ],
  [
    'tam-heo',
    'Tắm heo: xối nước, kỳ xơ mướp, heo giũ nước',
    {
      course: once('wash', TIMES.wash),
      raise: raiseSty(AT_TROUGH),
      ...BY_WALL,
      beasts: () => [washed(new StockBody('pig', 0, IN_STY.y, IN_STY.z + 0.12, PI + 0.5))],
      things: [
        { id: 'basin', at: BASIN_STANDS },
        {
          id: 'dipper',
          at: { x: BASIN_STANDS.x + 0.2, z: BASIN_STANDS.z - 0.17 },
          up: 0.1,
          yaw: 0.85,
        },
        { id: 'loofah', at: { x: BASIN_STANDS.x + 0.13, z: BASIN_STANDS.z + 0.12 }, up: 0.12 },
      ],
      box: wide(-0.9, -1.7, 0.9, 0.5),
    },
  ],
  [
    'gai-bung-heo',
    'Gãi cho heo lăn ra phơi bụng',
    {
      course: once('scratch', TIMES.scratch),
      raise: raiseSty(AT_TROUGH),
      ...BY_WALL,
      beasts: () => [scratched(new StockBody('pig', 0, IN_STY.y, IN_STY.z + 0.05, -PI / 2), 1)],
      box: wide(-0.9, -1.7, 0.9, 0.5),
    },
  ],
  [
    'luom-trung',
    'Thò tay vô ổ lượm trứng',
    {
      course: once('gather', TIMES.gather),
      raise: raiseCoop(AT_NEST),
      ...BY_NEST,
      high: NEST_HEIGHT,
      things: [{ id: 'egg-basket', at: AT_FEET }],
    },
  ],
  [
    'lot-trung',
    'Để trứng lại cho gà ấp',
    {
      course: once('brood', TIMES.brood),
      raise: raiseCoop(AT_NEST),
      ...BY_NEST,
      high: NEST_HEIGHT,
    },
  ],
  [
    'bat-ga',
    'Nhử thóc, bắt gà bỏ vô lồng',
    {
      course: once('cage', TIMES.cage),
      beasts: () => [lured()],
      coats: [1],
      cage: ({ deed, at }) => (deed === null || at >= CAUGHT.shut ? { ...HENS, count: 1 } : null),
    },
  ],
  [
    'xach-long',
    'Xách lồng gà đi chợ',
    { course: always, cage: () => HENS, speed: () => WALK, box: wide(-0.8, -0.6, 0.6, 0.6) },
  ],
  [
    'buoc-day-heo',
    'Buộc dây cho heo',
    {
      course: once('tie', TIMES.tie),
      raise: raiseSty(AT_GAP),
      ...BY_WALL,
      beasts: () => [
        pigOut(new StockBody('pig', 0.05, 0.03, -1.05, PI), () => ({ doing: 'stands' })),
      ],
      box: wide(-0.9, -1.6, 0.9, 0.5),
    },
  ],
  [
    'dat-heo',
    'Dắt heo ra chợ',
    {
      course: always,
      carries: 'rope',
      speed: () => WALK * 0.7,
      beasts: () => [
        pigOut(new StockBody('pig', 0.35, 0, 1.55, 0), () => ({ doing: 'led', speed: 1.2 })),
      ],
      box: wide(-0.8, -0.5, 0.9, 2.1),
    },
  ],
  [
    'keo-heo',
    'Heo ghì lại ủi đất, kéo căng dây',
    {
      course: always,
      carries: 'rope',
      beasts: () => [
        pigOut(new StockBody('pig', 0.35, 0, 2.5, 0), ({ time }) => {
          const roots = time % WATCHED < WATCHED * 0.55;
          return { doing: 'led', moment: { roots, pulled: roots ? 0 : 1 } };
        }),
      ],
      box: wide(-0.8, -0.5, 0.9, 2.8),
    },
  ],
  [
    'lua-vit',
    'Lùa vịt bằng sào tre',
    {
      course: always,
      carries: 'pole',
      speed: () => 0.9,
      beasts: driven,
      box: wide(-0.9, -2.3, 0.9, 0.5),
    },
  ],
  [
    'vo-heo-hut',
    'Vồ heo hụt, té sấp dưới bùn',
    {
      course: [
        ['lunge', TIMES.chase.flight],
        ['sprawl', TIMES.chase.sprawl],
        [null, 1.6],
      ],
      leaps,
      beasts: () => [escapes()],
      box: wide(-0.9, -2.4, 0.9, 0.5),
    },
  ],
  [
    'om-heo',
    'Ôm được heo, nó giãy đành đạch',
    {
      course: [['hold', WATCHED]],
      speed: () => WALK,
      beasts: () => [inArms(new StockBody('shoat', 0, 0, -0.33, PI / 2))],
    },
  ],
  [
    'dua-heo-vo-chuong',
    'Ẵm heo qua cửa, đẩy vô chuồng',
    {
      course: once('push', TIMES.push),
      raise: raiseSty(AT_GAP),
      ...BY_WALL,
      beasts: () => [inArms(new StockBody('shoat', 0, 0, -0.33, PI / 2))],
      box: wide(-0.9, -1.6, 0.9, 0.5),
    },
  ],
];

/** O Lành shows one kind after the other for so long, and then somebody has made up their mind. */
const SHOWS = 3.2;
const KINDS = ['chicken', 'duck', 'pig'] as const;

type SellerRow = readonly [
  id: string,
  name: string,
  lasts: number,
  customer: (time: number) => Customer,
  withPig?: boolean,
];
const SELLER: readonly SellerRow[] = [
  [
    'nang-con-giong',
    'O Lành nâng từng con giống cho coi',
    SHOWS * KINDS.length,
    (time) => ({ shown: KINDS[Math.floor(time / SHOWS) % KINDS.length] ?? null }),
  ],
  [
    'bo-vo-long',
    'O Lành bỏ gà con vô lồng, trao qua',
    6.4,
    (time) => {
      const at = time % 6.4;
      if (at < 2.2) return { shown: 'chicken' };
      if (at < 4) return { shown: null, passes: 'notes' };
      return at < 5.4
        ? { shown: null, passes: 'cage', from: 'dealer' }
        : { shown: null, gone: true };
    },
  ],
  [
    'vuot-heo',
    'O Lành vuốt ve con heo mới nhận',
    5,
    (time) => (time % 5 < 1 ? { shown: null, passes: 'rope' } : { shown: null, gone: true }),
    true,
  ],
];

export const STOCK_ACTS: readonly Act[] = [
  ...ROWS.map(([id, name, act]): Act => ({
    ...{ id: `nuoi-${id}`, name, sheet: SHEET, cast: 'performer', fresh: true },
    lasts: lengthOf(act.course),
    make: (kit, who) => stockModel(kit, who, act),
  })),
  ...SELLER.map(([id, name, lasts, customer, withPig]): Act => ({
    ...{ id: `o-lanh-${id}`, name, sheet: SHEET, cast: 'seller', fresh: true, lasts },
    make: (kit) => sellerModel(kit, customer, withPig),
  })),
];
