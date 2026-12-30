import type { Camera, DataTexture, Object3D } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import { FAN_KIDS } from '../../../data/football';
import { createFolkLook } from '../../../data/folk';
import type { TouchlineFans } from '../../pastimes/football/TouchlineFans';
import { jumpForJoy } from '../Figure/hidePoses';
import { cheerOn } from '../Figure/recessPoses';
import type { FolkPose } from '../Folk/folkPoses';
import { WalkerCrew } from '../Folk/WalkerCrew';

/** The children beside the football field. */
export class FansView {
  readonly #fans: TouchlineFans;
  readonly #crew: WalkerCrew;

  constructor(fans: TouchlineFans, tones: DataTexture, heightAt: (x: number, z: number) => number) {
    this.#fans = fans;
    this.#crew = new WalkerCrew(
      'football-fans',
      fans.kids.map(({ body }) => body),
      FAN_KIDS.slice(0, fans.kids.length).map(({ seed }) =>
        createFolkLook({ seed, task: 'play', child: true }),
      ),
      tones,
      heightAt,
      [],
      fans.homegoers,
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
  }

  update(alpha: number, camera: Camera): void {
    this.#crew.update(alpha, camera, false, this.#pose, this.#feeling, this.#isGone);
  }

  dispose(): void {
    this.#crew.dispose();
  }

  readonly #isGone = (index: number): boolean => this.#fans.homegoers.isGone(index);

  readonly #feeling = (index: number): ExpressionId => {
    const mood = this.#fans.kids[index]?.mood;
    return mood === 'joy' ? 'laughing' : mood === 'watch' ? 'eager' : 'happy';
  };

  readonly #pose = (index: number, pose: FolkPose): void => {
    const mood = this.#fans.kids[index]?.mood;
    const clock = this.#crew.clockOf(index);
    if (mood === 'joy') jumpForJoy(pose, clock);
    else if (mood === 'watch') cheerOn(pose, clock);
  };
}
