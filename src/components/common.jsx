/**
 * 공용 프레젠테이션 컴포넌트: 상태 배지, 진행 단계 표시, 별점, 입력 필드 래퍼.
 */
import { STATUSES, STATUS_MAP } from '../lib/validators.js';

export const formatRelative = (date) => {
  if (!date) return '';
  const diff = (Date.now() - date.getTime()) / 1000;
  if (diff < 60) return '방금 전';
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}일 전`;
  return date.toLocaleDateString('ko-KR');
};

export const formatDate = (iso) => {
  if (!iso) return '';
  const [, m, d] = iso.split('-');
  return `${Number(m)}월 ${Number(d)}일`;
};

export function StatusBadge({ status }) {
  return <span className={`badge badge--${status}`}>{STATUS_MAP[status]?.label ?? '접수'}</span>;
}

/** 접수 → 진행 중 → 해결 완료 단계 표시 */
export function StatusStepper({ status }) {
  const current = STATUSES.findIndex((s) => s.id === status);
  return (
    <ol className="stepper" aria-label={`진행 상태: ${STATUS_MAP[status]?.label}`}>
      {STATUSES.map((s, i) => (
        <li
          key={s.id}
          className={`step${i <= current ? ' step--on' : ''}${i === current ? ' step--current' : ''}`}
        >
          <span className="step-dot" aria-hidden="true">
            {i < current || status === 'done' ? '✓' : i + 1}
          </span>
          <span className="step-label">{s.label}</span>
        </li>
      ))}
    </ol>
  );
}

/** 별점 표시 (readOnly) 또는 입력 (onChange 제공 시) */
export function StarRating({ value, onChange, size = 18 }) {
  const interactive = typeof onChange === 'function';
  return (
    <span
      className={`stars${interactive ? ' stars--input' : ''}`}
      role={interactive ? 'radiogroup' : 'img'}
      aria-label={interactive ? '별점 선택' : `별점 ${value}점`}
    >
      {[1, 2, 3, 4, 5].map((n) =>
        interactive ? (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n}점`}
            className={`star${n <= value ? ' star--on' : ''}`}
            style={{ fontSize: size }}
            onClick={() => onChange(n)}
          >
            ★
          </button>
        ) : (
          <span key={n} className={`star${n <= value ? ' star--on' : ''}`} style={{ fontSize: size }} aria-hidden="true">
            ★
          </span>
        ),
      )}
    </span>
  );
}

/** 라벨·힌트·오류 메시지를 묶는 입력 필드 래퍼 */
export function Field({ id, label, error, hint, children }) {
  return (
    <div className={`field${error ? ' field--invalid' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && !error && <p className="hint">{hint}</p>}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

/** 폼 입력 공통 aria 속성 */
export const ariaFor = (errors, key) => ({
  'aria-invalid': Boolean(errors[key]),
  'aria-describedby': errors[key] ? `${key}-error` : undefined,
});

/** 섹션 공통 헤더 */
export function SectionHead({ eyebrow, title, sub, action }) {
  return (
    <div className="section-head">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="section-title">{title}</h2>
        {sub && <p className="section-sub">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
