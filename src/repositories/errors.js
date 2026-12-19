/** 저장소 계층 공통 오류. UI 는 message 만 신뢰하고 표시한다. */
export class RepositoryError extends Error {
  constructor(message, code = 'unknown') {
    super(message);
    this.name = 'RepositoryError';
    this.code = code;
  }
}
