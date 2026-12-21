import { useEffect, useState } from 'react';
import { LogoLoader } from './Logo.jsx';
import { useApp } from '../context/AppContext.jsx';
import { CATEGORY_MAP, STATUSES, formatPhone } from '../lib/validators.js';
import ScheduleForm from './admin/ScheduleForm.jsx';
import ShowcaseForm from './admin/ShowcaseForm.jsx';
import { CalendarIcon, PhoneIcon, PinIcon } from './Icons.jsx';
import Modal from './Modal.jsx';
import { ReviewCard } from './ReviewSection.jsx';
import ReviewForm from './ReviewForm.jsx';
import { StatusBadge, StatusStepper, formatRelative } from './common.jsx';

/**
 * 의뢰 상세.
 *  - 모두: 사진, 내용, 진행 단계, 후기
 *  - 작성자: 삭제, (해결 완료 후) 후기 작성
 *  - 관리자: 상태 변경, 연락처 확인, 일정 등록, 베스트 사례 등록, 삭제
 * 버튼 노출은 UX 일 뿐이고, 실제 권한 검사는 보안 규칙이 담당한다.
 */
export default function RequestDetail({ requestId, onClose, onChanged, onDeleted }) {
  const { repo, session, notify, invalidate } = useApp();
  const [request, setRequest] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [review, setReview] = useState(null);
  const [state, setState] = useState('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [contact, setContact] = useState(null);
  const [sub, setSub] = useState(null); // 'schedule' | 'showcase'

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await repo.requests.get(requestId);
        if (!alive) return;
        if (!r) return setState('missing');
        setRequest(r);
        setState('ready');
        const [p, rv] = await Promise.all([
          r.photoCount > 0 ? repo.requests.getPhotos(requestId) : [],
          r.status === 'done' ? repo.reviews.get(requestId) : null,
        ]);
        if (alive) {
          setPhotos(p);
          setReview(rv);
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

  const isOwner = Boolean(request && session.uid && request.uid === session.uid);
  const isAdmin = session.isAdmin;

  const changeStatus = async (status) => {
    if (status === request.status) return;
    if (status === 'done' && !window.confirm('해결 완료로 표시할까요? 모든 방문자에게 완료로 공개됩니다.')) return;
    setBusy(true);
    setError('');
    try {
      await repo.requests.setStatus(request.id, status);
      const patch = { status, completedAt: status === 'done' ? new Date() : null };
      setRequest((r) => ({ ...r, ...patch }));
      onChanged(request.id, patch);
      notify(status === 'done' ? '해결 완료로 공개했어요.' : '상태를 변경했어요.');
      invalidate();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('이 의뢰를 삭제할까요? 사진·연락처·후기도 함께 삭제되며 되돌릴 수 없어요.')) return;
    setBusy(true);
    setError('');
    try {
      await repo.requests.remove(request);
      invalidate();
      onDeleted(request.id);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  const loadContact = async () => {
    try {
      setContact((await repo.requests.getContact(request.id)) || '');
    } catch (e) {
      setError(e.message);
    }
  };

  const category = request ? CATEGORY_MAP[request.category] : null;

  return (
    <>
      <Modal title={request?.title ?? '의뢰 상세'} onClose={onClose} wide>
        {state === 'loading' && (
          <LogoLoader />
        )}
        {state === 'missing' && <p className="center pad">삭제되었거나 존재하지 않는 의뢰입니다.</p>}
        {state === 'error' && <div className="notice notice--error">{error}</div>}

        {state === 'ready' && request && (
          <article className="detail">
            {request.photoCount > 0 && (
              <div className="gallery" aria-label="첨부 사진">
                {(photos.length ? photos : [request.thumb]).map((src, i) => (
                  <div key={i} className="gallery-item">
                    <img src={src} alt={`첨부 사진 ${i + 1}`} />
                  </div>
                ))}
              </div>
            )}

            <div className="card-meta">
              <StatusBadge status={request.status} />
              <span className="chip-mini">{category?.label ?? '기타'}</span>
              {request.sample && (
                <span className="chip-mini chip-sample" title="서비스 이해를 돕기 위한 예시 의뢰입니다">
                  예시
                </span>
              )}
              <span className="muted">
                {request.nickname} · {formatRelative(request.createdAt)}
              </span>
            </div>

            <h3 className="detail-title">{request.title}</h3>
            <StatusStepper status={request.status} />

            <dl className="detail-info">
              <div>
                <dt>
                  <PinIcon width={15} height={15} /> 지역
                </dt>
                <dd>{request.region}</dd>
              </div>
              <div>
                <dt>
                  <CalendarIcon width={15} height={15} /> {request.status === 'done' ? '완료일' : '희망 날짜'}
                </dt>
                <dd>
                  {request.status === 'done' && request.completedAt
                    ? request.completedAt.toLocaleDateString('ko-KR')
                    : request.preferredDate || '협의'}
                </dd>
              </div>
            </dl>

            <p className="detail-desc">{request.description}</p>

            {/* 후기: 완료된 의뢰만 */}
            {request.status === 'done' && (
              <section className="detail-review">
                <h4>고객 후기</h4>
                {review ? (
                  <ReviewCard review={review} onDeleted={() => setReview(null)} />
                ) : isOwner ? (
                  <ReviewForm request={request} onCreated={() => repo.reviews.get(request.id).then(setReview)} />
                ) : (
                  <p className="muted">아직 작성된 후기가 없어요.</p>
                )}
              </section>
            )}

            {error && <div className="notice notice--error">{error}</div>}

            {isAdmin && (
              <section className="admin-box">
                <p className="admin-box-title">관리자</p>
                <div className="segmented" role="group" aria-label="진행 상태 변경">
                  {STATUSES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      disabled={busy}
                      className={request.status === s.id ? 'is-active' : ''}
                      onClick={() => changeStatus(s.id)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <div className="admin-actions">
                  {contact === null ? (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={loadContact}>
                      <PhoneIcon width={14} height={14} /> 연락처 보기
                    </button>
                  ) : contact ? (
                    <a className="btn btn-ghost btn-sm" href={`tel:${contact}`}>
                      <PhoneIcon width={14} height={14} /> {formatPhone(contact)}
                    </a>
                  ) : (
                    <span className="muted">연락처 없음 (데모 모드는 저장하지 않음)</span>
                  )}
                  {request.status !== 'done' && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSub('schedule')}>
                      일정 등록
                    </button>
                  )}
                  {request.status === 'done' && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSub('showcase')}>
                      ★ 베스트 사례로 홍보
                    </button>
                  )}
                </div>
              </section>
            )}

            {(isOwner || isAdmin) && (
              <div className="owner-actions">
                <span className="muted">{isOwner ? '내가 작성한 의뢰' : '관리자 권한'}</span>
                <button type="button" className="btn btn-danger" disabled={busy} onClick={remove}>
                  의뢰 삭제
                </button>
              </div>
            )}
          </article>
        )}
      </Modal>

      {sub === 'schedule' && (
        <ScheduleForm
          fromRequest={request}
          onClose={() => setSub(null)}
          onSaved={() => {
            setRequest((r) => ({ ...r, status: 'progress' }));
            onChanged(request.id, { status: 'progress' });
          }}
        />
      )}
      {sub === 'showcase' && <ShowcaseForm fromRequest={request} onClose={() => setSub(null)} />}
    </>
  );
}
