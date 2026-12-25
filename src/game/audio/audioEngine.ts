/**
 * The part of the Web Audio API that the game uses, as plain interfaces. A browser's
 * `AudioContext` is one; so is the recording stand-in of the tests.
 */
export interface AudioParamLike {
  value: number;
  setValueAtTime(value: number, time: number): unknown;
  linearRampToValueAtTime(value: number, time: number): unknown;
  exponentialRampToValueAtTime(value: number, time: number): unknown;
  setTargetAtTime(value: number, time: number, timeConstant: number): unknown;
}

export interface AudioNodeLike {
  connect(destination: AudioNodeLike): unknown;
}

export interface GainLike extends AudioNodeLike {
  readonly gain: AudioParamLike;
}

export type Waveform = 'sine' | 'triangle' | 'square' | 'sawtooth';

export interface OscillatorLike extends AudioNodeLike {
  type: string;
  readonly frequency: AudioParamLike;
  start(when?: number): void;
  stop(when?: number): void;
}

/** A stretch of samples: noise made in code, or a recording. */
export interface BufferLike {
  /** Its length in seconds. */
  readonly duration: number;
  getChannelData(channel: number): Float32Array;
}

export interface BufferSourceLike extends AudioNodeLike {
  buffer: BufferLike | null;
  loop: boolean;
  readonly playbackRate: AudioParamLike;
  start(when?: number, offset?: number): void;
  stop(when?: number): void;
}

export type FilterKind = 'lowpass' | 'bandpass' | 'highpass';

export interface FilterLike extends AudioNodeLike {
  type: string;
  readonly frequency: AudioParamLike;
  readonly Q: AudioParamLike;
}

/** Left and right: -1 is all the way left, 1 all the way right. */
export interface PannerLike extends AudioNodeLike {
  readonly pan: AudioParamLike;
}

/** Holds loud moments down, so that many sounds at once do not add up to a bang. */
export interface CompressorLike extends AudioNodeLike {
  readonly threshold: AudioParamLike;
  readonly knee: AudioParamLike;
  readonly ratio: AudioParamLike;
  readonly attack: AudioParamLike;
  readonly release: AudioParamLike;
}

export interface AnalyserLike extends AudioNodeLike {
  fftSize: number;
  getFloatTimeDomainData(samples: Float32Array<ArrayBuffer>): void;
}

export interface AudioEngine {
  /** Seconds since the engine started; everything is scheduled against it. */
  readonly currentTime: number;
  /** `suspended` until a press lets sound start, then `running`. */
  readonly state: string;
  readonly sampleRate: number;
  readonly destination: AudioNodeLike;
  createGain(): GainLike;
  createOscillator(): OscillatorLike;
  createBuffer(channels: number, length: number, sampleRate: number): BufferLike;
  createBufferSource(): BufferSourceLike;
  createBiquadFilter(): FilterLike;
  createStereoPanner(): PannerLike;
  createDynamicsCompressor(): CompressorLike;
  createAnalyser(): AnalyserLike;
  resume(): Promise<void>;
  suspend(): Promise<void>;
  close(): Promise<void>;
}

/** One note of a synthesised sound. Times are seconds from when the sound starts. */
export interface Tone {
  readonly wave: Waveform;
  /** Pitch in hertz, and the pitch it slides to by its end, if it slides. */
  readonly frequency: number;
  readonly slideTo?: number;
  readonly at: number;
  readonly duration: number;
  /** Loudest point, from 0 to 1, before the volume of its bus. */
  readonly level: number;
}

/** A burst of filtered noise: a step, a breath, a rustle, a slap. */
export interface Hiss {
  readonly noise: FilterKind;
  /** Where the filter sits in hertz, and where it slides to by the end, if it slides. */
  readonly frequency: number;
  readonly slideTo?: number;
  /** How narrow the filter is; 1 if left out. */
  readonly q?: number;
  readonly at: number;
  /** How long it takes to grow to its loudest, if it is not a burst: a wave that rolls in. */
  readonly rise?: number;
  readonly duration: number;
  readonly level: number;
}

/** One part of a sound: a note or a burst of noise. */
export type Voice = Tone | Hiss;

/** Shortest fade-in and fade-out, so that nothing starts or ends with a click. */
const ATTACK = 0.006;
const RELEASE = 0.02;
/** What a voice has died away to by its end, against its loudest point. */
const TAIL = 0.02;
/** Seconds of noise that every hiss is cut from. */
const NOISE_SECONDS = 1;

/** White noise, the same for a given length: a small generator stands in for chance. */
export function createNoise(engine: AudioEngine): BufferLike {
  const length = Math.round(engine.sampleRate * NOISE_SECONDS);
  const buffer = engine.createBuffer(1, length, engine.sampleRate);
  const samples = buffer.getChannelData(0);
  let seed = 0x2f6e2b1;
  for (let i = 0; i < samples.length; i += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    samples[i] = (seed >>> 8) / 0x800000 - 1;
  }
  return buffer;
}

/**
 * Schedules one voice: loudest at once unless it has to rise, then dying away. `rate` raises or lowers its pitch.
 * Returns when it has ended, on the engine's clock.
 */
export function playVoice(
  engine: AudioEngine,
  out: AudioNodeLike,
  voice: Voice,
  start: number,
  noise: BufferLike,
  rate = 1,
): number {
  const from = start + voice.at;
  const until = from + voice.duration;
  const envelope = engine.createGain();
  envelope.gain.setValueAtTime(0, from);
  const rise = 'noise' in voice ? (voice.rise ?? ATTACK) : ATTACK;
  envelope.gain.linearRampToValueAtTime(voice.level, from + rise);
  envelope.gain.exponentialRampToValueAtTime(voice.level * TAIL, until);
  envelope.gain.linearRampToValueAtTime(0, until + RELEASE);
  envelope.connect(out);

  if ('noise' in voice) {
    const source = engine.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = engine.createBiquadFilter();
    filter.type = voice.noise;
    filter.Q.value = voice.q ?? 1;
    filter.frequency.setValueAtTime(voice.frequency * rate, from);
    if (voice.slideTo !== undefined)
      filter.frequency.exponentialRampToValueAtTime(voice.slideTo * rate, until);
    source.connect(filter);
    filter.connect(envelope);
    // Somewhere else in the noise each time, so that two steps are not the same step twice.
    source.start(from, (from * 7.31) % (NOISE_SECONDS - 0.1));
    source.stop(until + RELEASE);
  } else {
    const oscillator = engine.createOscillator();
    oscillator.type = voice.wave;
    oscillator.frequency.setValueAtTime(voice.frequency * rate, from);
    if (voice.slideTo !== undefined)
      oscillator.frequency.exponentialRampToValueAtTime(voice.slideTo * rate, until);
    oscillator.connect(envelope);
    oscillator.start(from);
    oscillator.stop(until + RELEASE);
  }
  return until + RELEASE;
}

/**
 * Schedules a recording, faded at both ends in its file. `rate` plays it faster and higher or
 * slower and lower. Returns when it has ended, on the engine's clock.
 */
export function playRecording(
  engine: AudioEngine,
  out: AudioNodeLike,
  recording: BufferLike,
  level: number,
  start: number,
  rate = 1,
): number {
  const source = engine.createBufferSource();
  source.buffer = recording;
  source.playbackRate.value = rate;
  const loudness = engine.createGain();
  loudness.gain.value = level;
  source.connect(loudness);
  loudness.connect(out);
  source.start(start);
  return start + recording.duration / rate;
}
