/**
 * localStorage 기반 데모 저장소.
 * Firebase 설정이 없을 때(예: Secrets 등록 전 첫 배포) 화면을 체험할 수 있도록
 * firebaseRequestRepository 와 동일한 인터페이스를 구현한다.
 *
 * 개인정보 최소화: 데모 모드에서는 연락처를 저장하지 않고 즉시 폐기한다.
 */
import { RepositoryError } from './errors.js';

const DATA_KEY = 'wonseok.demo.requests.v1';
const UID_KEY = 'wonseok.demo.uid';
const RATE_LIMIT_MS = 60_000;

function readAll() {
  try {
    const parsed = JSON.parse(localStorage.getItem(DATA_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return []; // 손상된 데이터는 무시하고 빈 목록으로 시작
  }
}

function writeAll(list) {
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(list));
  } catch (e) {
    if (e?.name === 'QuotaExceededError') {
      throw new RepositoryError('데모 저장 공간(브라우저 약 5MB)이 가득 찼습니다. 기존 의뢰를 삭제해 주세요.', 'quota');
    }
    throw new RepositoryError('브라우저 저장소에 기록하지 못했습니다.');
  }
}

const hydrate = (r) => ({ ...r, createdAt: new Date(r.createdAt), photos: undefined });

export const localRequestRepository = {
  mode: 'demo',

  async ensureUser() {
    let uid = localStorage.getItem(UID_KEY);
    if (!uid) {
      uid = crypto.randomUUID?.() ?? String(Date.now());
      localStorage.setItem(UID_KEY, uid);
    }
    return uid;
  },

  async list({ category = 'all', cursor = null, pageSize = 12 } = {}) {
    const all = readAll()
      .filter((r) => category === 'all' || r.category === category)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const start = cursor ?? 0;
    const page = all.slice(start, start + pageSize);
    return {
      items: page.map(hydrate),
      cursor: start + pageSize < all.length ? start + pageSize : null,
    };
  },

  async get(id) {
    const found = readAll().find((r) => r.id === id);
    return found ? hydrate(found) : null;
  },

  async getPhotos(id) {
    return readAll().find((r) => r.id === id)?.photos ?? [];
  },

  async create(input, photos) {
    const uid = await this.ensureUser();
    const all = readAll();

    // Firestore 규칙과 동일한 60초 도배 방지 정책을 흉내 낸다.
    const last = all.filter((r) => r.uid === uid).map((r) => Date.parse(r.createdAt)).sort().pop();
    if (last && Date.now() - last < RATE_LIMIT_MS) {
      throw new RepositoryError('1분에 한 건만 등록할 수 있어요. 잠시 후 다시 시도해 주세요.', 'rate-limit');
    }

    const id = crypto.randomUUID?.() ?? String(Date.now());
    all.push({
      id,
      title: input.title.trim(),
      category: input.category,
      region: input.region.trim(),
      description: input.description.trim(),
      nickname: input.nickname.trim(),
      preferredDate: input.preferredDate || '',
      status: 'open',
      photoCount: photos.length,
      thumb: photos[0]?.thumb ?? '',
      photos: photos.map((p) => p.full),
      uid,
      createdAt: new Date().toISOString(),
    });
    writeAll(all);
    return id;
  },

  async updateStatus(id, status) {
    const uid = await this.ensureUser();
    const all = readAll();
    const target = all.find((r) => r.id === id);
    if (!target || target.uid !== uid) throw new RepositoryError('권한이 없습니다.', 'permission-denied');
    target.status = status;
    writeAll(all);
  },

  async remove(request) {
    const uid = await this.ensureUser();
    const all = readAll();
    if (!all.some((r) => r.id === request.id && r.uid === uid)) {
      throw new RepositoryError('권한이 없습니다.', 'permission-denied');
    }
    writeAll(all.filter((r) => r.id !== request.id));
  },
};
