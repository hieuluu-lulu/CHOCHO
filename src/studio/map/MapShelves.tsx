import { useMemo, useState } from 'react';
import { FLOW_GROUPS, type Flow } from '../flows/flow';
import { FLOWS } from '../flows/flows';
import { VerdictDot } from '../review/ReviewPanel';
import type { Reviews } from '../review/reviewStore';
import { flowItem, whereabouts } from './sight';
import { LayerSign } from './LayerSign';
import { LAYERS, type LayerId } from './marker';
import { MARKERS } from './markers';
import { plain } from './plain';
import type { Pin } from './Signs';

const MOST_FOUND = 60;
/** Flows that lead nowhere in particular cannot be drawn on a map. */
const PLACED = FLOWS.filter(({ nodes }) => nodes.some(({ place }) => place !== undefined));

interface MapShelvesProps {
  readonly reviews: Reviews;
  readonly item: string | null;
  /** The flow that is drawn on the map; the layers wait until it is gone. */
  readonly trail: Flow | null;
  readonly hidden: readonly LayerId[];
  readonly pins: readonly Pin[];
  readonly onHide: (hidden: readonly LayerId[]) => void;
  /** Something was chosen that may be far from what is seen. */
  readonly onGo: (item: string | null) => void;
}

/** What is beside the map: a search, the layers, the flows, and one's own pins. */
export function MapShelves({ reviews, item, trail, hidden, pins, onHide, onGo }: MapShelvesProps) {
  const [search, setSearch] = useState('');
  const found = useMemo(() => {
    const words = plain(search.trim());
    return words === '' ? null : MARKERS.filter(({ name }) => plain(name).includes(words));
  }, [search]);
  return (
    <nav className="shelves shelves--acts" aria-label="Bản đồ có gì">
      <input
        type="search"
        value={search}
        placeholder="Tìm nơi, người, đồ…"
        aria-label="Tìm trên bản đồ"
        onChange={(event) => {
          setSearch(event.target.value);
        }}
      />
      {found ? (
        <section>
          <h2>{found.length === 0 ? 'Không tìm thấy gì' : `Tìm thấy ${String(found.length)}`}</h2>
          {found.slice(0, MOST_FOUND).map(({ id, name, layer }) => (
            <button
              key={id}
              type="button"
              aria-pressed={item === id}
              onClick={() => {
                onGo(id);
              }}
            >
              <LayerSign layer={layer} />
              {name}
            </button>
          ))}
        </section>
      ) : (
        <>
          <section className="layers" data-waiting={trail !== null}>
            <h2 className="layers__head">
              Các lớp
              <button
                type="button"
                className="quiet"
                disabled={trail !== null}
                onClick={() => {
                  onHide(hidden.length > 0 ? [] : LAYERS.map(({ id }) => id));
                }}
              >
                {hidden.length > 0 ? 'Hiện hết' : 'Ẩn hết'}
              </button>
            </h2>
            {trail && (
              <p>Đang vẽ một luồng nên chỉ hiện nơi chốn. Bỏ luồng thì các lớp hiện lại.</p>
            )}
            {LAYERS.map(({ id, name }) => {
              const shown = !hidden.includes(id);
              return (
                <label key={id} className="layer" data-shown={shown}>
                  <input
                    type="checkbox"
                    checked={shown}
                    disabled={trail !== null}
                    onChange={() => {
                      onHide(shown ? [...hidden, id] : hidden.filter((each) => each !== id));
                    }}
                  />
                  <LayerSign layer={id} />
                  {name}
                  <span>{MARKERS.filter(({ layer }) => layer === id).length}</span>
                </label>
              );
            })}
          </section>
          <section>
            <h2>Vẽ một luồng lên bản đồ</h2>
            <select
              aria-label="Luồng trên bản đồ"
              value={trail ? flowItem(trail.id) : ''}
              onChange={(event) => {
                onGo(event.target.value === '' ? null : event.target.value);
              }}
            >
              <option value="">Chưa chọn luồng</option>
              {FLOW_GROUPS.map(({ id, name }) => (
                <optgroup key={id} label={name}>
                  {PLACED.filter(({ group }) => group === id).map((flow) => (
                    <option key={flow.id} value={flowItem(flow.id)}>
                      {flow.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {trail && (
              <button
                type="button"
                className="quiet"
                onClick={() => {
                  onGo(null);
                }}
              >
                Bỏ luồng
              </button>
            )}
          </section>
          <section>
            <h2>Ghim của mình ({pins.length})</h2>
            {pins.length === 0 && <p>Bấm vào chỗ trống trên bản đồ để ghim một góp ý.</p>}
            {pins.map(({ item: pin, at, verdict, note }) => (
              <button
                key={pin}
                type="button"
                aria-pressed={item === pin}
                onClick={() => {
                  onGo(pin);
                }}
              >
                <VerdictDot verdict={reviews[`map:${pin}`]?.verdict ?? verdict} />
                {note || `Chỗ ${whereabouts(at)}`}
              </button>
            ))}
          </section>
        </>
      )}
    </nav>
  );
}
