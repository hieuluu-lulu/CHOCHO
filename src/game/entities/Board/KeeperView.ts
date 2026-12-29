import { MathUtils, type Camera, type DataTexture, type Group } from 'three';
import type { ExpressionId } from '../../../data/expressions';
import { createFolkLook, FOLK_CONFIG } from '../../../data/folk';
import { MANDARIN_CONFIG } from '../../../data/mandarin';
import type { BoardKeeper } from '../../pastimes/mandarin/BoardKeeper';
import type { BoardPlace } from '../../pastimes/mandarin/boardPlan';
import { wrapAngle } from '../Fauna/AnimalBody';
import { atBoard, type Sowing } from '../Figure/boardPoses';
import { FigureCrew } from '../Figure/FigureCrew';
import { bellFace } from '../Folk/bellFace';
import { folkMember } from '../Folk/folkFace';
import { WalkerCrew } from '../Folk/WalkerCrew';
import { createPose, type PlayerPose } from '../Player/PlayerAnimator';
import { HIP_HEIGHT, SEAT_DEPTH } from '../Player/playerRig';

/** What the child who keeps the board looks like. */
const LOOK = { seed: 2340, task: 'sit', hold: 'none', hat: 'none', child: true } as const;
const REST = createPose();
/** They are glad, or sorry, for so long. */
const REACTION = 2.6;
/** They look up at whoever comes this close, and turn their head so far at most. */
const NOTICES = 5;
const NECK = 1.1;
const SLIDE = 7;
const DAMPING = 8;

/**
 * Whoever keeps the board, on whichever stool: they look up at whoever comes by, think with their
 * chin in their hand, sow, throw up their arms when they win, and shake their head when they do not.
 * In the evening they stand up, and walk home.
 */
export class KeeperView {
  readonly #keeper: BoardKeeper;
  readonly #place: BoardPlace;
  readonly #crew: FigureCrew;
  readonly #walker: WalkerCrew;
  readonly #pose: PlayerPose = createPose();
  readonly #at: { x: number; z: number; yaw: number };
  #thinks = 0;
  #look = 0;
  #up = 0;
  #glad = false;
  /** Seconds for which the end of a game still shows. */
  #moved = 0;

  constructor(
    keeper: BoardKeeper,
    place: BoardPlace,
    tones: DataTexture,
    floorAt: (x: number, z: number) => number,
  ) {
    this.#keeper = keeper;
    this.#place = place;
    this.#at = { ...keeper.stool };
    const look = createFolkLook(LOOK);
    this.#crew = new FigureCrew('board-keeper', [folkMember(look)], tones);
    this.#walker = new WalkerCrew(
      'board-keeper-off',
      [keeper.body],
      [look],
      tones,
      floorAt,
      [],
      keeper.drenched,
    );
  }

  get object(): Group {
    return this.#crew.object;
  }

  /** The same child on their feet, who gets as far as the way home is long. */
  get walker(): Group {
    return this.#walker.object;
  }

  /** A game is over that they have won, or lost. */
  react(won: boolean): void {
    this.#glad = won;
    this.#moved = REACTION;
  }

  /**
   * `sowing` is what their hand does, `thinks` whether it is up to them, `playing` whether there
   * is a game; the visitor is whoever plays in this window.
   */
  update(
    sowing: Readonly<Sowing>,
    { thinks, playing }: { readonly thinks: boolean; readonly playing: boolean },
    visitor: { readonly x: number; readonly z: number },
    seconds: number,
    time: number,
  ): void {
    const { stool, up: risen, walks } = this.#keeper;
    const here = this.#keeper.here && !walks;
    this.#crew.object.visible = here;
    if (!here) {
      Object.assign(this.#at, stool);
      return;
    }
    const at = this.#at;
    at.x = MathUtils.damp(at.x, stool.x, SLIDE, seconds);
    at.z = MathUtils.damp(at.z, stool.z, SLIDE, seconds);
    at.yaw += wrapAngle(stool.yaw - at.yaw) * (1 - Math.exp(-SLIDE * seconds));
    this.#moved = Math.max(this.#moved - seconds, 0);
    const excited = this.#moved > 0;
    this.#up = MathUtils.damp(this.#up, excited && this.#glad ? 1 : 0, DAMPING, seconds);
    this.#thinks = MathUtils.damp(this.#thinks, thinks ? 1 : 0, DAMPING, seconds);

    const { x, z, floor } = this.#place;
    const [dx, dz] = [x + at.x - visitor.x, z + at.z - visitor.z];
    const near = Math.hypot(dx, dz) < NOTICES && (!playing || excited);
    const bearing = MathUtils.clamp(wrapAngle(Math.atan2(dx, dz) - at.yaw), -NECK, NECK);
    this.#look = MathUtils.damp(this.#look, near ? 1 : 0, DAMPING, seconds);

    const pose = Object.assign(this.#pose, REST);
    pose.bob = SEAT_DEPTH - HIP_HEIGHT;
    atBoard(pose, sowing, time, 1);
    this.#gesture(pose, sowing.work, time);
    pose.headYaw = MathUtils.lerp(pose.headYaw, bearing, this.#look);
    pose.nod = MathUtils.lerp(pose.nod, 0.1, this.#look);
    if (excited && !this.#glad) pose.headYaw += Math.sin(time * 9) * 0.3;
    if (risen > 0) this.#rise(pose, MathUtils.smoothstep(risen, 0, 1));
    const { body } = this.#keeper;
    this.#crew.place(
      0,
      risen > 0 ? body.x : x + at.x,
      floor + MANDARIN_CONFIG.stool.height * (1 - risen),
      risen > 0 ? body.z : z + at.z,
      at.yaw,
    );
    this.#crew.pose(0, pose);
    this.#crew.feel(0, this.#feeling, time, Math.hypot(dx, dz));
  }

  /** Glad or sorry at the end of a game, and hard at work in the middle of it. */
  get #feeling(): ExpressionId {
    const startled = bellFace(this.#keeper.body.aside);
    if (startled) return startled;
    if (this.#moved > 0) return this.#glad ? 'laughing' : 'upset';
    if (this.#thinks > 0.5) return 'focused';
    return this.#look > 0.5 ? 'happy' : 'curious';
  }

  /** One step of the way home, or out of the way. */
  step(dt: number): void {
    if (this.#keeper.walks) this.#walker.step(dt);
  }

  /** Shows them on their way. Call after the camera has been placed. */
  cull(alpha: number, camera: Camera): void {
    this.#walker.update(
      ...([alpha, camera, !this.#keeper.walks] as const),
      () => undefined,
      () => 'calm',
    );
  }

  setDetail(away: number): void {
    this.#crew.setDetail(away < FOLK_CONFIG.shadow, away < FOLK_CONFIG.shadow);
  }

  dispose(): void {
    this.#crew.dispose();
    this.#walker.dispose();
  }

  /** From the stool onto their feet, with both hands on their knees on the way. */
  #rise(pose: PlayerPose, share: number): void {
    for (const joint of Object.keys(REST) as (keyof PlayerPose)[])
      pose[joint] = MathUtils.lerp(pose[joint], REST[joint], share);
    const bent = Math.sin(share * Math.PI);
    pose.lean += 0.45 * bent;
    pose.leftArm += 0.5 * bent;
    pose.rightArm += 0.5 * bent;
  }

  #gesture(pose: PlayerPose, busy: number, time: number): void {
    const { lerp } = MathUtils;
    // The chin in the left hand: a hard one, this.
    const chin = this.#thinks * (1 - busy);
    pose.leftArm = lerp(pose.leftArm, 1.32, chin);
    pose.leftElbow = lerp(pose.leftElbow, 2.15, chin);
    pose.leftArmSpread = lerp(pose.leftArmSpread, -0.3, chin);
    pose.headYaw += Math.sin(time * 0.9) * 0.25 * chin;
    // Both arms up, clear of the head, and off the stool with every shout.
    const up = this.#up;
    const shake = Math.sin(time * 19) * 0.12;
    pose.leftArm = lerp(pose.leftArm, 0.1, up);
    pose.rightArm = lerp(pose.rightArm, 0.1, up);
    pose.leftElbow = lerp(pose.leftElbow, 0.25, up);
    pose.rightElbow = lerp(pose.rightElbow, 0.25, up);
    pose.leftArmSpread = lerp(pose.leftArmSpread, 2.2 + shake, up);
    pose.rightArmSpread = lerp(pose.rightArmSpread, 2.2 - shake, up);
    pose.lean = lerp(pose.lean, -0.06, up);
    pose.nod = lerp(pose.nod, 0.1, up);
    pose.bob += Math.abs(Math.sin(time * 8)) * 0.05 * up;
  }
}
