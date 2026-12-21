/**
 * localStorage 기반 데모 저장소 (firebaseRepository 와 동일 인터페이스).
 * Firebase 연결 전에도 고객/관리자 흐름 전체를 체험할 수 있게 한다.
 *
 * 주의: 브라우저 저장소이므로 보안 경계가 없다. 권한 검사는 실제 규칙과
 *       같은 정책을 흉내 낼 뿐이며, 실제 보호는 firestore.rules 가 담당한다.
 * 개인정보 최소화: 데모 모드에서는 연락처를 저장하지 않는다.
 */
import { RepositoryError } from './errors.js';

const KEYS = {
  requests: 'wonseok.demo.requests.v2',
  reviews: 'wonseok.demo.reviews.v1',
  schedules: 'wonseok.demo.schedules.v1',
  showcases: 'wonseok.demo.showcases.v1',
  uid: 'wonseok.demo.uid',
  admin: 'wonseok.demo.admin', // sessionStorage: 탭을 닫으면 관리자 세션 종료
};
const RATE_LIMIT_MS = 60_000;

const newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;

function read(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function write(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch (e) {
    if (e?.name === 'QuotaExceededError') {
      throw new RepositoryError('데모 저장 공간(약 5MB)이 가득 찼습니다. 기존 데이터를 삭제해 주세요.', 'quota');
    }
    throw new RepositoryError('브라우저 저장소에 기록하지 못했습니다.');
  }
}

const withDates = (r, ...fields) => {
  const out = { ...r };
  for (const f of fields) out[f] = r[f] ? new Date(r[f]) : null;
  return out;
};

// ───────── 세션 ─────────
const listeners = new Set();
function session() {
  let uid = localStorage.getItem(KEYS.uid);
  if (!uid) {
    uid = newId();
    localStorage.setItem(KEYS.uid, uid);
  }
  const isAdmin = sessionStorage.getItem(KEYS.admin) === '1';
  return { uid: isAdmin ? 'demo-admin' : uid, isAdmin, email: isAdmin ? 'demo@admin' : null, error: null };
}
const emit = () => listeners.forEach((cb) => cb(session()));
const current = () => session();
const requireAdmin = () => {
  if (!current().isAdmin) throw new RepositoryError('관리자만 할 수 있습니다.', 'permission-denied');
};

const authApi = {
  subscribe(cb) {
    listeners.add(cb);
    cb(session());
    return () => listeners.delete(cb);
  },
  /** 데모: 자격 증명 없이 관리자 체험 (실제 모드에서는 Firebase 이메일 로그인) */
  async signInAdmin() {
    sessionStorage.setItem(KEYS.admin, '1');
    emit();
  },
  async signOutAdmin() {
    sessionStorage.removeItem(KEYS.admin);
    emit();
  },
};

// ───────── 의뢰 ─────────
const hydrateRequest = (r) => ({ ...withDates(r, 'createdAt', 'completedAt'), photos: undefined });

const requestsApi = {
  async list({ category = 'all', status = 'all', cursor = null, pageSize = 12 } = {}) {
    const all = read(KEYS.requests)
      .filter((r) => (category === 'all' || r.category === category) && (status === 'all' || r.status === status))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const start = cursor ?? 0;
    return {
      items: all.slice(start, start + pageSize).map(hydrateRequest),
      cursor: start + pageSize < all.length ? start + pageSize : null,
    };
  },

  async get(id) {
    const r = read(KEYS.requests).find((x) => x.id === id);
    return r ? hydrateRequest(r) : null;
  },

  async getPhotos(id) {
    return read(KEYS.requests).find((r) => r.id === id)?.photos ?? [];
  },

  async countDone() {
    return read(KEYS.requests).filter((r) => r.status === 'done').length;
  },

  async getContact() {
    return ''; // 데모 모드는 연락처를 저장하지 않음
  },

  async create(input, photos) {
    const { uid } = current();
    const all = read(KEYS.requests);
    const last = all.filter((r) => r.uid === uid).map((r) => Date.parse(r.createdAt)).sort().pop();
    if (last && Date.now() - last < RATE_LIMIT_MS) {
      throw new RepositoryError('1분에 한 건만 등록할 수 있어요. 잠시 후 다시 시도해 주세요.', 'rate-limit');
    }
    const id = newId();
    all.push({
      id,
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
      photos: photos.map((p) => p.full),
      uid,
      createdAt: new Date().toISOString(),
      sample: false,
    });
    write(KEYS.requests, all);
    return id;
  },

  async createSample(input, photos, { createdAt, completedAt }) {
    requireAdmin();
    const all = read(KEYS.requests);
    const id = newId();
    all.push({
      id,
      ...input,
      preferredDate: input.preferredDate || '',
      completedAt: completedAt ? completedAt.toISOString() : null,
      photoCount: photos.length,
      thumb: photos[0]?.thumb ?? '',
      photos: photos.map((p) => p.full),
      uid: current().uid,
      createdAt: createdAt.toISOString(),
      sample: true,
    });
    write(KEYS.requests, all);
    return id;
  },

  async listSamples() {
    return read(KEYS.requests).filter((r) => r.sample).map(hydrateRequest);
  },

  async setStatus(id, status) {
    requireAdmin();
    const all = read(KEYS.requests);
    const t = all.find((r) => r.id === id);
    if (!t) throw new RepositoryError('의뢰를 찾을 수 없습니다.');
    t.status = status;
    t.completedAt = status === 'done' ? new Date().toISOString() : null;
    write(KEYS.requests, all);
  },

  async remove(request) {
    const s = current();
    const all = read(KEYS.requests);
    const t = all.find((r) => r.id === request.id);
    if (!t || (!s.isAdmin && t.uid !== s.uid)) throw new RepositoryError('권한이 없습니다.', 'permission-denied');
    write(KEYS.requests, all.filter((r) => r.id !== request.id));
    write(KEYS.reviews, read(KEYS.reviews).filter((r) => r.id !== request.id));
  },
};

// ───────── 후기 ─────────
const reviewsApi = {
  async get(requestId) {
    const r = read(KEYS.reviews).find((x) => x.id === requestId);
    return r ? withDates(r, 'createdAt') : null;
  },
  async list({ pageSize = 12 } = {}) {
    return read(KEYS.reviews)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, pageSize)
      .map((r) => withDates(r, 'createdAt'));
  },
  async create(request, input) {
    const { uid } = current();
    const req = read(KEYS.requests).find((r) => r.id === request.id);
    if (!req || req.uid !== uid || req.status !== 'done') {
      throw new RepositoryError('해결 완료된 본인 의뢰에만 후기를 쓸 수 있어요.', 'permission-denied');
    }
    const all = read(KEYS.reviews);
    if (all.some((r) => r.id === request.id)) throw new RepositoryError('이미 후기를 작성했어요.');
    all.push({
      id: request.id,
      requestId: request.id,
      rating: input.rating,
      content: input.content.trim(),
      nickname: input.nickname.trim(),
      uid,
      requestTitle: req.title,
      category: req.category,
      region: req.region,
      createdAt: new Date().toISOString(),
    });
    write(KEYS.reviews, all);
  },
  async remove(requestId) {
    const s = current();
    const all = read(KEYS.reviews);
    const t = all.find((r) => r.id === requestId);
    if (!t || (!s.isAdmin && t.uid !== s.uid)) throw new RepositoryError('권한이 없습니다.', 'permission-denied');
    write(KEYS.reviews, all.filter((r) => r.id !== requestId));
  },
};

// ───────── 일정 ─────────
const schedulesApi = {
  async list({ status = 'active', pageSize = 20 } = {}) {
    const all = read(KEYS.schedules);
    const list =
      status === 'all'
        ? all.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : all.filter((s) => s.status === status).sort((a, b) => a.endDate.localeCompare(b.endDate));
    return list.slice(0, pageSize).map((s) => withDates(s, 'createdAt'));
  },
  async create(input) {
    requireAdmin();
    const all = read(KEYS.schedules);
    const id = newId();
    all.push({
      id,
      title: input.title.trim(),
      region: input.region.trim(),
      startDate: input.startDate,
      endDate: input.endDate,
      note: (input.note || '').trim(),
      status: 'active',
      requestId: input.requestId || '',
      createdAt: new Date().toISOString(),
    });
    write(KEYS.schedules, all);
    if (input.requestId) {
      const reqs = read(KEYS.requests);
      const r = reqs.find((x) => x.id === input.requestId);
      if (r && r.status !== 'done') {
        r.status = 'progress';
        write(KEYS.requests, reqs);
      }
    }
    return id;
  },
  async update(schedule, patch) {
    requireAdmin();
    const all = read(KEYS.schedules);
    const t = all.find((s) => s.id === schedule.id);
    if (!t) throw new RepositoryError('일정을 찾을 수 없습니다.');
    Object.assign(t, patch);
    write(KEYS.schedules, all);
  },
  async finish(schedule) {
    await this.update(schedule, { status: 'finished' });
    if (schedule.requestId && (await requestsApi.get(schedule.requestId))) {
      await requestsApi.setStatus(schedule.requestId, 'done');
    }
  },
  async remove(id) {
    requireAdmin();
    write(KEYS.schedules, read(KEYS.schedules).filter((s) => s.id !== id));
  },
};

// ───────── 베스트 사례 ─────────
const showcasesApi = {
  async list({ pageSize = 10 } = {}) {
    return read(KEYS.showcases)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, pageSize)
      .map((s) => ({ ...withDates(s, 'createdAt'), photos: undefined }));
  },
  async getPhotos(id) {
    return read(KEYS.showcases).find((s) => s.id === id)?.photos ?? [];
  },
  async create(input, photos) {
    requireAdmin();
    const all = read(KEYS.showcases);
    const id = newId();
    all.push({
      id,
      title: input.title.trim(),
      summary: input.summary.trim(),
      category: input.category,
      region: input.region.trim(),
      photoCount: photos.length,
      thumb: photos[0]?.thumb ?? '',
      photos: photos.map((p) => p.full),
      requestId: input.requestId || '',
      review: input.review
        ? { rating: input.review.rating, content: input.review.content, nickname: input.review.nickname }
        : null,
      createdAt: new Date().toISOString(),
    });
    write(KEYS.showcases, all);
    return id;
  },
  async remove(showcase) {
    requireAdmin();
    write(KEYS.showcases, read(KEYS.showcases).filter((s) => s.id !== showcase.id));
  },
};

export const localRepository = {
  mode: 'demo',
  auth: authApi,
  requests: requestsApi,
  reviews: reviewsApi,
  schedules: schedulesApi,
  showcases: showcasesApi,
};
