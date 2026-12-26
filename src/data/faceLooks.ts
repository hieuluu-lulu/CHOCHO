/** Something small that only this face has. */
export type FaceMark =
  | 'freckles'
  | 'plaster'
  | 'mole'
  | 'lashes'
  | 'earrings'
  | 'spectacles'
  | 'smudge'
  | 'stubble'
  | 'forehead-lines'
  | 'crow-feet'
  | 'laugh-lines';

/**
 * The face of one person: nobody in the village shares theirs. Lengths are in meters on a child's
 * head, sizes are factors of the usual one. The figure in the world is built from this in
 * `game/entities/Figure/figureFace.ts`, and the portrait beside a line in
 * `ui/components/SpeakerPortrait.tsx`.
 */
export interface FaceLook {
  readonly head: { readonly width: number; readonly height: number };
  /** How much fuller than a plain egg the cheeks and the jaw are; below zero they are hollow. */
  readonly cheeks: number;
  readonly jaw: number;
  readonly ears: number;
  readonly eyes: {
    readonly kind: 'round' | 'almond' | 'narrow' | 'smiling';
    readonly size: number;
    /** From the middle of the face to the middle of an eye. */
    readonly apart: number;
  };
  readonly brows: {
    readonly thick: number;
    readonly length: number;
    /** How far the outer ends are turned up, in radians. */
    readonly tilt: number;
    /** How much higher than the left one the right one is raised. */
    readonly cocked: number;
  };
  readonly nose: { readonly kind: 'button' | 'broad' | 'long'; readonly size: number };
  /** `gapped` laughs with a tooth missing; `betel` has lips red from chewing and few teeth. */
  readonly mouth: 'grin' | 'gapped' | 'smile' | 'lips' | 'smirk' | 'betel';
  readonly beard: 'none' | 'brush' | 'long';
  /** Size of the red on the cheeks; 0 for none. */
  readonly blush: number;
  readonly marks: readonly FaceMark[];
}

export const FACE_LOOKS = {
  /** The player: round and open, a sticking plaster from the last adventure. */
  player: {
    head: { width: 1, height: 1 },
    cheeks: 0.07,
    jaw: 0,
    ears: 1,
    eyes: { kind: 'round', size: 1, apart: 0.115 },
    brows: { thick: 0.01, length: 0.055, tilt: 0.12, cocked: 0 },
    nose: { kind: 'button', size: 1 },
    mouth: 'grin',
    beard: 'none',
    blush: 1,
    marks: ['plaster'],
  },
  /** Tí: long and lively, ears that stick out, freckles, one brow up and a tooth missing. */
  ti: {
    head: { width: 0.92, height: 1.05 },
    cheeks: 0.02,
    jaw: -0.05,
    ears: 1.45,
    eyes: { kind: 'round', size: 0.86, apart: 0.1 },
    brows: { thick: 0.015, length: 0.055, tilt: 0.06, cocked: 0.034 },
    nose: { kind: 'button', size: 1.35 },
    mouth: 'gapped',
    beard: 'none',
    blush: 0,
    marks: ['freckles'],
  },
  /** Na: a heart-shaped face with a small chin, big eyes with lashes and rosy cheeks. */
  na: {
    head: { width: 1.02, height: 0.98 },
    cheeks: 0.08,
    jaw: -0.14,
    ears: 0.85,
    eyes: { kind: 'round', size: 1.18, apart: 0.122 },
    brows: { thick: 0.0065, length: 0.045, tilt: -0.16, cocked: 0 },
    nose: { kind: 'button', size: 0.75 },
    mouth: 'smile',
    beard: 'none',
    blush: 1.35,
    marks: ['lashes'],
  },
  /** Bác Tư: broad and square, spectacles on a big nose over a thick moustache. */
  bacTu: {
    head: { width: 0.99, height: 1.06 },
    cheeks: 0.05,
    jaw: 0.14,
    ears: 1.15,
    eyes: { kind: 'round', size: 0.68, apart: 0.112 },
    brows: { thick: 0.017, length: 0.06, tilt: -0.1, cocked: 0 },
    nose: { kind: 'broad', size: 1.2 },
    mouth: 'smile',
    beard: 'brush',
    blush: 0.9,
    marks: ['spectacles', 'forehead-lines'],
  },
  /** Cô Hạnh: a fine oval, almond eyes, painted lips, a beauty spot and earrings. */
  coHanh: {
    head: { width: 0.93, height: 1.03 },
    cheeks: 0.05,
    jaw: -0.09,
    ears: 0.85,
    eyes: { kind: 'almond', size: 1, apart: 0.112 },
    brows: { thick: 0.007, length: 0.062, tilt: -0.14, cocked: 0 },
    nose: { kind: 'long', size: 0.75 },
    mouth: 'lips',
    beard: 'none',
    blush: 1,
    marks: ['lashes', 'mole', 'earrings'],
  },
  /** Chú Bảy: a jaw like an anvil, unshaven, heavy straight brows, and oil on his cheek. */
  chuBay: {
    head: { width: 0.94, height: 1.08 },
    cheeks: 0,
    jaw: 0.2,
    ears: 1.1,
    eyes: { kind: 'narrow', size: 1.05, apart: 0.108 },
    brows: { thick: 0.018, length: 0.07, tilt: -0.04, cocked: 0.02 },
    nose: { kind: 'broad', size: 0.95 },
    mouth: 'smirk',
    beard: 'none',
    blush: 0,
    marks: ['stubble', 'smudge'],
  },
  /** Bà Sáu: small and round as a bun, eyes gone in a smile, lips red with betel. */
  baSau: {
    head: { width: 1.07, height: 0.95 },
    cheeks: 0.16,
    jaw: 0.04,
    ears: 1.05,
    eyes: { kind: 'smiling', size: 1.05, apart: 0.12 },
    brows: { thick: 0.008, length: 0.05, tilt: -0.2, cocked: 0 },
    nose: { kind: 'broad', size: 0.8 },
    mouth: 'betel',
    beard: 'none',
    blush: 1.2,
    marks: ['crow-feet', 'laugh-lines', 'earrings'],
  },
  /** Ông Lái: long and lean from the wind on the river, white brows and a long white beard. */
  ongLai: {
    head: { width: 0.9, height: 1.08 },
    cheeks: -0.05,
    jaw: -0.07,
    ears: 1.25,
    eyes: { kind: 'narrow', size: 0.95, apart: 0.1 },
    brows: { thick: 0.018, length: 0.068, tilt: -0.24, cocked: 0 },
    nose: { kind: 'long', size: 1.25 },
    mouth: 'smile',
    beard: 'long',
    blush: 0.7,
    marks: ['crow-feet', 'laugh-lines'],
  },
  /** Mẹ: a soft oval with the player's own round eyes, and a smile that has waited all day. */
  mother: {
    head: { width: 0.99, height: 1.01 },
    cheeks: 0.11,
    jaw: -0.05,
    ears: 0.95,
    eyes: { kind: 'round', size: 1.02, apart: 0.114 },
    brows: { thick: 0.009, length: 0.056, tilt: -0.14, cocked: 0 },
    nose: { kind: 'button', size: 0.95 },
    mouth: 'smile',
    beard: 'none',
    blush: 1.25,
    marks: ['earrings', 'laugh-lines'],
  },
  /** Ba: a long brown face from the fields, thick brows, the grin that the player has from him. */
  father: {
    head: { width: 0.96, height: 1.05 },
    cheeks: 0.03,
    jaw: 0.1,
    ears: 1.2,
    eyes: { kind: 'almond', size: 0.9, apart: 0.114 },
    brows: { thick: 0.016, length: 0.066, tilt: -0.08, cocked: 0 },
    nose: { kind: 'long', size: 1 },
    mouth: 'grin',
    beard: 'none',
    blush: 0.4,
    marks: ['stubble', 'laugh-lines'],
  },
  /** Tèo: a wedge of a face, brows pulled down over the ball, a plaster and a smirk. */
  teo: {
    head: { width: 0.95, height: 1.02 },
    cheeks: -0.02,
    jaw: 0.08,
    ears: 1.3,
    eyes: { kind: 'narrow', size: 1.15, apart: 0.113 },
    brows: { thick: 0.016, length: 0.062, tilt: 0.2, cocked: 0.012 },
    nose: { kind: 'long', size: 0.9 },
    mouth: 'smirk',
    beard: 'none',
    blush: 0.6,
    marks: ['smudge', 'freckles'],
  },
  /** Bờm: as round as the ball he waits for, sleepy eyes and a tooth missing. */
  bom: {
    head: { width: 1.1, height: 0.97 },
    cheeks: 0.18,
    jaw: 0.1,
    ears: 0.95,
    eyes: { kind: 'almond', size: 0.8, apart: 0.128 },
    brows: { thick: 0.012, length: 0.048, tilt: -0.08, cocked: 0 },
    nose: { kind: 'broad', size: 0.7 },
    mouth: 'gapped',
    beard: 'none',
    blush: 1.5,
    marks: ['mole'],
  },
  /** Nô: small, wide awake, spectacles held on with a string so that they survive a save. */
  no: {
    head: { width: 0.97, height: 0.94 },
    cheeks: 0.1,
    jaw: -0.08,
    ears: 1.55,
    eyes: { kind: 'round', size: 1.08, apart: 0.108 },
    brows: { thick: 0.009, length: 0.05, tilt: 0.02, cocked: 0.022 },
    nose: { kind: 'button', size: 0.85 },
    mouth: 'grin',
    beard: 'none',
    blush: 0.8,
    marks: ['spectacles'],
  },
} as const satisfies Record<string, FaceLook>;
