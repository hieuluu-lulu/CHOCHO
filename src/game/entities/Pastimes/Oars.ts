import { CylinderGeometry, Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { tube } from '../../world/kit/shapes';
import { Hands } from '../Figure/Hands';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** An oar: so long from its handle to its tip, and so much of the handle stands out of the fist. */
const OAR = { length: 2.75, grip: 0.1, blade: 0.72 } as const;
/** The oars turn on a short post on either gunwale, this far behind the boat's middle. */
const LOCK = { x: 0.8, y: 0.72, z: 1.75, foot: 0.4 } as const;
/** Shipped: the handles lie back along the gunwales. */
const SHIPPED = { x: 0.66, y: 0.7, z: 2.55 } as const;
const UP = new Vector3(0, 1, 0);

/**
 * The ferry's two oars on their posts. They go where the hands of the ferryman go.
 */
export class Oars {
  readonly object = new Group();
  readonly #oars: Readonly<Record<-1 | 1, Mesh>>;
  readonly #hands = new Hands(FIGURE_LOOKS.ongLai.scale);
  readonly #hand = new Vector3();
  readonly #along = new Vector3();
  readonly #blade = new Vector3();

  /** `stern` is where the ferryman stands, behind the boat's middle and over its waterline. */
  constructor(stern: { readonly y: number; readonly z: number }) {
    this.object.name = 'oars';
    this.#hands.object.position.set(0, stern.y, stern.z);
    const material = new MeshLambertMaterial({ vertexColors: true });
    const oar = createOar();
    const make = (): Mesh => {
      const mesh = new Mesh(oar, material);
      mesh.castShadow = true;
      return mesh;
    };
    this.#oars = { [-1]: make(), 1: make() };
    this.object.add(this.#oars[-1], this.#oars[1], new Mesh(createLocks(), material));
    this.ship();
  }

  /** Puts them into the hands of the ferryman in his pose. */
  hold(pose: PlayerPose): void {
    this.#hands.take(pose);
    for (const side of [-1, 1] as const) {
      this.#hands.at(side, this.#hand);
      this.#aim(side);
    }
  }

  /** Lays them along the gunwales while nobody rows. */
  ship(): void {
    for (const side of [-1, 1] as const) {
      this.#hand.set(SHIPPED.x * side, SHIPPED.y, SHIPPED.z);
      this.#aim(side);
    }
  }

  /** Where the tip of a blade is in the world. The same vector every time. */
  bladeAt(side: -1 | 1): Vector3 {
    return this.#oars[side].localToWorld(this.#blade.set(0, OAR.length - OAR.blade / 2, 0));
  }

  /** From the hand, over the post, and on. */
  #aim(side: -1 | 1): void {
    const oar = this.#oars[side];
    this.#along
      .set(LOCK.x * side, LOCK.y, LOCK.z)
      .sub(this.#hand)
      .normalize();
    oar.position.copy(this.#hand).addScaledVector(this.#along, -OAR.grip);
    oar.quaternion.setFromUnitVectors(UP, this.#along);
  }
}

/** Along +Y from the handle to the tip of the blade. */
function createOar() {
  const { length, blade } = OAR;
  const neck = length - blade;
  return mergeColoredParts([
    { geometry: tube([0, 0, 0], [0, neck + 0.1, 0], 0.03, 7, 0.026), color: PALETTE.bambooOld },
    { geometry: tube([0, 0, 0], [0, 0.24, 0], 0.036, 7), color: PALETTE.woodDark },
    {
      geometry: new CylinderGeometry(0.1, 0.045, blade, 8).scale(1, 1, 0.22),
      color: PALETTE.wood,
      y: neck + blade / 2,
    },
  ]);
}

function createLocks() {
  return mergeColoredParts(
    [-1, 1].flatMap((side) => [
      {
        geometry: tube(
          [LOCK.x * side, LOCK.foot, LOCK.z + 0.05],
          [LOCK.x * side, LOCK.y + 0.1, LOCK.z + 0.05],
          0.034,
          6,
          0.028,
        ),
        color: PALETTE.woodDark,
      },
      // A loop of rope round post and oar.
      {
        geometry: tube(
          [LOCK.x * side, LOCK.y - 0.035, LOCK.z + 0.05],
          [LOCK.x * side, LOCK.y + 0.035, LOCK.z + 0.05],
          0.05,
          7,
        ),
        color: PALETTE.strawShade,
      },
    ]),
  );
}
