import type { ChoiCard } from '../choi';
import { black, cut, each, edged, line, oval, point, put, red, several, type Picture } from './pen';

/** Ông Ầm: an old cloud with brows and a moustache, and what falls out of it. */
const thunder: Picture = [
  black(
    'M11 38C2 38 1 27 9 24C6 14 17 9 23 14C27 3 43 5 44 15C54 12 60 23 53 29C56 36 49 40 43 38Z',
  ),
  ...edged('M34 35L17 54H28L22 74L46 49H34L42 35Z', 'red', 2.4),
  cut(oval(22.5, 25, 4, 4.6)),
  cut(oval(37.5, 25, 4, 4.6)),
  black(oval(23.5, 26.2, 1.9)),
  black(oval(36.5, 26.2, 1.9)),
  line('M15.5 17.5Q21 15.5 27 20.5M44.5 17.5Q39 15.5 33 20.5', 3, 'paper'),
  cut('M30 30C26 29 20 31 17 35.5C22 36 27 35.5 30 33C33 35.5 38 36 43 35.5C40 31 34 29 30 30Z'),
  line('M9 45L5 55M14 47L11 55M51 44L54 54M46.5 58L49 67', 2.2),
];

const shrimp: Picture = [
  ...edged(
    'M0 12C-3 5 2 0 8 0C14 0 17 5 15 11L11 9.4C11.4 6 9.6 4.6 7.4 5C5 5.4 4.4 8 5 12Z',
    'red',
    1.7,
  ),
  line('M8 0.6L7.6 4.6M12.4 2.2L10 5.4M2.6 4L5.4 6.6', 1.2),
];
/** Folded once, with the open side up. */
const pancake: Picture = [
  line('M6 15Q-1 11 3 6M18 6Q15 0 20 -1M38 5Q41 -1 37 -2M51 15Q58 12 55 7', 2),
  black(`${oval(3.6, 5, 2.4)}${oval(21, -1, 2.3)}${oval(36, -1.6, 2.3)}${oval(54.4, 6, 2.4)}`),
  ...put(shrimp, { x: 6, y: 1.6, scale: 0.86, turn: -26 }),
  ...put(shrimp, { x: 22.6, y: -3.6, scale: 0.86 }),
  ...put(shrimp, { x: 51.6, y: 1.6, scale: 0.86, turn: 26, mirrored: true }),
  ...edged(
    'M1.4 28C1 24 2 21 4 19.4C4.4 16 7 13.6 9.6 13C11.4 10 14.6 8.4 17.6 8.8C20.4 6.4 24.4 5.8 27.6 7' +
      'C31 5.4 35.4 6 38 8.4C41.4 8 44.6 9.8 46.2 12.8C49 13.6 51.4 16 51.8 19.2C54 21 55 24 54.6 28Z',
    'paper',
    2.6,
  ),
  line('M7.6 27.6C8 18 16 13 28 13C40 13 48 18 48.4 27.6', 1.8),
  black(
    `${oval(17, 22.6, 2.6, 1.7)}${oval(25.6, 17.6, 2.4, 1.4)}${oval(29, 23.8, 2.9, 1.7)}` +
      `${oval(38.4, 19.4, 2.4, 1.5)}${oval(41.6, 24.4, 2, 1.3)}${oval(22, 20.8, 1.1)}${oval(33.4, 20.6, 1.1)}`,
  ),
  red(
    `${oval(12.6, 25.2, 1.4)}${oval(20.4, 17.8, 1.3)}${oval(34.6, 24.4, 1.4)}${oval(32, 16.8, 1.2)}`,
  ),
  black('M-1 28H57Q55 33.4 47 33.4H9Q1 33.4 -1 28Z'),
  line('M9 30.6H47', 1.3, 'paper'),
];
/** Bánh Hai: two of Ngoại's bánh xèo, with sprouts and shrimps in them. */
const cakes: Picture = [...put(pancake, { x: 2, y: 4.6 }), ...put(pancake, { x: 2, y: 41.4 })];

const potbelly: Picture = [
  black('M7 27h6v8h-7zM16 27h6v8h-5z'),
  ...edged(
    'M14.5 10C24 10 28.4 15 28 22C27.6 28 22 30 14.5 30C7 30 1.4 28 1 22C0.6 15 5 10 14.5 10Z',
    'red',
    2.2,
  ),
  ...edged(oval(14.5, 20.8, 8.6, 8.8), 'paper', 1.9),
  black(oval(14.5, 23, 1.6, 2)),
  line('M9.4 17.4q2.4 1.8 4.4 0.3M15.2 17.7q2.4 1.2 4.4-0.3', 1.4),
  black(oval(14.5, 5.8, 6.2)),
  cut('M9.6 6C12 3.4 17 3.4 19.4 6C19.6 10 17 12 14.5 12C12 12 9.4 10 9.6 6Z'),
  black(`${oval(12.4, 6.6, 0.9)}${oval(16.6, 6.6, 0.9)}`),
  line('M12 8.8q2.5 2 5 0', 1.4, 'red'),
];
/** Ba Bụng: three who have eaten well. */
const bellies: Picture = each(potbelly, [
  { x: 15.5, y: 1.5 },
  { x: 0.8, y: 38.5 },
  { x: 30.2, y: 38.5 },
]);

const statue: Picture = [
  black('M0 29H27V36H0Z'),
  line('M4 32.5h19', 1.6, 'paper'),
  ...edged('M13.5 12C20.5 12 23 19 24 29H3C4 19 6.5 12 13.5 12Z', 'red', 2.2),
  ...edged('M7.5 20.5Q13.5 24 19.5 20.5V25.5Q13.5 28.5 7.5 25.5Z', 'paper', 1.8),
  ...edged('M11.7 14.5h3.6V24h-3.6Z', 'paper', 1.6),
  ...edged(oval(13.5, 9, 4.8, 5), 'paper', 1.8),
  black('M7.6 7.5C7.6 2.5 10.5 1 13.5 0C16.5 1 19.4 2.5 19.4 7.5Z'),
  black('M0 4.2Q4 2.6 9 5.4L8 7.8Q4 6 0 7ZM27 4.2Q23 2.6 18 5.4L19 7.8Q23 6 27 7Z'),
  line('M10.6 9.8h2M14.4 9.8h2', 1.3),
];
/** Tứ Tượng: four who sit and look out into the yard. */
const statues: Picture = each(statue, [
  { x: 2, y: 2 },
  { x: 31, y: 2 },
  { x: 2, y: 39 },
  { x: 31, y: 39 },
]);

const GUT =
  'M9 12Q27 8 45 12A6.6 6.6 0 0 1 45 25Q30 21 16 25A6.5 6.5 0 0 0 16 38Q30 34 45 38' +
  'A6.5 6.5 0 0 1 45 51Q30 47 16 51A6.5 6.5 0 0 0 16 64Q33 60 51 65';
/** Ngũ Ruột: what gets hot while one waits for a child, five folds of it. */
const guts: Picture = [
  line(GUT, 11.4),
  line(GUT, 7, 'red'),
  line('M14 10.4Q27 7.6 42 10M18 23.4Q30 20 42 23M18 36.2Q30 32.6 42 36', 1.7, 'paper'),
  line('M18 49.3Q30 45.6 42 49M18 62.2Q33 58.4 46 62', 1.7, 'paper'),
  black(oval(8.6, 12, 3.4, 6)),
  black(oval(52, 65, 3.4, 6)),
  cut(oval(8.2, 12, 1.4, 3)),
  cut(oval(52.4, 65, 1.4, 3)),
];

const boat: Picture = [
  line('M12.5 11V1', 1.8),
  ...edged('M13.5 1.4Q21 4 21.5 10.5H13.5Z', 'red', 1.6),
  black('M0 9Q14 14.5 28 9L24 17.5Q14 21 4 17.5Z'),
  cut(oval(23.3, 13.2, 1.5)),
  line('M5 14.8Q12 16.6 19 15.6', 1.3, 'paper'),
  line('M1 22q3-2.4 6 0t6 0t6 0t6 0', 1.5),
];
/** Sáu Ghe: six in a row, one behind the other. */
const boats: Picture = each(boat, [
  { x: 1, y: 1 },
  { x: 30.6, y: 3.4 },
  { x: 1, y: 25 },
  { x: 30.6, y: 27.4 },
  { x: 1, y: 49 },
  { x: 30.6, y: 51.4 },
]);

/** How far to the side each of the seven hangs, how long it is, and which way it is blown. */
const STRANDS = [
  [5, 43, -1],
  [12.5, 52, 1],
  [20, 36, -1],
  [38, 40, 1],
  [44.5, 55, -1],
  [51, 47, 1],
  [56.5, 34, -1],
] as const;
/** Bảy Liễu: seven long strands of hair over a pond. */
const willow: Picture = [
  line('M8 72Q30 67 52 72M18 75Q30 72.4 43 75', 1.8),
  black('M23 71C27 58 22 46 27 34C29 27 27 21 31 16L37 18C34 25 37 31 34 39C31 51 36 60 39 71Z'),
  line('M29.5 62C31.5 54 28 47 31.5 37', 1.6, 'paper'),
  black(
    'M2 22C0 11 9 5 16 7C20 0 33 0 37 5C46 1 60 8 58 21C54 25 49 20 45 23C40 26 36 20 31 23' +
      'C26 26 22 20 17 23C12 26 7 21 2 22Z',
  ),
  line('M9 14q4-4 9-2M24 9q5-3 10 0M42 12q6-2 9 3', 1.7, 'paper'),
  ...STRANDS.flatMap(([x, end, side]): Picture => [
    line(`M${point(x, 19)}Q${point(x + side * 2.4, (19 + end) / 2)} ${point(x, end)}`, 1.7),
    ...several(Math.floor((end - 22) / 6), (index) => {
      const [y, out] = [27 + index * 6, (index % 2 === 0 ? 1 : -1) * 2.4];
      const leaf = `M${point(x, y - 2.6)}Q${point(x + out * 1.9, y)} ${point(x + out * 0.8, y + 3.4)}Q${point(x - out * 0.4, y + 1)} ${point(x, y - 2.6)}Z`;
      return [index % 3 === 1 ? red(leaf) : black(leaf)];
    }),
    red(oval(x, end + 1.4, 1.7, 2.2)),
  ]),
];

/** Where the cracks run from the middle piece to the rim, as angles in turns, and how they bend. */
const CRACKS: readonly number[] = [0.04, 0.17, 0.33, 0.45, 0.6, 0.74, 0.89];
const BENDS: readonly number[] = [0.03, -0.028, 0.03, -0.03, 0.026, -0.03, 0.028];
const BOWL = { x: 30, y: 38, radius: 20.6 } as const;
/** How far each piece has jumped. */
const FLOWN: readonly number[] = [6.6, 5.8, 7, 5.8, 6.8, 6, 6.8];
const around = (x: number, y: number, turn: number, radius: number): string =>
  point(x + Math.cos(turn * Math.PI * 2) * radius, y + Math.sin(turn * Math.PI * 2) * radius);
/** Tám Miểng: what was a bowl a moment ago, one piece in the middle and seven round it. */
const shards: Picture = [
  ...CRACKS.flatMap((from, index): Picture => {
    const after = (index + 1) % CRACKS.length;
    const to = (CRACKS[after] ?? 0) + (after === 0 ? 1 : 0);
    const [bend, bent] = [BENDS[index] ?? 0, BENDS[after] ?? 0];
    const middle = ((from + to) / 2) * Math.PI * 2;
    const flown = FLOWN[index] ?? 4;
    const [x, y] = [BOWL.x + Math.cos(middle) * flown, BOWL.y + Math.sin(middle) * flown];
    const { radius } = BOWL;
    const rim = (inside: number, start = from, end = to): string => {
      const size = String(radius - inside);
      const [one, other] = [start, end].map((turn) => around(x, y, turn, radius - inside));
      return `M${one ?? ''}A${size} ${size} 0 0 1 ${other ?? ''}`;
    };
    const band = rim(4, from + bend * 0.7 + 0.018, to + bent * 0.7 - 0.018);
    const edge =
      `${rim(0)}L${around(x, y, to + bent, 15)}L${around(x, y, to, 8)}` +
      `L${around(x, y, from, 8)}L${around(x, y, from + bend, 15)}Z`;
    return [cut(edge), line(band, 2.8, 'red'), line(edge, 2.1)];
  }),
  ...((): Picture => {
    const corners = CRACKS.map((turn) => around(BOWL.x, BOWL.y, turn, 8.4));
    return edged(`M${corners.join('L')}Z`, 'paper', 2.2);
  })(),
  red(
    CRACKS.slice(0, 5)
      .map((_, at) =>
        oval(BOWL.x + Math.cos(at * 1.257) * 2.9, BOWL.y + Math.sin(at * 1.257) * 2.9, 1.7),
      )
      .join(''),
  ),
  black(oval(BOWL.x, BOWL.y, 1.2)),
  line('M3 5L8 10M57 5L52 10M3 71L8 66M57 71L52 66', 2.2),
];

const pillow = (ink: 'red' | 'paper'): Picture => [
  ...edged(
    'M0 0Q4 2.4 9 1.4Q14 2.4 18 0Q16.6 4 17.4 8Q16.6 12 18 16Q14 13.6 9 14.6Q4 13.6 0 16Q1.4 12 0.6 8Q1.4 4 0 0Z',
    ink,
    2,
  ),
  line('M9 5.4V10.6M6.4 8H11.6', 1.6, ink === 'red' ? 'paper' : 'red'),
];
/** Chín Gối: nine of them, and a head that will not sleep. */
const pillows: Picture = [
  ...several(9, (index) =>
    put(pillow(index % 2 === 0 ? 'red' : 'paper'), {
      x: 2.4 + (index % 3) * 18.6,
      y: 24.6 + Math.floor(index / 3) * 16.8,
    }),
  ),
  black('M12 15C10 4 19 0.8 30 0.8C41 0.8 50 4 48 15C47 21.6 40 24 30 24C20 24 13 21.6 12 15Z'),
  cut(
    'M16.6 15C16.6 8 24 9.6 28.6 5.8C33 9.6 43.4 8 43.4 15C42.8 20 37 21.4 30 21.4C23 21.4 17.2 20 16.6 15Z',
  ),
  black(`${oval(24.4, 14.2, 2.5, 2.9)}${oval(35.6, 14.2, 2.5, 2.9)}`),
  cut(`${oval(25.2, 13.2, 0.9)}${oval(36.4, 13.2, 0.9)}`),
  red(oval(30, 18.6, 1.8, 1.4)),
];

export const VAN = {
  ...{ am: thunder, hai: cakes, bung: bellies, tuong: statues, ruot: guts },
  ...{ ghe: boats, lieu: willow, mieng: shards, goi: pillows },
} as const satisfies Partial<Record<ChoiCard, Picture>>;
