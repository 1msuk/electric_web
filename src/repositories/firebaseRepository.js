/**
 * Firestore 기반 저장소 (v2: 관리자 기능 포함).
 *
 * 데이터 모델
 *  requests/{id}                   공개 의뢰 (썸네일 포함)
 *  requests/{id}/photos/{0..2}     의뢰 원본 사진
 *  requests/{id}/private/contact   연락처·상호 (작성자 + 관리자만)
 *  requests/{id}/private/drawing   업체 도면 PDF (작성자 + 관리자만)
 *  settings/business               이용 안내 (출장비·A/S·영업시간·FAQ)
 *  reviews/{requestId}             후기 (의뢰당 1건, 문서 ID = 의뢰 ID)
 *  schedules/{id}                  관리자 진행 일정
 *  showcases/{id}                  베스트 사례 (+ photos 하위 컬렉션)
 *  admins/{uid}                    관리자 목록 (콘솔에서만 생성)
 *  rateLimits/{uid}                도배 방지
 */
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { firebaseConfig } from '../config/env.js';
import { normalizePhone } from '../lib/validators.js';
import { RepositoryError } from './errors.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const toDate = (ts) => ts?.toDate?.() ?? null;

/** Firebase 오류 코드 → 사용자 메시지 */
function wrap(error, fallback) {
  const code = error?.code || '';
  const messages = {
    'permission-denied': '권한이 없거나 요청이 제한되었습니다. (의뢰 등록은 1분에 1건)',
    unavailable: '네트워크 연결을 확인해 주세요.',
    'failed-precondition': '데이터베이스 인덱스를 준비 중입니다. 잠시 후 다시 시도해 주세요.',
    'auth/invalid-credential': '이메일 또는 비밀번호가 올바르지 않습니다.',
    'auth/too-many-requests': '로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.',
    'auth/operation-not-allowed': 'Firebase 콘솔에서 해당 로그인 방식을 활성화해 주세요.',
  };
  return new RepositoryError(messages[code] || fallback, code || 'unknown');
}

async function run(fn, fallback) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof RepositoryError) throw e;
    throw wrap(e, fallback);
  }
}

/** 하위 photos 컬렉션을 순서대로 읽는다. */
async function readPhotos(parent, id) {
  const snap = await getDocs(collection(db, parent, id, 'photos'));
  return snap.docs.sort((a, b) => Number(a.id) - Number(b.id)).map((d) => d.data().data);
}

const requestModel = (snap) => {
  const d = snap.data();
  return {
    id: snap.id,
    title: d.title,
    category: d.category,
    region: d.region,
    description: d.description,
    nickname: d.nickname,
    preferredDate: d.preferredDate,
    status: d.status,
    completedAt: toDate(d.completedAt),
    photoCount: d.photoCount,
    thumb: d.thumb,
    uid: d.uid,
    sample: d.sample === true,
    // v3 필드: 이전 문서에는 없으므로 기본값으로 보정 (하위 호환)
    customerType: d.customerType ?? 'home',
    urgency: d.urgency ?? 'normal',
    business: d.business ?? null,
    visitDate: d.visitDate ?? '',
    statusUpdatedAt: toDate(d.statusUpdatedAt) ?? toDate(d.createdAt) ?? new Date(),
    createdAt: toDate(d.createdAt) ?? new Date(),
  };
};

/** 상태 변경 공통 패치: 규칙이 요구하는 statusUpdatedAt·visitDate·completedAt 을 항상 함께 기록 */
const statusPatch = (status, visitDate = '') => ({
  status,
  visitDate: status === 'visit' ? visitDate : visitDate || '',
  completedAt: status === 'done' ? serverTimestamp() : null,
  statusUpdatedAt: serverTimestamp(),
});

/** 공개 문서에 들어갈 업체 정보 (상호는 비공개 문서로 분리) */
const businessPayload = (input) =>
  input.customerType === 'business'
    ? {
        phase: input.phase,
        capacityKw: input.capacityKw === '' || input.capacityKw == null ? null : Number(input.capacityKw),
        availableTime: (input.availableTime || '').trim(),
        hasDrawing: Boolean(input.drawing),
      }
    : null;

const scheduleModel = (snap) => ({ id: snap.id, ...snap.data(), createdAt: toDate(snap.data().createdAt) });
const reviewModel = (snap) => ({ id: snap.id, ...snap.data(), createdAt: toDate(snap.data().createdAt) ?? new Date() });
const showcaseModel = (snap) => ({ id: snap.id, ...snap.data(), createdAt: toDate(snap.data().createdAt) ?? new Date() });

// ───────────────────────── 인증 ─────────────────────────
const authApi = {
  /**
   * 세션 구독. 로그인 사용자가 없으면 자동으로 익명 로그인한다.
   * 관리자 여부는 admins/{uid} 문서 존재로 판단 (규칙이 본인 문서 읽기만 허용).
   */
  subscribe(callback) {
    return onAuthStateChanged(auth, async (user) => {
      if (!user) {
        try {
          await signInAnonymously(auth); // 완료되면 리스너가 다시 호출됨
        } catch (e) {
          callback({ uid: null, isAdmin: false, email: null, error: wrap(e, '익명 로그인에 실패했습니다.').message });
        }
        return;
      }
      let isAdmin = false;
      if (!user.isAnonymous) {
        try {
          isAdmin = (await getDoc(doc(db, 'admins', user.uid))).exists();
        } catch {
          isAdmin = false;
        }
      }
      callback({ uid: user.uid, isAdmin, email: user.email, error: null });
    });
  },

  signInAdmin: (email, password) =>
    run(async () => {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const ok = (await getDoc(doc(db, 'admins', cred.user.uid))).exists();
      if (!ok) {
        await signOut(auth);
        throw new RepositoryError('관리자로 등록되지 않은 계정입니다.', 'not-admin');
      }
    }, '로그인에 실패했습니다.'),

  signOutAdmin: () => run(() => signOut(auth), '로그아웃에 실패했습니다.'),
};

// ───────────────────────── 의뢰 ─────────────────────────
const requestsApi = {
  /** 커서 페이지네이션: 페이지당 O(pageSize) 문서만 읽는다. */
  list: ({ category = 'all', status = 'all', cursor = null, pageSize = 12 } = {}) =>
    run(async () => {
      const c = [];
      if (category !== 'all') c.push(where('category', '==', category));
      if (status !== 'all') c.push(where('status', '==', status));
      c.push(orderBy('createdAt', 'desc'));
      if (cursor) c.push(startAfter(cursor));
      c.push(limit(pageSize));
      const snap = await getDocs(query(collection(db, 'requests'), ...c));
      return {
        items: snap.docs.map(requestModel),
        cursor: snap.docs.length === pageSize ? snap.docs[snap.docs.length - 1] : null,
      };
    }, '의뢰 목록을 불러오지 못했습니다.'),

  get: (id) =>
    run(async () => {
      const snap = await getDoc(doc(db, 'requests', id));
      return snap.exists() ? requestModel(snap) : null;
    }, '의뢰를 불러오지 못했습니다.'),

  getPhotos: (id) => run(() => readPhotos('requests', id), '사진을 불러오지 못했습니다.'),

  /** 집계 쿼리: 문서를 내려받지 않고 개수만 조회 (1,000건당 읽기 1회 과금) */
  countDone: () =>
    run(async () => {
      const snap = await getCountFromServer(query(collection(db, 'requests'), where('status', '==', 'done')));
      return snap.data().count;
    }, '통계를 불러오지 못했습니다.'),

  /** 작성자 본인 또는 관리자만 성공 (규칙에서 검사) */
  getContact: (id) =>
    run(async () => {
      const snap = await getDoc(doc(db, 'requests', id, 'private', 'contact'));
      return snap.exists()
        ? { phone: snap.data().phone ?? '', companyName: snap.data().companyName ?? '' }
        : { phone: '', companyName: '' };
    }, '연락처를 불러오지 못했습니다.'),

  /** 업체 도면 PDF (작성자 또는 관리자) */
  getDrawing: (id) =>
    run(async () => {
      const snap = await getDoc(doc(db, 'requests', id, 'private', 'drawing'));
      return snap.exists() ? snap.data() : null;
    }, '도면을 불러오지 못했습니다.'),

  /**
   * 실시간 구독: 내가 올린 의뢰 (상태 변경 알림용).
   * uid 동등 조건만 쓰므로 단일 필드 자동 색인으로 충분하다 (정렬은 클라이언트).
   */
  subscribeMine: (uid, onChange, onError) =>
    onSnapshot(
      query(collection(db, 'requests'), where('uid', '==', uid), limit(30)),
      (snap) => onChange(snap.docs.map(requestModel).sort((a, b) => b.createdAt - a.createdAt)),
      (e) => onError?.(wrap(e, '내 의뢰를 불러오지 못했습니다.')),
    ),

  /** 실시간 구독: 접수 상태 의뢰 (관리자 신규 의뢰 알림용, status+createdAt 복합 색인 사용) */
  subscribeOpen: (onChange, onError) =>
    onSnapshot(
      query(collection(db, 'requests'), where('status', '==', 'open'), orderBy('createdAt', 'desc'), limit(30)),
      (snap) => onChange(snap.docs.map(requestModel)),
      (e) => onError?.(wrap(e, '신규 의뢰를 불러오지 못했습니다.')),
    ),

  create: (input, photos) =>
    run(async () => {
      const uid = auth.currentUser?.uid;
      if (!uid) throw new RepositoryError('세션을 준비 중입니다. 잠시 후 다시 시도해 주세요.');
      const batch = writeBatch(db);
      const ref = doc(collection(db, 'requests'));
      batch.set(ref, {
        title: input.title.trim(),
        category: input.category,
        region: input.region.trim(),
        description: input.description.trim(),
        nickname: input.nickname.trim(),
        preferredDate: input.preferredDate || '',
        status: 'open',
        completedAt: null,
        photoCount: photos.length,
        thumb: photos[0]?.thumb ?? '',
        uid,
        createdAt: serverTimestamp(),
        sample: false,
        customerType: input.customerType,
        urgency: input.urgency,
        business: businessPayload(input),
        statusUpdatedAt: serverTimestamp(),
        visitDate: '',
      });
      photos.forEach((p, i) => batch.set(doc(db, 'requests', ref.id, 'photos', String(i)), { data: p.full }));
      batch.set(doc(db, 'requests', ref.id, 'private', 'contact'), {
        phone: normalizePhone(input.phone),
        consentAt: serverTimestamp(),
        ...(input.customerType === 'business' ? { companyName: input.companyName.trim() } : {}),
      });
      if (input.customerType === 'business' && input.drawing) {
        batch.set(doc(db, 'requests', ref.id, 'private', 'drawing'), {
          name: input.drawing.name,
          data: input.drawing.dataUrl,
        });
      }
      batch.set(doc(db, 'rateLimits', uid), { lastPostAt: serverTimestamp() });
      await batch.commit();
      return ref.id;
    }, '의뢰 등록에 실패했습니다.'),

  /**
   * 관리자 전용: 예시 의뢰 1건 등록 (sample: true, 상태·등록 시각 지정).
   * 연락처는 만들지 않는다. 규칙의 "관리자 예시 경로"만 통과한다.
   */
  createSample: (input, photos, { createdAt, completedAt }) =>
    run(async () => {
      const uid = auth.currentUser?.uid;
      const batch = writeBatch(db);
      const ref = doc(collection(db, 'requests'));
      batch.set(ref, {
        title: input.title,
        category: input.category,
        region: input.region,
        description: input.description,
        nickname: input.nickname,
        preferredDate: input.preferredDate || '',
        status: input.status,
        completedAt: completedAt ? Timestamp.fromDate(completedAt) : null,
        photoCount: photos.length,
        thumb: photos[0]?.thumb ?? '',
        uid,
        createdAt: Timestamp.fromDate(createdAt),
        sample: true,
        customerType: input.customerType ?? 'home',
        urgency: input.urgency ?? 'normal',
        business: input.business ?? null,
        statusUpdatedAt: Timestamp.fromDate(completedAt ?? createdAt),
        visitDate: input.visitDate ?? '',
      });
      photos.forEach((p, i) => batch.set(doc(db, 'requests', ref.id, 'photos', String(i)), { data: p.full }));
      await batch.commit();
      return ref.id;
    }, '예시 의뢰를 등록하지 못했습니다.'),

  /** 관리자 전용: 예시 의뢰 목록 (삭제용) */
  listSamples: () =>
    run(async () => {
      const snap = await getDocs(query(collection(db, 'requests'), where('sample', '==', true)));
      return snap.docs.map(requestModel);
    }, '예시 의뢰를 불러오지 못했습니다.'),

  /** 관리자 전용: 6단계 상태 변경. 방문 예정이면 방문일도 함께 기록 */
  setStatus: (id, status, { visitDate = '' } = {}) =>
    run(
      () => updateDoc(doc(db, 'requests', id), statusPatch(status, visitDate)),
      '상태를 변경하지 못했습니다.',
    ),

  /** 의뢰 + 사진 + 연락처 + 후기를 원자적으로 삭제 (작성자 또는 관리자) */
  remove: (request) =>
    run(async () => {
      const batch = writeBatch(db);
      for (let i = 0; i < request.photoCount; i += 1) {
        batch.delete(doc(db, 'requests', request.id, 'photos', String(i)));
      }
      batch.delete(doc(db, 'requests', request.id, 'private', 'contact'));
      batch.delete(doc(db, 'requests', request.id, 'private', 'drawing')); // 없으면 무시됨
      const review = await getDoc(doc(db, 'reviews', request.id));
      if (review.exists()) batch.delete(review.ref);
      batch.delete(doc(db, 'requests', request.id));
      await batch.commit();
    }, '삭제하지 못했습니다.'),
};

// ───────────────────────── 후기 ─────────────────────────
const reviewsApi = {
  get: (requestId) =>
    run(async () => {
      const snap = await getDoc(doc(db, 'reviews', requestId));
      return snap.exists() ? reviewModel(snap) : null;
    }, '후기를 불러오지 못했습니다.'),

  list: ({ pageSize = 12 } = {}) =>
    run(async () => {
      const snap = await getDocs(query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(pageSize)));
      return snap.docs.map(reviewModel);
    }, '후기를 불러오지 못했습니다.'),

  create: (request, input) =>
    run(async () => {
      const uid = auth.currentUser?.uid;
      const batch = writeBatch(db);
      batch.set(doc(db, 'reviews', request.id), {
        requestId: request.id,
        rating: input.rating,
        content: input.content.trim(),
        nickname: input.nickname.trim(),
        uid,
        requestTitle: request.title,
        category: request.category,
        region: request.region,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    }, '후기를 등록하지 못했습니다. 이미 작성했거나 권한이 없습니다.'),

  remove: (requestId) =>
    run(async () => {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'reviews', requestId));
      await batch.commit();
    }, '후기를 삭제하지 못했습니다.'),
};

// ───────────────────────── 일정 ─────────────────────────
const schedulePayload = (input) => ({
  title: input.title.trim(),
  region: input.region.trim(),
  startDate: input.startDate,
  endDate: input.endDate,
  note: (input.note || '').trim(),
  status: input.status || 'active',
  requestId: input.requestId || '',
  updatedAt: serverTimestamp(),
});

const schedulesApi = {
  /** 진행 중 일정은 종료 예정일이 빠른 순으로 */
  list: ({ status = 'active', pageSize = 20 } = {}) =>
    run(async () => {
      const c =
        status === 'all'
          ? [orderBy('createdAt', 'desc')]
          : [where('status', '==', status), orderBy('endDate', 'asc')];
      const snap = await getDocs(query(collection(db, 'schedules'), ...c, limit(pageSize)));
      return snap.docs.map(scheduleModel);
    }, '일정을 불러오지 못했습니다.'),

  /** 일정 등록 시 연결된 의뢰를 '진행 중'으로 함께 변경 (배치) */
  create: (input) =>
    run(async () => {
      const batch = writeBatch(db);
      const ref = doc(collection(db, 'schedules'));
      batch.set(ref, { ...schedulePayload(input), createdAt: serverTimestamp() });
      const linked = input.requestId ? await getDoc(doc(db, 'requests', input.requestId)) : null;
      if (linked?.exists() && linked.data().status !== 'done') {
        batch.update(linked.ref, statusPatch('progress', linked.data().visitDate ?? ''));
      }
      await batch.commit();
      return ref.id;
    }, '일정을 등록하지 못했습니다.'),

  /** 병합 업데이트: createdAt 은 건드리지 않아 규칙의 "생성 시각 불변" 조건을 만족 */
  update: (schedule, patch) =>
    run(
      () => updateDoc(doc(db, 'schedules', schedule.id), schedulePayload({ ...schedule, ...patch })),
      '일정을 수정하지 못했습니다.',
    ),

  /** 작업 종료: 일정 종료 + 연결된 의뢰를 해결 완료로 (원자적 처리) */
  finish: (schedule) =>
    run(async () => {
      const batch = writeBatch(db);
      batch.update(doc(db, 'schedules', schedule.id), schedulePayload({ ...schedule, status: 'finished' }));
      // 연결된 의뢰가 이미 삭제됐을 수 있으므로 존재할 때만 함께 갱신
      const linked = schedule.requestId ? await getDoc(doc(db, 'requests', schedule.requestId)) : null;
      if (linked?.exists()) {
        batch.update(linked.ref, statusPatch('done', linked.data().visitDate ?? ''));
      }
      await batch.commit();
    }, '작업 종료 처리에 실패했습니다.'),

  remove: (id) =>
    run(async () => {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'schedules', id));
      await batch.commit();
    }, '일정을 삭제하지 못했습니다.'),
};

// ───────────────────────── 베스트 사례 ─────────────────────────
const showcasesApi = {
  list: ({ pageSize = 10 } = {}) =>
    run(async () => {
      const snap = await getDocs(query(collection(db, 'showcases'), orderBy('createdAt', 'desc'), limit(pageSize)));
      return snap.docs.map(showcaseModel);
    }, '베스트 사례를 불러오지 못했습니다.'),

  getPhotos: (id) => run(() => readPhotos('showcases', id), '사진을 불러오지 못했습니다.'),

  create: (input, photos) =>
    run(async () => {
      const batch = writeBatch(db);
      const ref = doc(collection(db, 'showcases'));
      batch.set(ref, {
        title: input.title.trim(),
        summary: input.summary.trim(),
        category: input.category,
        region: input.region.trim(),
        photoCount: photos.length,
        thumb: (photos[input.beforeCount ?? 0] ?? photos[0])?.thumb ?? '', // 대표 이미지는 작업 후 사진
        requestId: input.requestId || '',
        beforeCount: input.beforeCount ?? 0,
        review: input.review
          ? { rating: input.review.rating, content: input.review.content, nickname: input.review.nickname }
          : null,
        createdAt: serverTimestamp(),
      });
      photos.forEach((p, i) => batch.set(doc(db, 'showcases', ref.id, 'photos', String(i)), { data: p.full }));
      await batch.commit();
      return ref.id;
    }, '베스트 사례를 등록하지 못했습니다.'),

  remove: (showcase) =>
    run(async () => {
      const batch = writeBatch(db);
      for (let i = 0; i < showcase.photoCount; i += 1) {
        batch.delete(doc(db, 'showcases', showcase.id, 'photos', String(i)));
      }
      batch.delete(doc(db, 'showcases', showcase.id));
      await batch.commit();
    }, '베스트 사례를 삭제하지 못했습니다.'),
};

// ───────────────────────── 이용 안내 설정 ─────────────────────────
const settingsApi = {
  get: () =>
    run(async () => {
      const snap = await getDoc(doc(db, 'settings', 'business'));
      return snap.exists() ? snap.data() : null;
    }, '이용 안내를 불러오지 못했습니다.'),

  save: (data) =>
    run(
      () => setDoc(doc(db, 'settings', 'business'), { ...data, updatedAt: serverTimestamp() }),
      '이용 안내를 저장하지 못했습니다.',
    ),
};

export const firebaseRepository = {
  mode: 'firebase',
  auth: authApi,
  requests: requestsApi,
  reviews: reviewsApi,
  schedules: schedulesApi,
  showcases: showcasesApi,
  settings: settingsApi,
};
