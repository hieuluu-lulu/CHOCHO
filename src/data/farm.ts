/**
 * The player's own corner of the fields: six patches each among the vegetables, in the paddy and
 * at the foot of the tea hill. Lengths in meters, times in seconds, prices in đồng. What grows
 * there grows by a day over every night after a day on which it was looked after.
 */

export const PLOT_IDS = ['greens', 'rice', 'tea'] as const;
export type PlotId = (typeof PLOT_IDS)[number];
export const PATCH_COUNT = 6;

export interface PlotCrop {
  /** How many days it takes from planting; and from then on, once it has been picked: 0 for never. */
  readonly days: number;
  readonly regrows: number;
  /** What the market pays for what comes off one patch. */
  readonly price: number;
}

export const PLOT_CROPS: Readonly<Record<PlotId, PlotCrop>> = {
  greens: { days: 1, regrows: 0, price: 4_000 },
  rice: { days: 2, regrows: 0, price: 9_000 },
  tea: { days: 2, regrows: 1, price: 6_000 },
};

/** So much of it goes into the basket for the market. */
export const FARM_ROOM = 36;

/**
 * What there is to do at a patch: break the ground, plant it, look after it, wait for tomorrow, or
 * bring it in.
 */
export type PatchState = 'wild' | 'dug' | 'thirsty' | 'tended' | 'ripe';

/** How a patch looks, from weeds to what is ripe. */
export type PatchStage = 'wild' | 'dug' | 'sprout' | 'half' | 'ripe';
export interface PatchLook {
  readonly stage: PatchStage;
  /** Whether it has been looked after today. */
  readonly wet: boolean;
}
export type FarmLook = Readonly<Record<PlotId, readonly PatchLook[]>>;

/** Every way a patch can look, by the digit that tells friends of it. */
const LOOKS: readonly PatchLook[] = [
  { stage: 'wild', wet: false },
  { stage: 'dug', wet: false },
  { stage: 'sprout', wet: false },
  { stage: 'sprout', wet: true },
  { stage: 'half', wet: false },
  { stage: 'half', wet: true },
  { stage: 'ripe', wet: false },
];

/** The look of that kind; the same object every time. */
export function lookOf(stage: PatchStage, wet = false): PatchLook {
  return LOOKS.find((look) => look.stage === stage && look.wet === wet) ?? WILD;
}

const WILD: PatchLook = { stage: 'wild', wet: false };
/** Eighteen patches in one number: that many are still told apart by a double. */
export const FARM_LOOKS = LOOKS.length ** (PLOT_IDS.length * PATCH_COUNT);

export function farmCode(look: FarmLook): number {
  let code = 0;
  for (const plot of PLOT_IDS)
    for (let patch = 0; patch < PATCH_COUNT; patch += 1) {
      const { stage, wet } = look[plot][patch] ?? WILD;
      const digit = LOOKS.findIndex((each) => each.stage === stage && each.wet === wet);
      code = code * LOOKS.length + Math.max(digit, 0);
    }
  return code;
}

/** Reads it back. A number that is none leaves the fields wild. */
export function farmFrom(code: number): FarmLook {
  let rest = Number.isSafeInteger(code) && code > 0 ? code : 0;
  const digits: PatchLook[] = [];
  for (let index = 0; index < PLOT_IDS.length * PATCH_COUNT; index += 1) {
    digits.unshift(LOOKS[rest % LOOKS.length] ?? WILD);
    rest = Math.floor(rest / LOOKS.length);
  }
  return Object.fromEntries(
    PLOT_IDS.map((plot, index) => [
      plot,
      digits.slice(index * PATCH_COUNT, (index + 1) * PATCH_COUNT),
    ]),
  ) as Record<PlotId, PatchLook[]>;
}

export const FARM_CONFIG = {
  /** A patch is worked from this close to its middle. */
  reach: 1.05,
  /** How long each kind of work takes. */
  dig: 1.25,
  work: 0.8,
  /** For so long it is said that the basket is full, or that something has been brought in. */
  told: 3.5,
} as const;
