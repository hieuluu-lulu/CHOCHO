import { useEffect, useMemo, useRef, useState } from 'react';
import { plain } from '../map/plain';
import type { RoomProps } from '../place';
import { ReviewPanel } from '../review/ReviewPanel';
import { NO_REVIEW } from '../review/reviewStore';
import { useReviews } from '../review/useReview';
import { factsOf, type ModelFacts } from '../stage/model';
import { Thumbnails } from '../stage/Thumbnails';
import { useKit } from '../stage/useKit';
import { Viewer } from '../stage/Viewer';
import { AssetCard } from './AssetCard';
import { ASSET_GROUPS, type AssetGroup, type StudioAsset } from './asset';
import { STUDIO_ASSETS } from './catalogue';

type Shelf = AssetGroup | 'all' | 'fresh' | 'fix' | 'unseen';

const reviewId = ({ id }: StudioAsset): string => `assets:${id}`;

/** Every single thing the game is made of, sorted, and each to be opened and judged. */
export function AssetsRoom({ reviews, item, go }: RoomProps) {
  const kit = useKit();
  const all = useReviews(reviews);
  const [shelf, setShelf] = useState<Shelf>('all');
  const [search, setSearch] = useState('');
  const [thumbnails] = useState(() => new Thumbnails(kit));
  useEffect(
    () => () => {
      thumbnails.dispose();
    },
    [thumbnails],
  );

  const verdictOf = (asset: StudioAsset) => (all[reviewId(asset)] ?? NO_REVIEW).verdict;
  const isOn = (asset: StudioAsset, which: Shelf): boolean => {
    if (which === 'all') return true;
    if (which === 'fresh') return asset.fresh === true;
    if (which === 'fix') return verdictOf(asset) === 'fix';
    if (which === 'unseen') return verdictOf(asset) === 'new';
    return asset.group === which;
  };
  const wanted = plain(search.trim());
  const shown = STUDIO_ASSETS.filter(
    (asset) => isOn(asset, shelf) && (wanted === '' || plain(asset.name).includes(wanted)),
  );
  const open = STUDIO_ASSETS.find(({ id }) => id === item);
  const shelves: readonly (readonly [Shelf, string])[] = [
    ['all', 'Tất cả'],
    ['fresh', 'Mới, chờ duyệt'],
    ['unseen', 'Chưa xem'],
    ['fix', 'Cần sửa'],
    ...ASSET_GROUPS.map(({ id, name }) => [id, name] as const),
  ];

  return (
    <main className="room" data-open={open !== undefined}>
      <nav className="shelves" aria-label="Nhóm tài sản">
        <input
          type="search"
          value={search}
          placeholder="Tìm theo tên"
          aria-label="Tìm theo tên"
          onChange={(event) => {
            setSearch(event.target.value);
          }}
        />
        {shelves.map(([id, name]) => (
          <button
            key={id}
            type="button"
            aria-pressed={shelf === id}
            onClick={() => {
              setShelf(id);
              go({ room: 'assets', item: null });
            }}
          >
            {name}
            <span>{STUDIO_ASSETS.filter((asset) => isOn(asset, id)).length}</span>
          </button>
        ))}
      </nav>
      <div className="cards" hidden={open !== undefined}>
        {shown.length === 0 && <p>Không có món nào ở đây.</p>}
        {shown.map((asset) => (
          <AssetCard
            key={asset.id}
            asset={asset}
            verdict={verdictOf(asset)}
            thumbnails={thumbnails}
            onOpen={() => {
              go({ room: 'assets', item: asset.id });
            }}
          />
        ))}
      </div>
      {open && (
        <OpenAsset
          key="open"
          asset={open}
          row={shown.includes(open) ? shown : STUDIO_ASSETS}
          {...{ reviews, go }}
        />
      )}
    </main>
  );
}

interface OpenAssetProps extends Omit<RoomProps, 'item'> {
  readonly asset: StudioAsset;
  /** The things among which it is one, for whoever goes from one to the next. */
  readonly row: readonly StudioAsset[];
}

function OpenAsset({ asset, row, reviews, go }: OpenAssetProps) {
  const kit = useKit();
  const facts = useMemo<ModelFacts>(() => {
    const model = asset.make(kit);
    model.step?.(1 / 60);
    const read = factsOf(model.object);
    model.dispose();
    return read;
  }, [asset, kit]);
  const make = useMemo(() => () => asset.make(kit), [asset, kit]);
  const at = row.indexOf(asset);
  const step = (by: number): void => {
    const next = row[(at + by + row.length) % row.length];
    if (next) go({ room: 'assets', item: next.id });
  };
  const walk = useRef(step);
  useEffect(() => {
    walk.current = step;
  });
  useEffect(() => {
    const press = ({ key, target }: KeyboardEvent): void => {
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
      if (key === 'ArrowRight') walk.current(1);
      else if (key === 'ArrowLeft') walk.current(-1);
      else if (key === 'Escape') go({ room: 'assets', item: null });
    };
    window.addEventListener('keydown', press);
    return () => {
      window.removeEventListener('keydown', press);
    };
  }, [go]);

  const { size, triangles, draws } = facts;
  const meters = (length: number): string =>
    length.toLocaleString('vi', { maximumFractionDigits: 2 });
  const group = ASSET_GROUPS.find(({ id }) => id === asset.group)?.name ?? '';
  return (
    <>
      <div className="room__stage">
        <div className="steps">
          <button
            type="button"
            className="quiet"
            onClick={() => {
              go({ room: 'assets', item: null });
            }}
          >
            ← Danh sách
          </button>
          <span>
            {at + 1} / {row.length}
          </span>
          <button
            type="button"
            onClick={() => {
              step(-1);
            }}
          >
            Trước
          </button>
          <button
            type="button"
            onClick={() => {
              step(1);
            }}
          >
            Sau
          </button>
        </div>
        <Viewer make={make} reviews={reviews} id={reviewId(asset)} title={asset.name} />
      </div>
      <ReviewPanel reviews={reviews} id={reviewId(asset)} title={asset.name} pinned>
        <dl className="facts">
          <dt>Nhóm</dt>
          <dd>{group}</dd>
          <dt>Kích thước</dt>
          <dd>
            {meters(size.x)} × {meters(size.z)} × {meters(size.y)} m
          </dd>
          <dt>Số tam giác</dt>
          <dd>
            {triangles.toLocaleString('vi')} ({draws} lượt vẽ)
          </dd>
          <dt>Tệp</dt>
          <dd>
            <code>{asset.source}</code>
          </dd>
        </dl>
      </ReviewPanel>
    </>
  );
}
