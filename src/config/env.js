/**
 * 환경 변수 단일 진입점.
 * Vite는 VITE_ 접두사가 붙은 변수만 클라이언트 번들에 주입한다.
 * 실제 값은 .env.local(로컬) 또는 GitHub Secrets(배포)에서 주입되며 코드에는 존재하지 않는다.
 */
const env = import.meta.env;

export const firebaseConfig = Object.freeze({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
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
