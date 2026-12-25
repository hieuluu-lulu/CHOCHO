import {
  BackSide,
  BufferGeometry,
  CircleGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../data/palette';
import { SKY_ORDER } from '../entities/celShading';
import { colorAt, daytimeColors, nightfall } from './daytime';

/** Just inside the camera's far plane, and so behind everything there is. */
const RADIUS = 180;
const CLOUD_COUNT = 10;
/** Radians per second that the cloud layer turns around the world. */
const CLOUD_DRIFT = 0.004;
/** What the clouds are tinted with: by day, in the evening and at night. */
const CLOUD_TINTS = daytimeColors('#FFFFFF', '#FFCFA8', '#33467A');
const HORIZON = daytimeColors(PALETTE.skyHorizon, PALETTE.duskHorizon, PALETTE.nightHorizon);
const MIDDLE = daytimeColors(PALETTE.skyHigh, PALETTE.duskHigh, PALETTE.nightHigh);
const ZENITH = daytimeColors(PALETTE.skyZenith, PALETTE.duskZenith, PALETTE.nightZenith);
const STAR_COUNT = 260;
/** Where the moon stands: over the river, so that whoever looks out on it has it before them. */
const TOWARDS_MOON = new Vector3(-0.86, 0.42, 0.18).normalize();

/**
 * Gradient sky dome with slowly drifting low-poly clouds: two draw calls, no textures; at night
 * the moon and the stars are two more. It goes
 * with whoever looks at it, so that nobody gets nearer to its edge, let alone past it.
 */
export class Sky {
  readonly object = new Group();
  readonly #dome: SphereGeometry;
  readonly #clouds: Mesh<BufferGeometry, MeshBasicMaterial>;
  readonly #stars: Points<BufferGeometry, PointsMaterial>;
  readonly #moon: Mesh<CircleGeometry, MeshBasicMaterial>;
  #dusk = 0;

  constructor(random: () => number) {
    const unlit = { vertexColors: true, fog: false } as const;
    this.#dome = createDome();
    const dome = new Mesh(
      this.#dome,
      new MeshBasicMaterial({ ...unlit, side: BackSide, depthWrite: false }),
    );
    // After the scenery: only what it leaves of the picture has to be filled.
    dome.renderOrder = SKY_ORDER;
    this.#clouds = new Mesh(createClouds(random), new MeshBasicMaterial(unlit));
    this.#stars = createStars(random);
    this.#moon = new Mesh(
      new CircleGeometry(7, 28),
      new MeshBasicMaterial({ color: '#FFF6D8', fog: false, transparent: true, depthWrite: false }),
    );
    this.#moon.position.copy(TOWARDS_MOON).multiplyScalar(RADIUS * 0.95);
    this.#moon.lookAt(0, 0, 0);
    for (const light of [this.#stars, this.#moon]) {
      light.renderOrder = SKY_ORDER;
      light.visible = false;
    }
    this.object.name = 'sky';
    this.object.add(dome, this.#clouds, this.#stars, this.#moon);
  }

  /** Turns the sky from late morning, 0, to evening, 1, and night, 2. */
  setDusk(dusk: number): void {
    if (dusk === this.#dusk) return;
    this.#dusk = dusk;
    paintDome(this.#dome, dusk);
    colorAt(this.#clouds.material.color, CLOUD_TINTS, dusk);
    const night = nightfall(dusk);
    for (const { material } of [this.#stars, this.#moon]) material.opacity = night;
    this.#stars.visible = this.#moon.visible = night > 0;
  }

  /** Poses the clouds for a point in simulation time (seconds), over someone at a place. */
  pose(time: number, around: { readonly x: number; readonly z: number }): void {
    this.object.position.set(around.x, 0, around.z);
    this.#clouds.rotation.y = time * CLOUD_DRIFT;
  }
}

function createDome(): SphereGeometry {
  const geometry = new SphereGeometry(RADIUS, 24, 14);
  const { count } = geometry.getAttribute('position');
  geometry.setAttribute('color', new Float32BufferAttribute(new Float32Array(count * 3), 3));
  paintDome(geometry, 0);
  return geometry;
}

/** Stars over the upper part of the dome, thinner towards the horizon. */
function createStars(random: () => number): Points<BufferGeometry, PointsMaterial> {
  const spots = Array.from({ length: STAR_COUNT }, () => {
    const [angle, height] = [random() * Math.PI * 2, 0.12 + random() ** 0.8 * 0.86];
    const across = Math.sqrt(1 - height * height);
    return new Vector3(Math.cos(angle) * across, height, Math.sin(angle) * across).multiplyScalar(
      RADIUS * 0.97,
    );
  });
  return new Points(
    new BufferGeometry().setFromPoints(spots),
    new PointsMaterial({
      color: '#E8EEFF',
      size: 2.2,
      sizeAttenuation: false,
      fog: false,
      transparent: true,
      depthWrite: false,
    }),
  );
}

/** Colours the dome from the horizon up, for a time between late morning and night. */
function paintDome(geometry: SphereGeometry, dusk: number): void {
  const horizon = colorAt(new Color(), HORIZON, dusk);
  const middle = colorAt(new Color(), MIDDLE, dusk);
  const zenith = colorAt(new Color(), ZENITH, dusk);
  const color = new Color();
  const positions = geometry.getAttribute('position');
  const colors = geometry.getAttribute('color');
  for (let i = 0; i < positions.count; i += 1) {
    const height = Math.max(positions.getY(i) / RADIUS, 0);
    if (height < 0.3) color.lerpColors(horizon, middle, Math.sqrt(height / 0.3));
    else color.lerpColors(middle, zenith, (height - 0.3) / 0.7);
    colors.setXYZ(i, color.r, color.g, color.b);
  }
  colors.needsUpdate = true;
}

/** Puffs of a few flattened blobs each, white on top and shaded underneath. */
function createClouds(random: () => number): BufferGeometry {
  const top = new Color(PALETTE.cloud);
  const underside = new Color(PALETTE.cloudShade);
  const color = new Color();
  const blobs: BufferGeometry[] = [];

  for (let cloud = 0; cloud < CLOUD_COUNT; cloud += 1) {
    const angle = ((cloud + random() * 0.7) / CLOUD_COUNT) * Math.PI * 2;
    const distance = 48 + random() * 26;
    const height = 17 + random() * 12;
    const puffs = 3 + Math.floor(random() * 3);
    for (let puff = 0; puff < puffs; puff += 1) {
      const radius = 2.4 + random() * 2 - Math.abs(puff - (puffs - 1) / 2) * 0.5;
      const blob = new IcosahedronGeometry(radius, 1).scale(1.25, 0.6, 1);
      const positions = blob.getAttribute('position');
      const colors: number[] = [];
      for (let i = 0; i < positions.count; i += 1) {
        const lift = positions.getY(i) / (radius * 0.6);
        color.lerpColors(underside, top, Math.min(Math.max(lift * 0.9 + 0.6, 0), 1));
        colors.push(color.r, color.g, color.b);
      }
      blob.setAttribute('color', new Float32BufferAttribute(colors, 3));
      // Lined up across the view direction, then swung to the cloud's place in the sky.
      blob.translate((puff - (puffs - 1) / 2) * radius * 1.15, height + random() * 0.8, -distance);
      blob.rotateY(angle);
      blobs.push(blob);
    }
  }
  return mergeGeometries(blobs);
}
