import type { ChoiCard } from '../choi';
import { black, cut, each, edged, line, oval, point, put, red, several, type Picture } from './pen';

/** Nhứt Trò: the one hand that is always up. */
const pupil: Picture = [
  ...edged('M37 46L43 22L51 24L48 50Z', 'paper', 2.4),
  ...edged(
    'M43 23C40 17 43 13 45 13L46 4C46.4 1.6 50 1.6 50 4.4L50 13C54 14 54 20 51.4 24.6Z',
    'paper',
    2,
  ),
  ...edged('M9 62C9 47 17 43 27 43C38 43 46 48 46 62Z', 'paper', 2.4),
  black('M8 28C6 13 17 7 27 7C39 7 46 15 43 29C42 38 36 44 26 44C16 44 9 38 8 28Z'),
  cut(
    'M12.6 28C14 20 20 21 26 17C31 21 38 20 39 28C38.4 36 33 40.4 26 40.4C18.6 40.4 13 36 12.6 28Z',
  ),
  black(`${oval(20, 28.5, 1.9, 2.4)}${oval(32, 28.5, 1.9, 2.4)}`),
  red('M20 33.4Q26 35.4 32 33.4C31.4 38 28.6 39 26 39C23.4 39 20.6 38 20 33.4Z'),
  red(`${oval(15.8, 33, 1.8, 1.3)}${oval(36, 33, 1.8, 1.3)}`),
  red('M19 44L27 52L35 44L33 58L27 53L21 58Z'),
  black('M2 61H58V75H2Z'),
  ...edged('M10 57.4Q19 54.4 28 58Q37 54.4 46 57.4V66Q37 63.6 28 67Q19 63.6 10 66Z', 'paper', 2),
  line('M28 58V66M14 60.4q5-1.4 10 0.4M32 60.8q5-1.8 10-0.4', 1.4),
];

const pumpkin: Picture = [
  black('M10.6 0h4.4l-0.6 6h-3.4z'),
  ...edged(oval(5.8, 15.5, 5.6, 9), 'red', 2.2),
  ...edged(oval(19.8, 15.5, 5.6, 9), 'red', 2.2),
  ...edged(oval(12.8, 15.5, 6.6, 10.6), 'red', 2.2),
  line('M10.6 9.4Q8.6 14 9.6 19M3.4 11.4Q2.2 15 3.2 18.4', 1.7, 'paper'),
];
const LEAF = 'M0 0C-7 -1 -10 5 -8 11C-4 9 -3 12 -1 15C2 12 3 9 8 10C9 4 6 0 0 0Z';
/** Nhì Bí: two on the trellis, and nobody dares. */
const gourds: Picture = [
  black('M0 5H60V9.4H0ZM8 0h4.4v14h-4.4zM47 0h4.4v14h-4.4z'),
  line('M2 14.6H58', 1.8),
  line('M19 9C15 16 20 20 17.6 28M43 9C48 20 40 28 43 42', 2.2),
  line('M30 9q5 6 0 9q-4 3 0 6', 1.7),
  ...put([black(LEAF), line('M0 2V11M0 5L-4.4 7.4M0 5L4.4 7.4', 1.3, 'paper')], {
    ...{ x: 7.6, y: 13, scale: 0.86 },
  }),
  ...put([black(LEAF), line('M0 2V11M0 5L-4.4 7.4M0 5L4.4 7.4', 1.3, 'paper')], {
    ...{ x: 53, y: 14, scale: 0.86, turn: -8 },
  }),
  ...put([black(LEAF), line('M0 2V11M0 5L-4.4 7.4M0 5L4.4 7.4', 1.3, 'paper')], {
    ...{ x: 33.5, y: 22, scale: 0.7, turn: 12 },
  }),
  ...put(pumpkin, { x: 2.4, y: 26, scale: 1.12 }),
  ...put(pumpkin, { x: 29.6, y: 41, scale: 1.12 }),
];

const sandal: Picture = [
  ...edged('M8 0C14 0 15 7 14 13C13 19 14.6 27 8 27C1.4 27 3 19 2 13C1 7 2 0 8 0Z', 'red', 2.4),
  line('M8 6.4L3.4 14.4M8 6.4L12.6 14.4', 2.6),
  cut(oval(8, 22.4, 2.4, 1.8)),
];
const pod: Picture = [
  black('M0 0C5 2 4 7 3 10C6 12 5 18 2 21C-1 24 -4 21 -3 18C-1 15 -3 12 -4 9C-5 5 -3 1 0 0Z'),
  line('M0 4q1.6 3-0.6 6M0.6 13q1 3-1 5.4', 1.2, 'paper'),
];
/** Tam Quăng: three sandals go up, and no tamarind comes down. */
const throws: Picture = [
  line('M60 6Q44 10 29 2.6M50 8.6V11M42 7.6V9', 2.8),
  black('M18 2.4q6-4 11 1q-6 4-11-1ZM60 14q-6-2-7 3q5 2 7-3ZM45 4q-1-4 3-5q3 4-3 5Z'),
  ...each(pod, [
    { x: 41, y: 8.6, turn: 6 },
    { x: 51.4, y: 10.6, turn: -8 },
    { x: 31.6, y: 5, scale: 0.86, turn: 14 },
  ]),
  ...put(sandal, { x: 3.4, y: 44, turn: -10 }),
  ...put(sandal, { x: 10.6, y: 14.4, turn: 24, scale: 0.94 }),
  ...put(sandal, { x: 44.6, y: 38.6, turn: 58, scale: 0.98 }),
  line('M22.6 71V60M27.4 67V57', 2.2),
  line('M5 38q-2-7 1-13M22.6 47q6-9 13-9.6M29 50q4-5 8-6', 2),
];

const hook: Picture = [
  line('M9 4V-6', 1.5),
  ...edged(oval(9, 5.4, 2.6), 'paper', 2),
  line('M9 8.4V23A6.6 6.6 0 0 0 22 23.6V19', 4),
  black('M22.2 12L27 21.4L19.6 20.2Z'),
  ...edged(oval(9, 13, 3.4, 3.8), 'red', 1.8),
];
/** Tứ Móc: four of them on one line, and only sandals bite. */
const hooks: Picture = [
  black('M0 3.4Q30 -0.6 60 3.4V6.8Q30 3 0 6.8Z'),
  ...each(hook, [
    { x: -3, y: 9, scale: 1.02 },
    { x: 25, y: 12, scale: 1.02 },
    { x: 3, y: 43, scale: 1.02 },
    { x: 31, y: 42, scale: 1.02 },
  ]),
  line('M12.2 38V44M40.2 40V44', 1.5),
];

const FOOT = 'M0 0C3 0 3.4 3 3 6C2.8 9 0.4 10 -1.4 9C-3.4 7.6 -3 5 -2.6 3C-2.2 1 -1.4 0 0 0Z';
const print: Picture = [
  black(FOOT),
  black(`${oval(-2.2, -1.6, 0.9)}${oval(0, -2.4, 0.9)}${oval(2.2, -1.9, 0.9)}`),
];
/** Ngũ Trợt: five steps in the mud, and what one sees of whoever took them. */
const slips: Picture = [
  ...each(print, [
    { x: 10.4, y: 11.6, scale: 0.94, turn: 98 },
    { x: 20.6, y: 5.4, scale: 0.94, turn: 104 },
    { x: 28.6, y: 15, scale: 0.94, turn: 112 },
    { x: 41, y: 10, scale: 0.94, turn: 124 },
    { x: 50, y: 20, scale: 0.94, turn: 142 },
  ]),
  black('M23 58L18 38L25.6 36.4L31 56Z'),
  black('M31 58L36 40L43.4 42.4L38 60Z'),
  ...edged(
    'M18 39C15 34 13.4 30 9 28.6C10 25 15 24.6 18 27C21.4 29.4 23.6 33 25.4 37Z',
    'paper',
    2,
  ),
  ...edged(
    'M36.4 41C37 35.6 37.4 31 41 27.4C45.4 27 47 31 45.6 34.4C44.4 37.4 43.6 40 43.2 43Z',
    'paper',
    2,
  ),
  ...edged(
    'M9 60C10 54 7 52 6 48C11 49 14 51 15 54C16 49 19 47 22 45C22 49 24 51 26 54C27 50 29 47 31 45' +
      'C33 48 34 51 35 54C37 50 40 48 43 47C42 51 43 53 44 55C47 51 50 50 54 49C52 53 51 56 52 60Z',
    'paper',
    2,
  ),
  black('M0 58Q7.5 53.6 15 58T30 58T45 58T60 58V76H0Z'),
  line('M3 65q4.5-3 9 0t9 0t9 0t9 0t9 0t9 0M9 71q4-2.6 8 0t8 0t8 0t8 0t8 0', 1.8, 'paper'),
  red(
    `${oval(3.6, 40, 1.9, 2.4)}${oval(11, 41, 1.5, 2)}${oval(50, 41, 1.6, 2.1)}${oval(56, 45, 1.8, 2.3)}`,
  ),
  ...edged('M46 58C48 52 56 52 58 58Q52 60.4 46 58Z', 'paper', 1.8),
];

const straddler: Picture = [
  line('M8 20L2.4 33.4M10 20L15.6 33.4', 3.6),
  black('M0 32h5.4v2.8h-5.4zM12.6 32h5.4v2.8h-5.4z'),
  line('M5.6 12L1.4 16.4L5 20M12.4 12L16.6 16.4L13 20', 2),
  black('M4.6 10.4Q9 8.6 13.4 10.4L12.4 19H5.6Z'),
  red('M5 18H13L15 25.4L10.6 26L9 22.4L7.4 26L3 25.4Z'),
  ...edged(oval(9, 5.4, 3.9, 4.1), 'paper', 1.8),
  red('M4.8 3.6Q9 1.6 13.2 3.6L13 5.4Q9 3.6 5 5.4Z'),
];
/** Lục Chạng: six who stand as if nothing could move them. */
const straddlers: Picture = each(straddler, [
  { x: 1, y: 1.4 },
  { x: 21, y: 1.4 },
  { x: 41, y: 1.4 },
  { x: 1, y: 39 },
  { x: 21, y: 39 },
  { x: 41, y: 39 },
]);

const lid = (ink: 'black' | 'red'): Picture => [
  line('M10 8.6V5.6Q10 3.6 12 3.6H15Q17 3.6 17 5.6V8.6', 2.5),
  ...edged('M1.4 14.6C3.4 10 8 7.8 13.5 7.8C19 7.8 23.6 10 25.6 14.6Z', ink, 2),
  line('M6 12.8C7.6 11 9.6 10.4 12 10.2', 1.6, 'paper'),
  ...edged('M0 14.2H27Q27 17.6 23.4 17.6H3.6Q0 17.6 0 14.2Z', 'paper', 1.8),
];
/** Thất Vung: seven lids, and not one pot. */
const lids: Picture = [
  ...put(lid('red'), { x: 3, y: 3.4, turn: -5, scale: 0.92 }),
  ...put(lid('black'), { x: 32, y: 1, turn: 5, scale: 0.92 }),
  ...put(lid('black'), { x: 3.4, y: 20.4, turn: 3, scale: 0.92 }),
  ...put(lid('red'), { x: 32, y: 22, turn: -4, scale: 0.92 }),
  ...put(lid('red'), { x: 3, y: 41, turn: -3, scale: 0.92 }),
  ...put(lid('black'), { x: 32.6, y: 39.4, turn: 4, scale: 0.92 }),
  ...put(lid('black'), { x: 17.4, y: 58, scale: 0.92 }),
];

const child = (ink: 'black' | 'red'): Picture => [
  { d: 'M-5.4 16C-5.4 9.4 -3 7 0 7C3 7 5.4 9.4 5.4 16Z', ink },
  ...edged(oval(0, 3, 4.3, 4.5), 'paper', 1.6),
  black('M-4.4 2C-4 -2.4 4 -2.4 4.4 2Q0 -0.6 -4.4 2ZM-0.9 -5.4h1.8v4h-1.8z'),
  black(`${oval(-1.6, 3.6, 0.7)}${oval(1.6, 3.6, 0.7)}`),
];
const bundle: Picture = [
  ...edged('M0 -8C6 -8 7 -2 6 4C5 10 2 13 0 13C-2 13 -5 10 -6 4C-7 -2 -6 -8 0 -8Z', 'red', 2),
  line('M-5.4 4.4Q0 8 5.6 3.4', 1.6, 'paper'),
  ...edged(oval(0, -2.6, 3.7), 'paper', 1.6),
  black(`${oval(-1.4, -2.6, 0.7)}${oval(1.4, -2.6, 0.7)}`),
];
/** Bát Bồng: one on either arm, and six more who want to be carried as well. */
const armful: Picture = [
  black('M15 55C15 34 21 26 30 26C39 26 45 34 45 55Z'),
  ...edged(oval(30, 19, 7.4, 8), 'paper', 2),
  black(`${oval(27.2, 19.4, 1.1)}${oval(32.8, 19.4, 1.1)}`),
  line('M27.4 23.4q2.6 2 5.2 0', 1.5, 'red'),
  ...edged('M30 1L48 14.4Q30 18.4 12 14.4Z', 'paper', 2.2),
  line('M30 3L24 14.8M30 3L36 14.8', 1.3),
  ...put(bundle, { x: 14.6, y: 37, turn: 24, scale: 1.06 }),
  ...put(bundle, { x: 45.4, y: 37, turn: -24, scale: 1.06 }),
  line('M22 33C20 42 16 46 10 45M38 33C40 42 44 46 50 45', 4.4),
  line('M22 33C20 42 16 46 10 45M38 33C40 42 44 46 50 45', 1.4, 'paper'),
  ...several(6, (index) =>
    put(child(index % 2 === 0 ? 'red' : 'black'), {
      ...{ x: 5 + index * 10, y: 60.6 - (index % 2) * 1.6, scale: 0.96 },
    }),
  ),
];

/** How long the line is that each of the nine takes. */
const RULES = [23, 19, 24, 16, 22, 25, 18, 24, 13] as const;
/** Cửu Điều: all that Mạ has said, from first to last. */
const rules: Picture = [
  line('M22 7L30 1.4L38 7', 1.8),
  ...edged('M10 9H50V68Q46 70.6 42 68T34 68T26 68T18 68T10 68Z', 'paper', 2.2),
  black('M5 6.4H55V11.6H5Z'),
  red(`${oval(5, 9, 3, 4)}${oval(55, 9, 3, 4)}`),
  ...RULES.flatMap((long, index): Picture => {
    const y = 16.4 + index * 5.7;
    return [
      red(oval(16.4, y, 1.9)),
      line(
        `M${point(21, y)}q${point(long / 4, -1)} ${point(long / 2, 0)}t${point(long / 2, 0)}`,
        2.3,
      ),
    ];
  }),
];

export const VAN_TWO = {
  ...{ tro: pupil, bi: gourds, quang: throws, moc: hooks, trot: slips },
  ...{ chang: straddlers, vung: lids, bong: armful, dieu: rules },
} as const satisfies Partial<Record<ChoiCard, Picture>>;
