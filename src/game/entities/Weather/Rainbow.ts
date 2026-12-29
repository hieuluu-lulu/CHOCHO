import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  type Camera,
} from 'three';

/**
 * The bow stands this far off, opposite the sun, its foot below the edge of the land; seven colours
 * from the outside in.
 */
const BOW = { away: 165, radius: 88, wide: 13, down: 22, shine: 0.42 } as const;
const COLORS = [
  '#E8493C',
  '#F28C28',
  '#F7D038',
  '#59B25A',
  '#3E9BD6',
  '#3E5FC0',
  '#8A4FB0',
] as const;
/** The sun stands on this side at noon, as the scene's light does. */
const SUN = { x: 0.55, z: -0.83 } as const;

/** The rainbow after a storm; it goes along with whoever looks at it. */
export class Rainbow {
  readonly object: Mesh<BufferGeometry, MeshBasicMaterial>;

  constructor() {
    this.object = new Mesh(
      createBow(),
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        side: DoubleSide,
        depthWrite: false,
        fog: false,
      }),
    );
    this.object.name = 'rainbow';
    this.object.frustumCulled = false;
    this.object.visible = false;
  }

  /** So bright, from 0 to 1. */
  show(bright: number, camera: Camera): void {
    this.object.visible = bright > 0;
    if (bright <= 0) return;
    const { x, z } = camera.position;
    this.object.position.set(x - SUN.x * BOW.away, -BOW.down, z - SUN.z * BOW.away);
    this.object.rotation.y = Math.atan2(SUN.x, SUN.z);
    this.object.material.opacity = bright * BOW.shine;
  }
}

/** Half a ring of seven bands, each shading into the next, and into nothing at both rims. */
function createBow(): BufferGeometry {
  const steps = 48;
  const rows = COLORS.length + 2;
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const color = new Color();
  for (let row = 0; row < rows; row += 1) {
    const radius = BOW.radius - (row / (rows - 1)) * BOW.wide;
    color.set(COLORS[Math.min(Math.max(row - 1, 0), COLORS.length - 1)] ?? '#FFFFFF');
    const alpha = row === 0 || row === rows - 1 ? 0 : 1;
    for (let step = 0; step <= steps; step += 1) {
      const angle = (step / steps) * Math.PI;
      positions.push(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      colors.push(color.r, color.g, color.b, alpha);
      if (row === 0 || step === 0) continue;
      const here = row * (steps + 1) + step;
      const above = here - steps - 1;
      index.push(above - 1, here - 1, here, above - 1, here, above);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 4));
  geometry.setIndex(index);
  return geometry;
}
