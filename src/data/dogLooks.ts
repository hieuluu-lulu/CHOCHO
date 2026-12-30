/** Appearance of a dog. Shapes are built from this in `game/entities/Dog/dogModel.ts`. */
export interface DogLook {
  /** Overall size; 1 is a medium dog, about half a meter at the shoulder. */
  readonly scale: number;
  /** Size of the head against the body. Small dogs carry a bigger head. */
  readonly headScale: number;
  readonly ears: 'pricked' | 'floppy';
  readonly tail: 'curled' | 'stub';
  /** Length of the snout, how stout the trunk is, and how bushy the tail; 1 is a village dog. */
  readonly snout: number;
  readonly girth: number;
  readonly fluff: number;
  /** How much of its rump goes along when it wags its tail, in radians; none if left out. */
  readonly wiggle?: number;
  /** Tan dots above the eyes, the "four-eyed" village dog (chó bốn mắt). */
  readonly browDots: boolean;
  /** Colour of the patches on back, flanks and over one eye, for a spotted dog. */
  readonly patches?: string;
  /**
   * What is painted on its coat hair by hair: the stripes of a tiger, or a piebald's saddle and
   * mask with a blaze between the eyes.
   */
  readonly markings?: { readonly kind: 'brindle' | 'pied'; readonly color: string };
  /** An old story: somebody has bitten a piece out of its left ear. */
  readonly notch?: boolean;
  readonly colors: {
    readonly coat: string;
    readonly belly: string;
    readonly muzzle: string;
    readonly paws: string;
    readonly brow: string;
    readonly nose: string;
    /** The pupil, and the colour round it. */
    readonly eye: string;
    readonly iris: string;
    readonly tongue: string;
    readonly collar: string;
    readonly tag: string;
    readonly contour: string;
  };
}

/**
 * Coats are darker and more saturated than the limewashed walls and the paving, so a dog reads at
 * gameplay distance; the collars pick up accents of the world palette.
 */
export const DOG_LOOKS = {
  /** Ginger village dog with pricked ears and a tail curled over its back. */
  ginger: {
    scale: 1,
    headScale: 1,
    ears: 'pricked',
    tail: 'curled',
    snout: 1,
    girth: 1,
    fluff: 1,
    browDots: false,
    colors: {
      coat: '#C4762E',
      belly: '#F3E3C0',
      muzzle: '#F3E3C0',
      paws: '#F3E3C0',
      brow: '#C4762E',
      nose: '#2A1B16',
      eye: '#2A1B16',
      iris: '#7A4A22',
      tongue: '#E8857A',
      collar: '#C8402F',
      tag: '#E0B050',
      contour: '#4A2C1A',
    },
  },
  /** Small black dog with white socks, floppy ears and tan brow dots. */
  inky: {
    scale: 0.74,
    headScale: 1.12,
    ears: 'floppy',
    tail: 'stub',
    snout: 0.86,
    girth: 1.02,
    fluff: 1,
    browDots: true,
    colors: {
      coat: '#34303A',
      belly: '#F4EFE6',
      muzzle: '#F4EFE6',
      paws: '#F4EFE6',
      brow: '#C98A3C',
      nose: '#17131A',
      eye: '#17131A',
      iris: '#6B4020',
      tongue: '#E8857A',
      collar: '#4D9A91',
      tag: '#E0B050',
      contour: '#17131A',
    },
  },
  /** Small, round, sandy dog with a big head, pricked ears and a tail curled tight. */
  chubby: {
    scale: 0.7,
    headScale: 1.2,
    ears: 'pricked',
    tail: 'curled',
    snout: 0.76,
    girth: 1.16,
    fluff: 0.92,
    browDots: false,
    colors: {
      coat: '#D29A52',
      belly: '#F6E7C8',
      muzzle: '#F6E7C8',
      paws: '#F6E7C8',
      brow: '#D29A52',
      nose: '#2A1B16',
      eye: '#2A1B16',
      iris: '#7A4A22',
      tongue: '#E8857A',
      collar: '#3F7FB5',
      tag: '#E0B050',
      contour: '#4A2C1A',
    },
  },
  /** White dog as soft as its name, with floppy ears, a pink nose and a red collar. */
  cotton: {
    scale: 0.9,
    headScale: 1.06,
    ears: 'floppy',
    tail: 'curled',
    snout: 0.92,
    girth: 1.04,
    fluff: 1.22,
    browDots: false,
    colors: {
      coat: '#F4EEE2',
      belly: '#FFFFFF',
      muzzle: '#FFFFFF',
      paws: '#E9DFCC',
      brow: '#F4EEE2',
      nose: '#3A2A2A',
      eye: '#2A1B16',
      iris: '#6F4727',
      tongue: '#E8857A',
      collar: '#C8402F',
      tag: '#E0B050',
      contour: '#5A4A3F',
    },
  },
  /** Big, dark brown dog with floppy ears, a tail curled high and tan dots above its eyes. */
  umber: {
    scale: 1.16,
    headScale: 0.96,
    ears: 'floppy',
    tail: 'curled',
    snout: 1.06,
    girth: 1,
    fluff: 1.1,
    browDots: true,
    colors: {
      coat: '#5B4033',
      belly: '#C99A66',
      muzzle: '#C99A66',
      paws: '#C99A66',
      brow: '#D9A661',
      nose: '#1E1512',
      eye: '#1E1512',
      iris: '#8A5A2A',
      tongue: '#E8857A',
      collar: '#E0B050',
      tag: '#F4EFE6',
      contour: '#241814',
    },
  },
  /** White dog with big black patches, pricked ears and a stub of a tail. */
  spotted: {
    scale: 0.94,
    headScale: 1.02,
    ears: 'pricked',
    tail: 'stub',
    snout: 1,
    girth: 0.96,
    fluff: 1,
    browDots: false,
    patches: '#3A3338',
    colors: {
      coat: '#EFE7D8',
      belly: '#FBF6EC',
      muzzle: '#FBF6EC',
      paws: '#FBF6EC',
      brow: '#3A3338',
      nose: '#2A1B16',
      eye: '#2A1B16',
      iris: '#7A4A22',
      tongue: '#E8857A',
      collar: '#3F7FB5',
      tag: '#E0B050',
      contour: '#4A3F3A',
    },
  },
  /** A pup the colour of ripe jackfruit, with a dark face and ears that will not stand yet. */
  tawny: {
    scale: 0.72,
    headScale: 1.22,
    ears: 'floppy',
    tail: 'stub',
    snout: 0.72,
    girth: 1.1,
    fluff: 1,
    browDots: false,
    colors: {
      coat: '#DDA63C',
      belly: '#F3DDA6',
      muzzle: '#6B4630',
      paws: '#F3DDA6',
      brow: '#DDA63C',
      nose: '#241611',
      eye: '#241611',
      iris: '#6B4020',
      tongue: '#E8857A',
      collar: '#4D9A91',
      tag: '#F4EFE6',
      contour: '#5A3A1C',
    },
  },
  /** Big brindled dog, dark on brown. */
  brindled: {
    scale: 1.08,
    headScale: 1,
    ears: 'pricked',
    tail: 'curled',
    snout: 1.06,
    girth: 1.12,
    fluff: 0.96,
    browDots: false,
    markings: { kind: 'brindle', color: '#2E1D15' },
    notch: true,
    colors: {
      coat: '#9A6636',
      belly: '#C9A878',
      muzzle: '#3A271D',
      paws: '#C9A878',
      brow: '#9A6636',
      nose: '#1F1512',
      eye: '#1F1512',
      iris: '#7A4A22',
      tongue: '#E8857A',
      collar: '#C8402F',
      tag: '#E0B050',
      contour: '#33200F',
    },
  },
  /** White dog with big patches the colour of tea. */
  patched: {
    scale: 0.96,
    headScale: 1.02,
    ears: 'floppy',
    tail: 'curled',
    snout: 1,
    girth: 1,
    fluff: 1,
    browDots: false,
    markings: { kind: 'pied', color: '#7B4A2A' },
    colors: {
      coat: '#F1E7D3',
      belly: '#F8F1E2',
      muzzle: '#F8F1E2',
      paws: '#F8F1E2',
      brow: '#F1E7D3',
      nose: '#2A1B16',
      eye: '#2A1B16',
      iris: '#7A4A22',
      tongue: '#E8857A',
      collar: '#3F7FB5',
      tag: '#E0B050',
      contour: '#5A4030',
    },
  },
  /** Little fox-red dog with big ears, and next to no tail. */
  stubby: {
    wiggle: 0.24,
    scale: 0.72,
    headScale: 1.16,
    ears: 'pricked',
    tail: 'stub',
    snout: 0.84,
    girth: 1.04,
    fluff: 0.9,
    browDots: true,
    colors: {
      coat: '#B9552A',
      belly: '#FAF1E0',
      muzzle: '#F6E8D0',
      paws: '#F6E8D0',
      brow: '#F6E8D0',
      nose: '#2A1B16',
      eye: '#2A1B16',
      iris: '#7A4A22',
      tongue: '#E8857A',
      collar: '#4D9A91',
      tag: '#F4EFE6',
      contour: '#4A2412',
    },
  },
} as const satisfies Record<string, DogLook>;

export type DogLookId = keyof typeof DOG_LOOKS;
