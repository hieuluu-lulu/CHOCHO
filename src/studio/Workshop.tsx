import { lazy, Suspense, useCallback, useEffect, useState, type ComponentType } from 'react';
import { hashOf, placeOf, ROOM_NAMES, ROOMS, type Place, type Room, type RoomProps } from './place';
import { keepOnDesk } from './review/deskFile';
import type { ReviewStore } from './review/reviewStore';
import { useReviews } from './review/useReview';

const ROOM_VIEWS: Readonly<Record<Room, ComponentType<RoomProps>>> = {
  assets: lazy(async () => ({ default: (await import('./assets/AssetsRoom')).AssetsRoom })),
  motion: lazy(async () => ({ default: (await import('./motion/MotionRoom')).MotionRoom })),
  flows: lazy(async () => ({ default: (await import('./flows/FlowsRoom')).FlowsRoom })),
  map: lazy(async () => ({ default: (await import('./map/MapRoom')).MapRoom })),
  reviews: lazy(async () => ({ default: (await import('./review/ReviewsRoom')).ReviewsRoom })),
};

interface WorkshopProps {
  readonly reviews: ReviewStore;
  readonly onLeave: () => void;
}

/** The workshop: a row of tabs, and the room behind the one that is open. */
export function Workshop({ reviews, onLeave }: WorkshopProps) {
  const [place, setPlace] = useState<Place>(() => placeOf(window.location.hash));
  const [kept, setKept] = useState(false);
  const all = Object.values(useReviews(reviews));
  const wrong = all.filter(({ verdict }) => verdict === 'fix').length;

  useEffect(() => {
    const read = (): void => {
      setPlace(placeOf(window.location.hash));
    };
    window.addEventListener('hashchange', read);
    return () => {
      window.removeEventListener('hashchange', read);
    };
  }, []);
  useEffect(() => (import.meta.env.DEV ? keepOnDesk(reviews, setKept) : undefined), [reviews]);

  const go = useCallback((next: Place): void => {
    // The address tells everybody, also this page, by `hashchange`.
    window.location.hash = hashOf(next);
  }, []);

  const View = ROOM_VIEWS[place.room];
  return (
    <div className="workshop">
      <header className="workshop__bar">
        <h1>Xưởng duyệt</h1>
        <nav aria-label="Các mục">
          {ROOMS.map((room) => (
            <a
              key={room}
              href={hashOf({ room, item: null })}
              aria-current={room === place.room ? 'page' : undefined}
            >
              {ROOM_NAMES[room]}
              {room === 'reviews' && wrong > 0 && <b>{wrong}</b>}
            </a>
          ))}
        </nav>
        <p className="workshop__kept">
          {kept ? 'Góp ý lưu thẳng vào dự án' : 'Góp ý lưu trong trình duyệt này'}
        </p>
        <button type="button" className="quiet" onClick={onLeave}>
          Thoát
        </button>
      </header>
      <Suspense fallback={<p className="wait">Đang mở…</p>}>
        <View key={place.room} reviews={reviews} item={place.item} go={go} />
      </Suspense>
    </div>
  );
}
