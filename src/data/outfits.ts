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
] as const satisfies readonly OutfitDefinition[];

export type OutfitId = (typeof OUTFITS)[number]['id'];
export const DEFAULT_OUTFIT: OutfitId = 'football';
