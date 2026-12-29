import { Group, MathUtils, type DataTexture } from 'three';
import { createFolkLook, FOLK_CONFIG } from '../../../data/folk';
import { GUISES } from '../../../data/hiding';
import { createRandom } from '../../../utils/createRandom';
import { disposeObject3D } from '../../../utils/disposeObject3D';
import { wrapAngle, type Visitor } from '../Fauna/AnimalBody';
import { FigureCrew } from '../Figure/FigureCrew';
import { giveAway } from '../Figure/hidePoses';
import { Folk } from '../Folk/Folk';
import { folkMember } from '../Folk/folkFace';
import { feelingOf } from '../Folk/folkFeelings';
import { createFolkPose, poseFolk } from '../Folk/folkPoses';

/** Farther than this in one step they did not walk: they are somewhere else now. */
const LEAP = 1.5;

export interface GuiseSpot {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

/**
 * Somebody who passes themselves off as one of the people of the market. They are made, posed and
 * moved exactly as those are, and look up and greet like them: there is nothing to tell them by.
 */
export class GuiseFigure {
  readonly object = new Group();
  readonly #tones: DataTexture;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #pose = createFolkPose();
  #guise = 0;
  #crew: FigureCrew | null = null;
  #folk: Folk | null = null;
  #away = 0;

  /** `tones` stays with whoever shows them; `heightAt` knows the ground they stand on. */
  constructor(tones: DataTexture, heightAt: (x: number, z: number) => number) {
    this.#tones = tones;
    this.#heightAt = heightAt;
    this.object.name = 'guise';
    this.object.visible = false;
  }

  /** As whom they go now; 0 for nobody. */
  get guise(): number {
    return this.#guise;
  }

  /** One step in which they are here, as so and so. `visitor` is whoever looks at the game. */
  step(dt: number, guise: number, { x, z, yaw }: GuiseSpot, visitor: Visitor): void {
    if (guise !== this.#guise) this.#dress(guise);
    const folk = this.#folk;
    if (!folk) return;
    if (Math.hypot(x - folk.x, z - folk.z) > LEAP) folk.appear(x, z, yaw);
    else folk.lead(x, z, yaw);
    folk.update(dt, visitor);
  }

  /** Shows them between the last two steps. `tell`: how much they give themselves away, 0 to 1. */
  update(alpha: number, time: number, tell = 0): void {
    const [folk, crew] = [this.#folk, this.#crew];
    this.object.visible = folk !== null;
    if (!folk || !crew) return;
    const { lerp } = MathUtils;
    const yaw = folk.previousYaw + wrapAngle(folk.yaw - folk.previousYaw) * alpha;
    crew.place(
      0,
      lerp(folk.previousX, folk.x, alpha),
      lerp(folk.previousY, folk.y, alpha),
      lerp(folk.previousZ, folk.z, alpha),
      yaw,
    );
    poseFolk(folk, this.#pose, time);
    giveAway(this.#pose, folk.clock, tell);
    crew.pose(0, this.#pose);
    // It is all they can do not to laugh.
    crew.feel(0, tell > 0.5 ? 'laughing' : feelingOf(folk), time, this.#away);
  }

  /** From afar neither an outline nor a shadow can be made out, no more than those of the others. */
  setDetail(away: number, outlineDistance: number): void {
    this.#away = away;
    this.#crew?.setDetail(away < outlineDistance * 0.6, away < FOLK_CONFIG.shadow);
  }

  dispose(): void {
    this.#undress();
  }

  #dress(guise: number): void {
    this.#guise = guise;
    const before = this.#folk;
    this.#undress();
    const chosen = GUISES[guise - 1];
    if (!chosen) return;
    this.#crew = new FigureCrew('guise', [folkMember(createFolkLook(chosen))], this.#tones);
    this.object.add(this.#crew.object);
    const [x, z, yaw] = before ? [before.x, before.z, before.yaw] : [0, 0, 0];
    this.#folk = new Folk({ ...chosen, x, z, yaw }, createRandom(chosen.seed), this.#heightAt);
    // From somewhere else altogether, so that they appear where they are.
    if (!before) this.#folk.x = Infinity;
  }

  #undress(): void {
    this.#folk = null;
    const crew = this.#crew;
    if (!crew) return;
    this.#crew = null;
    this.object.remove(crew.object);
    disposeObject3D(crew.object);
    crew.dispose();
  }
}
