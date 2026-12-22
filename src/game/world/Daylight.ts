import { DirectionalLight, Group, HemisphereLight, Vector3 } from 'three';
import { GAME_CONFIG } from '../GameConfig';

/** From the lit point towards the sun: late morning, from the south-south-east. */
const TO_SUN = new Vector3(7, 20, 15);
/** Half the side of the square of ground that receives shadows. */
const SHADOW_REACH = 22;
const UP = new Vector3(0, 1, 0);

/**
 * Late-morning daylight: a sky-and-bounce fill and one sun. The sun's shadows cover a square around
 * a point that follows the player, moved in whole shadow-map texels so the shadows never shimmer.
 */
export class Daylight {
  readonly object = new Group();
  readonly #sun = new DirectionalLight('#FFE3B3', 2.6);
  /** Axes of the shadow map on the ground, and the size of one of its texels in meters. */
  readonly #right: Vector3;
  readonly #lift: Vector3;
  readonly #texel: number;
  readonly #center = new Vector3();

  constructor() {
    const { shadowMapSize, shadowSoftness } = GAME_CONFIG.rendering;
    const sun = this.#sun;
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(shadowMapSize);
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = shadowSoftness;
    const { camera } = sun.shadow;
    camera.left = -SHADOW_REACH;
    camera.right = SHADOW_REACH;
    camera.top = SHADOW_REACH;
    camera.bottom = -SHADOW_REACH;
    camera.near = 1;
    camera.far = 75;

    const towardsGround = TO_SUN.clone().normalize().negate();
    this.#right = new Vector3().crossVectors(towardsGround, UP).normalize();
    this.#lift = new Vector3().crossVectors(this.#right, towardsGround);
    this.#texel = (SHADOW_REACH * 2) / shadowMapSize;

    this.object.name = 'daylight';
    this.object.add(new HemisphereLight('#D6EAF8', '#C9B68C', 2.7), sun, sun.target);
    this.follow(0, 0);
  }

  /** Centers the shadowed square on a point of the ground. */
  follow(x: number, z: number): void {
    const center = this.#center.set(x, 0, z);
    // Snap along the shadow map's own axes; snapping in world axes would still shimmer.
    const across = center.dot(this.#right);
    const along = center.dot(this.#lift);
    center
      .addScaledVector(this.#right, snap(across, this.#texel) - across)
      .addScaledVector(this.#lift, snap(along, this.#texel) - along);
    this.#sun.target.position.copy(center);
    this.#sun.position.copy(center).add(TO_SUN);
  }

  /** The point the shadows are currently centered on. */
  get center(): Vector3 {
    return this.#center;
  }
}

function snap(value: number, step: number): number {
  return Math.round(value / step) * step;
}
