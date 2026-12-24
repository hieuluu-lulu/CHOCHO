import { Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { SchoolDrum } from '../../pastimes/SchoolDrum';

/** The sound spreads for so long, to this size. */
const TIME = 0.38;
const SPREAD = 1.9;

/** Shows a stroke on the drum: a ring that spreads from its skin. */
export class DrumView {
  readonly object: Mesh;
  readonly #drum: SchoolDrum;

  constructor(drum: SchoolDrum) {
    this.#drum = drum;
    const { skin, stand } = drum.placement;
    this.object = new Mesh(
      new RingGeometry(0.36, 0.42, 28),
      new MeshBasicMaterial({ color: PALETTE.gold }),
    );
    this.object.name = 'drum-stroke';
    this.object.position.set(skin.x, skin.y, skin.z);
    // It faces whoever beats it.
    this.object.rotation.y = stand.yaw;
    this.object.visible = false;
  }

  update(): void {
    const share = this.#drum.sinceBeat / TIME;
    this.object.visible = share < 1;
    if (share < 1) this.object.scale.setScalar(1 + share * (SPREAD - 1));
  }
}
