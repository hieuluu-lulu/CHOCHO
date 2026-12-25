import { Group, MathUtils, Vector3 } from 'three';
import { GIFTS } from '../../../data/feast';
import { SEAT_CONFIG } from '../../../data/pastimes';
import type { GiftGiving } from '../../pastimes/GiftGiving';
import type { PlayerPose, Posture } from '../Player/PlayerAnimator';
import { GiftBasket } from './GiftBasket';

/** Whoever needs both hands puts it down beside them, so far to the right; and so far below. */
const ASIDE = 0.46;
const PUT_DOWN: Partial<Readonly<Record<Posture, number>>> = {
  angling: SEAT_CONFIG.height,
  dining: SEAT_CONFIG.height,
  // On the thwart, which is as high as they sit.
  paddling: 0,
  praying: 0,
  kneeling: 0,
  offering: 0,
  reaching: 0,
};

/** Whether somebody who sits or stands like this still has it in their hand. */
export function hasHandFor(posture: Posture | null): boolean {
  return posture === null || PUT_DOWN[posture] === undefined;
}

/** Shows the gift that the player brings to the feast, on its way there and on the altar. */
export class GiftView {
  readonly object = new Group();
  readonly #giving: GiftGiving;
  readonly #basket = new GiftBasket();
  readonly #given = GIFTS.map((gift) => ({ gift, basket: new GiftBasket() }));
  readonly #goal = new Vector3();

  constructor(giving: GiftGiving) {
    this.#giving = giving;
    this.object.name = 'gifts';
    this.object.add(this.#basket.object);
    const { altar } = giving;
    for (const { gift, basket } of this.#given) {
      this.object.add(basket.object);
      if (!altar) continue;
      const { x, y, z } = altar.spots[gift];
      basket.stand(x, y, z, altar.yaw);
    }
  }

  /** Poses it for whoever is at `feet`, facing `yaw`, in their pose and posture. */
  update(feet: Readonly<Vector3>, yaw: number, pose: PlayerPose, posture: Posture | null): void {
    const { carried, phase, progress, altar } = this.#giving;
    for (const { gift, basket } of this.#given) basket.show(this.#giving.has(gift) ? gift : null);
    this.#basket.show(carried);
    if (!carried) return;
    if (phase === 'raising' || phase === 'placing') {
      const position = this.#basket.carry(feet, yaw, pose);
      const spot = altar?.spots[carried];
      if (phase === 'placing' && spot)
        position.lerp(
          this.#goal.set(spot.x, spot.y, spot.z),
          MathUtils.smoothstep(progress, 0.25, 0.8),
        );
      return;
    }
    const below = posture === null ? undefined : PUT_DOWN[posture];
    if (below === undefined) this.#basket.hang(feet, yaw, pose);
    else
      this.#basket.stand(
        feet.x + Math.cos(yaw) * ASIDE,
        feet.y - below,
        feet.z - Math.sin(yaw) * ASIDE,
        yaw,
      );
  }
}
