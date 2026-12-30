import {
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CourseId } from '../../../../shared/bikeCourses';
import type { BikePlace } from '../../pastimes/bikes/BikePlace';
import { ARCH, BANNER, createArch, createLine, createScoreboard, SCORES } from './archModel';
import { lettersOf, Painting } from './Painting';

const PAINT = { red: '#B3261E', cream: '#FFF1CF', gold: '#E8B23A', ink: '#4A3327' } as const;
/** What the courses are called on the board. Signs of the village are Vietnamese in every language. */
const COURSES = [
  { id: 'fields', name: 'Vòng đồng' },
  { id: 'village', name: 'Vòng làng' },
  { id: 'hall', name: 'Vòng đình' },
] as const satisfies readonly { id: CourseId; name: string }[];
/** Chalk lies this far over the road. */
const LIFT = 0.03;
/** Handlebars go through between the feet of the arch, and grass is left at the edges of the road. */
const ROAD = 3.84;

/** A time as it is written on the board. */
function written(hundredths: number | null): string {
  if (hundredths === null) return 'chưa có';
  const seconds = Math.floor(hundredths / 100);
  const rest = String(hundredths % 100).padStart(2, '0');
  return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')},${rest}`;
}

/** What always stands at the start: the arch over the road, the line, and the board of best times. */
export class StartGround {
  readonly object = new Group();
  readonly #banner: Painting;
  readonly #scores: Painting;
  readonly #bestOf: (course: CourseId) => number | null;
  readonly #known: (number | null)[] = COURSES.map(() => null);

  constructor(
    { arch, board }: BikePlace,
    floorAt: (x: number, z: number) => number,
    bestOf: (course: CourseId) => number | null,
  ) {
    this.#bestOf = bestOf;
    this.object.name = 'race-start';
    const middle = (arch.north + arch.south) / 2;
    const gate = new Group();
    // It spans the road from north to south.
    gate.position.set(arch.x, floorAt(arch.x, arch.north), middle);
    gate.rotation.y = Math.PI / 2;
    gate.scale.x = (arch.south - arch.north) / (ARCH.half * 2);
    const bow = new Mesh(createArch(), new MeshLambertMaterial({ vertexColors: true }));
    bow.castShadow = true;
    this.#banner = new Painting(1024, 172, paintBanner);
    const cloth = new Mesh(
      bothSides(BANNER.width, BANNER.height, 0.004).translate(0, BANNER.y + BANNER.height / 2, 0),
      new MeshLambertMaterial(
        this.#banner.texture ? { map: this.#banner.texture } : { color: PAINT.red },
      ),
    );
    gate.add(bow, cloth);

    const line = new Mesh(createLine(ROAD), new MeshBasicMaterial({ vertexColors: true }));
    line.material.transparent = true;
    line.material.opacity = 0.8;
    line.position.set(arch.x, floorAt(arch.x, middle) + LIFT, middle);
    line.rotation.y = Math.PI / 2;

    const stand = new Group();
    stand.position.set(board.x, floorAt(board.x, board.z), board.z);
    // What is written on it looks to whoever comes to put their name down.
    stand.rotation.y = board.yaw + Math.PI;
    const wood = new Mesh(
      createScoreboard(),
      new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
    );
    wood.castShadow = true;
    this.#scores = new Painting(768, 492, this.#paintScores);
    const sheet = new Mesh(
      new PlaneGeometry(SCORES.width - 0.08, SCORES.height - 0.06),
      new MeshLambertMaterial(
        this.#scores.texture ? { map: this.#scores.texture } : { color: PAINT.cream },
      ),
    );
    sheet.position.set(0, SCORES.bottom + SCORES.height / 2, 0.028);
    stand.add(wood, sheet);
    this.object.add(gate, line, stand);
  }

  /** Writes the best times anew, once there is a better one. */
  update(): void {
    let changed = false;
    for (const [index, { id }] of COURSES.entries()) {
      const best = this.#bestOf(id);
      changed ||= best !== this.#known[index];
      this.#known[index] = best;
    }
    if (changed) this.#scores.renew();
  }

  dispose(): void {
    this.#banner.dispose();
    this.#scores.dispose();
  }

  readonly #paintScores = (
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
  ): void => {
    context.fillStyle = PAINT.cream;
    context.fillRect(0, 0, width, height);
    context.fillStyle = PAINT.red;
    context.fillRect(0, 0, width, 112);
    context.textBaseline = 'middle';
    context.textAlign = 'center';
    context.fillStyle = PAINT.cream;
    context.font = lettersOf(84);
    context.fillText('ĐUA XE ĐẠP', width / 2, 62, width - 60);
    COURSES.forEach(({ name }, index) => {
      const y = 160 + index * 78;
      context.textAlign = 'left';
      context.fillStyle = PAINT.ink;
      context.font = lettersOf(54, 700);
      context.fillText(name, 42, y, 380);
      context.textAlign = 'right';
      context.fillStyle = PAINT.red;
      context.font = lettersOf(58);
      context.fillText(written(this.#known[index] ?? null), width - 42, y, 300);
      context.fillStyle = PAINT.gold;
      context.fillRect(42, y + 36, width - 84, 4);
    });
    context.textAlign = 'center';
    context.fillStyle = PAINT.ink;
    context.font = lettersOf(52, 700);
    context.fillText('Ghi tên ở đây hí!', width / 2, 416, width - 60);
  };
}

function paintBanner(context: CanvasRenderingContext2D, width: number, height: number): void {
  context.fillStyle = PAINT.red;
  context.fillRect(0, 0, width, height);
  context.strokeStyle = PAINT.gold;
  context.lineWidth = 10;
  context.strokeRect(14, 14, width - 28, height - 28);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = PAINT.cream;
  context.font = lettersOf(96);
  context.fillText('ĐUA XE ĐẠP XÓM QUẸO', width / 2, height / 2 + 6, width - 90);
}

/** A sheet that says the same to whoever comes from either side. */
function bothSides(width: number, height: number, apart: number) {
  return mergeGeometries([
    new PlaneGeometry(width, height).translate(0, 0, apart),
    new PlaneGeometry(width, height).rotateY(Math.PI).translate(0, 0, -apart),
  ]);
}
