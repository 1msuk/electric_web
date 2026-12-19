/**
 * 저장소 팩토리 (Repository 패턴).
 * UI 는 구현체를 모른 채 동일한 인터페이스만 사용하므로,
 * 추후 Supabase/자체 API 로 교체해도 컴포넌트 수정이 필요 없다.
 *
 * Firebase 구현체는 동적 import 로 불러와 데모 모드에서는 SDK 를 다운로드하지 않는다.
 */
import { isFirebaseConfigured } from '../config/env.js';
import { localRequestRepository } from './localRequestRepository.js';

let repoPromise = null;

export function getRepository() {
  if (!repoPromise) {
    repoPromise = isFirebaseConfigured
      ? import('./firebaseRequestRepository.js').then((m) => m.firebaseRequestRepository)
      : Promise.resolve(localRequestRepository);
  }
  return repoPromise;
}

export { RepositoryError } from './errors.js';
