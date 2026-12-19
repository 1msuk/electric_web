import { useEffect, useState } from 'react';
import { CATEGORY_MAP } from '../lib/validators.js';
import { CalendarIcon, PinIcon } from './Icons.jsx';
import Modal from './Modal.jsx';
import { StatusBadge, formatRelative } from './RequestCard.jsx';

/**
 * 의뢰 상세. 원본 사진은 이 화면에서만 지연 로딩한다.
 * 작성자 본인(uid 일치)에게만 상태 변경/삭제 버튼을 노출하며,
 * 실제 권한 검사는 서버 측 보안 규칙이 담당한다.
 */
export default function RequestDetail({ repo, requestId, currentUid, onClose, onChanged, onDeleted }) {
  const [request, setRequest] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [state, setState] = useState('loading'); // loading | ready | missing | error
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true; // 언마운트 후 setState 방지
    (async () => {
      try {
        const r = await repo.get(requestId);
        if (!alive) return;
        if (!r) return setState('missing');
        setRequest(r);
        setState('ready');
        if (r.photoCount > 0) {
          const list = await repo.getPhotos(requestId);
          if (alive) setPhotos(list);
        }
      } catch (e) {
        if (alive) {
          setError(e.message);
          setState('error');
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [repo, requestId]);

  const isOwner = request && currentUid && request.uid === currentUid;

  const toggleStatus = async () => {
    const next = request.status === 'done' ? 'open' : 'done';
    setBusy(true);
    setError('');
    try {
      await repo.updateStatus(request.id, next);
      setRequest((r) => ({ ...r, status: next }));
      onChanged(request.id, { status: next });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('이 의뢰를 삭제할까요? 사진과 연락처도 함께 삭제되며 되돌릴 수 없어요.')) return;
    setBusy(true);
    setError('');
    try {
      await repo.remove(request);
      onDeleted(request.id);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  const category = request ? CATEGORY_MAP[request.category] : null;

  return (
    <Modal title={request?.title ?? '의뢰 상세'} onClose={onClose} wide>
      {state === 'loading' && (
        <div className="center pad">
          <span className="spinner" aria-label="불러오는 중" />
        </div>
      )}
      {state === 'missing' && <p className="center pad">삭제되었거나 존재하지 않는 의뢰입니다.</p>}
      {state === 'error' && <div className="notice notice--error">{error}</div>}

      {state === 'ready' && request && (
        <article className="detail">
          {request.photoCount > 0 && (
            <div className="gallery" aria-label="첨부 사진">
              {(photos.length ? photos : [request.thumb]).map((src, i) => (
                // data: URL 은 새 탭으로 열 수 없으므로(브라우저 차단) 가로 스와이프 갤러리로 표시
                <div key={i} className="gallery-item">
                  <img src={src} alt={`첨부 사진 ${i + 1}`} />
                </div>
              ))}
            </div>
          )}

          <div className="card-meta">
            <StatusBadge status={request.status} />
            <span className="chip-mini">{category?.label ?? '기타'}</span>
            <span className="muted">
              {request.nickname} · {formatRelative(request.createdAt)}
            </span>
          </div>

          <h3 className="detail-title">{request.title}</h3>

          <dl className="detail-info">
            <div>
              <dt>
                <PinIcon width={15} height={15} /> 지역
              </dt>
              <dd>{request.region}</dd>
            </div>
            <div>
              <dt>
                <CalendarIcon width={15} height={15} /> 희망 날짜
              </dt>
              <dd>{request.preferredDate || '협의'}</dd>
            </div>
          </dl>

          {/* white-space: pre-wrap 으로 줄바꿈 유지. HTML 로 해석하지 않으므로 XSS 안전 */}
          <p className="detail-desc">{request.description}</p>

          {error && <div className="notice notice--error">{error}</div>}

          {isOwner && (
            <div className="owner-actions">
              <span className="muted">내가 작성한 의뢰</span>
              <div className="owner-buttons">
                <button type="button" className="btn btn-ghost" disabled={busy} onClick={toggleStatus}>
                  {request.status === 'done' ? '다시 접수 상태로' : '완료로 표시'}
                </button>
                <button type="button" className="btn btn-danger" disabled={busy} onClick={handleDelete}>
                  삭제
                </button>
              </div>
            </div>
          )}
        </article>
      )}
    </Modal>
  );
}
