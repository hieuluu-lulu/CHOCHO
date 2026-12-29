import { useEffect, useMemo, useRef, useState } from 'react';
import { plain } from '../map/plain';
import type { RoomProps } from '../place';
import { ReviewPanel, VerdictDot } from '../review/ReviewPanel';
import type { Reviews, Verdict } from '../review/reviewStore';
import { useReviews } from '../review/useReview';
import { Diagram } from './Diagram';
import { FLOW_GROUPS, itemOf, NODE_KINDS, readItem, type Flow, type FlowNode } from './flow';
import { FLOWS, flowOf } from './flows';
import './flows.css';

/** What is thought of a flow: of all of it, or else whether something in it has to be mended. */
function verdictOf(flow: Flow, reviews: Reviews): Verdict {
  const own = reviews[`flows:${flow.id}`]?.verdict ?? 'new';
  const wrong = flow.nodes.some(
    (node) => reviews[`flows:${itemOf(flow, node)}`]?.verdict === 'fix',
  );
  return wrong ? 'fix' : own;
}

/** Luồng: what leads to what in the game, drawn, and what is thought of it. */
export function FlowsRoom({ reviews, item, go }: RoomProps) {
  const all = useReviews(reviews);
  const [search, setSearch] = useState('');
  const wanted = readItem(item ?? '');
  const flow = flowOf(wanted.flow) ?? FLOWS[0];
  const found = useMemo(() => {
    const words = plain(search.trim());
    return FLOWS.filter(
      ({ title, nodes }) =>
        words === '' ||
        plain(title).includes(words) ||
        nodes.some(({ name }) => plain(name).includes(words)),
    );
  }, [search]);
  const list = useRef<HTMLElement>(null);
  useEffect(() => {
    // Whoever comes by a link sees which one it is in the list.
    list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [flow]);
  if (!flow) return null;
  const node = flow.nodes.find(({ id }) => id === wanted.node) ?? null;
  const select = (next: FlowNode | null): void => {
    go({ room: 'flows', item: next ? itemOf(flow, next) : flow.id });
  };
  return (
    <div className="room flows" data-open="true">
      <nav ref={list} className="shelves shelves--acts" aria-label="Các luồng">
        <input
          type="search"
          value={search}
          placeholder="Tìm luồng, việc, đồ…"
          aria-label="Tìm luồng"
          onChange={(event) => {
            setSearch(event.target.value);
          }}
        />
        {found.length === 0 && <p>Không có luồng nào như vậy.</p>}
        {FLOW_GROUPS.map(({ id, name }) => {
          const own = found.filter(({ group }) => group === id);
          if (own.length === 0) return null;
          return (
            <section key={id}>
              <h2>{name}</h2>
              {own.map((each) => (
                <button
                  key={each.id}
                  type="button"
                  aria-pressed={each === flow}
                  onClick={() => {
                    go({ room: 'flows', item: each.id });
                  }}
                >
                  <VerdictDot verdict={verdictOf(each, all)} />
                  {each.title}
                </button>
              ))}
            </section>
          );
        })}
      </nav>
      <Diagram
        key={flow.id}
        flow={flow}
        reviews={all}
        selected={node?.id ?? null}
        onSelect={select}
      />
      {node ? (
        <ReviewPanel
          key={`flows:${itemOf(flow, node)}`}
          reviews={reviews}
          id={`flows:${itemOf(flow, node)}`}
          title={node.name}
        >
          <NodeFacts flow={flow} node={node} onSelect={select} />
          <div className="flows__links">
            {node.place !== undefined && (
              <button
                type="button"
                onClick={() => {
                  go({ room: 'map', item: node.place ?? null });
                }}
              >
                Xem trên bản đồ
              </button>
            )}
            <button
              type="button"
              className="quiet"
              onClick={() => {
                select(null);
              }}
            >
              ← Cả luồng
            </button>
          </div>
        </ReviewPanel>
      ) : (
        <ReviewPanel
          key={`flows:${flow.id}`}
          reviews={reviews}
          id={`flows:${flow.id}`}
          title={flow.title}
        >
          <p>{flow.about}</p>
          <p className="flows__hint">Bấm vào từng ô để xem chi tiết và góp ý riêng ô đó.</p>
          {flow.nodes.some(({ place }) => place !== undefined) && (
            <div className="flows__links">
              <button
                type="button"
                onClick={() => {
                  go({ room: 'map', item: `flow.${flow.id}` });
                }}
              >
                Vẽ luồng này lên bản đồ
              </button>
            </div>
          )}
        </ReviewPanel>
      )}
    </div>
  );
}

interface NodeFactsProps {
  readonly flow: Flow;
  readonly node: FlowNode;
  readonly onSelect: (node: FlowNode) => void;
}

function NodeFacts({ flow, node, onSelect }: NodeFactsProps) {
  const at = (id: string): FlowNode[] => flow.nodes.filter((each) => each.id === id);
  const before = flow.edges.filter(({ to }) => to === node.id).flatMap(({ from }) => at(from));
  const after = flow.edges.filter(({ from }) => from === node.id).flatMap(({ to }) => at(to));
  return (
    <>
      <p className="flows__kind" data-kind={node.kind}>
        {NODE_KINDS.find(({ id }) => id === node.kind)?.name}
        {node.note !== undefined && <span>{node.note}</span>}
      </p>
      {node.facts && node.facts.length > 0 && (
        <dl className="facts">
          {node.facts.map(([about, what], index) => (
            <div key={index}>
              <dt>{about}</dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      )}
      <Neighbours name="Trước đó" nodes={before} onSelect={onSelect} />
      <Neighbours name="Tiếp theo" nodes={after} onSelect={onSelect} />
    </>
  );
}

interface NeighboursProps {
  readonly name: string;
  readonly nodes: readonly FlowNode[];
  readonly onSelect: (node: FlowNode) => void;
}

function Neighbours({ name, nodes, onSelect }: NeighboursProps) {
  if (nodes.length === 0) return null;
  return (
    <section className="flows__near">
      <h3>{name}</h3>
      {nodes.map((node) => (
        <button
          key={node.id}
          type="button"
          data-kind={node.kind}
          onClick={() => {
            onSelect(node);
          }}
        >
          {node.name}
        </button>
      ))}
    </section>
  );
}
