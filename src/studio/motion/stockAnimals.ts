import { Box3, CircleGeometry, MathUtils, Vector3 } from 'three';
import { COCK } from '../../game/entities/Livestock/stockParts';
import { StockBody } from '../../game/entities/Livestock/StockBody';
import { addStrawNest, HOLLOW } from '../../game/world/kit/backyard/straw';
import { addWallow } from '../../game/world/kit/backyard/yardThings';
import type { WorldBuilder } from '../../game/world/WorldBuilder';
import { guzzles, pecks, pigOut, poised, tread } from '../stage/beasts';
import { AT_TROUGH, raiseSty } from '../stage/corner';
import { herdModel, type Beast } from '../stage/herd';
import type { StudioModel } from '../stage/model';
import type { Act } from './acts';

/** What hens, ducks and pigs do with themselves behind the houses. */

const SHEET = 'Gà, vịt, heo sau nhà';
const { sin, abs, PI } = Math;
/** Close up to those in the middle, and not to all of the water or mud around them. */
const NEAR = {
  box: new Box3(new Vector3(-0.34, 0, -0.34), new Vector3(0.34, 0.46, 0.34)),
  from: new Vector3(-0.8, 0.5, -1).normalize(),
} as const;
const AROUND_PIG = {
  ...NEAR,
  box: new Box3(new Vector3(-0.6, 0, -0.6), new Vector3(0.6, 0.6, 0.6)),
} as const;
/** Over the low wall in front: the one at the side is high. */
const OVER_WALL = {
  box: new Box3(new Vector3(-0.8, 0, -1.6), new Vector3(0.8, 1.2, 0)),
  from: new Vector3(0.5, 0.5, 1).normalize(),
} as const;
const NEST = { halfX: 0.27, halfZ: 0.24, height: 0.13 } as const;
const WATER = { radius: 0.95, y: 0.06, color: '#7FB3A8' } as const;
/** A duck lies so deep in the water. */
const AFLOAT = WATER.y - 0.045;

const pond = (world: WorldBuilder): void => {
  world.place({ y: WATER.y }, (prop) => {
    prop.shape(new CircleGeometry(WATER.radius, 40).rotateX(-PI / 2), WATER.color);
  });
};
const straw = (world: WorldBuilder): void => {
  world.place({}, (prop) => {
    addStrawNest(prop, NEST);
  });
};
const mud = (world: WorldBuilder): void => {
  addWallow(world, { radius: 0.75 });
};

const hen = (coat: number): StockBody => new StockBody('hen', 0, 0, 0, 0, 1, coat);
const duck = (coat: number): StockBody => new StockBody('duck', 0, 0, 0, 0, 1, coat);
const pig = (coat: number): StockBody => new StockBody('pig', 0, 0, 0, 0, 1, coat % 2);

/** On the water, to and fro, with a wake that nobody sees. */
function swims(body: StockBody, act: (time: number) => { dip: number; look: number }): Beast {
  body.afloat = true;
  body.y = AFLOAT;
  return poised(body, (stance, { time }, _body, dt) => {
    const { dip, look } = act(time);
    [stance.dip, stance.look] = [dip, look];
    stance.wag = time % 4.3 < 0.5 ? 0.8 : 0;
    body.walk(0.32 * dt, 0.3, dt);
  });
}

/** After whoever goes before them. */
const inLine = (body: StockBody, index: number, speed: number): Beast =>
  poised(body, (stance, { time }, _body, dt) => {
    tread(body, speed, dt);
    stance.look = sin(time * 2.2 + index) * 0.4;
    stance.wag = (time + index) % 3 < 0.6 ? 0.6 : 0;
    if (body.shape === 'duck' || body.shape === 'duckling')
      body.bank = sin(time * 9 + index * 0.8) * 0.11;
  });

type Row = readonly [
  id: string,
  name: string,
  lasts: number,
  beasts: (coat: number) => readonly Beast[],
  raise?: (world: WorldBuilder) => void,
  focus?: StudioModel['focus'],
];

const ROWS: readonly Row[] = [
  ['ga-mo-thoc', 'Gà mổ thóc, ngó quanh', 5, (coat) => [poised(hen(coat), pecks)]],
  [
    'ga-boi-dat',
    'Gà bới đất kiếm trùn',
    5,
    (coat) => [
      poised(hen(coat), (stance, now, body, dt) => {
        if (now.time % 2.4 < 1.1) {
          stance.bow = 0.3;
          [body.pace, body.stride] = [0.75, body.stride + 19 * dt];
          return;
        }
        body.walk(0, 1, dt);
        pecks(stance, now, body, dt);
      }),
    ],
  ],
  [
    'ga-tam-bui',
    'Gà nằm tắm bụi',
    6,
    (coat) => [
      poised(hen(coat), (stance, { time }) => {
        const throws = time % 2.6 < 0.9;
        stance.lie = stance.fluff = 1;
        stance.shake = throws ? 0.75 : 0;
        stance.wings = throws ? 0.2 : 0;
        stance.look = sin(time * 0.9) * 0.5;
      }),
    ],
  ],
  [
    'ga-trong-gay',
    'Gà trống vỗ cánh rồi gáy',
    4,
    () => [
      poised(hen(COCK), (stance, { time }) => {
        const at = time % 4;
        stance.wings = at < 0.6 ? 1 : 0;
        stance.bow = at < 2.2 ? -0.35 : 0;
        if (at > 2.4) stance.look = sin(time * 2.3) * 0.7;
      }),
    ],
  ],
  [
    'ga-ap-trung',
    'Gà mái nằm ấp trong ổ rơm',
    7,
    (coat) => {
      const body = hen(coat);
      body.y = NEST.height * HOLLOW;
      return [
        poised(body, (stance, { time }) => {
          stance.lie = 1;
          stance.fluff = 0.7;
          stance.shut = time % 7 < 3;
          stance.look = stance.shut ? 0 : sin(time * 1.4) * 0.6;
        }),
      ];
    },
    straw,
  ],
  [
    'ga-con-theo-me',
    'Gà con chạy theo mẹ',
    5,
    (coat) => [
      inLine(hen(coat), 0, 0.42),
      ...[0, 1, 2].map((index) => {
        const body = new StockBody('chick', -0.16 + index * 0.17, 0, 0.42 + index * 0.13, 0);
        body.coat = index;
        return inLine(body, index + 1, 0.42);
      }),
    ],
  ],
  [
    'ga-hoang',
    'Gà hoảng, xoè cánh chạy',
    4,
    (coat) => [
      poised(hen(coat), (stance, { time }, body, dt) => {
        tread(body, 2.1, dt);
        stance.wings = 0.6 + abs(sin(time * 3)) * 0.4;
        stance.bow = -0.15;
      }),
    ],
  ],
  [
    'vit-lach-bach',
    'Vịt lạch bạch nối đuôi nhau',
    5,
    (coat) => {
      const line = [duck(coat)];
      for (let index = 0; index < 3; index += 1)
        line.push(new StockBody('duckling', 0, 0, 0.36 + index * 0.24, 0, 1, index % 2));
      return line.map((body, index) => inLine(body, index, 0.4));
    },
  ],
  [
    'vit-boi',
    'Vịt bơi, dắt vịt con',
    6,
    (coat) => {
      const line = [duck(coat)];
      for (let index = 0; index < 2; index += 1)
        line.push(new StockBody('duckling', 0.1 - index * 0.2, 0, 0.4 + index * 0.16, 0));
      return line.map((body, index) =>
        swims(body, (time) => ({ dip: 0, look: sin(time * 1.3 + index * 2) * 0.5 })),
      );
    },
    pond,
    NEAR,
  ],
  [
    'vit-chong-mong',
    'Vịt chổng mông mò ốc',
    5,
    (coat) => [swims(duck(coat), (time) => ({ dip: time % 5 < 2.8 ? 1 : 0, look: 0 }))],
    pond,
    NEAR,
  ],
  [
    'vit-giu-long',
    'Vịt lên bờ giũ nước, rỉa lông',
    6,
    (coat) => [
      poised(duck(coat), (stance, { time }) => {
        const at = time % 6;
        if (at < 1.1) {
          stance.wag = 1;
          stance.shake = at < 0.6 ? 0.8 : 0;
          stance.wings = at > 0.55 && at < 0.95 ? 1 : 0;
          return;
        }
        stance.look = -2.2;
        stance.bow = 0.14 + sin(time * 12) * 0.06;
      }),
    ],
  ],
  [
    'heo-chong-thanh',
    'Heo đói chồm lên thành chuồng, rồi ăn cám',
    8,
    (coat) => {
      const body = pig(coat);
      const { x, z, yaw } = AT_TROUGH.at({ x: 2.28, z: 17.7 }, PI / 2);
      body.put(x, 0.05, z, yaw);
      const beast = guzzles(body, 0.5);
      return [
        {
          body,
          act: (now, dt) => {
            beast.act?.({ ...now, deed: 'pour', at: (now.time % 8) / 8 }, dt);
          },
        },
      ];
    },
    raiseSty(AT_TROUGH),
    OVER_WALL,
  ],
  [
    'heo-ui-dat',
    'Heo ủi đất, đuôi ngoáy tít',
    5,
    (coat) => [pigOut(pig(coat), () => ({ doing: 'roots', speed: 0.12 }))],
  ],
  [
    'heo-tam-bun',
    'Heo lăn trong vũng bùn',
    7,
    (coat) => {
      const body = pig(coat);
      body.mud = 0.9;
      return [pigOut(body, () => ({ doing: 'wallows' }))];
    },
    mud,
    AROUND_PIG,
  ],
  [
    'heo-xong-chuong',
    'Heo sổng chuồng phóng nước đại',
    5,
    (coat) => [pigOut(pig(coat), () => ({ doing: 'bolts', speed: 4.4 }))],
  ],
  [
    'heo-dut-hoi',
    'Heo chạy mệt, ngồi bệt thở',
    5,
    (coat) => [pigOut(pig(coat), () => ({ doing: 'stands', moment: { tired: 1, sits: true } }))],
  ],
  [
    'heo-ngu',
    'Heo ngủ nghiêng một bên',
    6,
    (coat) => {
      const body = pig(coat);
      return [
        poised(body, (stance, { time }, _body, dt) => {
          stance.lie = 1;
          stance.shut = true;
          stance.wag = time % 6 < 0.8 ? 0.7 : 0;
          body.flop = MathUtils.damp(body.flop, 1, 3, dt);
        }),
      ];
    },
  ],
];

export const STOCK_ANIMALS: readonly Act[] = ROWS.map(
  ([id, name, lasts, beasts, raise, focus]) => ({
    ...{ id: `sau-nha-${id}`, name, sheet: SHEET, cast: 'animal', fresh: true, lasts },
    make: (kit, who) => herdModel(kit, beasts(Number(who)), raise, focus),
  }),
);
