import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { flowOf } from '../flows/flows';
import type { Size } from '../flows/usePanZoom';
import type { RoomProps } from '../place';
import type { Reviews } from '../review/reviewStore';
import { useReviews } from '../review/useReview';
import { APART, type Mark } from './arrange';
import { Ground } from './Ground';
import { recall, remember } from './mapMemory';
import { MarkerPanel, PilePanel, RoutePanel, SpotPanel } from './MapPanel';
import { MapShelves } from './MapShelves';
import { meters, type Marker, type Point } from './marker';
import { MARKERS, markerOf } from './markers';
import { Minimap } from './Minimap';
import { routeOf, type Halt } from './routes';
import { between, isOnMap, readSight, spotItem, type Sight } from './sight';
import { Signs, type Pin } from './Signs';
import { useCountry } from './useCountry';
import { useMapView } from './useMapView';
import {
  isSeen,
  kept,
  lookAt,
  NEAREST,
  roundLength,
  under,
  wholeCountry,
  type MapView,
} from './view';
import './map.css';

/** One goes at least so near to a single thing, in pixels to a meter. */
const NEAR = 9;
/** And whoever wants to see it from close by. */
const CLOSE = 20;
const RULER = 130;

const markerIn = (sight: Sight): Marker | null =>
  sight.kind === 'marker' ? (markerOf(sight.id) ?? null) : null;

const routeIn = (sight: Sight) => {
  const flow = sight.kind === 'flow' ? flowOf(sight.id) : undefined;
  return flow ? { flow, route: routeOf(flow) } : null;
};

/** What of the map shows what the address asks for, or null where it asks for nothing. */
function viewOf(item: string | null, window: Size, scale: number): MapView | null {
  const sight = readSight(item);
  if (sight.kind === 'spot') return lookAt([sight.at], window, Math.max(scale, NEAR));
  const stops = routeIn(sight)?.route.stops.map(({ marker }) => marker);
  if (stops) return lookAt(stops, window);
  const marker = markerIn(sight);
  // Of a way, or of the ground of a dog, all is seen.
  const { x, z, radius = 0, way = [] } = marker ?? { x: 0, z: 0 };
  const reach = [-radius, radius].map((away) => ({ x: x + away, z: z + away }));
  return marker && lookAt([...reach, ...way], window, Math.max(scale, NEAR));
}

/** The pins that somebody has something to say about. */
function pinsOf(reviews: Reviews): readonly Pin[] {
  return Object.entries(reviews).flatMap(([id, { verdict, note }]): Pin[] => {
    if (!id.startsWith('map:') || (verdict === 'new' && note.trim() === '')) return [];
    const item = id.slice('map:'.length);
    const sight = readSight(item);
    return sight.kind === 'spot' ? [{ item, at: sight.at, verdict, note: note.trim() }] : [];
  });
}

/** Bản đồ: the country from above, with everything that there is in it. */
export function MapRoom({ reviews, item, go }: RoomProps) {
  const all = useReviews(reviews);
  const { country, share, failed } = useCountry();
  const [start] = useState(recall);
  const [hidden, setHidden] = useState(start.hidden);
  const [pile, setPile] = useState<readonly Marker[] | null>(null);
  const sight = useMemo(() => readSight(item), [item]);
  const marker = markerIn(sight);
  /** What one has gone to look at, until one moves the map oneself. */
  const aim = useRef(item);
  const { frame, view, size, dragged, look, closer, farther } = useMapView({
    begin: (window) => viewOf(item, window, NEAR) ?? start.view ?? wholeCountry(window),
    resized: (window, last) => {
      const spot = marker ?? (sight.kind === 'spot' ? sight.at : null);
      const next = viewOf(aim.current, window, last.scale);
      if (next) return next;
      // What was clicked on must not end up behind the panel that tells about it.
      if (spot && !isSeen(last, spot, window)) return lookAt([spot], window, last.scale);
      return kept(last, window);
    },
    onGesture: () => {
      aim.current = null;
    },
  });
  /** The flow that is drawn: it stays while one goes from stop to stop. */
  const [trail, setTrail] = useState(() => routeIn(sight));
  const asked = sight.kind === 'flow' ? sight.id : null;
  if (asked !== null && asked !== trail?.flow.id) {
    const next = routeIn(sight);
    if (next || trail) setTrail(next);
  }
  const isStop = trail?.route.stops.some((stop) => stop.marker === marker) ?? false;
  if (trail && asked === null && !isStop) setTrail(null);

  /** Where one has come to by clicking on the map itself: it is in the window already. */
  const here = useRef(item);
  const select = useCallback(
    (next: string | null): void => {
      here.current = next;
      aim.current = null;
      setPile(null);
      go({ room: 'map', item: next });
    },
    [go],
  );
  const travel = useCallback(
    (next: string | null): void => {
      select(next);
      aim.current = next;
      look((window, last) => viewOf(next, window, last.scale) ?? last);
    },
    [look, select],
  );
  useEffect(() => {
    // Back and forth in the browser, and links from the other rooms.
    if (here.current === item) return;
    here.current = item;
    aim.current = item;
    look((window, last) => {
      return viewOf(item, window, last.scale) ?? last;
    });
  }, [item, look]);

  useEffect(() => {
    // Not at every step of the way.
    const later = setTimeout(() => {
      remember({ view, hidden });
    }, 300);
    return () => {
      clearTimeout(later);
    };
  }, [view, hidden]);
  useEffect(() => {
    const press = ({ key }: KeyboardEvent): void => {
      if (key === 'Escape') select(null);
    };
    window.addEventListener('keydown', press);
    return () => {
      window.removeEventListener('keydown', press);
    };
  }, [select]);

  const shown = useMemo(
    () =>
      // Along a flow one wants to see the flow, and the places to know where one is.
      MARKERS.filter(({ layer }) => (trail ? layer === 'places' : !hidden.includes(layer))),
    [hidden, trail],
  );
  const pins = useMemo(() => pinsOf(all), [all]);

  const open = useCallback(
    ({ marker: first, all: heap }: Mark): void => {
      if (heap.length === 1) {
        select(first.id);
        return;
      }
      const spread = Math.max(...heap.map((each) => between(each, first)));
      if (spread * NEAREST < APART * 1.1) setPile(heap);
      else look((window) => lookAt(heap, window, NEAREST));
    },
    [look, select],
  );
  const halt = useCallback(
    ({ stops }: Halt): void => {
      const [first] = stops;
      if (!first) return;
      const spots = stops.map((stop) => stop.marker);
      const spread = Math.max(...spots.map((each) => between(each, first.marker)));
      if (spread * NEAREST < APART * 1.1) select(first.marker.id);
      else look((window) => lookAt(spots, window, NEAREST));
    },
    [look, select],
  );
  const pin = (event: MouseEvent<HTMLElement>): void => {
    if (dragged() || !view) return;
    const { left, top } = event.currentTarget.getBoundingClientRect();
    const at = under(view, event.clientX - left, event.clientY - top);
    if (isOnMap(at)) select(spotItem(at));
  };
  const visit = (at: Point): void => {
    look((window, last) => lookAt([at], window, last.scale));
  };

  const props = { reviews, go, onGo: travel };
  const panel = pile ? (
    <PilePanel markers={pile} onGo={travel} />
  ) : marker ? (
    <MarkerPanel
      key={marker.id}
      marker={marker}
      trail={trail?.flow ?? null}
      onNear={() => {
        aim.current = null;
        look((window, last) => lookAt([marker], window, Math.max(last.scale * 1.8, CLOSE)));
      }}
      {...props}
    />
  ) : sight.kind === 'spot' ? (
    <SpotPanel key={item} at={sight.at} {...props} />
  ) : sight.kind === 'flow' && trail ? (
    <RoutePanel key={trail.flow.id} {...trail} {...props} />
  ) : null;
  return (
    <div className="room map" data-open={panel !== null}>
      <MapShelves
        reviews={all}
        item={item}
        trail={trail?.flow ?? null}
        hidden={hidden}
        pins={pins}
        onHide={setHidden}
        onGo={travel}
      />
      <div className="map__stage">
        <div ref={frame} className="map__frame" onClick={pin}>
          {view && country && (
            <Ground country={country} view={view} size={size} surveyed={share === 1} />
          )}
          {view && (
            <div
              className="signs"
              style={{ transform: `translate(${String(view.x)}px, ${String(view.y)}px)` }}
            >
              <Signs
                markers={shown}
                scale={view.scale}
                selected={marker}
                route={trail?.route ?? null}
                pins={pins}
                pinned={sight.kind === 'spot' ? sight.at : null}
                reviews={all}
                onMark={open}
                onHalt={halt}
                onPin={select}
              />
            </div>
          )}
        </div>
        <div className="map__zoom" role="group" aria-label="Phóng to, thu nhỏ">
          <button type="button" aria-label="Phóng to" onClick={closer}>
            +
          </button>
          <button type="button" aria-label="Thu nhỏ" onClick={farther}>
            −
          </button>
          <button
            type="button"
            onClick={() => {
              look(wholeCountry);
            }}
          >
            Xem hết
          </button>
        </div>
        {view && country && (
          <Minimap country={country} share={share} view={view} size={size} onGo={visit} />
        )}
        {view && <Ruler scale={view.scale} />}
        {share < 1 && (
          <p className="map__news" role="status">
            {failed
              ? 'Trình duyệt này không vẽ được nền bản đồ, chỉ có các dấu.'
              : country
                ? `Đang vẽ làng từ trên cao… ${String(Math.round(share * 100))}%`
                : 'Đang dựng làng để nhìn từ trên cao…'}
          </p>
        )}
      </div>
      {panel}
    </div>
  );
}

/** How long a hundred meters are, and which way is north. */
function Ruler({ scale }: { readonly scale: number }) {
  const length = roundLength(scale, RULER);
  return (
    <div className="ruler">
      <svg viewBox="-10 -14 20 26" aria-hidden="true">
        <path d="M0 -12L7 9L0 5L-7 9Z" />
      </svg>
      <b>Bắc</b>
      <i style={{ width: length * scale }} />
      {meters(length)}
      <span>Kéo để đi, lăn chuột để gần xa, bấm chỗ trống để ghim góp ý</span>
    </div>
  );
}
