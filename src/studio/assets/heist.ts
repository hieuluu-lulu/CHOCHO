import { Group } from 'three';
import { HEIST_KIDS, HEIST_VICTIMS } from '../../data/heist';
import { HEIST_KID_LOOKS, HEIST_VICTIM_LOOKS } from '../../data/heistFolk';
import {
  createDriedFish,
  createFishBones,
  createRod,
  createStick,
} from '../../game/entities/Heist/fishShapes';
import { HeistBasket } from '../../game/entities/Heist/HeistBasket';
import { createSandal } from '../../game/entities/Heist/sandalPairs';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { disposeObject3D } from '../../utils/disposeObject3D';
import { heistPerson } from '../stage/heist';
import { AT, shaped, table, type StudioAsset } from './asset';

/** Lấy lại dép: the sandals, pair by pair, what lures the dogs, and who is there. */

const SANDALS = 'entities/Heist/sandalPairs.ts';
const FISH = 'entities/Heist/fishShapes.ts';
/** So far apart the two of a pair stand, from the middle, and a rod is held above the ground. */
const APART = 0.1;
const HELD = 0.18;

/** By their order in the game; the ids stay what they are. */
const PAIR_NAMES = [
  ['to-ong-nau', 'Dép tổ ong nâu'],
  ['lao-xanh', 'Dép lào quai xanh'],
  ['nhua-trang', 'Dép nhựa trắng của mệ Nậy'],
  ['con-nit', 'Dép con nít có bông hoa'],
  ['lao-xanh-la', 'Dép lào xanh lá'],
  ['guoc-do', 'Guốc đỏ của o Lụa'],
  ['to-ong-trang', 'Dép tổ ong trắng'],
  ['lao-bi-gam', 'Dép lào bị gặm quai'],
  ['nhua-nau', 'Dép nhựa nâu'],
  ['to-ong-xanh', 'Dép tổ ong xanh'],
  ['guoc-moc', 'Guốc mộc'],
  ['dep-rau', 'Dép râu của dượng Thể'],
] as const;

const pairOnStage = (pair: number): StudioAsset['make'] =>
  shaped(() => {
    const both = ([-1, 1] as const).map((side) =>
      createSandal(pair, side).translate(side * APART, 0, 0),
    );
    const merged = mergeGeometries(both);
    for (const one of both) one.dispose();
    return merged;
  });

export const HEIST_THINGS: readonly StudioAsset[] = table(
  'items',
  [
    ...PAIR_NAMES.map(
      ([id, name], pair) => [`doi-dep-${id}`, name, SANDALS, pairOnStage(pair)] as const,
    ),
    [
      'thung-dep',
      'Thúng đựng dép',
      'entities/Heist/HeistBasket.ts',
      ({ tones }) => {
        const basket = new HeistBasket(AT, 0, tones);
        const object = new Group();
        object.add(basket.object);
        return {
          object,
          dispose() {
            disposeObject3D(object);
          },
        };
      },
    ],
    ['can-nhu-ca', 'Cần tre nhử cá', FISH, shaped(() => createRod().translate(0, HELD, 0))],
    ['ca-kho', 'Con cá khô', FISH, shaped(() => createDriedFish().translate(0, 0.4, 0))],
    [
      'xuong-ca',
      'Xương cá tụi chó chừa lại',
      FISH,
      shaped(() => createFishBones().translate(0, 0.4, 0)),
    ],
    ['gay-duong-the', 'Gậy chống của dượng Thể', FISH, shaped(() => createStick(0.98))],
  ],
  true,
);

const FOLK = [
  ...HEIST_KIDS.map(({ name }, index) => ({ name, look: HEIST_KID_LOOKS[index] })),
  ...HEIST_VICTIMS.map(({ name }, index) => ({ name, look: HEIST_VICTIM_LOOKS[index] })),
];
const FOLK_IDS = ['cu-li', 'be-rom', 'me-nay', 'o-lua', 'duong-the'] as const;

/** The two children who help, and those who wait. */
export const HEIST_PEOPLE: readonly StudioAsset[] = table(
  'crowd',
  FOLK_IDS.flatMap((id, index) => {
    const { name, look } = FOLK[index] ?? {};
    if (name === undefined || look === undefined) return [];
    return [[`dan-${id}`, name, 'data/heistFolk.ts', (kit) => heistPerson(kit, look)] as const];
  }),
  true,
);
