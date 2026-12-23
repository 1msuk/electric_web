import { useNotificationPermission } from '../hooks/useNotifications.js';
import { STATUSES, STATUS_MAP } from '../lib/validators.js';
import { formatDate, formatRelative } from './common.jsx';

/**
 * 고객용 "내 의뢰" 진행 현황.
 * 같은 브라우저(익명 계정)에서 올린 의뢰만 보이며, 상태가 바뀌면 "새 소식" 표시.
 */
export default function MyRequests({ items, isUnseen, onOpen }) {
  const { permission, request } = useNotificationPermission();
  if (!items.length) return null;

  return (
    <section className="section my-requests" id="my" aria-label="내 의뢰 진행 현황">
      <div className="my-head">
        <h2 className="sub-title">내 의뢰 진행 현황</h2>
        {permission === 'default' && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={request}>
            🔔 진행 알림 받기
          </button>
        )}
        {permission === 'granted' && <span className="muted">🔔 알림 켜짐 (사이트가 열려 있을 때)</span>}
      </div>
      <div className="my-list">
        {items.map((r) => {
          const idx = STATUSES.findIndex((s) => s.id === r.status);
          const pct = Math.round((Math.max(0, idx) / (STATUSES.length - 1)) * 100);
          const unseen = isUnseen(r);
          return (
            <button key={r.id} type="button" className={`my-item${unseen ? ' is-new' : ''}`} onClick={() => onOpen(r.id)}>
              <div className="my-top">
                <strong>{r.title}</strong>
                {unseen && <span className="badge badge--new">새 소식</span>}
              </div>
              <div className="progress" aria-hidden="true">
                <span style={{ width: `${pct}%` }} />
              </div>
              <div className="my-foot">
                <span>
                  {STATUS_MAP[r.status]?.label ?? '접수'}
                  {r.status === 'visit' && r.visitDate ? ` · ${formatDate(r.visitDate)} 방문` : ''}
                </span>
                <span className="muted">{formatRelative(r.statusUpdatedAt)} 업데이트</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
