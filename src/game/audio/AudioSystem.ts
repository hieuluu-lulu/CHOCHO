import { unpackAdpcm } from './adpcm';
import {
  createNoise,
  playRecording,
  playVoice,
  type AnalyserLike,
  type AudioEngine,
  type AudioNodeLike,
  type BufferLike,
  type GainLike,
} from './audioEngine';
import { HeldSounds } from './HeldSounds';
import { CHANT, FEAST_TUNE, isRecorded, RAIN, RECORDINGS, type RecordedCue } from './recordings';
import { AMBIENCE, MUSIC, SOUND_CUES, type SoundCue } from './soundCues';

export interface Volumes {
  /** Each from 0 to 1, as the settings have them. */
  readonly master: number;
  readonly music: number;
  readonly sfx: number;
}

/** How one playing of a sound differs from the sound as it is written. */
export interface SoundOptions {
  /** Left and right, from -1 to 1; in the middle if left out. */
  readonly pan?: number;
  /** How much of its loudness is left, from 0 to 1, e.g. for something far away. */
  readonly gain?: number;
  /** Its pitch against the one it is written in: above 1 is higher. */
  readonly rate?: number;
  /** A recording that goes on for as long as this is asked for, a few times a second. */
  readonly held?: boolean;
  /** How far into that recording whoever hears it should be, in seconds. */
  readonly from?: number;
}

/** How far ahead of the clock the tune and the village are scheduled, in seconds. */
const LOOKAHEAD = 0.4;
/** How fast a volume follows its slider, as a time constant in seconds. */
const GLIDE = 0.03;
/** How fast the tune and the village stand back and come forward again. */
const DUCK_GLIDE = 0.35;
/** Voices that may sound at once. A sound that would take it over the limit is left out. */
const MAX_VOICES = 32;
/** In rain that is louder than this no bird sings. */
const DRIZZLE = 0.08;
/** What is quieter than this, e.g. from far away, is not worth a voice. */
const INAUDIBLE = 0.02;
/**
 * What stands before the output: a limiter. Below its threshold (in decibels under full scale)
 * nothing is changed; above it, twenty parts in give one part out, at once. `trim` is how much
 * everything is turned up behind it. Chosen by playing the game's loudest moments through the
 * graph (D-116): at the volumes the game starts with a bark at the player's side leaves at about
 * 0.4 of full scale, and with every slider at its top the worst pile of sounds stays under 0.9.
 */
const LIMITER = { threshold: -12, knee: 0, ratio: 20, attack: 0.001, release: 0.1, trim: 1.2 };

/** A slider's position as a gain: equal steps of the slider sound like equal steps. */
function gainOf(volume: number): number {
  return volume * volume;
}

/**
 * Everything that is heard: the sounds of menus, of the play and of the village, and the tune.
 * Three volumes, as the settings have them: music and effects, both under the master, which a
 * compressor keeps from adding up to a bang. The village's own sounds belong to the effects.
 * Browsers let sound start only from a press, so nothing sounds before `unlock`; where there is
 * no Web Audio at all, nothing ever does, and nothing fails.
 */
export class AudioSystem {
  readonly #createEngine: () => AudioEngine | null;
  readonly #random: () => number;
  #engine: AudioEngine | null = null;
  #master: GainLike | null = null;
  #music: GainLike | null = null;
  #sfx: GainLike | null = null;
  /** The tune and the village each pass through one of these, which ducks them. */
  #tune: GainLike | null = null;
  #village: GainLike | null = null;
  #wind: GainLike | null = null;
  #noise: BufferLike | null = null;
  /** The recordings' files until there is an engine to play them, and what came of them. */
  #files: ReadonlyMap<RecordedCue, ArrayBuffer> = new Map();
  readonly #recorded = new Map<RecordedCue, BufferLike>();
  #meter: AnalyserLike | null = null;
  #volumes: Volumes = { master: 1, music: 1, sfx: 1 };
  #unavailable = false;
  /** Whether the page can be seen: nothing plays into a hidden tab. */
  #awake = true;
  /** The step of the tune that is scheduled next, and when it sounds. */
  #step = 0;
  #stepTime = 0;
  /** When the next bird sings, and how far the wind's swell has been scheduled. */
  #birdTime = 0;
  #windTime = 0;
  /** When each voice that is sounding ends. */
  #voices: number[] = [];
  #played = 0;
  #dropped = 0;
  #tension = 0;
  #night = false;
  /** What goes on for as long as it is asked for, and how far the tune stands back for it. */
  readonly #held = new HeldSounds();
  #hush = 0;

  /**
   * `createEngine` returns null where the browser has no Web Audio. `random` decides when birds
   * sing and where; a seeded one makes that the same on every visit.
   */
  constructor(createEngine: () => AudioEngine | null, random: () => number = Math.random) {
    this.#createEngine = createEngine;
    this.#random = random;
  }

  /** Whether sound can come out now. */
  get running(): boolean {
    return this.#engine?.state === 'running';
  }

  setVolumes(volumes: Volumes): void {
    this.#volumes = volumes;
    this.#applyVolumes(false);
  }

  /** Hands over some of the recordings' files, as they arrive. Until then they are not heard. */
  addRecordings(files: ReadonlyMap<RecordedCue, ArrayBuffer>): void {
    this.#files = new Map([...this.#files, ...files]);
    if (this.#engine) this.#unpack(this.#engine);
  }

  /** Lets sound start. Call it from a press or a key; calling it again does no harm. */
  unlock(): void {
    if (this.#unavailable) return;
    if (!this.#engine) this.#start();
    if (this.#awake) this.#wake();
  }

  /** The page was hidden, or is seen again: sound stops with it and comes back with it. */
  setAwake(awake: boolean): void {
    this.#awake = awake;
    const engine = this.#engine;
    if (!engine) return;
    if (awake) this.#wake();
    else void engine.suspend().catch(ignore);
  }

  /**
   * How tense the play is, from 0 to 1: while a dog warns or chases, the tune and the village
   * stand back, so that what the dog has to say is heard.
   */
  setTension(tension: number): void {
    if (tension === this.#tension) return;
    this.#tension = tension;
    this.#standBack();
  }

  /** By day birds sing in the village, and at night there are crickets. */
  setNight(night: boolean): void {
    if (night === this.#night) return;
    this.#night = night;
    this.#birdTime = 0;
  }

  /** Plays one of the short sounds, if sound has been let start and there is room for it. */
  play(cue: SoundCue, options: SoundOptions = {}): void {
    const [engine, sfx, music] = [this.#engine, this.#sfx, this.#music];
    if (!engine || !sfx || !music || !this.running) return;
    const gain = options.gain ?? 1;
    if (gain < INAUDIBLE) return;
    if (options.held && isRecorded(cue)) {
      const buffer = this.#recorded.get(cue);
      const recording = buffer && { buffer, level: RECORDINGS[cue] };
      // A band is music: whoever has turned that off does not want to hear it here either.
      const bus = cue === FEAST_TUNE ? music : sfx;
      const { pan = 0, from } = options;
      const solo = cue === FEAST_TUNE || cue === CHANT;
      if (recording) this.#held.ask(cue, recording, engine, bus, { gain, pan, from, solo });
      return;
    }
    this.#sound(cue, sfx, engine.currentTime + 0.01, { ...options, gain });
  }

  /** Schedules the tune and the village a little ahead of the clock. Call it a few times a second. */
  update(): void {
    const engine = this.#engine;
    if (!engine || !this.running) return;
    const now = engine.currentTime;
    this.#scheduleTune(engine, now);
    this.#scheduleVillage(now);
    this.#held.update(now);
    // Two tunes at once are one too many: it takes little of a held one for this one to go.
    const hush = Math.min(this.#held.presence * AMBIENCE.yields, 1);
    if (Math.abs(hush - this.#hush) > 0.02) {
      this.#hush = hush;
      this.#standBack();
    }
  }

  /** For the debug panel: whether sound runs, the three gains, and how loud it is right now. */
  describe(info: Record<string, number | string | boolean>): void {
    info['audio.state'] = this.#unavailable ? 'unavailable' : (this.#engine?.state ?? 'locked');
    info['audio.master'] = this.#master?.gain.value ?? 0;
    info['audio.music'] = this.#music?.gain.value ?? 0;
    info['audio.sfx'] = this.#sfx?.gain.value ?? 0;
    info['audio.ambience'] = this.#village?.gain.value ?? 0;
    info['audio.recordings'] = this.#recorded.size;
    info['audio.played'] = this.#played;
    info['audio.dropped'] = this.#dropped;
    info['audio.voices'] = this.#sounding();
    info['audio.held'] = this.#held.presence;
    info['audio.level'] = this.#level();
  }

  dispose(): void {
    void this.#engine?.close().catch(ignore);
    this.#engine = null;
    this.#master = this.#music = this.#sfx = null;
    this.#tune = this.#village = this.#wind = null;
    this.#noise = null;
    this.#meter = null;
    this.#voices = [];
    this.#held.clear();
  }

  /** The tune and the village make room for a dog; the tune nearly falls silent for a held sound. */
  #standBack(): void {
    const engine = this.#engine;
    if (!engine) return;
    const level = 1 - (1 - AMBIENCE.ducked) * this.#tension;
    const hushed = 1 - (1 - AMBIENCE.hushed) * this.#hush;
    this.#village?.gain.setTargetAtTime(level, engine.currentTime, DUCK_GLIDE);
    this.#tune?.gain.setTargetAtTime(Math.min(level, hushed), engine.currentTime, DUCK_GLIDE);
  }

  #start(): void {
    let engine: AudioEngine | null;
    try {
      engine = this.#createEngine();
    } catch {
      engine = null;
    }
    if (!engine) {
      this.#unavailable = true;
      return;
    }
    this.#engine = engine;
    this.#noise = createNoise(engine);
    const [master, music, sfx] = [engine.createGain(), engine.createGain(), engine.createGain()];
    const [tune, village] = [engine.createGain(), engine.createGain()];
    // Many sounds at once must not add up to a bang, or to more than a speaker can play.
    const limiter = engine.createDynamicsCompressor();
    limiter.threshold.value = LIMITER.threshold;
    limiter.knee.value = LIMITER.knee;
    limiter.ratio.value = LIMITER.ratio;
    limiter.attack.value = LIMITER.attack;
    limiter.release.value = LIMITER.release;
    tune.connect(music);
    village.connect(sfx);
    music.connect(master);
    sfx.connect(master);
    const output = engine.createGain();
    output.gain.value = LIMITER.trim;
    master.connect(limiter);
    limiter.connect(output);
    output.connect(engine.destination);
    [this.#master, this.#music, this.#sfx, this.#tune, this.#village] = [
      master,
      music,
      sfx,
      tune,
      village,
    ];
    this.#applyVolumes(true);
    this.#startWind(engine, village);
    this.#unpack(engine);
  }

  /** A file that is no sound is left out, like one that never arrived. */
  #unpack(engine: AudioEngine): void {
    for (const [cue, file] of this.#files) {
      try {
        const { rate, samples } = unpackAdpcm(file);
        const buffer = engine.createBuffer(1, samples.length, rate);
        buffer.getChannelData(0).set(samples);
        this.#recorded.set(cue, buffer);
      } catch {
        // Done without.
      }
    }
    this.#files = new Map();
  }

  /** The wind is one long noise through a filter; its swell is scheduled as the clock goes on. */
  #startWind(engine: AudioEngine, out: AudioNodeLike): void {
    const { frequency, q, level } = AMBIENCE.wind;
    const source = engine.createBufferSource();
    source.buffer = this.#noise;
    source.loop = true;
    const filter = engine.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const wind = engine.createGain();
    wind.gain.value = level;
    source.connect(filter);
    filter.connect(wind);
    wind.connect(out);
    source.start();
    this.#wind = wind;
  }

  #wake(): void {
    const engine = this.#engine;
    if (engine && engine.state !== 'running') void engine.resume().catch(ignore);
  }

  /** Schedules a sound on a bus. Returns whether there was room for it. */
  #sound(cue: SoundCue, bus: AudioNodeLike, start: number, options: SoundOptions): boolean {
    const [engine, noise] = [this.#engine, this.#noise];
    if (!engine || !noise) return false;
    const recording = isRecorded(cue) ? this.#recorded.get(cue) : undefined;
    if (isRecorded(cue) && !recording) return false;
    const voices = isRecorded(cue) ? [] : SOUND_CUES[cue];
    if (this.#sounding() + Math.max(voices.length, 1) > MAX_VOICES) {
      this.#dropped += 1;
      return false;
    }
    // Its own loudness and its side, in front of the bus.
    let out: AudioNodeLike = bus;
    if (options.pan !== undefined && options.pan !== 0) {
      const panner = engine.createStereoPanner();
      panner.pan.value = Math.min(Math.max(options.pan, -1), 1);
      panner.connect(out);
      out = panner;
    }
    if (options.gain !== undefined && options.gain !== 1) {
      const level = engine.createGain();
      level.gain.value = Math.min(Math.max(options.gain, 0), 1);
      level.connect(out);
      out = level;
    }
    const rate = options.rate ?? 1;
    if (recording && isRecorded(cue))
      this.#voices.push(playRecording(engine, out, recording, RECORDINGS[cue], start, rate));
    for (const voice of voices)
      this.#voices.push(playVoice(engine, out, voice, start, noise, rate));
    this.#played += 1;
    return true;
  }

  /** How many voices have not ended yet. */
  #sounding(): number {
    const now = this.#engine?.currentTime ?? 0;
    this.#voices = this.#voices.filter((end) => end > now);
    return this.#voices.length;
  }

  #scheduleTune(engine: AudioEngine, now: number): void {
    const [out, noise] = [this.#tune, this.#noise];
    if (!out || !noise) return;
    // After a silence the tune goes on from now, not from where the clock stood.
    if (this.#stepTime < now) this.#stepTime = now + 0.05;
    const { step, melody, bass, block, lengths, levels } = MUSIC;
    while (this.#stepTime < now + LOOKAHEAD) {
      const at = this.#stepTime;
      const index = this.#step % melody.length;
      const [high, low] = [melody[index] ?? 0, bass[index] ?? 0];
      const voices = [
        { wave: 'triangle', frequency: high, duration: lengths.melody, level: levels.melody },
        { wave: 'sine', frequency: low, duration: lengths.bass, level: levels.bass },
      ] as const;
      for (const voice of voices) {
        if (voice.frequency > 0) playVoice(engine, out, { ...voice, at: 0 }, at, noise);
      }
      if (block.some((offBeat) => offBeat === index % 8)) {
        const knock = { wave: 'sine', frequency: 1300, slideTo: 800, at: 0 } as const;
        const voice = { ...knock, duration: lengths.block, level: levels.block };
        playVoice(engine, out, voice, at, noise);
      }
      this.#step += 1;
      this.#stepTime += step;
    }
  }

  /**
   * The wind swells and falls, and a bird sings now and then, to the left or to the right; but
   * none does in the rain.
   */
  #scheduleVillage(now: number): void {
    const village = this.#village;
    if (!village) return;
    const { wind } = AMBIENCE;
    const birds = this.#night ? AMBIENCE.crickets : AMBIENCE.birds;
    if (this.#windTime < now) this.#windTime = now;
    while (this.#windTime < now + LOOKAHEAD) {
      const half = wind.period / 2;
      const swell = wind.level + wind.swell * this.#random();
      this.#wind?.gain.linearRampToValueAtTime(swell, this.#windTime + half);
      this.#wind?.gain.linearRampToValueAtTime(wind.level, this.#windTime + wind.period);
      this.#windTime += wind.period;
    }
    const [shortest, longest] = birds.wait;
    const wait = (): number => shortest + (longest - shortest) * this.#random();
    const sings = this.#birdTime > now - longest && this.#held.wanted(RAIN) <= DRIZZLE;
    if (this.#birdTime === 0 || !sings) this.#birdTime = now + wait();
    while (this.#birdTime < now + LOOKAHEAD) {
      const cue = birds.cues[Math.floor(this.#random() * birds.cues.length)] ?? 'chirp-1';
      const options = { pan: this.#random() * 1.6 - 0.8, rate: 0.9 + this.#random() * 0.3 };
      this.#sound(cue, village, this.#birdTime, options);
      this.#birdTime += wait();
    }
  }

  /** `atOnce` sets the gains without a glide, for the moment the buses are made. */
  #applyVolumes(atOnce: boolean): void {
    const engine = this.#engine;
    if (!engine) return;
    const { master, music, sfx } = this.#volumes;
    const gains = [
      [this.#master, gainOf(master)],
      [this.#music, gainOf(music)],
      [this.#sfx, gainOf(sfx)],
    ] as const;
    for (const [bus, gain] of gains) {
      if (!bus) continue;
      if (atOnce) bus.gain.value = gain;
      else bus.gain.setTargetAtTime(gain, engine.currentTime, GLIDE);
    }
  }

  /** How loud the output is at this moment, as a root mean square; 0 in silence. */
  #level(): number {
    const [engine, master] = [this.#engine, this.#master];
    if (!engine || !master) return 0;
    if (!this.#meter) {
      this.#meter = engine.createAnalyser();
      this.#meter.fftSize = 2048;
      master.connect(this.#meter);
      // Only what leads to the output is computed at all: a silent way there keeps it listening.
      const silent = engine.createGain();
      silent.gain.value = 0;
      this.#meter.connect(silent);
      silent.connect(engine.destination);
    }
    const samples = new Float32Array(this.#meter.fftSize);
    this.#meter.getFloatTimeDomainData(samples);
    let sum = 0;
    for (const sample of samples) sum += sample * sample;
    return Math.sqrt(sum / samples.length);
  }
}

function ignore(): void {
  // A browser that refuses to start or stop sound leaves the game silent, not broken.
}
