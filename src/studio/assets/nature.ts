import { CROPS as GARDEN_CROPS, CROP_STAGES } from '../../data/garden';
import { PLOT_IDS, type PatchStage, type PlotId } from '../../data/farm';
import { createPatchGeometry, createSoilGeometry } from '../../game/entities/Farm/patchModels';
import { createBedGeometry, createCropGeometry } from '../../game/entities/Garden/cropModels';
import { addBambooClump, addBambooHedge } from '../../game/world/kit/bamboo';
import { addBananaPlant } from '../../game/world/kit/banana';
import { addBodhiTree } from '../../game/world/kit/bodhiTree';
import { addCasuarina } from '../../game/world/kit/casuarina';
import { addCoconutPalm } from '../../game/world/kit/coconutPalm';
import { addClayJar, addDryingTray, addHaystack } from '../../game/world/kit/farmyard';
import { addScarecrow, addSheaves } from '../../game/world/kit/fieldProps';
import { addFlameTree } from '../../game/world/kit/flameTree';
import { addGardenBed, type Vegetable } from '../../game/world/kit/gardenBed';
import { addHarvestBasket } from '../../game/world/kit/gardenTools';
import { addHedge } from '../../game/world/kit/hedges';
import { addMangoTree } from '../../game/world/kit/mangoTree';
import { addOldBanyan } from '../../game/world/kit/oldBanyan';
import { addArecaPalm } from '../../game/world/kit/palms';
import { addShadeTree, addTree } from '../../game/world/kit/plants';
import { addLotusPond } from '../../game/world/kit/pond';
import { addPottedPlant } from '../../game/world/kit/props';
import { addReeds } from '../../game/world/kit/riverside';
import { addRock } from '../../game/world/kit/rocks';
import { addRoostTree } from '../../game/world/kit/roostTree';
import { addSeedlingBed } from '../../game/world/kit/seedlingBed';
import { addArbour } from '../../game/world/kit/trellis';
import { addPumpkin } from '../../game/world/kit/vegetables';
import { addHyacinthRaft } from '../../game/world/kit/waterHyacinth';
import { addMelonHeap, addMelonRow, addWatermelon } from '../../game/world/kit/watermelon';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AT, built, propped, shaped, table, type StudioAsset } from './asset';

export const TREES: readonly StudioAsset[] = table('trees', [
  [
    'cay-da-co-thu',
    'Cây đa cổ thụ',
    'world/kit/oldBanyan.ts',
    built((w) => {
      addOldBanyan(w, AT);
    }),
  ],
  [
    'cay-de',
    'Cây đề',
    'world/kit/bodhiTree.ts',
    built((w) => {
      addBodhiTree(w, AT);
    }),
  ],
  [
    'cay-bong-mat',
    'Cây bóng mát',
    'world/kit/plants.ts',
    built((w) => {
      addShadeTree(w, {});
    }),
  ],
  [
    'cay-da-san-dinh',
    'Cây đa sân đình',
    'world/kit/plants.ts',
    built((w) => {
      addShadeTree(w, { banyan: true });
    }),
  ],
  [
    'cay-ven-duong',
    'Cây ven đường',
    'world/kit/plants.ts',
    built((w) => {
      addTree(w, { scale: 1.8 });
    }),
  ],
  [
    'cay-xoai',
    'Cây xoài',
    'world/kit/mangoTree.ts',
    built((w) => {
      addMangoTree(w, { scale: 1.7 });
    }),
  ],
  [
    'cay-phuong',
    'Cây phượng',
    'world/kit/flameTree.ts',
    built((w) => {
      addFlameTree(w, {});
    }),
  ],
  [
    'cay-co-dau',
    'Cây cò đậu',
    'world/kit/roostTree.ts',
    built((w) => {
      addRoostTree(w, { x: 0, z: 0, yaw: 0, scale: 1 });
    }),
  ],
  [
    'cay-dua',
    'Cây dừa',
    'world/kit/coconutPalm.ts',
    built((w) => {
      addCoconutPalm(w, {});
    }),
  ],
  [
    'cay-cau',
    'Cây cau',
    'world/kit/palms.ts',
    built((w) => {
      addArecaPalm(w, {});
    }),
  ],
  [
    'cay-chuoi',
    'Cây chuối',
    'world/kit/banana.ts',
    built((w) => {
      addBananaPlant(w, { scale: 1.7 });
    }),
  ],
  [
    'cay-phi-lao',
    'Cây phi lao',
    'world/kit/casuarina.ts',
    built((w) => {
      addCasuarina(w, {});
    }),
  ],
  [
    'bui-tre',
    'Bụi tre',
    'world/kit/bamboo.ts',
    built((w) => {
      addBambooClump(w, { seed: 3 });
    }),
  ],
  [
    'luy-tre',
    'Luỹ tre',
    'world/kit/bamboo.ts',
    built((w) => {
      addBambooHedge(w, { x: 0, z: 0, sizeX: 6, sizeZ: 1.2, seed: 4 });
    }),
  ],
  [
    'hang-rao-hoa',
    'Hàng rào hoa',
    'world/kit/hedges.ts',
    built((w) => {
      addHedge(w, { x: 0, z: 0, sizeX: 4, sizeZ: 0.6 });
    }),
  ],
  [
    'gian-bau',
    'Giàn bầu',
    'world/kit/trellis.ts',
    built((w) => {
      addArbour(w, { width: 3.2, depth: 2.4 });
    }),
  ],
  [
    'chau-cay-la',
    'Chậu cây lá',
    'world/kit/props.ts',
    built((w) => {
      addPottedPlant(w, { kind: 'bush' });
    }),
  ],
  [
    'chau-cay-nhon',
    'Chậu cây lá nhọn',
    'world/kit/props.ts',
    built((w) => {
      addPottedPlant(w, { kind: 'spiky' });
    }),
  ],
  [
    'lau-say',
    'Lau sậy',
    'world/kit/riverside.ts',
    built((w) => {
      addReeds(w, {});
    }),
  ],
  [
    'luc-binh',
    'Đám lục bình',
    'world/kit/waterHyacinth.ts',
    built((w) => {
      addHyacinthRaft(w, { count: 9 });
    }),
  ],
  [
    'ao-sen',
    'Ao sen nhỏ',
    'world/kit/pond.ts',
    built((w) => {
      addLotusPond(w, { x: 0, z: 0, sizeX: 8, sizeZ: 6, seed: 5 });
    }),
  ],
  [
    'tang-da',
    'Tảng đá',
    'world/kit/rocks.ts',
    built((w) => {
      addRock(w, { size: 1.2 });
    }),
  ],
]);

const BED_CROPS: Readonly<Record<Vegetable, string>> = {
  cabbage: 'bắp cải',
  lettuce: 'xà lách',
  'red-lettuce': 'xà lách tím',
  onion: 'hành lá',
  mustard: 'cải ngọt',
  'morning-glory': 'rau muống',
  pumpkin: 'bí đỏ',
  tomato: 'cà chua',
};
const PLOTS: Readonly<Record<PlotId, string>> = { greens: 'rau', rice: 'lúa', tea: 'chè' };
const STAGES: readonly (readonly [PatchStage, string])[] = [
  ['wild', 'cỏ dại'],
  ['dug', 'mới cuốc'],
  ['sprout', 'mới lên'],
  ['half', 'đang lớn'],
  ['ripe', 'tới kỳ hái'],
];

/** The plots that the player can now plant like everybody else, at every stage. */
const OWN_PLOTS = table(
  'farm',
  PLOT_IDS.flatMap((plot) =>
    STAGES.map(
      ([stage, name]) =>
        [
          `luong-${plot}-${stage}`,
          `Luống ${PLOTS[plot]} của mình: ${name}`,
          'entities/Farm/patchModels.ts',
          shaped(() => {
            const plants = createPatchGeometry(plot, stage);
            const parts = [...(stage === 'wild' ? [] : [createSoilGeometry(plot)]), plants];
            return mergeGeometries(parts.flatMap((part) => part?.deleteAttribute('uv') ?? []));
          }),
        ] as const,
    ),
  ),
  true,
);

const CROP_NAMES: Readonly<Record<string, string>> = {
  spinach: 'rau muống',
  tomato: 'cà chua',
  pumpkin: 'bí đỏ',
};
const BED_STAGES: Readonly<Record<string, string>> = {
  sprout: 'mới lên',
  half: 'đang lớn',
  ripe: 'hái được',
};

export const FARM: readonly StudioAsset[] = [
  ...OWN_PLOTS,
  ...table('farm', [
    ...GARDEN_CROPS.flatMap(({ id }) =>
      CROP_STAGES.map(
        (stage) =>
          [
            `vuon-nha-${id}-${stage}`,
            `Vườn nhà: ${CROP_NAMES[id] ?? id}, ${BED_STAGES[stage] ?? stage}`,
            'entities/Garden/cropModels.ts',
            shaped(() => mergeGeometries([createBedGeometry(), createCropGeometry(id, stage)])),
          ] as const,
      ),
    ),
    ...(Object.entries(BED_CROPS) as [Vegetable, string][]).map(
      ([crop, name]) =>
        [
          `luong-rau-lang-${crop}`,
          `Luống ${name} trong làng`,
          'world/kit/gardenBed.ts',
          built((w) => {
            addGardenBed(w, { length: 4, seed: 2, crop });
          }),
        ] as const,
    ),
    [
      'ruong-ma',
      'Ruộng mạ',
      'world/kit/seedlingBed.ts',
      built((w) => {
        addSeedlingBed(w, { minX: -2, maxX: 2, minZ: -1, maxZ: 1 });
      }),
    ],
    [
      'luong-dua',
      'Luống dưa hấu',
      'world/kit/watermelon.ts',
      built((w) => {
        addMelonRow(w, { length: 5, seed: 2 });
      }),
    ],
    [
      'dong-dua',
      'Đống dưa hấu',
      'world/kit/watermelon.ts',
      built((w) => {
        addMelonHeap(w, AT);
      }),
    ],
    [
      'bu-nhin',
      'Bù nhìn',
      'world/kit/fieldProps.ts',
      built((w) => {
        addScarecrow(w, AT);
      }),
    ],
    [
      'bo-lua',
      'Bó lúa',
      'world/kit/fieldProps.ts',
      built((w) => {
        addSheaves(w, AT);
      }),
    ],
    [
      'cay-rom',
      'Cây rơm',
      'world/kit/farmyard.ts',
      built((w) => {
        addHaystack(w, {});
      }),
    ],
    [
      'chum',
      'Chum nước',
      'world/kit/farmyard.ts',
      built((w) => {
        addClayJar(w, {});
      }),
    ],
    [
      'nong-thoc',
      'Nong phơi thóc',
      'world/kit/farmyard.ts',
      built((w) => {
        addDryingTray(w, { load: 'rice' });
      }),
    ],
    [
      'nong-ot',
      'Nong phơi ớt',
      'world/kit/farmyard.ts',
      built((w) => {
        addDryingTray(w, { load: 'chili' });
      }),
    ],
    [
      'nong-lac',
      'Nong phơi lạc',
      'world/kit/farmyard.ts',
      built((w) => {
        addDryingTray(w, { load: 'peanut' });
      }),
    ],
    [
      'ro-bap-cai',
      'Rổ bắp cải',
      'world/kit/gardenTools.ts',
      built((w) => {
        addHarvestBasket(w, { load: 'cabbage' });
      }),
    ],
    [
      'ro-ca-chua',
      'Rổ cà chua',
      'world/kit/gardenTools.ts',
      built((w) => {
        addHarvestBasket(w, { load: 'tomato' });
      }),
    ],
    [
      'ro-bi',
      'Rổ bí đỏ',
      'world/kit/gardenTools.ts',
      built((w) => {
        addHarvestBasket(w, { load: 'pumpkin' });
      }),
    ],
    [
      'qua-bi',
      'Quả bí đỏ',
      'world/kit/vegetables.ts',
      propped((p) => {
        addPumpkin(p, [0, 0, 0], 0.24);
      }),
    ],
    [
      'qua-dua',
      'Quả dưa hấu',
      'world/kit/watermelon.ts',
      propped((p) => {
        addWatermelon(p, [0, 0.2, 0], 0.2);
      }),
    ],
  ]),
];
