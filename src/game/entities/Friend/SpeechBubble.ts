import { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace } from 'three';
import { asHint } from '../../rendering/hints';

/** Something that was said: another `id` for every time. */
export interface Said {
  readonly id: number;
  readonly text: string;
}

const SIZE = { width: 512, height: 224 } as const;
/** Height of the whole sheet as a share of the distance to it, as a name tag has it. */
const HEIGHT = 0.118;
/** In front of the whole world, and of the names. */
const BUBBLE_ORDER = 901;
const PAPER = '#FFFDF6';
const EDGE = '#B99F6B';
const INK = '#263238';
const FONT = "600 34px 'Baloo 2', system-ui, sans-serif";
const LINE = 40;
const MOST_LINES = 3;
/** It is read in so many seconds, and a little longer for every letter; then it fades. */
const TIME = { least: 3.5, perLetter: 0.07, fade: 0.4 } as const;

/**
 * What somebody has just said, on a slip of paper over their head, for as long as it takes to
 * read it. It is as large on the screen from anywhere, like the name it hangs over.
 */
export class SpeechBubble {
  /** Null where there is nothing to draw letters on, as in a test without a browser. */
  readonly object: Sprite | null = null;
  readonly #context: CanvasRenderingContext2D | null = null;
  readonly #texture: CanvasTexture | null = null;
  readonly #material: SpriteMaterial | null = null;
  /** What was heard last; undefined before anybody was listened to. */
  #heard: number | null | undefined;
  #left = 0;
  #text = '';

  /** `lift`: how far above its spot it hangs, as a share of the distance: over a name tag. */
  constructor(lift = 0) {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = SIZE.width;
    canvas.height = SIZE.height;
    this.#context = canvas.getContext('2d');
    if (!this.#context) return;
    this.#texture = new CanvasTexture(canvas);
    this.#texture.colorSpace = SRGBColorSpace;
    this.#material = new SpriteMaterial({
      map: this.#texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      sizeAttenuation: false,
      fog: false,
      toneMapped: false,
    });
    const sprite = new Sprite(this.#material);
    sprite.name = 'speech-bubble';
    // The paper is drawn at the bottom of the sheet, and its tip is on the spot.
    sprite.center.set(0.5, -lift / HEIGHT);
    sprite.scale.set((HEIGHT * SIZE.width) / SIZE.height, HEIGHT, 1);
    sprite.renderOrder = BUBBLE_ORDER;
    sprite.visible = false;
    this.object = asHint(sprite);
  }

  /** What hangs there right now; empty when nothing does. */
  get text(): string {
    return this.#left > 0 ? this.#text : '';
  }

  /**
   * Takes note of what they said last. Something new is shown; what they had said before
   * anybody listened is old news.
   */
  hear(saying: Said | null): void {
    const id = saying?.id ?? null;
    const first = this.#heard === undefined;
    if (id === this.#heard) return;
    this.#heard = id;
    if (first || !saying) return;
    this.#text = saying.text;
    this.#left = TIME.least + Array.from(saying.text).length * TIME.perLetter;
    if (this.#context) drawBubble(this.#context, saying.text);
    if (this.#texture) this.#texture.needsUpdate = true;
  }

  /** So many seconds have gone by. */
  update(seconds: number): void {
    this.#left = Math.max(this.#left - seconds, 0);
    if (this.object) this.object.visible = this.#left > 0;
    if (this.#material) this.#material.opacity = Math.min(this.#left / TIME.fade, 1);
  }

  dispose(): void {
    this.#texture?.dispose();
    this.#material?.dispose();
  }
}

/** Breaks what was said into lines that fit, the last one cut short if there are too many. */
function wrap(context: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line === '' ? word : `${line} ${word}`;
    if (line === '' || context.measureText(longer).width <= width) line = longer;
    else {
      lines.push(line);
      line = word;
    }
  }
  lines.push(line);
  if (lines.length <= MOST_LINES) return lines;
  return [...lines.slice(0, MOST_LINES - 1), `${lines[MOST_LINES - 1] ?? ''}…`];
}

/** Draws the slip at the bottom of the sheet, in the middle, with its tip pointing down. */
function drawBubble(context: CanvasRenderingContext2D, text: string): void {
  const { width, height } = SIZE;
  const [edge, gap, tip] = [5, 22, 18];
  context.clearRect(0, 0, width, height);
  context.font = FONT;
  const room = width - 2 * gap - 2 * edge;
  const lines = wrap(context, text, room);
  const widest = Math.max(...lines.map((line) => Math.min(context.measureText(line).width, room)));
  const paper = { width: Math.max(widest, 40) + 2 * gap, height: lines.length * LINE + 26 };
  const [left, top] = [(width - paper.width) / 2, height - tip - edge - paper.height];
  context.beginPath();
  context.roundRect(left, top, paper.width, paper.height, 26);
  context.moveTo(width / 2 - 14, top + paper.height - 1);
  context.lineTo(width / 2, top + paper.height + tip);
  context.lineTo(width / 2 + 14, top + paper.height - 1);
  context.fillStyle = PAPER;
  context.lineWidth = edge;
  context.strokeStyle = EDGE;
  context.lineJoin = 'round';
  context.stroke();
  context.fill();
  context.fillStyle = INK;
  context.textBaseline = 'middle';
  context.textAlign = 'center';
  lines.forEach((line, index) => {
    context.fillText(line, width / 2, top + 13 + LINE * (index + 0.5) + 3, room);
  });
}
