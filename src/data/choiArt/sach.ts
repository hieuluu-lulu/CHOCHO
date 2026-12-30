import type { ChoiCard } from '../choi';
import { black, cut, each, edged, line, oval, point, put, red, several, type Picture } from './pen';

/** Thái Tử: a king's son, who has gone out without his sandals. */
const prince: Picture = [
  ...edged('M4 75C5 60 14 55 30 55C46 55 55 60 56 75Z', 'red', 2.6),
  cut('M22 55H38L30 67Z'),
  line('M22 55L30 67L38 55M13 64q4 4 1 10M47 64q-4 4-1 10', 2),
  ...edged(`${oval(13.4, 40, 3.4, 4.6)}${oval(46.6, 40, 3.4, 4.6)}`, 'paper', 2),
  ...edged('M14.4 34H45.6C47.6 50 40 59 30 59C20 59 12.4 50 14.4 34Z', 'paper', 2.4),
  black(`${oval(23.4, 42, 2, 2.6)}${oval(36.6, 42, 2, 2.6)}`),
  line('M19.4 37q3.6-2.4 7 0M33.6 37q3.4-2.4 7 0', 1.8),
  red(`${oval(18.8, 48, 2.6, 1.8)}${oval(41.2, 48, 2.6, 1.8)}`),
  line('M26 51.4q4 3 8 0', 2),
  ...edged('M13 34V24C18 19 42 19 47 24V34Q30 29 13 34Z', 'red', 2.4),
  cut(`${oval(30, 26.4, 2.6, 3)}${oval(20.6, 27.6, 1.6)}${oval(39.4, 27.6, 1.6)}`),
  black('M3 11L30 6L57 11V16.4L30 21L3 16.4Z'),
  line('M9 13.4L30 9.6L51 13.4', 1.6, 'paper'),
  line('M7 16V31M12 17V27M53 16V31M48 17V27', 1.5),
  red(`${oval(7, 32, 2.2)}${oval(12, 28, 2)}${oval(53, 32, 2.2)}${oval(48, 28, 2)}`),
  black('M28 2h4v5h-4z'),
];

const pocket: Picture = [
  ...edged('M0 0C-8 0 -14 12 -12 20C-10 27 -1 26 2 19C4 14 4 6 3 0Z', 'paper', 2.4),
  black(oval(-5.4, 16.4, 3)),
  line('M-9.6 12.6l1.6 1M-1 12.4l-1.6 1.2M-10 20.4l1.6-1M-1 20.6l-1.6-1.2', 1.4),
];
/** Nhì Nghèo: two pockets inside out, and a hole in either. */
const pockets: Picture = [
  ...edged('M17 60h8v12h-10zM35 60h8l2 12h-10z', 'paper', 2.2),
  black('M14 74.6C13 71 20 70 25 71.4V75H14ZM46 74.6C47 71 40 70 35 71.4V75H46Z'),
  black('M14 9H46L50 60L34 62L30 34L26 62L10 60Z'),
  ...edged('M14 6H46V14H14Z', 'red', 2.2),
  line('M30 14V26', 1.7, 'paper'),
  line('M27 7C24 16 20 14 21 20M33 7C35 13 38 13 37 18', 2.2, 'paper'),
  red('M34 42h9.4v9h-9zM15 47h8v7h-8.6z'),
  line('M33 41.4h11.4v10.6h-10.4zM14 46h10v9h-10.8z', 1.3, 'paper'),
  ...put(pocket, { x: 15, y: 19 }),
  ...put(pocket, { x: 45, y: 19, mirrored: true }),
];

const cock: Picture = [
  line('M14 26V33M19 26V33M11.6 33.6h5M16.8 33.6h5', 2),
  black('M9 24C1 23 -2 13 1 4C3.4 10 6 14 10 15Z'),
  red('M9 19C4 15 3 7 7 1C7.6 8 10 12 14 14Z'),
  line('M9 19C4 15 3 7 7 1C7.6 8 10 12 14 14', 1.6),
  black(
    'M8 17C9 13 14 14 17 12C18.4 9 17.4 6 20 4C23 2 26 4 26 7L31 3.4L28.4 8.4L32 9.4L26.4 10.6' +
      'C27 16 27 20 23 24C18 29 9 28 7.6 22C7.2 20 7.4 18.6 8 17Z',
  ),
  red('M18.6 5C16 2 18.6 0 20.2 1.6C20.4 -1.6 23.6 -1.4 23.4 1.4C25.6 -0.4 27.6 2 26 4.4Z'),
  red(oval(25.6, 13.4, 1.9, 2.8)),
  cut(oval(22.8, 6.6, 1.3)),
  line('M11 19.4C14 23.4 18 23 20.6 18.6M13.4 18C15 20 17 19.8 18.4 17.4', 1.6, 'paper'),
];
/** Ba Gà: three gentlemen who are up before everybody else. */
const cocks: Picture = [
  ...put(cock, { x: 13, y: 3, scale: 1.06 }),
  ...put(cock, { x: 29.4, y: 39.4, mirrored: true, scale: 0.92 }),
  ...put(cock, { x: 31, y: 39.4, scale: 0.92 }),
  line('M4 74.4H56', 2),
];

const book = (ink: 'black' | 'red'): Picture => [
  ...edged('M5 0H48V14.6H5C-1 12 -1 2.6 5 0Z', ink, 2.2),
  cut('M7 3.4H49V11.2H7C4.4 9.4 4.4 5.2 7 3.4Z'),
  line('M9 6H49M9 8.7H49', 1.1),
  line('M49 0V14.6', 2.2),
];
/** Tứ Sách: four that have lain beside the bed all summer. */
const books: Picture = [
  ...put(book('black'), { x: 5, y: 58.6 }),
  ...put(book('red'), { x: 9, y: 42.4, turn: -2 }),
  ...put(book('black'), { x: 2.4, y: 24, turn: 3 }),
  ...put(book('red'), { x: 8, y: 8.4, turn: -3 }),
  red('M36 22h5v11l-2.5-2.4L36 33zM15 55.6h5v10l-2.5-2.4L15 65.6z'),
  line('M36 22h5v11l-2.5-2.4L36 33zM15 55.6h5v10l-2.5-2.4L15 65.6z', 1.2),
];

/** One of those who wait for the rain to stop: `hair` is what they have on their heads. */
const waiting = (hair: string, smile = 'M-2.6 3q2.6 2 5.2 0'): Picture => [
  ...edged(oval(0, 0, 7, 7.4), 'paper', 2),
  black(hair),
  black(`${oval(-2.6, 0, 1.1, 1.3)}${oval(2.6, 0, 1.1, 1.3)}`),
  line(smile, 1.5, 'red'),
];
const FRINGE = 'M-7.6 -0.6C-8 -10 8 -10 7.6 -0.6Q4 -4 0 -3.4T-7.6 -0.6Z';
const TUFT = 'M-7 -3C-5 -9 5 -9 7 -3Q0 -6 -7 -3ZM-1.4 -12h2.8v5h-2.8z';
const BUN = `M-7.6 -0.6C-8 -9 8 -9 7.6 -0.6Q0 -6 -7.6 -0.6Z${oval(0, -9.4, 3.2, 2.6)}`;
/** Năm Dụm: five under one roof, close together. */
const huddle: Picture = [
  line(
    'M5 25L2 33M9 28L6 36M5 40L2 48M9 44L7 51M55 25L58 33M51 28L54 36M55 40L58 48M51 44L53 51',
    2,
  ),
  black(
    'M0 21L9 3H51L60 21Q56 25 52.5 21Q48.8 25 45 21Q41.2 25 37.5 21Q33.8 25 30 21' +
      'Q26.2 25 22.5 21Q18.8 25 15 21Q11.2 25 7.5 21Q4 25 0 21Z',
  ),
  line('M12 7H48M8 14H52M20 4L17 19M30 4V19M40 4L43 19', 1.5, 'paper'),
  ...put(waiting(BUN), { x: 21.4, y: 38 }),
  ...put(waiting(FRINGE), { x: 38.6, y: 38 }),
  ...edged('M6 75C5 62 10 58 30 58C50 58 55 62 54 75Z', 'red', 2.4),
  line('M20 64q2 6 0 11M40 64q-2 6 0 11', 1.7, 'paper'),
  ...put(waiting(TUFT), { x: 13.6, y: 54 }),
  ...put(waiting(TUFT), { x: 46.4, y: 54 }),
  ...put(waiting(FRINGE, 'M-2 3.4q2 2.4 4 0'), { x: 30, y: 55 }),
];

const bearer = (ink: 'black' | 'red'): Picture => [
  line('M-1.6 16L-2.8 26M1.6 16L2.8 26', 2.4),
  { d: 'M-4.4 17L-3 7H3L4.4 17Z', ink },
  line('M-4.4 17L-3 7H3L4.4 17Z', 1.4),
  ...edged(oval(0, 2.6, 3.4, 3.6), 'paper', 1.6),
  black('M-5.6 1.6L0 -3.6L5.6 1.6Z'),
];
/** Sáu Bưởng: six pairs of shoulders under the chair of the communal house. */
const bearers: Picture = [
  ...edged('M17 22H43V41H17Z', 'red', 2.4),
  ...edged('M21 26H39V41H21Z', 'paper', 1.8),
  red('M21 26H39Q36 33 30.6 27.4Q24 33 21 26Z'),
  line('M21 26Q24 33 30 27.4Q36 33 39 26', 1.5),
  ...edged(oval(30, 36, 3, 3.6), 'red', 1.6),
  black('M5 22C13 20 17 14 19 8H41C43 14 47 20 55 22L52 25.4H8Z'),
  black('M27.6 1.6h4.8v7h-4.8z'),
  red(oval(30, 2.6, 2.8)),
  line('M22.6 11L16 21M30 11V21M37.4 11L44 21', 1.6, 'paper'),
  black('M0 40.4H60V45H0Z'),
  red(`${oval(1.6, 42.7, 2.4, 3.2)}${oval(58.4, 42.7, 2.4, 3.2)}`),
  ...several(6, (index) =>
    put(bearer(index % 2 === 0 ? 'black' : 'red'), { x: 5.4 + index * 9.84, y: 48.6 }),
  ),
];

/** Bảy Thưa: arms folded, head down, and "dạ" seven times. */
const bow: Picture = [
  black('M33 44H46L48 72H39.6L39 56L37 72H28.6Z'),
  black('M26 71h11.4v4h-12.4zM38.4 71h11v4h-11z'),
  ...edged('M47 46C48 32 40 25 27 26L20 35L24 43C31 42 33 45 34 48Z', 'red', 2.4),
  ...edged('M22 33C15 35 13 43 17 47C21 50 30 48 34 44L31 38C28 41 24 42 22 40Z', 'red', 2.2),
  ...edged(oval(33.6, 41.6, 2.8), 'paper', 1.8),
  black('M4 34C1 23 9 16 18 18C26 19 28 27 25 33C22 38 6 41 4 34Z'),
  cut('M6 33.4C6 30 10 28 15 29.4C20 30.4 23 32 21.4 35.4C19 39.6 8 40 6 33.4Z'),
  line('M9.4 33.6q1.6 1.6 3.4 0.4M15.6 34.6q1.6 1.4 3.2 0', 1.5),
  line('M12 37.4q1.8 0.8 3.4 0', 1.3, 'red'),
  ...several(7, (index) => {
    const angle = ((152 - index * 23) / 180) * Math.PI;
    const at = (radius: number): string =>
      point(29 + Math.cos(angle) * radius, 27 - Math.sin(angle) * radius);
    return [line(`M${at(18)}L${at(25)}`, 3.6, 'red'), line(`M${at(16)}L${at(17)}`, 2.4)];
  }),
];

const duckling: Picture = [
  line('M7 12.4V16M10.6 12.4V16', 1.6),
  ...edged(
    'M1 6.4C3 7.6 6 7 8 5C7.6 1 10 -0.6 12.6 0C15.4 0.6 16 3.4 15 6C16 11 12.6 13 8.4 13C3.6 13 1 10.6 1 6.4Z',
    'paper',
    1.9,
  ),
  red('M15.2 2L19.6 3.6L15 5.4Z'),
  black(oval(12.6, 3, 1)),
  line('M5 9q3 2 6-0.4', 1.4),
];
/** Tám Dừng: a wheel with eight spokes that stands still once more. */
const stops: Picture = [
  line('M33 26L22 3H12M22 3L30 2', 4),
  black('M8 0.6h7v5h-7z'),
  ...edged(oval(33, 30, 21.4), 'paper', 5.4),
  ...several(8, (index) => {
    const angle = (index / 8) * Math.PI * 2 + 0.2;
    const [x, y] = [33 + Math.cos(angle) * 19, 30 + Math.sin(angle) * 19];
    return [line(`M33 30L${point(x, y)}`, 1.9)];
  }),
  ...edged(oval(33, 30, 4.2), 'red', 2.2),
  line('M33 30L21 5', 4),
  ...edged('M4 21L11.6 17.4L14.4 25.6L7 29Z', 'red', 2),
  line('M2 35L7.6 36M4 42L9.6 41.4M7 49L12 47', 2.2),
  black('M0 73.6H60V76H0Z'),
  ...each(duckling, [
    { x: 0.6, y: 57.6 },
    { x: 20.6, y: 57.6 },
    { x: 40.4, y: 57.6 },
  ]),
];

/** Cửu Chùa: nine roofs, one over the other, and the sun behind them. */
const tower: Picture = [
  red(oval(45, 17, 11.4)),
  line('M2 26q4-3 8 0t8 0M46 38q4-3 8 0', 1.8),
  ...several(9, (index) => {
    const [y, wide] = [68.6 - index * 6.5, 25 - index * 1.85];
    const [left, right] = [30 - wide, 30 + wide];
    const inner = wide * 0.62;
    const roof =
      `M${point(left, y - 2.4)}Q${point(30 - inner, y - 1.8)} ${point(30 - inner + 1, y - 5)}` +
      `H${String(Math.round(30 + inner - 1))}Q${point(30 + inner, y - 1.8)} ${point(right, y - 2.4)}` +
      `L${point(right - 2.2, y + 0.8)}H${String(Math.round(left + 2.2))}Z`;
    const wall = `M${point(30 - inner, y)}h${point(inner * 2, 0).split(' ')[0] ?? ''}v3h-${point(inner * 2, 0).split(' ')[0] ?? ''}z`;
    return [{ d: wall, ink: index % 2 === 0 ? 'red' : 'paper' }, line(wall, 1.2), black(roof)];
  }),
  black('M27.6 12.4L30 0L32.4 12.4Z'),
  red(oval(30, 7.4, 2.6, 1.7)),
  black('M4 71.6H56V75.4H4Z'),
  ...edged('M27 71.6V69.4C27 66.6 33 66.6 33 69.4V71.6Z', 'paper', 1.2),
];

export const SACH = {
  ...{ tu: prince, ngheo: pockets, ga: cocks, sach: books, dum: huddle },
  ...{ buong: bearers, thua: bow, dung: stops, chua: tower },
} as const satisfies Partial<Record<ChoiCard, Picture>>;
