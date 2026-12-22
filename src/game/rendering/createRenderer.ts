import { NeutralToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import { GAME_CONFIG } from '../GameConfig';

export class WebGLUnavailableError extends Error {
  override readonly name = 'WebGLUnavailableError';

  constructor() {
    super('WebGL 2 is not available in this browser.');
  }
}

/**
 * Creates the renderer from an explicitly requested context, so that missing WebGL support is a
 * typed error rather than an exception buried inside Three.js.
 */
export function createRenderer(canvas: HTMLCanvasElement): WebGLRenderer {
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    depth: true,
    stencil: false,
    powerPreference: 'high-performance',
  });
  if (!context) throw new WebGLUnavailableError();

  const renderer = new WebGLRenderer({ canvas, context });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // Rolls off bright sunlit surfaces instead of clipping them, without shifting the palette's hues.
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = GAME_CONFIG.rendering.exposure;
  return renderer;
}
