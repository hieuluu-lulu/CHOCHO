import { paintPostcard, POSTCARD, POSTCARD_FONTS } from './paintPostcard';
import type { PostcardWords } from './postcardWords';

const QUALITY = 0.9;

/**
 * Makes a postcard of a picture, as a JPEG of some hundred kilobytes. All of it happens in this
 * browser. Rejects where a canvas cannot be drawn on, or not be read.
 */
export async function composePostcard(
  picture: HTMLCanvasElement,
  words: PostcardWords,
): Promise<Blob> {
  // Vietnamese letters come from a file of their own, which may not have been needed so far.
  await Promise.all(
    POSTCARD_FONTS.map((font) => document.fonts.load(font, `${words.title}${words.people}`)),
  ).catch(() => undefined);
  const card = document.createElement('canvas');
  [card.width, card.height] = [POSTCARD.width, POSTCARD.height];
  const paper = card.getContext('2d', { alpha: false });
  if (!paper) throw new Error('No canvas to paint a postcard on');
  paintPostcard(paper, picture, words);
  const blob = await toBlob(card, 'image/jpeg', QUALITY);
  // Whatever holds a canvas gives its memory back late; an empty one takes none.
  for (const each of [card, picture]) [each.width, each.height] = [0, 0];
  return blob;
}

/** The same picture as a PNG, which is all that a clipboard takes. */
export async function asPng(blob: Blob): Promise<Blob> {
  const image = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [image.width, image.height];
  canvas.getContext('2d')?.drawImage(image, 0, 0);
  image.close();
  return toBlob(canvas, 'image/png');
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`No ${type} of a canvas`));
      },
      type,
      quality,
    );
  });
}
