import {
  CircleGeometry,
  Color,
  GridHelper,
  Group,
  Mesh,
  MeshLambertMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  type Object3D,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FIGURE_LOOKS } from '../../data/figureLooks';
import { Figure } from '../../game/entities/Figure/Figure';
import { createPose } from '../../game/entities/Player/PlayerAnimator';
import { createRenderer } from '../../game/rendering/createRenderer';
import { showHints } from '../../game/rendering/hints';
import { createDaylight, type Daylight } from '../../game/world/createDaylight';
import { disposeObject3D } from '../../utils/disposeObject3D';
import type { Pin } from '../review/reviewStore';
import { boxOf, isSeen, type StudioModel } from './model';
import { ANGLES, frame, type AngleId } from './view';

const BACKDROPS = ['#CFE3EA', '#E9C9A8', '#28324E'] as const;
const GROUND = ['#C9BF9A', '#B79E7A', '#3E4A5C'] as const;
/** No step of whatever moves is longer than this, however slow the browser is. */
const LONGEST_STEP = 1 / 20;
/** Whatever is wound on moves as in the game, in steps of this many seconds. */
const STEP = 1 / 60;
const LARGEST_PIXEL_RATIO = 2;
/** A press that moves the pointer no further than this, in pixels, is a click and no drag. */
const CLICK = 5;

/** Where a pin is in the picture, in pixels; hidden when it is behind the camera. */
export type PlacePin = (index: number, x: number, y: number, seen: boolean) => void;

/**
 * One model on a round piece of ground, in the light of the game. It is turned with the mouse,
 * and says where it was clicked on.
 */
export class Stage {
  readonly #canvas: HTMLCanvasElement;
  readonly #renderer;
  readonly #scene = new Scene();
  readonly #camera = new PerspectiveCamera(35, 1, 0.05, 400);
  readonly #controls: OrbitControls;
  readonly #ground = new Mesh(new CircleGeometry(1, 72), new MeshLambertMaterial());
  readonly #grid = new GridHelper(20, 20, '#8E7F5E', '#AFA27F');
  readonly #turntable = new Group();
  readonly #resizing: ResizeObserver;
  readonly #point = new Vector3();
  #light: Daylight | null = null;
  #dusk = 0;
  #make: (() => StudioModel) | null = null;
  #model: StudioModel | null = null;
  /** For how many seconds the model has been moving. */
  #time = 0;
  #child: Figure | null = null;
  #pins: readonly Pin[] = [];
  #placePin: PlacePin | null = null;
  #frame = 0;
  #last = 0;
  #pressed: { readonly x: number; readonly y: number } | null = null;
  /** Whether what moves is moving, and how fast. */
  playing = true;
  speed = 1;
  /** Told before every picture for how long it has been moving. */
  onFrame: ((time: number) => void) | null = null;
  /** Told of every click on the model, in its own coordinates. */
  onPick: ((point: Pin) => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    this.#renderer = createRenderer(canvas);
    showHints(this.#camera);
    this.#controls = new OrbitControls(this.#camera, canvas);
    this.#controls.enableDamping = true;
    this.#controls.dampingFactor = 0.12;
    this.#controls.maxPolarAngle = Math.PI * 0.98;
    this.#ground.rotation.x = -Math.PI / 2;
    this.#ground.position.y = -0.012;
    this.#ground.receiveShadow = true;
    this.#grid.position.y = -0.006;
    this.#scene.add(this.#ground, this.#grid, this.#turntable);
    this.setDusk(0);
    canvas.addEventListener('pointerdown', this.#press);
    canvas.addEventListener('pointerup', this.#release);
    this.#resizing = new ResizeObserver(() => {
      this.#resize();
    });
    this.#resizing.observe(canvas);
    this.#resize();
    this.#frame = requestAnimationFrame(this.#tick);
  }

  /** Takes the last one off and puts another one on. */
  show(make: () => StudioModel, { keepView = false }: { readonly keepView?: boolean } = {}): void {
    this.#make = make;
    const model = this.#start();
    const box = boxOf(model.object);
    const size = box.getSize(new Vector3());
    const reach = Math.max(Math.hypot(size.x, size.z) * 0.72, 0.6);
    this.#ground.scale.setScalar(reach);
    // One square is a meter, and ten centimeters under small things.
    this.#grid.scale.setScalar(reach < 1.5 ? 0.1 : 1);
    this.#grid.visible = reach < 16;
    const { x, z } = box.getCenter(new Vector3());
    this.#ground.position.setX(x).setZ(z);
    if (this.#light) this.#scene.remove(this.#light.object);
    const lit = Math.max(reach, 1);
    this.#light = createDaylight({
      ...{ minX: x - lit, maxX: x + lit, minZ: z - lit, maxZ: z + lit },
      height: Math.max(box.max.y, 1),
    });
    this.#light.setDusk(this.#dusk);
    this.#scene.add(this.#light.object);
    const { focus } = model;
    if (!keepView) this.#controls.target.copy(frame(this.#camera, focus?.box ?? box, focus?.from));
    this.#controls.minDistance = this.#camera.near * 3;
    this.#controls.maxDistance = this.#camera.far * 0.5;
    this.#standBeside();
  }

  /** Goes and stands on another side of it. */
  lookFrom(angle: AngleId): void {
    const from = ANGLES.find(({ id }) => id === angle)?.from;
    const model = this.#model;
    if (!model) return;
    const box = model.focus?.box ?? boxOf(model.object);
    this.#controls.target.copy(frame(this.#camera, box, from));
  }

  /** Shows how it moves from the beginning, and how it was after so many seconds. */
  seek(time: number): void {
    const model = this.#make ? this.#start() : null;
    for (; model?.step && this.#time < time; this.#time += STEP) model.step(STEP);
  }

  /** The time of the day: 0 morning, 1 evening, 2 night. */
  setDusk(dusk: number): void {
    this.#dusk = dusk;
    const [backdrop, ground] = [BACKDROPS[dusk] ?? BACKDROPS[0], GROUND[dusk] ?? GROUND[0]];
    this.#scene.background = new Color(backdrop);
    this.#ground.material.color.set(ground);
    this.#light?.setDusk(dusk);
  }

  /** The child of the game beside the model, to see how large it is. */
  setChild(beside: boolean): void {
    if (beside === (this.#child !== null)) return;
    if (beside) {
      this.#child = new Figure('beside', FIGURE_LOOKS.player);
      this.#child.applyPose(createPose());
      this.#standBeside();
      return;
    }
    if (!this.#child) return;
    this.#child.object.removeFromParent();
    this.#child.dispose();
    this.#child = null;
  }

  setPins(pins: readonly Pin[], place: PlacePin | null): void {
    this.#pins = pins;
    this.#placePin = place;
  }

  /** The picture as it is right now, as a file. */
  picture(): Promise<Blob | null> {
    this.#renderer.render(this.#scene, this.#camera);
    return new Promise((resolve) => {
      this.#canvas.toBlob(resolve, 'image/png');
    });
  }

  dispose(): void {
    cancelAnimationFrame(this.#frame);
    this.#resizing.disconnect();
    this.#canvas.removeEventListener('pointerdown', this.#press);
    this.#canvas.removeEventListener('pointerup', this.#release);
    this.setChild(false);
    this.#clear();
    this.#controls.dispose();
    disposeObject3D(this.#scene);
    this.#renderer.dispose();
  }

  #start(): StudioModel {
    this.#clear();
    if (!this.#make) throw new Error('Nothing to show.');
    const model = this.#make();
    this.#model = model;
    this.#time = 0;
    model.step?.(0);
    this.#turntable.add(model.object);
    return model;
  }

  #clear(): void {
    this.#model?.object.removeFromParent();
    this.#model?.dispose();
    this.#model = null;
  }

  #standBeside(): void {
    if (!this.#child || !this.#model) return;
    const box = boxOf(this.#model.object);
    this.#child.object.position.set(box.max.x + 0.55, 0, box.min.z + 0.2);
    this.#scene.add(this.#child.object);
  }

  #resize(): void {
    const { clientWidth, clientHeight } = this.#canvas;
    if (clientWidth === 0 || clientHeight === 0) return;
    this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio, LARGEST_PIXEL_RATIO));
    this.#renderer.setSize(clientWidth, clientHeight, false);
    this.#camera.aspect = clientWidth / clientHeight;
    this.#camera.updateProjectionMatrix();
  }

  readonly #tick = (now: number): void => {
    this.#frame = requestAnimationFrame(this.#tick);
    const dt = Math.min((now - this.#last) / 1000, LONGEST_STEP);
    this.#last = now;
    if (this.playing && this.#model?.step) {
      this.#model.step(dt * this.speed);
      this.#time += dt * this.speed;
    }
    this.onFrame?.(this.#time);
    this.#controls.update();
    this.#renderer.render(this.#scene, this.#camera);
    this.#showPins();
  };

  #showPins(): void {
    const { clientWidth, clientHeight } = this.#canvas;
    this.#pins.forEach(({ x, y, z }, index) => {
      this.#turntable.localToWorld(this.#point.set(x, y, z)).project(this.#camera);
      const seen = this.#point.z < 1;
      const [left, top] = [(this.#point.x + 1) / 2, (1 - this.#point.y) / 2];
      this.#placePin?.(index, left * clientWidth, top * clientHeight, seen);
    });
  }

  readonly #press = ({ clientX, clientY }: PointerEvent): void => {
    this.#pressed = { x: clientX, y: clientY };
  };

  readonly #release = ({ clientX, clientY }: PointerEvent): void => {
    const from = this.#pressed;
    this.#pressed = null;
    if (!from || Math.hypot(clientX - from.x, clientY - from.y) > CLICK) return;
    const at = this.#hit(clientX, clientY);
    if (at) this.onPick?.({ x: at.x, y: at.y, z: at.z, text: '' });
  };

  /** The nearest spot of the model under a point of the window. */
  #hit(clientX: number, clientY: number): Vector3 | null {
    if (!this.#model) return null;
    const { left, top, width, height } = this.#canvas.getBoundingClientRect();
    const across = ((clientX - left) / width) * 2 - 1;
    const up = 1 - ((clientY - top) / height) * 2;
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2(across, up), this.#camera);
    const seen: Object3D[] = [];
    this.#model.object.traverseVisible((each) => {
      // The dark line round a figure is an inside-out copy of it: it would be hit behind it.
      if (each instanceof Mesh && isSeen(each as Mesh) && !each.name.includes('contour'))
        seen.push(each);
    });
    const [hit] = ray.intersectObjects(seen, false);
    return hit ? this.#turntable.worldToLocal(hit.point.clone()) : null;
  }
}
