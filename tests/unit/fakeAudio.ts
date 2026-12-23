import type {
  AnalyserLike,
  AudioEngine,
  AudioNodeLike,
  AudioParamLike,
  GainLike,
  OscillatorLike,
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
  readonly destination = new FakeNode();
  readonly gains: FakeGain[] = [];
  readonly oscillators: FakeOscillator[] = [];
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

  /** The bus that a sound ends up in: the node its envelope is connected to. */
  busOf(oscillator: FakeOscillator): AudioNodeLike | undefined {
    const [envelope] = oscillator.outputs;
    return envelope instanceof FakeNode ? envelope.outputs[0] : undefined;
  }
}
