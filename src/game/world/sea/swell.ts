/** How the sea moves: long, low waves that roll in and die away on the sand. In meters, seconds. */
export const SWELL = {
  /** How high they are at the edge and far out, and where they have grown to that. */
  edge: 0.05,
  open: 0.17,
  grown: 34,
  /** The one that breaks: how close its crests follow each other, and how fast it comes in. */
  length: 0.4,
  pace: 0.85,
  /** A slower one runs in at an angle to it. */
  cross: { length: 0.17, aside: 0.1, pace: 0.55, share: 0.6 },
} as const;

/** How far the sea stands above or below its level, so far out from the still water's edge. */
export function swellAt(out: number, z: number, time: number): number {
  const { edge, open, grown, length, pace, cross } = SWELL;
  const t = Math.min(Math.max(out / grown, 0), 1);
  const high = edge + (open - edge) * t * t * (3 - 2 * t);
  return (
    high *
    (Math.sin(out * length + time * pace + Math.sin(z * 0.06) * 1.2) +
      cross.share * Math.sin(out * cross.length + z * cross.aside + time * cross.pace))
  );
}

/** Out here a wave tips over. */
const BREAKS_AT = 3;

/** How many waves have broken along the shore by a time of the clock that moves the sea. */
export function wavesBroken(z: number, time: number): number {
  const phase = BREAKS_AT * SWELL.length + time * SWELL.pace + Math.sin(z * 0.06) * 1.2;
  return Math.floor((phase - Math.PI / 2) / (Math.PI * 2));
}

const decimal = (value: number): string => value.toFixed(4);

/** The same for the shader that moves the sheet: how high it stands, and where its crests are. */
export const SWELL_GLSL = /* glsl */ `
float swellPhase(float out_, float z, float time) {
  return out_ * ${decimal(SWELL.length)} + time * ${decimal(SWELL.pace)} + sin(z * 0.06) * 1.2;
}
float swellAt(float out_, float z, float time) {
  float high = mix(${decimal(SWELL.edge)}, ${decimal(SWELL.open)}, smoothstep(0.0, ${decimal(SWELL.grown)}, out_));
  float crossing = sin(out_ * ${decimal(SWELL.cross.length)} + z * ${decimal(SWELL.cross.aside)} + time * ${decimal(SWELL.cross.pace)});
  return high * (sin(swellPhase(out_, z, time)) + ${decimal(SWELL.cross.share)} * crossing);
}
`;
