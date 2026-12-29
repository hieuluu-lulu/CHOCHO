import { FACE_LOOKS, type FaceLook } from './faceLooks';
import type { FigureLook } from './figureLooks';
import { PLAYER_COLORS } from './playerColors';

/** What tells the parents of one friend from those of another, and from the player's own. */
interface Traits {
  readonly shirt: string;
  readonly trousers: string;
  readonly hairColor: string;
  readonly hair: FigureLook['hair'];
  readonly skin: readonly [light: string, shade: string];
  readonly sandal: string;
  /** Over her blouse, if she wears one. */
  readonly apron?: string;
  readonly face: Partial<FaceLook>;
}

const LIGHT = ['#F2C7A0', '#DFAC84'] as const;
const WARM = ['#E3AE82', '#CD9468'] as const;
const TANNED = ['#C99263', '#B27C50'] as const;
const DARK = ['#B47E52', '#9C6942'] as const;

/** By whose house it is: that by the gate first, which is a friend's when a friend has the room. */
const MOTHERS: readonly Traits[] = [
  {
    ...{ shirt: '#5B8EC4', trousers: '#2F3444', hair: 'bowl', hairColor: '#2B211E' },
    ...{ skin: LIGHT, sandal: '#C4574E', apron: '#F0D9A8' },
    face: { head: { width: 1.04, height: 0.98 }, marks: ['mole', 'laugh-lines'] },
  },
  {
    ...{ shirt: '#7DA84E', trousers: '#473A2E', hair: 'bun', hairColor: '#1F1A1C' },
    ...{ skin: WARM, sandal: '#3F6FA8' },
    face: { cheeks: 0.16, marks: ['lashes', 'earrings'], mouth: 'lips' },
  },
  {
    ...{ shirt: '#D3A02F', trousers: '#3A3F55', hair: 'bowl', hairColor: '#4C3024' },
    ...{ skin: LIGHT, sandal: '#8A4F86', apron: '#5F8F86' },
    face: { head: { width: 0.94, height: 1.05 }, cheeks: 0.02, marks: ['spectacles'] },
  },
  {
    ...{ shirt: '#9B6DB4', trousers: '#2B2933', hair: 'bun', hairColor: '#5A5552' },
    ...{ skin: TANNED, sandal: '#D08A3C' },
    face: { marks: ['crow-feet', 'laugh-lines', 'earrings'], blush: 0.8 },
  },
  {
    ...{ shirt: '#2F938C', trousers: '#4A3B52', hair: 'bun', hairColor: '#38241C' },
    ...{ skin: LIGHT, sandal: '#E0B23C', apron: '#F4EFE6' },
    face: { cheeks: 0.2, head: { width: 1.07, height: 0.97 }, marks: ['freckles', 'lashes'] },
  },
  {
    ...{ shirt: '#D9869F', trousers: '#39493F', hair: 'bowl', hairColor: '#1E191B' },
    ...{ skin: WARM, sandal: '#4F7F5A' },
    face: { mouth: 'grin', marks: ['mole', 'lashes'] },
  },
  {
    ...{ shirt: '#5866A6', trousers: '#30282A', hair: 'bun', hairColor: '#2A2022' },
    ...{ skin: TANNED, sandal: '#C96A8D', apron: '#E9C46A' },
    face: { head: { width: 0.95, height: 1.04 }, cheeks: 0.04, marks: ['earrings', 'freckles'] },
  },
  {
    ...{ shirt: '#F0E6D2', trousers: '#6A4A35', hair: 'bun', hairColor: '#6B4632' },
    ...{ skin: WARM, sandal: '#2F6F78', apron: '#8FB0C9' },
    face: { cheeks: 0.14, mouth: 'lips', marks: ['laugh-lines', 'mole'] },
  },
];

const FATHERS: readonly Traits[] = [
  {
    ...{ shirt: '#C9BFA4', trousers: '#3B4A5C', hair: 'cropped', hairColor: '#201916' },
    ...{ skin: TANNED, sandal: '#6A4B36' },
    face: { beard: 'brush', marks: ['laugh-lines'] },
  },
  {
    ...{ shirt: '#4F78A8', trousers: '#4A4038', hair: 'receding', hairColor: '#3A3634' },
    ...{ skin: WARM, sandal: '#2F2B2B' },
    face: { head: { width: 1.06, height: 0.98 }, cheeks: 0.12, marks: ['forehead-lines'] },
  },
  {
    ...{ shirt: '#A65A42', trousers: '#2E3338', hair: 'crew', hairColor: '#1C1715' },
    ...{ skin: DARK, sandal: '#7D6A4C' },
    face: { head: { width: 0.92, height: 1.07 }, cheeks: -0.02, marks: ['stubble', 'crow-feet'] },
  },
  {
    ...{ shirt: '#F1EDE2', trousers: '#54606B', hair: 'crew', hairColor: '#8C8A86' },
    ...{ skin: LIGHT, sandal: '#4A3A30' },
    face: { marks: ['spectacles', 'forehead-lines'], mouth: 'smile' },
  },
  {
    ...{ shirt: '#6E8E4C', trousers: '#3A352F', hair: 'cropped', hairColor: '#2B1F1A' },
    ...{ skin: DARK, sandal: '#8E3F35' },
    face: { head: { width: 1.08, height: 0.99 }, cheeks: 0.1, beard: 'brush', marks: ['mole'] },
  },
  {
    ...{ shirt: '#8A6FA0', trousers: '#33404A', hair: 'receding', hairColor: '#6E6B69' },
    ...{ skin: TANNED, sandal: '#5C4A3A' },
    face: { mouth: 'gapped', marks: ['laugh-lines', 'crow-feet'] },
  },
  {
    ...{ shirt: '#D9B25A', trousers: '#46372E', hair: 'crew', hairColor: '#241B18' },
    ...{ skin: WARM, sandal: '#365E6E' },
    face: { ears: 1.4, mouth: 'smirk', marks: ['stubble', 'mole'] },
  },
  {
    ...{ shirt: '#3F7F78', trousers: '#5A5247', hair: 'cropped', hairColor: '#1F1A1C' },
    ...{ skin: LIGHT, sandal: '#7B3F4F' },
    face: { head: { width: 0.95, height: 1.03 }, marks: ['spectacles', 'stubble'] },
  },
];

function lookOf(base: 'mother' | 'father', scale: number, traits: Traits): FigureLook {
  const { shirt, trousers, hairColor, hair, skin, sandal, apron = null, face } = traits;
  return {
    ...{ scale, headScale: 0.82, hat: 'none', hair, apron, trousers: true },
    face: { ...FACE_LOOKS[base], ...face },
    colors: {
      ...PLAYER_COLORS,
      ...{ skin: skin[0], skinShade: skin[1], hair: hairColor },
      ...{ shirt, shorts: trousers, trim: '#FBF4E6', sandal },
    },
  };
}

/** The parents of whoever lives in one of the houses, by its place among them. */
export interface HostLooks {
  readonly mother: FigureLook;
  readonly father: FigureLook;
}

export const HOST_LOOKS: readonly HostLooks[] = MOTHERS.flatMap((mother, index) => {
  const father = FATHERS[index];
  // No two of them are of the same height.
  const [her, his] = [1.16 + ((index * 3) % 5) * 0.015, 1.22 + ((index * 2) % 5) * 0.018];
  return father
    ? [{ mother: lookOf('mother', her, mother), father: lookOf('father', his, father) }]
    : [];
});
