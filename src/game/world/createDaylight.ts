import { DirectionalLight, Group, HemisphereLight } from 'three';
import { GAME_CONFIG } from '../GameConfig';

/** Late-morning daylight: a sky-and-bounce fill and one sun whose soft shadows cover the yard. */
export function createDaylight(): Group {
  const fill = new HemisphereLight('#D6EAF8', '#C9B68C', 2.7);

  const sun = new DirectionalLight('#FFE3B3', 2.6);
  sun.position.set(12, 20, 21);
  sun.target.position.set(0, 0, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(GAME_CONFIG.rendering.shadowMapSize);
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = GAME_CONFIG.rendering.shadowSoftness;
  const { camera } = sun.shadow;
  camera.left = -17;
  camera.right = 17;
  camera.top = 15;
  camera.bottom = -15;
  camera.near = 1;
  camera.far = 50;

  const daylight = new Group();
  daylight.name = 'daylight';
  daylight.add(fill, sun, sun.target);
  return daylight;
}
