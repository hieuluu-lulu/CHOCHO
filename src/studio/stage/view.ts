import type { Box3 } from 'three';
import { MathUtils, Vector3, type PerspectiveCamera } from 'three';

/** From where a model can be looked at. Everything in the game faces -z. */
export const ANGLES = [
  { id: 'corner', name: 'Chéo', from: new Vector3(-0.62, 0.46, -1).normalize() },
  { id: 'front', name: 'Trước', from: new Vector3(0, 0.05, -1).normalize() },
  { id: 'side', name: 'Bên', from: new Vector3(-1, 0.05, 0).normalize() },
  { id: 'back', name: 'Sau', from: new Vector3(0, 0.05, 1).normalize() },
  // Not quite straight down: there the mouse could not say which way to turn it.
  { id: 'top', name: 'Trên', from: new Vector3(0, 1, -0.01).normalize() },
] as const;
export type AngleId = (typeof ANGLES)[number]['id'];
const FROM = ANGLES[0].from;
const MARGIN = 1.12;

/** Puts the camera where all of `box` fits the picture, and says what it looks at then. */
export function frame(camera: PerspectiveCamera, box: Box3, from: Vector3 = FROM): Vector3 {
  const centre = box.getCenter(new Vector3());
  const reach = box.getSize(new Vector3()).length() / 2;
  const half = MathUtils.degToRad(camera.fov) / 2;
  const narrow = Math.min(Math.tan(half), Math.tan(half) * camera.aspect);
  const away = (reach / Math.sin(Math.atan(narrow))) * MARGIN;
  camera.near = Math.max(away / 200, 0.01);
  camera.far = away * 12 + 60;
  camera.position.copy(from).multiplyScalar(away).add(centre);
  camera.lookAt(centre);
  camera.updateProjectionMatrix();
  return centre;
}
