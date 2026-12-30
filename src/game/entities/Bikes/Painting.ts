import { CanvasTexture, SRGBColorSpace } from 'three';

const FONT = "'Baloo 2', system-ui, sans-serif";
export const lettersOf = (size: number, weight = 800): string =>
  `${String(weight)} ${String(size)}px ${FONT}`;

type Paint = (context: CanvasRenderingContext2D, width: number, height: number) => void;

/** Something painted by hand on a board or a cloth: letters, numbers, and what is around them. */
export class Painting {
  /** Null where there is nothing to paint on, as in a test without a browser. */
  readonly texture: CanvasTexture | null;
  readonly #context: CanvasRenderingContext2D | null;
  readonly #paint: Paint;

  constructor(width: number, height: number, paint: Paint) {
    this.#paint = paint;
    this.#context = createCanvas(width, height);
    this.texture = this.#context && new CanvasTexture(this.#context.canvas);
    if (!this.texture) return;
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.renew();
    if (!('fonts' in document)) return;
    // The letters of the page may still be on their way: then it is painted once more with them.
    void document.fonts.load(lettersOf(80), 'Đ').then(
      () => {
        this.renew();
      },
      () => undefined,
    );
  }

  /** Paints it anew, for whoever has something else to say on it. */
  renew(): void {
    if (!this.#context || !this.texture) return;
    const { width, height } = this.#context.canvas;
    this.#context.clearRect(0, 0, width, height);
    this.#paint(this.#context, width, height);
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture?.dispose();
  }
}

function createCanvas(width: number, height: number): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  return canvas.getContext('2d');
}
