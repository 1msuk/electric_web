import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { businessInfo } from '../config/env.js';
import { mergeSettings } from '../lib/businessDefaults.js';
import { getRepository } from '../repositories/index.js';

/**
 * 앱 전역 컨텍스트: 저장소 인스턴스, 세션(uid·관리자 여부), 토스트 알림.
 * 깊은 컴포넌트 트리로 props 를 내려보내는(prop drilling) 대신 사용한다.
 */
const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [repo, setRepo] = useState(null);
  const [session, setSession] = useState({ uid: null, isAdmin: false, email: null, error: null, ready: false });
  const [toast, setToast] = useState('');
  // 데이터 변경 시 증가시켜 공개 섹션(일정·후기·베스트)이 다시 조회하도록 하는 버전 값
  const [dataVersion, setDataVersion] = useState(0);
  const [settings, setSettings] = useState(() => mergeSettings(null));

  useEffect(() => {
    let unsubscribe = () => {};
    getRepository()
      .then((r) => {
        setRepo(r);
        unsubscribe = r.auth.subscribe((s) => setSession({ ...s, ready: true }));
      })
      .catch(() => setSession((s) => ({ ...s, error: '서비스를 초기화하지 못했습니다.', ready: true })));
    return () => unsubscribe();
  }, []);

  // 이용 안내(출장비·A/S·FAQ): 저장 후 invalidate() 되면 다시 읽는다
  useEffect(() => {
    if (!repo) return;
    repo.settings
      .get()
      .then((saved) => setSettings(mergeSettings(saved)))
      .catch(() => setSettings(mergeSettings(null)));
  }, [repo, dataVersion]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const notify = useCallback((msg) => setToast(msg), []);
  const invalidate = useCallback(() => setDataVersion((v) => v + 1), []);

  // 상담 전화: 관리자가 저장한 번호 → 빌드 시 환경 변수 순
  const phone = settings.phone || businessInfo.phone;

  const value = useMemo(
    () => ({ repo, session, notify, invalidate, dataVersion, settings, phone }),
    [repo, session, notify, invalidate, dataVersion, settings, phone],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className={`toast${toast ? ' toast--show' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp 은 AppProvider 내부에서만 사용할 수 있습니다.');
  return ctx;
}
