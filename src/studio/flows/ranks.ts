import type { Flow, FlowEdge, FlowNode } from './flow';

/** A flow, or some of it: boxes and the lines between them. */
export type FlowPart = Pick<Flow, 'nodes' | 'edges'>;

/** The edges that lead back to where one has come from already. */
export function backwards({ nodes, edges }: FlowPart): ReadonlySet<FlowEdge> {
  const found = new Set<FlowEdge>();
  const done = new Set<string>();
  const open = new Set<string>();
  const visit = (id: string): void => {
    if (done.has(id)) return;
    open.add(id);
    for (const edge of edges) {
      if (edge.from !== id) continue;
      if (open.has(edge.to)) found.add(edge);
      else visit(edge.to);
    }
    open.delete(id);
    done.add(id);
  };
  const entered = new Set(edges.map(({ to }) => to));
  for (const { id } of nodes) if (!entered.has(id)) visit(id);
  for (const { id } of nodes) visit(id);
  return found;
}

/** How many steps it takes to each node, by the longest way. */
export function ranksOf(
  { nodes }: FlowPart,
  ahead: readonly FlowEdge[],
): ReadonlyMap<string, number> {
  const ranks = new Map(nodes.map(({ id }) => [id, 0]));
  const rank = (id: string): number => ranks.get(id) ?? 0;
  // No way is longer than there are nodes.
  let settled = false;
  for (let round = 0; !settled && round < nodes.length; round += 1) {
    settled = true;
    for (const { from, to } of ahead) {
      if (rank(to) > rank(from)) continue;
      ranks.set(to, rank(from) + 1);
      settled = false;
    }
  }
  // Whatever is needed only later on stands right above what needs it.
  const entered = new Set(ahead.map(({ to }) => to));
  for (const { id } of nodes) {
    const next = ahead.filter(({ from }) => from === id).map(({ to }) => rank(to));
    if (!entered.has(id) && next.length > 0) ranks.set(id, Math.min(...next) - 1);
  }
  return ranks;
}

/** Breaks up the ranks that are too wide: lines pass between the boxes of the rows in between. */
export function narrowed(
  ranks: ReadonlyMap<string, number>,
  widest: number,
): ReadonlyMap<string, number> {
  const rows = new Map<string, number>();
  let row = 0;
  for (let rank = 0; rank <= Math.max(0, ...ranks.values()); rank += 1) {
    const own = [...ranks].filter(([, at]) => at === rank).map(([id]) => id);
    const count = Math.max(Math.ceil(own.length / widest), 1);
    own.forEach((id, index) => rows.set(id, row + (index % count)));
    row += count;
  }
  return rows;
}

/** The boxes of a flow in the order in which one comes to them. */
export function orderOf(flow: Flow): readonly FlowNode[] {
  const back = backwards(flow);
  const ranks = ranksOf(
    flow,
    flow.edges.filter((edge) => !back.has(edge)),
  );
  const rank = ({ id }: FlowNode): number => ranks.get(id) ?? 0;
  return [...flow.nodes].sort((a, b) => rank(a) - rank(b));
}
