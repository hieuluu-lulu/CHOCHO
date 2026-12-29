import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
} from 'three';

/** How long the water stands up like that, in seconds. */
const LASTS = 0.52;
const AROUND = 72;
const RINGS = 5;
/** Its tongues: so many, by how much they are higher than the notches between them. */
const TONGUES = 8;
/** From the water at its foot to the foam at its tips. */
const [FOOT, TIP] = [new Color('#7FB3A6'), new Color('#F2FBF8')];

/** The sheet of water that is thrown up around whoever falls in: 1 wide and 1 high, but for its tips. */
function crown(): BufferGeometry {
  const [places, tones, corners]: [number[], number[], number[]] = [[], [], []];
  const tone = new Color();
  for (let ring = 0; ring <= RINGS; ring += 1) {
    const up = ring / RINGS;
    for (let step = 0; step < AROUND; step += 1) {
      const angle = (step / AROUND) * Math.PI * 2;
      const tongue = 0.5 + 0.5 * Math.cos(angle * TONGUES);
      const uneven = 0.86 + 0.14 * Math.sin(angle * 2 + 0.7) + 0.08 * Math.sin(angle * 5);
      const high = up * (0.56 + 0.44 * tongue * up) * uneven;
      // It leans out, and curls over at the top.
      const wide = 0.6 + 0.3 * up + 0.22 * up ** 3 * (0.6 + 0.4 * tongue);
      places.push(Math.cos(angle) * wide, high, Math.sin(angle) * wide);
      tone.lerpColors(FOOT, TIP, Math.min(up * 1.15, 1));
      tones.push(tone.r, tone.g, tone.b);
    }
  }
  for (let ring = 0; ring < RINGS; ring += 1)
    for (let step = 0; step < AROUND; step += 1) {
      const [a, b] = [ring * AROUND + step, ring * AROUND + ((step + 1) % AROUND)];
      corners.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
    }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(places, 3));
  shape.setAttribute('color', new Float32BufferAttribute(tones, 3));
  shape.setIndex(corners);
  return shape;
}

/** The crowns of water of the last few splashes. */
export class SplashCrown {
  readonly object = new Group();
  readonly #sheets: readonly Mesh[];
  readonly #born: Float64Array;
  readonly #force: Float64Array;
  #next = 0;
  #time = 0;

  constructor(count: number) {
    const material = new MeshBasicMaterial({
      ...{ vertexColors: true, side: DoubleSide },
      ...{ transparent: true, opacity: 0.86 },
    });
    const shape = crown();
    this.#sheets = Array.from({ length: count }, () => {
      const sheet = new Mesh(shape, material);
      sheet.name = 'splash-crown';
      sheet.visible = false;
      return sheet;
    });
    this.#born = new Float64Array(count).fill(-1e6);
    this.#force = new Float64Array(count);
    this.object.name = 'splash-crowns';
    this.object.add(...this.#sheets);
  }

  rise(x: number, y: number, z: number, force: number): void {
    const index = this.#next;
    this.#next = (index + 1) % this.#sheets.length;
    this.#born[index] = this.#time;
    this.#force[index] = force;
    const sheet = this.#sheets[index];
    if (!sheet) return;
    sheet.position.set(x, y - 0.03, z);
    // No two of them look the same.
    sheet.rotation.y = this.#time * 7.3;
  }

  step(dt: number): void {
    this.#time += dt;
  }

  update(): void {
    this.#sheets.forEach((sheet, index) => {
      const age = (this.#time - (this.#born[index] ?? 0)) / LASTS;
      sheet.visible = age >= 0 && age < 1;
      if (!sheet.visible) return;
      const force = this.#force[index] ?? 1;
      // Out quickly and then slower; up, and all of it down again.
      const wide = 0.3 + 0.62 * Math.sqrt(age);
      sheet.scale.set(
        wide * force,
        Math.max(Math.sin(Math.min(age * 1.08, 1) * Math.PI) ** 0.8, 0.02) * 0.82 * force,
        wide * force,
      );
    });
  }

  clear(): void {
    this.#born.fill(-1e6);
  }
}
