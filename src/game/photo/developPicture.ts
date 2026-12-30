import type { WebGLRenderer } from 'three';
import type { GameScene } from '../../scenes/GameScene';
import { PHOTO_CONFIG } from '../../data/photo';

/**
 * Draws a scene once in the size of a photo, and copies that before the browser shows anything of
 * it: into a canvas of its own, which no frame to come wipes out. The caller puts the renderer
 * back to the size of the window. Null where canvases cannot be drawn on.
 */
export function developPicture(
  renderer: Pick<WebGLRenderer, 'render' | 'setSize' | 'setPixelRatio'>,
  source: HTMLCanvasElement,
  { scene, camera }: Pick<GameScene, 'scene' | 'camera'>,
): HTMLCanvasElement | null {
  const { width, height } = PHOTO_CONFIG.picture;
  const picture = document.createElement('canvas');
  [picture.width, picture.height] = [width, height];
  const paper = picture.getContext('2d', { alpha: false });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.render(scene, camera);
  if (!paper) return null;
  // The canvas is smaller than that where the browser has no room for more.
  paper.drawImage(source, 0, 0, source.width, source.height, 0, 0, width, height);
  return picture;
}
