import { Color, Fog, MathUtils, PerspectiveCamera, Scene } from 'three';
import { BICYCLE_CONFIG } from '../data/bicycle';
import { ENCOUNTER_CONFIG } from '../data/encounters';
import { PALETTE } from '../data/palette';
import { QUALITY_PRESETS, type QualityPreset } from '../data/settings';
import { fitVerticalFov } from '../game/camera/fitVerticalFov';
import { ThirdPersonCamera } from '../game/camera/ThirdPersonCamera';
import type { CompassView } from '../game/CompassView';
import { DogDebugOverlay } from '../game/debug/DogDebugOverlay';
import { BicycleView } from '../game/entities/Bicycle/BicycleView';
import type { PlayerPresence } from '../game/entities/Dog/Dog';
import type { Visitor } from '../game/entities/Fauna/AnimalBody';
import { DogPackView } from '../game/entities/Dog/DogPackView';
import { FaunaView } from '../game/entities/Fauna/FaunaView';
import { FolkView } from '../game/entities/Folk/FolkView';
import { KeepsakeView } from '../game/entities/Keepsakes/KeepsakeView';
import { EncounterMarkers } from '../game/entities/Markers/EncounterMarkers';
import { RunPosts } from '../game/entities/Markers/RunPosts';
import {
  PlayerAnimator,
  type PlayerMotion,
  type Posture,
} from '../game/entities/Player/PlayerAnimator';
import { PlayerCharacter } from '../game/entities/Player/PlayerCharacter';
import { PlayerController } from '../game/entities/Player/PlayerController';
import { SandalView } from '../game/entities/Sandals/SandalView';
import type { GameplayHud } from '../game/GameplayHud';
import type { PlayerActions } from '../game/input/PlayerActions';
import { DogAISystem } from '../game/systems/DogAISystem';
import { EncounterSystem } from '../game/systems/EncounterSystem';
import { ExplorationSystem } from '../game/systems/ExplorationSystem';
import { FaunaSystem } from '../game/systems/FaunaSystem';
import { FolkSystem } from '../game/systems/FolkSystem';
import { GuideSystem } from '../game/systems/GuideSystem';
import { HudReporter } from '../game/systems/HudReporter';
import { InteractionSystem } from '../game/systems/InteractionSystem';
import { LessonSystem } from '../game/systems/LessonSystem';
import { NewsFeed } from '../game/systems/NewsFeed';
import { ProgressSystem } from '../game/systems/ProgressSystem';
import { RideSystem } from '../game/systems/RideSystem';
import { SandalSystem } from '../game/systems/SandalSystem';
import type { SoundRequest } from '../game/systems/SoundDirector';
import type { Area } from '../game/world/Area';
import { disposeObject3D } from '../utils/disposeObject3D';
import { BiteStage } from './BiteStage';
import { FeelStage } from './FeelStage';
import { PastimeStage } from './PastimeStage';
import type { DebugInfo, GameScene, SceneView } from './GameScene';
import { SkyGaze } from './SkyGaze';
import { StoryStage } from './StoryStage';
import { TitleStage } from './TitleStage';

const BASE_FOV = 50;
const MIN_HORIZONTAL_FOV = 48;
/**
 * Once the player has let go of the camera, it comes round to whoever speaks: over the listener's
 * shoulder, `offset` to the side, so that the listener is not in front of the speaker.
 */
const TALK_CAMERA = { delay: 0.4, rate: 2.4, offset: 0.55 } as const;
/** On the ferry it looks ahead past the ferryman, who stands behind the player. */
const BOAT_CAMERA = 0.62;
/** At the pagoda it looks past the player's shoulder at the altar. */
const RITE_CAMERA = 0.32;
/** The compass is told every so many steps: fifteen times a second is as fast as it is read. */
const COMPASS_EVERY = 4;
/** The haze begins and ends at these shares of the distance to which the world is drawn. */
const HAZE = { from: 0.33, to: 0.915 } as const;
const DAY_HAZE = new Color(PALETTE.skyHorizon);
const DUSK_HAZE = new Color(PALETTE.duskHorizon);
/** Behind the title the player waves at whoever looks, this often, in seconds. */
const TITLE_WAVE_EVERY = 7;
/** Fixes everything the dogs do at random. */
const DOG_SEED = 4;
/** What a player who has just been caught does: nothing, for a moment. */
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
};

export interface AreaSceneOptions {
  /** Draws what the dogs know and intend into the world. */
  readonly debug?: boolean;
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
}

/**
 * The player, the camera, the dogs and the chase games in an area. Everything that differs from
 * one place to the next comes with the `Area`; this is what they all have in common.
 *
 * Order of a step: the player moves, on foot or on the bicycle, "interact" and "throw" are
 * carried out, the dogs react to where the player has got to, the games judge what the dogs did,
 * sandals fly and land, what the player found is noted, the story goes on, and the HUD is told
 * what changed. Whoever listens to somebody stands still and does nothing else, until a dog has
 * something to say about it.
 *
 * Behind the title the same world idles: the dogs and the people go about their day, the player
 * stands at the spawn and waves, and nothing is found, learned or scored.
 */
export class AreaScene implements GameScene {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(BASE_FOV, 1, 0.1, 200);
  readonly #area: Area;
  readonly #character = new PlayerCharacter();
  readonly #animator = new PlayerAnimator();
  readonly #player: PlayerController;
  readonly #cameraRig: ThirdPersonCamera;
  readonly #gaze: SkyGaze;
  readonly #dogs: DogAISystem;
  readonly #dogViews: DogPackView;
  readonly #dogOverlay: DogDebugOverlay | null;
  readonly #fauna: FaunaSystem;
  readonly #faunaView: FaunaView;
  readonly #folk: FolkSystem;
  readonly #folkView: FolkView;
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
  readonly #sandals: SandalSystem;
  readonly #bicycleView: BicycleView | null;
  readonly #sandalView: SandalView;
  readonly #story: StoryStage;
  readonly #pastimes: PastimeStage;
  readonly #title: TitleStage;
  readonly #guide: GuideSystem;
  readonly #feel: FeelStage;
  readonly #bite: BiteStage;
  readonly #onCompass: ((compass: CompassView) => void) | undefined;
  /** What is far off fades into the colour of the sky above the horizon. */
  readonly #haze = new Fog(PALETTE.skyHorizon);
  #dusk = 0;
  #compass: CompassView | null = null;
  #sinceCompass = 0;
  #view: SceneView = 'play';
  /** Seconds until the player waves again behind the title. */
  #untilWave = 1.5;
  /** The player as the dogs and as the animation see them, on foot or in the saddle. */
  readonly #presence: PlayerPresence & PlayerMotion & Visitor;
  readonly #hud: HudReporter | null;
  /** Seconds for which a player who was shaken off by a dog, or crashed, cannot go on. */
  #stumble = 0;
  /** Seconds since the player last turned the camera. */
  #sinceLook = 0;
  #time = 0;
  #previousTime = 0;

  constructor(area: Area, options: AreaSceneOptions = {}) {
    const { world, navigation } = area;
    this.#area = area;
    this.#player = new PlayerController(world, area.spawn);
    this.#cameraRig = new ThirdPersonCamera(this.camera, world);
    this.#gaze = new SkyGaze(this.#cameraRig);
    const progress = options.progress ?? new ProgressSystem();
    this.#progress = progress;
    this.#exploration = new ExplorationSystem(area.finds, progress);
    this.#lessons = new LessonSystem(progress);
    this.#news = new NewsFeed(progress);
    this.#keepsakes = new KeepsakeView(area.finds.keepsakes, (id) => progress.hasKeepsake(id));
    this.#encounters = new EncounterSystem(area.encounters, progress);
    this.#dogs = new DogAISystem(world, navigation, area.dogs, DOG_SEED, (...change) => {
      this.#encounters.onDogTransition(...change);
      this.#sandals.onDogTransition(...change);
      const [dog, from, to] = change;
      this.#feel.dogChanged(dog, from, to);
      this.#suffer(this.#bite.dogChanged(dog, to));
    });
    const player = this.#player;
    const ride = new RideSystem(world, area.bicycle, player);
    this.#ride = ride;
    const posture = (): Posture | null => {
      const { carries } = this.#pastimes.system;
      return carries === 'standing' ? null : carries;
    };
    const gesture = (): number => this.#pastimes.gesture;
    const held = (): boolean => this.#bite.holding;
    this.#presence = {
      position: player.position,
      get x() {
        return player.position.x;
      },
      get z() {
        return player.position.z;
      },
      get facing() {
        return player.facing;
      },
      get speed() {
        return player.horizontalSpeed;
      },
      get horizontalSpeed() {
        return player.horizontalSpeed;
      },
      get grounded() {
        return player.grounded;
      },
      get riding() {
        return ride.riding;
      },
      get crank() {
        return ride.bicycle?.crank ?? 0;
      },
      get steering() {
        return ride.bicycle?.steering ?? 0;
      },
      get posture() {
        return posture();
      },
      get gesture() {
        return gesture();
      },
      get held() {
        return held();
      },
      // A dog that only runs away has no part in a run, and lets the runner pass.
      isFamiliarTo: ({ id, reaction }) =>
        this.#story.system.isAtEase(id) || (reaction === 'flee' && this.#encounters.kind === 'run'),
    };
    // Its own solids join the world here: the dogs' ways were laid out without them.
    this.#fauna = new FaunaSystem(world, area.animals, (call, body) => {
      this.#feel.called(call, body);
    });
    this.#faunaView = new FaunaView(this.#fauna);
    this.#folk = new FolkSystem(world, area.folk, (spot) => {
      this.#feel.knocked(spot);
    });
    this.#folkView = new FolkView(this.#folk);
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
        // The end of the story is something to take home.
        if (event === 'dinner') this.#interactions.hand('postcard', this.#player.position);
      },
      onFound: () => {
        this.#feel.reached();
      },
    });
    this.#pastimes = new PastimeStage({
      area,
      player,
      animator: this.#animator,
      ride,
      fauna: this.#fauna,
      dogs: this.#dogs.dogs.map(({ body }) => body.position),
      progress,
      onEvent: (event, id, spot) => {
        this.#feel.pursued(event, id, spot);
      },
      onFish: (spot, fell) => {
        this.#feel.splashed(spot, fell);
      },
    });
    this.#interactions = new InteractionSystem(
      this.#dogs.dogs,
      area.notices,
      this.#encounters,
      ride,
      this.#story.system,
      ENCOUNTER_CONFIG,
      this.#pastimes.system,
    );
    this.#bicycleView = ride.bicycle ? new BicycleView(ride.bicycle) : null;
    this.#sandalView = new SandalView(this.#sandals.sandals);
    this.#character.object.rotation.order = 'YXZ';
    this.#markers = new EncounterMarkers(this.#encounters, (x, z) =>
      Math.max(world.terrainHeight(x, z), 0),
    );
    this.#posts = new RunPosts(this.#encounters);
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
          },
          options.onHud,
        )
      : null;
    this.#dogViews = new DogPackView(this.#dogs.dogs);
    this.#bite = new BiteStage({
      player,
      character: this.#character,
      animator: this.#animator,
      dogs: this.#dogViews,
      rig: this.#cameraRig,
      onFoot: () => !ride.riding && !this.#pastimes.carrying,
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
      },
      { onSound: options.onSound, calm: options.calm },
    );
    this.#dogOverlay = options.debug
      ? new DogDebugOverlay(navigation.graph, this.#dogs.dogs)
      : null;

    this.scene.fog = this.#haze;
    this.setQuality(QUALITY_PRESETS.high);
    this.scene.add(
      area.object,
      this.#character.object,
      this.#dogViews.object,
      this.#faunaView.object,
      this.#folkView.object,
      this.#markers.object,
      this.#posts.object,
      this.#keepsakes.object,
      this.#sandalView.object,
      this.#story.object,
      this.#pastimes.object,
      this.#title.object,
      this.#feel.object,
      this.#bite.object,
    );
    if (this.#bicycleView) this.scene.add(this.#bicycleView.object);
    if (this.#dogOverlay) this.scene.add(this.#dogOverlay.object);
    this.respawnPlayer();
    this.interpolate(1);
    this.#hud?.report();
  }

  update(dt: number, actions: PlayerActions): void {
    this.#previousTime = this.#time;
    this.#time += dt;
    if (this.#view === 'title') {
      this.#idle(dt);
      return;
    }

    this.#cameraRig.look(actions.lookX, actions.lookY);
    this.#sinceLook = actions.lookX !== 0 || actions.lookY !== 0 ? 0 : this.#sinceLook + dt;
    // Held by a dog, or shaken: nothing they press counts. Looking around and resetting still work.
    const stumbling = this.#stumble > 0 || this.#bite.holding;
    this.#stumble = Math.max(this.#stumble - dt, 0);
    // Listening: "interact" and "skip" belong to the talk, and the player stands where they are.
    const listening = this.#story.listen(actions);
    const input = stumbling || listening ? NO_INPUT : actions;
    if (listening && this.#sinceLook >= TALK_CAMERA.delay) {
      const over = this.#player.facing + TALK_CAMERA.offset;
      this.#cameraRig.swingTowards(over, TALK_CAMERA.rate * dt);
    } else if (this.#sinceLook >= TALK_CAMERA.delay) {
      this.#gaze.step(dt, this.#player.position, this.#pastimes.flying);
    }
    const gotOff = this.#pastimes.carrying ? this.#goAlong(dt) : this.#move(dt, input);
    this.#bite.step(dt, this.#sinceLook);
    this.#pastimes.step(dt, input, this.#cameraRig.yaw);
    this.#interactions.update(dt, this.#player.position);
    // Whoever gets off in this step does not get straight back on with the same breath.
    if (input.interactPressed && !gotOff) this.#interact();
    if (input.throwPressed) this.#throw();
    this.#animator.step(dt, this.#presence);

    if (this.#area.world.isOutOfBounds(this.#player.position)) {
      this.respawnPlayer();
    } else if (actions.resetPressed && this.#player.tryReset()) {
      this.#leavePlay();
      this.#snapCamera();
    } else {
      this.#cameraRig.follow(dt, this.#player.position);
    }

    // Dogs react to where the player has got to in this step.
    this.#dogs.update(dt, this.#presence);
    this.#fauna.update(dt, this.#presence);
    this.#folk.update(dt, this.#presence);
    this.#encounters.update(dt, this.#player.position);
    this.#sandals.update(dt, this.#player.position);
    this.#exploration.update(this.#player.position);
    // Nobody is kept talking while a dog is after them. What was being said can be heard again.
    if (this.#encounters.kind !== 'none') this.#story.system.abort();
    // And nobody goes on fishing.
    if (this.#encounters.kind === 'escape' || this.#encounters.kind === 'run')
      this.#pastimes.system.leave();
    this.#story.step(dt, this.#player.position);
    this.#feel.step(dt);
    // The outcome of a game has the same place on the screen, and comes first.
    this.#news.update(dt, this.#encounters.result !== null);
    this.#dogViews.step(dt);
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
    const { bicycle } = this.#ride;
    // In the saddle the rider leans into a turn with the bicycle, and climbs and falls with it.
    const [pitch, lean] = bicycle?.ridden ? [bicycle.pitch, bicycle.lean] : [0, 0];
    object.rotation.set(pitch, this.#player.facingAt(alpha), lean, 'YXZ');
    object.visible = title || this.#cameraRig.hasRoomForTarget;
    this.#character.wear(this.#progress.outfit);
    this.#character.setSandals(this.#sandals.worn);
    this.#character.applyPose(this.#animator.pose);
    this.#bicycleView?.update(alpha, time, this.#ride.sinceBell);
    this.#sandalView.update(alpha, time, this.#progress.outfit);
    this.#dogViews.interpolate(alpha);
    this.#bite.update(time);
    const facing = title ? this.#title.yawAt(time) : this.#cameraRig.yaw;
    this.#markers.update(time, alpha, facing);
    this.#posts.update(time);
    this.#keepsakes.update(time);
    this.#pastimes.update(alpha, time);
    this.#story.interpolate(alpha, time, facing);
    this.#story.send('ong-lai', this.#pastimes.ferryman(alpha));
    this.#feel.update();
    this.#dogOverlay?.update(alpha);
    if (title) this.#title.interpolate(alpha, time);
    else this.#cameraRig.apply(alpha);
    this.#area.cull(this.camera);
    this.#dogViews.cull(this.camera);
    this.#faunaView.update(alpha, time, this.camera);
    this.#folkView.update(alpha, this.camera);
    this.#keepsakes.cull(this.camera);
    this.#bicycleView?.cull(this.camera);
    this.#story.cull(this.camera);
    this.#pastimes.cull(alpha, time, this.camera);
    this.#shine(this.#story.system.dusk);
  }

  /** The light of the day, or of the evening on which the story ends. */
  #shine(dusk: number): void {
    if (dusk === this.#dusk) return;
    this.#dusk = dusk;
    this.#area.setDusk(dusk);
    this.#haze.color.lerpColors(DAY_HAZE, DUSK_HAZE, dusk);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.fov = fitVerticalFov(aspect, BASE_FOV, MIN_HORIZONTAL_FOV);
    this.camera.updateProjectionMatrix();
    this.#feel.setBaseFov(this.camera.fov);
  }

  respawnPlayer(): void {
    this.#player.respawn();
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
    this.#untilWave = 1.5;
  }

  setQuality(quality: QualityPreset): void {
    this.#area.setQuality(quality);
    this.#haze.near = quality.viewDistance * HAZE.from;
    this.#haze.far = quality.viewDistance * HAZE.to;
    this.#dogViews.setOutlineDistance(quality.outlineDistance);
    this.#keepsakes.setOutlineDistance(quality.outlineDistance);
    this.#story.setOutlineDistance(quality.outlineDistance);
    this.#pastimes.setOutlineDistance(quality.outlineDistance);
    this.#folkView.setOutlineDistance(quality.outlineDistance);
  }

  restart(): void {
    this.respawnPlayer();
    this.#encounters.restart();
    this.#lessons.reset();
    this.#bite.mend();
    this.#story.system.restart();
    this.#news.clear();
    this.#hud?.report();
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
      startled: this.#animator.startled,
      held: this.#bite.holding,
      torn: this.#bite.torn,
      cameraYaw: this.#cameraRig.yaw,
      cameraPitch: this.#cameraRig.pitch,
      cameraDistance: this.#cameraRig.distance,
    };
    this.#dogs.describe(info);
    this.#fauna.describe(info);
    this.#folk.describe(info);
    this.#encounters.describe(info);
    this.#interactions.describe(info);
    this.#ride.describe(info);
    this.#pastimes.describe(info);
    this.#sandals.describe(info);
    this.#story.system.describe(info);
    this.#feel.describe(info);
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
    this.#bicycleView?.dispose();
    this.#sandalView.dispose();
    this.#story.dispose();
    this.#pastimes.dispose();
    this.#bite.dispose();
    this.#title.dispose();
    this.#dogOverlay?.dispose();
    disposeObject3D(this.scene);
    this.scene.clear();
  }

  /** Tells the compass where the camera looks and where the mission leads, if that changed. */
  #reportCompass(): void {
    this.#sinceCompass = 0;
    if (!this.#onCompass) return;
    const compass = this.#guide.view(this.#cameraRig.yaw, this.#player.position);
    if (compass === this.#compass) return;
    this.#compass = compass;
    this.#onCompass(compass);
  }

  /**
   * One step behind the title: the dogs and the people go about their day and the player stands
   * and waves. Nothing is found, learned, scored or told to the HUD.
   */
  #idle(dt: number): void {
    this.#player.step(dt, NO_INPUT, 0);
    this.#untilWave -= dt;
    if (this.#untilWave <= 0) {
      this.#untilWave = TITLE_WAVE_EVERY;
      this.#animator.startWave();
    }
    this.#animator.step(dt, this.#presence);
    this.#dogs.update(dt, this.#presence);
    this.#fauna.update(dt, this.#presence);
    this.#folk.update(dt, this.#presence);
    this.#pastimes.idle(dt);
    this.#dogViews.step(dt);
    this.#story.step(dt, this.#player.position);
    this.#title.step(dt);
  }

  /**
   * The player moves for one step: on the bicycle if they sit on one, else on their feet.
   * Returns whether they got off the bicycle in it.
   */
  #move(dt: number, input: PlayerActions): boolean {
    const ride = this.#ride;
    const yaw = this.#cameraRig.yaw;
    if (!ride.riding) {
      ride.update(dt, input, yaw);
      this.#player.step(dt, input, yaw);
      if (input !== NO_INPUT) this.#lessons.update(dt, input, this.#player);
      return false;
    }
    // Nobody jumps a bicycle like this one: the jump button is how one gets off it.
    if (input.jumpPressed) {
      ride.dismount();
      return true;
    }
    if (ride.update(dt, input, yaw)) {
      this.#startle(BICYCLE_CONFIG.crashStumble);
      this.#feel.crashed();
    }
    this.#lessons.ride(ride.distance);
    // Left alone, the camera comes round behind the rider, so that steering stays steering.
    const { cameraDelay, cameraRate } = BICYCLE_CONFIG;
    const bicycle = ride.bicycle;
    if (bicycle && bicycle.speed > 1 && this.#sinceLook >= cameraDelay)
      this.#cameraRig.swingTowards(bicycle.facing, cameraRate * dt);
    return false;
  }

  /** One step of a player who is taken along by something: a boat, or a buffalo. */
  #goAlong(dt: number): false {
    this.#ride.update(dt, NO_INPUT, this.#cameraRig.yaw);
    this.#player.wait(dt);
    // Left alone, the camera looks where the boat goes, or at the altar one bows to.
    const { course, devotion } = this.#pastimes;
    if (this.#sinceLook < BICYCLE_CONFIG.cameraDelay) return false;
    if (course !== null)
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
    } else if (done === 'talk') {
      // Whoever speaks to somebody turns to them, with a wave.
      const yaw = target === null ? null : this.#story.talkTo(target, this.#player.position);
      if (yaw === null) return;
      this.#encounters.leaveDog();
      this.#player.face(yaw);
      this.#animator.startWave();
    } else if (done === 'mount') {
      this.#ride.mount();
    } else if (done === 'run') {
      this.#feel.reached();
      if (!run?.bicycle) return;
      this.#ride.lend(run.bicycle);
      this.#snapCamera();
    } else if (this.#ride.riding) {
      if (this.#ride.ring()) {
        this.#feel.rang();
        this.#encounters.rang(this.#player.position);
        this.#folk.ring();
      }
      if (done === 'ring') this.#lessons.did('ring');
    } else if (done === null || done === 'tease') {
      // Teasing a dog is done by waving at it; with nobody to tease, people wave back.
      this.#animator.startWave();
      if (done === null) this.#folk.hail(this.#player.position.x, this.#player.position.z);
    }
  }

  /** Throws a sandal, if there is one left: where a dog is, else where the camera looks. */
  #throw(): void {
    // The hands are full, but there may be something else for them to do.
    if (this.#pastimes.system.active) {
      this.#pastimes.interactOther();
      return;
    }
    const yaw = this.#sandals.throw(this.#player.position, this.#cameraRig.yaw);
    if (yaw === null) return;
    if (!this.#ride.riding) this.#player.face(yaw);
    this.#animator.startThrow();
    this.#lessons.did('throw');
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
    this.#ride.reset();
    this.#sandals.reset();
    this.#story.system.abort();
    this.#feel.reset();
    this.#bite.release();
    this.#stumble = 0;
    this.#animator.cancelStartle();
  }

  /** A dog has the player by the shorts, or a part of the shorts only. */
  #suffer(plight: 'caught' | 'torn' | null): void {
    if (plight === 'torn') this.#startle(ENCOUNTER_CONFIG.stumbleDuration);
    if (plight !== 'caught') return;
    this.#ride.halt();
    // Whoever sat down with a dog still after them does not go on sitting.
    this.#pastimes.system.leave();
    this.#story.system.abort();
    this.#player.cancelBufferedJump();
  }

  #snapCamera(): void {
    this.#cameraRig.snapTo(this.#player.position, this.#player.facing);
  }
}
