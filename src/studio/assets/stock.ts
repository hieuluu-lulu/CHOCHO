import { CAGE_ROOM, type Cage, type Growth, type StockId } from '../../data/livestock';
import { PALETTE } from '../../data/palette';
import { shapeOf, StockBody } from '../../game/entities/Livestock/StockBody';
import { COCK, STOCK_MODELS } from '../../game/entities/Livestock/stockParts';
import { HandCage } from '../../game/entities/Stock/HandCage';
import {
  baitParts,
  basinParts,
  BUCKET,
  bucketParts,
  dipperParts,
  DUCK_EGG,
  EGG_SHELL,
  eggBasketParts,
  eggGeometry,
  jarLidParts,
  loofahParts,
  POLE,
  poleParts,
  RICE_BASKET,
  riceBasketParts,
  ropeParts,
} from '../../game/entities/Stock/toolShapes';
import { addChickenCoop } from '../../game/world/kit/backyard/chickenCoop';
import { addDuckHut } from '../../game/world/kit/backyard/duckHut';
import { addDuckPond } from '../../game/world/kit/backyard/duckPond';
import { addLuffaTrellis } from '../../game/world/kit/backyard/luffaTrellis';
import { addPigsty } from '../../game/world/kit/backyard/pigsty';
import {
  addPegRack,
  addWallow,
  addWashingLine,
  addWaterBowl,
  addYardLamp,
} from '../../game/world/kit/backyard/yardThings';
import { addWicketFrame, addWicketLeaf } from '../../game/world/kit/backyard/wicketGate';
import { addBreederStall } from '../../game/world/kit/breederStall';
import { addClayJar, BRAN_JAR } from '../../game/world/kit/farmyard';
import { raiseBackyard } from '../../game/world/neighborhood/backyard';
import { HOME } from '../../game/world/neighborhood/homePlan';
import { disposeObject3D } from '../../utils/disposeObject3D';
import type { ColoredPart } from '../../utils/mergeColoredParts';
import { herdModel } from '../stage/herd';
import { disposeShapes } from '../stage/model';
import { sellerModel } from '../stage/seller';
import { AT, built, parted, table, type StudioAsset } from './asset';

/** Nuôi gà, vịt, heo: the animals by age, where they live, and all that one needs for them. */

const NAMES: Readonly<Record<StockId, Readonly<Record<Growth, string>>>> = {
  chicken: { young: 'Gà con', half: 'Gà giò', grown: 'Gà mái' },
  duck: { young: 'Vịt con', half: 'Vịt choai', grown: 'Vịt đẻ' },
  pig: { young: 'Heo con', half: 'Heo choai', grown: 'Heo lớn' },
};
const KINDS = Object.keys(NAMES) as StockId[];
const AGES: readonly Growth[] = ['young', 'half', 'grown'];
const PIG_COATS = ['đốm một bên', 'đốm hai đầu'] as const;
const IDS: Readonly<Record<StockId, string>> = { chicken: 'ga', duck: 'vit', pig: 'heo' };

const beast =
  (id: StockId, growth: Growth, coat: number): StudioAsset['make'] =>
  (kit) =>
    herdModel(kit, [{ body: new StockBody(shapeOf(id, growth), 0, 0, 0, 0, 1, coat) }]);

/** How many of a kind look different from one another. */
const coatsOf = (id: StockId, growth: Growth): readonly string[] => {
  if (id === 'pig') return PIG_COATS;
  const dyes = STOCK_MODELS[shapeOf(id, growth)].coats;
  return dyes.flatMap((dye, coat) =>
    dyes.indexOf(dye) === coat && !(id === 'chicken' && coat === COCK)
      ? [`màu lông ${String(coat + 1)}`]
      : [],
  );
};

export const STOCK_BEASTS: readonly StudioAsset[] = table(
  'animals',
  [
    ...KINDS.flatMap((id) =>
      AGES.flatMap((growth) =>
        coatsOf(id, growth).map(
          (look, coat) =>
            [
              `nuoi-${IDS[id]}-${growth}-${String(coat)}`,
              `${NAMES[id][growth]}, ${look}`,
              'entities/Livestock/stockParts.ts',
              beast(id, growth, coat),
            ] as const,
        ),
      ),
    ),
    [
      'nuoi-ga-trong',
      'Gà trống',
      'entities/Livestock/stockParts.ts',
      beast('chicken', 'grown', COCK),
    ],
  ],
  true,
);

const { back } = HOME;
const KIT = 'world/kit/backyard';

export const STOCK_YARD: readonly StudioAsset[] = table(
  'yard',
  [
    [
      'chuong-heo',
      'Chuồng heo',
      `${KIT}/pigsty.ts`,
      built((w) => {
        addPigsty(w, AT);
      }),
    ],
    [
      'chuong-ga',
      'Chuồng gà có ổ rơm',
      `${KIT}/chickenCoop.ts`,
      built((w) => {
        addChickenCoop(w, AT);
      }),
    ],
    [
      'choi-vit',
      'Chòi vịt',
      `${KIT}/duckHut.ts`,
      built((w) => {
        addDuckHut(w, AT);
      }),
    ],
    [
      'ao-vit',
      'Bờ ao vịt',
      `${KIT}/duckPond.ts`,
      built((w) => {
        const { halfX, halfZ, level } = back.pond;
        addDuckPond(w, { ...AT, halfX, halfZ, level, ramp: Math.PI });
      }),
    ],
    [
      'vung-bun',
      'Vũng bùn cho heo nằm',
      `${KIT}/yardThings.ts`,
      built((w) => {
        addWallow(w, { ...AT, radius: back.mud.radius });
      }),
    ],
    [
      'gian-muop',
      'Giàn mướp bên rào',
      `${KIT}/luffaTrellis.ts`,
      built((w) => {
        addLuffaTrellis(w, { ...AT, long: back.trellis.to - back.trellis.from });
      }),
    ],
    [
      'cong-sau',
      'Cổng tre sân sau',
      `${KIT}/wicketGate.ts`,
      built((w) => {
        addWicketFrame(w, AT);
        w.place({ x: -0.5 }, addWicketLeaf);
      }),
    ],
    [
      'den-san-sau',
      'Đèn bên cửa sau',
      `${KIT}/yardThings.ts`,
      built((w) => {
        addYardLamp(w, AT);
      }),
    ],
    [
      'moc-treo-sao',
      'Hàng móc treo sào',
      `${KIT}/yardThings.ts`,
      built((w) => {
        addPegRack(w, AT);
      }),
    ],
    [
      'to-nuoc-ga',
      'Tô nước cho gà',
      `${KIT}/yardThings.ts`,
      built((w) => {
        addWaterBowl(w, AT);
      }),
    ],
    [
      'lu-cam',
      'Lu cám mở nắp',
      'world/kit/farmyard.ts',
      built((w) => {
        addClayJar(w, { ...AT, lid: false, tall: BRAN_JAR.tall, heap: PALETTE.strawShade });
      }),
    ],
    [
      'day-phoi',
      'Dây phơi áo quần',
      `${KIT}/yardThings.ts`,
      built((w) => {
        addWashingLine(w, { ...AT, long: 3 });
      }),
    ],
    [
      'san-sau',
      'Cả cái sân sau',
      'world/neighborhood/backyard.ts',
      ({ materials }) => {
        const object = raiseBackyard().build('asset', materials);
        object.position.z = -(back.bounds.minZ + back.bounds.maxZ) / 2;
        return {
          object,
          dispose() {
            disposeShapes(object);
          },
        };
      },
    ],
  ],
  true,
);

/** From the hand that has it down to the ground. */
const lifted = (make: () => ColoredPart[], up: number): StudioAsset['make'] =>
  parted(() => make().map((part) => ({ ...part, y: (part.y ?? 0) + up })));

const caged =
  (cage: Cage | null, open = 0): StudioAsset['make'] =>
  () => {
    const view = new HandCage();
    view.fill(cage);
    view.stand(0, 0, 0, 0);
    view.open = open;
    view.object.visible = true;
    return {
      object: view.object,
      dispose() {
        disposeObject3D(view.object);
        view.dispose();
      },
    };
  };

const TOOLS = 'entities/Stock/toolShapes.ts';
const CAGE = 'entities/Stock/cageModel.ts';

export const STOCK_TOOLS: readonly StudioAsset[] = table(
  'tools',
  [
    ['xo-cam', 'Xô cám đầy', TOOLS, lifted(() => bucketParts(true), BUCKET.drop)],
    ['xo-khong', 'Xô không', TOOLS, lifted(() => bucketParts(false), BUCKET.drop)],
    ['sao-lua-vit', 'Sào tre lùa vịt', TOOLS, lifted(poleParts, POLE.radius)],
    ['ro-thoc', 'Rổ thóc', TOOLS, lifted(riceBasketParts, RICE_BASKET.drop)],
    ['ro-trung', 'Rổ đựng trứng', TOOLS, lifted(eggBasketParts, RICE_BASKET.drop)],
    ['gao-dua', 'Gáo dừa', TOOLS, lifted(dipperParts, 0.1)],
    ['gao-cam', 'Gáo xúc cám', TOOLS, lifted(() => dipperParts('bran'), 0.1)],
    ['vung-lu-cam', 'Vung gỗ đậy lu cám', TOOLS, parted(jarLidParts)],
    ['xo-muop', 'Xơ mướp kỳ lưng', TOOLS, lifted(loofahParts, 0.1)],
    ['thau-nuoc', 'Thau nước tắm heo', TOOLS, parted(basinParts)],
    ['day-dat-heo', 'Dây dắt heo', TOOLS, lifted(ropeParts, 0.15)],
    ['nam-thoc', 'Nắm thóc nhử gà', TOOLS, lifted(baitParts, 0.05)],
    ['long-tre', 'Lồng tre xách tay', CAGE, caged(null)],
    ['long-tre-mo', 'Lồng tre mở nắp', CAGE, caged(null, 1)],
    ...KINDS.map(
      (id) =>
        [
          `long-${IDS[id]}-con`,
          `Lồng đựng ${NAMES[id].young.toLowerCase()}`,
          CAGE,
          caged({ id, grown: false, count: id === 'pig' ? CAGE_ROOM.pig : CAGE_ROOM.young }),
        ] as const,
    ),
    ['long-ga-lon', 'Lồng đựng hai con gà', CAGE, caged({ id: 'chicken', grown: true, count: 2 })],
    ['long-vit-lon', 'Lồng đựng hai con vịt', CAGE, caged({ id: 'duck', grown: true, count: 2 })],
  ],
  true,
);

const egg = (color: string): StudioAsset['make'] =>
  parted(() => [{ geometry: eggGeometry(), color, y: 0.03 }]);
export const STOCK_ITEMS: readonly StudioAsset[] = table(
  'items',
  [
    ['trung-ga', 'Trứng gà', TOOLS, egg(EGG_SHELL)],
    ['trung-vit', 'Trứng vịt', TOOLS, egg(DUCK_EGG)],
  ],
  true,
);

export const STOCK_MARKET: readonly StudioAsset[] = [
  ...table(
    'market',
    [
      [
        'hang-con-giong',
        'Hàng con giống của o Lành',
        'world/kit/breederStall.ts',
        built((w) => {
          addBreederStall(w, AT);
        }),
      ],
    ],
    true,
  ),
  ...table(
    'crowd',
    [
      [
        'dan-o-lanh',
        'O Lành bán con giống',
        'world/neighborhood/stockStall.ts',
        (kit) => sellerModel(kit, () => ({ shown: null, gone: true })),
      ],
    ],
    true,
  ),
];
