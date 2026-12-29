import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../src/data/missions';
import { PASTIME_IDS } from '../../src/data/pastimes';
import { itemOf, NODE_KINDS, readItem } from '../../src/studio/flows/flow';
import { FLOWS, flowOf, flowsAt } from '../../src/studio/flows/flows';
import { BOX, layOut, type Box } from '../../src/studio/flows/layout';
import { widthOf, wrap } from '../../src/studio/flows/words';
import { markerOf } from '../../src/studio/map/markers';

const nodes = FLOWS.flatMap((flow) => flow.nodes.map((node) => ({ flow, node })));

describe('the flows of the studio', () => {
  it('have ids of their own, that a review can go by', () => {
    const ids = FLOWS.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const flow of FLOWS) {
      const own = flow.nodes.map(({ id }) => id);
      expect(new Set(own).size, flow.id).toBe(own.length);
      expect([flow.id, ...own].filter((id) => id.includes('.') || id.includes(':'))).toEqual([]);
      for (const node of flow.nodes)
        expect(readItem(itemOf(flow, node))).toEqual({ flow: flow.id, node: node.id });
      expect(readItem(itemOf(flow))).toEqual({ flow: flow.id, node: null });
    }
  });

  it('lead from boxes that are there to others that are', () => {
    for (const { id, nodes: own, edges } of FLOWS) {
      const known = new Set(own.map((node) => node.id));
      for (const { from, to } of edges) {
        expect(known.has(from), `${id}: ${from}`).toBe(true);
        expect(known.has(to), `${id}: ${to}`).toBe(true);
        expect(from).not.toBe(to);
      }
      const joined = new Set(edges.flatMap(({ from, to }) => [from, to]));
      expect(
        own.filter((node) => !joined.has(node.id)).map((node) => node.id),
        `${id} has boxes that nothing leads to`,
      ).toEqual([]);
      const pairs = edges.map(({ from, to }) => `${from}>${to}`);
      expect(new Set(pairs).size, id).toBe(pairs.length);
    }
  });

  it('leave out no mission and nothing there is to do', () => {
    const missions = new Set(nodes.flatMap(({ node }) => node.mission ?? []));
    expect(MISSIONS.map(({ id }) => id).filter((id) => !missions.has(id))).toEqual([]);
    const pastimes = new Set(nodes.flatMap(({ node }) => node.pastimes ?? []));
    expect(PASTIME_IDS.filter((id) => !pastimes.has(id))).toEqual([]);
  });

  it('know where on the map each place is', () => {
    const lost = nodes.filter(({ node }) => node.place !== undefined && !markerOf(node.place));
    expect(lost.map(({ flow, node }) => `${flow.id}.${node.id}: ${node.place ?? ''}`)).toEqual([]);
    expect(flowsAt('job-depot').map(({ flow }) => flow.id)).toContain('job-delivery');
    expect(flowOf('job-delivery')?.title).toBe('Giao hàng');
    expect(flowOf('nowhere')).toBeUndefined();
  });

  it('are written in Vietnamese all through', () => {
    const texts = nodes.flatMap(({ node }) => [
      node.name,
      node.note ?? 'à',
      ...(node.facts ?? []).flat(),
    ]);
    expect(texts.filter((text) => text === '' || /undefined|NaN|\{|\}/u.test(text))).toEqual([]);
    for (const { id } of NODE_KINDS)
      expect(
        nodes.some(({ node }) => node.kind === id),
        id,
      ).toBe(true);
  });
});

const overlap = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('the layout of a flow', () => {
  it.each(FLOWS.map((flow) => [flow.id, flow] as const))(
    'keeps the boxes of %s apart',
    (_, flow) => {
      const { boxes, lines, width, height } = layOut(flow);
      expect(boxes).toHaveLength(flow.nodes.length);
      expect(lines).toHaveLength(flow.edges.length);
      boxes.forEach((box, index) => {
        for (const other of boxes.slice(index + 1))
          expect(overlap(box, other), `${box.node.id} and ${other.node.id}`).toBe(false);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(box.y + box.height).toBeLessThanOrEqual(height);
      });
    },
  );

  it('lets no line run through a box that it does not belong to', () => {
    const through = FLOWS.flatMap((flow) => {
      const { boxes, lines } = layOut(flow);
      return lines.flatMap(({ edge, corners }) =>
        boxes
          .filter(({ node }) => node.id !== edge.from && node.id !== edge.to)
          .filter((box) =>
            corners.slice(1).some((to, index) => {
              const from = corners[index];
              if (!from || Math.abs(from.x - to.x) > 0.5) return false;
              const [top, bottom] = [Math.min(from.y, to.y), Math.max(from.y, to.y)];
              const beside = to.x <= box.x || to.x >= box.x + box.width;
              return !beside && top < box.y + box.height && bottom > box.y;
            }),
          )
          .map(({ node }) => `${flow.id}: ${edge.from}>${edge.to} through ${node.id}`),
      );
    });
    expect(through).toEqual([]);
  });

  it('puts what comes first on top, and draws a way back the other way round', () => {
    const flow = flowOf('job-fish');
    if (!flow) throw new Error('No such flow');
    const { boxes, lines } = layOut(flow);
    const y = (id: string): number => boxes.find(({ node }) => node.id === id)?.y ?? NaN;
    expect(y('spot')).toBeLessThan(y('cast'));
    expect(y('cast')).toBeLessThan(y('pull'));
    const again = lines.find(({ edge }) => edge.from === 'pull' && edge.to === 'cast');
    expect(again?.back).toBe(true);
    expect(again?.corners[0]?.y).toBeGreaterThan(again?.corners.at(-1)?.y ?? NaN);
    expect(again?.label).not.toBeNull();
  });

  it('breaks words into lines that fit a box', () => {
    const room = BOX.width - BOX.sign - BOX.right;
    for (const { node } of nodes)
      for (const line of wrap(node.name, BOX.name.size, room))
        expect(widthOf(line) * BOX.name.size, line).toBeLessThanOrEqual(room);
    expect(wrap('một hai ba', 10, 30)).toEqual(['một', 'hai ba']);
    expect(wrap('', 10, 30)).toEqual([]);
  });
});
