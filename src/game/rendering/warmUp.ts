import {
  Group,
  InstancedMesh,
  Mesh,
  PerspectiveCamera,
  SkinnedMesh,
  type BufferGeometry,
  type Camera,
  type Material,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from 'three';
import type { Steps } from '../../utils/Works';

/** What of a renderer gets a scene ready; one that has not got it does so when it draws. */
export type WarmingRenderer = Partial<Pick<WebGLRenderer, 'compileAsync'>>;

/** So many shaders are asked for in one step. */
const BATCH = 4;
/** Up there nothing is in the picture, whichever way one looks. */
const OVERHEAD = 5000;

/**
 * Has the shaders of everything in a scene that is shown just now translated, while the game goes
 * on with something else: the first picture would have to wait for all of them. Whoever wants to
 * know when they are ready may wait for that, or no longer than suits them.
 */
export function* prepareShaders(
  renderer: WarmingRenderer,
  scene: Scene,
  camera: Camera,
): Steps<{ readonly ready: Promise<unknown> }> {
  const waiting: Promise<unknown>[] = [];
  if (!renderer.compileAsync) return { ready: Promise.resolve() };
  const samples = samplesOf(scene);
  for (let from = 0; from < samples.length; from += BATCH) {
    // Not added to it: they stay where they are in the scene.
    const batch = new Group();
    batch.children.push(...samples.slice(from, from + BATCH));
    waiting.push(renderer.compileAsync(batch, camera, scene));
    yield Math.min((from + BATCH) / samples.length, 1);
  }
  return { ready: Promise.all(waiting) };
}

/**
 * Measures whatever is shown and has not been measured yet: drawing leaves out what is outside of
 * the picture, and begins with what is closest.
 */
export function* measureShapes(scene: Scene): Steps<void> {
  // Whoever has bones is measured as they stand there.
  scene.updateMatrixWorld();
  const shapes = new Set<BufferGeometry | SkinnedMesh>();
  scene.traverseVisible((object) => {
    if (!(object instanceof Mesh) || object instanceof InstancedMesh) return;
    const shape = object instanceof SkinnedMesh ? object : (object as Mesh).geometry;
    if (shape.boundingSphere === null) shapes.add(shape);
  });
  let done = 0;
  for (const shape of shapes) {
    shape.computeBoundingSphere();
    done += 1;
    yield done / shapes.size;
  }
}

/** Draws nothing but the shadows of a scene, so that its first picture has less to do. */
export function drawShadows(renderer: Pick<WebGLRenderer, 'render'>, scene: Scene): void {
  const blind = new PerspectiveCamera(1, 1, 0.001, 0.002);
  blind.position.y = OVERHEAD;
  blind.lookAt(0, 2 * OVERHEAD, 0);
  renderer.render(scene, blind);
}

/** One object for each shader: it depends on the material, and on what kind of thing it is on. */
function samplesOf(scene: Scene): Object3D[] {
  const samples = new Map<string, Object3D>();
  scene.traverseVisible((object) => {
    const { material } = object as { material?: Material | Material[] };
    if (!material) return;
    const names = Array.isArray(material) ? material.map(({ uuid }) => uuid) : [material.uuid];
    const shape = object instanceof Mesh ? Object.keys((object as Mesh).geometry.attributes) : [];
    const kind = [object.type, 'isInstancedMesh' in object, 'isSkinnedMesh' in object];
    const name = [...names, ...kind, ...shape].join('|');
    if (!samples.has(name)) samples.set(name, object);
  });
  return [...samples.values()];
}
