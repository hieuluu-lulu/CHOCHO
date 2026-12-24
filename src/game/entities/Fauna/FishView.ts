import {
  Color,
  Euler,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  MathUtils,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Quaternion,
  RingGeometry,
  Vector3,
  type BufferGeometry,
  type Camera,
} from 'three';
import { FISH_CONFIG as CONFIG } from '../../../data/fish';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { ViewCuller } from '../../rendering/ViewCuller';
import { FISH_COATS, type FishSystem } from '../../systems/FishSystem';
import { wrapAngle } from './AnimalBody';

/** Koi in orange, white and gold, and two that are almost the colour of the water. */
const COATS = ['#F0803C', '#F6EFE2', '#E8B53C', '#D8553A', '#8C8F6A'] as const;
/** Seen through the water a fish is so much less itself, and so flat: it lies under the surface. */
const DIMMED = 0.24;
const FLAT = 0.16;
/** The back of a swimming fish shows this far above the drawn water, clear of what lies on it. */
const ABOVE = 0.03;
const DRAW_DISTANCE = 42;
const RINGS = 14;

/** A fish at size 1, about 45 cm long, its nose towards -Z. */
function createFishGeometry(): BufferGeometry {
  const lump = (x: number, y: number, z: number, detail = 2): BufferGeometry =>
    new IcosahedronGeometry(1, detail).scale(x / 2, y / 2, z / 2);
  const parts: ColoredPart[] = [
    { geometry: lump(0.13, 0.15, 0.4), color: PALETTE.white },
    { geometry: lump(0.05, 0.12, 0.2, 1), color: PALETTE.white, z: 0.21 },
    // The tail, in two lobes, and the fins.
    { geometry: lump(0.16, 0.05, 0.15, 1).translate(0.05, 0, 0.31), color: PALETTE.sunlitCream },
    { geometry: lump(0.16, 0.05, 0.15, 1).translate(-0.05, 0, 0.31), color: PALETTE.sunlitCream },
    { geometry: lump(0.03, 0.12, 0.18, 1), color: PALETTE.sunlitCream, y: 0.08, z: 0.03 },
    { geometry: lump(0.14, 0.03, 0.08, 1), color: PALETTE.sunlitCream, x: 0.09, z: -0.06 },
    { geometry: lump(0.14, 0.03, 0.08, 1), color: PALETTE.sunlitCream, x: -0.09, z: -0.06 },
  ];
  for (const side of [-1, 1])
    parts.push({
      geometry: lump(0.03, 0.03, 0.03, 1),
      color: PALETTE.rubber,
      x: side * 0.055,
      y: 0.025,
      z: -0.13,
    });
  return mergeColoredParts(parts);
}

/**
 * Shows the fish as one instanced mesh whose tails swing in the vertex shader, and the rings they
 * leave on the water as another. Under the surface they are flat and dim, as seen from above.
 */
export class FishView {
  readonly object = new Group();
  readonly #fish: FishSystem;
  readonly #mesh: InstancedMesh;
  readonly #sway: InstancedBufferAttribute;
  readonly #rings: InstancedMesh;
  readonly #ringed = Array.from({ length: RINGS }, () => ({
    x: 0,
    y: 0,
    z: 0,
    size: 1,
    born: -99,
  }));
  #nextRing = 0;
  #time = 0;
  readonly #clear = COATS.map((coat) => new Color(coat));
  readonly #dim = COATS.map((coat) => new Color(coat).lerp(new Color(PALETTE.water), DIMMED));
  readonly #culler = new ViewCuller();
  // Reused for every fish.
  readonly #matrix = new Matrix4();
  readonly #position = new Vector3();
  readonly #turn = new Quaternion();
  readonly #angles = new Euler(0, 0, 0, 'YXZ');
  readonly #size = new Vector3();

  constructor(fish: FishSystem) {
    this.#fish = fish;
    this.object.name = 'fish';
    const count = fish.shoals.reduce((sum, shoal) => sum + shoal.fish.length, 0);
    const geometry = createFishGeometry();
    this.#sway = new InstancedBufferAttribute(new Float32Array(Math.max(count, 1) * 2), 2);
    geometry.setAttribute('sway', this.#sway);
    const material = new MeshLambertMaterial({ vertexColors: true });
    material.onBeforeCompile = (shader) => {
      // Phase and strength: the farther back on the body, the wider it swings.
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 sway;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float back = max(position.z + 0.12, 0.0);
          transformed.x += sin(sway.x - position.z * 7.0) * sway.y * back * back * 0.55;`,
        );
    };
    this.#mesh = new InstancedMesh(geometry, material, Math.max(count, 1));
    this.#mesh.name = 'fish-bodies';
    this.#mesh.count = 0;
    this.#rings = new InstancedMesh(
      new RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: '#CFE6DF' }),
      RINGS,
    );
    this.#rings.name = 'fish-rings';
    this.#rings.count = 0;
    for (const mesh of [this.#mesh, this.#rings]) {
      // Culled one by one: they are scattered over the whole country.
      mesh.frustumCulled = false;
      this.object.add(mesh);
    }
  }

  /** A ring spreads on the water from here. */
  ripple(x: number, y: number, z: number, big: boolean): void {
    const ring = this.#ringed[this.#nextRing];
    this.#nextRing = (this.#nextRing + 1) % RINGS;
    if (ring) Object.assign(ring, { x, y, z, size: big ? 1 : 0.6, born: this.#time });
  }

  /** Poses whatever the camera can see, `alpha` of the way between the last two steps. */
  update(alpha: number, time: number, camera: Camera): void {
    const { lerp } = MathUtils;
    this.#time = time;
    this.#culler.set(camera);
    let shown = 0;
    let seed = 0;
    for (const { water, fish } of this.#fish.shoals) {
      for (const each of fish) {
        seed += 1.7;
        const lift = lerp(each.previousLift, each.lift, alpha);
        this.#position.set(
          lerp(each.previousX, each.x, alpha),
          water.level + ABOVE + lift,
          lerp(each.previousZ, each.z, alpha),
        );
        const away = this.#position.distanceTo(camera.position);
        if (away > DRAW_DISTANCE || !this.#culler.sees(this.#position, 0.6)) continue;
        const yaw = each.previousYaw + wrapAngle(each.yaw - each.previousYaw) * alpha;
        // Out of the water it is a fish all round; in it, a shape under the surface.
        const out = Math.min(lift / 0.14, 1);
        this.#angles.set(each.pitch * out, yaw, each.jumping ? Math.sin(time * 19) * 0.3 * out : 0);
        this.#turn.setFromEuler(this.#angles);
        this.#size.set(each.size, each.size * lerp(FLAT, 1, out), each.size);
        this.#position.y -= (1 - out) * 0.008 * each.size;
        this.#matrix.compose(this.#position, this.#turn, this.#size);
        this.#mesh.setMatrixAt(shown, this.#matrix);
        const coat = each.coat % FISH_COATS;
        const color = (out > 0 ? this.#clear : this.#dim)[coat];
        if (color) this.#mesh.setColorAt(shown, color);
        this.#sway.setXY(
          shown,
          time * (5 + each.speed * 9) + seed,
          each.jumping ? 1.5 : 0.8 + each.speed * 0.5,
        );
        shown += 1;
      }
    }
    this.#mesh.count = shown;
    this.#mesh.visible = shown > 0;
    if (shown > 0) {
      this.#mesh.instanceMatrix.needsUpdate = true;
      this.#sway.needsUpdate = true;
      if (this.#mesh.instanceColor) this.#mesh.instanceColor.needsUpdate = true;
    }
    this.#spreadRings();
  }

  #spreadRings(): void {
    const { time, size } = CONFIG.ring;
    let shown = 0;
    for (const ring of this.#ringed) {
      const age = (this.#time - ring.born) / time;
      if (age < 0 || age >= 1) continue;
      const reach = ring.size * size * Math.sqrt(age);
      this.#position.set(ring.x, ring.y + 0.024 - age * 0.02, ring.z);
      // It sinks back into the surface as it spreads.
      this.#matrix.compose(this.#position, this.#turn.identity(), this.#size.set(reach, 1, reach));
      this.#rings.setMatrixAt(shown, this.#matrix);
      shown += 1;
    }
    this.#rings.count = shown;
    this.#rings.visible = shown > 0;
    if (shown > 0) this.#rings.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.#mesh.dispose();
    this.#rings.dispose();
  }
}
