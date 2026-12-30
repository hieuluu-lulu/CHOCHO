import { Color, PerspectiveCamera, Scene } from 'three';
import { createRenderer } from '../../game/rendering/createRenderer';
import { showHints } from '../../game/rendering/hints';
import { createDaylight } from '../../game/world/createDaylight';
import type { Kit } from './kit';
import { boxOf, type StudioModel } from './model';
import { frame } from './view';

const WIDTH = 232;
const HEIGHT = 176;
/** Darker than anything white, and unlike anything yellow. */
const BACKDROP = '#C3D6D8';

interface Wish {
  readonly canvas: HTMLCanvasElement;
  readonly make: (kit: Kit) => StudioModel;
}

/**
 * Small pictures of models, all drawn by one renderer that nobody sees: a page with hundreds of
 * them would be out of WebGL contexts at the sixteenth. One is drawn per frame, so that the page
 * stays quick, and only what has been scrolled to.
 */
export class Thumbnails {
  readonly #kit: Kit;
  readonly #renderer = createRenderer(document.createElement('canvas'));
  readonly #scene = new Scene();
  readonly #camera = new PerspectiveCamera(30, WIDTH / HEIGHT, 0.1, 200);
  readonly #wishes: Wish[] = [];
  #next = 0;

  constructor(kit: Kit) {
    this.#kit = kit;
    showHints(this.#camera);
    this.#renderer.setPixelRatio(1);
    this.#renderer.setSize(WIDTH * 2, HEIGHT * 2, false);
    this.#renderer.shadowMap.enabled = false;
    this.#scene.background = new Color(BACKDROP);
    const light = createDaylight({ minX: -5, maxX: 5, minZ: -5, maxZ: 5, height: 5 });
    light.setShadowMapSize(0);
    this.#scene.add(light.object);
  }

  /** Draws a model into this canvas as soon as it is its turn. Returns how to call it off. */
  ask(canvas: HTMLCanvasElement, make: (kit: Kit) => StudioModel): () => void {
    const wish = { canvas, make };
    this.#wishes.push(wish);
    if (this.#next === 0) this.#next = requestAnimationFrame(this.#draw);
    return () => {
      const at = this.#wishes.indexOf(wish);
      if (at >= 0) this.#wishes.splice(at, 1);
    };
  }

  dispose(): void {
    cancelAnimationFrame(this.#next);
    this.#wishes.length = 0;
    this.#renderer.dispose();
  }

  readonly #draw = (): void => {
    this.#next = 0;
    const wish = this.#wishes.shift();
    if (!wish) return;
    // Asked for first: a model that cannot be made must not keep the others waiting.
    this.#next = this.#wishes.length > 0 ? requestAnimationFrame(this.#draw) : 0;
    const { canvas, make } = wish;
    const model = make(this.#kit);
    model.step?.(1 / 60);
    this.#scene.add(model.object);
    const { focus } = model;
    frame(this.#camera, focus?.box ?? boxOf(model.object), focus?.from);
    this.#renderer.render(this.#scene, this.#camera);
    [canvas.width, canvas.height] = [WIDTH * 2, HEIGHT * 2];
    canvas.getContext('2d')?.drawImage(this.#renderer.domElement, 0, 0);
    canvas.dataset.drawn = 'true';
    this.#scene.remove(model.object);
    model.dispose();
  };
}
