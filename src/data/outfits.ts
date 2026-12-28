import type { MissionId } from './missions';
import { PLAYER_COLORS } from './playerColors';

/** The parts of the player's clothes that an outfit colours. */
export interface OutfitColors {
  readonly shirt: string;
  readonly shorts: string;
  readonly sandal: string;
  readonly straw: string;
  readonly strawShade: string;
}

export interface OutfitDefinition {
  /** Written into saves: never rename. */
  readonly id: string;
  /** The mission that unlocks it; without one it is there from the start. */
  readonly mission?: MissionId;
  readonly colors: OutfitColors;
}

const { shirt, shorts, sandal, straw, strawShade } = PLAYER_COLORS;

/** Cosmetics only: nothing here changes how the player moves or scores. */
export const OUTFITS = [
  { id: 'football', colors: { shirt, shorts, sandal, straw, strawShade } },
  {
    id: 'festival',
    mission: 'look-around',
    colors: { shirt: '#D0402F', shorts: '#7E2A24', sandal: '#E9B949', straw, strawShade },
  },
  {
    id: 'lotus',
    mission: 'keepsakes',
    colors: {
      shirt: '#E98BA8',
      shorts: '#4C7F52',
      sandal: '#F6D9E0',
      straw: '#7DB56A',
      strawShade: '#4F8746',
    },
  },
  {
    id: 'harvest',
    mission: 'follow-muc',
    colors: { shirt: '#E3B03F', shorts: '#7A5A35', sandal: '#8E4635', straw, strawShade },
  },
  {
    id: 'moonlight',
    mission: 'collector',
    colors: {
      shirt: '#5A4FA3',
      shorts: '#2C2A54',
      sandal: '#C9D3E6',
      straw: '#F3E6A8',
      strawShade: '#8C82C9',
    },
  },
  {
    id: 'evening',
    mission: 'story-ending',
    colors: {
      shirt: '#F08A4B',
      shorts: '#5B3A63',
      sandal: '#F7C948',
      straw: '#F6C27A',
      strawShade: '#C97B4A',
    },
  },
  {
    id: 'best-friend',
    mission: 'best-friend',
    colors: {
      shirt: '#2E8F86',
      shorts: '#F3E3C0',
      sandal: '#D0402F',
      straw: '#FFF3D0',
      strawShade: '#E2A93B',
    },
  },
  {
    id: 'lantern-night',
    mission: 'story-festival',
    colors: {
      shirt: '#23395B',
      shorts: '#E76F51',
      sandal: '#F4D58D',
      straw: '#E9C46A',
      strawShade: '#B5573C',
    },
  },
  {
    id: 'new-year',
    mission: 'new-year',
    colors: {
      shirt: '#D5202A',
      shorts: '#F6C343',
      sandal: '#8E1414',
      straw: '#F6C343',
      strawShade: '#D5202A',
    },
  },
  {
    id: 'old-days',
    mission: 'old-list-long',
    colors: {
      shirt: '#6B4A35',
      shorts: '#2B2B2F',
      sandal: '#C9B79C',
      straw: '#D8C08A',
      strawShade: '#7A5C3A',
    },
  },
] as const satisfies readonly OutfitDefinition[];

export type OutfitId = (typeof OUTFITS)[number]['id'];
export const DEFAULT_OUTFIT: OutfitId = 'football';
