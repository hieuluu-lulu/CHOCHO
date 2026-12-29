import {
  BoxGeometry,
  CanvasTexture,
  Group,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  MeshToonMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import type { Fixture, NameBoardPlace } from '../../pastimes/HomePlaces';
import { createToneRamp } from '../celShading';

/** A board, its frame, and the two cords by which it hangs from whatever is above it. */
export const NAME_BOARD = { width: 0.88, height: 0.44, depth: 0.035, frame: 0.03 } as const;
const CORD = { length: 0.12, thick: 0.02, apart: 0.6 } as const;
/** The arm reaches past the outer cord by this much. */
const ARM = { thick: 0.07, past: 0.14 } as const;
/** Twice as wide as high, like the board. */
const SIZE = { width: 512, height: 256 } as const;
const MARGIN = 34;
const FONT = "'Baloo 2', system-ui, sans-serif";
const SMALL = `700 62px ${FONT}`;
const LARGE = `800 124px ${FONT}`;

/**
 * What it says, a small line above a large one. Signs of the village are Vietnamese in every
 * language of the game. Somebody without a name lives there all the same.
 */
export function wordsFor(name: string): readonly [string, string] {
  return name === '' ? ['Đây là', 'Nhà mình'] : ['Nhà của', name];
}

/**
 * The boards at the gate of the player's home that say whose it is, painted on both sides. Whoever
 * is a guest among friends reads the name of whose home it is there.
 */
export class NameBoard {
  readonly object = new Group();
  readonly #tones = createToneRamp();
  readonly #wood = new MeshToonMaterial({ vertexColors: true, gradientMap: this.#tones });
  readonly #paint = new MeshLambertMaterial({ transparent: true });
  readonly #boards: Mesh;
  readonly #letters: Mesh;
  /** Null where there is nothing to draw letters on, as in a test without a browser. */
  readonly #context: CanvasRenderingContext2D | null;
  readonly #texture: CanvasTexture | null;
  readonly #words: (name: string) => readonly [string, string];
  #name: string | null = null;

  /** `words` is what stands on it for a name: a small line above a large one. */
  constructor(places: readonly NameBoardPlace[], words = wordsFor) {
    this.#words = words;
    this.object.name = 'name-board';
    const hung = (make: (place: NameBoardPlace) => BufferGeometry): BufferGeometry =>
      mergeGeometries(places.map((place) => make(place).applyMatrix4(standingAt(place))));
    this.#boards = new Mesh(hung(createBoard), this.#wood);
    this.#letters = new Mesh(hung(createFaces), this.#paint);
    this.#context = createCanvas();
    this.#texture = this.#context && new CanvasTexture(this.#context.canvas);
    this.#letters.visible = this.#texture !== null;
    this.object.add(this.#boards, this.#letters);
    if (!this.#texture) return;
    this.#texture.colorSpace = SRGBColorSpace;
    this.#texture.anisotropy = 4;
    this.#paint.map = this.#texture;
  }

  /** The name that stands on it; null before the first one. */
  get name(): string | null {
    return this.#name;
  }

  /** Writes a name on it, if it is another one. */
  show(name: string): void {
    if (name === this.#name) return;
    this.#name = name;
    this.#write();
    const words = this.#words(name);
    if (!this.#context || typeof document === 'undefined' || !('fonts' in document)) return;
    // The letters of the page may still be on their way: then it is written once more with them.
    const written = [document.fonts.load(SMALL, words[0]), document.fonts.load(LARGE, words[1])];
    void Promise.all(written).then(
      () => {
        if (this.#name === name) this.#write();
      },
      () => undefined,
    );
  }

  dispose(): void {
    this.#name = null;
    for (const { geometry } of [this.#boards, this.#letters]) geometry.dispose();
    this.#wood.dispose();
    this.#paint.dispose();
    this.#texture?.dispose();
    this.#tones.dispose();
  }

  #write(): void {
    if (!this.#context || !this.#texture || this.#name === null) return;
    const [small, large] = this.#words(this.#name);
    const context = this.#context;
    const { width, height } = SIZE;
    const room = width - 2 * MARGIN;
    context.clearRect(0, 0, width, height);
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    context.fillStyle = PALETTE.woodDark;
    context.font = SMALL;
    context.fillText(small, width / 2, 88, room);
    context.fillStyle = PALETTE.paperRed;
    context.font = LARGE;
    // A long name is made smaller rather than narrower.
    const wide = context.measureText(large).width;
    if (wide > room) context.font = LARGE.replace('124', String(Math.floor((124 * room) / wide)));
    context.fillText(large, width / 2, 200, room);
    this.#texture.needsUpdate = true;
  }
}

function standingAt({ x, y, z, yaw }: Fixture): Matrix4 {
  return new Matrix4().makeRotationY(yaw).setPosition(x, y, z);
}

/** Its lower edge is at height 0, and its front looks towards +Z. */
function createBoard({ arm }: NameBoardPlace): BufferGeometry {
  const { width, height, depth, frame } = NAME_BOARD;
  const parts: ColoredPart[] = [
    { geometry: new BoxGeometry(width, height, depth), color: PALETTE.sunlitCream, y: height / 2 },
  ];
  const rim = depth + 0.02;
  for (const side of [-1, 1]) {
    parts.push(
      {
        geometry: new BoxGeometry(width + frame * 2, frame, rim),
        color: PALETTE.woodDark,
        y: height / 2 + (side * (height + frame)) / 2,
      },
      {
        geometry: new BoxGeometry(frame, height, rim),
        color: PALETTE.woodDark,
        x: (side * (width + frame)) / 2,
        y: height / 2,
      },
      {
        geometry: new BoxGeometry(CORD.thick, CORD.length, CORD.thick),
        color: PALETTE.gateCharcoal,
        x: (side * CORD.apart) / 2,
        y: height + frame + CORD.length / 2,
      },
    );
  }
  if (arm !== undefined) {
    const out = CORD.apart / 2 + ARM.past;
    parts.push({
      geometry: new BoxGeometry(arm + out, ARM.thick, ARM.thick),
      color: PALETTE.woodDark,
      x: (out - arm) / 2,
      y: height + frame + CORD.length,
    });
  }
  return mergeColoredParts(parts);
}

/** The writing on either side, just off the board. */
function createFaces(): BufferGeometry {
  const { width, height, depth } = NAME_BOARD;
  const off = depth / 2 + 0.004;
  return mergeGeometries([
    new PlaneGeometry(width, height).translate(0, height / 2, off),
    new PlaneGeometry(width, height).rotateY(Math.PI).translate(0, height / 2, -off),
  ]);
}

function createCanvas(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [SIZE.width, SIZE.height];
  return canvas.getContext('2d');
}
