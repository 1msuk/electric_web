import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * 의뢰 목록 상태 관리 훅.
 * - 분류 필터 변경 시 첫 페이지부터 다시 조회
 * - requestSeq 로 오래된 응답이 최신 결과를 덮어쓰는 경쟁 상태(race condition)를 방지
 */
export function useRequests(repo, category) {
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestSeq = useRef(0);

  const load = useCallback(
    async (reset) => {
      if (!repo) return;
      const seq = ++requestSeq.current;
      setLoading(true);
      setError('');
      try {
        const page = await repo.list({ category, cursor: reset ? null : cursor });
        if (seq !== requestSeq.current) return; // 더 최신 요청이 있으면 결과 폐기
        setItems((prev) => (reset ? page.items : [...prev, ...page.items]));
        setCursor(page.cursor);
      } catch (e) {
        if (seq === requestSeq.current) setError(e.message || '목록을 불러오지 못했습니다.');
      } finally {
        if (seq === requestSeq.current) setLoading(false);
      }
    },
    [repo, category, cursor],
  );

  // 저장소 준비 또는 필터 변경 시 첫 페이지 재조회
  useEffect(() => {
    load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, category]);

  /** 상세/삭제 후 서버 재조회 없이 목록을 즉시 반영 (낙관적 갱신) */
  const patchItem = useCallback((id, patch) => {
    setItems((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }, []);
  const removeItem = useCallback((id) => {
    setItems((prev) => prev.filter((r) => r.id !== id));
  }, []);

  return {
    items,
    loading,
    error,
    hasMore: cursor !== null,
    loadMore: () => load(false),
    refresh: () => load(true),
    patchItem,
    removeItem,
  };
}
