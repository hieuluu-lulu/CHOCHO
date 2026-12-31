import { Color, Fog, MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { BICYCLE_CONFIG } from '../data/bicycle';
import { BIKE_CONFIG, VILLAGE_RIDERS } from '../data/bikeRace';
import type { ChanceId } from '../data/chances';
import { FAIR_HOURS, STORY_LANTERN, type LanternKind } from '../data/fair';
import type { EmoteId } from '../data/emotes';
import { SOAK } from '../data/ditch';
import { ENCOUNTER_CONFIG } from '../data/encounters';
import { PALETTE } from '../data/palette';
import { TRAMPLE_CONFIG } from '../data/scolding';
import type { PhotoRefusal } from '../data/photo';
import { QUALITY_PRESETS, type QualityPreset } from '../data/settings';
import type { TetSeason } from '../data/tet';
import { fitVerticalFov } from '../game/camera/fitVerticalFov';
import { ThirdPersonCamera } from '../game/camera/ThirdPersonCamera';
import type { CompassView } from '../game/CompassView';
import { DogDebugOverlay } from '../game/debug/DogDebugOverlay';
import { Scraps } from '../game/entities/Cloth/Scraps';
import { DogPackView } from '../game/entities/Dog/DogPackView';
import { wrapAngle } from '../game/entities/Fauna/AnimalBody';
import { FaunaView } from '../game/entities/Fauna/FaunaView';
import { swayOf } from '../game/entities/Figure/saddlePoses';
import { liesOnBack } from '../game/entities/Figure/sleepPoses';
import type { Folk } from '../game/entities/Folk/Folk';
import { FolkView } from '../game/entities/Folk/FolkView';
import { KeepsakeView } from '../game/entities/Keepsakes/KeepsakeView';
import { EncounterMarkers } from '../game/entities/Markers/EncounterMarkers';
import { RunPosts } from '../game/entities/Markers/RunPosts';
import { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import { PlayerCharacter } from '../game/entities/Player/PlayerCharacter';
import { PlayerController } from '../game/entities/Player/PlayerController';
import { SandalView } from '../game/entities/Sandals/SandalView';
import { HandLantern } from '../game/entities/Story/HandLantern';
import type { GameplayHud } from '../game/GameplayHud';
import type { PlayerActions } from '../game/input/PlayerActions';
import type { PhotoFacts } from '../game/photo/PhotoView';
import { showHints } from '../game/rendering/hints';
import { ThriftyScene } from '../game/rendering/ThriftyScene';
import type { Spot } from '../game/navigation/Spot';
import { isInside } from '../game/pastimes/HomePlaces';
import { DogAISystem } from '../game/systems/DogAISystem';
import type { PackWatch } from '../game/systems/PackWatch';
import { EncounterSystem } from '../game/systems/EncounterSystem';
import { ExplorationSystem } from '../game/systems/ExplorationSystem';
import { FaunaSystem } from '../game/systems/FaunaSystem';
import { FolkSystem } from '../game/systems/FolkSystem';
import { GuideSystem } from '../game/systems/GuideSystem';
import { FairNight, nextFair } from '../game/systems/FairNight';
import { Hush } from '../game/systems/Hush';
import { HudReporter } from '../game/systems/HudReporter';
import { InteractionSystem } from '../game/systems/InteractionSystem';
import { LessonSystem } from '../game/systems/LessonSystem';
import { NewsFeed } from '../game/systems/NewsFeed';
import { PillionSystem } from '../game/systems/PillionSystem';
import { ProgressSystem } from '../game/systems/ProgressSystem';
import { Residence } from '../game/systems/Residence';
import { RideSystem } from '../game/systems/RideSystem';
import { SandalSystem } from '../game/systems/SandalSystem';
import type { SoundRequest } from '../game/systems/SoundDirector';
import { livesApart } from '../game/systems/tenancy';
import type { Area } from '../game/world/Area';
import { OpenHouses } from '../game/world/OpenHouses';
import { colorAt, daytimeColors } from '../game/world/daytime';
import type { Company } from '../net/Company';
import {
  FAIR,
  overcast,
  SKY_FLASH,
  STORM_COLORS,
  type Weather,
} from '../game/world/weather/weather';
import { disposeObject3D } from '../utils/disposeObject3D';
import { AT_ONCE, type Steps, type Works } from '../utils/Works';
import { BicycleStage } from './BicycleStage';
import { BiteStage } from './BiteStage';
import { createPack } from './createPack';
import { CompanyStage } from './CompanyStage';
import { DayStage } from './DayStage';
import { DITCH_VIEW, DitchStage } from './DitchStage';
import { createPresence, type Presence } from './createPresence';
import { createSaddle } from './createSaddle';
import { HouseMover } from './home/HouseMover';
import { Dealers } from './Dealers';
import { EveningStage } from './EveningStage';
import { FeelStage } from './FeelStage';
import type { Family } from './HomeStage';
import { LeafStage } from './LeafStage';
import type { LifeHooks } from './life/LifeStage';
import { hazeIn } from './life/StormStage';
import { PastimeStage } from './PastimeStage';
import type { DebugInfo, GameScene, SceneView } from './GameScene';
import { PhotoStage, type PhotoFriend } from './photo/PhotoStage';
import { SecretStage } from './SecretStage';
import { SkyGaze } from './SkyGaze';
import { SlumberStage } from './SlumberStage';
import { StoryStage } from './StoryStage';
import { ROUND_ABOUT, TRADE_PITCH, TradeView, type Counter } from './TradeView';
import { FairStage } from './fair/FairStage';
import { TetStage } from './TetStage';
import { TitleStage } from './TitleStage';

const BASE_FOV = 50;
const MIN_HORIZONTAL_FOV = 48;
/**
 * Once the player has let go of the camera, it comes round to whoever speaks: over the listener's
 * shoulder, `offset` to the side, so that the listener is not in front of the speaker.
 */
const TALK_CAMERA = { delay: 0.4, rate: 2.4, offset: 0.55 } as const;
/** Whoever swims has their head at the surface, and is looked at from so much farther up. */
const SWIM_VIEW = 0.5;
/** On the ferry it looks ahead past the ferryman, who stands behind the player. */
const BOAT_CAMERA = 0.62;
/**
 * In a race it is farther off, on an `upright` phone even more so, higher up, and looks between the
 * boats: so far `aside` from the player's own.
 */
const RACE_CAMERA = { reach: 2.05, upright: 3.3, pitch: 0.4, damping: 1.6, aside: 3.4 } as const;
/** At a counter it comes down and round to one side, as `TradeView` has it, so quickly. */
const TRADE_DAMPING = 3;
/** So it does for a puppy, which is small: it looks down on it, from lower than usual. */
const PUPPY_CAMERA = { pitch: 0.34, lift: -0.5 } as const;
/** At the pagoda it looks past the player's shoulder at the altar. */
const RITE_CAMERA = 0.32;
/** Whoever sleeps is seen from the foot of the bed, from under the ceiling. */
const BED_CAMERA = { aside: 0.5, pitch: 0.62, damping: 3, lift: -0.6 } as const;
/** So quickly it comes round to what somebody does at a table, or in a hut of bài chòi. */
const TABLE_CAMERA = { damping: 3, rate: 2.8 } as const;
/** From here on it is too dark to work in the fields. */
const DARK = 1.5;
/** The compass is told every so many steps: fifteen times a second is as fast as it is read. */
const COMPASS_EVERY = 4;
/** The haze begins and ends at these shares of the distance to which the world is drawn. */
const HAZE = { from: 0.33, to: 0.915 } as const;
const STORM_HAZE = new Color(STORM_COLORS.horizon);
/** A clap right overhead makes everybody jump who is this near. */
const THUNDER_REACH = 60;
const HAZE_COLORS = daytimeColors(PALETTE.skyHorizon, PALETTE.duskHorizon, PALETTE.nightHorizon);
/** Behind the title the player waves at whoever looks, this often, in seconds. */
const TITLE_WAVE_EVERY = 7;
/** Fixes everything the dogs do at random. */
const DOG_SEED = 4;
/** Leaves lie on whatever is no higher than this above the land. */
const LEAF_FLOOR = 0.7;
/** Whoever plays alone has nobody to borrow from but the village. */
const ALONE: readonly never[] = [];
/** What a player who has just been caught does: nothing, for a moment. */
const NOBODY: readonly never[] = [];
const NO_INPUT: PlayerActions = {
  moveX: 0,
  moveY: 0,
  lookX: 0,
  lookY: 0,
  sprint: false,
  jumpPressed: false,
  interactPressed: false,
  throwPressed: false,
  skipPressed: false,
  resetPressed: false,
  pausePressed: false,
  photoPressed: false,
  emote: null,
};

export interface AreaSceneOptions {
  /** The player as drawn, if somebody has made them beforehand, in a step of its own. */
  readonly character?: PlayerCharacter;
  /** Draws what the dogs know and intend into the world. */
  readonly debug?: boolean;
  /** What would come by chance and is wanted right away, as soon as there is a place for it. */
  readonly wanted?: ChanceId | null;
  /** There is a fair in the first evening, which is about to begin. */
  readonly fair?: boolean;
  /** Told what the HUD shows of the play, whenever that changes. */
  readonly onHud?: (hud: GameplayHud) => void;
  /** Told what the compass shows: the way the camera looks, and where the mission leads. */
  readonly onCompass?: (compass: CompassView) => void;
  /** Told every sound of the play, with its side, loudness and pitch. */
  readonly onSound?: (sound: SoundRequest) => void;
  /** No camera jolts and no widening view: for whoever asked their device for less motion. */
  readonly calm?: boolean;
  /** What the player has achieved. It outlives the scene; without one a visit starts from nothing. */
  readonly progress?: ProgressSystem;
  /** The room, for whoever plays with friends. */
  readonly company?: Company;
  /** What the player is called just now; empty while nobody has asked them. */
  readonly playerName?: () => string;
  /** The player has taken a photo, had a laugh about it, and wants to see it. */
  readonly onPhoto?: () => void;
}

/**
 * The player, the camera, the dogs and the chase games in an area. Everything that differs from
 * one place to the next comes with the `Area`; this is what they all have in common.
 *
 * Order of a step: the player moves, on foot or on the bicycle, "interact" and "throw" are
 * carried out, the dogs react to where the player has got to, the games judge what the dogs did,
 * sandals fly and land, what the player found is noted, the story goes on, and the HUD is told
 * what changed. Whoever listens to somebody stands still and does nothing else, until a dog has
 * something to say about it. Among friends a step begins with where they are, and ends with
 * telling them of it.
 *
 * Behind the title the same world idles: the dogs and the people go about their day, the player
 * stands at the spawn and waves, and nothing is found, learned or scored.
 */
export class AreaScene implements GameScene {
  readonly scene = new ThriftyScene();
  readonly camera = new PerspectiveCamera(BASE_FOV, 1, 0.1, 200);
  /** What is looked at in a race. */
  readonly #between = new Vector3();
  readonly #area: Area;
  readonly #character: PlayerCharacter;
  readonly #animator = new PlayerAnimator();
  readonly #player: PlayerController;
  readonly #cameraRig: ThirdPersonCamera;
  readonly #gaze: SkyGaze;
  readonly #dogs: DogAISystem;
  /** Those of them who guard the yard of ông Cửu; null where there is none. */
  readonly #pack: PackWatch | null;
  readonly #dogViews: DogPackView;
  readonly #dogOverlay: DogDebugOverlay | null;
  readonly #fauna: FaunaSystem;
  readonly #faunaView: FaunaView;
  readonly #folk: FolkSystem;
  /** From where the player is seen while they trade. */
  readonly #tradeView: TradeView;
  readonly #slumber: SlumberStage;
  readonly #folkView: FolkView;
  /** What does not have to be made in the same breath as the rest. */
  readonly #works: Works;
  readonly #houses: OpenHouses;
  readonly #evening: EveningStage;
  /** Whether the player would see it if somebody came or went there. */
  readonly #sees: Hush['sees'];
  /** Whether a storm drives everybody under a roof just now. */
  readonly #storms: () => boolean;
  readonly #leaves: LeafStage | null;
  readonly #encounters: EncounterSystem;
  readonly #interactions: InteractionSystem;
  readonly #markers: EncounterMarkers;
  readonly #posts: RunPosts;
  readonly #progress: ProgressSystem;
  readonly #exploration: ExplorationSystem;
  readonly #lessons: LessonSystem;
  readonly #news: NewsFeed;
  readonly #keepsakes: KeepsakeView;
  readonly #ride: RideSystem;
  readonly #pillion: PillionSystem;
  readonly #sandals: SandalSystem;
  readonly #bicycles: BicycleStage;
  readonly #sandalView: SandalView;
  readonly #story: StoryStage;
  readonly #pastimes: PastimeStage;
  /** Where the player lives; null where nobody does. */
  readonly #residence: Residence | null;
  /** Who sees to it when that changes. */
  readonly #mover: HouseMover | null;
  readonly #title: TitleStage;
  readonly #guide: GuideSystem;
  readonly #feel: FeelStage;
  readonly #scraps: Scraps;
  readonly #bite: BiteStage;
  /** What happens to whoever runs or rides over the edge of a ditch; null without any. */
  readonly #ditch: DitchStage | null;
  readonly #company: CompanyStage | null;
  readonly #photo: PhotoStage;
  readonly #day: DayStage | null;
  readonly #secrets: SecretStage;
  readonly #tet: TetStage | null;
  /** Whether there is a fair tonight, and what there is of it; null where none is held. */
  readonly #night = new FairNight();
  readonly #fair: FairStage | null;
  /** Whether the player has asked to see one as soon as they play. */
  #longing: boolean;
  /** In the player's hand on the night by the river. */
  readonly #lantern = new HandLantern();
  readonly #onCompass: ((compass: CompassView) => void) | undefined;
  readonly #playerName: () => string;
  /** What is far off fades into the colour of the sky above the horizon. */
  readonly #haze = new Fog(PALETTE.skyHorizon);
  /** Where that begins and ends in clear air, as the settings have it. */
  readonly #clearHaze = { near: 0, far: 0 };
  #dusk = 0;
  #weather = FAIR;
  #compass: CompassView | null = null;
  #sinceCompass = 0;
  #view: SceneView = 'play';
  /** Seconds until the player waves again behind the title. */
  #untilWave = 1.5;
  /** The player as the dogs and as the animation see them, on foot or on a bicycle. */
  readonly #presence: Presence;
  readonly #hud: HudReporter | null;
  /** Seconds for which a player who was shaken off by a dog, or crashed, cannot go on. */
  #stumble = 0;
  /** Seconds since the player last turned the camera. */
  #sinceLook = 0;
  #time = 0;
  #previousTime = 0;
  /** Whether what is drawn right now becomes a photo. */
  #exposed = false;
  /** The moment that was drawn last. */
  #shownAt = 0;

  constructor(area: Area, options: AreaSceneOptions = {}) {
    const { world, navigation, works = AT_ONCE } = area;
    this.#area = area;
    this.#works = works;
    this.#character = options.character ?? new PlayerCharacter();
    this.#player = new PlayerController(world, area.spawn);
    this.#cameraRig = new ThirdPersonCamera(this.camera, world);
    this.#gaze = new SkyGaze(this.#cameraRig);
    const progress = options.progress ?? new ProgressSystem();
    this.#progress = progress;
    this.#playerName = options.playerName ?? (() => '');
    this.#exploration = new ExplorationSystem(area.finds, progress);
    this.#lessons = new LessonSystem(progress);
    this.#news = new NewsFeed(progress);
    this.#keepsakes = new KeepsakeView(
      area.finds.keepsakes,
      (id) => progress.hasKeepsake(id),
      works,
    );
    this.#encounters = new EncounterSystem(area.encounters, progress);
    this.#dogs = new DogAISystem(
      world,
      navigation,
      area.dogs,
      DOG_SEED,
      (...change) => {
        this.#encounters.onDogTransition(...change);
        this.#sandals.onDogTransition(...change);
        const [dog, from, to] = change;
        this.#feel.dogChanged(dog, from, to);
        const plight = this.#bite.dogChanged(dog, to);
        if (plight === 'caught') this.#pastimes.games.heist?.pastime.suffer();
        this.#suffer(plight);
      },
      {
        onTold: (dog, index, from, to) => {
          this.#feel.dogChanged(dog, from, to);
          this.#company?.dogTold(dog, index, from, to);
        },
        onGone: (dog) => {
          this.#encounters.lose(dog);
          this.#sandals.drop(dog);
          this.#bite.lose(dog);
        },
      },
    );
    this.#pack = createPack(area, this.#dogs.dogs, (dog, whom) => {
      this.#pastimes.games.heist?.pastime.raise(whom, dog.profile.displayName);
    });
    const player = this.#player;
    const ride = new RideSystem(world, area.bicycle, player);
    this.#ride = ride;
    const pillion = new PillionSystem(world, player);
    this.#pillion = pillion;
    // Its own solids join the world here: the dogs' ways were laid out without them.
    this.#fauna = new FaunaSystem(world, area.animals, (call, body) => {
      this.#feel.called(call, body);
      // Whoever runs or rides at them, their owner has something to say about it; not to whoever
      // only stands there when they come by.
      const chased = call === 'cackle' && player.horizontalSpeed > TRAMPLE_CONFIG.running;
      if (chased) this.#pastimes.life.report('hens', body);
    });
    this.#faunaView = new FaunaView(this.#fauna, works);
    const hush = new Hush();
    this.#sees = (x, z) => hush.sees(x, z);
    this.#storms = () => hush.storm;
    const onKnock = (spot: Spot): void => {
      this.#feel.knocked(spot);
    };
    this.#evening = new EveningStage({
      area,
      clock: progress.clock,
      wakeful: () => this.#day?.wakeful ?? false,
    });
    const roads = area.homeward?.roads ?? null;
    const { doors } = this.#evening;
    const shelters = area.homeward?.shelters ?? null;
    this.#folk = new FolkSystem(world, area.folk, onKnock, hush, roads, doors, shelters);
    this.#folkView = new FolkView(this.#folk, area.surf, works, area.spawn);
    const people = this.#folk.groups.flatMap((group) => group.people);
    this.#houses = new OpenHouses([
      ...area.homesteads.map(({ house }) => house),
      ...area.neighbours,
    ]);
    const residence = Residence.in(area.homesteads);
    this.#residence = residence;
    this.#tradeView = new TradeView(world, people);
    this.#leaves = area.leaves
      ? new LeafStage({
          ground: area.leaves,
          // Under crowns and roofs, and on whatever one can step onto.
          floorAt: (x, z) => world.groundHeight(x, z, 0.05, world.terrainHeight(x, z) + LEAF_FLOOR),
          sweepers: this.#folk.doing('sweep'),
          onRustle: (what, spot) => {
            this.#feel.rustled(what, spot);
          },
        })
      : null;
    this.#sandals = new SandalSystem(
      world,
      this.#dogs.dogs,
      this.#encounters,
      this.#fauna.bystanders,
      (event) => {
        if (event === 'lured') this.#lessons.did('lure');
      },
    );
    this.#story = new StoryStage(progress, area.story, {
      onEvent: (event) => {
        this.#feel.happened(event);
        // The end of each part of the story is something to take home.
        if (event === 'dinner') this.#interactions.hand('postcard', this.#player.position);
        if (event === 'festival') this.#interactions.hand('mended-photo', this.#player.position);
      },
      onFound: ({ flag, note }) => {
        this.#feel.reached();
        this.#secrets.found(flag);
        if (note !== undefined) this.#interactions.hand(note, this.#player.position);
      },
      ...{ hush, works },
      homeward: roads && { world, roads, doors: this.#evening.doors },
    });
    this.#slumber = new SlumberStage({
      hush,
      villagers: this.#story.system.villagers,
      others: () => this.#pastimes.home?.sleepers ?? [],
      dogs: this.#dogs.dogs,
      onSnore: (spot) => {
        this.#feel.snored(spot);
      },
    });
    const household = this.#household;
    this.#ditch = area.ditches
      ? new DitchStage({
          ...{ world, ditches: area.ditches, player, ride, animator: this.#animator },
          fellows: () => this.#company?.known ?? [],
          minds: () => this.#mindful,
          outfit: () => progress.outfit,
          onHeard: (cue, spot, gain) => {
            this.#feel.heard(cue, spot, gain);
          },
        })
      : null;
    this.#pastimes = new PastimeStage({
      area,
      residence,
      player,
      animator: this.#animator,
      ride,
      fauna: this.#fauna,
      dogs: this.#dogs.dogs.map(({ body }) => body.position),
      progress,
      hush,
      hour: () => this.#evening.hour,
      homeward: roads && { roads, doors: this.#evening.doors, shelters },
      dealers: new Dealers(this.#folk, this.#story),
      isFriendNear: (x, z) => this.#company?.isNear(x, z) ?? false,
      talking: () => this.#story.system.active,
      household,
      folk: people,
      tet: () => this.#tet,
      night: this.#night,
      makers: () => this.#fair?.lanterns.makers ?? null,
      crafts: () => this.#company?.crafts ?? [],
      room: options.company ?? null,
      fellows: () => this.#company?.known ?? [],
      keepers: () => (this.#company?.open === false ? this.#company.others : NOBODY),
      onCall: (call, body) => {
        this.#feel.called(call, body);
      },
      basket: () => this.#bicycles.ridden?.basket ?? null,
      onEvent: (event, id, spot) => {
        this.#feel.pursued(event, id, spot);
        // Somebody has won at bài chòi, whoever it is: all who look on clap.
        const wins = event === 'won' || event === 'lost' || event === 'applaud';
        if (id === 'choi' && wins) this.#fair?.applaud();
      },
      onFish: (spot, fell) => {
        this.#feel.splashed(spot, fell);
      },
      onOar: (spot) => {
        this.#feel.rowed(spot);
      },
      onToot: (spot) => {
        this.#feel.tooted(spot);
      },
      onAlarm: (spot) => {
        this.#feel.alarmed(spot);
      },
      hear: (cue, spot, gain) => {
        this.#feel.heard(cue, spot, gain);
      },
      pack: this.#pack,
      saddle: createSaddle(
        ride,
        () => {
          pillion.reset();
        },
        (yaw) => {
          this.#sinceLook = 0;
          this.#cameraRig.snapTo(player.position, yaw);
        },
      ),
      onBell: (spot) => {
        this.#feel.friendRang(spot);
      },
      onRacedBy: (spot) => {
        this.#feel.racedBy(spot);
      },
      life: this.#lifeHooks(hush, options.calm ?? false),
    });
    const { home } = this.#pastimes;
    this.#mover =
      residence && home
        ? new HouseMover({
            ...{ residence, world, player, home, story: this.#story.system },
            seat: () => household.seat,
            onLeave: () => {
              this.#pastimes.moveOut();
            },
            onMoved: () => {
              this.#pastimes.moved();
            },
            say: (word, seconds) => {
              this.#pastimes.life.say(word, seconds);
            },
          })
        : null;
    // Whoever has their feet on the ground hears the bell, whichever part of the game they are in.
    this.#folk.join([...this.#story.system.passersby, ...this.#pastimes.passersby]);
    const { hands } = this.#pastimes.life;
    this.#character.attach('right-forearm', hands.right);
    this.#character.attach('left-forearm', hands.left);
    const { back, creel } = this.#pastimes.work;
    this.#character.attach('torso', back.object);
    this.#character.attach('torso', creel.object);
    this.#bicycles = this.#park(hush);
    this.#interactions = new InteractionSystem(
      this.#dogs.dogs,
      area.notices,
      this.#encounters,
      ride.inReach,
      this.#story.system,
      ENCOUNTER_CONFIG,
      this.#pastimes.system,
      pillion,
      this.#bicycles.borrowing,
    );
    this.#sandalView = new SandalView(this.#sandals.sandals);
    this.#character.object.rotation.order = 'YXZ';
    this.#markers = new EncounterMarkers(this.#encounters, (x, z) =>
      Math.max(world.terrainHeight(x, z), 0),
    );
    this.#posts = new RunPosts(this.#encounters);
    const company = (): CompanyStage | null => this.#company;
    const photo = (): PhotoStage => this.#photo;
    const night = this.#night;
    this.#hud = options.onHud
      ? new HudReporter(
          {
            encounters: this.#encounters,
            interactions: this.#interactions,
            progress,
            news: this.#news,
            sandals: this.#sandals,
            ride,
            story: this.#story.system,
            pastimes: this.#pastimes.system,
            games: this.#pastimes.games,
            pillion,
            friends: {
              get plight() {
                return company()?.plight ?? null;
              },
            },
            clock: residence ? progress.clock : null,
            fair: {
              get ahead() {
                return night.tonight && night.time < FAIR_HOURS.leaves[0];
              },
            },
            life: this.#pastimes.life,
            photo: {
              get view() {
                return photo().view;
              },
            },
            stock: this.#pastimes.stock,
          },
          options.onHud,
        )
      : null;
    this.#dogViews = new DogPackView(this.#dogs.dogs, works);
    this.#scraps = new Scraps(this.#dogViews.tones, (dog) => this.#dogViews.mouthOf(dog));
    this.#bite = new BiteStage({
      player,
      character: this.#character,
      animator: this.#animator,
      dogs: this.#dogViews,
      scraps: this.#scraps,
      rig: this.#cameraRig,
      onFoot: () => !this.#seated && !this.#pastimes.carrying,
    });
    this.#photo = this.#setUpPhotos(options);
    this.#presence = createPresence({
      player,
      ride,
      pillion,
      pastimes: this.#pastimes,
      bite: this.#bite,
      ditch: this.#ditch,
      story: this.#story.system,
      encounters: this.#encounters,
      news: this.#news,
      photo: this.#photo,
      surf: area.surf,
      lantern: () => this.#inHand,
      now: () => this.#time,
    });
    this.#title = new TitleStage(this.camera, area.title);
    this.#guide = new GuideSystem({
      progress,
      story: this.#story.system,
      dogs: area.dogs,
      places: area.finds.places,
      ride,
      encounters: this.#encounters,
      pastimes: this.#pastimes,
      home: residence?.places.bed.out ?? null,
      house: residence?.places ?? null,
      hush,
    });
    this.#onCompass = options.onCompass;
    this.#feel = new FeelStage(
      {
        surfaceAt: (x, z) => area.surfaceAt(x, z),
        landAt: (x, z) => area.world.terrainHeight(x, z),
        player,
        animator: this.#animator,
        rig: this.#cameraRig,
        lens: this.camera,
        dogs: this.#dogs.dogs,
        ride,
        sandals: this.#sandals,
        story: this.#story.system,
        encounters: this.#encounters,
        devoted: () => this.#pastimes.devotion !== null,
        band: area.pastimes.speaker,
        school: this.#pastimes.school,
        hushed: () => hush.asleep,
        surf: area.surf,
        splashing: this.#folk.doing('splash'),
        now: () => this.#time,
        carried: () => pillion.riding,
        lensOf: () => this.#photo.gaze,
      },
      { onSound: options.onSound, calm: options.calm },
    );
    if (options.wanted) this.#pastimes.life.want(options.wanted);
    this.#longing = options.fair === true;
    this.#secrets = new SecretStage({
      progress,
      places: area.secrets,
      people: this.#story.system.villagers,
      player,
      ride,
      pillion,
      sandals: this.#sandals,
      pastimes: this.#pastimes,
    });
    this.#company = options.company ? this.#invite(options.company) : null;
    this.#day = residence
      ? new DayStage({
          progress,
          story: this.#story.system,
          company: () => this.#company?.day ?? null,
          landAt: area.glowAt,
          celebrating: () => this.#tet?.wakeful ?? false,
          fair: this.#night,
          onTurn: (turn) => {
            this.#feel.dayTurned(turn);
          },
        })
      : null;
    this.#tet = area.tet
      ? new TetStage({
          ...{ tet: area.tet, world, clock: progress.clock, hush },
          onBeat: (what, spot) => {
            this.#feel.drummed(what, spot);
          },
          onFirework: (spot) => {
            this.#feel.burst(spot);
          },
          onJoin: (people) => {
            this.#folk.join(people);
          },
        })
      : null;
    this.#fair = area.pastimes.fair
      ? new FairStage({
          ...{ place: area.pastimes.fair, world, hush, night: this.#night },
          raise: area.fair?.raise ?? null,
          ways: roads && { roads, doors: this.#evening.doors, shelters },
          player: player.position,
          bicycle: this.#ride.bicycle?.position ?? null,
          fellows: () => this.#company?.known ?? [],
          onBeat: (what, spot, loud) => {
            this.#feel.drummed(what, spot, loud * 0.45);
          },
          onJoin: (people) => {
            this.#folk.join(people);
          },
        })
      : null;
    this.#dogOverlay = options.debug
      ? new DogDebugOverlay(navigation.graph, this.#dogs.dogs)
      : null;

    this.scene.fog = this.#haze;
    showHints(this.camera);
    this.scene.add(
      area.object,
      this.#character.object,
      this.#dogViews.object,
      this.#faunaView.object,
      this.#folkView.object,
      this.#evening.object,
      this.#markers.object,
      this.#posts.object,
      this.#keepsakes.object,
      this.#sandalView.object,
      this.#story.object,
      this.#pastimes.object,
      this.#title.object,
      this.#feel.object,
      this.#bite.object,
      this.#lantern.object,
      this.#slumber.object,
      this.#bicycles.object,
      this.#photo.object,
    );
    if (this.#ditch) this.scene.add(this.#ditch.object);
    if (this.#leaves) this.scene.add(this.#leaves.object);
    if (this.#day) this.scene.add(this.#day.object);
    if (this.#tet) this.scene.add(this.#tet.object);
    if (this.#fair) this.scene.add(this.#fair.object);
    if (this.#company) this.scene.add(this.#company.object);
    if (this.#dogOverlay) this.scene.add(this.#dogOverlay.object);
    works.soon(() => {
      this.#open();
    });
  }

  /** Everything is there now. */
  #open(): void {
    this.setQuality(QUALITY_PRESETS.high);
    this.respawnPlayer();
    this.interpolate(1);
    this.#hud?.report();
  }

  /** Whether Escape puts the camera away, and does not stop the game. */
  get holdsEscape(): boolean {
    return this.#photo.active;
  }

  /** Makes the rest of an area that is opened step by step; before that nobody may use it. */
  opening(): Steps<void> {
    return this.#works.opening();
  }

  leftovers(): Steps<void> {
    return this.#works.leftovers();
  }

  update(dt: number, pressed: PlayerActions): void {
    this.#previousTime = this.#time;
    this.#time += dt;
    if (this.#view === 'title') {
      this.#idle(dt);
      return;
    }

    this.#company?.prepare(dt, this.#time);
    this.#mover?.step();
    this.#hush(dt);
    // With a camera on its tripod the keys belong to that, and a drag turns it.
    const { actions, yaw } = this.#photo.steer(dt, pressed);
    const ahead = (): number => yaw ?? this.#cameraRig.yaw;
    this.#cameraRig.look(actions.lookX, actions.lookY);
    this.#sinceLook = actions.lookX !== 0 || actions.lookY !== 0 ? 0 : this.#sinceLook + dt;
    // Held by a dog, or shaken: nothing they press counts. Looking around and resetting still work.
    // With a dog hanging on to whoever sits behind them they get no farther either.
    const burdened = this.#ride.riding && this.#company?.burdened === true;
    if (burdened) this.#ride.halt();
    const falling = this.#ditch?.falling ?? false;
    const stumbling = this.#stumble > 0 || this.#bite.holding || burdened || falling;
    this.#stumble = Math.max(this.#stumble - dt, 0);
    // Listening: "interact" and "skip" belong to the talk, and the player stands where they are.
    const listening = this.#story.listen(actions);
    const input = stumbling || listening ? NO_INPUT : actions;
    const asking = this.#bicycles.borrowing.asking;
    if ((listening || asking) && this.#sinceLook >= TALK_CAMERA.delay) {
      const over = this.#player.facing + TALK_CAMERA.offset;
      this.#cameraRig.swingTowards(over, TALK_CAMERA.rate * dt);
    } else if (this.#pastimes.watching) {
      this.#watch(dt, this.#pastimes.watching, PUPPY_CAMERA.pitch, ROUND_ABOUT);
    } else if (this.#sinceLook >= TALK_CAMERA.delay) {
      const busy = actions.moveX !== 0 || actions.moveY !== 0 || this.#pastimes.carrying;
      const { position } = this.#player;
      this.#gaze.step(dt, position, this.#pastimes.flying, this.#tet?.spectacle ?? null, busy);
    }
    this.#player.ringed = this.#pastimes.work.load === 'ring';
    this.#player.stroll = this.#pastimes.stroll;
    this.#player.haste = this.#pastimes.haste;
    const gotOff = this.#getAbout(dt, input, actions, ahead());
    this.#bite.step(dt, this.#sinceLook);
    this.#pastimes.step(dt, input, ahead());
    const { ferrymanAway, ferrymanIdle } = this.#pastimes;
    this.#story.system.setAway('ong-lai', ferrymanAway, ferrymanIdle);
    this.#story.system.setAway('mother', this.#pastimes.life.motherAway);
    this.#pastimes.ferrymanAbed = this.#story.system.hasLeft('ong-lai');
    this.#bicycles.step(dt);
    this.#race();
    this.#callTruce();
    // Nobody reads a board from down there.
    if (this.#ditch?.falling) this.#interactions.reset();
    else this.#interactions.update(dt, this.#player.position);
    // Whoever gets off in this step does not get straight back on with the same breath.
    if (input.interactPressed && !gotOff) this.#interact();
    if (input.throwPressed) this.#throw();
    if (input.emote !== null) this.#showOff(input.emote);
    this.#animator.step(dt, this.#presence);

    if (this.#area.world.isOutOfBounds(this.#player.position)) {
      this.respawnPlayer();
    } else if (actions.resetPressed && this.#player.tryReset()) {
      this.#company?.spread();
      this.#leavePlay();
      this.#snapCamera();
    } else {
      const { dealing, watching, sight, games } = this.#pastimes;
      const { aside, reach, upright } = RACE_CAMERA;
      const river = games.race?.pastime.viewFrom(aside, this.#between) ?? null;
      // An upright phone shows less to either side: from farther off there is room for both boats.
      const narrow = MathUtils.clamp((1 - this.camera.aspect) * 2, 0, 1);
      const hut = games.choi?.viewOn(this.camera.aspect) ?? null;
      this.#cameraRig.reach = river ? MathUtils.lerp(reach, upright, narrow) : (hut?.reach ?? 1);
      this.#cameraRig.shoulder = hut?.shoulder ?? 0;
      this.#cameraRig.closeUp = dealing !== null || watching !== null || sight !== null;
      const lies = this.#pastimes.home?.facing != null;
      const beside = watching ? PUPPY_CAMERA.lift : (sight?.lift ?? hut?.lift ?? 0);
      const low = lies ? BED_CAMERA.lift : beside;
      const sunk = this.#ditch?.wet ? DITCH_VIEW : low;
      this.#cameraRig.lift = this.#player.swimming ? SWIM_VIEW : sunk;
      this.#cameraRig.indoors = this.#houses.holds(this.#player.position);
      // Whoever sits at a table looks at that, and not at their own back.
      this.#cameraRig.follow(dt, sight?.middle ?? river ?? this.#player.position);
    }

    this.#pack?.step(dt, this.#pastimes.games.heist?.pastime.scene ?? null, this.#presence);
    // Dogs react to where the player has got to in this step.
    this.#dogs.update(dt, this.#presence, this.#company?.keeping);
    // Whatever has wings goes up at a splash.
    this.#fauna.update(
      dt,
      this.#ditch?.racket ?? this.#presence,
      this.#evening.hour,
      this.#sees,
      this.#storms(),
    );
    this.#folk.update(dt, this.#presence, this.#evening.hour);
    this.#evening.step(dt);
    this.#leaves?.step(dt, this.#presence);
    this.#encounters.update(dt, this.#player.position);
    this.#sandals.update(dt, this.#player.position);
    this.#exploration.update(this.#player.position);
    // Nobody is kept talking while a dog is after them. What was being said can be heard again.
    if (this.#encounters.kind !== 'none') this.#story.system.abort();
    // And nobody goes on fishing.
    if (this.#encounters.kind === 'escape' || this.#encounters.kind === 'run')
      this.#pastimes.system.flee();
    this.#day?.step(dt);
    this.#settleFair(dt);
    this.#tet?.step(dt);
    this.#fair?.step(dt);
    this.#story.step(dt, this.#player.position);
    this.#secrets.step(dt, this.#company?.others ?? [], this.#company?.seat ?? null);
    this.#photo.step(dt);
    this.#feel.step(dt);
    // The outcome of a game has the same place on the screen, and comes first.
    this.#news.update(dt, this.#encounters.result !== null);
    this.#dogViews.oddity = this.#ditch?.oddity ?? null;
    this.#dogViews.step(dt);
    this.#company?.step(dt, this.#time);
    this.#hud?.report();
    this.#sinceCompass += 1;
    if (this.#sinceCompass >= COMPASS_EVERY) this.#reportCompass();
  }

  interpolate(alpha: number): void {
    const { object } = this.#character;
    const time = MathUtils.lerp(this.#previousTime, this.#time, alpha);
    const title = this.#view === 'title';
    object.position.lerpVectors(this.#player.previousPosition, this.#player.position, alpha);
    this.#area.pose(time, object.position);
    this.#shine(this.#progress.clock.dusk, this.#pastimes.life.weather);
    this.#area.setSlumber(this.#slumber.dark);
    this.#evening.update(this.#dusk, this.#slumber.dark);
    this.#bicycles.update(alpha, time);
    const { ridden } = this.#ride;
    // In the saddle the rider leans into a turn with the bicycle, and climbs and falls with it.
    const [pitch, lean] = ridden ? [ridden.pitch, ridden.lean] : [0, 0];
    object.rotation.set(pitch, this.#player.facingAt(alpha), lean, 'YXZ');
    this.#company?.interpolate(time, alpha);
    this.#swing();
    // Behind a friend the player is wherever that bicycle is drawn.
    const { behind } = this.#pillion;
    const rack = behind === null ? null : this.#company?.rackOf(behind);
    if (rack) {
      object.position.copy(rack.position);
      object.rotation.copy(rack.rotation);
    }
    // Whoever is looked at through a lens is there, however close the other camera has come.
    const seen = this.#cameraRig.hasRoomForTarget || this.#photo.looking || this.#exposed;
    object.visible = title || (seen && !this.#pastimes.disguised);
    this.#character.wear(this.#progress.outfit, this.#company?.team);
    this.#character.wearBib(
      this.#pastimes.games.football?.bibOf(this.#company?.seat ?? null) ?? null,
    );
    // Off with hat and sandals, for whoever goes to bed; and with the hat to see a board, in a hut
    // of bài chòi, or to lie down in the grass.
    const { home, board, games } = this.#pastimes;
    const abed = home !== null && home.facing !== null;
    const sits = board?.seated === true || games.choi?.seated === true;
    this.#character.setAsleep(abed, sits || liesOnBack(this.#animator.pose));
    this.#character.setSandals(abed ? 0 : this.#sandals.worn);
    this.#character.soak(this.#ditch?.soak ?? SOAK.dry);
    this.#ditch?.update(time);
    this.#character.applyPose(this.#animator.pose);
    this.#character.feel(this.#animator.expression, Math.max(time - this.#shownAt, 0));
    this.#shownAt = time;
    this.#sandalView.update(alpha, time, this.#progress.outfit);
    const lantern = this.#inHand;
    this.#lantern.object.visible = object.visible && lantern !== null;
    if (lantern) this.#lantern.take(lantern);
    if (this.#lantern.object.visible)
      this.#lantern.hang(object.position, object.rotation.y, this.#animator.pose, time);
    this.#dogViews.interpolate(alpha);
    this.#bite.update(time);
    this.#company?.tug(time);
    this.#scraps.update(time);
    const facing = title ? this.#title.yawAt(time) : this.#cameraRig.yaw;
    this.#markers.update(time, alpha, facing);
    this.#posts.update(time);
    this.#keepsakes.update(time);
    this.#pastimes.update(alpha, time);
    // Somebody was here about the player: it is to be read in her face.
    const cross = this.#pastimes.life.motherIsCross;
    this.#story.express('mother', cross ? 'scolding' : null);
    this.#story.interpolate(alpha, time, facing);
    this.#story.send('ong-lai', this.#pastimes.ferryman(alpha));
    this.#story.send('mother', this.#pastimes.life.mother);
    // The lamps of the houses; and on a photo the flash as well, once it is dark.
    const flash = this.#exposed ? this.#photo.flashFor(this.#dusk, this.#lightAt) : null;
    const lightAt = flash ?? this.#lightAt;
    const light = lightAt(object.position);
    this.#character.setLight(light);
    this.#pastimes.life.hands.setLight(light);
    this.#story.shine(lightAt);
    this.#company?.shine(lightAt);
    this.#pastimes.home?.shine(lightAt);
    this.#slumber.update(time, facing, object.position);
    this.#feel.update();
    this.#dogOverlay?.update(alpha);
    if (title) this.#title.interpolate(alpha, time);
    else this.#cameraRig.apply(alpha);
    this.#photo.update();
    // It is drawn once this has returned: only the next frame shows names again.
    showHints(this.camera, !this.#exposed);
    this.#aim(object.position);
    this.#area.cull(this.camera);
    this.#dogViews.cull(this.camera);
    this.#faunaView.update(alpha, time, this.camera);
    this.#folkView.sight = this.#tet?.spectacle ?? null;
    this.#folkView.update(alpha, time, this.camera, lightAt, flash !== null);
    this.#leaves?.cull(this.camera);
    this.#leaves?.update(alpha);
    this.#keepsakes.cull(this.camera);
    this.#bicycles.cull(this.camera);
    this.#story.cull(this.camera);
    this.#company?.cull(this.camera);
    this.#pastimes.cull(alpha, time, this.camera);
    this.#tet?.cull(alpha, time, this.camera);
    this.#fair?.cull(alpha, time, this.camera);
    this.#day?.update(time, this.#character.object.position);
  }

  /** A photo that is due is taken from where its camera stands, without names and golden rings. */
  expose(alpha: number): PhotoFacts | null {
    const { due } = this.#photo;
    if (!due) return null;
    this.#exposed = true;
    this.interpolate(alpha);
    this.#exposed = false;
    this.#photo.taken();
    return due.facts;
  }

  /** The camera goes behind the lens of a tripod, if the player looks through one. */
  #aim(subject: Vector3): void {
    const { due } = this.#photo;
    if (this.#view === 'title') return;
    if (this.#exposed && due) this.#photo.aim(this.camera, due.pose);
    else this.#photo.look(this.camera, subject);
  }

  /** What whoever goes to bed has to know of the others, and of the story. */
  get #household(): Family {
    const [company, story] = [(): CompanyStage | null => this.#company, this.#story.system];
    const [sandals, nameOf] = [this.#sandals, this.#playerName];
    return {
      get name() {
        return nameOf();
      },
      get sandals() {
        return sandals.worn;
      },
      get seat() {
        return company()?.open === true ? null : (company()?.seat ?? null);
      },
      get restless() {
        return story.restless;
      },
      get keeps() {
        return (company()?.day.told ?? null) === null;
      },
      get rests() {
        return company()?.open ?? false;
      },
      get others() {
        return company()?.open === true ? NOBODY : (company()?.present ?? NOBODY);
      },
      get friends() {
        return company()?.open === false ? (company()?.others ?? NOBODY) : NOBODY;
      },
    };
  }

  /** What everyday life in the village has to know of the scene, and does to the player. */
  #lifeHooks(hush: Hush, calm: boolean): LifeHooks {
    const story = this.#story.system;
    const mother = story.villagers.find(({ placement }) => placement.id === 'mother') ?? null;
    return {
      elders: this.#elders,
      mother,
      motherIsFree: () => mother?.isHome === true && !hush.asleep && !story.active,
      leaves: this.#leaves,
      sweepers: this.#folk.doing('sweep'),
      hunted: () => this.#encounters.kind !== 'none' || this.#bite.holding,
      riding: () => this.#ride.riding,
      carried: () => this.#pillion.riding || this.#pastimes.carrying,
      indoors: () => this.#houses.holds(this.#player.position),
      onHeard: (cue, spot, gain) => {
        this.#feel.heard(cue, spot, gain);
      },
      onRain: (gain) => {
        this.#feel.rained(gain);
      },
      onThunder: (clap, from) => {
        this.#feel.thundered(clap, from);
        if (clap !== 'near') return;
        const { x, z } = this.#player.position;
        this.#folk.startle(x, z, THUNDER_REACH);
      },
      calm,
      sky: () => this.#company?.sky ?? null,
      ditch: this.#ditch,
      fellows: () => this.#company?.known ?? [],
      seat: () => this.#company?.seat ?? null,
      amuse: (at, reach, seconds) => {
        this.#story.amuse(at, reach, seconds);
      },
      onRustle: (spot) => {
        this.#feel.rustled('leaves', spot);
      },
      onStartle: (seconds) => {
        this.#startle(seconds);
      },
    };
  }

  /** Whoever is out and about: not those far off over the fields, nor families under their lamps. */
  get #elders(): readonly Folk[] {
    return this.#folk.groups
      .filter(({ group }) => group.distant !== true && group.household !== true)
      .flatMap(({ people }) => people)
      .filter(({ placement }) => placement.child !== true);
  }

  /** The bicycles of the village and of the room, and what one has to know to borrow them. */
  #park(hush: Hush): BicycleStage {
    const company = (): CompanyStage | null => this.#company;
    const { life } = this.#pastimes;
    return new BicycleStage({
      ...{ world: this.#area.world, stands: this.#area.stands, hush, elders: this.#elders },
      ...{ ride: this.#ride, player: this.#player, animator: this.#animator },
      room: {
        get seat() {
          return company()?.seat ?? null;
        },
        get open() {
          return company()?.open ?? false;
        },
        get riders() {
          return company()?.others ?? ALONE;
        },
      },
      isFriendNear: (x, z) => this.#company?.isNear(x, z) ?? false,
      busy: () => {
        const { kind } = this.#encounters;
        const chased = kind !== 'none' && kind !== 'pursuit';
        const taken = this.#pillion.riding || this.#pastimes.carrying;
        return chased || taken || this.#bite.holding || this.#ditch?.falling === true;
      },
      says: (word, seconds) => {
        life.say(word, seconds);
      },
      onWet: (spot) => {
        life.report('soaked', spot);
      },
    });
  }

  /** What light falls on whoever is there: lanterns at the fair, or the lamp of a house. */
  readonly #lightAt = (spot: Vector3): Color =>
    this.#fair?.lightAt(spot) ?? this.#houses.lightAt(spot);

  /** Whether there is a fair tonight: neither at Tết, nor on an evening that the story needs. */
  #settleFair(dt: number): void {
    if (!this.#fair) return;
    const { hold, restless, festive } = this.#story.system;
    const { day, time } = this.#progress.clock;
    const held = this.#day?.wakeful ?? false;
    const engaged = held || hold !== 0 || restless || festive || this.#tet?.on === true;
    const others = this.#company?.day ?? null;
    // Among strangers an evening of the player's own story is for them alone.
    const apart = others?.open === true && (hold !== 0 || restless || festive);
    const told = apart ? null : (others?.fair ?? null);
    this.#night.step({ day, time, engaged, told, held, apart }, dt);
    this.#story.system.fairTime = this.#night.out ? this.#night.time : null;
  }

  /** On to the next fair, for whoever has asked to see one; among friends one waits for it. */
  #bringFair(): void {
    this.#longing = false;
    if (!this.#fair || (this.#company?.seat ?? null) !== null) return;
    const { clock } = this.#progress;
    clock.restore(nextFair(clock));
    this.#night.want(clock.day);
  }

  /**
   * The lantern in the player's hand, whenever that is free: on the night by the river, and once
   * they have made one at the fair.
   */
  get #inHand(): LanternKind | null {
    const { swimming } = this.#player;
    const { gift, carrying, system } = this.#pastimes;
    const busy = swimming || gift !== null || carrying || system.active || this.#bite.holding;
    if (busy || this.#view !== 'play') return null;
    return this.#story.system.festive ? STORY_LANTERN : this.#pastimes.lantern;
  }

  /** The light of the day, or of an evening of the story, and that of a storm. */
  #shine(dusk: number, weather: Weather): void {
    if (dusk !== this.#dusk) {
      this.#area.setDusk(dusk);
      this.#day?.setDusk(dusk);
      this.#tet?.setDusk(dusk);
      this.#fair?.setDusk(dusk);
      this.#folk.night = dusk > DARK;
    } else if (weather === this.#weather) return;
    if (weather !== this.#weather) this.#area.setWeather(weather);
    this.#dusk = dusk;
    this.#weather = weather;
    this.#hazeOver();
  }

  /** What is far off fades into the sky as it is just now, and in the rain not even that far. */
  #hazeOver(): void {
    const { gloom, flash } = this.#weather;
    const { near, far } = this.#clearHaze;
    const closer = hazeIn(this.#weather);
    this.#haze.near = near * closer.from;
    this.#haze.far = far * closer.to;
    colorAt(this.#haze.color, HAZE_COLORS, this.#dusk)
      .lerp(STORM_HAZE, overcast(gloom, this.#dusk))
      .multiplyScalar(1 + flash * SKY_FLASH);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.fov = fitVerticalFov(aspect, BASE_FOV, MIN_HORIZONTAL_FOV);
    this.camera.updateProjectionMatrix();
    this.#feel.setBaseFov(this.camera.fov);
  }

  respawnPlayer(): void {
    this.#photo.drop();
    this.#player.respawn();
    this.#company?.spread();
    this.#leavePlay();
    this.#snapCamera();
    this.#hud?.report();
    this.#reportCompass();
  }

  present(view: SceneView): void {
    if (view === this.#view) return;
    this.#view = view;
    this.respawnPlayer();
    this.#title.show(view === 'title');
    // Behind the title the player looks at whoever looks at the game.
    if (view === 'title') this.#player.face(this.#area.title.yaw + Math.PI);
    if (view === 'play' && this.#longing) this.#bringFair();
    this.#untilWave = 1.5;
  }

  setQuality(quality: QualityPreset): void {
    this.#area.setQuality(quality);
    this.#bicycles.setReach(quality.viewDistance);
    this.#clearHaze.near = quality.viewDistance * HAZE.from;
    this.#clearHaze.far = quality.viewDistance * HAZE.to;
    this.#hazeOver();
    this.#dogViews.setOutlineDistance(quality.outlineDistance);
    this.#keepsakes.setOutlineDistance(quality.outlineDistance);
    this.#story.setOutlineDistance(quality.outlineDistance);
    this.#pastimes.setOutlineDistance(quality.outlineDistance);
    this.#folkView.setOutlineDistance(quality.outlineDistance);
    this.#company?.setOutlineDistance(quality.outlineDistance);
    this.#tet?.setOutlineDistance(quality.outlineDistance);
    this.#fair?.setOutlineDistance(quality.outlineDistance);
  }

  setTet(season: TetSeason): void {
    if (this.#tet) this.#tet.season = season;
    this.#progress.festive = season.on && this.#tet !== null;
  }

  restart(): void {
    // First of all: a deal that is half done would be settled with what has just been erased.
    this.#pastimes.work.restart();
    this.#pastimes.life.restart();
    this.respawnPlayer();
    this.#encounters.restart();
    this.#lessons.reset();
    this.#bite.mend();
    this.#story.system.restart();
    this.#secrets.restart();
    this.#day?.restart();
    this.#news.clear();
    this.#hud?.report();
  }

  /**
   * Makes something happen near the player that would come by chance, for whoever wants to see it
   * now. Returns whether there was a place for it.
   */
  bring(chance: ChanceId): boolean {
    return this.#pastimes.life.force(chance);
  }

  debugInfo(): DebugInfo {
    const { position, horizontalSpeed, grounded, facing } = this.#player;
    const info: Record<string, number | string | boolean> = {
      view: this.#view,
      x: position.x,
      y: position.y,
      z: position.z,
      speed: horizontalSpeed,
      grounded,
      facing,
      waving: this.#animator.waving,
      rousing: this.#animator.rousing,
      emoting: this.#animator.emoting,
      startled: this.#animator.startled,
      face: this.#character.expression,
      'mother.face': this.#story.expressionOf('mother') ?? '',
      held: this.#bite.holding,
      torn: this.#bite.torn,
      cameraYaw: this.#cameraRig.yaw,
      cameraPitch: this.#cameraRig.pitch,
      cameraDistance: this.#cameraRig.distance,
      swimming: this.#player.swimming,
    };
    this.#dogs.describe(info);
    this.#fauna.describe(info);
    this.#folk.describe(info);
    this.#evening.describe(info);
    this.#fair?.describe(info);
    this.#leaves?.describe(info);
    this.#encounters.describe(info);
    this.#interactions.describe(info);
    this.#ride.describe(info);
    this.#bicycles.describe(info);
    this.#pillion.describe(info);
    this.#pastimes.describe(info);
    this.#sandals.describe(info);
    this.#story.system.describe(info);
    this.#secrets.system.describe(info);
    info.lantern = this.#lantern.object.visible;
    this.#feel.describe(info);
    this.#ditch?.describe(info);
    this.#company?.describe(info);
    this.#photo.describe(info);
    info['feel.mark'] = this.#markers.mood ?? '';
    this.#progress.describe(info);
    return info;
  }

  dispose(): void {
    this.#character.dispose();
    this.#dogViews.dispose();
    this.#faunaView.dispose();
    this.#folkView.dispose();
    this.#markers.dispose();
    this.#keepsakes.dispose();
    this.#bicycles.dispose();
    this.#sandalView.dispose();
    this.#story.dispose();
    this.#pastimes.dispose();
    this.#bite.dispose();
    this.#company?.dispose();
    this.#photo.dispose();
    this.#lantern.dispose();
    this.#title.dispose();
    this.#day?.dispose();
    this.#tet?.dispose();
    this.#fair?.dispose();
    this.#dogOverlay?.dispose();
    disposeObject3D(this.scene);
    this.scene.clear();
  }

  /** Chụp hình chung: the player's camera, and those of friends. */
  #setUpPhotos({ company, onPhoto, calm = false }: AreaSceneOptions): PhotoStage {
    const friends: PhotoFriend[] = [];
    return new PhotoStage({
      world: this.#area.world,
      player: this.#player,
      animator: this.#animator,
      folk: this.#folk.groups
        .filter(({ group }) => group.distant !== true)
        .flatMap(({ people }) => people),
      villagers: this.#story.system.villagers,
      clear: (people, way) => {
        this.#folk.clear(people, way);
      },
      others: () => this.#folk.others,
      dogs: this.#dogViews,
      pet: this.#pastimes.pet,
      cameras: () => company?.cameras ?? [],
      tell: (request) => {
        company?.photograph(request);
      },
      friends: () => {
        friends.length = 0;
        const { hide } = this.#pastimes.games;
        for (const { seat, name, feet, friend } of this.#company?.known ?? [])
          friends.push({
            ...{ seat, name, feet, away: friend.away },
            hidden: hide?.hidesFrom(seat) ?? false,
          });
        return friends;
      },
      clock: this.#progress.clock,
      places: this.#area.finds.places,
      name: this.#playerName,
      refusal: () => this.#noPhoto,
      houseAt: (spot) => {
        if (this.#residence?.homestead.house.holds(spot) === true) return 'home';
        return this.#houses.holds(spot) ? 'house' : null;
      },
      onHeard: (cue, spot, gain) => {
        this.#feel.heard(cue, spot, gain);
      },
      onTogether: () => {
        this.#lessons.did('group-photo');
      },
      onReady: () => onPhoto?.(),
      calm,
    });
  }

  /** Why the player cannot take a photo just now; null if they can. */
  get #noPhoto(): PhotoRefusal | null {
    const { life, home, games, course, system, carrying } = this.#pastimes;
    if (this.#encounters.kind === 'escape' || this.#bite.holding || life.charged) return 'chase';
    if (this.#stumble > 0) return 'busy';
    if (this.#ride.riding || this.#pillion.riding) return 'riding';
    if (this.#player.swimming || course !== null) return 'afloat';
    if (home?.asleep === true) return 'asleep';
    if (this.#encounters.kind !== 'none' || games.board !== null) return 'game';
    if (carrying || system.active || this.#story.system.active) return 'busy';
    // Under a roof nothing gets wet.
    return this.#storms() && !this.#houses.holds(this.#player.position) ? 'storm' : null;
  }

  /** Makes room for the friends who play along. */
  #invite(company: Company): CompanyStage {
    const [character, progress, sandals] = [this.#character, this.#progress, this.#sandals];
    const [presence, pillion, bite] = [this.#presence, this.#pillion, this.#bite];
    const [pastimes, secrets] = [this.#pastimes, this.#secrets];
    const [bicycles, ditch] = [this.#bicycles, this.#ditch];
    const story = this.#story.system;
    const inHand = (): LanternKind | null => this.#inHand;
    const night = this.#night;
    const sway = (): number => this.#sway;
    const { homesteads } = this.#area;
    const [gate, houses] = [homesteads[0]?.places, homesteads.length];
    return new CompanyStage({
      company,
      world: this.#area.world,
      player: this.#player,
      pose: this.#animator.pose,
      ride: this.#ride,
      loans: {
        get told() {
          return bicycles.borrowing.told;
        },
        get lent() {
          return bicycles.lending.lent;
        },
      },
      dogs: this.#dogs.dogs,
      sandals: sandals.sandals,
      ferry: pastimes.ferry,
      lift: pastimes.lift,
      river: pastimes.river,
      race: pastimes.games.race?.pastime ?? null,
      boats: pastimes.river?.boats ?? [],
      pillion,
      dogViews: this.#dogViews,
      scraps: this.#scraps,
      rack: () => bicycles.ridden?.object ?? null,
      paints: this.#area.stands.map(({ color }) => color),
      figure: character.object,
      looks: {
        get outfit() {
          return progress.outfit;
        },
        get patches() {
          return character.patches;
        },
        get sandals() {
          return sandals.worn;
        },
        get posture() {
          return presence.posture ?? null;
        },
        get gift() {
          return pastimes.gift;
        },
        get load() {
          return pastimes.work.load;
        },
        get share() {
          return pastimes.work.share;
        },
        get behind() {
          return pillion.behind;
        },
        get held() {
          return bite.holding;
        },
        get soak() {
          return ditch?.soak ?? SOAK.dry;
        },
        get sunk() {
          return ditch?.sunk ?? false;
        },
        get pulls() {
          return pastimes.life.pulls;
        },
        get waves() {
          return secrets.waves;
        },
        get finds() {
          return secrets.finds;
        },
        get lantern() {
          return inHand() ?? pastimes.litLantern;
        },
        get crafted() {
          return pastimes.crafted;
        },
        get fair() {
          return night.common;
        },
        get storm() {
          return pastimes.life.storm;
        },
        get asleep() {
          return pastimes.home?.asleep ?? false;
        },
        get home() {
          return progress.furnishings.code;
        },
        get garden() {
          return progress.garden.code;
        },
        get farm() {
          return progress.farm.code;
        },
        get yard() {
          return progress.livestock.code;
        },
        get pig() {
          return pastimes.stock?.toldPig ?? null;
        },
        get cage() {
          return pastimes.stock?.cage ?? null;
        },
        get tool() {
          return pastimes.life.tool;
        },
        get face() {
          return character.expression;
        },
        get puppy() {
          return pastimes.puppy;
        },
        get sitting() {
          return pastimes.board?.sitting ?? null;
        },
        get guise() {
          return pastimes.games.guise;
        },
        get sway() {
          return sway();
        },
        get hold() {
          return story.hold;
        },
        get time() {
          return progress.clock.time;
        },
      },
      apart: (spot, seat) =>
        gate !== undefined &&
        (company.open || livesApart(company.seat, houses) || livesApart(seat, houses)) &&
        isInside(gate, spot),
      hidesFrom: (seat) => pastimes.games.hide?.hidesFrom(seat) ?? false,
      bibOf: (seat) => pastimes.games.football?.bibOf(seat) ?? null,
      onRing: (spot) => {
        this.#feel.friendRang(spot);
      },
      onFind: (flag, name) => {
        if (this.#story.system.share(flag, name)) this.#feel.reached();
      },
    });
  }

  /** Tells the compass where the camera looks and where the mission leads, if that changed. */
  #reportCompass(): void {
    this.#sinceCompass = 0;
    if (!this.#onCompass) return;
    const friends = this.#company?.spots;
    const compass = this.#guide.view(this.#cameraRig.yaw, this.#player.position, friends);
    if (compass === this.#compass) return;
    this.#compass = compass;
    this.#onCompass(compass);
  }

  /**
   * One step behind the title: the dogs and the people go about their day and the player stands
   * and waves. Nothing is found, learned, scored or told to the HUD.
   */
  #idle(dt: number): void {
    this.#hush(dt);
    this.#player.step(dt, NO_INPUT, 0);
    this.#untilWave -= dt;
    if (this.#untilWave <= 0) {
      this.#untilWave = TITLE_WAVE_EVERY;
      this.#animator.startWave();
    }
    this.#animator.step(dt, this.#presence);
    this.#dogs.update(dt, this.#presence);
    this.#fauna.update(dt, this.#presence, this.#evening.hour, this.#sees, this.#storms());
    this.#folk.update(dt, this.#presence, this.#evening.hour);
    this.#evening.step(dt);
    this.#leaves?.step(dt, this.#presence);
    this.#pastimes.idle(dt);
    this.#dogViews.step(dt);
    this.#settleFair(0);
    this.#fair?.step(dt);
    this.#story.step(dt, this.#player.position);
    this.#title.step(dt);
  }

  /** At night the village goes to bed, wherever the player does not look. */
  #hush(dt: number): void {
    const asleep = this.#day?.asleep ?? false;
    this.#slumber.step(dt, asleep, this.#progress.clock.rushing, this.camera);
    this.#dogs.doze(asleep);
  }

  /**
   * While the player races, those of the village who ride along are missing where they live, and
   * dogs run along barking, but nobody lets them get any closer.
   */
  #race(): void {
    const { bikes } = this.#pastimes.games;
    if (!bikes) return;
    for (const { speaker } of VILLAGE_RIDERS)
      if (speaker) this.#story.system.setAway(speaker, bikes.isAway(speaker));
    if (!bikes.pastime.active) return;
    const { x, z } = this.#player.position;
    for (const { brain, body } of this.#dogs.dogs) {
      const { position } = body;
      const away = Math.hypot(position.x - x, position.z - z);
      if (brain.state === 'CHASE_PLAYER' && away < BIKE_CONFIG.dogs) brain.releasePlayer();
    }
  }

  /** Whoever rides in a race, or is after the sandals, has no other game with the dogs meanwhile. */
  #callTruce(): void {
    const { bikes, heist } = this.#pastimes.games;
    this.#encounters.truce = bikes?.pastime.active === true || heist?.pastime.active === true;
  }

  /** Up on the pedals a bicycle swings from side to side under its rider. */
  get #sway(): number {
    const race = this.#pastimes.games.bikes?.pastime;
    return race?.rides === true ? swayOf(this.#ride.ridden?.crank ?? 0, race.manner.risen) : 0;
  }

  #swing(): void {
    const sway = this.#sway;
    const { ridden } = this.#bicycles;
    if (sway === 0 || !ridden) return;
    ridden.object.rotation.z += sway;
    this.#character.object.rotation.z += sway;
  }

  /**
   * Whether the player has every reason to look where they tread: a talk, a game, somebody or
   * something to take care of. Then they do not fall into a ditch.
   */
  get #mindful(): boolean {
    const { system, stroll, haste, work, gift, disguised, carrying } = this.#pastimes;
    const { kind } = this.#encounters;
    // A chase is no reason: whoever runs from a dog has no eyes for the ditch.
    const plays = system.active || carrying || (kind !== 'none' && kind !== 'escape');
    const bears = stroll !== null || haste !== null || work.load !== null || gift !== null;
    const caught = this.#bite.holding || this.#stumble > 0;
    const { asking, wheeling } = this.#bicycles.borrowing;
    const engaged = asking || wheeling || this.#photo.active || this.#story.system.active;
    return plays || bears || disguised || caught || engaged;
  }

  /** Whether the player sits on a bicycle: their own, or behind a friend. */
  get #seated(): boolean {
    return this.#ride.riding || this.#pillion.riding;
  }

  /**
   * The player gets somewhere in this step: into a ditch or out of it, along with whatever takes
   * them, or by themselves. Returns whether they got off the bicycle in it.
   */
  #getAbout(dt: number, input: PlayerActions, asked: PlayerActions, yaw: number): boolean {
    const ditch = this.#ditch;
    let gotOff = false;
    if (ditch?.falling) {
      this.#ride.update(dt, NO_INPUT, this.#cameraRig.yaw);
      this.#player.wait(dt);
      ditch.carry(dt, asked);
    } else if (this.#pastimes.carrying) {
      gotOff = this.#goAlong(dt);
      ditch?.ignore();
    } else {
      gotOff = this.#move(dt, input, yaw);
      if (this.#pillion.riding) ditch?.ignore();
      else ditch?.watch();
    }
    ditch?.step(dt);
    return gotOff;
  }

  /**
   * The player moves for one step: on the bicycle if they sit on one, else on their feet. `yaw`
   * is the way that goes ahead. Returns whether they got off the bicycle in it.
   */
  #move(dt: number, input: PlayerActions, yaw: number): boolean {
    const ride = this.#ride;
    if (this.#pillion.riding) return this.#beCarried(dt, input);
    if (this.#bicycles.borrowing.wheeling) {
      ride.update(dt, NO_INPUT, yaw);
      this.#player.wait(dt);
      return false;
    }
    if (!ride.riding) {
      ride.update(dt, input, yaw);
      this.#player.step(dt, input, yaw);
      this.#pillion.updateOnFoot();
      if (input !== NO_INPUT) this.#lessons.update(dt, input, this.#player);
      return false;
    }
    const bikes = this.#pastimes.games.bikes?.pastime;
    const race = bikes?.rides === true ? bikes : null;
    // Nobody jumps a bicycle like this one: the jump button is how one gets off it; not in a race.
    if (input.jumpPressed && !race) {
      ride.dismount();
      return true;
    }
    if (ride.update(dt, race ? race.steer(dt, input, yaw) : input, yaw)) {
      this.#startle(BICYCLE_CONFIG.crashStumble);
      this.#feel.crashed();
      this.#pastimes.life.report('crash', this.#player.position);
    }
    this.#lessons.ride(ride.distance);
    if (ride.ridden) this.#trail(dt, ride.ridden);
    return false;
  }

  /** One step behind a friend, wherever they ride. Returns whether the player got off in it. */
  #beCarried(dt: number, input: PlayerActions): boolean {
    const pillion = this.#pillion;
    this.#ride.update(dt, NO_INPUT, this.#cameraRig.yaw);
    if (input.jumpPressed) {
      pillion.dismount();
      return true;
    }
    const left = pillion.update(dt);
    // They have ridden onto the ferry: the player goes along, and on with them over there.
    if (left !== null && this.#company?.isAfloat(left) === true) {
      pillion.waitFor(left);
      this.#pastimes.joinFerry();
    }
    // Or into a ditch: off they fly, both of them.
    if (left !== null) this.#ditch?.letGo(() => this.#company?.hasSpilled(left) === true);
    this.#trail(dt, pillion);
    return left !== null;
  }

  /** Left alone, the camera comes round behind a bicycle, so that steering stays steering. */
  #trail(dt: number, { speed, facing }: { readonly speed: number; readonly facing: number }): void {
    const { cameraDelay, cameraRate } = BICYCLE_CONFIG;
    if (speed > 1 && this.#sinceLook >= cameraDelay)
      this.#cameraRig.swingTowards(facing, cameraRate * dt);
  }

  /** Left alone, the camera comes round to where hands, or a puppy, can be seen. */
  #watch(dt: number, counter: Counter, pitch: number, asides?: readonly number[]): void {
    if (this.#sinceLook < TALK_CAMERA.delay) return;
    const { yaw } = this.#cameraRig;
    const heading = this.#tradeView.headingFor(counter, yaw, pitch, asides);
    this.#cameraRig.swingTowards(heading, TALK_CAMERA.rate * dt);
    this.#cameraRig.tiltTowards(pitch, TRADE_DAMPING, dt);
  }

  /** One step of a player who is taken along by something: a boat, or a buffalo. */
  #goAlong(dt: number): false {
    this.#ride.update(dt, NO_INPUT, this.#cameraRig.yaw);
    this.#player.wait(dt);
    // Left alone, the camera looks where the boat goes, or at the altar one bows to.
    const { course, devotion, dealing, home, sight, games } = this.#pastimes;
    const { outlook } = games;
    if (dealing !== null && this.#sinceLook >= TALK_CAMERA.delay) {
      this.#watch(dt, dealing, TRADE_PITCH);
      return false;
    }
    if (sight) {
      if (this.#sinceLook < TALK_CAMERA.delay) return false;
      // All the way round if need be: from the other side left would be right.
      const turn = wrapAngle(sight.yaw - this.#cameraRig.yaw);
      const quarter = MathUtils.clamp(turn, -Math.PI / 2, Math.PI / 2);
      this.#cameraRig.swingTowards(this.#cameraRig.yaw + quarter, TABLE_CAMERA.rate * dt);
      this.#cameraRig.tiltTowards(sight.pitch, TABLE_CAMERA.damping, dt);
      return false;
    }
    if (this.#sinceLook < BICYCLE_CONFIG.cameraDelay) return false;
    const bed = home?.facing ?? null;
    const hut = games.choi?.viewOn(this.camera.aspect) ?? null;
    if (outlook !== null && hut) {
      // Whoever has climbed up turns round: the camera comes all the way with them.
      const { yaw } = this.#cameraRig;
      const turn = MathUtils.clamp(wrapAngle(outlook - yaw), -Math.PI / 2, Math.PI / 2);
      this.#cameraRig.swingTowards(yaw + turn, TABLE_CAMERA.rate * dt);
      this.#cameraRig.tiltTowards(hut.pitch, TABLE_CAMERA.damping, dt);
      return false;
    }
    if (outlook !== null) {
      this.#cameraRig.swingTowards(outlook, TALK_CAMERA.rate * dt);
      if (this.#cameraRig.reach > 1)
        this.#cameraRig.tiltTowards(RACE_CAMERA.pitch, RACE_CAMERA.damping, dt);
      return false;
    }
    if (bed !== null) {
      this.#cameraRig.swingTowards(bed + Math.PI + BED_CAMERA.aside, TALK_CAMERA.rate * dt);
      this.#cameraRig.tiltTowards(BED_CAMERA.pitch, BED_CAMERA.damping, dt);
    } else if (course !== null)
      this.#cameraRig.swingTowards(course + BOAT_CAMERA, BICYCLE_CONFIG.cameraRate * dt);
    else if (devotion !== null)
      this.#cameraRig.swingTowards(devotion + RITE_CAMERA, TALK_CAMERA.rate * dt);
    return false;
  }

  /**
   * "Interact": whatever is in reach decides what it does. With nothing there, a friendly wave,
   * or from the saddle a ring of the bell.
   */
  #interact(): void {
    const { target, run } = this.#interactions;
    const done = this.#interactions.trigger(this.#player.position);
    this.#lessons.greet();
    if (done !== null && done === this.#pastimes.system.action) {
      this.#encounters.leaveDog();
      this.#pastimes.interact();
    } else if (done === 'talk' || done === 'wake' || done === 'knock') {
      // Whoever speaks to somebody turns to them, with a wave; a sleeper has to be shaken first.
      const talk = target === null ? null : this.#story.talkTo(target, this.#player.position);
      if (talk === null) return;
      this.#encounters.leaveDog();
      this.#player.face(talk.yaw);
      if (talk.how === 'talk') this.#wave();
      else this.#rouse(talk.how);
    } else if (done === 'mount') {
      this.#ride.mount();
    } else if (done === 'borrow' || done === 'borrowFrom') {
      this.#encounters.leaveDog();
      this.#bicycles.ask();
    } else if (done === 'hop') {
      this.#encounters.leaveDog();
      this.#pillion.hop();
    } else if (done === 'run') {
      this.#feel.reached();
      if (!run?.bicycle) return;
      this.#ride.lend(run.bicycle);
      this.#snapCamera();
    } else if (this.#ride.riding) {
      if (this.#ride.ring()) {
        this.#feel.rang();
        this.#secrets.rang();
        this.#encounters.rang(this.#player.position);
        this.#folk.ring();
        this.#pastimes.games.bikes?.pastime.ring();
        this.#pastimes.life.report('bell', this.#player.position);
      }
      if (done === 'ring') this.#lessons.did('ring');
    } else if (done === null || done === 'tease') {
      const { x, z } = this.#player.position;
      if (done === null) {
        // Nobody waves in their sleep, nor to somebody who is asleep.
        if (this.#pastimes.system.carries === 'lying' || this.#story.system.rousing) return;
        const sleeper = this.#folk.rouse(x, z);
        if (sleeper) {
          this.#player.face(Math.atan2(x - sleeper.x, z - sleeper.z));
          this.#rouse('nudge');
          return;
        }
      }
      // Teasing a dog is done by waving at it; with nobody to tease, people wave back.
      this.#wave(done !== null);
      if (done !== null) {
        this.#pastimes.life.report('dog', this.#player.position);
        return;
      }
      this.#folk.hail(x, z);
      this.#story.system.hail(x, z);
      this.#pastimes.hail(x, z);
    }
  }

  /** Shakes somebody who sleeps, or knocks at their door. */
  #rouse(how: 'nudge' | 'knock'): void {
    this.#animator.startRousing(how);
    this.#feel.roused(how);
  }

  /** `teases`: at a dog, that is, and not at a friend. */
  #wave(teases = false): void {
    this.#animator.startWave(teases);
    this.#secrets.waved();
  }

  /**
   * Shows something off for whoever looks: on their own feet, with both hands free and nothing
   * else to do. People who see a wave wave back, as they do when they are hailed.
   */
  #showOff(emote: EmoteId): void {
    const busy = this.#ride.riding || this.#pillion.behind !== null || this.#pastimes.carrying;
    if (busy || this.#pastimes.system.active || this.#encounters.kind !== 'none') return;
    if (emote !== 'wave') {
      this.#animator.startEmote(emote);
      return;
    }
    this.#wave();
    const { x, z } = this.#player.position;
    this.#folk.hail(x, z);
    this.#story.system.hail(x, z);
    this.#pastimes.hail(x, z);
  }

  /** Throws a sandal, if there is one left: where a dog is, else where the camera looks. */
  #throw(): void {
    // The hands are full, but there may be something else for them to do; or a second thing here.
    const { active, other, action } = this.#pastimes.system;
    if (active || (other !== null && this.#interactions.action === action)) {
      this.#pastimes.interactOther();
      return;
    }
    const yaw = this.#sandals.throw(this.#player.position, this.#cameraRig.yaw);
    if (yaw === null) return;
    if (!this.#seated) this.#player.face(yaw);
    this.#animator.startThrow();
    this.#lessons.did('throw');
    this.#pastimes.life.report('sandal', this.#player.position);
  }

  /** The player is shaken for a moment: they flail, and nothing they press counts. */
  #startle(duration: number): void {
    this.#stumble = duration;
    this.#story.system.abort();
    // Nor does a jump that was pressed a moment before still come.
    this.#player.cancelBufferedJump();
    this.#animator.startStartle(duration);
  }

  /**
   * The player is back at the safe spot: a running game is given up, what was being read is put
   * away, and nobody is after the player any more.
   */
  #leavePlay(): void {
    this.#encounters.forfeit();
    this.#interactions.reset();
    this.#dogs.releasePlayer();
    this.#pastimes.system.reset();
    this.#pastimes.life.reset();
    this.#bicycles.reset();
    this.#ride.reset(this.#company?.parking);
    this.#pillion.reset();
    this.#sandals.reset();
    this.#story.system.abort();
    this.#cameraRig.indoors = this.#houses.holds(this.#player.position);
    this.#feel.reset();
    this.#bite.release();
    this.#ditch?.reset();
    this.#stumble = 0;
    this.#animator.cancelStartle();
  }

  /** A dog has the player by the shorts, or a part of the shorts only. */
  #suffer(plight: 'caught' | 'torn' | null): void {
    if (plight) this.#pastimes.work.dent();
    if (plight === 'torn') this.#startle(ENCOUNTER_CONFIG.stumbleDuration);
    if (plight !== 'caught') return;
    this.#ride.halt();
    // Whoever sat down with a dog still after them does not go on sitting.
    this.#pastimes.system.flee();
    this.#story.system.abort();
    this.#player.cancelBufferedJump();
  }

  #snapCamera(): void {
    this.#cameraRig.indoors = this.#houses.holds(this.#player.position);
    this.#cameraRig.snapTo(this.#player.position, this.#player.facing);
  }
}
