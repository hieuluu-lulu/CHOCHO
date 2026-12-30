import { Group, MathUtils, type Camera, type DataTexture } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import { createFolkLook } from '../../../data/folk';
import type { Drenchable } from '../../pastimes/group/Homegoers';
import type { RaceCrowd } from '../../pastimes/race/RaceCrowd';
import { jumpForJoy } from '../Figure/hidePoses';
import type { FigurePart } from '../Figure/figureModel';
import type { FolkPose } from '../Folk/folkPoses';
import { WalkerCrew, type Unseen } from '../Folk/WalkerCrew';
import { HatSpray } from './HatSpray';
import { scoopingHat, wavingHat } from './raceOutfits';
import { clapHands, FLINGS_AT, SPLASH_TIME, splashWithHat, waveHat } from './racePoses';

/** From this much on they are not to be held any longer. */
const WILD = 0.42;
/** Water leaves the hat this high, and so far before whoever holds it. */
const HAT = { up: 1.05, ahead: 0.5 } as const;

/** Old and young who watch the race: they jump, clap, wave their nón, and splash with them. */
export class RaceCrowdView {
  readonly object = new Group();
  readonly #crowd: RaceCrowd;
  readonly #crew: WalkerCrew;
  readonly #spray: HatSpray;
  readonly #heightAt: (x: number, z: number) => number;

  constructor(
    crowd: RaceCrowd,
    tones: DataTexture,
    heightAt: (x: number, z: number) => number,
    drenched: Drenchable,
  ) {
    this.#crowd = crowd;
    this.#heightAt = heightAt;
    const { fans } = crowd;
    this.#crew = new WalkerCrew(
      'race-crowd',
      fans.map(({ walker }) => walker.body),
      fans.map(({ look: { seed, child = false, old = false, cheers } }) =>
        createFolkLook({
          ...{ seed, child, old, task: 'play', hold: 'none' },
          // Whoever has a nón in their hands has none on their head.
          ...(cheers === 'splash' || cheers === 'hat' ? { hat: 'none' } : {}),
        }),
      ),
      tones,
      heightAt,
      fans.map(({ look: { cheers } }): FigurePart[] =>
        cheers === 'splash' ? scoopingHat() : cheers === 'hat' ? wavingHat() : [],
      ),
      drenched,
    );
    this.#spray = new HatSpray(fans.filter(({ look }) => look.cheers === 'splash').length);
    this.object.name = 'race-crowd';
    this.object.add(this.#crew.object, this.#spray.object);
  }

  setOutlineDistance(distance: number): void {
    this.#crew.setOutlineDistance(distance);
  }

  step(dt: number): void {
    this.#crew.step(dt);
  }

  update(alpha: number, camera: Camera, isGone: Unseen): void {
    this.#crew.update(alpha, camera, false, this.#pose, this.#feeling, isGone);
    this.#spray.begin();
    if (this.#crew.object.visible) this.#fling();
    this.#spray.end();
  }

  dispose(): void {
    this.#crew.dispose();
    this.#spray.object.dispose();
  }

  #fling(): void {
    this.#crowd.fans.forEach(({ look, zeal, walker: { body, mood } }, index) => {
      if (look.cheers !== 'splash' || zeal < WILD || mood !== 'idle') return;
      const age = ((this.#shareOf(index) + 1 - FLINGS_AT) % 1) * SPLASH_TIME;
      const { x, z, facing } = body;
      this.#spray.add({
        x: x - Math.sin(facing) * HAT.ahead,
        y: this.#heightAt(x, z) + HAT.up * (look.child ? 0.8 : 1),
        z: z - Math.cos(facing) * HAT.ahead,
        ...{ yaw: facing, age },
      });
    });
  }

  /** How far somebody is with throwing one hat of water; no two of them throw at once. */
  #shareOf(index: number): number {
    return (this.#crew.clockOf(index) / SPLASH_TIME) % 1;
  }

  readonly #feeling = (index: number): ExpressionId => {
    const zeal = this.#crowd.fans[index]?.zeal ?? 0;
    if (zeal > WILD) return 'laughing';
    return zeal > 0.1 ? 'eager' : 'happy';
  };

  readonly #pose = (index: number, pose: FolkPose): void => {
    const fan = this.#crowd.fans[index];
    if (fan?.walker.mood !== 'idle') return;
    const clock = this.#crew.clockOf(index);
    const { zeal } = fan;
    switch (fan.look.cheers) {
      case 'splash':
        splashWithHat(
          pose,
          this.#shareOf(index),
          MathUtils.smoothstep(zeal, WILD - 0.14, WILD + 0.02),
        );
        return;
      case 'hat':
        waveHat(pose, clock, Math.min(zeal * 1.6, 1));
        return;
      case 'jump':
        if (zeal > WILD) jumpForJoy(pose, clock);
        else if (zeal > 0.12) clapHands(pose, clock, 0.9);
        return;
      case 'clap':
        clapHands(pose, clock, zeal > 0.12 ? 0.95 : 0);
    }
  };
}
