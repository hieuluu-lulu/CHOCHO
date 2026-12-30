import { createFolkLook, type FolkLook } from './folk';
import { HEIST_KIDS, HEIST_VICTIMS } from './heist';
import { PLAYER_COLORS } from './playerColors';

/** What they look like who help with lấy lại dép, and those who wait for their sandals. */

const [cuLi, beRom] = HEIST_KIDS;
const [meNay, oLua, duongThe] = HEIST_VICTIMS;

function lookOf(
  look: FolkLook,
  {
    face,
    colors,
    ...rest
  }: Omit<Partial<FolkLook>, 'face' | 'colors'> & {
    readonly face?: Partial<FolkLook['face']>;
    readonly colors?: Partial<FolkLook['colors']>;
  },
): FolkLook {
  return {
    ...look,
    ...rest,
    face: { ...look.face, ...face },
    colors: { ...look.colors, ...colors },
  };
}

/** Cu Lì, who climbs on everything, and bé Rơm, whose hair is as light as straw from the sun. */
export const HEIST_KID_LOOKS: readonly FolkLook[] = [
  lookOf(createFolkLook({ seed: cuLi.seed, task: 'play', child: true }), {
    ...{ hair: 'short', hat: 'none', top: 'vest', rolled: true, scale: 0.96 },
    face: { eyes: 'round', brows: 'thick', mouth: 'grin', glasses: false, blush: true, mole: 1 },
    colors: { skin: PLAYER_COLORS.skin, top: '#F0B429', trim: '#C2452D', legs: '#2F5D8C' },
  }),
  lookOf(createFolkLook({ seed: beRom.seed, task: 'play', child: true }), {
    ...{ hair: 'pigtails', hat: 'none', top: 'shirt', rolled: true, scale: 0.9 },
    face: { eyes: 'wide', brows: 'thin', mouth: 'smile', glasses: false, blush: true, mole: 0 },
    colors: {
      ...{ skin: PLAYER_COLORS.skin, hair: '#A9783C' },
      ...{ top: '#E46A5E', trim: '#FFF3D6', legs: '#4E7B4A' },
    },
  }),
];

/** Mệ Nậy, o Lụa and dượng Thể: with their trouser legs up, for everybody to see that foot. */
export const HEIST_VICTIM_LOOKS: readonly FolkLook[] = [
  lookOf(createFolkLook({ seed: meNay.seed, task: 'chat', old: true, hat: 'none' }), {
    ...{ hair: 'bun', hat: 'none', top: 'blouse', rolled: true, scale: 1.08, build: 1.04 },
    face: {
      ...{ eyes: 'smiling', brows: 'thin', mouth: 'small', beard: 'none' },
      ...{ glasses: true, blush: true, mole: 0 },
    },
    colors: { hair: '#E4E0D8', top: '#5C7F9C', trim: '#F1E8D2', legs: '#2B2A33' },
  }),
  lookOf(createFolkLook({ seed: oLua.seed, task: 'chat', hat: 'none' }), {
    ...{ hair: 'long', hat: 'none', top: 'blouse', rolled: true, scale: 1.17, build: 0.92 },
    face: {
      ...{ eyes: 'round', brows: 'thin', mouth: 'smile', beard: 'none' },
      ...{ glasses: false, blush: true, mole: -1 },
    },
    colors: { skin: '#F2BE94', hair: '#1F1A19', top: '#E58FA6', trim: '#FFF4E4', legs: '#3B2A3E' },
  }),
  lookOf(createFolkLook({ seed: duongThe.seed, task: 'chat', hat: 'none' }), {
    ...{ hair: 'short', hat: 'cap', top: 'shirt', rolled: true, scale: 1.24, build: 1.2 },
    face: {
      ...{ eyes: 'narrow', brows: 'thick', mouth: 'open', beard: 'moustache' },
      ...{ glasses: false, blush: false, mole: 0 },
    },
    colors: {
      ...{ skin: '#C98658', hair: '#2A211E', hat: '#3F7F5A' },
      ...{ top: '#D8C08A', trim: '#6B4B2A', legs: '#4A3B33' },
    },
  }),
];
