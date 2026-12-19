import { memo } from 'react';
import { CATEGORY_MAP } from '../lib/validators.js';
import { CameraIcon, PinIcon } from './Icons.jsx';

export const formatRelative = (date) => {
  const diff = (Date.now() - date.getTime()) / 1000;
  if (diff < 60) return '방금 전';
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}일 전`;
  return date.toLocaleDateString('ko-KR');
};

export const StatusBadge = ({ status }) => (
  <span className={`badge ${status === 'done' ? 'badge--done' : 'badge--open'}`}>
    {status === 'done' ? '완료' : '접수'}
  </span>
);

/**
 * 게시물 카드. memo 로 감싸 목록 갱신 시 변경되지 않은 카드의 재렌더링을 막는다.
 * 모든 사용자 입력은 JSX 텍스트로만 출력되어 React 가 자동 이스케이프한다(XSS 방지).
 */
function RequestCard({ request, onOpen }) {
  const category = CATEGORY_MAP[request.category];
  return (
    <button type="button" className="card" onClick={() => onOpen(request.id)}>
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
          <span className="chip-mini">{category?.label ?? '기타'}</span>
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
