import type { Flow, FlowEdge, FlowNode } from './flow';
import { backwards, narrowed, ranksOf, type FlowPart } from './ranks';
import { widthOf, wrap } from './words';

/** Sizes in the pixels of a diagram that is neither made larger nor smaller. */
export const BOX = {
  width: 216,
  /** Left of the words is the sign of the kind. */
  sign: 46,
  right: 16,
  name: { size: 15.5, line: 18.5 },
  note: { size: 13, line: 17 },
  padding: 12,
  least: 54,
} as const;
const GAP = { across: 26, down: 46, labelled: 60, line: 26 } as const;
const MARGIN = 26;
export const LABEL = { size: 13, height: 19, padding: 7 } as const;
/** How a flow is folded so that it fits a window. */
interface Folds {
  /** No more boxes than this stand side by side; the others get a row of their own. */
  readonly widest: number;
  /** More ranks than this are laid out as several columns, side by side. */
  readonly tallest: number;
}
/** Every way that is tried, those first that are easier to read. */
const FOLDS: readonly Folds[] = [8, 7, 6, 5, 10].flatMap((tallest) =>
  [4, 3, 5, 2].map((widest) => ({ widest, tallest })),
);
/** A usual window, in pixels, that everything should be large enough in. */
const WINDOW = { width: 836, height: 720, most: 1.1 } as const;
/** Another fold has to be so much better than one that is easier to read. */
const BETTER = 1.06;
const COLUMN_GAP = 76;
const SWEEPS = 24;

export interface Box {
  readonly node: FlowNode;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly name: readonly string[];
  readonly note: readonly string[];
}

interface Spot {
  readonly x: number;
  readonly y: number;
}

export interface Line {
  readonly edge: FlowEdge;
  /** Its corners, from the box where it begins to the one where it ends. */
  readonly corners: readonly Spot[];
  /** Whether it leads back to something earlier. */
  readonly back: boolean;
  readonly label: (Spot & { readonly width: number }) | null;
}

export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly boxes: readonly Box[];
  readonly lines: readonly Line[];
}

/** A box, or a bend of a line that passes a rank on its way to a later one. */
interface Cell {
  readonly id: string;
  readonly node: FlowNode | null;
  readonly width: number;
  /** A bend is as high as its rank: a line goes straight down between the boxes there. */
  height: number;
  readonly name: readonly string[];
  readonly note: readonly string[];
  x: number;
  y: number;
}

interface Route {
  readonly edge: FlowEdge;
  readonly back: boolean;
  /** Cells from an earlier rank to a later one, whichever way the arrow points. */
  readonly cells: readonly Cell[];
}

function cellOf(node: FlowNode): Cell {
  const room = BOX.width - BOX.sign - BOX.right;
  const name = wrap(node.name, BOX.name.size, room);
  const note = node.note === undefined ? [] : wrap(node.note, BOX.note.size, room);
  const words = name.length * BOX.name.line + note.length * BOX.note.line;
  const height = Math.max(words + BOX.padding * 2, BOX.least);
  return { id: node.id, node, width: BOX.width, height, name, note, x: 0, y: 0 };
}

const bend = (id: string): Cell => ({
  ...{ id, node: null, width: 0, height: 0, name: [], note: [] },
  ...{ x: 0, y: 0 },
});

const middle = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  const [low = 0, high = 0] = [sorted[sorted.length % 2 === 0 ? half - 1 : half], sorted[half]];
  return (low + high) / 2;
};

/** Puts cells where they would like to be, in their order, and as far apart as they need. */
function settle(rank: readonly Cell[], wishes: readonly number[]): void {
  const apart = (index: number): number => {
    const [a, b] = [rank[index - 1], rank[index]];
    if (!a || !b) return 0;
    return (a.width + b.width) / 2 + (a.node && b.node ? GAP.across : GAP.line);
  };
  // Neighbours who get in each other's way move as one, about the middle of what they want.
  const groups: { first: number; last: number; at: number; wishes: number[] }[] = [];
  rank.forEach((_, index) => {
    groups.push({
      first: index,
      last: index,
      at: wishes[index] ?? 0,
      wishes: [wishes[index] ?? 0],
    });
    for (;;) {
      const [before, group] = [groups.at(-2), groups.at(-1)];
      if (!before || !group) break;
      let reach = 0;
      for (let each = before.first + 1; each <= group.first; each += 1) reach += apart(each);
      if (group.at - before.at >= reach) break;
      const wanted = [...before.wishes, ...group.wishes.map((wish) => wish - reach)];
      const at = wanted.reduce((sum, wish) => sum + wish, 0) / wanted.length;
      groups.splice(-2, 2, { first: before.first, last: group.last, at, wishes: wanted });
    }
  });
  for (const { first, last, at } of groups) {
    let x = at;
    for (let index = first; index <= last; index += 1) {
      if (index > first) x += apart(index);
      const cell = rank[index];
      if (cell) cell.x = x;
    }
  }
}

/** Lays the ranks out one below the other: lines as short, and crossed as seldom, as it goes. */
function arrange(ranks: Cell[][], routes: readonly Route[]): void {
  const above = new Map<Cell, Cell[]>();
  const below = new Map<Cell, Cell[]>();
  const add = (map: Map<Cell, Cell[]>, key: Cell, cell: Cell): void => {
    map.set(key, [...(map.get(key) ?? []), cell]);
  };
  for (const { cells } of routes)
    cells.slice(1).forEach((cell, index) => {
      const before = cells[index];
      if (!before) return;
      add(above, cell, before);
      add(below, before, cell);
    });
  const pull = (rank: Cell[], near: ReadonlyMap<Cell, readonly Cell[]>, sort: boolean): void => {
    const wish = (cell: Cell): number => {
      const others = near.get(cell) ?? [];
      return others.length === 0 ? cell.x : middle(others.map(({ x }) => x));
    };
    if (sort) rank.sort((a, b) => wish(a) - wish(b));
    settle(rank, rank.map(wish));
  };
  for (const rank of ranks)
    settle(
      rank,
      rank.map((_, index) => index),
    );
  for (let sweep = 0; sweep < SWEEPS; sweep += 1) {
    const sort = sweep < SWEEPS / 2;
    if (sweep % 2 === 0) for (const rank of ranks) pull(rank, above, sort);
    else for (const rank of [...ranks].reverse()) pull(rank, below, sort);
  }
  // At last everybody looks both ways, so that a chain runs straight.
  const both = new Map(
    ranks.flat().map((cell) => [cell, [...(above.get(cell) ?? []), ...(below.get(cell) ?? [])]]),
  );
  for (let sweep = 0; sweep < 4; sweep += 1) for (const rank of ranks) pull(rank, both, false);
}

const PASSED = 'bend';

/** Cuts a long flow into columns; the lines between two of them go round the outside. */
function columnsOf(ranks: readonly Cell[][], tallest: number): readonly (readonly Cell[][])[] {
  const count = Math.ceil(ranks.length / tallest);
  const each = Math.ceil(ranks.length / count);
  // Only where a single box stands in each rank next to the cut does a line fit round it.
  const columns: Cell[][][] = [[]];
  for (const rank of ranks) {
    const column = columns.at(-1);
    const last = column?.at(-1);
    if (column && last && column.length >= each && last.length === 1 && rank.length === 1)
      columns.push([rank]);
    else column?.push(rank);
  }
  return columns;
}

/** The way of a line between two boxes: down, or over to the next column and down from its top. */
function cornersOf(cells: readonly Cell[], column: ReadonlyMap<Cell, number>): Spot[] {
  const corners: Spot[] = [];
  cells.forEach((cell, index) => {
    const before = cells[index - 1];
    if (before && column.get(before) !== column.get(cell)) {
      const [out, top] = [before.y + before.height / 2 + 16, cell.y - cell.height / 2 - 16];
      const gutter = cell.x - BOX.width / 2 - COLUMN_GAP / 2;
      corners.push(
        ...[
          { x: before.x, y: out },
          { x: gutter, y: out },
          { x: gutter, y: top },
          { x: cell.x, y: top },
        ],
      );
    }
    if (index > 0) corners.push({ x: cell.x, y: cell.y - cell.height / 2 });
    if (index < cells.length - 1) corners.push({ x: cell.x, y: cell.y + cell.height / 2 });
  });
  // A bend is no box: it is passed in one go.
  return corners.filter(
    ({ x, y }, index) => corners[index - 1]?.x !== x || corners[index - 1]?.y !== y,
  );
}

function labelOf(text: string | undefined, corners: readonly Spot[], back: boolean): Line['label'] {
  if (text === undefined) return null;
  // Close to the box that it leaves, so that nobody takes it for the label of another line.
  const [first, second, third] = back ? [...corners].reverse() : corners;
  // Where the line turns off at once there is no room above the box, only beside it.
  const short = first && second && third && Math.abs(first.y - second.y) < LABEL.height;
  const [a, b] = short ? [second, third] : [first, second];
  if (!a || !b) return null;
  const width = widthOf(text) * LABEL.size + LABEL.padding * 2;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, width };
}

/** Draws a flow, or a part of one, top down, in as many ranks as it takes. */
function drawn(flow: FlowPart, { widest, tallest }: Folds): Picture {
  const back = backwards(flow);
  // A line back is laid like any other, and drawn the other way round.
  const ahead = flow.edges.map((edge) =>
    back.has(edge) ? { ...edge, from: edge.to, to: edge.from } : edge,
  );
  const rankOf = narrowed(ranksOf(flow, ahead), widest);
  const cells = new Map(flow.nodes.map((node) => [node.id, cellOf(node)]));
  const ranks: Cell[][] = [];
  for (const { id } of flow.nodes) {
    const cell = cells.get(id);
    if (cell) (ranks[rankOf.get(id) ?? 0] ??= []).push(cell);
  }
  for (let rank = 0; rank < ranks.length; rank += 1) ranks[rank] ??= [];

  const routes: Route[] = [];
  ahead.forEach(({ from, to }, index) => {
    const [start, end, edge] = [cells.get(from), cells.get(to), flow.edges[index]];
    if (!start || !end || !edge) return;
    const passed: Cell[] = [];
    for (let rank = (rankOf.get(from) ?? 0) + 1; rank < (rankOf.get(to) ?? 0); rank += 1) {
      const passing = bend(`${PASSED}-${String(index)}-${String(rank)}`);
      ranks[rank]?.push(passing);
      passed.push(passing);
    }
    routes.push({ edge, back: back.has(edge), cells: [start, ...passed, end] });
  });

  const columns = columnsOf(ranks, tallest);
  const columnAt = new Map(
    columns.flatMap((column, index) => column.flat().map((cell) => [cell, index] as const)),
  );
  let [left, height] = [MARGIN, 0];
  for (const column of columns) {
    const inside = routes.filter((route) => {
      const [first] = route.cells;
      return first && route.cells.every((cell) => columnAt.get(cell) === columnAt.get(first));
    });
    const here = new Set(column.flat());
    arrange(
      column as Cell[][],
      inside.filter((route) => route.cells.every((cell) => here.has(cell))),
    );
    const flat = column.flat();
    const edge = Math.min(...flat.map((cell) => cell.x - cell.width / 2));
    let y = MARGIN;
    column.forEach((rank, index) => {
      const tallest = Math.max(...rank.map((cell) => cell.height));
      for (const cell of rank) {
        cell.x += left - edge;
        cell.y = y + tallest / 2;
        if (!cell.node) cell.height = tallest;
      }
      const next = new Set(column[index + 1]);
      const labelled = routes.some(
        (route) =>
          route.edge.label !== undefined &&
          route.cells.some((cell, at) => {
            const after = route.cells[at + 1];
            return rank.includes(cell) && after !== undefined && next.has(after);
          }),
      );
      y += tallest + (labelled ? GAP.labelled : GAP.down);
    });
    height = Math.max(height, y - GAP.down + MARGIN);
    left = Math.max(...flat.map((cell) => cell.x + cell.width / 2)) + COLUMN_GAP;
  }

  const boxes = [...cells.values()].flatMap(({ node, x, y, ...rest }): Box[] =>
    node ? [{ node, x: x - rest.width / 2, y: y - rest.height / 2, ...rest }] : [],
  );
  const lines = routes.map(({ edge, back: isBack, cells: way }): Line => {
    const corners = cornersOf(way, columnAt);
    const label = labelOf(edge.label, corners, isBack);
    return { edge, back: isBack, corners: isBack ? corners.reverse() : corners, label };
  });
  return { width: left - COLUMN_GAP + MARGIN, height, boxes, lines };
}

/** The parts of a flow that no line joins. */
function partsOf({ nodes, edges }: Flow): readonly FlowPart[] {
  const groups = nodes.map(({ id }) => new Set([id]));
  for (const { from, to } of edges) {
    const [one, other] = [from, to].map((id) => groups.find((group) => group.has(id)));
    if (!one || !other || one === other) continue;
    for (const id of other) one.add(id);
    groups.splice(groups.indexOf(other), 1);
  }
  return groups.map((group) => ({
    nodes: nodes.filter(({ id }) => group.has(id)),
    edges: edges.filter(({ from }) => group.has(from)),
  }));
}

/** Puts pictures side by side as far as `room` goes, and the others in rows below them. */
function packed(pictures: readonly Picture[], room: number): Picture {
  const rows: { width: number; height: number; pictures: Picture[] }[] = [];
  for (const picture of pictures) {
    const row = rows.at(-1);
    if (row && row.width + picture.width <= room) {
      row.pictures.push(picture);
      row.width += picture.width;
      row.height = Math.max(row.height, picture.height);
    } else rows.push({ width: picture.width, height: picture.height, pictures: [picture] });
  }
  const width = Math.max(0, ...rows.map((row) => row.width));
  const [boxes, lines]: [Box[], Line[]] = [[], []];
  let top = 0;
  for (const row of rows) {
    let left = (width - row.width) / 2;
    for (const picture of row.pictures) {
      const [right, down] = [left, top];
      const shifted = <T extends Spot>(spot: T): T => ({
        ...spot,
        x: spot.x + right,
        y: spot.y + down,
      });
      boxes.push(...picture.boxes.map(shifted));
      lines.push(
        ...picture.lines.map((line) => ({
          ...line,
          corners: line.corners.map(shifted),
          label: line.label && shifted(line.label),
        })),
      );
      left += picture.width;
    }
    top += row.height;
  }
  return { width, height: top, boxes, lines };
}

/** How large a picture can be shown in a usual window. */
const fitOf = ({ width, height }: Pick<Picture, 'width' | 'height'>): number =>
  Math.min(WINDOW.width / width, WINDOW.height / height, WINDOW.most);

/**
 * Where every box and every line of a flow goes, folded in the way that lets it be shown largest.
 */
export function layOut(flow: Flow): Picture {
  const parts = partsOf(flow);
  let best: Picture | null = null;
  for (const folds of FOLDS) {
    const pictures = parts.map((part) => drawn(part, folds));
    let room = 0;
    for (const { width } of pictures) {
      room += width;
      const picture = packed(pictures, room);
      if (!best || fitOf(picture) > fitOf(best) * BETTER) best = picture;
    }
  }
  return best ?? { width: 0, height: 0, boxes: [], lines: [] };
}

/** A line through its corners: straight down and up, and curved from side to side. */
export function pathOf(corners: readonly Spot[]): string {
  const [first, ...others] = corners;
  if (!first) return '';
  const digits = ({ x, y }: Spot): string => `${x.toFixed(1)} ${y.toFixed(1)}`;
  let path = `M${digits(first)}`;
  let from = first;
  for (const to of others) {
    if (Math.abs(to.x - from.x) < 0.5 || Math.abs(to.y - from.y) < 0.5) path += `L${digits(to)}`;
    else {
      const half = (from.y + to.y) / 2;
      path += `C${digits({ x: from.x, y: half })} ${digits({ x: to.x, y: half })} ${digits(to)}`;
    }
    from = to;
  }
  return path;
}
