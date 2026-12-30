import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MathUtils,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  Points,
} from 'three';
import { CandleLight } from '../../entities/Story/lanternModels';
import type { LightSpot } from '../WorldBuilder';

/** People light their lamps while the evening grows dark: the first at the one, all by the other. */
const LIT = { from: 0.55, full: 1.15 } as const;
/** A lamp behind a window, and a bulb in the open. */
const WINDOW = '#FFC05E';
const BULB = '#FFCB82';
const GLOW = { size: 1.5, opacity: 0.9 } as const;
/** How strongly the circle on the ground shows. */
const POOL = 0.6;
/** Just over the ground, so that the two do not fight for the same pixels. */
const LIFT = 0.035;

/**
 * What burns in the village at night: windows, the lamps at doors, on poles and over the market, and
 * the circles of light under them. It is painted light, in three draws for the whole land, and by day
 * there is nothing of it.
 */
export class NightLights {
  readonly object = new Group();
  readonly #light = new CandleLight(GLOW.size, BULB);
  readonly #window = new MeshBasicMaterial({ color: WINDOW, transparent: true });
  #dusk = 0;
  /** How many of the lamps behind windows are out, from 0 to 1. */
  #out = 0;

  constructor(spots: readonly LightSpot[]) {
    // The haze takes these like whatever they hang on; the lanterns of the story shine through it.
    this.#light.air.fog = true;
    this.#light.pool.fog = true;
    const pose = new Object3D();
    const panes = spots.filter((spot) => spot.kind === 'pane');
    const pools = spots.filter((spot) => spot.kind === 'pool');
    const glows = spots.filter((spot) => spot.kind === 'glow');

    // A plane looks towards +Z, and a window towards -Z.
    const pane = new PlaneGeometry(1, 1).rotateY(Math.PI);
    const windows = new InstancedMesh(pane, this.#window, panes.length);
    panes.forEach(({ x, y, z, yaw, width, height }, index) => {
      pose.position.set(x, y, z);
      pose.rotation.set(0, yaw, 0);
      pose.scale.set(width, height, 1);
      pose.updateMatrix();
      windows.setMatrixAt(index, pose.matrix);
    });
    const ground = new InstancedMesh(CandleLight.disc(1), this.#light.pool, pools.length);
    pools.forEach(({ x, y, z, radius }, index) => {
      pose.position.set(x, y + LIFT, z);
      pose.rotation.set(0, 0, 0);
      pose.scale.set(radius, 1, radius);
      pose.updateMatrix();
      ground.setMatrixAt(index, pose.matrix);
    });
    const air = new BufferGeometry().setAttribute(
      'position',
      new Float32BufferAttribute(
        glows.flatMap(({ x, y, z }) => [x, y, z]),
        3,
      ),
    );
    this.object.name = 'night-lights';
    this.object.add(windows, ground, new Points(air, this.#light.air));
    for (const child of this.object.children) child.frustumCulled = false;
    this.#show(0);
  }

  /** Lights the lamps as it gets dark: 0 is late morning, 1 the evening, 2 the night. */
  setDusk(dusk: number): void {
    if (dusk === this.#dusk) return;
    this.#dusk = dusk;
    this.#show(MathUtils.smoothstep(dusk, LIT.from, LIT.full));
  }

  /** Whoever goes to bed puts out the lamp behind the window; those at doors and lanes burn on. */
  putOut(share: number): void {
    if (share === this.#out) return;
    this.#out = share;
    this.#show(MathUtils.smoothstep(this.#dusk, LIT.from, LIT.full));
  }

  /** They are there again, as far as it is dark enough; for whoever has taken them away. */
  show(): void {
    this.object.visible = this.#dusk > LIT.from;
  }

  #show(lit: number): void {
    this.object.visible = lit > 0;
    this.#window.opacity = lit * (1 - this.#out);
    this.#light.air.opacity = lit * GLOW.opacity;
    this.#light.pool.opacity = lit * POOL;
  }
}
