/** Appearance of a dog. Shapes are built from this in `game/entities/Dog/dogModel.ts`. */
export interface DogLook {
  /** Overall size; 1 is a medium dog, about half a meter at the shoulder. */
  readonly scale: number;
  /** Size of the head against the body. Small dogs carry a bigger head. */
  readonly headScale: number;
  readonly ears: 'pricked' | 'floppy';
  readonly tail: 'curled' | 'stub';
  /** Tan dots above the eyes, the "four-eyed" village dog (chó bốn mắt). */
  readonly browDots: boolean;
  readonly colors: {
    readonly coat: string;
    readonly belly: string;
    readonly muzzle: string;
    readonly paws: string;
    readonly brow: string;
    readonly nose: string;
    readonly eye: string;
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
    browDots: false,
    colors: {
      coat: '#C4762E',
      belly: '#F3E3C0',
      muzzle: '#F3E3C0',
      paws: '#F3E3C0',
      brow: '#C4762E',
      nose: '#2A1B16',
      eye: '#2A1B16',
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
    browDots: true,
    colors: {
      coat: '#34303A',
      belly: '#F4EFE6',
      muzzle: '#F4EFE6',
      paws: '#F4EFE6',
      brow: '#C98A3C',
      nose: '#17131A',
      eye: '#17131A',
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
    browDots: false,
    colors: {
      coat: '#D29A52',
      belly: '#F6E7C8',
      muzzle: '#F6E7C8',
      paws: '#F6E7C8',
      brow: '#D29A52',
      nose: '#2A1B16',
      eye: '#2A1B16',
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
    browDots: false,
    colors: {
      coat: '#F4EEE2',
      belly: '#FFFFFF',
      muzzle: '#FFFFFF',
      paws: '#E9DFCC',
      brow: '#F4EEE2',
      nose: '#3A2A2A',
      eye: '#2A1B16',
      tongue: '#E8857A',
      collar: '#C8402F',
      tag: '#E0B050',
      contour: '#5A4A3F',
    },
  },
} as const satisfies Record<string, DogLook>;

export type DogLookId = keyof typeof DOG_LOOKS;
