import { MathUtils, type Camera, type DataTexture, type Object3D } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import { createFolkLook, type FolkLook } from '../../../data/folk';
import { TROUPE, type TroupeRole } from '../../../data/tet';
import { HANDS, raisedAt } from '../../pastimes/tet/drumTune';
import type { LionTroupe } from '../../pastimes/tet/LionTroupe';
import { jumpForJoy } from '../Figure/hidePoses';
import { beatDrum, clapAlong, clash, waddle } from '../Figure/lionPoses';
import type { FolkPose } from '../Folk/folkPoses';
import { WalkerCrew, type Gait } from '../Folk/WalkerCrew';
import { outfitOf } from './troupeOutfits';

/** The troupe is dressed alike; ông Địa has a green gown, and the children their new clothes. */
const COLORS = {
  dia: { top: '#1F9E77', trim: '#FFC52E', legs: '#D2281E' },
  drum: { top: '#FFC52E', trim: '#D2281E', legs: '#D2281E' },
  cymbals: { top: '#FFC52E', trim: '#D2281E', legs: '#D2281E' },
} as const;
const NEW_CLOTHES = ['#E2342B', '#FF8FA3', '#F4B52E'] as const;

function lookOf(role: TroupeRole, seed: number, index: number): FolkLook {
  const look = createFolkLook({
    ...{ seed, hold: 'none', hat: 'none', child: role === 'kid' },
    task: role === 'kid' ? 'play' : 'stroll',
  });
  if (role === 'kid') {
    const top = NEW_CLOTHES[index % NEW_CLOTHES.length] ?? NEW_CLOTHES[0];
    return {
      ...look,
      top: 'tunic',
      rolled: false,
      colors: { ...look.colors, top, trim: '#FFE9B0' },
    };
  }
  return {
    ...look,
    ...{ top: role === 'dia' ? 'tunic' : 'shirt', rolled: false },
    // Under the mask there is no hair to be seen.
    hair: role === 'dia' ? 'bald' : 'short',
    colors: { ...look.colors, ...COLORS[role] },
  };
}

/** Who goes along with the lion: ông Địa in his mask, the drum, the cymbals and the children. */
export class TroupeView {
  readonly #troupe: LionTroupe;
  readonly #crew: WalkerCrew;
  /** From 0 on the way to 1 in a dance. */
  #lively = 0;

  constructor(troupe: LionTroupe, tones: DataTexture, heightAt: (x: number, z: number) => number) {
    this.#troupe = troupe;
    this.#crew = new WalkerCrew(
      'lion-troupe',
      troupe.people,
      TROUPE.map(({ role, seed }, index) => lookOf(role, seed, index)),
      tones,
      heightAt,
      TROUPE.map(({ role }) => outfitOf(role)),
    );
  }

  get object(): Object3D {
    return this.#crew.object;
  }

  setOutlineDistance(distance: number): void {
    this.#crew.setOutlineDistance(distance);
  }

  step(dt: number): void {
    this.#crew.step(dt);
    this.#lively = MathUtils.damp(this.#lively, this.#troupe.dancing ? 1 : 0, 5, dt);
  }

  update(alpha: number, camera: Camera): void {
    this.#crew.update(alpha, camera, !this.#troupe.out, this.#pose, this.#feeling);
  }

  dispose(): void {
    this.#crew.dispose();
  }

  readonly #feeling = (index: number): ExpressionId => {
    if (this.#lively < 0.5) return 'happy';
    return TROUPE[index]?.role === 'drum' ? 'determined' : 'laughing';
  };

  readonly #pose = (index: number, pose: FolkPose, { pace }: Readonly<Gait>): void => {
    const { beat } = this.#troupe;
    const clock = this.#crew.clockOf(index);
    const standing = this.#lively * Math.max(1 - pace, 0);
    switch (TROUPE[index]?.role) {
      case 'dia':
        waddle(pose, clock, beat, this.#lively * Math.max(1 - pace * 0.6, 0));
        break;
      case 'drum':
        beatDrum(pose, raisedAt(beat, HANDS.left), raisedAt(beat, HANDS.right));
        break;
      case 'cymbals':
        clash(pose, raisedAt(beat, HANDS.cymbals));
        break;
      case 'kid':
        // One of them cannot keep still; the others clap, and take turns at it.
        if (standing > 0.6 && Math.floor(clock / 3.2 + index) % 3 === 0) jumpForJoy(pose, clock);
        else clapAlong(pose, beat, Math.max(standing, 0.5));
        break;
      case undefined:
    }
  };
}
