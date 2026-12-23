import type {
  AnalyserLike,
  AudioEngine,
  AudioNodeLike,
  AudioParamLike,
  BufferLike,
  BufferSourceLike,
  CompressorLike,
  FilterLike,
  GainLike,
  OscillatorLike,
  PannerLike,
} from '../../src/game/audio/audioEngine';

/** A parameter that remembers what was asked of it, and holds the last value asked for. */
export class FakeParam implements AudioParamLike {
  value = 0;
  /** What was scheduled, as `[how, value, time]`. */
  readonly events: (readonly [string, number, number])[] = [];

  #record(how: string, value: number, time: number): void {
    this.events.push([how, value, time]);
    this.value = value;
  }

  setValueAtTime(value: number, time: number): void {
    this.#record('set', value, time);
  }

  linearRampToValueAtTime(value: number, time: number): void {
    this.#record('linear', value, time);
  }

  exponentialRampToValueAtTime(value: number, time: number): void {
    this.#record('exponential', value, time);
  }

  setTargetAtTime(value: number, time: number): void {
    this.#record('target', value, time);
  }
}

export class FakeNode implements AudioNodeLike {
  readonly outputs: AudioNodeLike[] = [];

  connect(destination: AudioNodeLike): void {
    this.outputs.push(destination);
  }
}

export class FakeGain extends FakeNode implements GainLike {
  readonly gain = new FakeParam();
}

export class FakeOscillator extends FakeNode implements OscillatorLike {
  type = 'sine';
  readonly frequency = new FakeParam();
  startedAt: number | null = null;
  stoppedAt: number | null = null;

  start(when = 0): void {
    this.startedAt = when;
  }

  stop(when = 0): void {
    this.stoppedAt = when;
  }
}

class FakeBuffer implements BufferLike {
  readonly duration: number;
  readonly samples: Float32Array;

  constructor(length: number, duration: number) {
    this.samples = new Float32Array(length);
    this.duration = duration;
  }

  getChannelData(): Float32Array {
    return this.samples;
  }
}

export class FakeBufferSource extends FakeNode implements BufferSourceLike {
  buffer: BufferLike | null = null;
  loop = false;
  readonly playbackRate = new FakeParam();
  startedAt: number | null = null;
  stoppedAt: number | null = null;

  start(when = 0): void {
    this.startedAt = when;
  }

  stop(when = 0): void {
    this.stoppedAt = when;
  }
}

export class FakeFilter extends FakeNode implements FilterLike {
  type = 'lowpass';
  readonly frequency = new FakeParam();
  readonly Q = new FakeParam();
}

export class FakePanner extends FakeNode implements PannerLike {
  readonly pan = new FakeParam();
}

class FakeCompressor extends FakeNode implements CompressorLike {
  readonly threshold = new FakeParam();
  readonly knee = new FakeParam();
  readonly ratio = new FakeParam();
  readonly attack = new FakeParam();
  readonly release = new FakeParam();
}

class FakeAnalyser extends FakeNode implements AnalyserLike {
  fftSize = 2048;
  /** What every sample reads as. */
  level = 0;

  getFloatTimeDomainData(samples: Float32Array<ArrayBuffer>): void {
    samples.fill(this.level);
  }
}

/** A Web Audio engine that plays nothing and remembers everything. Its clock is set by hand. */
export class FakeAudioEngine implements AudioEngine {
  currentTime = 0;
  state = 'suspended';
  /** Low, so that the second of noise the game makes is quickly made. */
  readonly sampleRate = 4000;
  readonly destination = new FakeNode();
  readonly gains: FakeGain[] = [];
  readonly oscillators: FakeOscillator[] = [];
  readonly sources: FakeBufferSource[] = [];
  readonly filters: FakeFilter[] = [];
  readonly panners: FakePanner[] = [];
  readonly compressors: FakeCompressor[] = [];
  readonly analysers: FakeAnalyser[] = [];

  createGain(): FakeGain {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }

  createOscillator(): FakeOscillator {
    const oscillator = new FakeOscillator();
    this.oscillators.push(oscillator);
    return oscillator;
  }

  createBuffer(_channels: number, length: number, sampleRate: number): FakeBuffer {
    return new FakeBuffer(length, length / sampleRate);
  }

  /** Every file is a third of a second long, but for an empty one, which is no sound. */
  decodeAudioData(bytes: ArrayBuffer): Promise<FakeBuffer> {
    return bytes.byteLength === 0
      ? Promise.reject(new Error('Not a sound'))
      : Promise.resolve(new FakeBuffer(100, 1 / 3));
  }

  createBufferSource(): FakeBufferSource {
    const source = new FakeBufferSource();
    this.sources.push(source);
    return source;
  }

  createBiquadFilter(): FakeFilter {
    const filter = new FakeFilter();
    this.filters.push(filter);
    return filter;
  }

  createStereoPanner(): FakePanner {
    const panner = new FakePanner();
    this.panners.push(panner);
    return panner;
  }

  createDynamicsCompressor(): FakeCompressor {
    const compressor = new FakeCompressor();
    this.compressors.push(compressor);
    return compressor;
  }

  createAnalyser(): FakeAnalyser {
    const analyser = new FakeAnalyser();
    this.analysers.push(analyser);
    return analyser;
  }

  resume(): Promise<void> {
    this.state = 'running';
    return Promise.resolve();
  }

  suspend(): Promise<void> {
    this.state = 'suspended';
    return Promise.resolve();
  }

  close(): Promise<void> {
    this.state = 'closed';
    return Promise.resolve();
  }

  /** Everything a node's sound passes through on its way out, in order. */
  wayOut(node: FakeNode): AudioNodeLike[] {
    const way: AudioNodeLike[] = [];
    for (let at: AudioNodeLike | undefined = node.outputs[0]; at;) {
      way.push(at);
      at = at instanceof FakeNode ? at.outputs[0] : undefined;
    }
    return way;
  }
}
