import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { downloadDataUrl } from '../lib/pdfReader.js';
import { CATEGORY_MAP, PHASE_MAP, STATUSES, STATUS_MAP, formatPhone, todayISO } from '../lib/validators.js';
import ScheduleForm from './admin/ScheduleForm.jsx';
import ShowcaseForm from './admin/ShowcaseForm.jsx';
import { CalendarIcon, PhoneIcon, PinIcon } from './Icons.jsx';
import { LogoLoader } from './Logo.jsx';
import Modal from './Modal.jsx';
import { ReviewCard } from './ReviewSection.jsx';
import ReviewForm from './ReviewForm.jsx';
import { SafetyNotice } from './SafetyNotice.jsx';
import { StatusBadge, StatusStepper, UrgencyBadge, formatDate, formatRelative } from './common.jsx';

/**
 * 의뢰 상세.
 *  - 모두: 사진, 내용, 6단계 진행 상태, 업체 공개 정보(전원 방식·용량·작업 가능 시간), 후기
 *  - 작성자: 삭제, 도면 확인, (완료 후) 후기 작성
 *  - 관리자: 상태 변경(방문일 포함), 연락처·상호·도면 확인, 일정 등록, 베스트 사례 등록, 삭제
 * 버튼 노출은 UX 일 뿐이고, 실제 권한 검사는 보안 규칙이 담당한다.
 */
export default function RequestDetail({ requestId, onClose, onChanged, onDeleted, onViewed }) {
  const { repo, session, notify, invalidate } = useApp();
  const [request, setRequest] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [review, setReview] = useState(null);
  const [state, setState] = useState('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [contact, setContact] = useState(null); // { phone, companyName }
  const [sub, setSub] = useState(null); // 'schedule' | 'showcase'
  const [visitPick, setVisitPick] = useState(null); // 방문 예정 선택 시 날짜 입력값

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await repo.requests.get(requestId);
        if (!alive) return;
        if (!r) return setState('missing');
        setRequest(r);
        setState('ready');
        onViewed?.(r.id);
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
    // onViewed 는 열릴 때 한 번만 호출하면 되므로 의존성에서 제외
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, requestId]);

  const isOwner = Boolean(request && session.uid && request.uid === session.uid);
  const isAdmin = session.isAdmin;

  const applyStatus = async (status, visitDate) => {
    setBusy(true);
    setError('');
    try {
      await repo.requests.setStatus(request.id, status, { visitDate });
      const patch = {
        status,
        visitDate,
        statusUpdatedAt: new Date(),
        completedAt: status === 'done' ? new Date() : null,
      };
      setRequest((r) => ({ ...r, ...patch }));
      onChanged(request.id, patch);
      notify(`‘${STATUS_MAP[status].label}’ 단계로 변경했어요. 고객 화면에 바로 반영돼요.`);
      invalidate();
      setVisitPick(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = (status) => {
    if (status === request.status && status !== 'visit') return;
    if (status === 'visit') {
      setVisitPick(request.visitDate || todayISO());
      return;
    }
    if (status === 'done' && !window.confirm('완료로 표시할까요? 모든 방문자에게 완료로 공개됩니다.')) return;
    applyStatus(status, request.visitDate || '');
  };

  const remove = async () => {
    if (!window.confirm('이 의뢰를 삭제할까요? 사진·연락처·도면·후기도 함께 삭제되며 되돌릴 수 없어요.')) return;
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
      setContact(await repo.requests.getContact(request.id));
    } catch (e) {
      setError(e.message);
    }
  };

  const openDrawing = async () => {
    try {
      const d = await repo.requests.getDrawing(request.id);
      if (!d) return setError('첨부된 도면이 없습니다.');
      downloadDataUrl(d.data, d.name);
    } catch (e) {
      setError(e.message);
    }
  };

  const category = request ? CATEGORY_MAP[request.category] : null;
  const biz = request?.business;

  return (
    <>
      <Modal title={request?.title ?? '의뢰 상세'} onClose={onClose} wide>
        {state === 'loading' && <LogoLoader />}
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
              <UrgencyBadge urgency={request.urgency} />
              <span className="chip-mini">{category?.label ?? '기타'}</span>
              {request.customerType === 'business' && <span className="chip-mini chip-biz">업체</span>}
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
            <StatusStepper status={request.status} visitDate={request.visitDate} />

            {/* 작성자 본인의 긴급 의뢰가 아직 처리 전이면 안전 안내를 다시 보여준다 */}
            {isOwner && request.urgency === 'emergency' && ['open', 'consult'].includes(request.status) && (
              <SafetyNotice compact />
            )}

            <dl className="detail-info">
              <div>
                <dt>
                  <PinIcon width={15} height={15} /> 지역
                </dt>
                <dd>{request.region}</dd>
              </div>
              <div>
                <dt>
                  <CalendarIcon width={15} height={15} />{' '}
                  {request.status === 'done' ? '완료일' : request.visitDate ? '방문 예정일' : '희망 날짜'}
                </dt>
                <dd>
                  {request.status === 'done' && request.completedAt
                    ? request.completedAt.toLocaleDateString('ko-KR')
                    : request.visitDate
                      ? formatDate(request.visitDate)
                      : request.preferredDate || '협의'}
                </dd>
              </div>
              {biz && (
                <>
                  <div>
                    <dt>전원 방식</dt>
                    <dd>{PHASE_MAP[biz.phase]?.label ?? '잘 모름'}</dd>
                  </div>
                  <div>
                    <dt>필요 용량</dt>
                    <dd>{biz.capacityKw != null ? `${biz.capacityKw} kW` : '미정'}</dd>
                  </div>
                  {biz.availableTime && (
                    <div className="detail-info-wide">
                      <dt>작업 가능 시간</dt>
                      <dd>{biz.availableTime}</dd>
                    </div>
                  )}
                </>
              )}
            </dl>

            <p className="detail-desc">{request.description}</p>

            {biz?.hasDrawing && (isOwner || isAdmin) && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={openDrawing}>
                📄 첨부 도면 PDF 받기
              </button>
            )}

            {/* 후기: 완료된 의뢰만 */}
            {request.status === 'done' && (
              <section className="detail-review">
                <h4>고객 후기</h4>
                {review ? (
                  <ReviewCard review={review} onDeleted={() => setReview(null)} />
                ) : isOwner && !request.sample ? (
                  <ReviewForm request={request} onCreated={() => repo.reviews.get(request.id).then(setReview)} />
                ) : (
                  <p className="muted">아직 작성된 후기가 없어요.</p>
                )}
              </section>
            )}

            {error && <div className="notice notice--error">{error}</div>}

            {isAdmin && (
              <section className="admin-box">
                <p className="admin-box-title">관리자 · 진행 상태</p>
                <div className="segmented segmented--wrap" role="group" aria-label="진행 상태 변경">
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
                {visitPick !== null && (
                  <div className="visit-pick">
                    <label htmlFor="visit-date">방문 예정일</label>
                    <input
                      id="visit-date"
                      type="date"
                      value={visitPick}
                      min={todayISO()}
                      onChange={(e) => setVisitPick(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busy || !visitPick}
                      onClick={() => applyStatus('visit', visitPick)}
                    >
                      방문 예정으로 저장
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setVisitPick(null)}>
                      취소
                    </button>
                  </div>
                )}
                <div className="admin-actions">
                  {contact === null ? (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={loadContact}>
                      <PhoneIcon width={14} height={14} /> 연락처 보기
                    </button>
                  ) : (
                    <>
                      {contact.companyName && <span className="chip-mini chip-biz">{contact.companyName}</span>}
                      {contact.phone ? (
                        <a className="btn btn-ghost btn-sm" href={`tel:${contact.phone}`}>
                          <PhoneIcon width={14} height={14} /> {formatPhone(contact.phone)}
                        </a>
                      ) : (
                        <span className="muted">연락처 없음 (예시·데모 의뢰)</span>
                      )}
                    </>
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
            const patch = { status: 'progress', statusUpdatedAt: new Date() };
            setRequest((r) => ({ ...r, ...patch }));
            onChanged(request.id, patch);
          }}
        />
      )}
      {sub === 'showcase' && <ShowcaseForm fromRequest={request} onClose={() => setSub(null)} />}
    </>
  );
}
