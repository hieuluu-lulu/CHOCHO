import { Group, type Color, type DataTexture } from 'three';
import type { OutfitId } from '../../../data/outfits';
import { placeIn } from '../../pastimes/fair/ChoiHuts';
import type { ChoiHut } from '../../pastimes/fair/FairPlace';
import { LaidHat } from '../Board/LaidHat';

/** The hat lies beside its owner on the mat; so far to the right of where it would by a stool. */
const ASIDE = 0.06;

/** Whoever plays takes off their hat under the low roof of a hut, and lays it beside them. */
export class HutHats {
  readonly object = new Group();
  readonly #huts: readonly ChoiHut[];
  readonly #tones: DataTexture;
  readonly #groundAt: (x: number, z: number) => number;
  readonly #hats: (LaidHat | undefined)[] = [];
  readonly #spots: readonly { readonly x: number; readonly z: number; readonly yaw: number }[];

  constructor(
    huts: readonly ChoiHut[],
    tones: DataTexture,
    groundAt: (x: number, z: number) => number,
  ) {
    [this.#huts, this.#tones, this.#groundAt] = [huts, tones, groundAt];
    this.#spots = huts.map((hut) => {
      const spot = { x: 0, z: 0 };
      placeIn(hut, ASIDE, 0, spot);
      return { ...spot, yaw: hut.yaw };
    });
  }

  /** Whose hat lies in a hut, by what they have on; null for nobody's. */
  show(hut: number, outfit: OutfitId | null): void {
    const spot = this.#spots[hut];
    if (!spot || (outfit === null && !this.#hats[hut])) return;
    const hat = (this.#hats[hut] ??= this.#lay(hut));
    if (outfit === null) hat.object.visible = false;
    else hat.update(spot, outfit);
  }

  setLight(light: Color): void {
    for (const hat of this.#hats) hat?.setLight(light);
  }

  dispose(): void {
    for (const hat of this.#hats) hat?.dispose();
  }

  #lay(hut: number): LaidHat {
    const hat = new LaidHat(this.#tones);
    const floor = new Group();
    const { foot, floor: height } = this.#huts[hut] ?? { foot: { x: 0, z: 0 }, floor: 0 };
    floor.position.y = this.#groundAt(foot.x, foot.z) + height;
    floor.add(hat.object);
    this.object.add(floor);
    return hat;
  }
}
