import {
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  PlaneGeometry,
  type BufferGeometry,
  type DataTexture,
} from 'three';
import { MANDARIN_CONFIG as CONFIG } from '../../../data/mandarin';
import { PALETTE } from '../../../data/palette';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { spotOf, stoolOf } from '../../pastimes/mandarin/boardPlan';
import type { MandarinTable } from '../../pastimes/mandarin/MandarinTable';
import {
  ENDS,
  HAND,
  isEnd,
  PILES,
  RING,
  scoreOf,
  type Board,
  type Side,
} from '../../pastimes/mandarin/rules';
import { handAt } from '../../pastimes/mandarin/SowingHand';
import { turned as spun } from '../../world/kit/shapes';
import { Chalk, createArrowGeometry, createBoardGeometry } from './chalk';
import { Pieces, type Resting } from './Pieces';

const CHALK = '#F6F1E4';
const CHOSEN = '#FFD24A';
/** River pebbles, and the two mandarins: bits of brick, rubbed round. */
const PEBBLES = ['#D9D4C7', '#8F9296', '#B9A58A', '#6F7378', '#C9BBA2', '#A3A8A6'];
const MANDARINS = ['#C2452F', '#D0563A'];
const PEBBLE = { wide: 0.034, high: 0.021 } as const;
const BRICK = { wide: 0.076, high: 0.046 } as const;
/** Paving lies this high over the ground, and chalk a little higher, so that it is never lost. */
const PAVING = 0.02;
const SKIN = 0.032;
/** How far apart stones lie, in a square, before whoever has won them, and in a fist. */
const LOOSE = { square: 0.036, pile: 0.045, hand: 0.02 } as const;
const LAYER = { square: 14, pile: 26, hand: 9 } as const;
/** A hand carries them so high. */
const CARRIED = 0.27;
/** Turned by this from one to the next, they never lie in rows. */
const GOLDEN = 2.39996;
const COUNT = { high: 0.13, beside: 0.11 } as const;
const SCORE = { high: 0.21, beside: 0.5 } as const;
const ARROW = { size: 0.15, aside: 0.17 } as const;
const END_EDGE = 0.42;

const sideOfPile = (place: number): Side => (place === PILES[0] ? 0 : 1);

/**
 * The board of ô ăn quan on the ground: chalk lines, stools, the stones wherever they lie or fly,
 * how many there are at every place, and which square whoever plays here is about to take up.
 */
export class BoardView {
  readonly object = new Group();
  readonly #chalk = new MeshToonMaterial({
    color: CHALK,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  readonly #glow = new MeshBasicMaterial({ color: CHOSEN, transparent: true, side: DoubleSide });
  readonly #plate = new MeshBasicMaterial({ color: CHOSEN, transparent: true, opacity: 0.4 });
  readonly #solid: MeshToonMaterial;
  readonly #stone: MeshToonMaterial;
  readonly #counts: Mesh;
  /** What the counts say, as one word; they are drawn anew only when that changes. */
  #counted = '';
  /** That of side 0, that of side 1, and the one beside the board. */
  readonly #stools: readonly Mesh[];
  readonly #choice = new Group();
  readonly #arrows: readonly Mesh[];
  readonly #pebbles: Pieces;
  readonly #mandarins: Pieces;
  readonly #hand = { x: 0, z: 0 };

  /** `board` is how it is laid out; `tones` stay whoever's they are. */
  constructor(board: Readonly<Board>, tones: DataTexture) {
    this.#solid = new MeshToonMaterial({ vertexColors: true, gradientMap: tones });
    this.#stone = new MeshToonMaterial({ gradientMap: tones });
    this.object.name = 'mandarin-board';
    const lines = new Mesh(createBoardGeometry(), this.#chalk);
    lines.position.y = SKIN;
    this.#counts = new Mesh(new Chalk().build(), this.#chalk);
    this.#counts.position.y = SKIN;
    for (const flat of [lines, this.#counts]) flat.receiveShadow = true;
    this.#stools = ([0, 1, null] as const).map((side) => {
      const stool = new Mesh(stoolGeometry(side), this.#solid);
      stool.castShadow = true;
      stool.receiveShadow = true;
      return stool;
    });

    const plate = new Mesh(
      new PlaneGeometry(CONFIG.square * 0.93, CONFIG.square * 0.93).rotateX(-Math.PI / 2),
      this.#plate,
    );
    const arrow = createArrowGeometry(ARROW.size);
    this.#arrows = [1, -1].map((way) => {
      const mesh = new Mesh(arrow, this.#glow);
      mesh.rotation.y = way > 0 ? 0 : Math.PI;
      return mesh;
    });
    this.#choice.add(plate, ...this.#arrows);
    this.#choice.position.y = SKIN + 0.004;

    this.#pebbles = new Pieces(
      new IcosahedronGeometry(1, 1).scale(PEBBLE.wide, PEBBLE.high, PEBBLE.wide),
      this.#stone,
      PEBBLES,
      board.stones,
      this.#restPebble,
    );
    this.#mandarins = new Pieces(
      new IcosahedronGeometry(1, 1).scale(BRICK.wide, BRICK.high, BRICK.wide),
      this.#stone,
      MANDARINS,
      board.mandarins,
      this.#restMandarin,
    );
    for (const { object } of [this.#pebbles, this.#mandarins]) object.receiveShadow = true;
    this.object.add(lines, this.#counts, ...this.#stools, this.#choice);
    this.object.add(this.#pebbles.object, this.#mandarins.object);
  }

  /** Whoever looks with their own eyes does not see the stool that they sit on. */
  hideStool(side: Side | null): void {
    this.#stools.forEach((stool, index) => {
      stool.visible = index !== side;
    });
  }

  /** `viewer` is the side from which it is looked at, `chosen` the square they are about to take. */
  update(
    table: MandarinTable,
    viewer: Side,
    chosen: number | null,
    seconds: number,
    time: number,
  ): void {
    const { shown } = table;
    const over = handAt(table);
    if (over !== null) Object.assign(this.#hand, spotOf(over));
    this.#pebbles.update(shown.stones, seconds, HAND);
    this.#mandarins.update(shown.mandarins, seconds, HAND);
    this.#count(shown, viewer);
    this.#choice.visible = chosen !== null;
    if (chosen === null) return;
    const spot = spotOf(chosen);
    this.#choice.position.x = spot.x;
    this.#choice.position.z = spot.z;
    const beat = Math.sin(time * 5) * 0.5 + 0.5;
    this.#plate.opacity = 0.3 + beat * 0.2;
    const out = Math.sign(spot.z) * (CONFIG.square / 2 + COUNT.beside);
    this.#arrows.forEach((arrow, index) => {
      const way = index === 0 ? 1 : -1;
      arrow.position.set(way * (ARROW.aside + beat * 0.02), 0, out);
    });
  }

  dispose(): void {
    this.#pebbles.dispose();
    this.#mandarins.dispose();
    this.#solid.dispose();
    this.#stone.dispose();
  }

  readonly #restPebble = (place: number, slot: number, out: Resting): void => {
    const kind = place === HAND ? 'hand' : place < RING ? 'square' : 'pile';
    const spot = place === HAND ? this.#hand : spotOf(place);
    const layer = Math.floor(slot / LAYER[kind]);
    // Every layer is a little narrower than the one below it.
    const wide = LOOSE[kind] * Math.sqrt((slot % LAYER[kind]) + 0.35) * 0.82 ** layer;
    const angle = slot * GOLDEN + place * 0.9;
    // Beside a mandarin, and not under it.
    const aside = isEnd(place) ? -Math.sign(spot.x) * 0.07 : 0;
    out.x = spot.x + aside + Math.cos(angle) * wide;
    out.z = spot.z + Math.sin(angle) * wide;
    out.y = (kind === 'hand' ? CARRIED : PAVING + PEBBLE.high) + layer * PEBBLE.high * 1.7;
  };

  readonly #restMandarin = (place: number, slot: number, out: Resting): void => {
    const spot = place === HAND ? this.#hand : spotOf(place);
    out.y = BRICK.high + (place === HAND ? CARRIED : PAVING);
    if (place > HAND) {
      const way = sideOfPile(place) === 0 ? 1 : -1;
      [out.x, out.z] = [spot.x + (slot - 0.5) * 0.17, spot.z + way * 0.31];
      return;
    }
    [out.x, out.z] = [spot.x + Math.sign(spot.x) * 0.1, spot.z];
  };

  /** Writes the numbers beside the squares, and what each side has before it. */
  #count(board: Readonly<Board>, viewer: Side): void {
    const ring = board.stones.slice(0, RING);
    const scores = [scoreOf(board, 0), scoreOf(board, 1)] as const;
    const word = [viewer, ...ring, ...scores].join(' ');
    if (word === this.#counted) return;
    this.#counted = word;
    const chalk = new Chalk();
    const turned = viewer === 1;
    ring.forEach((stones, place) => {
      const { x, z } = spotOf(place);
      const at =
        place === ENDS[0] || place === ENDS[1]
          ? { x: x + Math.sign(x) * (END_EDGE - 0.12), z }
          : { x, z: z + Math.sign(z) * (CONFIG.square / 2 + COUNT.beside) };
      if (stones > 0) chalk.number(stones, at, COUNT.high, turned);
    });
    for (const side of [0, 1] as const) {
      const { x, z } = spotOf(PILES[side]);
      const at = { x: x + Math.sign(x) * SCORE.beside, z };
      chalk.number(scores[side], at, SCORE.high, turned);
    }
    this.#counts.geometry.dispose();
    this.#counts.geometry = chalk.build();
  }
}

/** A low plastic stool: one stands at either side, and one for whoever looks on. */
function stoolGeometry(side: Side | null): BufferGeometry {
  const { height } = CONFIG.stool;
  const color =
    side === null ? PALETTE.gold : side === 0 ? PALETTE.plasticRed : PALETTE.plasticBlue;
  const { x, z } = stoolOf(side);
  const geometry = spun(
    [
      [0.18, 0],
      [0.17, 0.02],
      [0.135, height - 0.03],
      [0.145, height],
      [0, height],
    ],
    8,
  );
  return mergeColoredParts([{ geometry, color, x, z }]);
}
