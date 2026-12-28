import type { NodeKind } from './flow';

interface ShapeProps {
  readonly kind: NodeKind;
  readonly width: number;
  readonly height: number;
}

/** The outline of a box: every kind has one of its own, for whoever does not go by colours. */
export function NodeShape({ kind, width, height }: ShapeProps) {
  const [w, h] = [width, height];
  switch (kind) {
    case 'place':
      return <rect className="node__box" width={w} height={h} rx={Math.min(h / 2, 30)} />;
    case 'task':
      return <rect className="node__box" width={w} height={h} rx={9} />;
    case 'thing': {
      const cut = 13;
      const d = `M${String(cut)} 0H${String(w - cut)}L${String(w)} ${String(h / 2)}L${String(w - cut)} ${String(h)}H${String(cut)}L0 ${String(h / 2)}Z`;
      return <path className="node__box" d={d} />;
    }
    case 'reward': {
      // A ticket: a bite is missing from either side.
      const bite = 8;
      const d = [
        `M6 0H${String(w - 6)}Q${String(w)} 0 ${String(w)} 6`,
        `V${String(h / 2 - bite)}a${String(bite)} ${String(bite)} 0 0 0 0 ${String(bite * 2)}`,
        `V${String(h - 6)}Q${String(w)} ${String(h)} ${String(w - 6)} ${String(h)}`,
        `H6Q0 ${String(h)} 0 ${String(h - 6)}`,
        `V${String(h / 2 + bite)}a${String(bite)} ${String(bite)} 0 0 0 0 ${String(-bite * 2)}`,
        `V6Q0 0 6 0Z`,
      ].join('');
      return <path className="node__box" d={d} />;
    }
    case 'rule': {
      const cut = 12;
      const d = `M${String(cut)} 0H${String(w - cut)}L${String(w)} ${String(cut)}V${String(h - cut)}L${String(w - cut)} ${String(h)}H${String(cut)}L0 ${String(h - cut)}V${String(cut)}Z`;
      return <path className="node__box" d={d} />;
    }
  }
}

/** The sign of a kind, about 20 pixels wide round its middle. */
const SIGNS: Readonly<Record<NodeKind, string>> = {
  // A pin on a map.
  place:
    'M0 -10a7.4 7.4 0 0 1 7.4 7.4C7.4 2.4 0 10 0 10S-7.4 2.4 -7.4 -2.6A7.4 7.4 0 0 1 0 -10ZM0 -5.6a2.9 2.9 0 1 0 0 5.8a2.9 2.9 0 0 0 0 -5.8Z',
  // A hand that points.
  task: 'M-9.5 -2.2h10.2v-2.6a1.2 1.2 0 0 1 2 -0.9l6.4 5a1.1 1.1 0 0 1 0 1.8l-6.4 5a1.2 1.2 0 0 1 -2 -0.9v-2.6h-10.2a1.4 1.4 0 0 1 -1.4 -1.4v-2a1.4 1.4 0 0 1 1.4 -1.4Z',
  // A parcel with a ribbon.
  thing:
    'M-8.6 -4.4h7.4v4.6h-7.4ZM1.2 -4.4h7.4v4.6h-7.4ZM-7.6 1.8h6.4v7h-5.2a1.2 1.2 0 0 1 -1.2 -1.2ZM1.2 1.8h6.4v5.8a1.2 1.2 0 0 1 -1.2 1.2h-5.2ZM0 -5.4c-1.4 -4.4 -6.6 -4.6 -5.6 -1.6q0.6 1.6 5.6 1.6q5 0 5.6 -1.6c1 -3 -4.2 -2.8 -5.6 1.6Z',
  // A star.
  reward: 'M0 -10L2.9 -3.6L9.8 -2.9L4.6 1.7L6.1 8.5L0 5L-6.1 8.5L-4.6 1.7L-9.8 -2.9L-2.9 -3.6Z',
  // An hourglass.
  rule: 'M-6.8 -9.4h13.6v2.6h-1.4c0 3.6 -2.6 5 -3.6 6.8c1 1.8 3.6 3.2 3.6 6.8h1.4v2.6h-13.6v-2.6h1.4c0 -3.6 2.6 -5 3.6 -6.8c-1 -1.8 -3.6 -3.2 -3.6 -6.8h-1.4Z',
};

export function NodeSign({ kind }: Pick<ShapeProps, 'kind'>) {
  return <path className="node__sign" d={SIGNS[kind]} fillRule="evenodd" />;
}
