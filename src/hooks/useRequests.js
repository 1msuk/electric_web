import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * 의뢰 목록(커서 페이지네이션) 상태 관리 훅.
 * - 필터(분류/상태) 변경 시 첫 페이지부터 다시 조회
 * - requestSeq 로 오래된 응답이 최신 결과를 덮어쓰는 경쟁 상태를 방지
 */
export function useRequests(repo, { category = 'all', status = 'all', version = 0 } = {}) {
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestSeq = useRef(0);
  const cursorRef = useRef(null);

  const load = useCallback(
    async (reset) => {
      if (!repo) return;
      const seq = ++requestSeq.current;
      setLoading(true);
      setError('');
      try {
        const page = await repo.requests.list({ category, status, cursor: reset ? null : cursorRef.current });
        if (seq !== requestSeq.current) return;
        setItems((prev) => (reset ? page.items : [...prev, ...page.items]));
        cursorRef.current = page.cursor;
        setCursor(page.cursor);
      } catch (e) {
        if (seq === requestSeq.current) setError(e.message || '목록을 불러오지 못했습니다.');
      } finally {
        if (seq === requestSeq.current) setLoading(false);
      }
    },
    [repo, category, status],
  );

  useEffect(() => {
    load(true);
  }, [load, version]);

  const patchItem = useCallback((id, patch) => {
    setItems((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }, []);
  const removeItem = useCallback((id) => setItems((prev) => prev.filter((r) => r.id !== id)), []);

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
