import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RoomProps } from '../place';
import { ReviewPanel, VerdictDot } from '../review/ReviewPanel';
import { NO_REVIEW } from '../review/reviewStore';
import { useReviews } from '../review/useReview';
import type { Stage } from '../stage/Stage';
import { useKit } from '../stage/useKit';
import { Viewer } from '../stage/Viewer';
import { ACTS, type Act, type Cast } from './acts';
import { CASTS } from './casts';

const SPEEDS = [0.25, 0.5, 1, 2] as const;
const FRAME = 1 / 60;
const SHEETS = [...new Set(ACTS.map(({ sheet }) => sheet))];
const reviewId = ({ id }: Act): string => `motion:${id}`;

/** Every motion there is: who makes it can be chosen, and it can be slowed down and wound back. */
export function MotionRoom({ reviews, item, go }: RoomProps) {
  const kit = useKit();
  const all = useReviews(reviews);
  const act = ACTS.find(({ id }) => id === item) ?? ACTS[0];
  const [chosen, setChosen] = useState<Partial<Record<Cast, string>>>({});
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const stage = useRef<Stage | null>(null);
  const keep = useCallback((made: Stage | null) => {
    stage.current = made;
  }, []);
  const bar = useRef<HTMLInputElement>(null);
  const clock = useRef<HTMLOutputElement>(null);

  const cast = act?.cast ?? 'performer';
  const who = chosen[cast] ?? CASTS[cast][0]?.id ?? '';
  const make = useMemo(
    () => () => {
      if (!act) throw new Error('No motions.');
      return act.make(kit, who);
    },
    [act, kit, who],
  );
  const lasts = act?.lasts ?? 1;

  useEffect(() => {
    if (!stage.current) return;
    stage.current.playing = playing;
    stage.current.speed = speed;
    stage.current.onFrame = (time) => {
      const at = time % lasts;
      if (bar.current) bar.current.value = String(at);
      if (clock.current) clock.current.value = `${at.toFixed(2)} s`;
    };
  }, [playing, speed, lasts]);

  // Whoever comes to stand in, while it is stopped, stands as the last one stood.
  const held = useRef(false);
  useEffect(() => {
    held.current = !playing;
  }, [playing]);
  useEffect(() => {
    if (held.current) stage.current?.seek(Number(bar.current?.value ?? 0));
  }, [make]);
  const list = useRef<HTMLElement>(null);
  useEffect(() => {
    list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [act]);

  /** Stops it at a moment, to be looked at. */
  const hold = (time: number): void => {
    setPlaying(false);
    stage.current?.seek(time);
  };
  const step = (by: number): void => {
    hold(Math.max(Number(bar.current?.value ?? 0) + by, 0));
  };

  if (!act) return null;
  return (
    <main className="room" data-open="true">
      <nav ref={list} className="shelves shelves--acts" aria-label="Chuyển động">
        {SHEETS.map((sheet) => (
          <section key={sheet}>
            <h2>{sheet}</h2>
            {ACTS.filter((each) => each.sheet === sheet).map((each) => (
              <button
                key={each.id}
                type="button"
                aria-pressed={each === act}
                onClick={() => {
                  setPlaying(true);
                  go({ room: 'motion', item: each.id });
                }}
              >
                <VerdictDot verdict={(all[reviewId(each)] ?? NO_REVIEW).verdict} />
                {each.name}
              </button>
            ))}
          </section>
        ))}
      </nav>
      <div className="room__stage">
        <Viewer make={make} reviews={reviews} id={reviewId(act)} title={act.name} onStage={keep} />
        <div className="transport">
          <button
            type="button"
            onClick={() => {
              setPlaying(!playing);
            }}
          >
            {playing ? 'Dừng' : 'Chạy'}
          </button>
          <button
            type="button"
            aria-label="Lùi một khung hình"
            onClick={() => {
              step(-FRAME);
            }}
          >
            −1
          </button>
          <button
            type="button"
            aria-label="Tới một khung hình"
            onClick={() => {
              step(FRAME);
            }}
          >
            +1
          </button>
          <input
            ref={bar}
            type="range"
            min={0}
            max={lasts}
            step={FRAME}
            defaultValue={0}
            aria-label="Thời điểm"
            onInput={(event) => {
              hold(Number(event.currentTarget.value));
            }}
          />
          <output ref={clock}>0.00 s</output>
          <label>
            Tốc độ
            <select
              value={speed}
              onChange={(event) => {
                setSpeed(Number(event.target.value));
              }}
            >
              {SPEEDS.map((each) => (
                <option key={each} value={each}>
                  {each.toLocaleString('vi')}×
                </option>
              ))}
            </select>
          </label>
          <label>
            Ai diễn
            <select
              value={who}
              onChange={(event) => {
                setChosen({ ...chosen, [cast]: event.target.value });
              }}
            >
              {CASTS[cast].map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <ReviewPanel reviews={reviews} id={reviewId(act)} title={act.name} pinned>
        <dl className="facts">
          <dt>Nhóm</dt>
          <dd>{act.sheet}</dd>
          <dt>Một lượt</dt>
          <dd>{lasts.toLocaleString('vi', { maximumFractionDigits: 1 })} giây</dd>
        </dl>
      </ReviewPanel>
    </main>
  );
}
