import {
  Color,
  DirectionalLight,
  OrthographicCamera,
  Scene,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { QUALITY_PRESETS, type QualityPreset } from '../../data/settings';
import { createRenderer } from '../../game/rendering/createRenderer';
import { showHints } from '../../game/rendering/hints';
import type { Area } from '../../game/world/Area';
import { createNeighborhood } from '../../game/world/neighborhood/createNeighborhood';
import { disposeObject3D } from '../../utils/disposeObject3D';
import type { Kit } from '../stage/kit';
import { EXTENT, OVERVIEW_SCALE, type Rect } from './view';

/** Everything is drawn, however far off; leaves of rice and blades of grass are too small to see. */
const FROM_ABOVE: QualityPreset = {
  ...QUALITY_PRESETS.high,
  ...{ viewDistance: 5000, shadowMapSize: 4096, rice: 0, lawn: 0 },
};
/** The camera hangs over the tallest thing there is, and looks down to below the river bed. */
const ABOVE = 160;
const BELOW = 40;
/** How tall the things are that throw shadows. */
const TALLEST = 32;
/** The overview is drawn in pieces of this many pixels, so that the page does not stand still. */
const PIECE = 1024;
/** What lies beyond everything, where the world has an end. */
const BEYOND = '#8db48c';
const LARGEST_PIXEL_RATIO = 2;
/** Any moment of the day will do: wind and water stand still on a map. */
const MOMENT = 12;

const breath = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** The country of the game, seen from straight above. North is up. */
export class Country {
  /** What `draw` draws on. */
  readonly canvas: HTMLCanvasElement;
  /** The whole country in one picture, with `OVERVIEW_SCALE` pixels to a meter. */
  readonly overview: HTMLCanvasElement;
  readonly #renderer: WebGLRenderer;
  readonly #scene = new Scene();
  readonly #camera = new OrthographicCamera(-1, 1, 1, -1, 1, ABOVE + BELOW);
  readonly #area: Area;
  readonly #sun: DirectionalLight | undefined;
  #gone = false;

  constructor(textures: Kit['textures']) {
    this.canvas = document.createElement('canvas');
    this.overview = document.createElement('canvas');
    this.overview.width = Math.round(EXTENT.width * OVERVIEW_SCALE);
    this.overview.height = Math.round(EXTENT.height * OVERVIEW_SCALE);
    this.#renderer = createRenderer(this.canvas);
    showHints(this.#camera);
    this.#area = createNeighborhood(textures);
    this.#area.setQuality(FROM_ABOVE);
    this.#area.setDusk(0);
    const { object } = this.#area;
    const sky = object.getObjectByName('sky');
    if (sky) sky.visible = false;
    this.#sun = object
      .getObjectByName('daylight')
      ?.children.find((light): light is DirectionalLight => light instanceof DirectionalLight);
    this.#scene.add(object);
    this.#scene.background = new Color(BEYOND);
    this.#area.pose(MOMENT, { x: 0, y: 0, z: 0 });
    // A district lends its shadow only to whoever is near it, and somebody always is.
    object.traverse((each) => {
      if (!each.layers.isEnabled(0)) each.visible = true;
    });
    this.#camera.up.set(0, 0, -1);
  }

  /** Draws the overview, piece by piece; `onPiece` hears how much of it there is. */
  async survey(onPiece: (share: number) => void): Promise<void> {
    const paper = this.overview.getContext('2d');
    if (!paper) return;
    const { width, height } = this.overview;
    const [across, down] = [Math.ceil(width / PIECE), Math.ceil(height / PIECE)];
    for (let piece = 0; piece < across * down; piece += 1) {
      await breath();
      if (this.#gone) return;
      const [left, top] = [(piece % across) * PIECE, Math.floor(piece / across) * PIECE];
      this.#shoot(
        {
          x: EXTENT.minX + left / OVERVIEW_SCALE,
          z: EXTENT.minZ + top / OVERVIEW_SCALE,
          width: PIECE / OVERVIEW_SCALE,
          height: PIECE / OVERVIEW_SCALE,
        },
        PIECE,
        PIECE,
        1,
      );
      paper.drawImage(this.canvas, left, top);
      onPiece((piece + 1) / (across * down));
    }
  }

  /** Draws a part of the country as sharply as the screen can show it, `width` pixels wide. */
  draw(part: Rect, width: number, height: number): void {
    this.#shoot(part, width, height, Math.min(window.devicePixelRatio, LARGEST_PIXEL_RATIO));
    this.canvas.style.width = `${String(width)}px`;
    this.canvas.style.height = `${String(height)}px`;
  }

  dispose(): void {
    this.#gone = true;
    disposeObject3D(this.#scene);
    this.#sun?.dispose();
    this.#renderer.dispose();
    this.#renderer.forceContextLoss();
  }

  #shoot(part: Rect, width: number, height: number, pixelRatio: number): void {
    const [x, z] = [part.x + part.width / 2, part.z + part.height / 2];
    const camera = this.#camera;
    camera.left = -part.width / 2;
    camera.right = part.width / 2;
    camera.top = part.height / 2;
    camera.bottom = -part.height / 2;
    camera.position.set(x, ABOVE, z);
    camera.lookAt(x, 0, z);
    camera.updateProjectionMatrix();
    this.#light(x, z, Math.hypot(part.width, part.height) / 2);
    this.#renderer.setPixelRatio(pixelRatio);
    this.#renderer.setSize(width, height, false);
    this.#renderer.render(this.#scene, camera);
  }

  /** Has the sun throw its shadows just where they are seen. */
  #light(x: number, z: number, reach: number): void {
    if (!this.#sun) return;
    const { position, target, shadow } = this.#sun;
    const away = position.clone().sub(target.position).normalize();
    const far = reach + TALLEST * 2;
    target.position.set(x, 0, z);
    position.copy(new Vector3(x, 0, z)).addScaledVector(away, far);
    const { camera } = shadow;
    camera.left = camera.bottom = -reach - TALLEST;
    camera.right = camera.top = reach + TALLEST;
    camera.near = 0.5;
    camera.far = far * 2;
    camera.updateProjectionMatrix();
  }
}
