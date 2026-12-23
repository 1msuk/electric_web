import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { CATEGORY_MAP } from '../lib/validators.js';
import BeforeAfter from './BeforeAfter.jsx';
import { PinIcon } from './Icons.jsx';
import Modal from './Modal.jsx';
import { SectionHead, StarRating } from './common.jsx';

/** 베스트 사례 상세: 원본 사진은 열 때만 지연 로딩 */
function ShowcaseDetail({ showcase, onClose }) {
  const { repo, session, notify, invalidate } = useApp();
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    if (showcase.photoCount > 0) {
      repo.showcases.getPhotos(showcase.id).then((p) => alive && setPhotos(p)).catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, [repo, showcase]);

  const remove = async () => {
    if (!window.confirm('이 베스트 사례를 삭제할까요?')) return;
    setBusy(true);
    try {
      await repo.showcases.remove(showcase);
      notify('베스트 사례를 삭제했어요.');
      invalidate();
      onClose();
    } catch (e) {
      notify(e.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={showcase.title} onClose={onClose} wide>
      <article className="detail">
        {(() => {
          const list = photos.length ? photos : showcase.thumb ? [showcase.thumb] : [];
          const bc = showcase.beforeCount ?? 0;
          const hasPair = photos.length > bc && bc > 0;
          return (
            <>
              {/* 작업 전·후 사진이 모두 있으면 비교 슬라이더, 나머지는 갤러리 */}
              {hasPair && <BeforeAfter before={photos[0]} after={photos[bc]} />}
              {(hasPair ? list.slice(bc + 1) : list).length > 0 && (
                <div className="gallery">
                  {(hasPair ? list.slice(bc + 1) : list).map((src, i) => (
                    <div key={i} className="gallery-item">
                      <img src={src} alt={`시공 사진 ${i + 1}`} />
                    </div>
                  ))}
                </div>
              )}
            </>
          );
        })()}
        <div className="card-meta">
          <span className="badge badge--best">BEST</span>
          <span className="chip-mini">{CATEGORY_MAP[showcase.category]?.label}</span>
          <span className="muted">
            <PinIcon width={12} height={12} /> {showcase.region}
          </span>
        </div>
        <h3 className="detail-title">{showcase.title}</h3>
        <p className="detail-desc">{showcase.summary}</p>
        {showcase.review && (
          <blockquote className="quote">
            <StarRating value={showcase.review.rating} size={16} />
            <p>{showcase.review.content}</p>
            <cite>{showcase.review.nickname} 고객님</cite>
          </blockquote>
        )}
        {session.isAdmin && (
          <div className="owner-actions">
            <span className="muted">관리자</span>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={remove}>
              베스트 사례 삭제
            </button>
          </div>
        )}
      </article>
    </Modal>
  );
}

/** 홈 상단 홍보 섹션: 관리자가 선정한 베스트 시공 사례 */
export default function ShowcaseSection({ stats, showcases }) {
  const { items, loading } = showcases;
  const [open, setOpen] = useState(null);

  if (!loading && items.length === 0) return null;

  return (
    <section className="section" id="best">
      <SectionHead
        eyebrow="Best Work"
        title="자신 있게 보여드리는 시공 사례"
        sub="직접 마무리한 작업 중 고객 만족도가 높았던 사례를 골랐어요."
      />
      {stats && (
        <div className="stats">
          <div>
            <strong>{stats.done}</strong>
            <span>해결 완료</span>
          </div>
          <div>
            <strong>{stats.avg ? stats.avg.toFixed(1) : '-'}</strong>
            <span>평균 별점</span>
          </div>
          <div>
            <strong>{stats.reviews}</strong>
            <span>고객 후기</span>
          </div>
        </div>
      )}
      <div className="showcase-row">
        {loading
          ? Array.from({ length: 2 }, (_, i) => <div key={i} className="showcase-card shimmer" style={{ height: 360 }} />)
          : items.map((s) => (
              <button key={s.id} type="button" className="showcase-card" onClick={() => setOpen(s)}>
                <div className="showcase-media">
                  {s.thumb ? <img src={s.thumb} alt="" loading="lazy" /> : <span>{CATEGORY_MAP[s.category]?.emoji}</span>}
                  <span className="badge badge--best showcase-badge">BEST</span>
                  {(s.beforeCount ?? 0) > 0 && s.photoCount > s.beforeCount && (
                    <span className="badge badge--ba showcase-badge-ba">전·후 비교</span>
                  )}
                </div>
                <div className="showcase-body">
                  <p className="showcase-cat">
                    {CATEGORY_MAP[s.category]?.label} · {s.region}
                  </p>
                  <h3>{s.title}</h3>
                  <p className="card-desc">{s.summary}</p>
                  {s.review && (
                    <p className="showcase-review">
                      <StarRating value={s.review.rating} size={13} /> “{s.review.content}”
                    </p>
                  )}
                </div>
              </button>
            ))}
      </div>
      {open && <ShowcaseDetail showcase={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
