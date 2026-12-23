/**
 * 의뢰 입력값 검증 모듈.
 * 클라이언트 검증은 UX용이며, 최종 방어선은 firestore.rules 의 동일한 제약이다.
 * (두 곳의 상수가 어긋나지 않도록 값 변경 시 규칙 파일도 함께 수정할 것)
 */

export const CATEGORIES = Object.freeze([
  { id: 'lighting', label: '조명', emoji: '💡' },
  { id: 'outlet', label: '콘센트·스위치', emoji: '🔌' },
  { id: 'panel', label: '분전반·차단기', emoji: '🗄️' },
  { id: 'leak', label: '누전·정전', emoji: '⚡' },
  { id: 'install', label: '신규 배선·증설', emoji: '🧰' },
  { id: 'etc', label: '기타', emoji: '📝' },
]);

export const CATEGORY_MAP = Object.freeze(
  Object.fromEntries(CATEGORIES.map((c) => [c.id, c])),
);

/**
 * 의뢰 진행 상태 (관리자만 변경). 순서가 곧 진행 단계다.
 * 'progress' 는 v1 의 "진행 중" 과 같은 값을 "작업" 단계로 재사용해 기존 데이터와 호환한다.
 */
export const STATUSES = Object.freeze([
  { id: 'open', label: '접수', short: '접수', desc: '의뢰가 접수되었어요.' },
  { id: 'consult', label: '상담', short: '상담', desc: '담당자가 내용을 확인하고 상담 중이에요.' },
  { id: 'visit', label: '방문 예정', short: '방문', desc: '현장 방문 일정이 잡혔어요.' },
  { id: 'quote', label: '견적', short: '견적', desc: '현장 확인 후 견적을 안내했어요.' },
  { id: 'progress', label: '작업', short: '작업', desc: '작업을 진행하고 있어요.' },
  { id: 'done', label: '완료', short: '완료', desc: '작업이 완료되었어요.' },
]);
export const STATUS_MAP = Object.freeze(Object.fromEntries(STATUSES.map((s) => [s.id, s])));
export const STATUS_IDS = Object.freeze(STATUSES.map((s) => s.id));

/** 긴급도: emergency 선택 시 안전 안내를 먼저 보여준다 */
export const URGENCIES = Object.freeze([
  { id: 'normal', label: '일반', desc: '일정 협의 후 방문' },
  { id: 'soon', label: '빠른 방문', desc: '2~3일 안에 필요' },
  { id: 'emergency', label: '긴급', desc: '정전·스파크·타는 냄새' },
]);
export const URGENCY_MAP = Object.freeze(Object.fromEntries(URGENCIES.map((u) => [u.id, u])));

/** 고객 유형: 업체는 상호·전원 방식·용량·작업 가능 시간·도면을 추가로 받는다 */
export const CUSTOMER_TYPES = Object.freeze([
  { id: 'home', label: '가정', desc: '주택·아파트' },
  { id: 'business', label: '업체', desc: '공장·상가·인테리어' },
]);

export const PHASES = Object.freeze([
  { id: 'single', label: '단상 (220V)' },
  { id: 'three', label: '3상 (380V)' },
  { id: 'unknown', label: '잘 모름' },
]);
export const PHASE_MAP = Object.freeze(Object.fromEntries(PHASES.map((p) => [p.id, p])));

export const LIMITS = Object.freeze({
  title: [2, 40],
  region: [2, 30],
  description: [10, 1000],
  nickname: [1, 12],
  maxPhotos: 3,
  scheduleTitle: [2, 40],
  scheduleNote: [0, 300],
  reviewContent: [5, 500],
  showcaseTitle: [2, 40],
  showcaseSummary: [10, 600],
  companyName: [1, 30],
  availableTime: [0, 40],
  maxCapacityKw: 100000,
  maxPdfBytes: 600 * 1024, // Base64 인코딩 후 약 800KB → Firestore 문서 1MiB 한도 안
});

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// 국내 휴대전화: 하이픈 제거 후 010/011/016~019 + 7~8자리
const PHONE_RE = /^01[016789]\d{7,8}$/;

/** 하이픈·공백을 제거해 숫자만 남긴다. */
export const normalizePhone = (value) => String(value || '').replace(/\D/g, '');

/** 관리자 화면용 전체 번호 표시: 010-1234-5678 */
export const formatPhone = (value) => {
  const p = normalizePhone(value);
  if (p.length === 11) return `${p.slice(0, 3)}-${p.slice(3, 7)}-${p.slice(7)}`;
  if (p.length === 10) return `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}`;
  return p;
};

/** 화면 표시용 마스킹: 010-****-5678 */
export const maskPhone = (value) => {
  const p = normalizePhone(value);
  if (p.length < 10) return '';
  return `${p.slice(0, 3)}-****-${p.slice(-4)}`;
};

const lengthError = (value, [min, max], label) => {
  const len = value.trim().length;
  if (len < min) return `${label}을(를) ${min}자 이상 입력해 주세요.`;
  if (len > max) return `${label}은(는) ${max}자 이하로 입력해 주세요.`;
  return null;
};

/**
 * @param {object} input 폼 상태
 * @returns {Record<string,string>} 필드별 오류 메시지 (빈 객체면 통과)
 */
export function validateRequestInput(input) {
  const errors = {};

  const checks = [
    ['nickname', LIMITS.nickname, '닉네임'],
    ['title', LIMITS.title, '제목'],
    ['region', LIMITS.region, '지역'],
    ['description', LIMITS.description, '내용'],
  ];
  for (const [key, range, label] of checks) {
    const msg = lengthError(String(input[key] || ''), range, label);
    if (msg) errors[key] = msg;
  }

  if (!CATEGORY_MAP[input.category]) errors.category = '작업 분류를 선택해 주세요.';

  if (input.preferredDate) {
    if (!DATE_RE.test(input.preferredDate)) {
      errors.preferredDate = '날짜 형식이 올바르지 않습니다.';
    } else if (input.preferredDate < todayISO()) {
      errors.preferredDate = '오늘 이후 날짜를 선택해 주세요.';
    }
  }

  if (!PHONE_RE.test(normalizePhone(input.phone))) {
    errors.phone = '휴대전화 번호를 정확히 입력해 주세요. (예: 010-1234-5678)';
  }

  if (!input.consent) errors.consent = '개인정보 수집·이용에 동의해야 의뢰할 수 있습니다.';

  if (!URGENCY_MAP[input.urgency]) errors.urgency = '긴급도를 선택해 주세요.';

  if (input.customerType === 'business') {
    const c = lengthError(String(input.companyName || ''), LIMITS.companyName, '상호');
    if (c) errors.companyName = c;
    if (!PHASE_MAP[input.phase]) errors.phase = '전원 방식을 선택해 주세요.';
    if (input.capacityKw !== '' && input.capacityKw != null) {
      const kw = Number(input.capacityKw);
      if (!Number.isFinite(kw) || kw < 0 || kw > LIMITS.maxCapacityKw) {
        errors.capacityKw = `용량은 0 ~ ${LIMITS.maxCapacityKw.toLocaleString()} kW 사이 숫자로 입력해 주세요.`;
      }
    }
    if (String(input.availableTime || '').length > LIMITS.availableTime[1]) {
      errors.availableTime = `작업 가능 시간은 ${LIMITS.availableTime[1]}자 이하로 입력해 주세요.`;
    }
  } else if (input.customerType !== 'home') {
    errors.customerType = '고객 유형을 선택해 주세요.';
  }

  if ((input.photos || []).length > LIMITS.maxPhotos) {
    errors.photos = `사진은 최대 ${LIMITS.maxPhotos}장까지 올릴 수 있습니다.`;
  }

  return errors;
}

/** 로컬 타임존 기준 오늘 날짜(YYYY-MM-DD) */
export function todayISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 관리자 일정 검증: 종료 예정일은 시작일 이후여야 한다. */
export function validateScheduleInput(input) {
  const errors = {};
  const t = lengthError(String(input.title || ''), LIMITS.scheduleTitle, '작업명');
  if (t) errors.title = t;
  const r = lengthError(String(input.region || ''), LIMITS.region, '지역');
  if (r) errors.region = r;
  if (!DATE_RE.test(input.startDate || '')) errors.startDate = '시작일을 선택해 주세요.';
  if (!DATE_RE.test(input.endDate || '')) errors.endDate = '종료 예정일을 선택해 주세요.';
  else if (input.startDate && input.endDate < input.startDate) {
    errors.endDate = '종료 예정일은 시작일 이후여야 합니다.';
  }
  if (String(input.note || '').length > LIMITS.scheduleNote[1]) {
    errors.note = `메모는 ${LIMITS.scheduleNote[1]}자 이하로 입력해 주세요.`;
  }
  return errors;
}

/** 고객 후기 검증 */
export function validateReviewInput(input) {
  const errors = {};
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    errors.rating = '별점을 선택해 주세요.';
  }
  const c = lengthError(String(input.content || ''), LIMITS.reviewContent, '후기');
  if (c) errors.content = c;
  const n = lengthError(String(input.nickname || ''), LIMITS.nickname, '닉네임');
  if (n) errors.nickname = n;
  return errors;
}

/** 베스트 사례 검증 */
export function validateShowcaseInput(input) {
  const errors = {};
  const t = lengthError(String(input.title || ''), LIMITS.showcaseTitle, '제목');
  if (t) errors.title = t;
  const s = lengthError(String(input.summary || ''), LIMITS.showcaseSummary, '소개 글');
  if (s) errors.summary = s;
  const r = lengthError(String(input.region || ''), LIMITS.region, '지역');
  if (r) errors.region = r;
  if (!CATEGORY_MAP[input.category]) errors.category = '작업 분류를 선택해 주세요.';
  if ((input.photos || []).length > LIMITS.maxPhotos) errors.photos = '사진은 최대 3장입니다.';
  return errors;
}

/** 두 날짜(YYYY-MM-DD) 사이 일수 */
export function daysBetween(from, to) {
  const a = new Date(`${from}T00:00:00`);
  const b = new Date(`${to}T00:00:00`);
  return Math.round((b - a) / 86_400_000);
}
