import { INKS, SHEET, type Picture } from '../data/choiArt/pen';

/**
 * Paints the picture of a card of bài chòi on a canvas, `width` wide with its top left corner
 * where the canvas has its own just now; it is as much higher as the sheet is.
 */
export function paintPicture(
  context: CanvasRenderingContext2D,
  picture: Picture,
  width: number,
): void {
  const scale = width / SHEET.width;
  context.save();
  context.scale(scale, scale);
  [context.lineCap, context.lineJoin] = ['round', 'round'];
  for (const { d, ink, line, at } of picture) {
    const path = new Path2D(d);
    context.save();
    if (at) context.transform(...at);
    if (line === undefined) {
      context.fillStyle = INKS[ink];
      context.fill(path);
    } else {
      context.strokeStyle = INKS[ink];
      context.lineWidth = line;
      context.stroke(path);
    }
    context.restore();
  }
  context.restore();
}
