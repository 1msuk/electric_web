import { useCallback, useEffect, useRef, useState } from 'react';
import { STATUS_MAP } from '../lib/validators.js';

/**
 * 알림 훅 모음 (유료 푸시 인프라 없이 동작하는 실시간 알림).
 *
 * - Firestore onSnapshot 으로 문서 변경을 실시간 수신 → 사이트가 열려 있는 동안 즉시 반영
 * - 탭이 백그라운드면 브라우저 Notification API 로 알림 (사용자가 허용한 경우만)
 * - 사이트를 닫았다가 다시 오면 "마지막으로 본 상태 변경 시각"과 비교해 새 소식 배지 표시
 *
 * 한계: 브라우저를 완전히 닫은 상태의 푸시(FCM + Cloud Functions)는 유료(Blaze) 요금제가 필요하다.
 */

// 의뢰별로 "마지막으로 확인한 상태"를 저장한다.
// (서버 타임스탬프는 로컬 예측값과 몇 ms 차이가 날 수 있어 시각 대신 상태 값으로 비교)
const SEEN_KEY = 'wonseok.seen.v2';

function readSeen() {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeSeen(map) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(map));
  } catch {
    /* 저장 실패 시 이번 세션에서만 유지 */
  }
}

/** 브라우저 알림 (권한이 있고 탭이 숨겨져 있을 때만) */
export function systemNotify(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted' || !document.hidden) return;
  try {
    new Notification(title, { body, icon: `${import.meta.env.BASE_URL}favicon.png` });
  } catch {
    /* 일부 모바일 브라우저는 생성자 방식 미지원 */
  }
}

export function useNotificationPermission() {
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const [permission, setPermission] = useState(supported ? Notification.permission : 'unsupported');
  const request = useCallback(async () => {
    if (!supported) return 'unsupported';
    const result = await Notification.requestPermission();
    setPermission(result);
    return result;
  }, [supported]);
  return { permission, request };
}

/**
 * 고객: 내가 올린 의뢰를 구독하고, 상태가 바뀌면 토스트 + 새 소식 배지.
 * 관리자는 예시 의뢰의 작성자이기도 하므로 구독하지 않는다.
 */
export function useMyRequests(repo, session, notify) {
  const [items, setItems] = useState([]);
  const [seen, setSeen] = useState(readSeen);
  const prevStatus = useRef(null); // 이번 세션에서 직전에 본 상태 (변경 감지용)

  useEffect(() => {
    if (!repo || !session.uid || session.isAdmin) {
      setItems([]);
      return undefined;
    }
    prevStatus.current = null;
    const unsubscribe = repo.requests.subscribeMine(
      session.uid,
      (list) => {
        if (prevStatus.current) {
          for (const r of list) {
            const before = prevStatus.current.get(r.id);
            if (before && before !== r.status) {
              const label = STATUS_MAP[r.status]?.label ?? r.status;
              notify(`‘${r.title}’ 의뢰가 ‘${label}’ 단계로 바뀌었어요.`);
              systemNotify('원석전기 의뢰 진행 알림', `${r.title}: ${label}`);
            }
          }
        }
        prevStatus.current = new Map(list.map((r) => [r.id, r.status]));
        setItems(list);
      },
      () => setItems([]),
    );
    return () => unsubscribe?.();
  }, [repo, session.uid, session.isAdmin, notify]);

  // 처음 보는 의뢰(방금 등록한 의뢰)는 "본 것"으로 기록
  useEffect(() => {
    if (!items.length) return;
    const missing = items.filter((r) => seen[r.id] == null);
    if (!missing.length) return;
    const next = { ...seen };
    missing.forEach((r) => {
      next[r.id] = r.status;
    });
    setSeen(next);
    writeSeen(next);
  }, [items, seen]);

  const isUnseen = useCallback((r) => seen[r.id] != null && seen[r.id] !== r.status, [seen]);

  const markSeen = useCallback(
    (id) => {
      const r = items.find((x) => x.id === id);
      if (!r) return;
      const next = { ...seen, [id]: r.status };
      setSeen(next);
      writeSeen(next);
    },
    [items, seen],
  );

  return { items, isUnseen, markSeen, unseenCount: items.filter(isUnseen).length };
}

/**
 * 관리자: 접수 상태 의뢰를 구독하고 새 의뢰가 들어오면 알림.
 * 처음 받은 목록은 기준선으로만 쓰고, 이후 추가된 의뢰만 알린다.
 */
export function useAdminInbox(repo, isAdmin, notify) {
  const [open, setOpen] = useState([]);
  const known = useRef(null);

  useEffect(() => {
    if (!repo || !isAdmin) {
      setOpen([]);
      known.current = null;
      return undefined;
    }
    const unsubscribe = repo.requests.subscribeOpen(
      (list) => {
        if (known.current) {
          const fresh = list.filter((r) => !known.current.has(r.id) && !r.sample);
          if (fresh.length) {
            const head = fresh[0];
            const urgent = fresh.some((r) => r.urgency === 'emergency');
            notify(`${urgent ? '🚨 긴급 ' : ''}새 의뢰 ${fresh.length}건: ${head.title}`);
            systemNotify(urgent ? '원석전기 긴급 의뢰' : '원석전기 새 의뢰', `${head.region} · ${head.title}`);
          }
        }
        known.current = new Set(list.map((r) => r.id));
        setOpen(list);
      },
      () => setOpen([]),
    );
    return () => unsubscribe?.();
  }, [repo, isAdmin, notify]);

  // 브라우저 탭 제목에 미처리 접수 건수 표시 (예시 의뢰 제외)
  const realOpen = open.filter((r) => !r.sample);
  useEffect(() => {
    const base = '원석전기 · 전기 작업 의뢰';
    document.title = isAdmin && realOpen.length ? `(${realOpen.length}) ${base}` : base;
    return () => {
      document.title = base;
    };
  }, [isAdmin, realOpen.length]);

  return { openCount: realOpen.length, urgentCount: realOpen.filter((r) => r.urgency === 'emergency').length };
}
