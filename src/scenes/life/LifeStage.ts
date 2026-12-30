import { Group, type Camera } from 'three';
import { APPETITE_CONFIG } from '../../data/appetite';
import type { ChanceId } from '../../data/chances';
import { HERD_CONFIG } from '../../data/herd';
import type { PastimeId } from '../../data/pastimes';
import { PLAYER_CONFIG } from '../../data/playerConfig';
import type { FieldCrop, Mischief } from '../../data/scolding';
import { SWEEPING_CONFIG } from '../../data/sweeping';
import type { Word } from '../../data/words';
import type { TableSight } from '../../game/camera/TableSight';
import type { SoundCue } from '../../game/audio/soundCues';
import type { Folk } from '../../game/entities/Folk/Folk';
import { HandTools, type Tool } from '../../game/entities/Player/HandTools';
import type { Downpour, PlayerAnimator } from '../../game/entities/Player/PlayerAnimator';
import type { Helping } from '../../game/entities/Player/HelpingGesture';
import type { PlayerController } from '../../game/entities/Player/PlayerController';
import type { Villager } from '../../game/entities/Villager/Villager';
import type { Errand } from '../../game/entities/Villager/VillagersView';
import type { Spot } from '../../game/navigation/Spot';
import type { Lie } from '../../game/pastimes/chances/Loose';
import type { Exchange } from '../../game/pastimes/Exchange';
import type { HomeRoads } from '../../game/navigation/HomeRoads';
import type { OnPastime, Pastime, PastimeEvent, Performer } from '../../game/pastimes/Pastime';
import { Appetite, type Rumble } from '../../game/systems/Appetite';
import { Chances } from '../../game/systems/Chances';
import type { FaunaSystem } from '../../game/systems/FaunaSystem';
import type { FairNight } from '../../game/systems/FairNight';
import type { Hush } from '../../game/systems/Hush';
import type { Passerby } from '../../game/systems/Passerby';
import type { ProgressSystem } from '../../game/systems/ProgressSystem';
import type { Clap } from '../../game/systems/Storm';
import { Voices } from '../../game/systems/Voices';
import type { Area } from '../../game/world/Area';
import type { HomeMeal } from '../../game/world/AreaLife';
import type { Weather } from '../../game/world/weather/weather';
import { createRandom } from '../../utils/createRandom';
import type { Dealers } from '../Dealers';
import { floorOf } from '../floorOf';
import type { DitchStage } from '../DitchStage';
import type { Family } from '../HomeStage';
import type { LeafStage } from '../LeafStage';
import { FarmStage } from './FarmStage';
import { FavourStage } from './FavourStage';
import { HerdStage } from './HerdStage';
import type { LifePart } from './LifePart';
import { MealStage } from './MealStage';
import { PetStage } from './PetStage';
import { RescueStage, type Rescuer } from './RescueStage';
import { ScoldStage } from './ScoldStage';
import { SlipStage } from './SlipStage';
import { StormStage, type StormCompany } from './StormStage';
import { SweepStage } from './SweepStage';
import { TofuStage } from './TofuStage';

/** Fixes what happens by chance, and when. */
const LIFE_SEED = 73;
/** Things lie on ground that is as level as this, with so much free over it. */
const LEVEL = 0.4;
const LOW = { from: 0.05, to: 0.5 } as const;
/** Darker than this nobody strolls about losing their hat. */
const BRIGHT = 0.25;
/** The badge tells the belly in steps of this. */
const STEPS = 20;

/** What everyday life has to know of the scene, and does to it. */
export interface LifeHooks {
  /** Whoever is about and minds what goes on in the village. */
  readonly elders: readonly Folk[];
  readonly mother: Villager | null;
  /** Whether she is up, at her place, and in no talk. */
  readonly motherIsFree: () => boolean;
  /** The leaves of the area, and who sweeps them; null where none fall. */
  readonly leaves: LeafStage | null;
  readonly sweepers: readonly Folk[];
  /** Whether a dog is after the player, or a game with one is on. */
  readonly hunted: () => boolean;
  /** Whether the player is on wheels, and whether somebody else pedals. */
  readonly riding: () => boolean;
  readonly carried: () => boolean;
  readonly indoors: () => boolean;
  /** Something is heard, over there. */
  readonly onHeard: (cue: SoundCue, spot: Spot, gain?: number) => void;
  /** It rains, so loud, and it thunders over there. */
  readonly onRain: (gain: number) => void;
  readonly onThunder: (clap: Clap, from: Spot) => void;
  /** The weather that friends have; null for whoever plays alone. */
  readonly sky: () => StormCompany | null;
  /** Whoever asked their device for less motion is not dazzled either. */
  readonly calm: boolean;
  /** The ditches, and whoever falls into them; null where there are none. */
  readonly ditch: DitchStage | null;
  /** Everybody else in the room, and the player's own place in it. */
  readonly fellows: () => readonly Rescuer[];
  readonly seat: () => number | null;
  /** Something over there is very funny, to the people of the story too. */
  readonly amuse: (at: Spot, reach: number, seconds: number) => void;
  /** Leaves rustle under the player's feet. */
  readonly onRustle: (spot: Spot) => void;
  /** The player is shaken, and cannot go on for so long. */
  readonly onStartle: (seconds: number) => void;
}

export interface LifeStageSources {
  readonly area: Area;
  /** The table at which the player eats at home; null where nobody cooks for them. */
  readonly meal: HomeMeal | null;
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  readonly fauna: FaunaSystem;
  readonly progress: ProgressSystem;
  readonly hush: Hush;
  readonly night: Pick<FairNight, 'out'>;
  readonly roads: HomeRoads | null;
  readonly dealers: Dealers;
  readonly folk: readonly Folk[];
  readonly household: Family;
  readonly exchange: Exchange;
  readonly talking: () => boolean;
  /** Whether the player is in the middle of something, or lies in bed. */
  readonly busy: () => boolean;
  readonly asleep: () => boolean;
  /** Whether the player has work, or a game, to do in a field. */
  readonly excused: (crop: FieldCrop) => boolean;
  readonly hooks: LifeHooks;
  /** What a game puts into the player's hand meanwhile. */
  readonly lent: () => Tool | null;
  readonly emit: OnPastime;
}

/**
 * Everyday life in a scene: being told off, fields of one's own, dinner, a herd that has had enough,
 * the leaves of the pagoda, animals to be kind to, and whatever comes along by chance. It puts its
 * parts together, and answers for all of them.
 */
export class LifeStage {
  readonly object = new Group();
  readonly pastimes: readonly Pastime[];
  /** What the player works with; to be hung on their forearms. */
  readonly hands = new HandTools();
  readonly #sources: LifeStageSources;
  readonly #voices = new Voices();
  /** Null where there is no table to come home to. */
  readonly #appetite: Appetite | null;
  readonly #chances: Chances | null;
  readonly #scold: ScoldStage;
  readonly #farm: FarmStage | null;
  readonly #meal: MealStage | null;
  readonly #herd: HerdStage;
  readonly #sweep: SweepStage | null;
  readonly #favours: FavourStage;
  readonly #tofu: TofuStage;
  readonly #pets: PetStage;
  readonly #storm: StormStage;
  /** A child that slips into a ditch, and all that people do about whoever sits in one. */
  readonly #slip: SlipStage | null;
  readonly #rescue: RescueStage | null;
  readonly #parts: readonly LifePart[];
  /** The player has been sent flying, and has not come down yet. */
  #flying = false;

  constructor(sources: LifeStageSources) {
    this.#sources = sources;
    const { area, player, animator, fauna, progress, hush, folk, exchange, hooks, emit } = sources;
    const { world, life } = area;
    const { position } = player;
    const random = createRandom(LIFE_SEED);
    const voices = this.#voices;
    const floorAt = floorOf(world);
    const sees = (x: number, z: number): boolean => hush.sees(x, z);
    const asleep = (): boolean => hush.asleep;
    const taken = (): boolean => hooks.carried() || this.#lying;
    const lie: Lie = {
      floorAt,
      isFree: (x, z, radius, y) => {
        const floor = floorAt(x, z);
        return (
          Math.abs(floor - y) < LEVEL &&
          // Nobody has to go into somebody's field for it.
          life.cropAt(x, z) === null &&
          !world.isMire({ x, y: floor, z }) &&
          world.isCircleFree(x, z, radius, floor + LOW.from, floor + LOW.to)
        );
      },
    };
    const me = {
      position,
      previousPosition: player.previousPosition,
      facingAt: (alpha: number) => player.facingAt(alpha),
      get x() {
        return position.x;
      },
      get z() {
        return position.z;
      },
      get facing() {
        return player.facing;
      },
      get speed() {
        return player.horizontalSpeed;
      },
      get riding() {
        return hooks.riding();
      },
    };
    this.#scold = new ScoldStage({
      ...{ folk: hooks.elders, world, voices, player: me, emit },
      cropAt: life.cropAt,
      excused: sources.excused,
      mother: () => (hooks.motherIsFree() ? this.#motherAt : null),
      carried: taken,
      onShout: (spot) => {
        hooks.onHeard('alert', spot);
      },
      onStartle: hooks.onStartle,
      onTrample: hooks.onRustle,
    });
    this.#farm = life.farm
      ? new FarmStage({
          ...{ place: life.farm, farm: progress.farm, household: sources.household },
          ...{ floorAt, emit },
        })
      : null;
    this.#meal = sources.meal
      ? new MealStage({
          ...{ place: sources.meal, mother: hooks.mother, motherIsFree: hooks.motherIsFree },
          ...{ player: me, pose: animator.pose, asleep, voices, emit },
        })
      : null;
    this.#herd = new HerdStage({
      herd: fauna.grazers,
      foe: {
        get x() {
          return position.x;
        },
        get z() {
          return position.z;
        },
        get out() {
          const { x, y, z } = position;
          if (player.swimming || hooks.riding() || hooks.carried()) return true;
          return player.grounded && y > world.terrainHeight(x, z) + HERD_CONFIG.high;
        },
      },
      emit,
      onToss: (yaw) => {
        const { speed, lift, dazed } = HERD_CONFIG.toss;
        player.face(yaw);
        player.launch(speed, lift);
        hooks.onStartle(dazed);
        this.#flying = true;
      },
      onTeased: (spot) => {
        this.#scold.report('herd', spot);
      },
    });
    this.#sweep =
      life.broom && hooks.leaves
        ? new SweepStage({
            ...{ place: life.broom, leaves: hooks.leaves, sweepers: hooks.sweepers },
            ...{ floorAt, player: me, asleep, voices, emit },
          })
        : null;
    this.#favours = new FavourStage({
      ...{ folk, lie, player: me, pose: animator.pose, sees, exchange, random, voices, emit },
      shows: () => !exchange.open,
      handsOf: (person, alpha, time) => sources.dealers.handsOf(person, alpha, time),
      onGust: (spot) => {
        hooks.onHeard('gust', spot, 0.7);
      },
    });
    this.#tofu = new TofuStage({
      ...{ roads: sources.roads, world, lie, player: me, pose: animator.pose, sees },
      ...{ purse: progress.purse, exchange, random, voices, emit },
      onCall: (spot) => {
        hooks.onHeard('clink', spot);
      },
    });
    this.#storm = new StormStage({
      ...{ folk: hooks.elders, player: position, world, hush, random, voices },
      ...{ indoors: hooks.indoors, calm: hooks.calm },
      ...{ onRain: hooks.onRain, onThunder: hooks.onThunder },
      company: hooks.sky,
      hour: () => progress.clock.time,
      festive: () => progress.festive || sources.night.out,
      onGust: (gain) => {
        hooks.onHeard('gust', position, gain);
      },
    });
    this.#pets = new PetStage({
      ...{ cats: fauna.cats, hens: fauna.hens, player: position, floorAt, emit },
    });
    const { ditch } = hooks;
    this.#slip = ditch
      ? new SlipStage({
          ...{ ditch, world, roads: sources.roads, player: me, hush, floorAt, random, voices },
        })
      : null;
    this.#rescue =
      ditch && this.#slip
        ? new RescueStage({
            ...{ ditch, folk, world, player: me, child: this.#slip.stuck, random, voices, emit },
            ...{ fellows: hooks.fellows, seat: hooks.seat, amuse: hooks.amuse },
            mother: () => (hooks.motherIsFree() ? this.#motherAt : null),
          })
        : null;
    this.#parts = [
      this.#scold,
      this.#farm,
      this.#meal,
      this.#herd,
      this.#sweep,
      this.#favours,
      this.#tofu,
      this.#storm,
      this.#pets,
      this.#slip,
      this.#rescue,
    ].filter((part) => part !== null);
    this.pastimes = this.#parts.flatMap(({ pastimes }) => pastimes);
    this.#appetite = sources.meal ? new Appetite(this.#rumble) : null;
    // Where the day stands still nothing comes along either.
    const slip = this.#slip ? [this.#slip] : [];
    this.#chances =
      area.homesteads.length > 0
        ? new Chances([...this.#favours.chances, this.#tofu, this.#storm, ...slip], random)
        : null;
    this.object.name = 'life';
    for (const { object } of this.#parts) this.object.add(object);
  }

  /** Whoever comes along the road, for a bicycle that rings. */
  get passersby(): readonly Passerby[] {
    return [...this.#tofu.passersby, ...(this.#slip?.passersby ?? [])];
  }

  /** What the sky does right now. */
  get weather(): Weather {
    return this.#storm.weather;
  }

  /** The storm that is over the village, for whoever tells the others. */
  get storm(): StormStage['storm'] {
    return this.#storm.storm;
  }

  /** What the player has of a storm; null while it neither rains nor thunders. */
  get downpour(): Downpour | null {
    const { wet, dry, fright } = this.#storm;
    return wet || dry || fright > 0 ? this.#storm : null;
  }

  /** What the player does who pulls somebody out of a ditch; null for nobody. */
  get helping(): Helping | null {
    return this.#rescue?.helping ?? null;
  }

  /** Whom of the friends that is, by their place in the room. */
  get pulls(): number | null {
    return this.#rescue?.pulls ?? null;
  }

  /** Whether the player has just seen somebody fall into a ditch. */
  get amused(): boolean {
    return this.#rescue?.amused ?? false;
  }

  /** What somebody calls out to the player; null while nobody does. */
  get word(): Word | null {
    return this.#voices.word;
  }

  /** Somebody says something to the player, or they think it. */
  say(word: Word, seconds: number): void {
    this.#voices.say(word, seconds);
  }

  /** The player gets up from the table at home: they are about to move out. */
  clear(player: Performer): void {
    this.#meal?.clear(player);
  }

  /** And there is another one, in another house, where they eat from now on. */
  moved(): void {
    this.#meal?.moved();
  }

  /** Whether anybody, mother included, is telling the player off right now. */
  get scolded(): boolean {
    return this.#scold.scolded;
  }

  /** Whether mother is: until she has had her say, or the player has said that they are sorry. */
  get motherIsCross(): boolean {
    return this.#scold.motherIsCross;
  }

  /** How full the player still is, from 0 to 1 in steps; null while that is nothing to speak of. */
  get hunger(): number | null {
    const fullness = this.#appetite?.fullness ?? 1;
    return fullness > APPETITE_CONFIG.shown ? null : Math.ceil(fullness * STEPS) / STEPS;
  }

  /** What the player has in their hand to work with. */
  get tool(): Tool | null {
    const tool = this.#farm?.tool ?? this.#herd.tool ?? this.#sweep?.tool ?? this.#sources.lent();
    return tool ?? (this.#sources.animator.showing === 'peace' ? 'fingers' : null);
  }

  /** The clock by which the player's broom goes; null without one. */
  get sweeping(): number | null {
    return this.#sweep?.sweeping ?? null;
  }

  /** How fast the player goes behind a broom; null at their own pace. */
  get stroll(): number | null {
    return this.sweeping === null ? null : SWEEPING_CONFIG.pace.walk;
  }

  /** Whether there is nothing left in the player's belly. */
  get starving(): boolean {
    return this.#appetite?.starving === true;
  }

  /** Whether a buffalo, or a cow, has had enough of the player. */
  get charged(): boolean {
    return this.#herd.pastimes[0].animal !== null;
  }

  /** With an empty belly nobody runs, unless they have to. */
  get haste(): number | null {
    if (this.sweeping !== null) return SWEEPING_CONFIG.pace.run;
    return this.starving && !this.charged && !this.#sources.hooks.hunted()
      ? PLAYER_CONFIG.walkSpeed
      : null;
  }

  /** Whether the player has a hat in their left hand; or both arms full of oranges. */
  get holds(): boolean {
    return this.#favours.holds;
  }

  get hugs(): boolean {
    return this.#favours.hugs;
  }

  /** Where somebody goes who cannot run any more: home, to the table; null if nowhere. */
  get errand(): readonly Spot[] | null {
    return this.starving ? (this.#meal?.spots ?? null) : null;
  }

  /** From where the table is seen while the player eats, or a cat while they stroke it; else null. */
  get sight(): TableSight | null {
    return this.#meal?.sight ?? this.#pets.sight;
  }

  /** Where mother is while she eats along; null while she is at her own place. */
  get mother(): Errand | null {
    return this.#meal?.mother ?? null;
  }

  get motherAway(): boolean {
    return this.#meal?.motherAway ?? false;
  }

  /** The player has done something that people may mind, at a spot. */
  report(what: Exclude<Mischief, FieldCrop>, spot: Spot): void {
    this.#scold.report(what, spot);
  }

  /** What happens in any pastime: something of it may fill the belly. */
  happened(event: PastimeEvent, id: PastimeId): void {
    const appetite = this.#appetite;
    if (!appetite) return;
    const { mouthful, tofu, orange } = APPETITE_CONFIG;
    const sits = id === 'meal' || id === 'feast';
    if (event === 'eat') {
      if (sits) appetite.feed(mouthful);
      else if (id === 'tofu') appetite.feed(tofu);
      else if (id === 'oranges') appetite.feed(orange);
    } else if (event === 'done' && sits) appetite.feed(1);
    else if (event === 'wake' && id === 'sleep') appetite.wake();
  }

  /** Has something come first that would come by chance, as soon as there is a place for it. */
  want(id: ChanceId): void {
    this.#chances?.want(id);
  }

  /** Makes something happen right away that would come by chance. Returns whether it does. */
  force(id: ChanceId): boolean {
    return this.#chances?.force(id) ?? false;
  }

  /** One simulation step, after that of the pastimes. */
  step(dt: number): void {
    const { player, animator, progress, talking, busy, hush, hooks } = this.#sources;
    this.#voices.update(dt);
    for (const part of this.#parts) part.step(dt);
    if (this.#flying && player.grounded) {
      this.#flying = false;
      hooks.onHeard('knock', player.position, 0.8);
      animator.startLabour('sore', HERD_CONFIG.sore);
    }
    if (!this.#lying) this.#appetite?.update(dt, hooks.carried() ? 0 : player.horizontalSpeed);
    const day = !hush.asleep && progress.clock.dusk < BRIGHT;
    const free = day && !busy() && !talking() && !hooks.hunted() && !hooks.carried();
    this.#chances?.update(dt, free && !hooks.indoors());
  }

  update(alpha: number, time: number): void {
    this.hands.show(this.tool, time);
    for (const part of this.#parts) part.update(alpha, time);
  }

  cull(camera: Camera): void {
    for (const part of this.#parts) part.cull(camera);
  }

  describe(info: Record<string, number | string | boolean>): void {
    for (const part of this.#parts) part.describe(info);
    this.#chances?.describe(info);
    info['life.fullness'] = this.#appetite?.fullness ?? 1;
    info['life.word'] = this.word ? `${this.word.who}:${this.word.line}` : '';
    info['life.tool'] = this.tool ?? '';
  }

  /** The player is back where they began: what was going on around them is over. */
  reset(): void {
    for (const part of this.#parts) part.reset();
    this.#voices.hush();
    this.#flying = false;
  }

  /** And they begin all over, with a full belly. */
  restart(): void {
    this.reset();
    this.#storm.restart();
    this.#appetite?.reset();
    this.#chances?.reset();
  }

  dispose(): void {
    for (const part of this.#parts) part.dispose();
    this.hands.dispose();
  }

  get #lying(): boolean {
    return this.#sources.asleep();
  }

  /** Mother, wherever she is just now. */
  get #motherAt(): Spot | null {
    return this.#meal?.mother?.position ?? this.#sources.hooks.mother?.placement ?? null;
  }

  /** The belly says so, and the player holds it, if they have a hand free. */
  readonly #rumble = (what: Rumble): void => {
    const { animator, player, busy, hooks } = this.#sources;
    this.#voices.say({ who: 'belly', line: what, tone: 'note' }, APPETITE_CONFIG.says);
    hooks.onHeard('creak', player.position, 0.6);
    if (busy() || hooks.riding() || hooks.carried() || player.swimming) return;
    animator.startLabour('belly', APPETITE_CONFIG.holds);
  };
}
