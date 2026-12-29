import type { Flow } from '../flows/flow';
import { itemOf } from '../flows/flow';
import { flowsAt } from '../flows/flows';
import type { Go } from '../place';
import { ReviewPanel } from '../review/ReviewPanel';
import type { ReviewStore } from '../review/reviewStore';
import { between, coordinates, flowItem, nearestTo, spotItem, whereabouts } from './sight';
import { LayerSign } from './LayerSign';
import { assetsAt } from './links';
import { meters, type Fact, type Marker, type Point } from './marker';
import { layerOf } from './markers';
import type { Route } from './routes';

/** How many of the things round an empty spot are told, and from how near by. */
const NEIGHBOURS = 5;
const NEARBY = 40;

interface PanelProps {
  readonly reviews: ReviewStore;
  readonly go: Go;
  /** Selects something and goes there. */
  readonly onGo: (item: string | null) => void;
}

function Facts({ facts }: { readonly facts: readonly Fact[] }) {
  return (
    <dl className="facts">
      {facts.map(([about, what], index) => (
        <div key={index}>
          <dt>{about}</dt>
          <dd>{what}</dd>
        </div>
      ))}
    </dl>
  );
}

function Close({ onGo }: Pick<PanelProps, 'onGo'>) {
  return (
    <button
      type="button"
      className="quiet map__close"
      onClick={() => {
        onGo(null);
      }}
    >
      Đóng
    </button>
  );
}

/** One thing of the map: what there is to know, and where else in the workshop it turns up. */
export function MarkerPanel({
  marker,
  reviews,
  go,
  onGo,
  trail,
  onNear,
}: PanelProps & {
  readonly marker: Marker;
  /** The flow that one came here by. */
  readonly trail: Flow | null;
  readonly onNear: () => void;
}) {
  const [flows, assets] = [flowsAt(marker.id), assetsAt(marker)];
  return (
    <ReviewPanel reviews={reviews} id={`map:${marker.id}`} title={marker.name}>
      <p className="map__kind">
        <LayerSign layer={marker.layer} />
        {layerOf(marker.layer).name}
      </p>
      <Facts facts={[...marker.facts, ['Toạ độ', coordinates(marker)]]} />
      <div className="map__links">
        {trail && (
          <button
            type="button"
            onClick={() => {
              go({ room: 'map', item: flowItem(trail.id) });
            }}
          >
            ← {trail.title}
          </button>
        )}
        <button type="button" onClick={onNear}>
          Tới gần xem
        </button>
        <Close onGo={onGo} />
      </div>
      {flows.length > 0 && (
        <section className="map__list">
          <h3>Xem luồng</h3>
          {flows.map(({ flow, node }) => (
            <button
              key={flow.id}
              type="button"
              onClick={() => {
                go({ room: 'flows', item: itemOf(flow, node) });
              }}
            >
              {flow.title}
            </button>
          ))}
        </section>
      )}
      {assets.length > 0 && (
        <section className="map__list">
          <h3>Xem tài sản</h3>
          {assets.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                go({ room: 'assets', item: id });
              }}
            >
              {name}
            </button>
          ))}
        </section>
      )}
    </ReviewPanel>
  );
}

/** A flow that is drawn on the map: its stops, in their order. */
export function RoutePanel({
  flow,
  route,
  reviews,
  go,
  onGo,
}: PanelProps & { readonly flow: Flow; readonly route: Route }) {
  const firsts = route.stops.filter(
    ({ number }, index) => route.stops[index - 1]?.number !== number,
  );
  return (
    <ReviewPanel reviews={reviews} id={`map:${flowItem(flow.id)}`} title={flow.title}>
      <p>{flow.about}</p>
      <section className="map__list map__stops">
        <h3>Đi qua {route.stops.length} chỗ</h3>
        {firsts.map(({ number, node, marker }) => (
          <button
            key={node.id}
            type="button"
            onClick={() => {
              onGo(marker.id);
            }}
          >
            <b>{number}</b>
            <span>
              {node.name}
              <small>
                {node.also?.length ? `${String(node.also.length + 1)} chỗ` : marker.name}
              </small>
            </span>
          </button>
        ))}
      </section>
      <div className="map__links">
        <button
          type="button"
          onClick={() => {
            go({ room: 'flows', item: flow.id });
          }}
        >
          Xem sơ đồ luồng
        </button>
        <Close onGo={onGo} />
      </div>
    </ReviewPanel>
  );
}

/** A spot on open ground, for remarks about what is missing there. */
export function SpotPanel({ at, reviews, onGo }: PanelProps & { readonly at: Point }) {
  const near = nearestTo(at, NEIGHBOURS).filter((marker) => between(marker, at) < NEARBY);
  return (
    <ReviewPanel reviews={reviews} id={`map:${spotItem(at)}`} title={`Chỗ ${whereabouts(at)}`}>
      <p className="map__hint">
        Viết góp ý ở dưới thì chỗ này được ghim lại. Không viết gì thì thôi, không lưu.
      </p>
      <Facts
        facts={[
          ['Toạ độ', coordinates(at)],
          ...(near.length === 0
            ? [['Quanh đây', `trong ${meters(NEARBY)} không có gì trên bản đồ`] as const]
            : []),
        ]}
      />
      <Nearby markers={near} title="Gần đây có" onGo={onGo} />
      <div className="map__links">
        <Close onGo={onGo} />
      </div>
    </ReviewPanel>
  );
}

/** Several things in one place that cannot be told apart however near one goes. */
export function PilePanel({
  markers,
  onGo,
}: Pick<PanelProps, 'onGo'> & { readonly markers: readonly Marker[] }) {
  return (
    <aside className="review" aria-label="Những thứ ở cùng một chỗ">
      <h2>Ở đây có {markers.length} thứ</h2>
      <Nearby markers={markers} title="Bấm vào thứ muốn xem" onGo={onGo} />
      <div className="map__links">
        <Close onGo={onGo} />
      </div>
    </aside>
  );
}

interface NearbyProps extends Pick<PanelProps, 'onGo'> {
  readonly title: string;
  readonly markers: readonly Marker[];
}

function Nearby({ title, markers, onGo }: NearbyProps) {
  if (markers.length === 0) return null;
  return (
    <section className="map__list">
      <h3>{title}</h3>
      {markers.map(({ id, name, layer }) => (
        <button
          key={id}
          type="button"
          onClick={() => {
            onGo(id);
          }}
        >
          <LayerSign layer={layer} />
          {name}
        </button>
      ))}
    </section>
  );
}
