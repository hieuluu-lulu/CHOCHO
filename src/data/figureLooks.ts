import { PLAYER_COLORS } from './playerColors';

/** The colours of a person. Clothes can be dyed by an outfit; the rest is the person's own. */
export interface FigureColors {
  readonly skin: string;
  readonly skinShade: string;
  readonly blush: string;
  readonly hair: string;
  readonly eye: string;
  readonly mouth: string;
  readonly tongue: string;
  readonly shirt: string;
  /** Shorts, a skirt, or trousers. */
  readonly shorts: string;
  /** Shirt trim; also teeth and catchlights. */
  readonly trim: string;
  readonly sandal: string;
  readonly straw: string;
  readonly strawShade: string;
  readonly contour: string;
}

/** What a person looks like. Shapes are built from this in `game/entities/Figure/figureModel.ts`. */
export interface FigureLook {
  /** Overall size; 1 is a child of the village. */
  readonly scale: number;
  /** Size of the head against the body. Grown-ups carry a smaller one. */
  readonly headScale: number;
  readonly hat: 'leaf' | 'none';
  /** `bowl`: a bowl cut. `cropped`: short, with a tuft that will not lie down. `pigtails`: two bunches. */
  readonly hair: 'bowl' | 'cropped' | 'pigtails';
  /** A big 10 on the back of the shirt. */
  readonly number: boolean;
  readonly moustache: boolean;
  /** Colour of an apron worn over the shirt; null for none. */
  readonly apron: string | null;
  /** Long trousers instead of shorts. */
  readonly trousers: boolean;
  readonly colors: FigureColors;
}

const CHILD = {
  scale: 1,
  headScale: 1,
  number: false,
  moustache: false,
  apron: null,
  trousers: false,
} as const;

export const FIGURE_LOOKS = {
  /** The player: bowl cut under a leaf hat, football shirt number 10. */
  player: { ...CHILD, hat: 'leaf', hair: 'bowl', number: true, colors: PLAYER_COLORS },
  /** Tí: all energy. Cropped hair with a tuft, an orange shirt, green shorts. */
  ti: {
    ...CHILD,
    scale: 1.04,
    hat: 'none',
    hair: 'cropped',
    colors: {
      ...PLAYER_COLORS,
      skin: '#E9B184',
      skinShade: '#D79A6E',
      hair: '#241B18',
      shirt: '#E8662A',
      shorts: '#4C6B3C',
      sandal: '#3F7FB5',
    },
  },
  /** Na: the one with the plan. Two bunches tied with red, a yellow blouse, a teal skirt. */
  na: {
    ...CHILD,
    scale: 0.98,
    hat: 'none',
    hair: 'pigtails',
    colors: {
      ...PLAYER_COLORS,
      skin: '#F4C7A1',
      skinShade: '#E6AC86',
      hair: '#2E2320',
      shirt: '#F2C230',
      shorts: '#2F7F78',
      trim: '#FFFDF5',
      sandal: '#D9478A',
    },
  },
  /** Bác Tư: the shopkeeper. Grey hair, a moustache, a white shirt under a shop apron. */
  bacTu: {
    scale: 1.24,
    headScale: 0.82,
    hat: 'none',
    hair: 'cropped',
    number: false,
    moustache: true,
    apron: '#2F6F68',
    trousers: true,
    colors: {
      ...PLAYER_COLORS,
      skin: '#DDA57A',
      skinShade: '#C98E62',
      blush: '#D98C74',
      hair: '#9A9A96',
      shirt: '#F4EFE6',
      shorts: '#6B5340',
      sandal: '#5A3A2A',
    },
  },
} as const satisfies Record<string, FigureLook>;

export type FigureLookId = keyof typeof FIGURE_LOOKS;
