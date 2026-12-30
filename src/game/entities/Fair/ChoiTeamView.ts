import {
  Group,
  type Camera,
  type Color,
  type DataTexture,
  type Matrix4,
  type Vector3,
} from 'three';
import { HUT_COUNT } from '../../../../shared/baiChoi';
import { CHOI_CONFIG } from '../../../data/choi';
import type { ExpressionId } from '../../../data/expressions';
import { CALL, LAUGHS, pulseAt, TRIUMPH } from '../../pastimes/fair/choiBeat';
import { actIn, createHutActing, type HutActing } from '../../pastimes/fair/choiActing';
import type { BroughtLanterns } from '../../pastimes/fair/BroughtLanterns';
import type { ChoiShow } from '../../pastimes/fair/ChoiShow';
import type { ChoiTeam, Percher } from '../../pastimes/fair/ChoiTeam';
import {
  beatLow,
  bowFiddle,
  callCards,
  carryPole,
  clapSlats,
  poseInHut,
  SHOWN,
  unfold,
  type Calling,
} from '../Figure/choiPoses';
import { withLantern } from '../Figure/lanternInHand';
import { wrapAngle } from '../Fauna/AnimalBody';
import type { FolkPose } from '../Folk/folkPoses';
import { WalkerCrew, type Gait, type Unseen } from '../Folk/WalkerCrew';
import { choiPeople } from './choiOutfits';
import { GoerLanterns } from './GoerLanterns';

const HIEU = HUT_COUNT;
const RUNNER = HUT_COUNT + 1;
const FIRST_OF_BAND = HUT_COUNT + 2;
/** Anh Hiệu has the tube in his left arm, and the first of the band her fiddle. */
const RIGHT_HANDED: readonly number[] = [HIEU, FIRST_OF_BAND];
const handFor = (index: number): 'left' | 'right' =>
  RIGHT_HANDED.includes(index) ? 'right' : 'left';
/** How far a lantern swings with a step, as a share of the angle between the legs. */
const SWING = 0.22;

/** What a face shows of what somebody does in a hut; null for nothing in particular. */
export function feelingIn(acting: Readonly<HutActing>): ExpressionId | null {
  const { rung, wrong, won, struck, laughs, dealt, listens, sits } = acting;
  if (rung !== null) return 'eager';
  if (sits < 1) return null;
  if (won < TRIUMPH) return 'laughing';
  if (wrong < 0.75) return 'surprised';
  if (wrong < 4.2) return 'embarrassed';
  if (struck < 0.55) return 'determined';
  if (struck < 2.4) return 'laughing';
  if (laughs > 0.3 && laughs < LAUGHS) return 'laughing';
  if (dealt < Infinity) return 'curious';
  return listens ? 'focused' : 'happy';
}

/** Those of the village at bài chòi, all as one crew: in the huts, before chòi cái, and in it. */
export class ChoiTeamView {
  readonly object = new Group();
  readonly #team: ChoiTeam;
  readonly #show: ChoiShow;
  readonly #crew: WalkerCrew;
  readonly #lanterns: GoerLanterns;
  readonly #brought: BroughtLanterns;
  readonly #heightAt: (x: number, z: number) => number;
  /** How far everybody's lantern swings, as posed last. */
  readonly #sways: number[];
  readonly #acting: readonly HutActing[];
  /** For whoever of the band gets up into chòi cái. */
  readonly #climbing = createHutActing();
  readonly #looks: readonly (readonly number[])[];
  readonly #calling: { -readonly [Key in keyof Calling]: Calling[Key] } = {
    ...{ scene: 'rest', since: 0, named: false, struck: Infinity, laughs: Infinity },
  };
  /** How much the band has got going, from 0 to 1. */
  #plays = 0;

  constructor(
    team: ChoiTeam,
    show: ChoiShow,
    brought: BroughtLanterns,
    looks: readonly (readonly number[])[],
    tones: DataTexture,
    heightAt: (x: number, z: number) => number,
  ) {
    [this.#team, this.#show, this.#looks] = [team, show, looks];
    [this.#brought, this.#heightAt] = [brought, heightAt];
    const { looks: people, worn } = choiPeople();
    const bodies = team.people.map(({ body }) => body);
    this.#crew = new WalkerCrew('choi-team', bodies, people, tones, heightAt, worn);
    this.#acting = team.sitters.map((_, index) => createHutActing(index + 2));
    this.#lanterns = new GoerLanterns(bodies.length);
    this.#sways = bodies.map(() => 0);
    this.object.add(this.#crew.object, this.#lanterns.object);
  }

  setOutlineDistance(distance: number): void {
    this.#crew.setOutlineDistance(distance);
  }

  /** What all their colours are multiplied by: the light that they stand in. */
  setLight(light: Color): void {
    this.#crew.setLight(light);
  }

  step(dt: number): void {
    this.#crew.step(dt);
    const { scene, since, named } = this.#show;
    const plays = scene === 'call' && !named && since > CALL.drawn - 0.3;
    this.#plays += ((plays ? 1 : 0) - this.#plays) * Math.min(dt * 5, 1);
  }

  update(alpha: number, camera: Camera, isGone: Unseen): void {
    const [calling, show] = [this.#calling, this.#show];
    [calling.scene, calling.since, calling.named] = [show.scene, show.since, show.named];
    calling.struck = show.struck === null ? Infinity : (show.huts[show.struck]?.struck ?? Infinity);
    calling.laughs = show.laughing;
    this.#crew.update(alpha, camera, false, this.#pose, this.#feeling, isGone);
    this.#hangLanterns(alpha, isGone);
  }

  /** Whether anh Hiệu has the card in his hand that he calls. */
  get showsCard(): boolean {
    const { scene, since } = this.#show;
    const holds = scene === 'call' && since >= SHOWN.from && since < SHOWN.to;
    return holds && this.#team.hieu.mood === 'calls';
  }

  /** Where the right hand of anh Hiệu, or of whoever runs with the flags, is; null out of sight. */
  handOf(who: 'hieu' | 'runner'): Matrix4 | null {
    return this.#crew.boneOf(who === 'hieu' ? HIEU : RUNNER, 'right-forearm');
  }

  spotOn(index: number, spot: Vector3, target: Vector3): Vector3 {
    return this.#crew.spotOn(index, 'right-forearm', spot, target);
  }

  dispose(): void {
    this.#lanterns.dispose();
    this.#crew.dispose();
  }

  readonly #pose = (index: number, pose: FolkPose, gait: Readonly<Gait>): void => {
    this.#sways[index] = (pose.leftLeg - pose.rightLeg) * SWING * Math.min(gait.pace, 1);
    this.#act(index, pose, gait);
    const load = this.#brought.of(index);
    if (load && !this.#brought.isFree(index))
      withLantern(pose, handFor(index), load.stoops, load.held, this.#crew.clockOf(index));
  };

  #act(index: number, pose: FolkPose, { pace }: Readonly<Gait>): void {
    const { hieu, runner, sitters, band } = this.#team;
    const clock = this.#crew.clockOf(index);
    // It is the same pose for all of them, one after the other.
    unfold(pose);
    if (index < HIEU) {
      const sitter = sitters[index];
      if (sitter) this.#sit(index, sitter, pose, clock);
      return;
    }
    if (index === HIEU) {
      if (hieu.mood === 'calls') callCards(pose, this.#calling, clock);
      return;
    }
    if (index === RUNNER) {
      const { mood, since } = runner.walker;
      const puts = mood === 'gives' ? Math.min(since / CHOI_CONFIG.plants, 1) : 0;
      carryPole(pose, clock * Math.max(pace, 0.12), puts);
      return;
    }
    const part = index - FIRST_OF_BAND;
    const player = band[part];
    if (player?.walker.mood !== 'sits') {
      if (player) this.#getUp(player, pose, clock);
      return;
    }
    // One stroke to a beat; the drum plays two, and the slats fall in between.
    const { since } = this.#show;
    const beat = pulseAt(since) >= 0 ? (since - CALL.drawn) / CALL.pulse : 0;
    if (part === 0) bowFiddle(pose, clock, this.#plays);
    else if (part === 1) beatLow(pose, beat, clock, this.#plays);
    else clapSlats(pose, beat, clock, this.#plays);
  }

  /** On the way in somebody's hand, and meanwhile on the ground before their place. */
  #hangLanterns(alpha: number, isGone: Unseen): void {
    const [lanterns, heightAt] = [this.#lanterns, this.#heightAt];
    lanterns.begin();
    this.#team.people.forEach(({ body }, index) => {
      const load = this.#brought.of(index);
      if (!load || isGone(index)) return;
      if (!load.held) {
        lanterns.stand(index, load.x, heightAt(load.x, load.z), load.z, index);
        return;
      }
      const forearm = this.#crew.boneOf(index, `${handFor(index)}-forearm`);
      const yaw = body.previousFacing + wrapAngle(body.facing - body.previousFacing) * alpha;
      const floor = heightAt(body.x, body.z);
      // Whoever is not in the picture has not been posed.
      if (forearm && forearm.determinant() > 0)
        lanterns.hang(index, forearm, yaw, floor, this.#sways[index] ?? 0);
      else lanterns.hangAt(index, body.x, floor, body.z, yaw);
    });
    lanterns.end();
  }

  #sit(index: number, { walker, climb }: Percher, pose: FolkPose, clock: number): void {
    const acting = this.#acting[index];
    if (!acting || (walker.mood !== 'sits' && walker.mood !== 'climbs')) return;
    actIn(this.#show, index, this.#looks[index] ?? [], acting);
    acting.rung = climb.rung;
    acting.sits = climb.sits;
    poseInHut(pose, acting, clock);
  }

  #getUp({ walker, climb }: Percher, pose: FolkPose, clock: number): void {
    if (walker.mood !== 'climbs') return;
    const acting = this.#climbing;
    acting.rung = climb.rung;
    acting.sits = climb.sits;
    poseInHut(pose, acting, clock);
  }

  readonly #feeling = (index: number): ExpressionId => {
    const { scene, since, named, laughing } = this.#show;
    const { hieu, runner, sitters } = this.#team;
    if (index < HIEU) {
      const acting = this.#acting[index];
      const mood = sitters[index]?.walker.mood;
      const acts = mood === 'sits' || mood === 'climbs';
      return (acts && acting ? feelingIn(acting) : null) ?? 'happy';
    }
    if (laughing < LAUGHS) return 'laughing';
    if (index === HIEU) {
      if (hieu.mood !== 'calls' || scene !== 'call') return 'happy';
      if (since > CALL.sings[0] && !named) return 'singing';
      return named && since < 6.2 ? 'chatting' : 'happy';
    }
    if (index === RUNNER) return runner.walker.mood === 'idle' ? 'happy' : 'eager';
    return this.#plays > 0.5 && index === FIRST_OF_BAND ? 'serene' : 'happy';
  };
}
