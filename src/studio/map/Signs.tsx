import { memo, useMemo, type MouseEvent } from 'react';
import type { Reviews, Verdict } from '../review/reviewStore';
import { APART, labelsOf, LABEL, marksOf, SIGN, type Label, type Mark } from './arrange';
import { LayerSign, tint } from './LayerSign';
import type { Marker, Point } from './marker';
import { bowed, haltsOf, spoken, waysBetween, type Halt, type Route } from './routes';
import { EXTENT, onMap } from './view';

/** A free pin: a remark about a spot where there is nothing else. */
export interface Pin {
  readonly item: string;
  readonly at: Point;
  readonly verdict: Verdict;
  readonly note: string;
}

interface SignsProps {
  readonly markers: readonly Marker[];
  /** Pixels to a meter. */
  readonly scale: number;
  readonly selected: Marker | null;
  readonly route: Route | null;
  readonly pins: readonly Pin[];
  /** The pin that is looked at, or the spot where there may be one. */
  readonly pinned: Point | null;
  readonly reviews: Reviews;
  readonly onMark: (mark: Mark) => void;
  readonly onHalt: (halt: Halt) => void;
  readonly onPin: (item: string) => void;
}

const at = ({ x, y }: { x: number; y: number }): { transform: string } => ({
  transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`,
});

/** Everything that is drawn on the map, `scale` pixels to a meter from its north-western corner. */
export const Signs = memo(function Signs(props: SignsProps) {
  const { markers, scale, selected, route, pins, pinned, reviews, onMark, onHalt, onPin } = props;
  const halts = useMemo(() => (route ? haltsOf(route, scale) : []), [route, scale]);
  const { marks, labels } = useMemo(
    () => arranged(markers, scale, selected, halts),
    [markers, scale, selected, halts],
  );
  const click = (event: MouseEvent, then: () => void): void => {
    event.stopPropagation();
    then();
  };
  return (
    <>
      <svg
        className="ways"
        width={EXTENT.width * scale}
        height={EXTENT.height * scale}
        aria-hidden="true"
      >
        <defs>
          <marker
            id="way-arrow"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="15"
            markerHeight="15"
            markerUnits="userSpaceOnUse"
            orient="auto"
          >
            <path d="M0 0.6L9.6 5L0 9.4L2.4 5Z" />
          </marker>
        </defs>
        {selected && <Reach marker={selected} scale={scale} />}
        {route &&
          waysBetween(halts, route).map(([from, to]) => {
            const d = bowed(onMap(from, scale), onMap(to, scale));
            const key = `${keyOf(from)}>${keyOf(to)}`;
            return (
              <g key={key}>
                <path className="leg leg--under" d={d} />
                <path className="leg" d={d} markerEnd="url(#way-arrow)" />
              </g>
            );
          })}
      </svg>
      {labels.map((label) => (
        <Name key={label.marker.id} label={label} selected={label.marker === selected} />
      ))}
      {marks.map((mark) => {
        const { marker, all } = mark;
        const more = all.length - 1;
        const verdict = worst(all, reviews);
        return (
          <button
            key={marker.id}
            type="button"
            className="mark"
            style={at(mark)}
            aria-pressed={marker === selected}
            aria-label={more > 0 ? `${marker.name} và ${String(more)} thứ nữa` : marker.name}
            title={more > 0 ? `${marker.name} và ${String(more)} thứ nữa` : marker.name}
            onClick={(event) => {
              click(event, () => {
                onMark(mark);
              });
            }}
          >
            <LayerSign layer={marker.layer} />
            {more > 0 && <b>{all.length}</b>}
            {verdict !== 'new' && <i className="dot" data-verdict={verdict} />}
          </button>
        );
      })}
      {halts.map((halt) => (
        <button
          key={keyOf(halt)}
          type="button"
          className="halt"
          style={at(onMap(halt, scale))}
          title={wordsOf(halt)}
          onClick={(event) => {
            click(event, () => {
              onHalt(halt);
            });
          }}
        >
          <span>{numbersOf(halt)}</span>
        </button>
      ))}
      {pins.map(({ item, at: spot, verdict, note }) => (
        <button
          key={item}
          type="button"
          className="pin"
          data-verdict={verdict}
          style={at(onMap(spot, scale))}
          aria-label={`Ghim ${note || item}`}
          title={note || 'Ghim'}
          onClick={(event) => {
            click(event, () => {
              onPin(item);
            });
          }}
        >
          <PinShape />
        </button>
      ))}
      {pinned && (
        <span className="pin pin--here" style={at(onMap(pinned, scale))}>
          <PinShape />
        </span>
      )}
    </>
  );
});

function PinShape() {
  return (
    <svg viewBox="-12 -30 24 32" aria-hidden="true">
      <path d="M0 0C-3 -8 -10 -11 -10 -18.5a10 10 0 0 1 20 0C10 -11 3 -8 0 0Z" />
      <circle cy="-18.5" r="3.8" />
    </svg>
  );
}

/** The signs and the names; along a flow its stops stand for whatever is there. */
function arranged(
  markers: readonly Marker[],
  scale: number,
  selected: Marker | null,
  halts: readonly Halt[],
): { readonly marks: readonly Mark[]; readonly labels: readonly Label[] } {
  const stops = halts.map(({ x, z, stops: all }) => {
    const [first] = all;
    const shared = first && all.every(({ marker }) => marker === first.marker);
    return { ...onMap({ x, z }, scale), width: numberWidth(all), marker: shared && first.marker };
  });
  const marks = marksOf(markers, scale, selected).filter(
    ({ marker, x, y }) =>
      marker === selected || !stops.some((stop) => Math.hypot(stop.x - x, stop.y - y) < APART),
  );
  const taken = stops.map(({ x, y, width }) => ({
    ...{ left: x - width / 2, right: x + width / 2, top: y - 16, bottom: y + 16 },
  }));
  const named = stops.flatMap(({ x, y, marker }): Mark[] =>
    marker && marker !== selected ? [{ marker, all: [marker], x, y }] : [],
  );
  const always = new Set(named.map(({ marker }) => marker));
  return { marks, labels: labelsOf([...named, ...marks], scale, selected, taken, always) };
}

const numbersOf = ({ stops }: Pick<Halt, 'stops'>): string =>
  spoken(stops.map(({ number }) => number));

const keyOf = (halt: Halt): string => `${numbersOf(halt)}@${String(halt.x)},${String(halt.z)}`;

/** What there is at a halt: "2. Đem tới người nhận: Thầy giáo". */
const wordsOf = ({ stops }: Halt): string =>
  stops
    .map(({ number, node, marker }) => `${String(number)}. ${node.name} (${marker.name})`)
    .join('\n');

const numberWidth = (stops: Halt['stops']): number =>
  Math.max(numbersOf({ stops }).length * 8 + 14, 32);

/** The worst that is thought of any of them: what has to be mended must not be overlooked. */
function worst(markers: readonly Marker[], reviews: Reviews): Verdict {
  const verdicts = markers.map(({ id }) => reviews[`map:${id}`]?.verdict ?? 'new');
  if (verdicts.includes('fix')) return 'fix';
  return verdicts.includes('good') ? 'good' : 'new';
}

function Name({ label, selected }: { readonly label: Label; readonly selected: boolean }) {
  const { marker, x, y, width } = label;
  return (
    <span
      className="name"
      data-layer={marker.layer}
      data-selected={selected}
      style={{
        ...tint(marker.layer),
        ...at({ x: x - width / 2, y: y - LABEL.height / 2 }),
        width,
        height: LABEL.height,
        fontSize: LABEL.size,
      }}
    >
      {marker.short ?? marker.name}
    </span>
  );
}

/** How far something reaches, and the way it goes. */
function Reach({ marker, scale }: { readonly marker: Marker; readonly scale: number }) {
  const { x, y } = onMap(marker, scale);
  const way = marker.way?.map((spot) => onMap(spot, scale)) ?? [];
  const d = way
    .map((spot, index) => `${index === 0 ? 'M' : 'L'}${spot.x.toFixed(1)} ${spot.y.toFixed(1)}`)
    .join('');
  return (
    <g style={tint(marker.layer)}>
      {marker.radius !== undefined && marker.radius * scale > SIGN / 2 && (
        <circle className="reach" cx={x} cy={y} r={marker.radius * scale} />
      )}
      {d !== '' && (
        <>
          <path className="way way--under" d={d} />
          <path className="way" d={d} markerEnd="url(#way-arrow)" />
        </>
      )}
    </g>
  );
}
