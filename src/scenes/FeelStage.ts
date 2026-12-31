import { Group, MathUtils, type PerspectiveCamera } from 'three';
import { FEAST_BEAT, FEAST_MUSIC } from '../data/feast';
import { CAMERA_CONFIG } from '../data/cameraConfig';
import type { DayTurn } from '../data/day';
import type { PastimeId } from '../data/pastimes';
import { PLAYER_CONFIG } from '../data/playerConfig';
import { SPEAKER_VOICES, type StoryEvent } from '../data/story';
import { COCK_CROW } from '../data/evening';
import type { ThirdPersonCamera } from '../game/camera/ThirdPersonCamera';
import type { Dog } from '../game/entities/Dog/Dog';
import type { DogState } from '../game/entities/Dog/DogState';
import {
  BARN_CALLS,
  CALLS,
  CHANT,
  FEAST_TUNE,
  isBarnCall,
  RAIN,
  SCHOOL_VOICES,
  THUNDER,
} from '../game/audio/recordings';
import type { SoundCue } from '../game/audio/soundCues';
import { DustPuffs } from '../game/entities/Effects/DustPuffs';
import type { AnimalBody, AnimalCall } from '../game/entities/Fauna/AnimalBody';
import type { Folk } from '../game/entities/Folk/Folk';
import type { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import type { SandalState } from '../game/entities/Sandals/Sandal';
import type { Spot } from '../game/navigation/Spot';
import type { Beat } from '../game/pastimes/tet/drumTune';
import type { PastimeEvent } from '../game/pastimes/Pastime';
import type { School } from '../game/school/School';
import type { EncounterSystem } from '../game/systems/EncounterSystem';
import type { RideSystem } from '../game/systems/RideSystem';
import type { SandalSystem } from '../game/systems/SandalSystem';
import type { Clap } from '../game/systems/Storm';
import { SoundDirector, type SoundChoice, type SoundRequest } from '../game/systems/SoundDirector';
import type { StorySystem } from '../game/systems/StorySystem';
import type { Surf } from '../game/world/Area';
import type { Surface } from '../game/world/createGround';
import { createRandom } from '../utils/createRandom';
import { SchoolSounds } from './SchoolSounds';
import { SwimStage } from './SwimStage';
import { yardNoises } from './stock/yardSounds';

/** What of a scene the feel of it is made from. */
export interface FeelSources {
  readonly surfaceAt: (x: number, z: number) => Surface;
  /** Height of the bare land at a spot. */
  readonly landAt: (x: number, z: number) => number;
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  readonly rig: ThirdPersonCamera;
  readonly lens: PerspectiveCamera;
  readonly dogs: readonly Dog[];
  readonly ride: RideSystem;
  readonly sandals: SandalSystem;
  readonly story: StorySystem;
  readonly encounters: EncounterSystem;
  /** Whether the player is at a rite of the pagoda: burning incense, praying, offering. */
  readonly devoted: () => boolean;
  /** Where the band plays at the feast; null where there is none. */
  readonly band: Spot | null;
  /** The village school; null where there is none. */
  readonly school: School | null;
  /** Whether everybody is in bed, and nobody plays music. */
  readonly hushed: () => boolean;
  /** The sea; null where there is none. */
  readonly surf: Surf | null;
  /** Children who splash about in it. */
  readonly splashing: readonly Folk[];
  /** The clock of the scene, which whoever dances goes by. */
  readonly now: () => number;
  /** Whether the player sits behind a friend, and has their feet off the ground. */
  readonly carried: () => boolean;
  /** The lens of a camera that the player looks into; null while there is none. */
  readonly lensOf: () => Spot | null;
}

export interface FeelOptions {
  /** Told every sound of the play; without it the play is silent. */
  readonly onSound?: ((sound: SoundRequest) => void) | undefined;
  /** No jolts and no widening view, for whoever asked their device for less motion. */
  readonly calm?: boolean | undefined;
}

/** Fixes the chance in what is heard and in how dust scatters. */
const FEEL_SEED = 8;
/** Times in seconds, distances in meters. */
const FEEL = {
  /** A step is heard above this speed; below it somebody is only shuffling into place. */
  stepSpeed: 0.8,
  /** Steps heard in a second: so many standing start, and so many more per meter a second. */
  stepRate: [2.2, 0.55],
  /** A rolling bicycle clicks: so often standing start, and so much more per meter a second. */
  clickRate: [3, 0.8],
  /** Standing higher than this is standing on something built: planks, a platform. */
  builtHeight: 0.15,
  /** Shorter hops than this land without a thud. */
  airTime: 0.22,
  /** Running feet and paws raise dust on bare earth from this share of a sprint on. */
  dustEffort: 0.85,
  /** How far away a dog's paws and breath are still heard. */
  pawsReach: 14,
  /** Barks while a dog warns, and while it chases: the wait between two, and its chance. */
  warnBark: [0.5, 0.25],
  chaseBark: [0.7, 0.4],
  /** A dog that has the player by the shorts growls this often, and the cloth creaks. */
  tugGrowl: 0.62,
  creak: 0.29,
  scramble: 0.16,
  /** A dog that has run pants for this long. */
  pantTime: 5,
  /** The monk's chanting: how loud it is to somebody who prays, and to whoever only walks by. */
  chant: { praying: 1, passing: 0.6, every: 0.1, swell: 0.8 },
  /** A monk who has not knocked for this long has stopped, or is out of reach. */
  chantPause: 1.5,
  /** Somebody who snores is heard through the door, and no farther. */
  snore: { near: 2, far: 9 },
  /** The drum of the lion troupe is heard all over the hamlet, and fireworks in all the village. */
  parade: { near: 9, far: 62 },
  fireworks: { near: 70, far: 260 },
  /** A class that is let out is heard at the gate, and across the road. */
  hooray: { near: 6, far: 48 },
  /** Thunder is as loud everywhere; only its side is told from where it comes. */
  thunder: {
    reach: { near: 1000, far: 4000 },
    gain: { near: 1, mid: 0.8, far: 0.62 },
    jolt: 0.55,
  },
  /** The band at the feast is heard all the way to the landing; close by it is as loud as it gets. */
  band: { every: 0.1, reach: { near: 7, far: 110 } },
  /** A wave is heard across the dune; every other one is a little higher or lower. */
  surf: { reach: { near: 9, far: 75 }, gain: 0.8, vary: 0.24 },
  /** How much wider the view gets at a full sprint or on the bicycle, in degrees. */
  rushFov: 4,
} as const;
/** How long the tune of the feast is before it begins again, in seconds. */
const FEAST_LENGTH = (FEAST_MUSIC.bars * 4) / FEAST_BEAT;
/** What the player has to say about it: which cry, and how long after the teeth close. */
const CRIES = [
  ['ow-1', 0.08],
  ['ow-3', 0.72],
  ['ow-4', 1.16],
] as const;
/** And once the cloth has given. */
const LAST_CRY = ['ow-2', 0.16] as const;
const STEPS = {
  stone: 'step-stone',
  earth: 'step-earth',
  grass: 'step-grass',
  wood: 'step-wood',
  water: 'step-water',
  sand: 'step-sand',
} as const;

/**
 * The feel of the play: what is heard of it, the dust it raises, the small jolt of the camera
 * when something goes wrong, the view that widens with speed, and the player's head turning to
 * whatever matters. It reads the simulation after each step and changes nothing in it.
 */
export class FeelStage {
  /** Dust and drops, to be put into the scene. */
  readonly object = new Group();
  readonly #sources: FeelSources;
  readonly #sounds: SoundDirector;
  readonly #dust: DustPuffs;
  /** Null where there is no sea. */
  readonly #swim: SwimStage | null;
  readonly #school: SchoolSounds | null;
  readonly #calm: boolean;
  /** Per dog: seconds in its state, and until it barks again. */
  readonly #since = new Map<string, number>();
  readonly #untilBark = new Map<string, number>();
  readonly #random = createRandom(FEEL_SEED);
  /** Steps taken, as the ear counts them; the whole part is the last one heard. */
  #pace = 0;
  #steps = 0;
  /** The same for the notches of the bicycle's freewheel. */
  #spin = 0;
  #clicks = 0;
  #wasGrounded = true;
  #airTime = 0;
  #lastY = 0;
  #sandalStates: SandalState[] = [];
  #line: object | null = null;
  /** Where a monk chants, for how much longer unless he knocks again, and how loud he is. */
  #chanter: Spot | null = null;
  #chanting = 0;
  /** Waves that have broken so far. */
  #waves = 0;
  #devotion: number = FEEL.chant.passing;
  #rush = 0;
  #baseFov = 50;
  readonly #near: number;
  /** How far the view has widened for the rooms of a house, 0 to 1. */
  #room = 0;

  constructor(sources: FeelSources, options: FeelOptions = {}) {
    this.#sources = sources;
    this.#calm = options.calm ?? false;
    const sink = options.onSound;
    this.#sounds = new SoundDirector((sound) => sink?.(sound), this.#random);
    this.#dust = new DustPuffs(this.#random);
    this.#lastY = sources.player.position.y;
    this.#near = sources.lens.near;
    this.object.name = 'feel';
    this.object.add(this.#dust.object);
    const { surf, player, animator, now, splashing, ride, carried, school } = sources;
    this.#school = school && new SchoolSounds(school, this.#sounds);
    const seated = (): boolean => ride.riding || carried();
    const swimmers = { surf, player, animator, now, splashing, seated };
    this.#swim = surf
      ? new SwimStage({ ...swimmers, surf }, this.#sounds, createRandom(FEEL_SEED + 1))
      : null;
    if (this.#swim) this.object.add(this.#swim.object);
  }

  /** The view as it is when nobody hurries; the scene sets it for the shape of the screen. */
  setBaseFov(fov: number): void {
    this.#baseFov = fov;
  }

  /** One simulation step, after everything has moved. */
  step(dt: number): void {
    const { rig, player } = this.#sources;
    // Sides are told from where the camera is: behind the player, by the length of its arm,
    // worked out from the simulation, so that what is heard does not depend on what was last
    // drawn. Distances are told from the player: what is at their heels is as loud as it gets.
    const arm = rig.distance * Math.cos(rig.pitch);
    this.#sounds.listen(
      player.position.x + Math.sin(rig.yaw) * arm,
      player.position.z + Math.cos(rig.yaw) * arm,
      rig.yaw,
      player.position.x,
      player.position.z,
    );
    this.#sounds.step(dt);
    this.#dust.step(dt);
    this.#hearPlayer(dt);
    this.#swim?.step(dt);
    this.#hearDogs(dt);
    this.#hearSandals();
    this.#hearTalk();
    this.#hearChant(dt);
    this.#hearBand();
    this.#hearSurf();
    this.#school?.step();
    this.#turnHead();
    this.#widenView(dt);
  }

  /** A dog has changed its mind: most changes have a sound of their own. */
  dogChanged(dog: Dog, _from: DogState, to: DogState): void {
    const { id } = dog.profile;
    const spot = dog.body.position;
    this.#since.set(id, 0);
    switch (to) {
      case 'NOTICE_PLAYER':
      case 'LISTEN':
        if (dog.profile.reaction === 'chase')
          this.#sounds.at('growl', spot, {
            key: `growl:${id}`,
            every: 3,
            rate: dog.profile.voice.pitch,
          });
        break;
      case 'BARK_REACT':
      case 'CHASE_PLAYER':
      case 'SEE_OFF':
        this.#sounds.bark(dog.profile, spot);
        this.#untilBark.set(id, this.#wait(to === 'BARK_REACT' ? FEEL.warnBark : FEEL.chaseBark));
        break;
      case 'TUG':
        if (!this.#calm && !dog.mirrored) this.#sources.rig.jolt(0.6);
        break;
      case 'FLEE_PLAYER':
        this.#sounds.at('yip', spot, {
          gain: dog.profile.voice.loudness,
          rate: dog.profile.voice.pitch,
        });
        break;
      case 'SEARCH':
      case 'EAT':
        this.#sounds.at('sniff', spot, { key: `sniff:${id}`, every: 0.8 });
        break;
      case 'COOLDOWN':
        if (dog.brain.hasTrophy) this.#rip(dog);
        break;
      case 'IDLE':
      case 'WANDER':
      case 'INSPECT_SANDAL':
      case 'RETURN_HOME':
      case 'BEG':
        // What these sound like, if anything, is heard while they last.
        break;
    }
  }

  /** An animal makes itself heard. Several at once are a flock, not a wall of noise. */
  called(call: AnimalCall, { x, z, scale, voice }: AnimalBody): void {
    const vary = this.#sounds.vary(0.16);
    if (isBarnCall(call)) {
      const takes = BARN_CALLS[call];
      const take = takes[Math.floor(vary * 1000) % takes.length] ?? takes[0];
      this.#sounds.at(take, { x, z }, { key: call, every: 0.25, rate: vary * voice });
      return;
    }
    if (call === 'meow' || call === 'low') {
      const takes = CALLS[call];
      // A calf has a higher voice than a cow, and a kitten than a cat.
      const take = takes[Math.floor(vary * 1000) % takes.length] ?? takes[0];
      this.#sounds.at(take, { x, z }, { key: call, every: 0.12, rate: vary / scale });
      return;
    }
    if (call === 'crow') {
      // Everybody knows the cock of their neighbour by his voice: the larger, the deeper.
      const take = CALLS.crow[Math.floor(scale * 1000) % CALLS.crow.length] ?? CALLS.crow[0];
      this.#sounds.at(take, { x, z }, { rate: 1.3 / scale, reach: COCK_CROW.reach });
      return;
    }
    const rate = (call === 'quack' || call === 'moo' ? 1 / scale : 1) * vary * voice;
    this.#sounds.at(call, { x, z }, { key: call, every: 0.12, rate });
  }

  /** A fish leaves the water with a plop, and falls back in with a small splash. */
  splashed(spot: Spot, fell: boolean): void {
    this.#sounds.at('plop', spot, { gain: fell ? 0.8 : 0.45, rate: this.#sounds.vary(0.2) });
  }

  /** Somebody who hides at the market blows their clay whistle. */
  tooted(spot: Spot): void {
    this.#sounds.at('toot', spot, { rate: this.#sounds.vary(0.16) });
  }

  /** Bà Tám has seen somebody among her vegetables. */
  alarmed(spot: Spot): void {
    this.#sounds.at('alert', spot, { rate: this.#sounds.vary(0.06) });
  }

  /** The drum of the lion troupe, its rim, and the cymbals: all the road hears them. */
  drummed(what: Beat, spot: Spot, loud = 1): void {
    const rate = this.#sounds.vary(0.04);
    switch (what) {
      case 'drum':
        this.#sounds.at('lion-drum', spot, { gain: 0.8 * loud, rate, reach: FEEL.parade });
        break;
      case 'rim':
        this.#sounds.at('step-wood', spot, {
          gain: 0.8 * loud,
          rate: rate * 1.7,
          reach: FEEL.parade,
        });
        break;
      case 'cymbals':
        this.#sounds.at('cymbals', spot, { gain: 0.6 * loud, rate, reach: FEEL.parade });
        break;
    }
  }

  /** A firework bursts high over the fields, and crackles. */
  burst(spot: Spot): void {
    const rate = this.#sounds.vary(0.25);
    this.#sounds.at('firework', spot, { rate, reach: FEEL.fireworks });
    this.#sounds.at('crackle', spot, { rate, reach: FEEL.fireworks });
  }

  /** Oars that dip in as a boat goes by. */
  rowed(spot: Spot): void {
    this.#sounds.at('oar', spot, { gain: 0.45, rate: this.#sounds.vary(0.2) });
  }

  /** The wooden fish at the pagoda: one beat of it, from where the monk sits, who chants to it. */
  knocked(spot: Spot): void {
    this.#chanter = spot;
    this.#chanting = FEEL.chantPause;
    this.#sounds.at('woodfish', spot, { gain: 0.7, key: 'woodfish', every: 0.3 });
  }

  /** Somebody who sleeps breathes in: only heard right in front of their door. */
  snored(spot: Spot): void {
    this.#sounds.at('snore', spot, { gain: 0.8, reach: FEEL.snore, rate: this.#sounds.vary(0.12) });
  }

  /** What is heard of a pastime: where the player is, or from the spot where it happens. */
  pursued(event: PastimeEvent, id: PastimeId, spot: Spot | null = null): void {
    const rate = this.#sounds.vary(0.1);
    const play = (cue: SoundCue, choice?: SoundChoice): void => {
      if (spot) this.#sounds.at(cue, spot, choice);
      else this.#sounds.near(cue, choice);
    };
    const noises = yardNoises(event, id);
    if (noises) {
      for (const { cue, gain = 1, rate: own = 1 } of noises) play(cue, { gain, rate: rate * own });
      return;
    }
    switch (event) {
      case 'cast-off':
      case 'moored':
        play('oar');
        break;
      case 'stroke':
        play('oar', { gain: 0.75, rate });
        break;
      // An arm goes up, and the ball is all that answers.
      case 'hail':
      case 'callBall':
        break;
      case 'paddle':
        this.#sounds.near('oar', { gain: 0.6, rate: rate * 1.2 });
        this.#sounds.near('splash', { gain: 0.35, rate });
        break;
      case 'bail':
      case 'catch':
      case 'bite':
        this.#sounds.near('splash', { rate });
        if (event === 'catch') this.#sounds.near('pickup');
        break;
      case 'cast':
      case 'launch':
        this.#sounds.near('whoosh', { gain: 0.7, rate });
        break;
      case 'plop':
      case 'nibble':
      case 'miss':
        this.#sounds.near('plop', { gain: event === 'nibble' ? 0.5 : 1, rate });
        break;
      case 'tug':
      case 'landed':
        this.#sounds.near('flutter', { rate });
        break;
      case 'reel':
        this.#sounds.near('flutter', { gain: 0.45, rate: rate * 1.25 });
        break;
      case 'beat':
        // The school's drum is heard all over the hamlet.
        play('drum', spot ? { reach: FEEL.parade } : undefined);
        break;
      case 'yip':
        this.#sounds.near('yip', { gain: 0.5, rate: rate * 1.3 });
        break;
      case 'adopt':
        this.#sounds.near('yip', { gain: 0.6, rate: rate * 1.3 });
        this.#sounds.near('chime');
        break;
      case 'feed':
        this.#sounds.near('clink', { rate });
        this.#sounds.near('munch', { rate: rate * 1.2 });
        break;
      case 'pet':
        this.#sounds.near('yip', { gain: 0.3, rate: rate * 1.45 });
        break;
      case 'command':
        this.#sounds.near('blip', { rate: rate * 1.2 });
        break;
      case 'plant':
        this.#sounds.near('step-water', { rate });
        break;
      case 'scoop':
        play('step-stone', { gain: 0.45, rate: rate * 1.3 });
        break;
      case 'stone':
        play('clink', { gain: 0.32, rate: rate * 0.8 });
        break;
      case 'gather':
        play('step-stone', { gain: 0.6, rate: rate * 1.1 });
        play('pickup', { gain: 0.45 });
        break;
      case 'sow':
        this.#sounds.near('pluck', { gain: 0.6, rate: rate * 0.8 });
        break;
      case 'water':
      case 'pour':
        this.#sounds.near('splash', { gain: 0.4, rate: rate * 1.3 });
        break;
      case 'dig':
        this.#sounds.near('step-grass', { rate: rate * 0.7 });
        break;
      case 'weed':
        this.#sounds.near('step-water', { gain: 0.6, rate });
        break;
      case 'reap':
        this.#sounds.near('rustle', { rate: rate * 1.2 });
        break;
      case 'forgiven':
        this.#sounds.near('chime', { gain: 0.6 });
        break;
      case 'taunt':
        this.#sounds.near('flutter', { rate });
        break;
      case 'charge':
        play('moo', { rate: rate * 1.15 });
        break;
      case 'toss':
        this.#sounds.near('slap', { rate: rate * 0.7 });
        this.#sounds.near('whoosh', { rate });
        if (!this.#calm) this.#sources.rig.jolt(1);
        break;
      case 'broom':
        this.#sounds.near('broom', { rate });
        break;
      case 'pick':
      case 'give':
        this.#sounds.near('pickup', { gain: 0.7, rate });
        break;
      case 'purr':
        this.#sounds.near('meow-2', { gain: 0.6, rate: rate * 1.1 });
        break;
      case 'strew':
        this.#sounds.near('rustle', { gain: 0.7, rate: rate * 1.4 });
        break;
      case 'greet':
        this.#sounds.near('blip', { gain: 0.7, rate });
        break;
      case 'harvest':
        this.#sounds.near('pluck', { rate });
        this.#sounds.near('pickup', { gain: 0.6 });
        break;
      case 'perch':
        this.#sounds.near('moo', { gain: 0.6, rate });
        break;
      case 'tune':
        this.#sounds.near('flute');
        break;
      case 'done':
        // The planted plot, the last beat of the drum, the last dish and the visit to the pagoda
        // are cheered; the rest cheers itself, or is paid for.
        if (
          id === 'planting' ||
          id === 'drum' ||
          id === 'kite' ||
          id === 'feast' ||
          id === 'gift' ||
          id === 'worship' ||
          id === 'puppy' ||
          id === 'wish' ||
          id === 'cake' ||
          id === 'lantern'
        )
          this.#sounds.near('chime');
        break;
      case 'take':
        this.#sounds.near('pickup', { rate });
        break;
      case 'coins':
        this.#sounds.near('coins');
        break;
      case 'pluck':
        this.#sounds.near('pluck', { rate });
        break;
      case 'ask':
        this.#sounds.near('blip', { rate });
        break;
      case 'serve':
        this.#sounds.near('clink', { rate });
        break;
      case 'eat':
        this.#sounds.near('munch', { rate });
        break;
      case 'light':
        this.#sounds.near('match');
        break;
      case 'shake':
        this.#sounds.near('whoosh', { gain: 0.3, rate });
        break;
      case 'bow':
        this.#sounds.near('temple-bell');
        break;
      case 'burn':
      case 'offer':
        if (id === 'gift') this.#sounds.near('step-wood', { gain: 0.8 });
        else this.#sounds.near('temple-bell', { gain: 0.6, rate: 1.3 });
        break;
      case 'raise':
      case 'wake':
        break;
      case 'lie':
        this.#sounds.near('step-wood', { gain: 0.5, rate: 0.8 });
        break;
      case 'dress':
        this.#sounds.near('flutter', { rate });
        break;
      case 'whistle':
        play('whistle');
        break;
      case 'kick':
        play('ball-kick', { rate });
        break;
      case 'swing':
        play('whoosh', { gain: 0.35, rate });
        break;
      case 'touch':
        play('ball-tap', { rate });
        break;
      case 'post':
        play('ball-post', { rate });
        break;
      case 'save':
        play('slap', { rate });
        break;
      case 'goal':
        play('win');
        break;
      case 'conceded':
        play('lose');
        break;
      case 'won':
        play('chime');
        if (id === 'heist') play(SCHOOL_VOICES.cheer, { gain: 0.8, reach: FEEL.hooray });
        break;
      case 'lost':
        if (id === 'hide' || id === 'raid' || id === 'tug' || id === 'heist')
          play('lose', { gain: 0.7 });
        break;
      case 'disguise':
        this.#sounds.near('flutter', { rate: rate * 1.15 });
        break;
      case 'toot':
        this.#sounds.near('toot', { rate });
        break;
      case 'point':
        this.#sounds.near('whoosh', { gain: 0.4, rate: rate * 1.3 });
        break;
      case 'mistaken':
        play('blip', { rate: rate * 0.6 });
        break;
      case 'spotted':
        this.#sounds.near('chime', { gain: 0.7 });
        break;
      case 'caught':
        this.#sounds.near('lose');
        break;
      case 'begin':
        play('whistle', { gain: 0.7 });
        break;
      case 'dangle':
        this.#sounds.near('whoosh', { gain: 0.25, rate: rate * 1.4 });
        break;
      case 'whistleOut':
        this.#sounds.near('finger-whistle', { rate });
        break;
      case 'snatch':
        this.#sounds.near('pluck', { rate: rate * 0.85 });
        break;
      case 'unload':
        this.#sounds.near('pickup', { rate });
        // Sandals are heard as they land, whoever has brought them.
        if (id !== 'heist') this.#sounds.near('step-grass', { gain: 0.8, rate: rate * 0.8 });
        break;
      case 'nab':
        this.#sounds.near('chime', { gain: 0.7 });
        break;
      case 'chant':
        // Hò, dô: on the rim of the drum. At bài chòi it is two slats of wood, under a verse.
        play('step-wood', id === 'choi' ? { gain: 0.4, rate: 2.1 } : { gain: 0.9, rate: 1.5 });
        break;
      case 'tap':
        play('lion-drum', { gain: 0.32, rate: 1.12 });
        break;
      case 'strike':
        play('woodfish', { rate });
        break;
      case 'rung':
        this.#sounds.near('step-wood', { gain: 0.6, rate });
        break;
      case 'thump':
        play('drum');
        break;
      case 'heave':
        this.#sounds.near('whoosh', { gain: 0.45, rate: rate * 0.8 });
        break;
      case 'topple':
        this.#sounds.near('slap', { rate: rate * 0.7 });
        this.#sounds.near('lose', { gain: 0.6 });
        break;
      case 'fold':
        this.#sounds.near('flutter', { gain: 0.6, rate: rate * 0.9 });
        break;
      case 'boil':
        this.#sounds.near('splash', { gain: 0.8, rate: rate * 0.85 });
        break;
      case 'cheer':
        play(SCHOOL_VOICES.cheer, { reach: FEEL.hooray });
        break;
      case 'gate':
        this.#sounds.near('pickup', { gain: 0.55, rate: 1.15 });
        break;
      case 'ribbon':
        this.#sounds.near('flutter', { rate: rate * 1.2 });
        this.#sounds.near('win', { gain: 0.8 });
        break;
      case 'applaud':
        play(SCHOOL_VOICES.cheer, { gain: 0.8, reach: FEEL.hooray });
        break;
      case 'snap':
        this.#sounds.near('slap', { rate: rate * 1.2 });
        this.#sounds.near('chime');
        break;
      // Heard from where bà Tám is.
      case 'alarm':
        break;
      // Only behind the houses, and `yardNoises` has them all.
      case 'uncage':
      case 'ladle':
      case 'bran':
      case 'egg':
      case 'scrub':
      case 'scratch':
      case 'shakeOff':
      case 'breakOut':
      case 'lunge':
      case 'slip':
      case 'hold':
      case 'penned':
        break;
    }
  }

  /** The bicycle's bell was rung. */
  rang(): void {
    this.#sounds.near('bell');
  }

  /** The player shakes a sleeper by the shoulder, or knocks at a door. */
  roused(how: 'nudge' | 'knock'): void {
    this.#sounds.near(how === 'knock' ? 'knock' : 'rustle');
  }

  /** A friend who plays along rings theirs, over there. */
  friendRang(spot: Spot): void {
    this.#sounds.at('bell', spot, { key: 'friend-bell', every: 0.12 });
  }

  /** Those who stand by the road call out to whoever races past. */
  racedBy(spot: Spot): void {
    const rate = this.#sounds.vary(0.14);
    this.#sounds.at(SCHOOL_VOICES.cheer, spot, { key: 'raced-by', every: 5, gain: 0.5, rate });
  }

  /** Somebody goes through dry leaves, or a broom does. */
  rustled(what: 'leaves' | 'broom', spot: Spot): void {
    const rate = this.#sounds.vary(0.2);
    if (what === 'leaves') this.#sounds.near('leaves', { key: what, every: 0.13, rate });
    else this.#sounds.at('broom', spot, { key: what, every: 0.6, rate });
  }

  /** Something of everyday life, over there: a ladle on a pot, the wind, somebody who is cross. */
  heard(cue: SoundCue, spot: Spot, gain = 1): void {
    this.#sounds.at(cue, spot, { gain, rate: this.#sounds.vary(0.08) });
  }

  /** It rains, so loud: asked for again and again for as long as it does. */
  rained(gain: number): void {
    const { player } = this.#sources;
    this.#sounds.at(RAIN, player.position, { gain, key: RAIN, every: 0.1, held: true });
  }

  /** Thunder, from over there; right overhead the ground shakes with it. */
  thundered(clap: Clap, from: Spot): void {
    const { reach, gain, jolt } = FEEL.thunder;
    const rate = this.#sounds.vary(0.16);
    this.#sounds.at(THUNDER[clap], from, { reach, rate, gain: gain[clap] });
    if (clap === 'near' && !this.#calm) this.#sources.rig.jolt(jolt);
  }

  /** The bicycle met something solid. */
  crashed(): void {
    const { x, y, z } = this.#sources.player.position;
    this.#sounds.near('crash');
    this.#dust.burst(x, y, z, 6, 0.3);
    if (!this.#calm) this.#sources.rig.jolt(1);
  }

  /**
   * Heard of whoever a dog has hold of: the player, or, if another window thinks for the dog, a
   * friend, who is right beside it.
   */
  #bitten(dog: Dog, cue: SoundCue, choice?: SoundChoice): void {
    if (dog.mirrored) this.#sounds.at(cue, dog.body.position, choice);
    else this.#sounds.near(cue, choice);
  }

  /** The seat of the shorts gives: a long rip, and fluff in the air. */
  #rip(dog: Dog): void {
    const { x, y, z } = dog.mirrored ? dog.body.position : this.#sources.player.position;
    this.#bitten(dog, 'rip');
    this.#dust.burst(x, y + 0.25, z, 9, 0.16);
    if (!this.#calm && !dog.mirrored) this.#sources.rig.jolt(0.8);
  }

  /** What somebody cries out between two moments of a dog's state. */
  #cry(dog: Dog, [cue, at]: readonly [SoundCue, number], from: number, to: number): void {
    if (from < at && to >= at) this.#bitten(dog, cue, { rate: this.#sounds.vary(0.08) });
  }

  /** Something happens in the story that can be heard. */
  /** Another part of the day has begun. */
  dayTurned(turn: DayTurn): void {
    switch (turn) {
      case 'morning':
        this.#sounds.near(CALLS.crow[0], { gain: 0.7 });
        break;
      case 'dinner':
      case 'fair':
        this.#sounds.near('loudspeaker');
        break;
      case 'dusk':
      case 'night':
        break;
      case 'fireworks':
        this.#sounds.near('chime');
        break;
    }
  }

  happened(event: StoryEvent): void {
    switch (event) {
      case 'wind':
      case 'gust':
        this.#sounds.near('gust');
        break;
      case 'bark':
        // Ú, all the way from the market: whoever it is, it is loud.
        this.#sounds.near('bark-small-2', { gain: 0.8 });
        break;
      case 'dinner':
      case 'festival':
        this.#sounds.near('loudspeaker');
        break;
    }
  }

  /** Something of the story was reached, a marker was passed, or a run began. */
  reached(): void {
    this.#sounds.near('pickup');
  }

  /** Poses the dust and sets the view, for the frame that is about to be drawn. */
  update(): void {
    this.#dust.update();
    this.#swim?.update();
    const { lens } = this.#sources;
    const { indoors } = CAMERA_CONFIG;
    const wider = this.#calm ? 0 : this.#room * indoors.wider;
    const fov = this.#baseFov + this.#rush * FEEL.rushFov + wider;
    const near = MathUtils.lerp(this.#near, indoors.near, Math.min(this.#room * 4, 1));
    if (Math.abs(lens.fov - fov) < 0.02 && Math.abs(lens.near - near) < 0.002) return;
    lens.fov = fov;
    lens.near = near;
    lens.updateProjectionMatrix();
  }

  /** The player was put somewhere else: nothing of before hangs in the air. */
  reset(): void {
    const { animator, player, sandals } = this.#sources;
    this.#dust.clear();
    this.#swim?.reset();
    this.#wasGrounded = true;
    this.#airTime = 0;
    this.#lastY = player.position.y;
    this.#sandalStates = sandals.sandals.map(({ state }) => state);
    this.#rush = 0;
    this.#room = this.#sources.rig.indoors ? 1 : 0;
    animator.lookAt(0);
  }

  /** For the debug panel. */
  describe(info: Record<string, number | string | boolean>): void {
    info['feel.dust'] = this.#dust.active;
    info['feel.rush'] = this.#rush;
  }

  /** Steps, a jump and a landing, each on what is underfoot. */
  #hearPlayer(dt: number): void {
    const { player, ride, sandals, surfaceAt, landAt, carried } = this.#sources;
    const seated = ride.riding || carried();
    const { x, y, z } = player.position;
    const effort = Math.min(player.horizontalSpeed / PLAYER_CONFIG.sprintSpeed, 1);
    const surface: Surface = y > landAt(x, z) + FEEL.builtHeight ? 'wood' : surfaceAt(x, z);
    // Bare feet are quieter than sandals.
    const shod = sandals.worn > 0 ? 1 : 0.55;

    // Feet are heard at a pace of their own: at a walk it is the pace the legs swing at, at a
    // sprint the legs swing faster than steps can be told apart, and the ear gets fewer.
    const { swimming } = player;
    const walking =
      player.grounded && !seated && !swimming && player.horizontalSpeed > FEEL.stepSpeed;
    if (walking) this.#pace += (FEEL.stepRate[0] + FEEL.stepRate[1] * player.horizontalSpeed) * dt;
    const steps = Math.floor(this.#pace);
    const stepped = steps !== this.#steps;
    this.#steps = steps;
    if (stepped && walking) {
      this.#sounds.near(STEPS[surface], {
        gain: (0.45 + 0.55 * effort) * shod,
        rate: this.#sounds.vary(0.14),
      });
      if (effort >= FEEL.dustEffort && surface === 'earth') this.#dust.burst(x, y, z, 1, 0.16);
    }

    // A bicycle has no steps: it is heard by its freewheel, quicker the faster it rolls.
    const rolling = seated && player.horizontalSpeed > FEEL.stepSpeed;
    if (rolling)
      this.#spin += (FEEL.clickRate[0] + FEEL.clickRate[1] * player.horizontalSpeed) * dt;
    const clicks = Math.floor(this.#spin);
    const clicked = clicks !== this.#clicks;
    this.#clicks = clicks;
    if (clicked && rolling) {
      const wading = surface === 'water';
      this.#sounds.near(wading ? 'step-water' : 'freewheel', { rate: this.#sounds.vary(0.06) });
    }
    if (this.#wasGrounded && !player.grounded && y > this.#lastY && !seated && !swimming) {
      this.#sounds.near('jump', { key: 'jump', every: 0.2 });
    }
    if (!player.grounded) this.#airTime += dt;
    if (!this.#wasGrounded && player.grounded) {
      // In the sea it splashes instead.
      if (this.#airTime >= FEEL.airTime && !swimming) {
        this.#sounds.near('land', { gain: Math.min(0.5 + this.#airTime, 1) * shod });
        this.#dust.burst(x, y, z, 4, 0.2);
      }
      this.#airTime = 0;
    }
    this.#wasGrounded = player.grounded;
    this.#lastY = y;
  }

  /** The loudspeaker of the feast: on and on, in time with those who dance to it. */
  #hearBand(): void {
    const { band, now, hushed } = this.#sources;
    if (!band || hushed()) return;
    const { every, reach } = FEEL.band;
    const from = now() % FEAST_LENGTH;
    this.#sounds.at(FEAST_TUNE, band, { key: FEAST_TUNE, every, reach, held: true, from });
  }

  /** The sea: each wave as it breaks, off where one stands. */
  #hearSurf(): void {
    const { surf, player, now } = this.#sources;
    if (!surf) return;
    const { z } = player.position;
    const waves = surf.wavesBroken(z, now());
    const broke = waves > this.#waves;
    this.#waves = waves;
    if (!broke) return;
    const { reach, gain, vary } = FEEL.surf;
    const choice = { key: 'surf', every: 2, reach, gain, rate: this.#sounds.vary(vary) };
    this.#sounds.at('surf', { x: surf.shoreAt(z), z }, choice);
  }

  /** The monk chants for as long as he knocks, loudest for whoever has come to pray. */
  #hearChant(dt: number): void {
    const { praying, passing, every, swell } = FEEL.chant;
    const loud = this.#sources.devoted() ? praying : passing;
    this.#devotion = MathUtils.damp(this.#devotion, loud, 1 / swell, dt);
    this.#chanting = Math.max(this.#chanting - dt, 0);
    if (!this.#chanter || this.#chanting === 0) return;
    this.#sounds.at(CHANT, this.#chanter, { gain: this.#devotion, key: CHANT, every, held: true });
  }

  /** Barks while a dog warns or chases, paws and dust while it runs, breath after it has run. */
  #hearDogs(dt: number): void {
    const { dogs, surfaceAt } = this.#sources;
    for (const dog of dogs) {
      const { id } = dog.profile;
      const { state } = dog.brain;
      const spot = dog.body.position;
      const since = (this.#since.get(id) ?? 0) + dt;
      this.#since.set(id, since);
      const near = dog.playerDistance <= FEEL.pawsReach;

      if (state === 'BARK_REACT' || state === 'CHASE_PLAYER' || state === 'SEE_OFF') {
        const left = (this.#untilBark.get(id) ?? 0) - dt;
        const due =
          left <= 0 && this.#sounds.bark(dog.profile, spot, state === 'CHASE_PLAYER' ? 0.9 : 1);
        const gap = state === 'BARK_REACT' ? FEEL.warnBark : FEEL.chaseBark;
        this.#untilBark.set(id, due ? this.#wait(gap) : left);
      }
      // The fish! It whimpers now and then, softly, or it would have to share.
      if (state === 'BEG' && since > 1.5 && this.#sounds.due(`whine:${id}`, 3.4))
        this.#sounds.at('yip', spot, { gain: 0.3, rate: dog.profile.voice.pitch * 1.25 });
      const running = state === 'CHASE_PLAYER' || state === 'FLEE_PLAYER' || state === 'SEE_OFF';
      if (running && near && dog.body.speed > 2) {
        this.#sounds.at('paws', spot, {
          key: `paws:${id}`,
          every: 0.13,
          rate: this.#sounds.vary(0.2),
        });
        const dusty = surfaceAt(spot.x, spot.z) === 'earth';
        if (dusty && this.#sounds.due(`dust:${id}`, 0.22))
          this.#dust.burst(spot.x, spot.y, spot.z, 1, 0.14);
      }
      if (state === 'TUG') {
        const voice = { rate: dog.profile.voice.pitch * this.#sounds.vary(0.16) };
        this.#sounds.at('growl', spot, { key: `tug:${id}`, every: FEEL.tugGrowl, ...voice });
        this.#bitten(dog, 'creak', { key: `creak:${id}`, every: FEEL.creak, ...voice });
        for (const cry of CRIES) this.#cry(dog, cry, since - dt, since);
        // Feet that run for it and get nowhere raise more dust than any others.
        const { x, y, z } = dog.mirrored ? spot : this.#sources.player.position;
        if (this.#sounds.due(`scramble:${id}`, FEEL.scramble)) this.#dust.burst(x, y, z, 2, 0.13);
      }
      // With a scrap of cloth between its teeth nobody pants.
      const { hasTrophy } = dog.brain;
      if (state === 'COOLDOWN' && hasTrophy) this.#cry(dog, LAST_CRY, since - dt, since);
      const outOfBreath = state === 'COOLDOWN' && !hasTrophy && since <= FEEL.pantTime;
      if ((outOfBreath || (state === 'BEG' && dog.body.speed < 0.2)) && near) {
        this.#sounds.at('pant', spot, {
          key: `pant:${id}`,
          // The recording is a second and a bit of breathing: it is taken up where it ends.
          every: 1.15,
          rate: dog.profile.voice.pitch,
        });
      }
      if ((state === 'INSPECT_SANDAL' || state === 'EAT') && near) {
        this.#sounds.at('sniff', spot, { key: `sniff:${id}`, every: 0.95 });
      }
    }
  }

  /** A sandal leaves the hand with a whoosh and comes down with a slap. */
  #hearSandals(): void {
    const { sandals } = this.#sources.sandals;
    sandals.forEach((sandal, index) => {
      const before = this.#sandalStates[index] ?? 'worn';
      this.#sandalStates[index] = sandal.state;
      if (sandal.state === before) return;
      if (sandal.state === 'flying') this.#sounds.near('whoosh');
      if (before === 'flying' && sandal.state === 'lying') {
        const { x, y, z } = sandal.position;
        this.#sounds.at('slap', sandal.position);
        this.#dust.burst(x, y, z, 2, 0.12);
      }
    });
  }

  /** Whoever begins a line of a talk does so in their own voice. */
  #hearTalk(): void {
    const { dialogue } = this.#sources.story;
    if (dialogue === this.#line) return;
    this.#line = dialogue;
    if (dialogue) this.#sounds.near('blip', { rate: SPEAKER_VOICES[dialogue.speaker] });
  }

  /** The head turns to whoever speaks, or to the dog that warns or is in a game with the player. */
  #turnHead(): void {
    const { animator, player, story, encounters } = this.#sources;
    const speaker = story.dialogue?.speaker;
    const who: Spot | undefined =
      this.#sources.lensOf() ??
      story.villagers.find(({ placement }) => placement.id === speaker)?.placement ??
      (encounters.warningDog ?? encounters.dog)?.body.position;
    if (!who) {
      animator.lookAt(0);
      return;
    }
    const { x, z } = player.position;
    const towards = Math.atan2(-(who.x - x), -(who.z - z));
    animator.lookAt(
      MathUtils.euclideanModulo(towards - player.facing + Math.PI, Math.PI * 2) - Math.PI,
    );
  }

  /** The faster somebody goes, the wider the view: speed that can be seen. */
  #widenView(dt: number): void {
    const { player } = this.#sources;
    const { walkSpeed, sprintSpeed } = PLAYER_CONFIG;
    const hurry = MathUtils.smoothstep(player.horizontalSpeed, walkSpeed + 0.5, sprintSpeed + 1.5);
    this.#rush = MathUtils.damp(this.#rush, this.#calm ? 0 : hurry, 4, dt);
    this.#room = MathUtils.damp(this.#room, this.#sources.rig.indoors ? 1 : 0, 4, dt);
  }

  /** A wait with chance in it: `[shortest, spread]`. */
  #wait([shortest, spread]: readonly [number, number]): number {
    return shortest + this.#random() * spread;
  }
}
