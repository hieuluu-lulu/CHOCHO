import { type Camera, type DataTexture, type Object3D } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import { createFolkLook } from '../../../data/folk';
import { TUG_CONFIG, TUG_DRUMMER, TUG_KIDS } from '../../../data/tug';
import type { Drenchable } from '../../pastimes/group/Homegoers';
import type { TugTeam } from '../../pastimes/tug/TugTeam';
import { handGame, jumpForJoy } from '../Figure/hidePoses';
import { drumBeat, haul, topple } from '../Figure/ropePoses';
import type { FolkPose } from '../Folk/folkPoses';
import { WalkerCrew, type Unseen } from '../Folk/WalkerCrew';

/** The one at the drum is the last of the crew. */
const AT_DRUM = TUG_KIDS.length;

/** How the game stands, for those who play along. */
export interface TugMoment {
  /** How hard everybody pulls just now, from 0 to 1. */
  readonly strain: number;
  /** Whether the rope is in their hands. */
  readonly taut: boolean;
}

/** The six children on the rope, and the one with the drumsticks. */
export class TugTeamView {
  readonly #team: TugTeam;
  readonly #crew: WalkerCrew;
  #moment: TugMoment = { strain: 0, taut: false };

  constructor(
    team: TugTeam,
    tones: DataTexture,
    heightAt: (x: number, z: number) => number,
    drenched: Drenchable,
  ) {
    this.#team = team;
    this.#crew = new WalkerCrew(
      'tug-team',
      [...team.kids, team.drummer].map(({ body }) => body),
      [...TUG_KIDS, TUG_DRUMMER].map(({ seed }) =>
        createFolkLook({ seed, task: 'play', child: true }),
      ),
      tones,
      heightAt,
      [],
      drenched,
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

  update(alpha: number, camera: Camera, isGone: Unseen, moment: TugMoment): void {
    this.#moment = moment;
    this.#crew.update(alpha, camera, false, this.#pose, this.#feeling, isGone);
  }

  dispose(): void {
    this.#crew.dispose();
  }

  readonly #feeling = (index: number): ExpressionId => {
    const { strain, taut } = this.#moment;
    if (index === AT_DRUM) return taut ? 'eager' : 'happy';
    switch (this.#team.kids[index]?.mood) {
      case 'holding':
        return strain > 0.35 ? 'straining' : 'determined';
      // One lands on one's bottom, and laughs about it.
      case 'toppled':
      case 'joy':
        return 'laughing';
      case 'running':
        return 'eager';
      case 'idle':
      case undefined:
        return 'happy';
    }
  };

  readonly #pose = (index: number, pose: FolkPose): void => {
    const { strain, taut } = this.#moment;
    const clock = this.#crew.clockOf(index);
    if (index === AT_DRUM) {
      if (this.#team.drummer.mood === 'idle')
        drumBeat(pose, taut ? strain : 0, taut ? 1 : 0.35, clock);
      return;
    }
    const kid = this.#team.kids[index];
    if (!kid) return;
    // Nobody pulls quite as the one next to them does.
    const own = strain * (0.88 + Math.sin(clock * 3.1) * 0.12);
    if (kid.mood === 'holding') haul(pose, own);
    else if (kid.mood === 'toppled') topple(pose, Math.min(kid.since / TUG_CONFIG.fall, 1));
    else if (kid.mood === 'joy') jumpForJoy(pose, clock);
    // Two of them pass the time with a hand game.
    else if (kid.mood === 'idle' && index % 3 === 0) handGame(pose, this.#crew.clockOf(0));
  };
}
