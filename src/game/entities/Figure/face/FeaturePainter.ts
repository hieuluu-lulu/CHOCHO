import { MathUtils } from 'three';
import { EXPRESSIONS, type FaceShape } from '../../../../data/expressions';
import type { Brush, Dab, FaceSheet } from './faceSheet';
import { EYES, GRAINS, MOUTHS, stubbleOf, type FaceGrain, type FaceStyle } from './faceTraits';

const { clamp, lerp, smoothstep } = MathUtils;
const { PI, abs, max, min, sin, sqrt } = Math;

/** Where things are on the usual head, in meters from its middle. */
const EYE = { y: -0.02, line: 0.0062, reach: 1.1 } as const;
/** How far the middle of an eye stands out. */
const SWELL = 0.005;
const BROW_Y = 0.074;
const MOUTH = { y: -0.124, width: 0.07, open: 0.066, line: 0.0054 } as const;
/** Under a moustache the mouth is lower, and lines are thicker on a face that is seen from afar. */
const UNDER_MOUSTACHE = -0.15;
const FROM_AFAR = 1.35;
const STUBBLE = 0.0055;
/** A line that is thinner than this is none. */
const HAIR = 1e-4;
const CHEEK = { x: 0.2, y: -0.09, width: 0.046, height: 0.029 } as const;
/** Where a cheek bulges: beside the mouth, clear of a plaster. */
const PUFF = { x: 0.142, y: -0.142, radius: 0.078, height: 0.05 } as const;
const TEMPLE = { x: -0.206, y: 0.058 } as const;
/** From the skin up, layer on layer: what is painted later lies over what was painted before. */
const LAYER = {
  cheek: 0.002,
  first: 0.0028,
  second: 0.0038,
  third: 0.0048,
  line: 0.0058,
} as const;

/** Tones that follow from no colour of the look. */
const TONES = { white: '#FFFDF6', lip: '#5C211C', tear: '#7CCBF2', glint: '#FFFFFF' } as const;

type Side = -1 | 1;

function lay(
  sheet: FaceSheet,
  color: string,
  points: readonly [number, number] | null,
  brush: Brush,
): void {
  if (points) sheet.patch(color, points[0], points[1], brush);
}

/** The rounded edge of something, from its middle to either end. */
const bow = (u: number): number => sqrt(max(1 - u * u, 0));
/** A line that keeps its width up to its rounded ends. */
const blunt = (u: number): number => sqrt(max(1 - u ** 8, 0));

/**
 * Paints brows, eyes, cheeks and a mouth in whatever shape they are in. The brushes are made once
 * and read what they need from here: a face is painted anew in most frames, and nothing is
 * allocated for that.
 */
export class FeaturePainter {
  readonly #look: FaceStyle;
  readonly #grain: (typeof GRAINS)[FaceGrain];
  readonly #eye: { readonly width: number; readonly height: number };
  readonly #mouth: (typeof MOUTHS)[keyof typeof MOUTHS];
  readonly #mouthY: number;
  /** How thick lines are, and the lips. */
  readonly #line: number;
  readonly #lip: number;
  /** The mouth lies on whatever grows round it. */
  readonly #stubble: number;
  readonly #cheeks: string;
  #shape: FaceShape = EXPRESSIONS.calm.shape;
  /** How far the eyes are open just now, a blink included; and since when the face is alive. */
  #lid = 1;
  #time = 0;
  /** How a shut eye is drawn: whoever has laughing eyes shuts them with every smile. */
  #arc = 0;
  /** Cheeks full of air, which a face in a crowd is not painted finely enough for. */
  #puffed = 0;
  /** Which eye, brow or cheek is being painted. */
  #side: Side = 1;
  #lash = 0;
  /** Upper and lower edge of an eye, at the last spot that was asked for. */
  #top = 0;
  #bottom = 0;

  constructor(look: FaceStyle, grain: FaceGrain = 'fine') {
    this.#look = look;
    this.#grain = GRAINS[grain];
    const { size, kind } = look.face.eyes;
    const [width, height] = EYES[kind];
    this.#eye = { width: width * size, height: height * size };
    this.#mouth = MOUTHS[look.face.mouth];
    this.#mouthY = look.face.beard === 'none' ? MOUTH.y : UNDER_MOUSTACHE;
    this.#line = grain === 'plain' ? FROM_AFAR : 1;
    this.#lip = MOUTH.line * Math.max(this.#line, this.#mouth.lips?.thick ?? 1);
    const unshaven = look.face.marks.includes('stubble');
    this.#stubble = unshaven ? STUBBLE : 0;
    this.#cheeks = unshaven ? stubbleOf(look.colors) : look.colors.skin;
    this.set(this.#shape, 1, 0);
  }

  /** `blink` is how much of the open eye is left, from 0 to 1. */
  set(shape: FaceShape, blink: number, time: number): void {
    this.#shape = shape;
    this.#time = time;
    const smiles = this.#look.face.eyes.kind === 'smiling';
    const pleased = smiles ? smoothstep(shape.smile, 0, 0.5) * (1 - min(shape.wide, 1)) : 0;
    this.#lid = shape.lid * blink * (1 - pleased);
    this.#arc = lerp(shape.arc, 1, pleased);
    this.#puffed = this.#grain.puff ? shape.puff : 0;
  }

  readonly paint = (sheet: FaceSheet): void => {
    const { colors } = this.#look;
    const grain = this.#grain;
    for (const side of [-1, 1] as const) {
      this.#side = side;
      lay(sheet, this.#cheeks, grain.puff, this.#puff);
      lay(sheet, colors.blush, grain.blush, this.#blush);
      lay(sheet, TONES.white, grain.eye, this.#white);
      lay(sheet, colors.eye, grain.eye, this.#iris);
      lay(sheet, TONES.white, grain.shine, this.#catchlight);
      lay(sheet, TONES.white, grain.glimmer, this.#glimmer);
      lay(sheet, colors.eye, grain.lid, this.#upperLid);
      lay(sheet, colors.eye, grain.lid, this.#lowerLid);
      if (this.#look.face.marks.includes('lashes'))
        for (const which of [0, 1]) {
          this.#lash = which;
          lay(sheet, colors.eye, grain.lash, this.#lashes);
        }
      lay(sheet, TONES.tear, grain.tear, this.#tear);
      lay(sheet, colors.hair, grain.brow, this.#brow);
    }
    const lip = this.#mouth.lips?.color ?? TONES.lip;
    lay(sheet, colors.mouth, grain.gape, this.#gape);
    for (const side of [-1, 1] as const) {
      this.#side = side;
      lay(sheet, TONES.white, grain.teeth, this.#teeth);
    }
    lay(sheet, TONES.lip, grain.clench, this.#clench);
    lay(sheet, lip, grain.lip, this.#lowerLip);
    lay(sheet, colors.tongue, grain.tongue, this.#tongue);
    lay(sheet, lip, grain.lip, this.#upperLip);
    lay(sheet, TONES.tear, grain.sweat, this.#sweat);
    lay(sheet, TONES.glint, grain.glint, this.#sweatGlint);
  };

  // --- cheeks

  /** How far a cheek bulges at a spot, from 0 to 1. */
  #bulge(x: number, y: number): number {
    if (this.#puffed <= 0) return 0;
    const [across, up] = [abs(x) - PUFF.x, y - PUFF.y];
    const away = (across * across + up * up) / PUFF.radius ** 2;
    return away >= 1 ? 0 : (1 - away) ** 1.4;
  }

  /** Puts a spot onto a cheek, bulging or not. */
  #onCheek(dab: Dab, layer: number): void {
    dab.proud = layer + this.#bulge(dab.x, dab.y) * this.#puffed * PUFF.height;
  }

  /** The same, for a mouth. */
  #onLips(dab: Dab, layer: number): void {
    this.#onCheek(dab, layer + this.#stubble);
  }

  readonly #puff: Brush = (u, v, dab) => {
    // A square of points, pulled in to a disc.
    const reach = max(abs(u), abs(v)) / (Math.hypot(u, v) || 1);
    const [across, up] = [u * reach, v * reach];
    dab.x = this.#side * PUFF.x + across * PUFF.radius;
    dab.y = PUFF.y + up * PUFF.radius;
    const puff = this.#puffed;
    // Flat cheeks need none: it lies under the skin.
    this.#onCheek(dab, puff > 0.02 ? 0.0006 : -0.02);
    // It runs out into the cheek without an edge.
    const steep = puff * 1.7 * max(1 - across * across - up * up, 0);
    [dab.slopeX, dab.slopeY] = [across * steep, up * steep];
  };

  readonly #blush: Brush = (u, v, dab) => {
    const { blush } = this.#shape;
    // Cheeks that are never red still flush with anger, or shame.
    // On whoever has not shaved, nothing else is to be seen, and that only on a flat cheek.
    const flush = clamp((blush - 1) * 1.2, 0, 0.8);
    const shaven = this.#stubble === 0;
    const size = shaven ? max(this.#look.face.blush, flush) : flush * (1 - min(this.#puffed, 1));
    const more = lerp(0.55, 1, min(blush, 1)) * (1 + max(blush - 1, 0) * 0.45);
    // On a cheek that bulges, the red is where it bulges most.
    const puff = this.#puffed;
    const full = min(puff, 1);
    const [x, y] = [lerp(CHEEK.x, PUFF.x + 0.014, full), lerp(CHEEK.y, PUFF.y + 0.012, full)];
    dab.x = this.#side * x + u * CHEEK.width * size * more;
    // Eyes that are wide open need the room.
    dab.y = y - clamp(this.#shape.wide, 0, 1) * 0.012;
    dab.y += v * bow(u) * lerp(CHEEK.height, CHEEK.width, full * 0.6) * size * more;
    this.#onCheek(dab, LAYER.cheek + this.#stubble + puff * 0.003);
  };

  // --- eyes

  /** Works out the edges of the open eye at `u`, from its left corner to its right one. */
  #open(u: number): void {
    const { height } = this.#eye;
    const { cheek, wink, browTilt } = this.#shape;
    const arc = this.#arc;
    const lid = this.#side < 0 ? this.#lid * (1 - wink) : this.#lid;
    const laughs = this.#side < 0 ? lerp(arc, 1, wink) : arc;
    const inside = clamp(u, -1, 1);
    const round = bow(inside);
    // Where the lids meet: pushed up by a laugh, or hanging down.
    const shut = laughs * height * 0.36 * (0.55 - u * u) - (laughs < 0 ? height * 0.1 : 0);
    // A lid that comes down slants with its brow, and is round as the eye under it.
    const slant = browTilt * 0.34 * this.#side * inside * (1 - min(lid, 1)) * 2;
    const level = lerp(shut / height, 1.12, min(lid, 1)) - slant;
    const top = lerp(min(round, level), round * min(level, 1), 0.45) * max(lid, 1) * height;
    const rise = lerp(-1.12, 0.1, cheek);
    const bottom = lerp(max(-round, rise), round * max(rise, -1), 0.45) * height;
    const awake = smoothstep(lid, 0, 0.3);
    this.#top = lerp(shut, top, awake);
    this.#bottom = lerp(shut, max(min(bottom, top), -height), awake);
  }

  /** The middle of this eye. */
  get #eyeX(): number {
    return this.#side * this.#look.face.eyes.apart;
  }

  readonly #white: Brush = (u, v, dab) => {
    this.#open(u);
    // Eyes that are all dark have none that shows: it stays inside.
    const size = lerp(0.94, 1, min(this.#shape.wide * 4, 1));
    dab.x = this.#eyeX + u * this.#eye.width * size;
    dab.y = EYE.y + lerp(this.#bottom, this.#top, (v + 1) / 2) * size;
    dab.proud = LAYER.first + bow(u) * bow(v) * SWELL;
  };

  /** Fills an ellipse as far as the lids let it be seen. */
  #within(dab: Dab, u: number, v: number, x: number, y: number, wide: number, high: number): void {
    const { width } = this.#eye;
    const at = clamp(x + u * wide, -width, width);
    this.#open(at / width);
    const half = bow(u) * high;
    const [low, up] = [max(y - half, this.#bottom), min(y + half, this.#top)];
    dab.x = this.#eyeX + at;
    dab.y = EYE.y + lerp(low, max(low, up), (v + 1) / 2);
  }

  /** How large the dark of the eye is, against all of it. */
  get #pupil(): number {
    return lerp(1.04, 0.5, clamp(this.#shape.wide, 0, 1));
  }

  readonly #iris: Brush = (u, v, dab) => {
    const { width, height } = this.#eye;
    const { lookX, lookY } = this.#shape;
    const size = this.#pupil;
    this.#within(dab, u, v, lookX * 0.011, lookY * 0.012, width * size, height * size);
    // However small it is, it lies on the white, which is round itself.
    const [x, y] = [dab.x - this.#eyeX, dab.y - EYE.y];
    const up = (2 * y - this.#top - this.#bottom) / max(this.#top - this.#bottom, 1e-6);
    const under = bow(x / width) * bow(up) * SWELL;
    dab.proud = LAYER.second + under + bow(u) * bow(v) * 0.001;
  };

  readonly #catchlight: Brush = (u, v, dab) => {
    const { width, height } = this.#eye;
    const { lookX, lookY } = this.#shape;
    const size = this.#pupil;
    const [x, y] = [lookX * 0.014 - width * 0.3 * size, lookY * 0.014 + height * 0.36 * size];
    this.#within(dab, u, v, x, y, height * 0.25 * size, height * 0.25 * size);
    dab.proud = LAYER.third + 0.006;
  };

  readonly #glimmer: Brush = (u, v, dab) => {
    const { width, height } = this.#eye;
    const { lookX, lookY } = this.#shape;
    const size = this.#pupil;
    const [x, y] = [lookX * 0.014 + width * 0.32 * size, lookY * 0.014 - height * 0.34 * size];
    // In an eye that is all white round a small dark there is no room for it.
    const small = height * 0.11 * size * (1 - clamp(this.#shape.wide * 2, 0, 1));
    this.#within(dab, u, v, x, y, small, small);
    dab.proud = LAYER.third + 0.006;
  };

  /** A lid as a line: along the edge of the eye, or one stroke of > and <. */
  #lidLine(dab: Dab, u: number, v: number, upper: boolean, thick: number): void {
    const { width, height } = this.#eye;
    const { squeeze } = this.#shape;
    this.#open(u);
    const edge = upper ? this.#top : this.#bottom;
    // 0 at the outer corner, 1 beside the nose, where the two strokes meet.
    const inner = (1 - this.#side * u) / 2;
    const stroke = (upper ? 1 : -1) * height * 0.46 * (1 - inner);
    // A shut lid reaches past the corners; round an open eye it is the edge of it.
    const shut = 1 - smoothstep(this.#top - this.#bottom, 0, height * 0.5);
    dab.x = this.#eyeX + u * width * lerp(lerp(1, EYE.reach, shut), 0.95, squeeze);
    dab.y = EYE.y + lerp(edge, stroke, squeeze) + v * thick * this.#line * blunt(u);
    dab.proud = thick > HAIR ? LAYER.line + (1 - v * v) * 0.003 : -0.02;
  }

  readonly #upperLid: Brush = (u, v, dab) => {
    // Over a wide open eye it is hardly more than its edge.
    const open = smoothstep(
      this.#side < 0 ? this.#lid * (1 - this.#shape.wink) : this.#lid,
      0.1,
      1,
    );
    this.#lidLine(
      dab,
      u,
      v,
      true,
      EYE.line * lerp(1.25, lerp(0.62, 1, min(this.#shape.wide, 1)), open),
    );
  };

  readonly #lowerLid: Brush = (u, v, dab) => {
    const { squeeze, wide } = this.#shape;
    const thick = max(squeeze * 1.25, clamp(wide, 0, 1) * 0.75);
    this.#lidLine(dab, u, v, false, EYE.line * thick);
  };

  /** Two at the outer corner, which go down with the lid. */
  readonly #lashes: Brush = (u, v, dab) => {
    const { width, height } = this.#eye;
    const { squeeze } = this.#shape;
    const [at, angle] = this.#lash === 0 ? [0.96, 0.4] : [0.74, 0.85];
    this.#open(at * this.#side);
    const opened = smoothstep(this.#top - this.#bottom, 0, height * 0.6);
    const [out, up] = [Math.cos(angle * opened), sin(angle * opened)];
    // From the lid outwards, which is to the left on the left.
    const from = (u * this.#side + 1) / 2;
    const along = from * 0.024;
    const thick = v * 0.0042 * (1 - from * 0.7);
    dab.x = this.#eyeX + this.#side * (width * at + along * out - thick * up);
    dab.y = EYE.y + this.#top * (1 - squeeze) + along * up + thick * out;
    dab.proud = LAYER.line + 0.002;
  };

  /** A stream from the eye down the cheek, with a fat drop at its end that keeps running. */
  readonly #tear: Brush = (u, v, dab) => {
    const { tears } = this.#shape;
    const down = (1 - v) / 2;
    const run = 0.5 + 0.5 * sin(this.#time * 7 - down * 9);
    const wide = (0.0075 + 0.006 * down ** 2 + 0.002 * run) * min(tears * 2, 1);
    const thin = down > 0.88 ? bow((down - 0.88) / 0.12) : 1;
    dab.x = this.#side * (0.128 + down * 0.012) + u * wide * thin;
    dab.y = EYE.y - this.#eye.height * 0.3 - down * 0.13 * tears;
    this.#onCheek(dab, tears > 0.02 ? LAYER.line + 0.003 * (1 - u * u) : -0.02);
  };

  readonly #brow: Brush = (u, v, dab) => {
    const { brows } = this.#look.face;
    const { browLift, browTilt, browCock } = this.#shape;
    const half = brows.length / 2 + brows.thick;
    const side = this.#side;
    const outer = u * side;
    const tilt = brows.tilt - browTilt * 0.52;
    const lift = browLift * 0.016 + side * (brows.cocked / 2 + browCock * 0.012);
    const arch = 0.007 * (1 - u * u);
    dab.x = this.#eyeX + u * half;
    dab.y = BROW_Y + lift + outer * half * sin(tilt) + arch;
    dab.y += v * brows.thick * this.#line * blunt(u) * lerp(1.05, 0.72, (outer + 1) / 2);
    dab.proud = LAYER.second + (1 - v * v) * blunt(u) * 0.006;
    dab.slopeY = v * 0.35;
  };

  // --- mouth

  /** Half the width of the mouth, and how far it opens. */
  get #gapeWidth(): number {
    return MOUTH.width * max(this.#shape.mouthWidth, 0.05);
  }

  /** The line on which the lips meet when it is shut. */
  #seam(u: number): number {
    const { smile, skew, wobble } = this.#shape;
    const corners = smile * 0.017 * (u * u - 0.3);
    const tilt = skew + (this.#mouth.skew ?? 0) * max(smile, 0);
    return corners + tilt * 0.012 * u + wobble * 0.0055 * sin(u * PI * 2.5 + 0.6);
  }

  #upper(u: number): number {
    const { mouthOpen, round } = this.#shape;
    return this.#seam(u) + max(mouthOpen, 0) * MOUTH.open * bow(u) * lerp(0.06, 0.5, round);
  }

  #lower(u: number): number {
    const { mouthOpen, round } = this.#shape;
    return this.#seam(u) - max(mouthOpen, 0) * MOUTH.open * bow(u) * lerp(0.94, 0.5, round);
  }

  /** How deep the upper teeth hang at `u`. */
  #bite(u: number): number {
    const all = this.#upper(u) - this.#lower(u);
    const { teeth } = this.#shape;
    if (teeth > 0.6) return all * smoothstep(teeth, 0, 0.9);
    return min(teeth * 0.05, all * 0.7);
  }

  readonly #gape: Brush = (u, v, dab) => {
    dab.x = u * this.#gapeWidth;
    dab.y = this.#mouthY + lerp(this.#lower(u), this.#upper(u), (v + 1) / 2);
    this.#onLips(dab, LAYER.first);
  };

  /** The upper ones of one side; whoever has lost some shows it. */
  readonly #teeth: Brush = (u, v, dab) => {
    const [from, to] = this.#mouth.teeth[this.#side < 0 ? 0 : 1];
    const at = lerp(from, to, (u + 1) / 2);
    const top = this.#upper(at);
    dab.x = at * this.#gapeWidth;
    dab.y = this.#mouthY + top - ((1 - v) / 2) * this.#bite(at);
    this.#onLips(dab, LAYER.third);
  };

  /** Between clenched teeth. */
  readonly #clench: Brush = (u, v, dab) => {
    const at = u * 0.8;
    const thick =
      0.0026 * smoothstep(this.#shape.teeth, 0.6, 1) * min(this.#shape.mouthOpen * 5, 1);
    dab.x = at * this.#gapeWidth;
    dab.y = this.#mouthY + (this.#upper(at) + this.#lower(at)) / 2 + v * thick * blunt(u);
    this.#onLips(dab, thick > HAIR ? LAYER.line : -0.02);
  };

  readonly #tongue: Brush = (u, v, dab) => {
    const { tongue, tongueOut, mouthOpen } = this.#shape;
    const at = u * 0.56;
    const [low, high] = [this.#lower(at), this.#upper(at)];
    const lies = min(tongue * 0.42, 0.7) * (high - low) * bow(u);
    const out = tongueOut * 0.036 * bow(u);
    const top = low + max(lies, tongueOut * 0.003);
    dab.x = at * this.#gapeWidth * lerp(1, 0.86, tongueOut);
    dab.y = this.#mouthY + lerp(low - out, top, (v + 1) / 2);
    const seen = tongueOut > 0.02 || (tongue > 0.02 && mouthOpen > 0.02);
    const layer = lerp(LAYER.second, LAYER.line + 0.004, min(tongueOut * 3, 1));
    this.#onLips(dab, seen ? layer + bow(u) * bow(v) * 0.004 * tongueOut : -0.02);
  };

  readonly #upperLip: Brush = (u, v, dab) => {
    dab.x = u * this.#gapeWidth * 1.06;
    dab.y = this.#mouthY + this.#upper(u) + v * this.#lip * blunt(u);
    this.#onLips(dab, LAYER.line + 0.005);
  };

  readonly #lowerLip: Brush = (u, v, dab) => {
    dab.x = u * this.#gapeWidth * 1.06;
    dab.y = this.#mouthY + this.#lower(u) + v * this.#lip * blunt(u) * 0.8;
    this.#onLips(dab, LAYER.line);
  };

  // --- sweat

  /** A drop on the temple that swells, slides down and starts over. */
  #drop(dab: Dab, u: number, v: number, size: number): void {
    const at = this.#shape.sweat > 0 ? (this.#time * 0.55) % 1 : 0;
    const slide = smoothstep(at, 0.35, 1) * 0.06;
    const grown = smoothstep(at, 0, 0.25) * (1 - smoothstep(at, 0.88, 1)) * this.#shape.sweat;
    const up = (v + 1) / 2;
    // Pointed at the top, round below.
    const wide = up < 0.4 ? bow(1 - up / 0.4) : (1 - (up - 0.4) / 0.6) ** 1.3;
    dab.x = TEMPLE.x + u * wide * 0.021 * size * grown;
    dab.y = TEMPLE.y - slide + (up - 0.4) * 0.068 * size * grown;
    dab.proud = grown > 0.02 ? LAYER.line + bow(u) * bow(v) * 0.008 * size : -0.02;
  }

  readonly #sweat: Brush = (u, v, dab) => {
    this.#drop(dab, u, v, 1);
  };

  readonly #sweatGlint: Brush = (u, v, dab) => {
    this.#drop(dab, u, v, 0.34);
    dab.x -= 0.004;
    if (dab.proud > 0) dab.proud += 0.007;
  };
}
