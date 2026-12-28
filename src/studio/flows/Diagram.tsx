import { useMemo, type KeyboardEvent } from 'react';
import type { Reviews, Verdict } from '../review/reviewStore';
import { itemOf, NODE_KINDS, type Flow, type FlowNode } from './flow';
import { BOX, LABEL, layOut, pathOf, type Box } from './layout';
import { NodeShape, NodeSign } from './NodeShape';
import { usePanZoom } from './usePanZoom';

interface DiagramProps {
  readonly flow: Flow;
  readonly reviews: Reviews;
  /** The box that is looked at. */
  readonly selected: string | null;
  readonly onSelect: (node: FlowNode | null) => void;
}

/** A flow, drawn: its boxes top down, with lines from each to whatever comes after it. */
export function Diagram({ flow, reviews, selected, onSelect }: DiagramProps) {
  const picture = useMemo(() => layOut(flow), [flow]);
  const { frame, view, dragged, fit, closer, farther } = usePanZoom(picture);
  const { x, y, scale } = view;
  return (
    <div className="diagram">
      <div
        ref={frame}
        className="diagram__frame"
        onClick={() => {
          if (!dragged()) onSelect(null);
        }}
      >
        <svg role="group" aria-label={`Sơ đồ: ${flow.title}`}>
          <defs>
            <marker
              id="arrow"
              viewBox="0 0 10 10"
              refX="8.4"
              refY="5"
              markerWidth="9"
              markerHeight="9"
              markerUnits="userSpaceOnUse"
              orient="auto"
            >
              <path d="M0 0.6L9.6 5L0 9.4L2.4 5Z" />
            </marker>
          </defs>
          <g transform={`translate(${String(x)} ${String(y)}) scale(${String(scale)})`}>
            {picture.lines.map(({ edge, corners, back }) => (
              <path
                key={`${edge.from}>${edge.to}`}
                className="line"
                data-back={back}
                data-near={edge.from === selected || edge.to === selected}
                d={pathOf(corners)}
                markerEnd="url(#arrow)"
              />
            ))}
            {picture.boxes.map((box) => (
              <NodeBox
                key={box.node.id}
                box={box}
                verdict={reviews[`flows:${itemOf(flow, box.node)}`]?.verdict ?? 'new'}
                selected={box.node.id === selected}
                onSelect={() => {
                  if (!dragged()) onSelect(box.node);
                }}
              />
            ))}
            {picture.lines.map(
              ({ edge, label }) =>
                label && (
                  <g
                    key={`${edge.from}>${edge.to}`}
                    className="line__label"
                    transform={`translate(${String(label.x)} ${String(label.y)})`}
                  >
                    <rect
                      x={-label.width / 2}
                      y={-LABEL.height / 2}
                      width={label.width}
                      height={LABEL.height}
                      rx={LABEL.height / 2}
                    />
                    <text y={LABEL.size * 0.36} fontSize={LABEL.size}>
                      {edge.label}
                    </text>
                  </g>
                ),
            )}
          </g>
        </svg>
      </div>
      <div className="diagram__zoom" role="group" aria-label="Phóng to, thu nhỏ">
        <button type="button" aria-label="Phóng to" onClick={closer}>
          +
        </button>
        <button type="button" aria-label="Thu nhỏ" onClick={farther}>
          −
        </button>
        <button type="button" onClick={fit}>
          Xem hết
        </button>
      </div>
      <ul className="legend" aria-label="Chú thích">
        {NODE_KINDS.map(({ id, name }) => (
          <li key={id} className="node" data-kind={id}>
            <svg viewBox="-1.5 -1.5 47 31" aria-hidden="true">
              <NodeShape kind={id} width={44} height={28} />
              <g transform="translate(22 14) scale(0.9)">
                <NodeSign kind={id} />
              </g>
            </svg>
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface NodeBoxProps {
  readonly box: Box;
  readonly verdict: Verdict;
  readonly selected: boolean;
  readonly onSelect: () => void;
}

function NodeBox({ box, verdict, selected, onSelect }: NodeBoxProps) {
  const { node, x, y, width, height, name, note } = box;
  const words = name.length * BOX.name.line + note.length * BOX.note.line;
  const top = (height - words) / 2;
  return (
    <g
      className="node"
      data-kind={node.kind}
      data-verdict={verdict}
      aria-pressed={selected}
      role="button"
      tabIndex={0}
      aria-label={node.name}
      transform={`translate(${String(x)} ${String(y)})`}
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onSelect();
      }}
    >
      <NodeShape kind={node.kind} width={width} height={height} />
      <g transform={`translate(${String(BOX.sign / 2 + 3)} ${String(height / 2)})`}>
        <NodeSign kind={node.kind} />
      </g>
      <text x={BOX.sign}>
        {name.map((line, index) => (
          <tspan
            key={index}
            x={BOX.sign}
            y={top + (index + 0.76) * BOX.name.line}
            fontSize={BOX.name.size}
          >
            {line}
          </tspan>
        ))}
        {note.map((line, index) => (
          <tspan
            key={`note-${String(index)}`}
            className="node__note"
            x={BOX.sign}
            y={top + name.length * BOX.name.line + (index + 0.76) * BOX.note.line}
            fontSize={BOX.note.size}
          >
            {line}
          </tspan>
        ))}
      </text>
      {verdict !== 'new' && (
        <g
          className="node__verdict"
          data-verdict={verdict}
          transform={`translate(${String(width - 4)} 3)`}
        >
          <circle r={10} />
          <path d={verdict === 'good' ? 'M-4.4 0.4L-1.4 3.6L4.6 -3.4' : 'M0 -5V1.2M0 4.4V4.6'} />
        </g>
      )}
    </g>
  );
}
