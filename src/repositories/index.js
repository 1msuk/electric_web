/**
 * 저장소 팩토리 (Repository 패턴).
 * UI 는 { auth, requests, reviews, schedules, showcases } 인터페이스만 알고,
 * 구현체(Firebase / 데모)는 환경 변수 유무로 결정된다.
 * Firebase 구현체는 동적 import 로 불러와 데모 모드에서는 SDK 를 내려받지 않는다.
 */
import { isFirebaseConfigured } from '../config/env.js';
import { localRepository } from './localRepository.js';

let repoPromise = null;

export function getRepository() {
  if (!repoPromise) {
    repoPromise = isFirebaseConfigured
      ? import('./firebaseRepository.js').then((m) => m.firebaseRepository)
      : Promise.resolve(localRepository);
  }
  return repoPromise;
}

export { RepositoryError } from './errors.js';
