import { useCallback, useEffect, useState } from 'react';
import { businessInfo } from './config/env.js';
import { useRequests } from './hooks/useRequests.js';
import { useTheme } from './hooks/useTheme.js';
import { getRepository } from './repositories/index.js';
import Hero from './components/Hero.jsx';
import NavBar from './components/NavBar.jsx';
import RequestBoard from './components/RequestBoard.jsx';
import RequestDetail from './components/RequestDetail.jsx';
import RequestForm from './components/RequestForm.jsx';

const DETAIL_HASH = /^#request\/([\w-]{1,64})$/;

/** URL 해시(#request/{id}) ↔ 상세 모달 동기화: 링크 공유 및 뒤로가기 지원 */
function useHashDetail() {
  const read = () => DETAIL_HASH.exec(window.location.hash)?.[1] ?? null;
  const [id, setId] = useState(read);
  useEffect(() => {
    const onHash = () => setId(read());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const open = useCallback((next) => {
    window.location.hash = `request/${next}`;
  }, []);
  const close = useCallback(() => {
    // 해시를 지우되 스크롤 위치가 튀지 않도록 history API 사용
    history.pushState('', document.title, window.location.pathname + window.location.search);
    setId(null);
  }, []);
  return [id, open, close];
}

export default function App() {
  const { theme, toggle } = useTheme();
  const [repo, setRepo] = useState(null);
  const [uid, setUid] = useState(null);
  const [bootError, setBootError] = useState('');
  const [category, setCategory] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [detailId, openDetail, closeDetail] = useHashDetail();

  // 저장소 초기화 + 익명 사용자 확보 (실패해도 열람은 가능하도록 분리 처리)
  useEffect(() => {
    getRepository()
      .then(async (r) => {
        setRepo(r);
        try {
          setUid(await r.ensureUser());
        } catch (e) {
          setBootError(e.message);
        }
      })
      .catch(() => setBootError('서비스를 초기화하지 못했습니다.'));
  }, []);

  const list = useRequests(repo, category);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const handleCreated = (id) => {
    setFormOpen(false);
    setToast('의뢰가 등록되었어요. 곧 연락드릴게요!');
    if (category !== 'all') setCategory('all');
    else list.refresh();
    openDetail(id);
  };

  return (
    <>
      <NavBar
        businessName={businessInfo.name}
        theme={theme}
        onToggleTheme={toggle}
        onCreate={() => setFormOpen(true)}
      />

      {repo?.mode === 'demo' && (
        <div className="demo-banner" role="status">
          데모 모드: Firebase 설정 전이라 의뢰가 이 브라우저에만 저장됩니다.
        </div>
      )}

      <main>
        <Hero business={businessInfo} onCreate={() => setFormOpen(true)} />
        {bootError && <div className="notice notice--error container">{bootError}</div>}
        <RequestBoard
          category={category}
          onCategory={setCategory}
          list={list}
          onOpen={openDetail}
          onCreate={() => setFormOpen(true)}
        />
      </main>

      <footer className="footer">
        <p>
          © {new Date().getFullYear()} {businessInfo.name}. 의뢰 게시물은 공개되며, 연락처는 업체만 확인합니다.
        </p>
      </footer>

      {formOpen && repo && (
        <RequestForm repo={repo} onClose={() => setFormOpen(false)} onCreated={handleCreated} />
      )}

      {detailId && repo && (
        <RequestDetail
          key={detailId}
          repo={repo}
          requestId={detailId}
          currentUid={uid}
          onClose={closeDetail}
          onChanged={list.patchItem}
          onDeleted={(id) => {
            list.removeItem(id);
            closeDetail();
            setToast('의뢰를 삭제했어요.');
          }}
        />
      )}

      <div className={`toast${toast ? ' toast--show' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </>
  );
}
