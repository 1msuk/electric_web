/**
 * 환경 변수 단일 진입점.
 * Vite는 VITE_ 접두사가 붙은 변수만 클라이언트 번들에 주입한다.
 * 실제 값은 .env.local(로컬) 또는 GitHub Secrets(배포)에서 주입되며 코드에는 존재하지 않는다.
 */
const env = import.meta.env;

/**
 * Firebase 웹 설정.
 * 1) VITE_FIREBASE_CONFIG: 콘솔의 firebaseConfig 를 JSON 문자열 하나로 받는 방식 (GitHub Secret 1개로 관리)
 * 2) VITE_FIREBASE_* 개별 변수 방식 (로컬 .env.local 에서 편리)
 * 둘 다 있으면 1)을 우선한다.
 */
/**
 * 콘솔에 표시되는 스니펫을 그대로 붙여 넣어도 동작하도록 관대하게 파싱한다.
 *   const firebaseConfig = { apiKey: "...", ... };  (JS 객체 리터럴)
 *   {"apiKey":"...", ...}                            (순수 JSON)
 * 정규식으로 따옴표 없는 키를 JSON 키로 바꿀 뿐 eval 은 사용하지 않는다(코드 실행 위험 없음).
 */
function parseConfigJson(raw) {
  if (!raw) return null;
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  const body = raw
    .slice(start, end + 1)
    .replace(/(^|\s)\/\/[^\n]*/g, '$1') // 한 줄 주석 제거 ("https://" 같은 값 안의 // 는 보존)
    .replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":') // 키에 따옴표 추가
    .replace(/,\s*}/g, '}'); // 마지막 쉼표 제거
  try {
    const parsed = JSON.parse(body);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    console.warn('[env] VITE_FIREBASE_CONFIG 를 해석하지 못했습니다. 개별 변수로 대체합니다.');
    return null;
  }
}

const fromJson = parseConfigJson(env.VITE_FIREBASE_CONFIG);

export const firebaseConfig = Object.freeze({
  apiKey: fromJson?.apiKey ?? env.VITE_FIREBASE_API_KEY,
  authDomain: fromJson?.authDomain ?? env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: fromJson?.projectId ?? env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: fromJson?.storageBucket ?? env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: fromJson?.messagingSenderId ?? env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: fromJson?.appId ?? env.VITE_FIREBASE_APP_ID,
});

/** 필수 키가 모두 있을 때만 Firebase 모드로 동작한다. */
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId,
);

export const businessInfo = Object.freeze({
  name: env.VITE_BUSINESS_NAME || '원석전기',
  phone: (env.VITE_CONTACT_PHONE || '').trim(),
  serviceArea: env.VITE_SERVICE_AREA || '대구·경북',
});
