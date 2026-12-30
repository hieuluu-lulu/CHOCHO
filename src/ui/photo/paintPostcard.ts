import { PHOTO_CONFIG } from '../../data/photo';
import { paintPostmark, paintStamp, STAMP } from './paintStamp';
import type { PostcardWords } from './postcardWords';

const { width: WIDE, height: HIGH } = PHOTO_CONFIG.picture;
const BORDER = 56;
/** Below the picture, for everything that is written. */
const FOOT = 286;
/** The card as a whole, in pixels. */
export const POSTCARD = { width: WIDE + BORDER * 2, height: BORDER + HIGH + FOOT } as const;

const FAMILY = "'Baloo 2', system-ui, sans-serif";
/** The fonts that have to be there before anything is written with them. */
export const POSTCARD_FONTS = [`800 40px ${FAMILY}`, `600 40px ${FAMILY}`] as const;

/** What is written, how large, and how far below the picture. */
const LINES = {
  title: { size: 82, weight: 800, down: 88, color: '#8e4635' },
  people: { size: 45, weight: 600, down: 150, color: '#263238' },
  when: { size: 38, weight: 600, down: 205, color: '#4b5a60' },
  address: { size: 32, weight: 600, down: 258, color: '#96500f' },
} as const;
/** Letters shrink down to this share of their size before a line is cut short. */
const LEAST = 0.6;

/** Paints a whole postcard: white border, picture, words, stamp and postmark. */
export function paintPostcard(
  paper: CanvasRenderingContext2D,
  picture: CanvasImageSource,
  words: PostcardWords,
): void {
  const { width, height } = POSTCARD;
  paper.fillStyle = '#fffdf7';
  paper.fillRect(0, 0, width, height);
  paper.drawImage(picture, BORDER, BORDER, WIDE, HIGH);
  // A hair of shade round it, so that a bright sky does not run into the border.
  paper.strokeStyle = 'rgb(38 50 56 / 22%)';
  paper.lineWidth = 2;
  paper.strokeRect(BORDER, BORDER, WIDE, HIGH);

  const top = BORDER + HIGH;
  const [stampX, stampY] = [width - BORDER - STAMP.width - 4, top + 34];
  const markX = stampX - 92;
  // From the left edge up to the postmark.
  const room = markX - 84 - 36 - BORDER;
  paper.textAlign = 'left';
  paper.textBaseline = 'alphabetic';
  for (const key of ['title', 'people', 'when', 'address'] as const) {
    const { size, weight, down, color } = LINES[key];
    paper.fillStyle = color;
    const line = fitLine(paper, words[key], room, size, weight);
    paper.fillText(line, BORDER + 4, top + down);
  }
  paintStamp(paper, stampX, stampY, words.stamp);
  paintPostmark(paper, markX, stampY + 96, words);
}

/** Sets the font so that a line fits, and cuts it short if not even small letters help. */
function fitLine(
  paper: CanvasRenderingContext2D,
  line: string,
  room: number,
  size: number,
  weight: number,
): string {
  const setSize = (pixels: number): number => {
    paper.font = `${String(weight)} ${String(pixels)}px ${FAMILY}`;
    return paper.measureText(line).width;
  };
  const wide = setSize(size);
  if (wide <= room) return line;
  const share = room / wide;
  if (share >= LEAST) {
    setSize(Math.floor(size * share));
    return line;
  }
  setSize(Math.floor(size * LEAST));
  const letters = Array.from(line);
  while (letters.length > 1 && paper.measureText(`${letters.join('')}…`).width > room)
    letters.pop();
  return `${letters.join('').trimEnd()}…`;
}
