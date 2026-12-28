/**
 * When Tết is: the first day of the Vietnamese lunar year, worked out from the moon and the sun
 * after the published method of Jean Meeus, as Hồ Ngọc Đức applied it to the Vietnamese calendar.
 * Days begin at midnight in Vietnam (UTC+7), so in a few years it is a day before the Chinese one.
 */

const { floor, sin, PI } = Math;
const RAD = PI / 180;
const VIETNAM = 7;
/** A month of the moon, in days; and the Julian day of the new moon that they are counted from. */
const MONTH = 29.530588853;
const FIRST = 2415021;

/** The Julian day that begins at noon of a day of the Gregorian calendar. */
export function julianDay(year: number, month: number, day: number): number {
  const early = floor((14 - month) / 12);
  const [y, m] = [year + 4800 - early, month + 12 * early - 3];
  const days = day + floor((153 * m + 2) / 5) + 365 * y;
  return days + floor(y / 4) - floor(y / 100) + floor(y / 400) - 32045;
}

/** The day, in Vietnam, of the new moon with this number since 1900. */
function newMoonDay(k: number): number {
  const t = k / 1236.85;
  const [t2, t3] = [t * t, t * t * t];
  const mean =
    2415020.75933 +
    29.53058868 * k +
    0.0001178 * t2 -
    0.000000155 * t3 +
    0.00033 * sin((166.56 + 132.87 * t - 0.009173 * t2) * RAD);
  const sun = (359.2242 + 29.10535608 * k - 0.0000333 * t2 - 0.00000347 * t3) * RAD;
  const moon = (306.0253 + 385.81691806 * k + 0.0107306 * t2 + 0.00001236 * t3) * RAD;
  const node = (21.2964 + 390.67050646 * k - 0.0016528 * t2 - 0.00000239 * t3) * RAD;
  const shift =
    (0.1734 - 0.000393 * t) * sin(sun) +
    0.0021 * sin(2 * sun) -
    0.4068 * sin(moon) +
    0.0161 * sin(2 * moon) -
    0.0004 * sin(3 * moon) +
    0.0104 * sin(2 * node) -
    0.0051 * sin(sun + moon) -
    0.0074 * sin(sun - moon) +
    0.0004 * sin(2 * node + sun) -
    0.0004 * sin(2 * node - sun) -
    0.0006 * sin(2 * node + moon) +
    0.001 * sin(2 * node - moon) +
    0.0005 * sin(2 * moon + sun);
  const drift =
    t < -11
      ? 0.001 + 0.000839 * t + 0.0002261 * t2 - 0.00000845 * t3 - 0.000000081 * t * t3
      : -0.000278 + 0.000265 * t + 0.000262 * t2;
  return floor(mean + shift - drift + 0.5 + VIETNAM / 24);
}

/** In which twelfth of its way round the year the sun is at the beginning of a day in Vietnam. */
function sunTwelfth(day: number): number {
  const t = (day - 2451545.5 - VIETNAM / 24) / 36525;
  const t2 = t * t;
  const mean = 357.5291 + 35999.0503 * t - 0.0001559 * t2 - 0.00000048 * t * t2;
  const along =
    280.46645 +
    36000.76983 * t +
    0.0003032 * t2 +
    (1.9146 - 0.004817 * t - 0.000014 * t2) * sin(mean * RAD) +
    (0.019993 - 0.000101 * t) * sin(2 * mean * RAD) +
    0.00029 * sin(3 * mean * RAD);
  return floor((((along % 360) + 360) % 360) / 30);
}

/** The first day of the eleventh month: the one that has the winter solstice in it. */
function eleventhMonth(year: number): number {
  const k = floor((julianDay(year, 12, 31) - FIRST) / MONTH);
  const day = newMoonDay(k);
  return sunTwelfth(day) >= 9 ? newMoonDay(k - 1) : day;
}

/** Which month after the eleventh is the leap month: the first in which the sun does not move on. */
function leapMonthAfter(eleventh: number): number {
  const k = floor((eleventh - 2415021.076998695) / MONTH + 0.5);
  let at = 1;
  let sun = sunTwelfth(newMoonDay(k + at));
  let last = -1;
  while (sun !== last && at < 14) {
    last = sun;
    at += 1;
    sun = sunTwelfth(newMoonDay(k + at));
  }
  return at - 1;
}

/**
 * The Julian days of Tết in a year: mùng một, and the twenty-third of the last month before it,
 * on which the kitchen gods set off for heaven and everybody begins to get ready.
 */
export function lunarNewYear(year: number): { readonly first: number; readonly kitchen: number } {
  const [before, after] = [eleventhMonth(year - 1), eleventhMonth(year)];
  const k = floor(0.5 + (before - 2415021.076998695) / MONTH);
  let months = 2;
  if (after - before > 365 && months >= leapMonthAfter(before)) months += 1;
  return { first: newMoonDay(k + months), kitchen: newMoonDay(k + months - 1) + 22 };
}

const STEMS = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'] as const;
const BRANCHES = [
  ...(['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ'] as const),
  ...(['Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'] as const),
] as const;

/** What the lunar year is called that begins in a year: 2027 is Đinh Mùi, a year of the goat. */
export const lunarYearName = (year: number): string =>
  `${STEMS[(year + 6) % 10] ?? ''} ${BRANCHES[(year + 8) % 12] ?? ''}`;
