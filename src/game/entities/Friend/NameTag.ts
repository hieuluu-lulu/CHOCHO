import { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace } from 'three';
import { asHint } from '../../rendering/hints';

const SIZE = { width: 384, height: 96 } as const;
/** Height of a tag as a share of the distance to it: it is as large on the screen from anywhere. */
const HEIGHT = 0.052;
/** In front of the whole world: a friend behind a house is still found. */
const TAG_ORDER = 900;
const PAPER = '#FBF3DF';
const EDGE = '#C9A877';
const INK = '#4A3327';
const FAINT = 0.55;

/**
 * The name over a friend's head: a slip of paper in the style of the HUD, with a dot in the
 * colour of their shirt. Somebody who is not playing right now has a faint one.
 */
export class NameTag {
  /** Null where there is nothing to draw letters on, as in a test without a browser. */
  readonly object: Sprite | null;
  readonly #texture: CanvasTexture | null = null;
  readonly #material: SpriteMaterial | null = null;
  readonly #draw: (team: string | null) => void = () => undefined;
  #team: string | null = null;

  constructor(name: string, color: string) {
    this.object = null;
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = SIZE.width;
    canvas.height = SIZE.height;
    const context = canvas.getContext('2d');
    if (!context) return;
    const share = drawTag(context, name, color, null);
    this.#draw = (team) => {
      context.clearRect(0, 0, SIZE.width, SIZE.height);
      drawTag(context, name, color, team);
    };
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
    sprite.name = 'friend-name';
    // It stands on the spot it is put on. The canvas is wider than a short name's paper.
    sprite.center.set(share / 2, 0);
    sprite.scale.set((HEIGHT * SIZE.width) / SIZE.height, HEIGHT, 1);
    sprite.renderOrder = TAG_ORDER;
    this.object = asHint(sprite);
  }

  set faint(faint: boolean) {
    if (this.#material) this.#material.opacity = faint ? FAINT : 1;
  }

  /** The colour of the team they play for, for as long as they do; null for none. */
  set team(team: string | null) {
    if (team === this.#team) return;
    this.#team = team;
    this.#draw(team);
    if (this.#texture) this.#texture.needsUpdate = true;
  }

  dispose(): void {
    this.#texture?.dispose();
    this.#material?.dispose();
  }
}

/** Draws the slip at the left of the canvas and returns how much of the width it takes. */
function drawTag(
  context: CanvasRenderingContext2D,
  name: string,
  color: string,
  team: string | null,
): number {
  const { width, height } = SIZE;
  const [edge, dot, gap] = [5, 13, 24];
  context.font = "700 46px 'Baloo 2', system-ui, sans-serif";
  const letters = Math.min(context.measureText(name).width, width - 2 * gap - 3 * dot - 2 * edge);
  const paper = letters + 2 * gap + 3 * dot;
  context.beginPath();
  context.roundRect(edge, edge + 4, paper, height - 2 * edge - 8, 38);
  context.fillStyle = team ?? PAPER;
  context.fill();
  context.lineWidth = edge;
  context.strokeStyle = team === null ? EDGE : PAPER;
  context.stroke();
  context.beginPath();
  context.arc(edge + gap + dot, height / 2, dot, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
  if (team !== null) {
    // Their own colour may be that of the team: a pale ring sets it off.
    context.lineWidth = 4;
    context.strokeStyle = PAPER;
    context.stroke();
  }
  context.fillStyle = team === null ? INK : PAPER;
  context.textBaseline = 'middle';
  context.fillText(name, edge + gap + 3 * dot, height / 2 + 5, letters);
  return (paper + 2 * edge) / width;
}
