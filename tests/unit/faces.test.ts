import { Color, SkinnedMesh, type BufferAttribute, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { EXPRESSION_COUNT } from '../../shared/village';
import {
  EXPRESSION_IDS,
  EXPRESSIONS,
  FACE_PARTS,
  type ExpressionId,
} from '../../src/data/expressions';
import { EMOTE_FACES } from '../../src/data/feelings';
import { FIGURE_LOOKS, type FigureLookId } from '../../src/data/figureLooks';
import { createFolkLook } from '../../src/data/folk';
import { createToneRamp } from '../../src/game/entities/celShading';
import { FaceMind } from '../../src/game/entities/Figure/face/FaceMind';
import { planFace, type Dab } from '../../src/game/entities/Figure/face/faceSheet';
import { FeaturePainter } from '../../src/game/entities/Figure/face/FeaturePainter';
import { Figure } from '../../src/game/entities/Figure/Figure';
import { FigureCrew } from '../../src/game/entities/Figure/FigureCrew';
import { faceModelOf, folkMember } from '../../src/game/entities/Folk/folkFace';

const DT = 1 / 60;
const LOOKS = Object.keys(FIGURE_LOOKS) as FigureLookId[];
const STUDENT = createFolkLook({ seed: 4, task: 'stroll', hat: 'none', hold: 'none' });

/** What a face looks like once it has settled: the points of each patch, by its colour. */
function painted(painter: FeaturePainter, id: ExpressionId) {
  painter.set(EXPRESSIONS[id].shape, 1, 0.4);
  const patches: { color: string; points: Dab[] }[] = [];
  painter.paint({
    patch(color, across, up, brush) {
      const points: Dab[] = [];
      for (let row = 0; row < up; row += 1)
        for (let column = 0; column < across; column += 1) {
          const dab: Dab = { x: 0, y: 0, proud: 0, slopeX: 0, slopeY: 0 };
          brush((column / (across - 1)) * 2 - 1, (row / (up - 1)) * 2 - 1, dab);
          points.push(dab);
        }
      patches.push({ color, points });
    },
  });
  return patches;
}

const heightOf = (points: readonly Dab[]): number => {
  const all = points.map(({ y }) => y);
  return Math.max(...all) - Math.min(...all);
};

/** How far the inner ends of the brows are over the outer ones: whoever is cross has them down. */
function browsOf(painter: FeaturePainter, id: ExpressionId, hair: string): number {
  const brows = painted(painter, id).filter(({ color }) => color === hair);
  const [right] = brows.slice(-1);
  if (!right) throw new Error('no brows');
  const inOrder = [...right.points].sort((a, b) => a.x - b.x);
  return (inOrder[0]?.y ?? 0) - (inOrder.at(-1)?.y ?? 0);
}

/** Where the points of a body are; one of its bones may have the same name. */
function placesOf(shown: Object3D, name: string): BufferAttribute {
  const found: BufferAttribute[] = [];
  shown.traverse((child) => {
    if (child instanceof SkinnedMesh && child.name === name)
      found.push((child as SkinnedMesh).geometry.getAttribute('position') as BufferAttribute);
  });
  const [places] = found;
  if (!places) throw new Error(`no ${name}`);
  return places;
}

describe('the expressions', () => {
  it('are as many as the room protocol can tell, with a face at rest as the first', () => {
    expect(EXPRESSION_IDS).toHaveLength(EXPRESSION_COUNT);
    expect(EXPRESSION_IDS[0]).toBe('calm');
  });

  it('are all complete, all different, and within what a face can do', () => {
    const seen = new Map<string, string>();
    for (const id of EXPRESSION_IDS) {
      const { shape, beat } = EXPRESSIONS[id];
      for (const part of FACE_PARTS) {
        expect(Number.isFinite(shape[part]), `${id}: ${part}`).toBe(true);
        expect(Math.abs(shape[part]), `${id}: ${part}`).toBeLessThanOrEqual(2);
      }
      const key = JSON.stringify(shape);
      expect(seen.get(key), `${id} looks like another one`).toBeUndefined();
      seen.set(key, id);
      if (beat) expect(beat.rate).toBeGreaterThan(0);
    }
  });

  it('go with every gesture, from its beginning on', () => {
    for (const [id, faces] of Object.entries(EMOTE_FACES)) {
      if (typeof faces === 'string') {
        expect(EXPRESSION_IDS).toContain(faces);
        continue;
      }
      expect(faces[0]?.[0], id).toBe(0);
      const starts = faces.map(([from]) => from);
      expect(starts).toEqual([...starts].sort((a, b) => a - b));
    }
  });
});

describe('a painted face', () => {
  it.each(LOOKS)('of %s has the same points whatever they feel, and none gets lost', (id) => {
    const painter = new FeaturePainter(FIGURE_LOOKS[id]);
    const { points } = planFace(painter.paint);
    for (const expression of EXPRESSION_IDS) {
      const patches = painted(painter, expression);
      const all = patches.flatMap((patch) => patch.points);
      expect(all, expression).toHaveLength(points);
      for (const { x, y, proud } of all) {
        // On the face, and nowhere else.
        expect(Math.abs(x), expression).toBeLessThan(0.33);
        expect(Math.abs(y), expression).toBeLessThan(0.26);
        expect(Math.abs(proud), expression).toBeLessThan(0.09);
      }
    }
  });

  it('shows brows that say who is cross and who is worried, near and far', () => {
    for (const id of LOOKS) {
      const look = FIGURE_LOOKS[id];
      const painter = new FeaturePainter(look);
      const at = (expression: ExpressionId) => browsOf(painter, expression, look.colors.hair);
      expect(at('scolding'), id).toBeLessThan(at('calm') - 0.01);
      expect(at('scared'), id).toBeGreaterThan(at('calm') + 0.01);
    }
    const { painter } = faceModelOf(STUDENT);
    const at = (expression: ExpressionId) => browsOf(painter, expression, STUDENT.colors.hair);
    expect(at('scolding')).toBeLessThan(at('upset'));
  });

  it('has eyes that shut, and a mouth that opens', () => {
    const look = FIGURE_LOOKS.na;
    const painter = new FeaturePainter(look);
    const dark = (id: ExpressionId) =>
      heightOf(painted(painter, id).find(({ color }) => color === look.colors.eye)?.points ?? []);
    const mouth = (id: ExpressionId) =>
      heightOf(painted(painter, id).find(({ color }) => color === look.colors.mouth)?.points ?? []);
    expect(dark('asleep')).toBeLessThan(dark('calm') * 0.4);
    expect(mouth('laughing')).toBeGreaterThan(mouth('calm') + 0.03);
  });
});

describe('a face that is part of a body', () => {
  it('is painted anew without touching anything of the body', () => {
    const figure = new Figure('na', FIGURE_LOOKS.na);
    const places = placesOf(figure.object, 'na-body');
    const { points } = planFace(new FeaturePainter(FIGURE_LOOKS.na).paint);
    const before = Array.from(places.array);
    places.clearUpdateRanges();
    figure.feel('surprised', 1);
    const after = Array.from(places.array);
    const from = (places.count - points) * 3;
    expect(after.slice(0, from)).toEqual(before.slice(0, from));
    expect(after.slice(from)).not.toEqual(before.slice(from));
    expect(after.every(Number.isFinite)).toBe(true);
    // Only that much goes to the graphics card, however often it was painted since.
    figure.feel('happy', 1);
    expect(places.updateRanges).toEqual([{ start: from, count: points * 3 }]);
    expect(figure.expression).toBe('happy');
    figure.dispose();
  });

  it('is left alone from afar, but for whether they feel something else', () => {
    const tones = createToneRamp();
    const crew = new FigureCrew('crew', [folkMember(STUDENT), folkMember(STUDENT)], tones);
    const places = placesOf(crew.object, 'crew-body');
    const far = 40;
    crew.feel(0, 'calm', 1, far);
    let version = places.version;
    for (let time = 1; time < 9; time += 0.5) crew.feel(0, 'calm', time, far);
    expect(places.version).toBe(version);
    crew.feel(0, 'scolding', 9, far);
    expect(places.version).toBeGreaterThan(version);
    expect(crew.expressionOf(0)).toBe('scolding');
    expect(crew.expressionOf(1)).toBe('calm');
    expect(crew.expressionOf(2)).toBeNull();
    // From close by it is alive: somebody blinks within so long.
    version = places.version;
    for (let time = 10; time < 16; time += DT) crew.feel(1, 'calm', time, 3);
    expect(places.version).toBeGreaterThan(version);
    crew.dispose();
    tones.dispose();
  });

  it('is of the colours of whoever it belongs to', () => {
    const { colors } = planFace(faceModelOf(STUDENT).painter.paint);
    const { r } = new Color(STUDENT.colors.hair);
    expect(colors.some((value) => Math.abs(value - r) < 1e-6)).toBe(true);
  });
});

describe('what goes on in a face', () => {
  /** So many seconds of it, a step at a time. */
  function live(mind: FaceMind, id: ExpressionId, seconds: number, talks = false): number[] {
    const mouth: number[] = [];
    for (let time = 0; time < seconds; time += DT) {
      mind.update(id, DT, talks);
      mouth.push(mind.shown.mouthOpen);
    }
    return mouth;
  }

  it('goes from one expression to the next without a jump, and is there soon', () => {
    const mind = new FaceMind(1);
    let last = mind.shown.browLift;
    for (let time = 0; time < 0.4; time += DT) {
      mind.update('surprised', DT);
      expect(Math.abs(mind.shown.browLift - last)).toBeLessThan(0.3);
      last = mind.shown.browLift;
    }
    expect(last).toBeGreaterThan(0.95);
    expect(mind.expression).toBe('surprised');
  });

  it('blinks every few seconds, everybody at another time', () => {
    const blinks = (seed: number): number[] => {
      const mind = new FaceMind(seed);
      const times: number[] = [];
      let open = true;
      for (let time = 0; time < 30; time += DT) {
        mind.update('calm', DT);
        if (mind.blink < 0.4 && open) times.push(time);
        open = mind.blink >= 0.4;
      }
      return times;
    };
    const [one, other] = [blinks(1), blinks(2)];
    expect(one.length).toBeGreaterThan(5);
    expect(one.length).toBeLessThan(22);
    expect(one[0]).not.toBe(other[0]);
    // And the same person blinks as they did before.
    expect(blinks(1)).toEqual(one);
  });

  it('moves its lips for as long as they speak, and then shuts them', () => {
    const mind = new FaceMind(3);
    const said = live(mind, 'upset', 2, true);
    expect(Math.max(...said)).toBeGreaterThan(0.4);
    expect(Math.min(...said.slice(60))).toBeLessThan(0.1);
    const silence = live(mind, 'upset', 1);
    expect(silence.at(-1)).toBeCloseTo(0, 2);
  });

  it('has nothing to show while nothing moves', () => {
    const mind = new FaceMind(5);
    live(mind, 'serene', 3);
    let still = 0;
    for (let i = 0; i < 120; i += 1) if (!mind.update('serene', DT)) still += 1;
    expect(still).toBeGreaterThan(60);
    // Tears run, though.
    live(mind, 'crying', 1);
    expect(mind.update('crying', DT)).toBe(true);
  });

  it('has long got there with whoever nobody has looked at for a while', () => {
    const mind = new FaceMind(7);
    mind.update('laughing', 1);
    expect(mind.shown.smile).toBeCloseTo(EXPRESSIONS.laughing.shape.smile);
  });
});
