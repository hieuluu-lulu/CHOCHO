import type { ReactNode } from 'react';
import { VERDICT_NAMES, type Review, type ReviewStore, type Verdict } from './reviewStore';
import { useReview } from './useReview';

const VERDICTS: readonly Verdict[] = ['good', 'fix', 'new'];

/** A dot in the colour of what is thought of something. */
export function VerdictDot({ verdict }: Pick<Review, 'verdict'>) {
  return <i className="dot" data-verdict={verdict} title={VERDICT_NAMES[verdict]} />;
}

interface ReviewPanelProps {
  readonly reviews: ReviewStore;
  /** `<room>:<item>`. */
  readonly id: string;
  readonly title: string;
  /** Whether pins can be stuck to it, by clicking on it. */
  readonly pinned?: boolean;
  /** What there is to know about it, over the buttons. */
  readonly children?: ReactNode;
}

/** What is thought of one thing: will it do, what is wrong with it, and where. */
export function ReviewPanel({ reviews, id, title, pinned = false, children }: ReviewPanelProps) {
  const { verdict, note, pins } = useReview(reviews, id);
  return (
    <aside className="review" aria-label={`Góp ý: ${title}`}>
      <h2>{title}</h2>
      {children}
      <div className="review__verdicts" role="group" aria-label="Đánh giá">
        {VERDICTS.map((each) => (
          <button
            key={each}
            type="button"
            data-verdict={each}
            aria-pressed={verdict === each}
            onClick={() => {
              reviews.change(id, title, { verdict: each });
            }}
          >
            {VERDICT_NAMES[each]}
          </button>
        ))}
      </div>
      <label className="review__note">
        Góp ý
        <textarea
          rows={4}
          value={note}
          placeholder="Ví dụ: mái thấp quá, đổi màu tường, đi nhanh hơn…"
          onChange={(event) => {
            reviews.change(id, title, { note: event.target.value });
          }}
        />
      </label>
      {pinned && (
        <div className="review__pins">
          <h3>Ghim</h3>
          {pins.length === 0 && <p>Bấm thẳng vào chỗ cần sửa trên hình để ghim.</p>}
          <ol>
            {pins.map((pin, index) => (
              <li key={index}>
                <b>{index + 1}</b>
                <input
                  value={pin.text}
                  aria-label={`Ghim ${String(index + 1)}`}
                  placeholder="Chỗ này cần sửa gì?"
                  onChange={(event) => {
                    const text = event.target.value;
                    reviews.change(id, title, {
                      pins: pins.map((each, at) => (at === index ? { ...each, text } : each)),
                    });
                  }}
                />
                <button
                  type="button"
                  className="quiet"
                  aria-label={`Bỏ ghim ${String(index + 1)}`}
                  onClick={() => {
                    reviews.change(id, title, { pins: pins.filter((_, at) => at !== index) });
                  }}
                >
                  ×
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </aside>
  );
}
