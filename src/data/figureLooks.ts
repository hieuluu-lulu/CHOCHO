import { FACE_LOOKS, type FaceLook } from './faceLooks';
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
  /**
   * `bowl`: a bowl cut. `cropped`: short, with a tuft that will not lie down. `pigtails`: two
   * bunches. `bun`: combed back into a knot. `crew`: short all over. `receding`: what is left of it.
   */
  readonly hair: 'bowl' | 'cropped' | 'pigtails' | 'bun' | 'crew' | 'receding';
  readonly face: FaceLook;
  /** Their eyes are shut. */
  readonly asleep?: boolean;
  /** Colour of an apron worn over the shirt; null for none. */
  readonly apron: string | null;
  /** Long trousers instead of shorts. */
  readonly trousers: boolean;
  readonly colors: FigureColors;
}

const CHILD = {
  scale: 1,
  headScale: 1,
  apron: null,
  trousers: false,
} as const;

const GROWN_UP = {
  scale: 1.22,
  headScale: 0.82,
  hat: 'none',
  apron: null,
  trousers: true,
} as const;

export const FIGURE_LOOKS = {
  /** The player: bowl cut under a leaf hat, football shirt. */
  player: {
    ...CHILD,
    hat: 'leaf',
    hair: 'bowl',
    face: FACE_LOOKS.player,
    colors: PLAYER_COLORS,
  },
  /** Tí: all energy. Cropped hair with a tuft, an orange shirt, green shorts. */
  ti: {
    ...CHILD,
    scale: 1.04,
    hat: 'none',
    hair: 'cropped',
    face: FACE_LOOKS.ti,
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
    face: FACE_LOOKS.na,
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
    hair: 'receding',
    face: FACE_LOOKS.bacTu,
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
  /** Cô Hạnh: keeps the yard of the communal house. A knot of dark hair, a plum blouse. */
  coHanh: {
    ...GROWN_UP,
    scale: 1.18,
    hair: 'bun',
    face: FACE_LOOKS.coHanh,
    colors: {
      ...PLAYER_COLORS,
      skin: '#F0C09A',
      skinShade: '#DDA680',
      hair: '#2A2022',
      shirt: '#8E4A86',
      shorts: '#2E2A3A',
      trim: '#F3D9EC',
      sandal: '#B9566B',
    },
  },
  /** Chú Bảy: mends bicycles. Short dark hair, a blue work shirt and an apron black with oil. */
  chuBay: {
    ...GROWN_UP,
    scale: 1.27,
    hair: 'crew',
    face: FACE_LOOKS.chuBay,
    apron: '#3B3F46',
    colors: {
      ...PLAYER_COLORS,
      skin: '#C98F62',
      skinShade: '#B47A4F',
      blush: '#C97A62',
      hair: '#1F1B1A',
      shirt: '#4C82B8',
      shorts: '#4A4238',
      trim: '#E8EEF4',
      sandal: '#2F2B28',
    },
  },
  /** Bà Sáu: sells fruit and fried cakes at the market. Grey under a leaf hat, a brown blouse. */
  baSau: {
    ...GROWN_UP,
    scale: 1.1,
    hat: 'leaf',
    hair: 'bun',
    face: FACE_LOOKS.baSau,
    colors: {
      ...PLAYER_COLORS,
      skin: '#DDA880',
      skinShade: '#C78F68',
      hair: '#B9B4AE',
      shirt: '#9A5B3A',
      shorts: '#2F2A2A',
      trim: '#F0DFC4',
      sandal: '#7A4A35',
    },
  },
  /** Ông Lái: the ferryman. White moustache under a leaf hat, a faded indigo shirt. */
  ongLai: {
    ...GROWN_UP,
    scale: 1.2,
    hat: 'leaf',
    hair: 'cropped',
    face: FACE_LOOKS.ongLai,
    colors: {
      ...PLAYER_COLORS,
      skin: '#B97F55',
      skinShade: '#A36C45',
      blush: '#B9705A',
      hair: '#E4E1DA',
      shirt: '#5C6F86',
      shorts: '#6A5A48',
      trim: '#D9DFE6',
      sandal: '#4A3A30',
    },
  },
  /** Mẹ: the player's mother. A knot of brown hair, a coral blouse, and an apron from the kitchen. */
  mother: {
    ...GROWN_UP,
    scale: 1.2,
    hair: 'bun',
    face: FACE_LOOKS.mother,
    apron: '#F6E7C6',
    colors: {
      ...PLAYER_COLORS,
      skin: '#EDBB90',
      skinShade: '#D9A176',
      hair: '#4A2E22',
      shirt: '#E07F6C',
      shorts: '#4A3550',
      trim: '#FFF3DE',
      sandal: '#3E8E8A',
    },
  },
  /** Ba: the player's father. A leaf hat, a shirt that the sun has bleached, sleeves for work. */
  father: {
    ...GROWN_UP,
    scale: 1.26,
    hat: 'leaf',
    hair: 'crew',
    face: FACE_LOOKS.father,
    colors: {
      ...PLAYER_COLORS,
      skin: '#C48A5C',
      skinShade: '#AE764A',
      hair: '#221A17',
      shirt: '#7FA08A',
      shorts: '#3C4150',
      trim: '#E9E6D6',
      sandal: '#5A4636',
    },
  },
  /** Tèo: plays up front against the player. A red shirt, white shorts, hair cut at home. */
  teo: {
    ...CHILD,
    scale: 1.05,
    hat: 'none',
    hair: 'crew',
    face: FACE_LOOKS.teo,
    colors: {
      ...PLAYER_COLORS,
      skin: '#D79B6C',
      skinShade: '#C28657',
      hair: '#1E1816',
      shirt: '#C93A32',
      shorts: '#F1ECE0',
      trim: '#FFE9A8',
      sandal: '#4A6FA0',
    },
  },
  /** Bờm: in Tèo's goal. A yellow shirt that can be seen from the road, and a tuft of hair. */
  bom: {
    ...CHILD,
    scale: 1.08,
    hat: 'none',
    hair: 'cropped',
    face: FACE_LOOKS.bom,
    colors: {
      ...PLAYER_COLORS,
      skin: '#EDB98C',
      skinShade: '#DBA274',
      hair: '#3A2A20',
      shirt: '#F2C52F',
      shorts: '#3A3F4B',
      trim: '#2F6F68',
      sandal: '#8A4C9B',
    },
  },
  /** Nô: in the goal behind the player, in the same blue. A bowl cut like a coconut shell. */
  no: {
    ...CHILD,
    scale: 0.96,
    hat: 'none',
    hair: 'bowl',
    face: FACE_LOOKS.no,
    colors: {
      ...PLAYER_COLORS,
      skin: '#F0C49C',
      skinShade: '#DFAC83',
      hair: '#17120F',
      shirt: '#3FA0C9',
      shorts: '#22304F',
      trim: '#FFFFFF',
      sandal: '#C8402F',
    },
  },
} as const satisfies Record<string, FigureLook>;

export type FigureLookId = keyof typeof FIGURE_LOOKS;
