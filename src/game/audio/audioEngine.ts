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

export interface AnalyserLike extends AudioNodeLike {
  fftSize: number;
  getFloatTimeDomainData(samples: Float32Array<ArrayBuffer>): void;
}

export interface AudioEngine {
  /** Seconds since the engine started; everything is scheduled against it. */
  readonly currentTime: number;
  /** `suspended` until a press lets sound start, then `running`. */
  readonly state: string;
  readonly destination: AudioNodeLike;
  createGain(): GainLike;
  createOscillator(): OscillatorLike;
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

/** Shortest fade-in and fade-out, so that no note starts or ends with a click. */
const ATTACK = 0.006;
const RELEASE = 0.02;
/** What a note has died away to by its end, against its loudest point. */
const TAIL = 0.02;

/** Schedules one note: a plucked envelope that is loudest at once and then dies away. */
export function playTone(engine: AudioEngine, out: AudioNodeLike, tone: Tone, start: number): void {
  const from = start + tone.at;
  const until = from + tone.duration;
  const oscillator = engine.createOscillator();
  oscillator.type = tone.wave;
  oscillator.frequency.setValueAtTime(tone.frequency, from);
  if (tone.slideTo !== undefined)
    oscillator.frequency.exponentialRampToValueAtTime(tone.slideTo, until);
  const envelope = engine.createGain();
  envelope.gain.setValueAtTime(0, from);
  envelope.gain.linearRampToValueAtTime(tone.level, from + ATTACK);
  envelope.gain.exponentialRampToValueAtTime(tone.level * TAIL, until);
  envelope.gain.linearRampToValueAtTime(0, until + RELEASE);
  oscillator.connect(envelope);
  envelope.connect(out);
  oscillator.start(from);
  oscillator.stop(until + RELEASE);
}
