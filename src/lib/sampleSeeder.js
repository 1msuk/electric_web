/**
 * 예시 의뢰 일괄 등록/삭제 (관리자 대시보드에서 호출).
 *
 * - 사진은 public/samples/*.jpg 를 내려받아 실제 업로드와 같은 compressImage 파이프라인을 거친다.
 *   → 예시 데이터도 운영 데이터와 동일한 크기 제한·형식 규칙을 통과함을 보장
 * - 같은 이미지를 여러 의뢰가 쓰므로 압축 결과를 캐시해 중복 연산을 줄인다.
 * - 실패 시 이미 들어간 건은 유지하고 에러를 그대로 던진다 (재실행 전 "모두 삭제" 권장).
 */
import { compressImage } from './imageCompressor.js';
import { SAMPLE_REQUESTS } from './sampleRequests.js';
import { todayISO } from './validators.js';

const HOUR = 3_600_000;

async function loadPhoto(name, cache) {
  if (!cache.has(name)) {
    cache.set(
      name,
      (async () => {
        const res = await fetch(`${import.meta.env.BASE_URL}samples/${name}.jpg`);
        if (!res.ok) throw new Error(`예시 사진(${name})을 불러오지 못했습니다.`);
        const blob = await res.blob();
        return compressImage(new File([blob], `${name}.jpg`, { type: 'image/jpeg' }));
      })(),
    );
  }
  return cache.get(name);
}

const addDays = (iso, days) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

/** @param {(done:number,total:number)=>void} onProgress */
export async function seedSampleRequests(repo, onProgress = () => {}) {
  const cache = new Map();
  const now = Date.now();
  const total = SAMPLE_REQUESTS.length;
  for (let i = 0; i < total; i += 1) {
    const s = SAMPLE_REQUESTS[i];
    const photos = await Promise.all(s.photos.map((n) => loadPhoto(n, cache)));
    const createdAt = new Date(now - s.hoursAgo * HOUR);
    // 완료 건은 등록 후 대략 사흘 이내에 마무리된 것으로 둔다 (단, 현재 시각을 넘지 않게)
    const completedAt = s.status === 'done' ? new Date(Math.min(now, createdAt.getTime() + 60 * HOUR)) : null;
    await repo.requests.createSample(
      {
        title: s.title,
        category: s.category,
        region: s.region,
        description: s.description,
        nickname: s.nickname,
        status: s.status,
        preferredDate: s.preferredInDays ? addDays(todayISO(), s.preferredInDays) : '',
        customerType: s.business ? 'business' : 'home',
        urgency: s.urgency ?? 'normal',
        business: s.business ?? null,
        visitDate: s.status === 'visit' && s.visitInDays ? addDays(todayISO(), s.visitInDays) : '',
      },
      photos,
      { createdAt, completedAt },
    );
    onProgress(i + 1, total);
  }
}

/** 예시 의뢰만 골라 삭제 (실제 고객 의뢰는 건드리지 않음) */
export async function removeSampleRequests(repo, onProgress = () => {}) {
  const samples = await repo.requests.listSamples();
  for (let i = 0; i < samples.length; i += 1) {
    await repo.requests.remove(samples[i]);
    onProgress(i + 1, samples.length);
  }
  return samples.length;
}
