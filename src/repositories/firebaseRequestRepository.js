/**
 * Firestore 기반 의뢰 저장소.
 *
 * 데이터 모델
 *  requests/{id}                 공개 게시물 (썸네일 1장 포함, 목록 조회용)
 *  requests/{id}/photos/{0..2}   원본 사진 (상세 화면에서만 조회 → 목록 트래픽 절감)
 *  requests/{id}/private/contact 연락처 (작성자 본인 + 콘솔에서만 열람)
 *  rateLimits/{uid}              도배 방지용 마지막 등록 시각
 *
 * 모든 생성/삭제는 writeBatch 로 묶어 원자적으로 처리한다.
 */
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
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

const REQUESTS = 'requests';

/** Firestore 문서 → 화면 모델 변환 (Timestamp → Date) */
function toModel(snap) {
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
    photoCount: d.photoCount,
    thumb: d.thumb,
    uid: d.uid,
    // serverTimestamp 가 아직 확정되지 않은 로컬 스냅샷은 null 일 수 있다.
    createdAt: d.createdAt?.toDate?.() ?? new Date(),
  };
}

/** Firebase 오류 코드를 사용자 친화적 메시지로 변환 */
function wrap(error, fallback) {
  const code = error?.code || '';
  if (code === 'permission-denied') {
    return new RepositoryError('요청이 거부되었습니다. 1분에 한 건만 등록할 수 있어요. 잠시 후 다시 시도해 주세요.', code);
  }
  if (code === 'unavailable') {
    return new RepositoryError('네트워크 연결을 확인해 주세요.', code);
  }
  if (code === 'failed-precondition') {
    return new RepositoryError('데이터베이스 인덱스를 준비 중입니다. 잠시 후 다시 시도해 주세요.', code);
  }
  return new RepositoryError(fallback, code || 'unknown');
}

let authReady = null;

export const firebaseRequestRepository = {
  mode: 'firebase',

  /** 익명 로그인 보장: 게시물 소유권(uid) 확인 용도. 개인정보는 수집하지 않는다. */
  ensureUser() {
    if (!authReady) {
      authReady = new Promise((resolve, reject) => {
        const unsubscribe = onAuthStateChanged(
          auth,
          async (user) => {
            unsubscribe();
            try {
              resolve(user ? user.uid : (await signInAnonymously(auth)).user.uid);
            } catch (e) {
              authReady = null; // 다음 호출에서 재시도 가능하도록 초기화
              reject(wrap(e, '익명 로그인에 실패했습니다. Firebase 콘솔에서 익명 인증을 활성화했는지 확인하세요.'));
            }
          },
          reject,
        );
      });
    }
    return authReady;
  },

  /** 커서 기반 페이지네이션: offset 방식과 달리 페이지당 O(pageSize) 문서만 읽는다. */
  async list({ category = 'all', cursor = null, pageSize = 12 } = {}) {
    try {
      const constraints = [];
      if (category !== 'all') constraints.push(where('category', '==', category));
      constraints.push(orderBy('createdAt', 'desc'));
      if (cursor) constraints.push(startAfter(cursor));
      constraints.push(limit(pageSize));

      const snap = await getDocs(query(collection(db, REQUESTS), ...constraints));
      return {
        items: snap.docs.map(toModel),
        cursor: snap.docs.length === pageSize ? snap.docs[snap.docs.length - 1] : null,
      };
    } catch (e) {
      throw wrap(e, '의뢰 목록을 불러오지 못했습니다.');
    }
  },

  async get(id) {
    try {
      const snap = await getDoc(doc(db, REQUESTS, id));
      return snap.exists() ? toModel(snap) : null;
    } catch (e) {
      throw wrap(e, '의뢰를 불러오지 못했습니다.');
    }
  },

  async getPhotos(id) {
    try {
      const snap = await getDocs(collection(db, REQUESTS, id, 'photos'));
      return snap.docs
        .sort((a, b) => Number(a.id) - Number(b.id))
        .map((d) => d.data().data);
    } catch (e) {
      throw wrap(e, '사진을 불러오지 못했습니다.');
    }
  },

  /**
   * @param {object} input  검증을 통과한 폼 값
   * @param {{full:string, thumb:string}[]} photos 압축 완료된 사진
   */
  async create(input, photos) {
    const uid = await this.ensureUser();
    const batch = writeBatch(db);
    const ref = doc(collection(db, REQUESTS));

    batch.set(ref, {
      title: input.title.trim(),
      category: input.category,
      region: input.region.trim(),
      description: input.description.trim(),
      nickname: input.nickname.trim(),
      preferredDate: input.preferredDate || '',
      status: 'open',
      photoCount: photos.length,
      thumb: photos[0]?.thumb ?? '',
      uid,
      createdAt: serverTimestamp(),
    });

    photos.forEach((p, i) => {
      batch.set(doc(db, REQUESTS, ref.id, 'photos', String(i)), { data: p.full });
    });

    batch.set(doc(db, REQUESTS, ref.id, 'private', 'contact'), {
      phone: normalizePhone(input.phone),
      consentAt: serverTimestamp(),
    });

    // 규칙에서 getAfter 로 확인하는 도배 방지 타임스탬프
    batch.set(doc(db, 'rateLimits', uid), { lastPostAt: serverTimestamp() });

    try {
      await batch.commit();
      return ref.id;
    } catch (e) {
      throw wrap(e, '의뢰 등록에 실패했습니다.');
    }
  },

  async updateStatus(id, status) {
    try {
      await updateDoc(doc(db, REQUESTS, id), { status });
    } catch (e) {
      throw wrap(e, '상태를 변경하지 못했습니다.');
    }
  },

  async remove(request) {
    const batch = writeBatch(db);
    for (let i = 0; i < request.photoCount; i += 1) {
      batch.delete(doc(db, REQUESTS, request.id, 'photos', String(i)));
    }
    batch.delete(doc(db, REQUESTS, request.id, 'private', 'contact'));
    batch.delete(doc(db, REQUESTS, request.id));
    try {
      await batch.commit();
    } catch (e) {
      throw wrap(e, '삭제하지 못했습니다.');
    }
  },
};
