import { playTone, type AnalyserLike, type AudioEngine, type GainLike } from './audioEngine';
import { MUSIC, SOUND_CUES, type SoundCue } from './soundCues';

export interface Volumes {
  /** Each from 0 to 1, as the settings have them. */
  readonly master: number;
  readonly music: number;
  readonly sfx: number;
}

/** How far ahead of the clock the tune is scheduled, in seconds. */
const LOOKAHEAD = 0.4;
/** How fast a volume follows its slider, as a time constant in seconds. */
const GLIDE = 0.03;

/** A slider's position as a gain: equal steps of the slider sound like equal steps. */
function gainOf(volume: number): number {
  return volume * volume;
}

/**
 * Everything that is heard: the sounds of menus and news, and the tune. Three volumes, as the
 * settings have them: music and effects, both under the master. Browsers let sound start only
 * from a press, so nothing sounds before `unlock`; where there is no Web Audio at all, nothing
 * ever does, and nothing fails.
 */
export class AudioSystem {
  readonly #createEngine: () => AudioEngine | null;
  #engine: AudioEngine | null = null;
  #master: GainLike | null = null;
  #music: GainLike | null = null;
  #sfx: GainLike | null = null;
  #meter: AnalyserLike | null = null;
  #volumes: Volumes = { master: 1, music: 1, sfx: 1 };
  #unavailable = false;
  /** Whether the page can be seen: nothing plays into a hidden tab. */
  #awake = true;
  /** The step of the tune that is scheduled next, and when it sounds. */
  #step = 0;
  #stepTime = 0;
  #played = 0;

  /** `createEngine` returns null where the browser has no Web Audio. */
  constructor(createEngine: () => AudioEngine | null) {
    this.#createEngine = createEngine;
  }

  /** Whether sound can come out now. */
  get running(): boolean {
    return this.#engine?.state === 'running';
  }

  setVolumes(volumes: Volumes): void {
    this.#volumes = volumes;
    this.#applyVolumes(false);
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

  /** Plays one of the short sounds, if sound has been let start. */
  play(cue: SoundCue): void {
    const [engine, out] = [this.#engine, this.#sfx];
    if (!engine || !out || !this.running) return;
    const start = engine.currentTime + 0.01;
    for (const tone of SOUND_CUES[cue]) playTone(engine, out, tone, start);
    this.#played += 1;
  }

  /** Schedules the tune a little ahead of the clock. Call it a few times a second. */
  update(): void {
    const [engine, out] = [this.#engine, this.#music];
    if (!engine || !out || !this.running) return;
    const now = engine.currentTime;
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
        if (voice.frequency > 0) playTone(engine, out, { ...voice, at: 0 }, at);
      }
      if (block.some((offBeat) => offBeat === index % 8)) {
        const knock = { wave: 'sine', frequency: 1300, slideTo: 800, at: 0 } as const;
        playTone(engine, out, { ...knock, duration: lengths.block, level: levels.block }, at);
      }
      this.#step += 1;
      this.#stepTime += step;
    }
  }

  /** For the debug panel: whether sound runs, the three gains, and how loud it is right now. */
  describe(info: Record<string, number | string | boolean>): void {
    info['audio.state'] = this.#unavailable ? 'unavailable' : (this.#engine?.state ?? 'locked');
    info['audio.master'] = this.#master?.gain.value ?? 0;
    info['audio.music'] = this.#music?.gain.value ?? 0;
    info['audio.sfx'] = this.#sfx?.gain.value ?? 0;
    info['audio.played'] = this.#played;
    info['audio.level'] = this.#level();
  }

  dispose(): void {
    void this.#engine?.close().catch(ignore);
    this.#engine = null;
    this.#master = this.#music = this.#sfx = null;
    this.#meter = null;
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
    this.#master = engine.createGain();
    this.#music = engine.createGain();
    this.#sfx = engine.createGain();
    this.#music.connect(this.#master);
    this.#sfx.connect(this.#master);
    this.#master.connect(engine.destination);
    this.#applyVolumes(true);
  }

  #wake(): void {
    const engine = this.#engine;
    if (engine && engine.state !== 'running') void engine.resume().catch(ignore);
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
