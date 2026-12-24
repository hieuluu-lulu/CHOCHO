import {
  CylinderGeometry,
  DataTexture,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  Vector3,
  type BufferGeometry,
  type Camera,
} from 'three';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { WORSHIP_CONFIG } from '../../../data/worship';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import type { RitePlace, Worship } from '../../pastimes/Worship';
import { tube, turned } from '../../world/kit/shapes';
import { lump } from '../../world/kit/streetLife';
import { Hands } from '../Figure/Hands';
import type { PlayerPose } from '../Player/PlayerAnimator';

const UP = new Vector3(0, 1, 0);
const STICKS = 0.44;
/** The sticks go into the sand on the near side of the burner: so far from its middle. */
const NEAR_SIDE = 0.34;
/** Smoke rises from the burner all day, and a little from what the player has lit. */
const SMOKE = { burner: 22, sticks: 7, life: 5.2, rise: 2.1, drift: 0.7, seen: 70 } as const;

/**
 * Shows the player at the pagoda: the incense in their hands and then in the sand of the burner,
 * the tray they raise and leave on the altar, and the smoke that rises over the court.
 */
export class WorshipView {
  readonly object = new Group();
  readonly #worship: Worship;
  readonly #burner: RitePlace | null;
  readonly #table: RitePlace | null;
  readonly #hands = new Hands(FIGURE_LOOKS.player.scale);
  readonly #sticks: Mesh;
  readonly #flame: Mesh;
  readonly #planted: Mesh;
  readonly #tray: Mesh;
  readonly #offered: Mesh;
  readonly #smoke: InstancedMesh;
  readonly #haze = createHaze();
  readonly #puff = new Object3D();
  readonly #left = new Vector3();
  readonly #right = new Vector3();
  readonly #ahead = new Vector3();
  readonly #tip = new Vector3();
  readonly #sand = new Vector3();

  constructor(worship: Worship, places: readonly RitePlace[]) {
    this.#worship = worship;
    this.#burner = places.find(({ rite }) => rite === 'incense') ?? null;
    this.#table = places.find(({ rite }) => rite === 'offering') ?? null;
    this.object.name = 'worship';
    const material = new MeshLambertMaterial({ vertexColors: true });
    const show = (geometry: BufferGeometry): Mesh => {
      const mesh = new Mesh(geometry, material);
      mesh.visible = false;
      this.object.add(mesh);
      return mesh;
    };
    const [sticks, tray] = [createSticks(), createTray()];
    this.#sticks = show(sticks);
    this.#planted = show(sticks);
    this.#tray = show(tray);
    this.#offered = show(tray);
    this.#flame = new Mesh(
      new IcosahedronGeometry(1, 1).scale(0.03, 0.075, 0.03),
      new MeshBasicMaterial({ color: '#FFC14D' }),
    );
    this.#flame.visible = false;
    this.object.add(this.#flame);
    this.#smoke = new InstancedMesh(
      new PlaneGeometry(2, 2),
      new MeshBasicMaterial({
        color: '#FBF7EE',
        alphaMap: this.#haze,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
      SMOKE.burner + SMOKE.sticks,
    );
    this.#smoke.name = 'incense-smoke';
    this.#smoke.frustumCulled = false;
    this.object.add(this.#smoke);

    if (this.#burner) {
      const { focus, yaw } = this.#burner;
      this.#sand.set(
        focus.x + Math.sin(yaw) * NEAR_SIDE,
        focus.y,
        focus.z + Math.cos(yaw) * NEAR_SIDE,
      );
      this.#planted.position.copy(this.#sand);
      this.#planted.rotation.y = 0.5;
    }
    if (this.#table) {
      const { focus, yaw } = this.#table;
      this.#offered.position.set(focus.x, focus.y, focus.z);
      this.#offered.rotation.y = yaw;
    }
  }

  /** Poses it for whoever stands at `feet`, facing `yaw`, in their pose. */
  update(feet: Vector3, yaw: number, pose: PlayerPose, time: number): void {
    const worship = this.#worship;
    const { phase, progress } = worship;
    this.#planted.visible = worship.has('incense');
    this.#offered.visible = worship.has('offering');
    const burning = phase === 'lighting' || phase === 'greeting' || phase === 'planting';
    const giving = phase === 'raising' || phase === 'placing';
    this.#sticks.visible = burning;
    this.#tray.visible = giving;
    this.#flame.visible = false;
    if (burning || giving) {
      const { object } = this.#hands;
      object.position.copy(feet);
      object.rotation.y = yaw;
      this.#hands.take(pose);
      this.#ahead.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      const between = this.#hands
        .at(-1, this.#left)
        .add(this.#hands.at(1, this.#right))
        .multiplyScalar(0.5);
      if (burning) this.#hold(between, pose.lean, time);
      else {
        const { position } = this.#tray;
        position.copy(between).addScaledVector(this.#ahead, 0.1);
        position.y += 0.05;
        this.#tray.rotation.y = yaw;
        if (phase === 'placing')
          position.lerp(this.#offered.position, MathUtils.smoothstep(progress, 0.3, 0.75));
      }
    }
  }

  /** The smoke: every puff of it is turned to the camera. Call after that has been placed. */
  drift(feet: Vector3, time: number, camera: Camera): void {
    this.#puff.quaternion.copy(camera.quaternion);
    this.#rise(feet, time);
  }

  /** The three sticks between the palms, upright, and over the brow in a bow; then in the sand. */
  #hold(between: Vector3, lean: number, time: number): void {
    const { phase, progress } = this.#worship;
    const { position, quaternion } = this.#sticks;
    this.#tip
      .copy(UP)
      .addScaledVector(this.#ahead, 0.25 + lean * 0.7)
      .normalize();
    position.copy(between);
    if (phase === 'planting') {
      const share = MathUtils.smoothstep(progress, 0.3, 0.75);
      position.lerp(this.#sand, share);
      this.#tip.lerp(UP, share).normalize();
    }
    quaternion.setFromUnitVectors(UP, this.#tip);
    this.#tip.multiplyScalar(STICKS).add(position);
    if (phase !== 'lighting' || progress >= WORSHIP_CONFIG.shaken) return;
    // A match lights them; the flame flickers until it is shaken out.
    const grown = MathUtils.smoothstep(progress, 0.12, 0.4);
    this.#flame.visible = grown > 0;
    this.#flame.position.copy(this.#tip);
    this.#flame.position.y += 0.05;
    this.#flame.scale.setScalar(grown * (1 + Math.sin(time * 31) * 0.14));
  }

  /** Puffs that rise from the burner, drift off over the wall, and thin out. */
  #rise(feet: Vector3, time: number): void {
    const burner = this.#burner;
    const smoke = this.#smoke;
    smoke.visible =
      burner !== null && Math.hypot(burner.x - feet.x, burner.z - feet.z) < SMOKE.seen;
    if (!burner || !smoke.visible) return;
    const { focus } = burner;
    const { phase, progress } = this.#worship;
    const lit = phase !== 'lighting' || progress > WORSHIP_CONFIG.shaken;
    for (let index = 0; index < SMOKE.burner + SMOKE.sticks; index += 1) {
      const own = index >= SMOKE.burner;
      const count = own ? SMOKE.sticks : SMOKE.burner;
      const share = (time / (own ? SMOKE.life * 0.5 : SMOKE.life) + index / count) % 1;
      const { position, scale } = this.#puff;
      const turn = index * 2.4;
      if (own) {
        if (this.#sticks.visible && lit) position.copy(this.#tip);
        else position.copy(this.#sand).setY(this.#sand.y + STICKS);
      } else
        position.set(
          focus.x + Math.cos(turn) * 0.3,
          focus.y + 0.24,
          focus.z + Math.sin(turn) * 0.3,
        );
      const reach = own ? 0.4 : 1;
      position.x += Math.sin(time * 0.9 + turn + share * 5) * 0.12 * share * reach;
      position.y += share * SMOKE.rise * reach;
      position.z -= share * share * SMOKE.drift * reach;
      const shown = !own || (this.#sticks.visible && lit) || this.#planted.visible;
      const size = shown ? (0.05 + share * (own ? 0.12 : 0.34)) * Math.sin(share * Math.PI) : 0;
      scale.setScalar(size * 1.5);
      this.#puff.updateMatrix();
      smoke.setMatrixAt(index, this.#puff.matrix);
    }
    smoke.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.#smoke.dispose();
    this.#haze.dispose();
  }
}

/** A soft round spot, dense in the middle and gone at the edge. */
function createHaze(): DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let index = 0; index < size * size; index += 1) {
    const x = ((index % size) + 0.5) / (size / 2) - 1;
    const y = (Math.floor(index / size) + 0.5) / (size / 2) - 1;
    const dense = MathUtils.smoothstep(1 - Math.hypot(x, y), 0, 1);
    data.fill(Math.round(dense * 255), index * 4, index * 4 + 4);
  }
  const texture = new DataTexture(data, size, size);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Three sticks of incense along +Y, side by side, with a glow at the tips. */
function createSticks(): BufferGeometry {
  return mergeColoredParts(
    [-1, 0, 1].flatMap((side): ColoredPart[] => [
      {
        geometry: tube([side * 0.006, -0.06, 0], [side * 0.02, 0.1, 0], 0.006, 4),
        color: '#C93A2C',
      },
      {
        geometry: tube([side * 0.02, 0.1, 0], [side * 0.045, STICKS, 0], 0.009, 4),
        color: '#8A5A3A',
      },
      { geometry: lump(0.013, 0.02, 0.013), color: '#FF8A3C', x: side * 0.045, y: STICKS },
    ]),
  );
}

/** Mâm cúng: a round tray of red lacquer, with five fruits and two lotus on it. */
function createTray(): BufferGeometry {
  const fruit = [
    [-0.1, 0.05, 0.02, 0.085, '#F0A23A'],
    [0.09, 0.05, 0.05, 0.08, '#8FB84A'],
    [0.02, 0.05, -0.1, 0.08, '#C9364A'],
    [0, 0.17, 0, 0.09, '#E9D24F'],
    [0.13, 0.03, -0.08, 0.055, '#8E4A8A'],
  ] as const;
  return mergeColoredParts([
    {
      geometry: turned(
        [
          [0.17, -0.03],
          [0.26, 0.02],
          [0.24, 0.02],
          [0.17, -0.01],
          [0, -0.01],
        ],
        16,
      ),
      color: '#A8301F',
    },
    {
      geometry: new CylinderGeometry(0.263, 0.263, 0.012, 16, 1, true),
      color: '#E2B23C',
      y: 0.017,
    },
    ...fruit.map(([x, y, z, size, color]) => ({
      geometry: new IcosahedronGeometry(size, 1),
      color,
      x,
      y: y + 0.01,
      z,
    })),
    ...[-0.17, 0.17].flatMap((x): ColoredPart[] => [
      { geometry: tube([x, 0, 0.1], [x * 1.1, 0.2, 0.1], 0.008, 4), color: '#5E8F3C' },
      ...Array.from({ length: 6 }, (_, petal) => ({
        geometry: lump(0.026, 0.055, 0.012)
          .translate(0, 0.04, 0)
          .rotateX(0.55)
          .rotateY((petal / 6) * Math.PI * 2),
        color: petal % 2 ? '#F5A9BC' : '#F9C6D0',
        x: x * 1.1,
        y: 0.18,
        z: 0.1,
      })),
    ]),
  ]);
}
