import { memo } from 'react';
import { CATEGORY_MAP } from '../lib/validators.js';
import { CameraIcon, PinIcon } from './Icons.jsx';
import { StatusBadge, UrgencyBadge, formatRelative } from './common.jsx';

/**
 * 게시물 카드. memo 로 감싸 목록 갱신 시 변경되지 않은 카드의 재렌더링을 막는다.
 * 모든 사용자 입력은 JSX 텍스트로만 출력되어 React 가 자동 이스케이프한다(XSS 방지).
 */
function RequestCard({ request, onOpen }) {
  const category = CATEGORY_MAP[request.category];
  return (
    <button
      type="button"
      className={`card${request.urgency === 'emergency' && request.status !== 'done' ? ' card--urgent' : ''}`}
      onClick={() => onOpen(request.id)}
    >
      <div className="card-media">
        {request.thumb ? (
          <img src={request.thumb} alt="" loading="lazy" decoding="async" />
        ) : (
          <span className="card-media-empty" aria-hidden="true">
            {category?.emoji ?? '⚡'}
          </span>
        )}
        {request.photoCount > 1 && (
          <span className="card-photo-count">
            <CameraIcon width={13} height={13} /> {request.photoCount}
          </span>
        )}
      </div>
      <div className="card-body">
        <div className="card-meta">
          <StatusBadge status={request.status} />
          <UrgencyBadge urgency={request.urgency} />
          <span className="chip-mini">{category?.label ?? '기타'}</span>
          {request.customerType === 'business' && <span className="chip-mini chip-biz">업체</span>}
          {request.sample && <span className="chip-mini chip-sample">예시</span>}
        </div>
        <h3 className="card-title">{request.title}</h3>
        <p className="card-desc">{request.description}</p>
        <div className="card-foot">
          <span>
            <PinIcon width={13} height={13} /> {request.region}
          </span>
          <span>{formatRelative(request.createdAt)}</span>
        </div>
      </div>
    </button>
  );
}

export default memo(RequestCard);
