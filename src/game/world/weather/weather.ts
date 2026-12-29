import { nightfall } from '../daytime';

/** What the sky does besides day and night. */
export interface Weather {
  /** How dark the clouds have made it, and how hard it rains, from 0 to 1. */
  readonly gloom: number;
  readonly rain: number;
  /** How much lightning lights it all up, from 0 to 1. */
  readonly flash: number;
  /** The bolt that is to be seen: in which direction, which one, and how large; null for none. */
  readonly bolt: {
    readonly bearing: number;
    readonly shape: number;
    readonly size: number;
  } | null;
}

export const FAIR: Weather = { gloom: 0, rain: 0, flash: 0, bolt: null };

/** So much of a storm is to be seen at a time of the day: at night it is dark enough as it is. */
export const overcast = (gloom: number, dusk: number): number => gloom * (1 - nightfall(dusk));

/** The colours of a thundery sky, from the horizon up, and what it does to everything under it. */
export const STORM_COLORS = {
  horizon: '#6F7D87',
  middle: '#48545F',
  zenith: '#2C3541',
  cloud: '#55616B',
  /** Light from above, and thrown back from the ground; and that of lightning. */
  light: '#A3BAD2',
  bounce: '#6A7072',
  flash: '#E4ECFF',
} as const;

/** A flash makes the sky brighter by up to so much. */
export const SKY_FLASH = 0.75;
