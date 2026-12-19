import { CATEGORIES } from '../lib/validators.js';
import RequestCard from './RequestCard.jsx';

/** 의뢰 게시판: 분류 필터(세그먼트 칩) + 카드 그리드 + 더 보기 */
export default function RequestBoard({ category, onCategory, list, onOpen, onCreate }) {
  const { items, loading, error, hasMore, loadMore, refresh } = list;
  const filters = [{ id: 'all', label: '전체' }, ...CATEGORIES];

  return (
    <section className="board" id="board">
      <div className="section-head">
        <div>
          <p className="eyebrow">Board</p>
          <h2 className="section-title">의뢰 게시판</h2>
          <p className="section-sub">
            올라온 의뢰는 누구나 볼 수 있어요. 연락처는 공개되지 않습니다.
          </p>
        </div>
      </div>

      <div className="chips" role="tablist" aria-label="작업 분류 필터">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={category === f.id}
            className={`chip${category === f.id ? ' chip--active' : ''}`}
            onClick={() => onCategory(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="notice notice--error" role="alert">
          {error}
          <button type="button" className="link-btn" onClick={refresh}>
            다시 시도
          </button>
        </div>
      )}

      {!error && !loading && items.length === 0 && (
        <div className="empty">
          <p className="empty-title">아직 등록된 의뢰가 없어요.</p>
          <p className="empty-sub">첫 번째 의뢰를 남겨 보세요.</p>
          <button type="button" className="btn btn-primary" onClick={onCreate}>
            작업 의뢰하기
          </button>
        </div>
      )}

      <div className="grid">
        {items.map((r) => (
          <RequestCard key={r.id} request={r} onOpen={onOpen} />
        ))}
        {loading &&
          Array.from({ length: items.length ? 3 : 6 }, (_, i) => (
            <div key={`sk-${i}`} className="card card--skeleton" aria-hidden="true">
              <div className="card-media shimmer" />
              <div className="card-body">
                <div className="sk-line shimmer" style={{ width: '40%' }} />
                <div className="sk-line shimmer" style={{ width: '85%' }} />
                <div className="sk-line shimmer" style={{ width: '65%' }} />
              </div>
            </div>
          ))}
      </div>

      {hasMore && !loading && (
        <div className="center">
          <button type="button" className="btn btn-ghost" onClick={loadMore}>
            더 보기
          </button>
        </div>
      )}
    </section>
  );
}
