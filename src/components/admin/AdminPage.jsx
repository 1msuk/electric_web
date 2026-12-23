import { useState } from 'react';
import { LogoLoader } from '../Logo.jsx';
import { useApp } from '../../context/AppContext.jsx';
import { useAsyncList } from '../../hooks/useAsyncList.js';
import { useRequests } from '../../hooks/useRequests.js';
import { STATUSES } from '../../lib/validators.js';
import { removeSampleRequests, seedSampleRequests } from '../../lib/sampleSeeder.js';
import { SAMPLE_REQUESTS } from '../../lib/sampleRequests.js';
import { LockIcon, PlusIcon } from '../Icons.jsx';
import RequestCard from '../RequestCard.jsx';
import { ReviewCard } from '../ReviewSection.jsx';
import { ScheduleCard } from '../ScheduleSection.jsx';
import { Field, SectionHead, formatRelative } from '../common.jsx';
import ScheduleForm from './ScheduleForm.jsx';
import ShowcaseForm from './ShowcaseForm.jsx';
import SettingsTab from './SettingsTab.jsx';

// ───────── 로그인 ─────────
function AdminLogin() {
  const { repo, session, notify } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const demo = repo?.mode === 'demo';

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await repo.auth.signInAdmin(email.trim(), password);
      setPassword(''); // 비밀번호는 메모리에 남기지 않음
      notify('관리자로 로그인했어요.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-login">
      <span className="brand-mark brand-mark--lg">
        <LockIcon width={22} height={22} />
      </span>
      <h1>관리자 로그인</h1>
      <p className="section-sub">의뢰 상태 관리, 일정 공개, 후기·베스트 사례 관리를 할 수 있어요.</p>
      {session.email && !session.isAdmin && (
        <div className="notice notice--error">{session.email} 계정은 관리자 권한이 없습니다.</div>
      )}
      {demo ? (
        <>
          <div className="notice notice--info">
            데모 모드에서는 비밀번호 없이 관리자 기능을 체험할 수 있어요. Firebase 연결 후에는 이메일 로그인으로 바뀝니다.
          </div>
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={submit}>
            데모 관리자로 입장
          </button>
        </>
      ) : (
        <form className="form" onSubmit={submit} noValidate>
          <Field id="admin-email" label="이메일">
            <input id="admin-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field id="admin-password" label="비밀번호">
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          {error && <div className="notice notice--error">{error}</div>}
          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy || !email || !password}>
            {busy ? <span className="spinner spinner--light" /> : '로그인'}
          </button>
        </form>
      )}
      <a href="#top" className="link-muted">
        ← 홈으로
      </a>
    </div>
  );
}

// ───────── 탭: 의뢰 관리 ─────────
/** 예시 의뢰 일괄 등록/삭제 툴바 */
function SampleToolbar() {
  const { repo, notify, invalidate } = useApp();
  const [progress, setProgress] = useState(null); // null | { label, done, total }

  const run = async (label, task, doneMsg, confirmMsg) => {
    if (!window.confirm(confirmMsg)) return;
    setProgress({ label, done: 0, total: 0 });
    try {
      const n = await task((done, total) => setProgress({ label, done, total }));
      notify(typeof doneMsg === 'function' ? doneMsg(n) : doneMsg);
    } catch (e) {
      notify(e.message || '작업에 실패했습니다.');
    } finally {
      setProgress(null);
      invalidate();
    }
  };

  return (
    <div className="sample-toolbar">
      <p className="muted">
        예시 의뢰는 게시판에 <span className="chip-mini chip-sample">예시</span> 배지와 함께 표시되며 언제든 한 번에 지울 수 있어요.
      </p>
      {progress ? (
        <span className="muted">
          {progress.label} {progress.total ? `${progress.done}/${progress.total}` : '준비 중…'}
        </span>
      ) : (
        <div className="admin-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() =>
              run('예시 의뢰 등록', (p) => seedSampleRequests(repo, p), `예시 의뢰 ${SAMPLE_REQUESTS.length}건을 등록했어요.`,
                `예시 의뢰 ${SAMPLE_REQUESTS.length}건을 등록할까요?`)
            }
          >
            예시 의뢰 {SAMPLE_REQUESTS.length}건 넣기
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() =>
              run('예시 의뢰 삭제', (p) => removeSampleRequests(repo, p), (n) => `예시 의뢰 ${n}건을 삭제했어요.`,
                '예시 의뢰만 모두 삭제할까요? 실제 고객 의뢰는 삭제되지 않습니다.')
            }
          >
            예시 의뢰 모두 삭제
          </button>
        </div>
      )}
    </div>
  );
}

function RequestsTab({ onOpen }) {
  const { repo, dataVersion } = useApp();
  const [status, setStatus] = useState('open');
  const list = useRequests(repo, { status, version: dataVersion });
  return (
    <>
      <SampleToolbar />
      <div className="chips">
        {[{ id: 'all', label: '전체' }, ...STATUSES].map((s) => (
          <button
            key={s.id}
            type="button"
            className={`chip${status === s.id ? ' chip--active' : ''}`}
            onClick={() => setStatus(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      {list.error && <div className="notice notice--error">{list.error}</div>}
      {!list.loading && list.items.length === 0 && <p className="empty-sub">해당 상태의 의뢰가 없어요.</p>}
      <div className="grid">
        {list.items.map((r) => (
          <RequestCard key={r.id} request={r} onOpen={onOpen} />
        ))}
      </div>
      {list.hasMore && !list.loading && (
        <div className="center">
          <button type="button" className="btn btn-ghost" onClick={list.loadMore}>
            더 보기
          </button>
        </div>
      )}
    </>
  );
}

// ───────── 탭: 일정 관리 ─────────
function SchedulesTab() {
  const { repo, notify, invalidate, dataVersion } = useApp();
  const { items, loading, error } = useAsyncList(() => repo?.schedules.list({ status: 'all', pageSize: 50 }), [repo, dataVersion]);
  const [editing, setEditing] = useState(null); // null | 'new' | schedule
  const [busyId, setBusyId] = useState(null);

  const act = async (s, fn, msg, confirmMsg) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    setBusyId(s.id);
    try {
      await fn();
      notify(msg);
      invalidate();
    } catch (e) {
      notify(e.message);
    } finally {
      setBusyId(null);
    }
  };

  const active = items.filter((s) => s.status === 'active');
  const finished = items.filter((s) => s.status === 'finished');

  return (
    <>
      <div className="tab-toolbar">
        <p className="muted">진행 중 {active.length}건 · 종료 {finished.length}건</p>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing('new')}>
          <PlusIcon width={14} height={14} /> 일정 등록
        </button>
      </div>
      {error && <div className="notice notice--error">{error}</div>}
      {!loading && items.length === 0 && <p className="empty-sub">등록된 일정이 없어요.</p>}
      <div className="schedule-grid">
        {[...active, ...finished].map((s) => (
          <div key={s.id} className={s.status === 'finished' ? 'is-dim' : ''}>
            <ScheduleCard schedule={s}>
              <div className="card-actions">
                {s.status === 'active' ? (
                  <>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(s)}>
                      수정
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyId === s.id}
                      onClick={() =>
                        act(
                          s,
                          () => repo.schedules.finish(s),
                          '작업 종료! 연결된 의뢰는 해결 완료로 공개됐어요.',
                          s.requestId ? '작업을 종료하고 연결된 의뢰를 해결 완료로 표시할까요?' : '작업을 종료할까요?',
                        )
                      }
                    >
                      작업 종료
                    </button>
                  </>
                ) : (
                  <span className="muted">종료됨</span>
                )}
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={busyId === s.id}
                  onClick={() => act(s, () => repo.schedules.remove(s.id), '일정을 삭제했어요.', '이 일정을 삭제할까요?')}
                >
                  삭제
                </button>
              </div>
            </ScheduleCard>
          </div>
        ))}
      </div>
      {editing && (
        <ScheduleForm schedule={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

// ───────── 탭: 후기 관리 ─────────
function ReviewsTab() {
  const { repo, dataVersion } = useApp();
  const { items, loading, setItems } = useAsyncList(() => repo?.reviews.list({ pageSize: 50 }), [repo, dataVersion]);
  return (
    <>
      <p className="muted tab-toolbar">부적절한 후기는 삭제할 수 있어요. 삭제는 되돌릴 수 없습니다.</p>
      {!loading && items.length === 0 && <p className="empty-sub">아직 후기가 없어요.</p>}
      <div className="review-grid">
        {items.map((r) => (
          <ReviewCard key={r.id} review={r} onDeleted={(id) => setItems((l) => l.filter((x) => x.id !== id))} />
        ))}
      </div>
    </>
  );
}

// ───────── 탭: 베스트 사례 ─────────
function ShowcasesTab({ onOpen }) {
  const { repo, notify, invalidate, dataVersion } = useApp();
  const showcases = useAsyncList(() => repo?.showcases.list({ pageSize: 30 }), [repo, dataVersion]);
  const done = useRequests(repo, { status: 'done', version: dataVersion });
  const [creating, setCreating] = useState(null); // null | 'blank' | request
  const usedIds = new Set(showcases.items.map((s) => s.requestId).filter(Boolean));

  const remove = async (s) => {
    if (!window.confirm('이 베스트 사례를 삭제할까요?')) return;
    try {
      await repo.showcases.remove(s);
      notify('베스트 사례를 삭제했어요.');
      invalidate();
    } catch (e) {
      notify(e.message);
    }
  };

  return (
    <>
      <div className="tab-toolbar">
        <p className="muted">게시 중 {showcases.items.length}건 · 홈 상단 “시공 사례” 영역에 노출돼요.</p>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreating('blank')}>
          <PlusIcon width={14} height={14} /> 직접 작성
        </button>
      </div>
      <div className="admin-list">
        {showcases.items.map((s) => (
          <div key={s.id} className="admin-row">
            {s.thumb ? <img src={s.thumb} alt="" /> : <span className="admin-row-ph">★</span>}
            <div>
              <strong>{s.title}</strong>
              <p className="muted">
                {s.region} · {formatRelative(s.createdAt)}
                {s.review ? ' · 후기 포함' : ''}
              </p>
            </div>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(s)}>
              삭제
            </button>
          </div>
        ))}
      </div>

      <h3 className="sub-title">해결 완료된 의뢰에서 선정하기</h3>
      {!done.loading && done.items.length === 0 && <p className="empty-sub">해결 완료된 의뢰가 아직 없어요.</p>}
      <div className="admin-list">
        {done.items.map((r) => (
          <div key={r.id} className="admin-row">
            {r.thumb ? <img src={r.thumb} alt="" /> : <span className="admin-row-ph">⚡</span>}
            <div>
              <button type="button" className="link-btn link-btn--plain" onClick={() => onOpen(r.id)}>
                <strong>{r.title}</strong>
              </button>
              <p className="muted">
                {r.region} · {r.completedAt ? `${r.completedAt.toLocaleDateString('ko-KR')} 완료` : '완료'}
              </p>
            </div>
            {usedIds.has(r.id) ? (
              <span className="badge badge--best">게시 중</span>
            ) : (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCreating(r)}>
                ★ 선정
              </button>
            )}
          </div>
        ))}
      </div>
      {creating && <ShowcaseForm fromRequest={creating === 'blank' ? null : creating} onClose={() => setCreating(null)} />}
    </>
  );
}

const TABS = [
  { id: 'requests', label: '의뢰 관리' },
  { id: 'schedules', label: '진행 일정' },
  { id: 'reviews', label: '후기 관리' },
  { id: 'showcases', label: '베스트 사례' },
  { id: 'settings', label: '이용 안내' },
];

/** 관리자 페이지 (#admin). 비관리자는 로그인 화면만 보인다. */
export default function AdminPage({ onOpen, inbox = { openCount: 0, urgentCount: 0 } }) {
  const { repo, session, notify } = useApp();
  const [tab, setTab] = useState('requests');

  if (!session.ready) {
    return (
      <LogoLoader />
    );
  }
  if (!session.isAdmin) return <AdminLogin />;

  const logout = async () => {
    await repo.auth.signOutAdmin();
    notify('로그아웃했어요.');
  };

  return (
    <section className="section admin">
      <SectionHead
        eyebrow="Admin"
        title="관리자 대시보드"
        sub={repo.mode === 'demo' ? '데모 관리자 세션 (이 탭을 닫으면 종료)' : session.email}
        action={
          <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>
            로그아웃
          </button>
        }
      />
      {inbox.openCount > 0 && (
        <div className={`inbox-banner${inbox.urgentCount ? ' inbox-banner--urgent' : ''}`} role="status">
          새로 접수된 의뢰 <strong>{inbox.openCount}건</strong>
          {inbox.urgentCount > 0 && <> · 긴급 <strong>{inbox.urgentCount}건</strong></>} 이 있어요. 상담 단계로 옮겨 처리해 주세요.
        </div>
      )}
      <div className="segmented segmented--tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={tab === t.id ? 'is-active' : ''}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="tab-panel">
        {tab === 'requests' && <RequestsTab onOpen={onOpen} />}
        {tab === 'schedules' && <SchedulesTab />}
        {tab === 'reviews' && <ReviewsTab />}
        {tab === 'showcases' && <ShowcasesTab onOpen={onOpen} />}
        {tab === 'settings' && <SettingsTab />}
      </div>
    </section>
  );
}
