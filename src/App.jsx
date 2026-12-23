import { useCallback, useEffect, useState } from 'react';
import { businessInfo } from './config/env.js';
import { AppProvider, useApp } from './context/AppContext.jsx';
import { useAsyncList } from './hooks/useAsyncList.js';
import { useRequests } from './hooks/useRequests.js';
import { useTheme } from './hooks/useTheme.js';
import AdminPage from './components/admin/AdminPage.jsx';
import Hero from './components/Hero.jsx';
import { LogoFull, hideSplash } from './components/Logo.jsx';
import NavBar from './components/NavBar.jsx';
import RequestBoard from './components/RequestBoard.jsx';
import RequestDetail from './components/RequestDetail.jsx';
import RequestForm from './components/RequestForm.jsx';
import ReviewSection from './components/ReviewSection.jsx';
import ScheduleSection from './components/ScheduleSection.jsx';
import ShowcaseSection from './components/ShowcaseSection.jsx';
import GuideSection from './components/GuideSection.jsx';
import MyRequests from './components/MyRequests.jsx';
import ServiceExplorer from './components/ServiceExplorer.jsx';
import { SafetyModal } from './components/SafetyNotice.jsx';
import { useAdminInbox, useMyRequests } from './hooks/useNotifications.js';

const DETAIL_HASH = /^#request\/([\w-]{1,64})$/;

/**
 * 해시 기반 라우팅 (GitHub Pages 는 서버 리라이트가 없어 History API 라우팅 시 새로고침 404 발생)
 *  #admin          → 관리자 페이지
 *  #request/{id}   → 상세 모달 (현재 페이지 위에 표시)
 *  그 외(#board 등) → 홈의 섹션 앵커
 */
function useHashRoute() {
  const parse = () => {
    const h = window.location.hash;
    return { page: h.startsWith('#admin') ? 'admin' : 'home', detailId: DETAIL_HASH.exec(h)?.[1] ?? null };
  };
  const [route, setRoute] = useState(parse);
  const [page, setPage] = useState(route.page);

  useEffect(() => {
    const onHash = () => {
      const next = parse();
      setRoute(next);
      // 상세 모달은 현재 페이지(홈/관리자) 위에 띄운다.
      if (!next.detailId) setPage(next.page);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const openDetail = useCallback((id) => {
    window.location.hash = `request/${id}`;
  }, []);
  const closeDetail = useCallback(() => {
    const back = page === 'admin' ? '#admin' : '';
    history.pushState('', document.title, window.location.pathname + window.location.search + back);
    setRoute({ page, detailId: null });
  }, [page]);

  return { page, detailId: route.detailId, openDetail, closeDetail };
}

function Shell() {
  const { theme, toggle } = useTheme();
  const { repo, session, notify, invalidate, dataVersion, phone } = useApp();
  const { page, detailId, openDetail, closeDetail } = useHashRoute();
  const [category, setCategory] = useState('all');
  // null 이면 닫힘, 객체면 열림 (서비스 타일·긴급 버튼에서 넘어온 초기값)
  const [formPreset, setFormPreset] = useState(null);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const openForm = useCallback((preset = {}) => setFormPreset(preset), []);

  const list = useRequests(repo, { category, version: dataVersion });
  // 최근 후기 50건: 후기 섹션(9건)과 분야별 후기(서비스 타일)에서 함께 사용
  const reviews = useAsyncList(() => repo?.reviews.list({ pageSize: 50 }), [repo, dataVersion]);
  const showcases = useAsyncList(() => repo?.showcases.list(), [repo, dataVersion]);
  const mine = useMyRequests(repo, session, notify);
  const inbox = useAdminInbox(repo, session.isAdmin, notify);
  const doneCount = useAsyncList(() => repo?.requests.countDone().then((n) => [n]), [repo, dataVersion]);

  // 홍보용 통계: 평균 별점은 최근 후기 기준
  const avg = reviews.items.length
    ? reviews.items.reduce((sum, r) => sum + r.rating, 0) / reviews.items.length
    : 0;
  const stats = { done: doneCount.items[0] ?? 0, avg, reviews: reviews.items.length };

  useEffect(() => {
    if (page === 'admin') window.scrollTo(0, 0);
  }, [page]);

  // 인증 세션이 준비되면 스플래시 제거. 네트워크 지연 대비 최대 4초 후에는 무조건 제거
  useEffect(() => {
    if (session.ready) hideSplash();
  }, [session.ready]);
  useEffect(() => {
    const t = setTimeout(hideSplash, 4000);
    return () => clearTimeout(t);
  }, []);

  const handleCreated = (id) => {
    setFormPreset(null);
    notify('의뢰가 등록되었어요. 곧 연락드릴게요!');
    if (category !== 'all') setCategory('all');
    invalidate();
    openDetail(id);
  };

  return (
    <>
      <NavBar
        businessName={businessInfo.name}
        theme={theme}
        onToggleTheme={toggle}
        onCreate={openForm}
        isAdmin={session.isAdmin}
        onAdminPage={page === 'admin'}
        openCount={inbox.openCount}
      />

      {repo?.mode === 'demo' && (
        <div className="demo-banner" role="status">
          데모 모드: Firebase 연결 전이라 데이터가 이 브라우저에만 저장됩니다.
        </div>
      )}
      {session.isAdmin && page !== 'admin' && (
        <div className="admin-banner">
          관리자로 로그인 중 · <a href="#admin">대시보드로 이동</a>
        </div>
      )}

      <main>
        {page === 'admin' ? (
          <AdminPage onOpen={openDetail} inbox={inbox} />
        ) : (
          <>
            <Hero business={businessInfo} phone={phone} onCreate={openForm} onEmergency={() => setSafetyOpen(true)} />
            <ServiceExplorer reviews={reviews.items} showcases={showcases.items} onRequest={openForm} />
            {session.error && <div className="notice notice--error container">{session.error}</div>}
            <MyRequests items={mine.items} isUnseen={mine.isUnseen} onOpen={openDetail} />
            <ShowcaseSection stats={stats} showcases={showcases} />
            <ScheduleSection />
            <RequestBoard
              category={category}
              onCategory={setCategory}
              list={list}
              onOpen={openDetail}
              onCreate={openForm}
            />
            <ReviewSection reviews={{ ...reviews, items: reviews.items.slice(0, 9) }} />
            <GuideSection />
          </>
        )}
      </main>

      <footer className="footer">
        <LogoFull height={64} />
        <p>
          © {new Date().getFullYear()} {businessInfo.name}. 의뢰 게시물은 공개되며, 연락처는 업체만 확인합니다.
        </p>
        {/* 관리자 진입점: 상단 자물쇠 아이콘과 같은 #admin 으로 이동 */}
        <a href="#admin" className="footer-admin">
          {session.isAdmin ? '관리자 대시보드' : '관리자 로그인'}
        </a>
      </footer>

      {formPreset && repo && (
        <RequestForm preset={formPreset} onClose={() => setFormPreset(null)} onCreated={handleCreated} />
      )}

      {safetyOpen && (
        <SafetyModal
          onClose={() => setSafetyOpen(false)}
          onRequest={() => {
            setSafetyOpen(false);
            openForm({ urgency: 'emergency', category: 'leak' });
          }}
        />
      )}

      {detailId && repo && (
        <RequestDetail
          key={detailId}
          requestId={detailId}
          onClose={closeDetail}
          onChanged={list.patchItem}
          onViewed={mine.markSeen}
          onDeleted={(id) => {
            list.removeItem(id);
            closeDetail();
            notify('의뢰를 삭제했어요.');
          }}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
