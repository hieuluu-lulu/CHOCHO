import {
  BackSide,
  Color,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../data/palette';

const RADIUS = 90;
const CLOUD_COUNT = 10;
/** Radians per second that the cloud layer turns around the world. */
const CLOUD_DRIFT = 0.004;

/** Gradient sky dome with slowly drifting low-poly clouds: two draw calls, no textures. */
export class Sky {
  readonly object = new Group();
  readonly #clouds: Mesh;

  constructor(random: () => number) {
    const unlit = { vertexColors: true, fog: false } as const;
    const dome = new Mesh(
      createDome(),
      new MeshBasicMaterial({ ...unlit, side: BackSide, depthWrite: false }),
    );
    this.#clouds = new Mesh(createClouds(random), new MeshBasicMaterial(unlit));
    this.object.name = 'sky';
    this.object.add(dome, this.#clouds);
  }

  /** Poses the clouds for a point in simulation time (seconds). */
  pose(time: number): void {
    this.#clouds.rotation.y = time * CLOUD_DRIFT;
  }
}

function createDome(): SphereGeometry {
  const geometry = new SphereGeometry(RADIUS, 24, 14);
  const horizon = new Color(PALETTE.skyHorizon);
  const middle = new Color(PALETTE.skyHigh);
  const zenith = new Color(PALETTE.skyZenith);
  const color = new Color();
  const positions = geometry.getAttribute('position');
  const colors: number[] = [];

  for (let i = 0; i < positions.count; i += 1) {
    const height = Math.max(positions.getY(i) / RADIUS, 0);
    if (height < 0.3) color.lerpColors(horizon, middle, Math.sqrt(height / 0.3));
    else color.lerpColors(middle, zenith, (height - 0.3) / 0.7);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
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
