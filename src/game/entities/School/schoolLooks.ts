import { createFolkLook, type FolkLook } from '../../../data/folk';
import { SCHOOL } from '../../../data/school';
import { tube } from '../../world/kit/shapes';
import { limb, type FigurePart } from '../Figure/figureModel';
import { HAND_DROP } from '../Player/playerRig';

const CREAM = '#F4E3C1';
/**
 * What they wear at home in the summer, in the order in which they sit: no two beside each other in
 * the same colour. There is no uniform for a summer class.
 */
const CLOTHES = [
  ['#F2B632', '#3E5C8A'],
  ['#4FA3C7', '#6B4A3A'],
  ['#E9705A', '#2F4A5C'],
  ['#7DB65A', '#574A6E'],
  [CREAM, '#A8483C'],
  ['#D9679A', '#3A4F6B'],
  ['#5C7FC0', '#8A6A3E'],
  ['#F08A3C', '#3F5B4A'],
  ['#8E6BB5', '#2F3F55'],
  ['#3FA796', '#7A4A35'],
  ['#C94F4F', '#4A5A78'],
] as const;

/** One of the pupils: in shorts, in a shirt or a vest of their own, and in a good mood. */
export function pupilLook(seed: number, index: number): FolkLook {
  const look = createFolkLook({ seed, task: 'play', child: true, hat: 'none' });
  const [top, legs] = CLOTHES[index % CLOTHES.length] ?? CLOTHES[0];
  const { brows, mouth } = look.face;
  const face = {
    ...look.face,
    brows: brows === 'slanted' || brows === 'thick' ? ('raised' as const) : brows,
    mouth: mouth === 'open' ? ('grin' as const) : mouth,
  };
  // A dark strip down the front would pass for a tie.
  const trim = top === CREAM ? '#D9B98A' : '#F8F5EC';
  return { ...look, face, rolled: true, colors: { ...look.colors, top, legs, trim } };
}

/** Cô giáo in a violet áo dài, with her hair down. */
export function teacherLook(): FolkLook {
  const look = createFolkLook({ seed: SCHOOL.teacher, task: 'chat', hat: 'none' });
  return {
    ...look,
    ...{ scale: 1.2, headScale: 0.84, build: 0.94, hair: 'long', top: 'tunic', rolled: false },
    face: {
      ...look.face,
      ...{ eyes: 'round', brows: 'thin', mouth: 'smile', beard: 'none', glasses: true },
      ...{ blush: true, mole: 0 },
    },
    colors: { ...look.colors, hair: '#2A211E', top: '#9C7CC6', trim: '#F6EEDC', legs: '#FBF8EE' },
  };
}

/** Bác bảo vệ: grey hair under a cap, and a shirt that has been washed often. */
export function keeperLook(): FolkLook {
  const look = createFolkLook({ seed: SCHOOL.keeper, task: 'chat', old: true, hat: 'cap' });
  return {
    ...look,
    ...{ hair: 'short', top: 'shirt', rolled: false },
    face: { ...look.face, beard: 'moustache', mouth: 'smile', glasses: false },
    colors: {
      ...look.colors,
      ...{ hair: '#B9B5AD', top: '#7E9BB0', trim: '#F0EBDD', legs: '#4A4F5E', hat: '#3F5F86' },
    },
  };
}

/** The drumstick, in his right hand: a stout one, with a head of cloth. */
export const drumstick = (): FigurePart[] =>
  limb('right-forearm', [
    {
      geometry: tube([0, -HAND_DROP, 0.12], [0, -HAND_DROP - 0.03, -0.4], 0.017, 6, 0.02),
      color: '#B98A4E',
    },
    {
      geometry: tube([0, -HAND_DROP - 0.028, -0.36], [0, -HAND_DROP - 0.034, -0.48], 0.042, 7),
      color: '#EFE3C8',
    },
  ]);
