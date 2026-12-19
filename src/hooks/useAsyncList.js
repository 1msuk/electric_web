import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * 단순 목록 조회 훅 (일정·후기·베스트 사례 공용).
 * deps 가 바뀌면 재조회하고, 늦게 도착한 이전 응답은 버린다(경쟁 상태 방지).
 *
 * @param {() => Promise<any[]> | null} fetcher 저장소 준비 전에는 null 반환
 * @param {any[]} deps 재조회 트리거
 */
export function useAsyncList(fetcher, deps) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const seq = useRef(0);

  const load = useCallback(async () => {
    const promise = fetcher();
    if (!promise) return;
    const id = ++seq.current;
    setLoading(true);
    setError('');
    try {
      const result = await promise;
      if (id === seq.current) setItems(result);
    } catch (e) {
      if (id === seq.current) setError(e.message || '불러오지 못했습니다.');
    } finally {
      if (id === seq.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    load();
  }, [load]);

  return { items, loading, error, reload: load, setItems };
}
