import { useState } from 'react';
import { placeOfReview, type RoomProps } from '../place';
import { reportOf } from './reviewStore';
import { useReviews } from './useReview';
import { VerdictDot } from './ReviewPanel';

/** Everything that has been said, the last of it first, and as text to hand on. */
export function ReviewsRoom({ reviews, go }: RoomProps) {
  const all = useReviews(reviews);
  const [copied, setCopied] = useState(false);
  const said = Object.entries(all)
    .filter(([, { verdict, note }]) => verdict !== 'new' || note !== '')
    .sort(([, one], [, other]) => other.at - one.at);
  const report = reportOf(all);

  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(report);
    setCopied(true);
  };

  return (
    <main className="reviews">
      <div className="reviews__list">
        <h2>Đã góp ý {said.length} món</h2>
        {said.length === 0 && (
          <p>Chưa có góp ý nào. Mở Tài sản, Chuyển động, Luồng hoặc Bản đồ rồi bấm vào từng món.</p>
        )}
        <ul>
          {said.map(([id, { verdict, note, title, pins }]) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => {
                  go(placeOfReview(id));
                }}
              >
                <VerdictDot verdict={verdict} />
                <b>{title || id}</b>
                <span>{note || (pins.length > 0 ? `${String(pins.length)} ghim` : '')}</span>
              </button>
              <button
                type="button"
                className="quiet"
                aria-label={`Xoá góp ý ${title}`}
                onClick={() => {
                  reviews.forget(id);
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="reviews__report">
        <h2>Gửi góp ý</h2>
        <p>Chép đoạn này rồi dán vào khung chat.</p>
        <button
          type="button"
          disabled={report === ''}
          onClick={() => {
            copy().catch(() => {
              setCopied(false);
            });
          }}
        >
          {copied ? 'Đã chép' : 'Chép góp ý'}
        </button>
        <textarea readOnly value={report} aria-label="Toàn bộ góp ý" rows={20} />
      </div>
    </main>
  );
}
