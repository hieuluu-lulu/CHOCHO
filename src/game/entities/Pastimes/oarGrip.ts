import { CylinderGeometry, Quaternion, Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { tube } from '../../world/kit/shapes';
import { Hands } from '../Figure/Hands';
import type { PlayerPose } from '../Player/PlayerAnimator';

/** An oar: so long from its handle to its tip, and so much of the handle stands out of the fist. */
export const OAR = { length: 2.75, grip: 0.1, blade: 0.72 } as const;
const UP = new Vector3(0, 1, 0);

/** Where the oars of a boat turn, and where whoever rows it stands; from its middle. */
export interface OarRig {
  /** The oars turn on a short post on either gunwale, whose foot is at this height. */
  readonly lock: { readonly x: number; readonly y: number; readonly z: number };
  readonly foot: number;
  /** Shipped: the handles lie back along the gunwales. */
  readonly shipped: { readonly x: number; readonly y: number; readonly z: number };
  /** Behind the boat's middle, and over its waterline. */
  readonly stern: { readonly y: number; readonly z: number };
}

export interface OarPlace {
  readonly position: Vector3;
  readonly quaternion: Quaternion;
}

const place = (): OarPlace => ({ position: new Vector3(), quaternion: new Quaternion() });

/** Works out where two oars are, in the boat's own space: they go where the hands go. */
export class OarGrip {
  readonly places: Readonly<Record<-1 | 1, OarPlace>> = { [-1]: place(), 1: place() };
  readonly #rig: OarRig;
  readonly #hands: Hands;
  readonly #hand = new Vector3();
  readonly #along = new Vector3();

  /** `scale` is that of whoever rows. */
  constructor(rig: OarRig, scale: number) {
    this.#rig = rig;
    this.#hands = new Hands(scale);
    this.#hands.object.position.set(0, rig.stern.y, rig.stern.z);
    this.ship(-1);
    this.ship(1);
  }

  /** Puts them into the hands of whoever rows, in their pose. */
  hold(pose: PlayerPose): void {
    this.#hands.take(pose);
    for (const side of [-1, 1] as const) {
      this.#hands.at(side, this.#hand);
      this.#aim(side);
    }
  }

  /** Lays one along its gunwale while nobody rows with it. */
  ship(side: -1 | 1): void {
    const { x, y, z } = this.#rig.shipped;
    this.#hand.set(x * side, y, z);
    this.#aim(side);
  }

  /** From the hand, over the post, and on. */
  #aim(side: -1 | 1): void {
    const { position, quaternion } = this.places[side];
    const { x, y, z } = this.#rig.lock;
    this.#along
      .set(x * side, y, z)
      .sub(this.#hand)
      .normalize();
    position.copy(this.#hand).addScaledVector(this.#along, -OAR.grip);
    quaternion.setFromUnitVectors(UP, this.#along);
  }
}

/** Along +Y from the handle to the tip of the blade. */
export function oarParts(): ColoredPart[] {
  const { length, blade } = OAR;
  const neck = length - blade;
  return [
    { geometry: tube([0, 0, 0], [0, neck + 0.1, 0], 0.03, 7, 0.026), color: PALETTE.bambooOld },
    { geometry: tube([0, 0, 0], [0, 0.24, 0], 0.036, 7), color: PALETTE.woodDark },
    {
      geometry: new CylinderGeometry(0.1, 0.045, blade, 8).scale(1, 1, 0.22),
      color: PALETTE.wood,
      y: neck + blade / 2,
    },
  ];
}

/** The posts the oars turn on, each with a loop of rope round post and oar. */
export function lockParts({ lock, foot }: OarRig): ColoredPart[] {
  const behind = lock.z + 0.05;
  return [-1, 1].flatMap((side) => {
    const x = lock.x * side;
    return [
      {
        geometry: tube([x, foot, behind], [x, lock.y + 0.1, behind], 0.034, 6, 0.028),
        color: PALETTE.woodDark,
      },
      {
        geometry: tube([x, lock.y - 0.035, behind], [x, lock.y + 0.035, behind], 0.05, 7),
        color: PALETTE.strawShade,
      },
    ];
  });
}
