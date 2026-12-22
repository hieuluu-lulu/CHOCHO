import { CanvasTexture, SRGBColorSpace, type Texture } from 'three';
import { SIGNS, type SignDefinition, type SignId, type SignStyle } from '../../data/signs';

export const SIGN_ATLAS_SIZE = 1024;
const DEFAULT_DENSITY = 128;
const GAP = 4;
/** The UI's display face; the stylesheet declares it. */
const FONT = '800 {size}px "Baloo 2", sans-serif';

export interface PixelRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Part of a texture, in UV coordinates. */
export interface UvRect {
  readonly u0: number;
  readonly v0: number;
  readonly u1: number;
  readonly v1: number;
}

export type SignRegions = Readonly<Record<SignId, UvRect>>;

/** All signs of the world painted into one texture, and where each of them sits. */
export interface SignAtlas {
  readonly texture: Texture;
  readonly regions: SignRegions;
}

/** Packs the signs into rows, tallest first. Needs no canvas, so it can be checked in isolation. */
export function layoutSignAtlas(
  signs: Readonly<Record<string, SignDefinition>> = SIGNS,
): Record<string, PixelRect> {
  const sized = Object.entries(signs)
    .map(([id, sign]) => {
      const density = sign.density ?? DEFAULT_DENSITY;
      return {
        id,
        width: Math.ceil(sign.width * density),
        height: Math.ceil(sign.height * density),
      };
    })
    .sort((a, b) => b.height - a.height);

  const layout: Record<string, PixelRect> = {};
  let x = GAP;
  let y = GAP;
  let rowHeight = 0;
  for (const { id, width, height } of sized) {
    if (x + width + GAP > SIGN_ATLAS_SIZE) {
      x = GAP;
      y += rowHeight + GAP;
      rowHeight = 0;
    }
    if (x + width + GAP > SIGN_ATLAS_SIZE || y + height + GAP > SIGN_ATLAS_SIZE) {
      throw new Error(`Sign "${id}" does not fit into the atlas.`);
    }
    layout[id] = { x, y, width, height };
    x += width + GAP;
    rowHeight = Math.max(rowHeight, height);
  }
  return layout;
}

/** UV regions of the default signs, inset by half a texel so neighbours never bleed in. */
export function createSignRegions(): SignRegions {
  const regions = Object.entries(layoutSignAtlas()).map(([id, rect]) => [
    id,
    {
      u0: (rect.x + 0.5) / SIGN_ATLAS_SIZE,
      u1: (rect.x + rect.width - 0.5) / SIGN_ATLAS_SIZE,
      // Canvas rows run downwards, texture coordinates upwards.
      v0: 1 - (rect.y + rect.height - 0.5) / SIGN_ATLAS_SIZE,
      v1: 1 - (rect.y + 0.5) / SIGN_ATLAS_SIZE,
    },
  ]);
  // The layout has exactly one entry per sign id.
  return Object.fromEntries(regions) as SignRegions;
}

interface Paint {
  readonly background: string;
  readonly text: string;
  readonly border?: string;
}

const PAINTS: Readonly<Record<SignStyle, Paint>> = {
  lacquer: { background: '#2F6F68', text: '#F2C75B' },
  shop: { background: '#C8402F', text: '#FFF1BF', border: '#F2C75B' },
  shopBlue: { background: '#F7F1E3', text: '#1F5FA8', border: '#1F5FA8' },
  street: { background: '#1F5FA8', text: '#FFFFFF', border: '#FFFFFF' },
  warning: { background: '#F6D55C', text: '#B3261E', border: '#B3261E' },
  stencil: { background: '#F1E7CC', text: '#B3261E' },
  hand: { background: '#F7F1E3', text: '#B3261E', border: '#8A6238' },
  note: { background: '#FFFDF2', text: '#8C8B82' },
};

/** Paints every sign with the UI's display font. Browser only: it needs a 2D canvas. */
export async function createSignAtlas(): Promise<SignAtlas> {
  const text = Object.values(SIGNS)
    .flatMap((sign) => sign.lines)
    .join('');
  try {
    await document.fonts.load(FONT.replace('{size}', '64'), text);
  } catch {
    // Without the web font the signs are painted in the fallback face, which is still legible.
  }

  const canvas = document.createElement('canvas');
  canvas.width = SIGN_ATLAS_SIZE;
  canvas.height = SIGN_ATLAS_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is not available.');

  const layout = layoutSignAtlas();
  for (const [id, sign] of Object.entries(SIGNS)) {
    const rect = layout[id];
    if (rect) paintSign(context, rect, sign);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, regions: createSignRegions() };
}

function paintSign(context: CanvasRenderingContext2D, rect: PixelRect, sign: SignDefinition): void {
  const paint = PAINTS[sign.style];
  context.fillStyle = paint.background;
  context.fillRect(rect.x, rect.y, rect.width, rect.height);
  if (paint.border) {
    const line = Math.max(Math.round(rect.height * 0.06), 2);
    context.strokeStyle = paint.border;
    context.lineWidth = line;
    context.strokeRect(rect.x + line, rect.y + line, rect.width - line * 2, rect.height - line * 2);
  }

  if (sign.lines.length === 0) {
    paintScribbles(context, rect, paint.text);
    return;
  }
  const lineHeight = rect.height / sign.lines.length;
  let size = Math.floor(lineHeight * 0.7);
  context.font = FONT.replace('{size}', String(size));
  const widest = Math.max(...sign.lines.map((line) => context.measureText(line).width));
  const room = rect.width * 0.86;
  if (widest > room) size = Math.floor((size * room) / widest);

  context.font = FONT.replace('{size}', String(size));
  context.fillStyle = paint.text;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  sign.lines.forEach((line, index) => {
    // The face sits low in its line box; nudge it up so capitals look centered.
    const y = rect.y + lineHeight * (index + 0.5) + size * 0.06;
    context.fillText(line, rect.x + rect.width / 2, y);
  });
}

/** Rows of strokes that read as handwriting from a distance. */
function paintScribbles(context: CanvasRenderingContext2D, rect: PixelRect, color: string): void {
  context.strokeStyle = color;
  context.lineWidth = Math.max(rect.height * 0.025, 1.5);
  const rows = 6;
  for (let row = 1; row <= rows; row += 1) {
    const y = rect.y + (rect.height * row) / (rows + 1);
    const length = rect.width * (0.5 + ((row * 37) % 30) / 100);
    context.beginPath();
    context.moveTo(rect.x + rect.width * 0.12, y);
    context.lineTo(rect.x + rect.width * 0.12 + length, y);
    context.stroke();
  }
}
