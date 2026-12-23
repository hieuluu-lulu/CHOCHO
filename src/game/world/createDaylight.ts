import { DirectionalLight, Group, HemisphereLight, Vector3 } from 'three';
import { GAME_CONFIG } from '../GameConfig';
import type { Bounds } from '../physics/CollisionWorld';

/** The part of the world that receives shadows: a stretch of ground and how tall things on it are. */
export interface LitVolume extends Bounds {
  readonly height: number;
}

/** From the ground towards the sun: late morning, in the south-east. */
const TOWARDS_SUN = new Vector3(12, 20, 12).normalize();
const UP = new Vector3(0, 1, 0);
/** Room between the shadow camera and the nearest thing it has to see. */
const NEAR = 1;

/**
 * Late-morning daylight: a sky-and-bounce fill and one sun. The sun's shadow map is fitted around
 * `lit`, so nothing of it is spent on ground that is never looked at.
 */
export function createDaylight(lit: LitVolume): Group {
  const fill = new HemisphereLight('#D6EAF8', '#C9B68C', 2.7);

  const sun = new DirectionalLight('#FFE3B3', 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(GAME_CONFIG.rendering.shadowMapSize);
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = GAME_CONFIG.rendering.shadowSoftness;
  fitShadow(sun, lit);

  const daylight = new Group();
  daylight.name = 'daylight';
  daylight.add(fill, sun, sun.target);
  return daylight;
}

/** Aims the sun at the middle of `lit` and makes its shadow camera just enclose the volume. */
function fitShadow(sun: DirectionalLight, { minX, maxX, minZ, maxZ, height }: LitVolume): void {
  const centre = new Vector3((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  // The axes of the shadow camera, which looks from the sun at the centre.
  const right = new Vector3().crossVectors(UP, TOWARDS_SUN).normalize();
  const up = new Vector3().crossVectors(TOWARDS_SUN, right);

  const corner = new Vector3();
  const { camera } = sun.shadow;
  camera.left = camera.bottom = Infinity;
  camera.right = camera.top = -Infinity;
  let nearest = Infinity;
  let farthest = -Infinity;
  for (const x of [minX, maxX]) {
    for (const z of [minZ, maxZ]) {
      for (const y of [0, height]) {
        corner.set(x, y, z).sub(centre);
        camera.left = Math.min(camera.left, corner.dot(right));
        camera.right = Math.max(camera.right, corner.dot(right));
        camera.bottom = Math.min(camera.bottom, corner.dot(up));
        camera.top = Math.max(camera.top, corner.dot(up));
        // How far towards the sun the corner lies.
        nearest = Math.min(nearest, -corner.dot(TOWARDS_SUN));
        farthest = Math.max(farthest, -corner.dot(TOWARDS_SUN));
      }
    }
  }
  const distance = NEAR - nearest;
  sun.position.copy(centre).addScaledVector(TOWARDS_SUN, distance);
  sun.target.position.copy(centre);
  camera.near = NEAR;
  camera.far = distance + farthest;
}

/** How far around a moving focus shadows are cast, and how tall the things that cast them are. */
export interface LitReach {
  readonly radius: number;
  readonly height: number;
}

/** Daylight whose shadows go where the player goes. */
export interface FollowingDaylight {
  readonly object: Group;
  /** Moves the shadows to around a spot on the ground. Call once per frame. */
  follow(x: number, z: number): void;
}

/**
 * The same daylight for a world too large for one shadow map: the sun's shadow camera covers a
 * square of ground around a focus and moves with it. It moves in whole texels of the shadow map,
 * so that the edges of shadows do not crawl while it does.
 */
export function createFollowingDaylight({ radius, height }: LitReach): FollowingDaylight {
  const daylight = createDaylight({
    minX: -radius,
    maxX: radius,
    minZ: -radius,
    maxZ: radius,
    height,
  });
  const sun = daylight.children.find(
    (child): child is DirectionalLight => child instanceof DirectionalLight,
  );
  if (!sun) throw new Error('Daylight without a sun');
  // Where the sun stands relative to what it looks at; that stays as it is.
  const offset = sun.position.clone().sub(sun.target.position);
  const right = new Vector3().crossVectors(UP, TOWARDS_SUN).normalize();
  const up = new Vector3().crossVectors(TOWARDS_SUN, right);
  const { camera, mapSize } = sun.shadow;
  const texelX = (camera.right - camera.left) / mapSize.x;
  const texelY = (camera.top - camera.bottom) / mapSize.y;
  const focus = new Vector3();
  return {
    object: daylight,
    follow(x, z) {
      focus.set(x, 0, z);
      // Snap to the grid of the shadow map, along the camera's own axes.
      const alongRight = focus.dot(right);
      const alongUp = focus.dot(up);
      focus
        .addScaledVector(right, Math.round(alongRight / texelX) * texelX - alongRight)
        .addScaledVector(up, Math.round(alongUp / texelY) * texelY - alongUp);
      sun.target.position.copy(focus);
      sun.position.copy(focus).add(offset);
    },
  };
}
