import { Group, MathUtils, type Camera, type Color, type Object3D, type Vector3 } from 'three';
import { LOAN_ASKED, LOAN_NONE } from '../../../../shared/loans';
import {
  BASKET_QUARTERS,
  BICYCLE_LEFT,
  BICYCLE_NONE,
  isRiding,
  LOAD_BASKET,
  LOAD_DENTED,
  LOAD_NONE,
  LOAD_RING,
  POSE_FIELDS,
  type Motion,
} from '../../../../shared/motion';
import { SANDAL_COUNT, type SandalRow } from '../../../../shared/village';
import type { MatchSide } from '../../../../shared/footballMatch';
import type { Team } from '../../../data/company';
import type { SoakLevel } from '../../../data/ditch';
import { EXPRESSION_IDS } from '../../../data/expressions';
import { lanternOf } from '../../../data/fair';
import { GIFTS } from '../../../data/feast';
import { TEAM_COLORS } from '../../../data/football';
import { DEFAULT_OUTFIT, OUTFITS } from '../../../data/outfits';
import { easyStroke, strokeAt } from '../../pastimes/race/raceBeat';
import type { RaceMoment } from '../../pastimes/race/raceDoing';
import { BicycleView } from '../Bicycle/BicycleView';
import type { Wearer } from '../Cloth/Tug';
import type { Craft } from '../Fair/CraftView';
import { liesOnBack } from '../Figure/sleepPoses';
import { BackLoad } from '../Player/BackLoad';
import { HandTools, TOOLS } from '../Player/HandTools';
import { createPose } from '../Player/PlayerAnimator';
import { PlayerCharacter } from '../Player/PlayerCharacter';
import { GiftBasket } from '../Pastimes/GiftBasket';
import { HandPaddle } from '../Pastimes/HandPaddle';
import { crewPose } from '../Race/racePoses';
import { SandalView } from '../Sandals/SandalView';
import { HandLantern } from '../Story/HandLantern';
import { createToneRamp } from '../celShading';
import { FriendCage } from './FriendCage';
import { FriendCraft } from './FriendCraft';
import { FriendPuppy } from './FriendPuppy';
import { NameTag } from './NameTag';
import { SpeechBubble, type Said } from './SpeechBubble';
import { ReportedBicycle, ReportedSandal } from './reported';

/** The name hangs so high over the feet: clear of the hat, also of one in the saddle. */
const TAG_HEIGHT = 1.78;
/** The stick for a mõ, as it is told. */
const BEATER = TOOLS.indexOf('beater') + 1;
/** What they say hangs over their name: so far above it, as a share of the distance. */
const BUBBLE_LIFT = 0.058;
/** Of two on one bicycle, the name of the one behind hangs over that of the rider. */
const PILLION_TAG_HEIGHT = 2.12;
/** A bicycle this close to somebody on the ferry is on it as well. */
const ON_BOARD = 3;
/** On the roof of a boat it is higher up than on any landing. */
const ON_ROOF = 1;
/** How quickly somebody who has gone quiet comes to stand, per second. */
const SETTLE = 6;
/** Beyond this a friend casts no shadow: none are drawn there. */
const SHADOW_DISTANCE = 45;
/** Nor does anybody see them blink from farther away than this. */
const FACE_DISTANCE = 26;
/** In a race: an arm that is up like this pulls a paddle, and whoever has not for so long rests. */
const REACHES = 1.3;
const IDLE = 1.8;
/** The arcs of a ring of the bell are long gone after so many seconds. */
const NEVER = 60;

/** What a friend's window told of one moment, as far as it is about them. */
export interface FriendLook {
  readonly motion: Readonly<Motion>;
  readonly sandals: readonly Readonly<SandalRow>[];
}

/**
 * Somebody else who plays along, drawn from what their window reports: the same kid in a shirt
 * of their own colour and number, with their name overhead, their sandals wherever they threw
 * them, and their bicycle wherever they left it. Whoever sits on something that is drawn here, a
 * bicycle or the ferry, is put onto that, and not where they were told to be a moment ago.
 */
export class FriendView {
  readonly object = new Group();
  readonly #character = new PlayerCharacter();
  readonly #bicycle = new ReportedBicycle();
  readonly #bicycleView = new BicycleView(this.#bicycle);
  /** One that they have borrowed; made for whoever does. */
  readonly #loan = new ReportedBicycle();
  #loanView: BicycleView | null = null;
  readonly #sandals = Array.from({ length: SANDAL_COUNT }, () => new ReportedSandal());
  readonly #sandalView = new SandalView(this.#sandals, { rings: false });
  readonly #paddle = new HandPaddle();
  readonly #gift = new GiftBasket();
  readonly #lantern = new HandLantern();
  readonly #craft = new FriendCraft();
  readonly #back = new BackLoad();
  readonly #tones = createToneRamp();
  /** Made for whoever takes one up. */
  #tools: HandTools | null = null;
  readonly #puppy = new FriendPuppy(this.#tones);
  readonly #tag: NameTag;
  readonly #bubble = new SpeechBubble(BUBBLE_LIFT);
  readonly #team: Team;
  readonly #pose = createPose();
  readonly #cage = new FriendCage(this.#character.object.position, this.#pose);
  /** From 0, as reported, to 1: standing still, since nothing is reported any more. */
  #rest = 0;
  #bells: number | null = null;
  #sinceBell = NEVER;
  #time = 0;
  /** When they last reached out with their paddle, in a race. */
  #rowed = -Infinity;
  /** Whether they hide from whoever looks: then nothing says who they are. */
  nameless = false;
  /** Whether somebody else has their bicycle, with whom it is drawn. */
  lends = false;
  /** The colour of the bicycle that they have borrowed; null for one that is not theirs to have. */
  borrows: string | null = null;

  constructor(name: string, team: Team) {
    this.#team = team;
    this.#tag = new NameTag(name, team.color);
    this.object.name = 'friend';
    this.#character.object.rotation.order = 'YXZ';
    if (this.#tag.object) this.object.add(this.#tag.object);
    if (this.#bubble.object) this.object.add(this.#bubble.object);
    this.object.add(this.#character.object, this.#bicycleView.object, this.#sandalView.object);
    this.object.add(this.#paddle.object, this.#gift.object, this.#lantern.object);
    this.object.add(this.#puppy.object, this.#craft.object, this.#cage.object);
    this.#character.attach('torso', this.#back.object);
  }

  /** Where they are, as they are drawn. */
  get position(): Readonly<Vector3> {
    return this.#character.object.position;
  }

  /** The light of a lamp they stand in, by which their colours are multiplied. */
  setLight(light: Color): void {
    this.#character.setLight(light);
    this.#tools?.setLight(light);
    this.#craft.setLight(light);
  }

  /** On the football field: the vest of their side, and their name in the same colour. */
  set side(side: MatchSide | null) {
    this.#character.wearBib(side);
    this.#tag.team = side === null ? null : TEAM_COLORS[side];
  }

  /** What they said last: it hangs over them for a while, if it is news. */
  hear(saying: Said | null): void {
    this.#bubble.hear(saying);
  }

  /** What hangs over them right now; empty when nothing does. */
  get says(): string {
    return this.#bubble.text;
  }

  /** The lantern that they make, and where its candle is; null while they make none. */
  get craft(): Craft | null {
    return this.#craft.shown;
  }

  /** Whoever has these shorts on; for the dog that has hold of them. */
  get wearer(): Wearer {
    return this.#character;
  }

  /** The bicycle that they ride as it is drawn, for whoever sits behind them. */
  get rack(): Object3D {
    return this.#ridden.object;
  }

  get #ridden(): BicycleView {
    return this.#loan.ridden && this.#loanView ? this.#loanView : this.#bicycleView;
  }

  /**
   * Shows them as they were told to be, `seconds` after the last time. `silent`: no report comes
   * any more, and they come to stand on the ground, which is at `ground`. Returns whether they
   * have just rung their bell.
   */
  update(
    { motion, sandals }: FriendLook,
    silent: boolean,
    ground: number,
    time: number,
    seconds: number,
  ): boolean {
    this.#time = time;
    this.#bubble.update(seconds);
    this.#paddle.object.visible = false;
    const riding = isRiding(motion);
    // In the saddle, behind somebody, on a stool or on their knees they stay as they are.
    const stands = silent && !riding && motion.settled === 0;
    this.#rest = MathUtils.clamp(this.#rest + (stands ? SETTLE : -SETTLE) * seconds, 0, 1);

    const { object } = this.#character;
    const y = motion.grounded === 1 ? motion.y : MathUtils.lerp(motion.y, ground, this.#rest);
    object.position.set(motion.x, y, motion.z);
    // Only in the saddle does the slope tilt them, as it does the bicycle.
    object.rotation.set(riding ? motion.pitch : 0, motion.facing, motion.roll, 'YXZ');
    const pose = this.#pose;
    for (const joint of POSE_FIELDS) pose[joint] = motion[joint] * (1 - this.#rest);
    this.#character.applyPose(pose);

    const outfit = OUTFITS[motion.outfit]?.id ?? DEFAULT_OUTFIT;
    this.#character.wear(outfit, this.#team);
    const asleep = motion.asleep === 1;
    // With a beater in their hand they sit in a hut of bài chòi, and their hat lies beside them.
    this.#character.setAsleep(asleep, motion.tool === BEATER || liesOnBack(pose));
    this.#character.setSandals(asleep ? 0 : motion.sandals);
    this.#character.feel(EXPRESSION_IDS[motion.face] ?? 'calm', seconds);
    this.#character.showPatches(motion.patches);
    this.#character.soak(motion.soak as SoakLevel);
    this.#gift.show(GIFTS[motion.gift - 1] ?? null);
    // The one that they make is drawn with their work, until they get up with it.
    const lantern = motion.craft === 0 ? lanternOf(motion.lantern) : null;
    this.#lantern.object.visible = lantern !== null;
    if (lantern) this.#lantern.take(lantern);
    this.#shoulder(motion.load);
    this.#equip(motion.tool);
    this.#craft.update(motion.craft, object.position, motion.facing, pose, seconds);
    this.#place(TAG_HEIGHT);

    this.#sandals.forEach((sandal, index) => {
      const row = sandals[index];
      if (row) sandal.read(row);
    });
    this.#sandalView.update(1, time, outfit);

    this.#bicycle.read(motion);
    this.#sinceBell += seconds;
    const rang = this.#bells !== null && this.#bells !== motion.bells;
    if (rang) this.#sinceBell = 0;
    this.#bells = motion.bells;
    this.#bicycleView.object.visible = motion.bicycle !== BICYCLE_NONE && !this.lends;
    if (this.#bicycleView.object.visible) this.#bicycleView.update(1, time, this.#sinceBell);
    this.#showLoan(motion, time);
    this.#puppy.update(motion, seconds);
    this.#puppy.goAlong(motion, object.position, riding ? this.#ridden.basket : null);
    this.#cage.update(motion, riding ? this.#ridden.basket : null, ground, time);
    this.#disguise(motion.guise > 0);
    return rang;
  }

  /** The bicycle that they have borrowed, ridden or left wherever it is. */
  #showLoan(motion: Readonly<Motion>, time: number): void {
    const { borrows } = this;
    const has = motion.loan !== LOAN_NONE && motion.loanState !== LOAN_ASKED;
    this.#loan.readLoan(motion);
    if (!has || borrows === null) {
      this.#loan.ridden = false;
      if (this.#loanView) this.#loanView.object.visible = false;
      return;
    }
    if (!this.#loanView) {
      this.#loanView = new BicycleView(this.#loan);
      this.object.add(this.#loanView.object);
    }
    this.#loanView.paint(borrows);
    this.#loanView.object.visible = true;
    this.#loanView.update(1, time, this.#sinceBell);
  }

  /**
   * In trốn tìm they go as somebody of the market, who is drawn elsewhere: nothing of themselves
   * is seen then, nor what they say, and least of all their name.
   */
  #disguise(disguised: boolean): void {
    this.#character.object.visible = !disguised;
    const told = !disguised && !this.nameless;
    if (this.#tag.object) this.#tag.object.visible = told;
    if (this.#bubble.object) this.#bubble.object.visible &&= told;
    if (!disguised) return;
    for (const { object } of [this.#gift, this.#lantern, this.#puppy, this.#craft])
      object.visible = false;
  }

  /** They sit behind somebody whose bicycle is drawn like this. Call after `update`. */
  sitOn(bicycle: Object3D): void {
    const { object } = this.#character;
    object.position.copy(bicycle.position);
    object.rotation.copy(bicycle.rotation);
    this.#place(PILLION_TAG_HEIGHT);
  }

  /** They stand on a boat, here, and their bicycle, if they have it along, there. */
  board(berth: Readonly<Vector3>, rack: Readonly<Vector3>, heading: number, told: Motion): void {
    const { object } = this.#character;
    object.position.copy(berth);
    object.rotation.set(0, heading, 0, 'YXZ');
    this.#place(TAG_HEIGHT);
    this.#puppy.goAlong(told, berth, null);
    this.#stow(rack, heading, told, -Infinity);
  }

  /** They sit in a boat that takes them along, here, and row; their bicycle is on its roof. */
  sitIn(seat: Readonly<Vector3>, rack: Readonly<Vector3>, heading: number, told: Motion): void {
    const { object } = this.#character;
    object.position.copy(seat);
    object.rotation.set(0, heading, 0, 'YXZ');
    this.#paddle.hold(seat, heading, this.#pose);
    this.#place(PILLION_TAG_HEIGHT);
    this.#puppy.goAlong(told, seat, null);
    this.#stow(rack, heading, told, ON_ROOF);
  }

  /**
   * They sit in a boat of the race, here, and row with everybody else: to this window's own drum,
   * since what they report comes a moment late. Whoever has not touched their paddle for a while
   * is not made to look as if they had.
   */
  rowIn(seat: Readonly<Vector3>, heading: number, moment: RaceMoment, beat: number | null): void {
    const { object } = this.#character;
    const pose = this.#pose;
    if (Math.max(pose.leftArm, pose.rightArm) > REACHES) this.#rowed = this.#time;
    const rows = beat !== null && this.#time - this.#rowed < IDLE;
    const stroke = rows ? strokeAt(beat) : moment.doing === 'home' ? easyStroke(this.#time) : 0;
    crewPose(pose, moment, stroke, this.#time);
    this.#character.applyPose(pose);
    object.position.copy(seat);
    object.rotation.set(0, heading, 0, 'YXZ');
    this.#paddle.hold(seat, heading, pose, moment.port);
    this.#place(PILLION_TAG_HEIGHT);
  }

  /** The bicycle that they have with them goes along in the boat, just as here. */
  #stow(rack: Readonly<Vector3>, heading: number, told: Motion, least: number): void {
    const loan = this.#loanView?.object.visible === true ? this.#loanView : null;
    for (const [view, shown] of [
      [loan, this.#loan],
      [told.bicycle === BICYCLE_LEFT ? this.#bicycleView : null, this.#bicycle],
    ] as const) {
      const { x, y, z } = shown.position;
      if (!view || y <= least || Math.hypot(x - told.x, z - told.z) > ON_BOARD) continue;
      shown.standAt(rack, heading);
      view.update(1, this.#time, this.#sinceBell);
      return;
    }
  }

  /** Their name is faint while they are in a menu or out of reach. */
  set away(away: boolean) {
    this.#tag.faint = away;
  }

  /** Leaves out what cannot be made out from where the camera is. Call after `update`. */
  cull(camera: Camera, outlineDistance: number): void {
    const distance = this.position.distanceTo(camera.position);
    this.#character.setDetail(
      distance < outlineDistance,
      distance < SHADOW_DISTANCE,
      distance < FACE_DISTANCE,
    );
    this.#bicycleView.cull(camera);
    this.#loanView?.cull(camera);
    this.#puppy.cull(camera);
    this.#cage.cull(camera);
  }

  /** Releases what `disposeObject3D` cannot reach. */
  dispose(): void {
    this.#character.dispose();
    this.#bicycleView.dispose();
    this.#loanView?.dispose();
    this.#sandalView.dispose();
    this.#paddle.dispose();
    this.#gift.dispose();
    this.#lantern.dispose();
    this.#craft.dispose();
    this.#back.dispose();
    this.#tools?.dispose();
    this.#cage.dispose();
    this.#tag.dispose();
    this.#bubble.dispose();
    this.#puppy.dispose();
    this.#tones.dispose();
  }

  #shoulder(load: number): void {
    if (load >= LOAD_BASKET) this.#back.show('basket', (load - LOAD_BASKET) / BASKET_QUARTERS);
    else if (load === LOAD_NONE) this.#back.show(null);
    else if (load === LOAD_RING) this.#back.show('ring');
    else this.#back.show(load === LOAD_DENTED ? 'dented' : 'parcel');
  }

  #equip(tool: number): void {
    if (tool > 0 && !this.#tools) {
      this.#tools = new HandTools();
      this.#character.attach('right-forearm', this.#tools.right);
      this.#character.attach('left-forearm', this.#tools.left);
    }
    this.#tools?.show(TOOLS[tool - 1] ?? null, this.#time);
  }

  /** What goes with them goes where they are now: their name over them, and what they carry. */
  #place(height: number): void {
    const { position, rotation } = this.#character.object;
    const { x, y, z } = position;
    if (this.#gift.object.visible) this.#gift.hang(position, rotation.y, this.#pose);
    if (this.#lantern.object.visible)
      this.#lantern.hang(position, rotation.y, this.#pose, this.#time);
    this.#tag.object?.position.set(x, y + height, z);
    this.#bubble.object?.position.set(x, y + height, z);
  }
}
