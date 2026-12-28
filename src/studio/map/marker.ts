/**
 * What can be switched on and off on the map, in the order of its list. A sign is drawn in white
 * on the colour of its layer, about 20 wide round its middle: nobody has to go by colours alone.
 */
export const LAYERS = [
  {
    id: 'places',
    name: 'Nơi chốn',
    color: '#2f6f68',
    sign: 'M0 -9L2.6 -3.2L8.8 -2.6L4.1 1.5L5.5 7.6L0 4.4L-5.5 7.6L-4.1 1.5L-8.8 -2.6L-2.6 -3.2Z',
  },
  {
    id: 'people',
    name: 'Người trong truyện',
    color: '#a94f3b',
    sign: 'M0 -8.4a3.9 3.9 0 1 1 0 7.8a3.9 3.9 0 0 1 0 -7.8ZM-7 8.2c0 -9.2 14 -9.2 14 0Z',
  },
  {
    id: 'crowd',
    name: 'Dân làng',
    color: '#7d6741',
    sign: 'M-3.6 -6.6a2.9 2.9 0 1 1 0 5.8a2.9 2.9 0 0 1 0 -5.8ZM4.6 -5a2.4 2.4 0 1 1 0 4.8a2.4 2.4 0 0 1 0 -4.8ZM-9 6.6c0 -7.6 10.8 -7.6 10.8 0ZM3.2 6.6c0 -2.4 -0.6 -3.9 -1.6 -5.1c2.8 -2 7.6 -0.4 7.6 5.1Z',
  },
  {
    id: 'dogs',
    name: 'Chó',
    color: '#7a4a21',
    sign: 'M0 -0.4c2.4 0 5.4 3.4 5.4 5.8c0 3 -3 2.2 -5.4 2.2s-5.4 0.8 -5.4 -2.2c0 -2.4 3 -5.8 5.4 -5.8ZM-7 -4.2a1.9 2.5 0 1 1 0 5a1.9 2.5 0 0 1 0 -5ZM7 -4.2a1.9 2.5 0 1 1 0 5a1.9 2.5 0 0 1 0 -5ZM-2.7 -8.4a2 2.7 0 1 1 0 5.4a2 2.7 0 0 1 0 -5.4ZM2.7 -8.4a2 2.7 0 1 1 0 5.4a2 2.7 0 0 1 0 -5.4Z',
  },
  {
    id: 'animals',
    name: 'Con vật',
    color: '#56752a',
    sign: 'M-9 -1c2.6 -5.6 8.8 -5.6 11.6 -1.6l5.4 -3.6q1 5 -1.4 7.6q-3 5 -8 4.8l-1 2.8h-2l0.4 -3q-4.2 -0.9 -5 -7ZM-4.8 -2.6a1.1 1.1 0 1 0 0 2.2a1.1 1.1 0 0 0 0 -2.2Z',
  },
  {
    id: 'story',
    name: 'Đồ trong truyện',
    color: '#5b4a86',
    sign: 'M-8.6 -6.4q4.8 -1.8 8 0.6v12.6q-3.2 -2.2 -8 -0.8ZM8.6 -6.4q-4.8 -1.8 -8 0.6v12.6q3.2 -2.2 8 -0.8Z',
  },
  {
    id: 'keepsakes',
    name: 'Kỷ vật',
    color: '#a8306e',
    sign: 'M-4.6 -7h9.2l4.2 5.2l-8.8 9.8l-8.8 -9.8ZM-3.6 -1.8l3.6 6l3.6 -6Z',
  },
  {
    id: 'secrets',
    name: 'Bí mật',
    color: '#33424a',
    sign: 'M-4.8 -3.6c0 -6.6 9.8 -6.6 9.8 -0.4c0 3.6 -3.6 3.8 -3.6 6.4h-2.8c0 -4 3.4 -4 3.4 -6.2c0 -2.6 -4 -2.6 -4 0.2ZM-1.5 4.4h3v3.2h-3Z',
  },
  {
    id: 'jobs',
    name: 'Việc làm, mua bán',
    color: '#8a6400',
    sign: 'M0 -8.6a8.6 8.6 0 1 1 0 17.2a8.6 8.6 0 0 1 0 -17.2ZM1.2 -5.6v1.2h-2.4v1.8h2.4v0.9c-6.8 -1.9 -6.8 7.4 0 5.3v0.7h2v-7h1.2v-1.8h-1.2v-1.1ZM-0.6 0.2a1.5 1.5 0 1 1 0 3a1.5 1.5 0 0 1 0 -3Z',
  },
  {
    id: 'games',
    name: 'Trò chơi',
    color: '#b84f12',
    sign: 'M-4.8 -7.6q0 -1.4 1.3 -0.8l11.2 7.2q1.3 0.9 0 1.8l-11.2 7.2q-1.3 0.7 -1.3 -0.8Z',
  },
  {
    id: 'home',
    name: 'Nhà và ruộng mình',
    color: '#2f5f9e',
    sign: 'M0 -8.4l9 7.6h-2.4v8.2h-4.4v-5h-4.4v5h-4.4v-8.2h-2.4Z',
  },
  {
    id: 'courses',
    name: 'Đường chạy thi',
    color: '#1d7391',
    sign: 'M-6 -8.4h2v1.2q3.4 -1.6 6 0t5.6 -0.2v8.2q-3 1.6 -5.6 0t-6 0.2v7.4h-2Z',
  },
  {
    id: 'tet',
    name: 'Tết',
    color: '#c8402f',
    sign: 'M0 -9a3.1 3.7 0 0 1 2.9 4.6a3.6 3.4 0 0 1 5 4.2a3.6 3.4 0 0 1 -2.9 3a3.6 3.6 0 0 1 -5 4.6a3.6 3.6 0 0 1 -5 -4.6a3.6 3.4 0 0 1 -2.9 -3a3.6 3.4 0 0 1 5 -4.2a3.1 3.7 0 0 1 2.9 -4.6ZM0 -2.2a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 0 0 0 -4.4Z',
  },
] as const;
export type LayerId = (typeof LAYERS)[number]['id'];

/** One line of what there is to know about something: what it is about, and what it is. */
export type Fact = readonly [about: string, what: string];

/** A spot on the map, in the meters of the world: north is −z. */
export interface Point {
  readonly x: number;
  readonly z: number;
}

/** Something that has a place in the country. */
export interface Marker extends Point {
  /** Reviews go by it: never rename one. */
  readonly id: string;
  readonly layer: LayerId;
  readonly name: string;
  /** What is written on the map, where the name is long. */
  readonly short?: string;
  /** How far round it reaches, in meters, where that matters. */
  readonly radius?: number;
  /** The way it goes, or is to be gone. */
  readonly way?: readonly Point[];
  readonly facts: readonly Fact[];
}

const DIGITS = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

/** A number as one reads it: "1.250" and "2,5". */
export const number = (value: number): string => DIGITS.format(value);
export const meters = (value: number): string => `${number(value)} m`;
export const dong = (value: number): string => `${number(value)} đ`;
export const points = (value: number): string => `${number(value)} điểm`;

/** The first letter as at the beginning of a sentence. */
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
