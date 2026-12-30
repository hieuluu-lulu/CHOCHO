import { Color, Group, type Camera, type Object3D } from 'three';
import { HUT_COUNT } from '../../../shared/baiChoi';
import { cardAt, type ChoiCard } from '../../data/choi';
import type { ExpressionId } from '../../data/expressions';
import { FAIR_HOURS } from '../../data/fair';
import type { OutfitId } from '../../data/outfits';
import { createToneRamp } from '../../game/entities/celShading';
import { ChoiHutsView } from '../../game/entities/Fair/ChoiHutsView';
import { ChoiTeamView, feelingIn } from '../../game/entities/Fair/ChoiTeamView';
import { wrapAngle, yawTowards } from '../../game/entities/Fauna/AnimalBody';
import { HutHats } from '../../game/entities/Fair/HutHats';
import type { Tool } from '../../game/entities/Player/HandTools';
import type { PlayerController } from '../../game/entities/Player/PlayerController';
import type { Spot } from '../../game/navigation/Spot';
import { BaiChoi } from '../../game/pastimes/fair/BaiChoi';
import { BroughtLanterns } from '../../game/pastimes/fair/BroughtLanterns';
import { pulseAt } from '../../game/pastimes/fair/choiBeat';
import { ChoiHuts } from '../../game/pastimes/fair/ChoiHuts';
import { ChoiShow, type OnChoiSound } from '../../game/pastimes/fair/ChoiShow';
import type { ChoiRoom } from '../../game/pastimes/fair/ChoiTable';
import { ChoiTeam, type Attendance } from '../../game/pastimes/fair/ChoiTeam';
import { FairGoers } from '../../game/pastimes/fair/FairGoers';
import type { FairPlace } from '../../game/pastimes/fair/FairPlace';
import type { Fellow } from '../../game/pastimes/group/Fellow';
import type { WaysHome } from '../../game/pastimes/group/Homegoers';
import { passersOf } from '../../game/pastimes/group/PassingBody';
import { away, type OnPastime, type PastimeEvent } from '../../game/pastimes/Pastime';
import type { CollisionWorld } from '../../game/physics/CollisionWorld';
import type { FairNight } from '../../game/systems/FairNight';
import type { Hush } from '../../game/systems/Hush';
import type { Passerby } from '../../game/systems/Passerby';
import { createRandom } from '../../utils/createRandom';
import { floorOf } from '../floorOf';
import type { GameStage } from '../GameStage';
import { MovingPosts } from '../MovingPosts';
import { FairLight } from './FairLight';

/** Says who lives where; and fixes the cards for somebody who plays alone, with the hour. */
const CHOI_SEED = 97;
/**
 * The camera of whoever sits in a hut: with them under the roof, right behind their shoulder, so
 * that they are not in front of what goes on. On an upright screen there is no room beside them:
 * there it looks at their back over the mat behind them.
 */
const VIEW = { reach: 0.2, lift: -0.36, pitch: 0.2, shoulder: 0.66 } as const;
const UPRIGHT = { reach: 0.36, lift: -0.44, pitch: 0.28, shoulder: 0 } as const;
/** And on the ladder. */
const CLIMBS = { reach: 0.62, lift: -0.1, pitch: 0.28, shoulder: 0 } as const;
/** Whoever is this close to the foot of a ladder, or to the middle of its hut, is in the way. */
const CROWDED = { foot: 0.7, hut: 1.25 } as const;
const DAYLIGHT = new Color(1, 1, 1);
/** Whoever is this close to the middle of a hut sits in it. */
const SEATED = 0.3;
/** So long before the first card everybody ought to be there: they still have to get up and sit. */
const AHEAD = 6;
/** The drum plays on these of four beats, and the slats on the others. */
const DRUMS: readonly boolean[] = [true, false, true, false];

/** A friend, by where they are and what they have on. */
export interface ChoiFellow extends Fellow {
  readonly outfit: OutfitId;
}

export interface ChoiStageSources {
  readonly place: FairPlace;
  readonly world: CollisionWorld;
  readonly hush: Hush;
  readonly ways: WaysHome | null;
  readonly night: FairNight;
  readonly player: PlayerController;
  readonly name: () => string;
  readonly seat: () => number | null;
  readonly room: ChoiRoom | null;
  readonly fellows: () => readonly ChoiFellow[];
  /** What the player has on. */
  readonly outfit: () => OutfitId;
  /** How dark it is, from 0 to 2. */
  readonly dusk: () => number;
  readonly emit: OnPastime;
}

/** Bài chòi in a scene: the game, who sits in the huts, anh Hiệu, the runner and the band. */
export class ChoiStage implements GameStage {
  readonly object: Object3D = new Group();
  readonly pastime: BaiChoi;
  /** Whoever of them stands on the ground, for a bicycle that rings. */
  readonly passersby: readonly Passerby[];
  readonly #sources: ChoiStageSources;
  readonly #tones = createToneRamp();
  readonly #show: ChoiShow;
  readonly #team: ChoiTeam;
  readonly #goers: FairGoers;
  readonly #lanterns: BroughtLanterns;
  readonly #attendance: Attendance;
  /** Nobody is made up before the first evening on which there is a fair. */
  #people: ChoiTeamView | null = null;
  #things: ChoiHutsView | null = null;
  #hats: HutHats | null = null;
  #outlineDistance = 60;
  readonly #looks: readonly (readonly number[])[];
  readonly #huts: ChoiHuts;
  readonly #posts: MovingPosts;
  readonly #light: FairLight;
  /** Where whoever is closest was last. */
  readonly #lit = { x: 0, z: 0 };
  /** Where what is heard next comes from; null for the player themselves. */
  #loudest: Spot | null = null;
  #open = false;
  #pulse = -1;
  #cards: (() => number) | null = null;
  #calling: { readonly card: ChoiCard; readonly sung: number; readonly named: boolean } | null =
    null;

  constructor(sources: ChoiStageSources) {
    this.#sources = sources;
    const { place, world, hush, ways, night, emit } = sources;
    const groundAt = floorOf(world);
    const huts = new ChoiHuts(place.huts, place.bandHut, groundAt);
    const looks = looksOf(place);
    [this.#huts, this.#looks] = [huts, looks];
    this.#show = new ChoiShow(this.#onSound);
    this.#team = new ChoiTeam(place, huts);
    const { people } = this.#team;
    this.#lanterns = new BroughtLanterns(people, night);
    this.#goers = new FairGoers(people, {
      ...{ night, hush, ways, seed: CHOI_SEED },
      // While a round is still on only those go home whose hut somebody else has.
      ready: (index, dt) => (!this.#open || index < HUT_COUNT) && this.#lanterns.pickUp(index, dt),
      by: () => FAIR_HOURS.choi[0] - AHEAD,
    });
    // Whoever has just come puts down their lantern first.
    this.#attendance = {
      isHere: (index) => this.#goers.isHere(index) && this.#lanterns.isFree(index),
      isGone: (index) => this.#goers.isGone(index),
    };
    this.pastime = new BaiChoi({
      ...{ place, world, night, huts, looks, emit, show: this.#show },
      ...{ seat: sources.seat, name: sources.name, room: sources.room, fellows: sources.fellows },
      random: this.#random,
      isClear: (hut) => this.#team.isClear(hut),
      onRung: () => {
        emit('rung', 'choi');
      },
    });
    this.#posts = new MovingPosts(world, place.ground, people.length);
    this.#light = new FairLight(place.ground);
    this.passersby = passersOf<string>(people, {
      ...{ seed: CHOI_SEED * 100, floorAt: (x, z) => huts.heightAt(x, z) },
      gone: (index) => this.#goers.isGone(index),
      // Nobody jumps out of a hut for a bell, and nobody falls off a ladder.
      ease: { sits: null, climbs: null, calls: 'nimble', gives: 'rooted' },
    });
    this.object.name = 'choi-stage';
  }

  /** The card that anh Hiệu calls, how far he has sung its verse, and whether he has named it. */
  get calling(): {
    readonly card: ChoiCard;
    readonly sung: number;
    readonly named: boolean;
  } | null {
    return this.#calling;
  }

  /** Where something is heard that has just happened; null where the player is. */
  get loudest(): Spot | null {
    return this.#loudest;
  }

  /** What is to be read in the player's face, up there; null for nothing in particular. */
  get mood(): ExpressionId | null {
    const { acting } = this.pastime;
    return acting && feelingIn(acting);
  }

  /** Whether the player has sat down in a hut: bareheaded, their hat beside them. */
  get seated(): boolean {
    return (this.pastime.acting?.sits ?? 0) > 0.5;
  }

  /** What the player has in their hand up there. */
  get tool(): Tool | null {
    return this.seated ? 'beater' : null;
  }

  /** How the camera follows somebody in a hut, on a screen so wide for its height; else null. */
  viewOn(aspect: number): Readonly<Record<'reach' | 'lift' | 'pitch' | 'shoulder', number>> | null {
    const { acting } = this.pastime;
    if (!acting) return null;
    if (acting.sits === 0) return CLIMBS;
    return aspect < 1 ? UPRIGHT : VIEW;
  }

  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
    this.#people?.setOutlineDistance(distance);
  }

  step(dt: number): void {
    const { pastime } = this;
    const { night } = this.#sources;
    const { time } = night;
    if (night.tonight && !this.#people) this.#makeUp();
    this.#goers.step(dt);
    // Whoever has stayed long walks home at dawn.
    this.object.visible = night.tonight || this.#goers.anybody;
    this.#lanterns.step(dt, this.#goers);
    this.#show.step(dt, pastime.state, pastime.left, time, night.plays);
    // A round that is still on is played to its end, whatever time it is.
    const goesOn = night.on && time < FAIR_HOURS.choi[1];
    this.#open = goesOn || (night.tonight && pastime.state !== null);
    this.#team.step(dt, this.#show, this.#open, this.#attendance, this.#isFree);
    this.#people?.step(dt);
    this.#things?.step(dt, this.#open);
    this.#team.people.forEach(({ body, mood }, index) => {
      const stands = mood === 'idle' || mood === 'calls';
      this.#posts.put(index, body, stands && !this.#goers.isGone(index));
    });
    this.#beat();
    this.#call();
  }

  update(): void {
    // All of it is placed once the camera has been.
  }

  cull(alpha: number, time: number, camera: Camera): void {
    if (!this.#people || !this.object.visible) return;
    const { visit } = this.pastime;
    this.#people.update(alpha, camera, (index) => this.#goers.isGone(index));
    const own = visit.seated ? visit.hut : null;
    this.#things?.update(time, camera, this.#open, own, this.#people);
    this.#layHats();
    this.#light.setDusk(this.#sources.dusk());
    const light = this.#light.at(this.#sources.place.bandHut) ?? DAYLIGHT;
    this.#things?.setLight(light);
    this.#hats?.setLight(light);
    this.#people.setLight(this.#lightOn(camera));
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { state, visit, left } = this.pastime;
    const { scene, card, since, struck, huts } = this.#show;
    info['choi.phase'] = state?.phase ?? '';
    info['choi.left'] = Math.round(left * 10) / 10;
    info['choi.hut'] = visit.hut ?? -1;
    info['choi.seated'] = visit.seated;
    info['choi.scene'] = scene;
    info['choi.card'] = cardAt(card) ?? '';
    info['choi.since'] = Math.round(since * 10) / 10;
    info['choi.struck'] = struck ?? -1;
    info['choi.flags'] = huts.map(({ flags }) => flags).join(' ');
    info['choi.people'] = this.#team.people
      .map(({ mood }, index) => (this.#goers.isGone(index) ? '-' : mood))
      .join(' ');
  }

  dispose(): void {
    this.#people?.dispose();
    this.#things?.dispose();
    this.#hats?.dispose();
    this.#tones.dispose();
  }

  #makeUp(): void {
    const { place, world } = this.#sources;
    const heightAt = (x: number, z: number): number => this.#huts.heightAt(x, z);
    const [team, show, tones] = [this.#team, this.#show, this.#tones];
    this.#people = new ChoiTeamView(team, show, this.#lanterns, this.#looks, tones, heightAt);
    this.#people.setOutlineDistance(this.#outlineDistance);
    this.#things = new ChoiHutsView(place, team, show, tones, floorOf(world));
    this.#hats = new HutHats(place.huts, tones, floorOf(world));
    this.object.add(this.#people.object, this.#things.object, this.#hats.object);
  }

  /** The hats of those who sit up there: the player, and whoever else is seen in a hut. */
  #layHats(): void {
    const { place, fellows, outfit } = this.#sources;
    const own = this.seated ? this.pastime.visit.hut : null;
    place.huts.forEach((hut, index) => {
      const friend = fellows().find(({ feet }) => away(feet, hut) < SEATED);
      this.#hats?.show(index, index === own ? outfit() : (friend?.outfit ?? null));
    });
  }

  /** Whoever sits down at another time has other cards: nobody begins with the same three again. */
  readonly #random = (): number => {
    this.#cards ??= createRandom(CHOI_SEED + Math.round(this.#sources.night.time * 10));
    return this.#cards();
  };

  /** They are lit all alike: as whoever is closest is, at the fair or on their way home. */
  #lightOn({ position: { x, z } }: Camera): Color {
    let nearest = Infinity;
    this.#team.people.forEach(({ body }, index) => {
      const far = this.#goers.isGone(index) ? Infinity : body.awayFrom(x, z);
      if (far >= nearest) return;
      nearest = far;
      [this.#lit.x, this.#lit.z] = [body.x, body.z];
    });
    return this.#light.at(this.#lit, true) ?? DAYLIGHT;
  }

  /** Whether none of those who play is in a hut, on its ladder, or before that. */
  readonly #isFree = (index: number): boolean => {
    const { place, player, fellows } = this.#sources;
    const hut = place.huts[index];
    if (!hut) return false;
    const blocks = (spot: Spot): boolean =>
      away(spot, hut.foot) < CROWDED.foot || away(spot, hut) < CROWDED.hut;
    return !blocks(player.position) && !fellows().some(({ feet }) => blocks(feet));
  };

  /** What the game sounds like, from where it is; and off goes the child with a flag. */
  readonly #onSound: OnChoiSound = (sound, hut) => {
    const { place, night } = this.#sources;
    const { runner } = this.#team;
    const spot = hut === null ? place.bandHut : (place.huts[hut] ?? place.bandHut);
    switch (sound) {
      case 'deal':
        runner.clear();
        this.#emit('thump', spot);
        break;
      case 'finish':
        this.#emit('thump', spot);
        break;
      case 'strike':
        // Somebody of the village who has not got up there yet strikes nothing.
        if (hut !== null && (this.#show.huts[hut]?.who !== null || this.#team.isManned(hut)))
          this.#emit('strike', spot);
        break;
      case 'flag':
        if (hut !== null && night.tonight) runner.send(hut);
        break;
      case 'wrong':
        this.#emit('mistaken', spot);
        break;
      case 'win':
        this.#emit('applaud', spot);
        break;
    }
  };

  #emit(event: PastimeEvent, spot: Spot): void {
    this.#loudest = spot;
    this.#sources.emit(event, 'choi');
    this.#loudest = null;
  }

  /** The band plays softly under the verse: the drum on one beat, the slats on the next. */
  #beat(): void {
    const { scene, since, struck } = this.#show;
    const pulse = scene === 'call' && struck === null ? pulseAt(since) : -1;
    if (pulse === this.#pulse) return;
    this.#pulse = pulse;
    if (pulse < 0) return;
    const drums = DRUMS[pulse % DRUMS.length] === true;
    if (this.#team.isPlaying(drums ? 1 : 2))
      this.#emit(drums ? 'tap' : 'chant', this.#sources.place.bandHut);
  }

  /** The same object for as long as nothing of it changes: it is asked for in every step. */
  #call(): void {
    const { card, sung, named } = this.#show;
    const name = this.#show.scene === 'call' ? cardAt(card) : null;
    const now = this.#calling;
    if (name === null) this.#calling = null;
    else if (now?.card !== name || now.sung !== sung || now.named !== named)
      this.#calling = { card: name, sung, named };
  }
}

/** How far from straight ahead the others are, from each hut, and anh Hiệu after them. */
function looksOf({ huts, hieu }: FairPlace): readonly (readonly number[])[] {
  return huts
    .slice(0, HUT_COUNT)
    .map(({ x, z, yaw }) =>
      [...huts, hieu].map((to) => wrapAngle(yawTowards(to.x - x, to.z - z) - yaw)),
    );
}
