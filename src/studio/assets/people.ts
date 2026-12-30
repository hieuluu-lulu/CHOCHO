import type { AnimalKind } from '../../data/animals';
import { DOG_PROFILES, type DogId } from '../../data/dogs';
import type { FigureLookId } from '../../data/figureLooks';
import type { FolkPlacement } from '../../data/folk';
import { HOST_LOOKS } from '../../data/hostLooks';
import { OUTFITS } from '../../data/outfits';
import { PUPPY_COATS, PUPPY_STAGES, type PuppyCoat } from '../../data/puppy';
import { CAT_COATS } from '../../game/entities/Fauna/catCoats';
import { COATS } from '../../game/entities/Fauna/faunaModels';
import { viProgress } from '../../ui/strings/viProgress';
import { animalModel, dogModel, playerModel, puppyModel, villagerModel } from '../stage/actors';
import type { Kit } from '../stage/kit';
import { table, type StudioAsset } from './asset';

export const FIGURE_NAMES: Readonly<Record<FigureLookId, string>> = {
  player: 'Nhân vật chính',
  ti: 'Tí',
  na: 'Na',
  bacTu: 'Bác Tư',
  coHanh: 'Cô Hạnh',
  chuBay: 'Chú Bảy',
  baSau: 'Bà Sáu',
  ongLai: 'Ông lái đò',
  mother: 'Mẹ',
  father: 'Ba',
  teo: 'Tèo',
  bom: 'Bờm',
  no: 'Nở',
};
const figures = Object.keys(FIGURE_NAMES) as FigureLookId[];

export const PEOPLE: readonly StudioAsset[] = table('people', [
  ...figures.map(
    (id) =>
      [
        `nguoi-${id}`,
        FIGURE_NAMES[id],
        'data/figureLooks.ts',
        (kit: Kit) => playerModel(kit, id, {}),
      ] as const,
  ),
  ...OUTFITS.slice(1).map(
    ({ id }) =>
      [
        `ao-${id}`,
        `Bộ đồ: ${viProgress.outfits[id]}`,
        'data/outfits.ts',
        (kit: Kit) => playerModel(kit, `outfit:${id}`, {}),
      ] as const,
  ),
  ...HOST_LOOKS.flatMap((_, house) =>
    (['mother', 'father'] as const).map(
      (who) =>
        [
          `ban-${who === 'mother' ? 'me' : 'ba'}-${String(house)}`,
          `${who === 'mother' ? 'Mẹ' : 'Ba'} của bạn, ${house === 0 ? 'nhà cạnh cổng' : `nhà số ${String(house)}`}`,
          'data/hostLooks.ts',
          (kit: Kit) => playerModel(kit, `host:${who}:${String(house)}`, {}),
        ] as const,
    ),
  ),
]);

type Villager = readonly [
  id: string,
  name: string,
  seed: number,
  at: Partial<FolkPlacement> & Pick<FolkPlacement, 'task'>,
];

const VILLAGERS: readonly Villager[] = [
  ['nong-dan-1', 'Người cấy lúa', 3, { task: 'plant' }],
  ['nong-dan-2', 'Người gặt lúa', 8, { task: 'reap' }],
  ['hai-che', 'Người hái chè', 12, { task: 'pick' }],
  ['tuoi-rau', 'Người tưới rau', 17, { task: 'water' }],
  ['ganh-hang', 'Người gánh hàng', 21, { task: 'carry' }],
  ['cao-muoi', 'Diêm dân', 26, { task: 'rake' }],
  ['ban-hang', 'Người bán hàng', 31, { task: 'sell' }],
  ['quet-san', 'Người quét sân', 35, { task: 'sweep' }],
  ['cu-gia', 'Cụ già', 41, { task: 'stroll', old: true }],
  ['tre-con', 'Trẻ con trong xóm', 44, { task: 'play', child: true }],
  ['tre-con-2', 'Bé đội nón', 52, { task: 'stroll', child: true, hat: 'leaf' }],
  ['nha-su', 'Sư thầy', 57, { task: 'stroll', robe: 'monk' }],
  ['chu-tieu', 'Chú tiểu', 61, { task: 'sweep', robe: 'monk', child: true }],
  ['phat-tu', 'Người đi lễ', 66, { task: 'stroll', robe: 'lay' }],
];

export const CROWD: readonly StudioAsset[] = table(
  'crowd',
  VILLAGERS.map(
    ([id, name, seed, at]) =>
      [
        `dan-${id}`,
        name,
        'entities/Folk/folkModel.ts',
        (kit: Kit) => villagerModel(kit, seed, { at }),
      ] as const,
  ),
);

export const DOG_IDS = Object.keys(DOG_PROFILES) as DogId[];
export const PUPPY_COAT_NAMES: Readonly<Record<PuppyCoat, string>> = {
  golden: 'cún vàng',
  inky: 'cún mực',
  patched: 'cún đốm',
  brown: 'cún nâu',
};

export const DOGS: readonly StudioAsset[] = table('dogs', [
  ...DOG_IDS.map(
    (id) =>
      [
        `cho-${id}`,
        DOG_PROFILES[id].displayName,
        'data/dogLooks.ts',
        (kit: Kit) => dogModel(kit, id, () => ({ state: 'IDLE' })),
      ] as const,
  ),
  ...PUPPY_COATS.flatMap((coat) =>
    PUPPY_STAGES.map(
      ({ days }, stage) =>
        [
          `cun-${coat}-${String(stage)}`,
          `Nuôi ${PUPPY_COAT_NAMES[coat]}, ${days === 0 ? 'mới đem về' : `sau ${String(days)} ngày`}`,
          'data/puppy.ts',
          (kit: Kit) => puppyModel(kit, { coat, stage, name: 'khoai' }, 'rests'),
        ] as const,
    ),
  ),
]);

export const ANIMAL_NAMES: Readonly<Record<AnimalKind, string>> = {
  buffalo: 'Trâu',
  cow: 'Bò',
  chicken: 'Gà',
  duck: 'Vịt',
  egret: 'Cò',
  cat: 'Mèo',
};
const kinds = Object.keys(ANIMAL_NAMES) as AnimalKind[];

export const ANIMALS: readonly StudioAsset[] = table(
  'animals',
  kinds.flatMap((kind) => {
    const coats = kind === 'cat' ? CAT_COATS.length : new Set(COATS[kind]).size;
    return Array.from(
      { length: coats },
      (_, coat) =>
        [
          `thu-${kind}-${String(coat)}`,
          coats > 1 ? `${ANIMAL_NAMES[kind]}, màu lông ${String(coat + 1)}` : ANIMAL_NAMES[kind],
          'entities/Fauna/faunaModels.ts',
          () => animalModel(kind, coat, () => undefined),
        ] as const,
    );
  }),
);
