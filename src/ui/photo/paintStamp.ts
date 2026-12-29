import type { PostcardWords } from './postcardWords';

/** The stamp, in pixels of the postcard. */
export const STAMP = { width: 176, height: 212 } as const;
/** Its teeth. */
const TEETH = { size: 7, gap: 16 } as const;
const RIM = 13;
const FONT = "'Baloo 2', system-ui, sans-serif";

const COLORS = {
  paper: '#fffdf6',
  sky: '#f7c979',
  glow: '#fbe3a6',
  sun: '#e2603a',
  hill: '#7fa06a',
  field: '#a9bf62',
  furrow: '#8aa34f',
  roof: '#9c4430',
  ridge: '#7c3323',
  wall: '#f3dfb4',
  dog: '#7a4a24',
  ear: '#4a2c17',
  ink: '#6b3226',
  mark: 'rgb(52 60 92 / 78%)',
} as const;

type Paper = CanvasRenderingContext2D;

/** A stamp of the hamlet: the sun over the communal house, and a dog that looks at it. */
export function paintStamp(paper: Paper, x: number, y: number, word: string): void {
  const { width, height } = STAMP;
  paper.save();
  paper.translate(x, y);
  paper.rotate(0.035);
  paper.shadowColor = 'rgb(38 50 56 / 30%)';
  [paper.shadowBlur, paper.shadowOffsetY] = [8, 3];
  paper.fillStyle = COLORS.paper;
  paper.fill(outlineOf(width, height));
  paper.shadowColor = 'transparent';

  const [inner, tall] = [width - RIM * 2, height - RIM * 2];
  paper.translate(RIM, RIM);
  paper.beginPath();
  paper.rect(0, 0, inner, tall);
  paper.clip();
  paintView(paper, inner, tall);
  paper.fillStyle = COLORS.paper;
  paper.fillRect(0, tall - 34, inner, 34);
  paper.fillStyle = COLORS.ink;
  paper.font = `800 23px ${FONT}`;
  [paper.textAlign, paper.textBaseline] = ['center', 'middle'];
  paper.fillText(word, inner / 2, tall - 15, inner - 8);
  paper.restore();
}

/** Paper with a bite out of it wherever there was a hole between two stamps. */
function outlineOf(width: number, height: number): Path2D {
  const path = new Path2D();
  const { size, gap } = TEETH;
  const [across, down] = [Math.round(width / gap), Math.round(height / gap)];
  const [stepX, stepY] = [width / across, height / down];
  path.moveTo(0, 0);
  for (let i = 0; i < across; i += 1) path.arc((i + 0.5) * stepX, 0, size / 2, Math.PI, 0, true);
  path.lineTo(width, 0);
  for (let i = 0; i < down; i += 1)
    path.arc(width, (i + 0.5) * stepY, size / 2, -Math.PI / 2, Math.PI / 2, true);
  path.lineTo(width, height);
  for (let i = across; i > 0; i -= 1)
    path.arc((i - 0.5) * stepX, height, size / 2, 0, Math.PI, true);
  path.lineTo(0, height);
  for (let i = down; i > 0; i -= 1)
    path.arc(0, (i - 0.5) * stepY, size / 2, Math.PI / 2, -Math.PI / 2, true);
  path.closePath();
  return path;
}

function paintView(paper: Paper, width: number, height: number): void {
  const sky = paper.createLinearGradient(0, 0, 0, height * 0.7);
  sky.addColorStop(0, COLORS.sky);
  sky.addColorStop(1, COLORS.glow);
  paper.fillStyle = sky;
  paper.fillRect(0, 0, width, height);
  disc(paper, width * 0.7, height * 0.27, 21, COLORS.sun);
  // Hills far away, then the rice.
  shape(paper, COLORS.hill, (path) => {
    path.moveTo(0, height * 0.56);
    path.quadraticCurveTo(width * 0.22, height * 0.38, width * 0.5, height * 0.52);
    path.quadraticCurveTo(width * 0.8, height * 0.42, width, height * 0.54);
    path.lineTo(width, height);
    path.lineTo(0, height);
  });
  shape(paper, COLORS.field, (path) => {
    path.moveTo(0, height * 0.66);
    path.quadraticCurveTo(width * 0.5, height * 0.6, width, height * 0.68);
    path.lineTo(width, height);
    path.lineTo(0, height);
  });
  // The communal house, with its corners turned up.
  const [left, right, eaves] = [width * 0.06, width * 0.72, height * 0.5];
  paper.fillStyle = COLORS.wall;
  paper.fillRect(left + 12, eaves, right - left - 24, height * 0.18);
  paper.fillStyle = COLORS.ridge;
  for (const share of [0.28, 0.44, 0.6])
    paper.fillRect(left + (right - left) * share, eaves + 3, 9, height * 0.18 - 3);
  shape(paper, COLORS.roof, (path) => {
    path.moveTo(left - 5, eaves - 7);
    path.quadraticCurveTo(left + 14, eaves - 2, left + 24, height * 0.33);
    path.lineTo(right - 24, height * 0.33);
    path.quadraticCurveTo(right - 14, eaves - 2, right + 5, eaves - 7);
    path.quadraticCurveTo(right - 4, eaves + 6, right - 14, eaves + 5);
    path.lineTo(left + 14, eaves + 5);
    path.quadraticCurveTo(left + 4, eaves + 6, left - 5, eaves - 7);
  });
  paper.fillStyle = COLORS.ridge;
  paper.fillRect(left + 21, height * 0.33 - 4, right - left - 42, 6);
  paintDog(paper, width * 0.74, height * 0.8);
}

/** A dog that sits and looks at the house, with an ear that hangs and a tail that curls. */
function paintDog(paper: Paper, x: number, foot: number): void {
  paper.strokeStyle = COLORS.dog;
  [paper.lineWidth, paper.lineCap] = [6, 'round'];
  paper.beginPath();
  paper.arc(x + 19, foot - 23, 8, Math.PI * 0.75, -Math.PI * 0.35, true);
  paper.stroke();
  // Chest, back and haunch, down to the paws.
  shape(paper, COLORS.dog, (path) => {
    path.moveTo(x - 17, foot);
    path.quadraticCurveTo(x - 10, foot - 8, x - 12, foot - 20);
    path.quadraticCurveTo(x - 17, foot - 30, x - 12, foot - 42);
    path.lineTo(x + 3, foot - 44);
    path.quadraticCurveTo(x + 8, foot - 32, x + 15, foot - 22);
    path.quadraticCurveTo(x + 25, foot - 8, x + 16, foot);
  });
  disc(paper, x - 6, foot - 48, 11, COLORS.dog);
  shape(paper, COLORS.dog, (path) => {
    path.moveTo(x - 10, foot - 57);
    path.quadraticCurveTo(x - 17, foot - 52, x - 27, foot - 50);
    path.quadraticCurveTo(x - 32, foot - 47, x - 27, foot - 42);
    path.quadraticCurveTo(x - 17, foot - 38, x - 6, foot - 38);
  });
  disc(paper, x - 28, foot - 48, 2.6, COLORS.paper);
  shape(paper, COLORS.ear, (path) => {
    path.moveTo(x - 6, foot - 58);
    path.quadraticCurveTo(x + 9, foot - 60, x + 7, foot - 40);
    path.quadraticCurveTo(x - 2, foot - 39, x - 6, foot - 58);
  });
}

function shape(paper: Paper, color: string, draw: (path: Path2D) => void): void {
  const path = new Path2D();
  draw(path);
  path.closePath();
  paper.fillStyle = color;
  paper.fill(path);
}

function disc(paper: Paper, x: number, y: number, radius: number, color: string): void {
  paper.fillStyle = color;
  paper.beginPath();
  paper.arc(x, y, radius, 0, Math.PI * 2);
  paper.fill();
}

/** The mark that the post office strikes over the edge of the stamp, with the day in it. */
export function paintPostmark(
  paper: Paper,
  x: number,
  y: number,
  { postmark, postmarkDay }: Pick<PostcardWords, 'postmark' | 'postmarkDay'>,
): void {
  const radius = 84;
  paper.save();
  paper.translate(x, y);
  paper.rotate(-0.2);
  // Ink lies on what is below it.
  paper.globalCompositeOperation = 'multiply';
  [paper.strokeStyle, paper.fillStyle, paper.lineWidth] = [COLORS.mark, COLORS.mark, 4];
  for (const each of [radius, radius - 34]) {
    paper.beginPath();
    paper.arc(0, 0, each, 0, Math.PI * 2);
    paper.stroke();
  }
  [paper.textAlign, paper.textBaseline] = ['center', 'middle'];
  paper.font = `800 21px ${FONT}`;
  paper.fillText(postmarkDay, 0, 2, (radius - 38) * 2);
  // Round the rim, letter by letter, as wide as each of them is.
  paper.font = `700 19px ${FONT}`;
  const [middle, spread] = [radius - 17, 1.5];
  const letters = Array.from(postmark, (letter) => ({
    letter,
    turn: (paper.measureText(letter).width + spread) / middle,
  }));
  let angle = -letters.reduce((sum, { turn }) => sum + turn, 0) / 2;
  for (const { letter, turn } of letters) {
    paper.save();
    paper.rotate(angle + turn / 2);
    paper.fillText(letter, 0, -middle + 2);
    paper.restore();
    angle += turn;
  }
  // And the waves that keep the stamp from being used again.
  paper.lineWidth = 4;
  for (let line = -2; line <= 2; line += 1) {
    paper.beginPath();
    for (let along = 0; along <= 162; along += 6) {
      const [toX, toY] = [radius + 6 + along, line * 19 + Math.sin(along / 15) * 5];
      if (along === 0) paper.moveTo(toX, toY);
      else paper.lineTo(toX, toY);
    }
    paper.stroke();
  }
  paper.restore();
}
