import { useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { CATEGORY_MAP } from '../lib/validators.js';
import { SectionHead, StarRating, formatRelative } from './common.jsx';

/** 단일 후기 카드. 관리자 또는 작성자에게만 삭제 버튼 노출 */
export function ReviewCard({ review, onDeleted }) {
  const { repo, session, notify, invalidate } = useApp();
  const [busy, setBusy] = useState(false);
  const canDelete = session.isAdmin || (session.uid && session.uid === review.uid);

  const remove = async (e) => {
    e.stopPropagation();
    if (!window.confirm('이 후기를 삭제할까요?')) return;
    setBusy(true);
    try {
      await repo.reviews.remove(review.id);
      notify('후기를 삭제했어요.');
      onDeleted?.(review.id);
      invalidate();
    } catch (err) {
      notify(err.message);
      setBusy(false);
    }
  };

  return (
    <article className="review-card">
      <div className="review-top">
        <StarRating value={review.rating} size={15} />
        <span className="muted">{formatRelative(review.createdAt)}</span>
      </div>
      <p className="review-content">{review.content}</p>
      <div className="review-foot">
        <span>
          <strong>{review.nickname}</strong> · {CATEGORY_MAP[review.category]?.label} · {review.region}
        </span>
        {canDelete && (
          <button type="button" className="link-danger" disabled={busy} onClick={remove}>
            삭제
          </button>
        )}
      </div>
    </article>
  );
}

/** 공개 섹션: 최근 고객 후기 */
export default function ReviewSection({ reviews }) {
  const { items, loading, setItems } = reviews;
  if (!loading && items.length === 0) return null;
  return (
    <section className="section" id="reviews">
      <SectionHead eyebrow="Reviews" title="고객 후기" sub="작업을 마친 고객님들이 직접 남긴 후기예요." />
      <div className="review-grid">
        {items.map((r) => (
          <ReviewCard key={r.id} review={r} onDeleted={(id) => setItems((list) => list.filter((x) => x.id !== id))} />
        ))}
      </div>
    </section>
  );
}
