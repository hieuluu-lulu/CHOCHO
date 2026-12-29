import {
  AdditiveBlending,
  BackSide,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  type BufferGeometry,
  type Camera,
} from 'three';
import type { CameraPose } from '../../../../shared/photo';
import { BODY_ORDER, CONTOUR_ORDER, createContour, createToneRamp } from '../celShading';
import {
  createBackGeometry,
  createBellowsGeometry,
  createFrontGeometry,
  createGlowGeometry,
  createHubGeometry,
  createLampGeometry,
  createLegGeometry,
  DRAW,
  FLASH,
  LAMP,
  LEG,
  LENS_UP,
} from './tripodModel';

const CONTOUR_WIDTH = 0.008;
/** Folded up a leg is this share as long. */
const FOLDED = 0.5;
/** The lamp and its glow, the flash and the light round it: so large, in meters. */
const GLOW = { lamp: 0.12, flash: 1.5 } as const;
const UNLIT = '#5E1512';
const LIT = '#FF3B2F';

/** What every camera in a scene is made of; whoever makes it disposes of it. */
export class TripodParts {
  readonly #tones = createToneRamp();
  readonly #paint = new MeshToonMaterial({
    vertexColors: true,
    gradientMap: this.#tones,
    side: DoubleSide,
  });
  readonly #line = new MeshBasicMaterial({ color: '#4A3327', side: BackSide, depthWrite: false });
  readonly #shine = new MeshBasicMaterial({
    ...{ vertexColors: true, transparent: true, depthWrite: false, fog: false },
    blending: AdditiveBlending,
  });
  readonly #geometries = new Map<string, readonly [BufferGeometry, BufferGeometry | null]>();
  readonly #lamp = createLampGeometry();
  readonly #glow = createGlowGeometry();

  /** One part of a camera, with the line round it. */
  piece(name: string, create: () => BufferGeometry, outlined = true): Mesh {
    let made = this.#geometries.get(name);
    if (!made) {
      const geometry = create();
      made = [geometry, outlined ? createContour(geometry, CONTOUR_WIDTH) : null];
      this.#geometries.set(name, made);
    }
    const [geometry, contour] = made;
    const mesh = new Mesh(geometry, this.#paint);
    mesh.name = `tripod-${name}`;
    mesh.castShadow = true;
    mesh.renderOrder = BODY_ORDER;
    if (contour) {
      const outline = new Mesh(contour, this.#line);
      outline.renderOrder = CONTOUR_ORDER;
      mesh.add(outline);
    }
    return mesh;
  }

  lamp(): Mesh<BufferGeometry, MeshBasicMaterial> {
    const lamp = new Mesh(this.#lamp, new MeshBasicMaterial({ color: UNLIT }));
    lamp.renderOrder = BODY_ORDER;
    return lamp;
  }

  /** Light that is added to whatever is behind it. */
  glow(): Mesh {
    const glow = new Mesh(this.#glow, this.#shine);
    glow.renderOrder = BODY_ORDER + 1;
    glow.visible = false;
    return glow;
  }

  dispose(): void {
    for (const [geometry, contour] of this.#geometries.values()) {
      geometry.dispose();
      contour?.dispose();
    }
    for (const part of [this.#lamp, this.#glow, this.#paint, this.#line, this.#shine, this.#tones])
      part.dispose();
  }
}

/** One old camera on its three legs, folded up or standing, as it looks at somebody. */
export class TripodView {
  readonly object = new Group();
  readonly #legs: readonly Mesh[];
  /** What the camera turns and is tilted on, on top of the legs. */
  readonly #head = new Group();
  readonly #hub: Mesh;
  readonly #front: Mesh;
  readonly #bellows: Mesh;
  readonly #lamp: Mesh<BufferGeometry, MeshBasicMaterial>;
  readonly #glow: Mesh;
  readonly #flash: Mesh;

  constructor(parts: TripodParts) {
    this.object.name = 'tripod';
    this.object.visible = false;
    this.#legs = LEG.headings.map((heading) => {
      const leg = parts.piece('leg', createLegGeometry);
      leg.rotation.order = 'YXZ';
      leg.rotation.y = heading;
      return leg;
    });
    this.#hub = parts.piece('hub', createHubGeometry);
    this.#front = parts.piece('front', createFrontGeometry);
    this.#bellows = parts.piece('bellows', createBellowsGeometry, false);
    this.#bellows.position.y = LENS_UP;
    this.#lamp = parts.lamp();
    this.#lamp.position.set(LAMP.x, LAMP.y, LAMP.z);
    this.#glow = parts.glow();
    this.#glow.position.copy(this.#lamp.position);
    this.#glow.scale.setScalar(GLOW.lamp);
    this.#front.add(this.#lamp, this.#glow);
    this.#flash = parts.glow();
    this.#flash.position.set(FLASH.x, FLASH.y, FLASH.z);
    this.#head.rotation.order = 'YXZ';
    const back = parts.piece('back', createBackGeometry);
    this.#head.add(back, this.#front, this.#bellows, this.#flash);
    this.object.add(...this.#legs, this.#hub, this.#head);
  }

  /**
   * Stands there like this. `open` goes from 0, folded up, to 1; `lit` is whether the lamp is on,
   * and `flash` how much there is of the flash, 1 to 0.
   */
  show(pose: CameraPose, open: number, lit: boolean, flash: number): void {
    const { smoothstep, lerp } = MathUtils;
    const spread = smoothstep(open, 0.08, 0.5);
    const raised = smoothstep(open, 0.3, 0.62);
    const drawn = smoothstep(open, 0.6, 0.95);
    this.object.visible = true;
    this.object.position.set(pose.x, pose.y, pose.z);
    const angle = lerp(0.05, LEG.spread, spread);
    const length = lerp(FOLDED, 1, raised);
    const top = Math.cos(angle) * LEG.length * length;
    this.#legs.forEach((leg, index) => {
      leg.position.y = top;
      leg.rotation.y = pose.yaw + (LEG.headings[index] ?? 0);
      leg.rotation.x = -angle;
      leg.scale.y = length;
    });
    this.#hub.position.y = top;
    this.#head.position.y = top;
    this.#head.rotation.set(pose.pitch * drawn, pose.yaw, 0);
    const draw = lerp(0.03, DRAW, drawn);
    this.#front.position.z = -draw + 0.02;
    this.#bellows.scale.z = draw;
    this.#lamp.material.color.set(lit ? LIT : UNLIT);
    this.#glow.visible = lit;
    this.#flash.visible = flash > 0.01;
    this.#flash.scale.setScalar(Math.max(GLOW.flash * flash, 0.01));
  }

  /** The light of the lamp and of the flash looks the same from everywhere. */
  face(camera: Camera): void {
    if (!this.object.visible || !(this.#glow.visible || this.#flash.visible)) return;
    for (const light of [this.#glow, this.#flash]) {
      light.parent?.getWorldQuaternion(light.quaternion).invert();
      light.quaternion.multiply(camera.quaternion);
    }
  }

  dispose(): void {
    this.#lamp.material.dispose();
    this.object.removeFromParent();
  }
}

/** So high over the ground is the lens: where the pictures are taken from, see `PHOTO_CONFIG`. */
export const LENS_HEIGHT = Math.cos(LEG.spread) * LEG.length + LENS_UP;
