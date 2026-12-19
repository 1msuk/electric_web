import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'wonseok.theme';
const media = () => window.matchMedia('(prefers-color-scheme: dark)');

/** 저장된 선택이 없으면 OS 설정을 따른다. */
function resolveInitial() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    /* 사파리 사생활 보호 모드 등 저장소 접근 불가 */
  }
  return media().matches ? 'dark' : 'light';
}

/**
 * 다크모드 훅. <html data-theme> 속성 하나로 CSS 변수 전체가 전환된다.
 * index.html 의 인라인 스크립트가 첫 페인트 전에 동일 로직을 실행해 깜빡임(FOUC)을 막는다.
 */
export function useTheme() {
  const [theme, setTheme] = useState(resolveInitial);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#000000' : '#f5f5f7');
  }, [theme]);

  // 사용자가 직접 고르지 않았다면 OS 테마 변경을 실시간 반영
  useEffect(() => {
    const mq = media();
    const onChange = (e) => {
      if (!localStorage.getItem(STORAGE_KEY)) setTheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const toggle = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        /* 저장 실패는 무시: 현재 세션에서만 적용 */
      }
      return next;
    });
  }, []);

  return { theme, toggle };
}
