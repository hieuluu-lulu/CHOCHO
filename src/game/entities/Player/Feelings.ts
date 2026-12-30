import type { EmoteId } from '../../../data/emotes';
import type { ExpressionId } from '../../../data/expressions';
import { EMOTE_FACES, WINDED } from '../../../data/feelings';
import { PLAYER_CONFIG } from '../../../data/playerConfig';
import type { PlayerMotion, Posture } from './PlayerAnimator';
import type { Labour } from './WorkGesture';

/** A short thing that a body does, and is done with. */
export type Deed =
  | ('wave' | 'tease' | 'throw' | 'kick' | 'point' | 'scold' | 'rouse' | 'stoop' | 'pluck')
  | ('whistle' | 'lure' | 'watch');

/** What a body is in the middle of, as far as a face has something to say about it. */
export interface BodyCues {
  /** A dog has them by the shorts; they flail; or they cover what is left of the shorts. */
  held: boolean;
  startled: boolean;
  covers: boolean;
  labour: Labour | null;
  deed: Deed | null;
  /** What they show off, and how far on it is: for ever at its beginning, if it has no end. */
  emote: EmoteId | null;
  emoteShare: number;
  /** Under water, after a jump into it. */
  under: boolean;
  /** On the way into a ditch or out of it, or pulling somebody else out; null for neither. */
  tumbling: ExpressionId | null;
}

const LABOURS: Readonly<Record<Labour, ExpressionId>> = {
  dig: 'determined',
  pour: 'focused',
  cut: 'focused',
  taunt: 'taunting',
  belly: 'tired',
  sore: 'yelping',
  stroke: 'tender',
  wheel: 'focused',
  setup: 'focused',
  fold: 'focused',
};

const DEEDS: Readonly<Record<Deed, ExpressionId>> = {
  wave: 'happy',
  tease: 'taunting',
  throw: 'cheeky',
  kick: 'determined',
  point: 'happy',
  scold: 'angry',
  rouse: 'curious',
  stoop: 'focused',
  pluck: 'focused',
  whistle: 'breathless',
  lure: 'cheeky',
  watch: 'curious',
};

/** What somebody does with all of their mind. */
const ABSORBED: Readonly<Partial<Record<Posture, ExpressionId>>> = {
  ...{ praying: 'serene', kneeling: 'serene', offering: 'serene', reaching: 'serene' },
  ...{ counting: 'serene', dozing: 'serene', sorry: 'sorry', hauling: 'straining' },
  ...{ toppled: 'yelping', wishing: 'tender', wrapping: 'focused', dining: 'eating' },
  ...{ angling: 'focused', playing: 'focused', paddling: 'determined', lying: 'sleepy' },
  crafting: 'focused',
};

/** Faster than this through the water, in meters per second, is a race. */
const RACE = 1.7;
/** On wheels, from this share of full speed on, the wind is in one's face. */
const BREEZE = 0.35;

/**
 * Which face goes with what somebody is doing: what their body goes through comes first, then
 * what they do with their hands, then what is on their mind, and then how they move. Simulation
 * only.
 */
export class Feelings {
  /** How much breath running has cost, from 0 to 1; and whether they are still catching it. */
  #spent = 0;
  #winded = false;

  /** One step. Returns the face for it. */
  step(dt: number, body: Readonly<BodyCues>, motion: PlayerMotion): ExpressionId {
    this.#breathe(dt, motion);
    return this.#suffering(body) ?? this.#acting(body, motion) ?? this.#moving(motion);
  }

  #breathe(dt: number, { horizontalSpeed, riding, posture, afloat }: PlayerMotion): void {
    const effort = horizontalSpeed / PLAYER_CONFIG.sprintSpeed;
    const own = riding !== true && (posture ?? null) === null && (afloat ?? null) === null;
    if (own && effort > WINDED.effort) this.#spent = Math.min(this.#spent + dt / WINDED.after, 1);
    else this.#spent = Math.max(this.#spent - dt / WINDED.over, 0);
    if (this.#spent >= 1) this.#winded = true;
    else if (this.#spent <= 0) this.#winded = false;
  }

  #suffering({ held, startled, covers, tumbling }: Readonly<BodyCues>): ExpressionId | null {
    if (held) return 'yelping';
    if (tumbling) return tumbling;
    if (startled) return 'scared';
    return covers ? 'embarrassed' : null;
  }

  #acting(body: Readonly<BodyCues>, { posture, mood }: PlayerMotion): ExpressionId | null {
    const { labour, deed, emote, emoteShare, under } = body;
    if (labour) return LABOURS[labour];
    // A line is cast, and pulled in, in earnest.
    if (deed === 'throw' && posture === 'angling') return 'determined';
    if (deed) return DEEDS[deed];
    if (emote) {
      const face = faceOfEmote(emote, emoteShare);
      // Whoever is happy or proud shows a camera that with their eyes open.
      return mood === 'beaming' && (face === 'happy' || face === 'proud') ? mood : face;
    }
    if (under) return 'breathless';
    return posture ? (ABSORBED[posture] ?? null) : null;
  }

  #moving(motion: PlayerMotion): ExpressionId {
    const { mood, posture, creeping, armful, afloat, ringed, plunging } = motion;
    if (mood) return mood;
    const { horizontalSpeed: speed, grounded, riding } = motion;
    if (posture === 'perched' || posture === 'pillion') return 'happy';
    if (creeping === true || armful === true) return 'cheeky';
    if (plunging === true) return 'laughing';
    if ((afloat ?? null) !== null) {
      if (ringed === true) return 'happy';
      return speed > RACE ? 'determined' : 'calm';
    }
    const effort = speed / PLAYER_CONFIG.sprintSpeed;
    if (riding === true) return effort > BREEZE ? 'happy' : 'calm';
    if (effort > WINDED.effort || !grounded) return 'eager';
    return this.#winded && effort < WINDED.rests ? 'tired' : 'calm';
  }
}

/** The face of a gesture that is so far on, from 0 to 1. */
export function faceOfEmote(emote: EmoteId, share: number): ExpressionId {
  const faces = EMOTE_FACES[emote];
  if (typeof faces === 'string') return faces;
  let now = faces[0]?.[1] ?? 'calm';
  for (const [from, face] of faces) if (share >= from) now = face;
  return now;
}
