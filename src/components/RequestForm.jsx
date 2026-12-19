import { useState } from 'react';
import { CATEGORIES, LIMITS, todayISO, validateRequestInput } from '../lib/validators.js';
import { LockIcon } from './Icons.jsx';
import Modal from './Modal.jsx';
import PhotoPicker from './PhotoPicker.jsx';

const INITIAL = {
  nickname: '',
  category: '',
  title: '',
  region: '',
  preferredDate: '',
  description: '',
  phone: '',
  consent: false,
  photos: [],
};

/** 공통 입력 필드 래퍼: 라벨·오류 메시지·aria 연결 */
function Field({ id, label, error, hint, children }) {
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

export default function RequestForm({ repo, onClose, onCreated }) {
  const [form, setForm] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const aria = (key) => ({
    'aria-invalid': Boolean(errors[key]),
    'aria-describedby': errors[key] ? `${key}-error` : undefined,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return; // 중복 제출 방지
    const found = validateRequestInput(form);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(Object.keys(found)[0])?.focus();
      return;
    }
    setSubmitting(true);
    setSubmitError('');
    try {
      const id = await repo.create(form, form.photos);
      onCreated(id);
    } catch (err) {
      setSubmitError(err.message || '등록에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title="작업 의뢰하기" onClose={submitting ? () => {} : onClose}>
      <form className="form" onSubmit={handleSubmit} noValidate>
        <div className="form-row">
          <Field id="nickname" label="닉네임" error={errors.nickname}>
            <input
              id="nickname"
              value={form.nickname}
              onChange={set('nickname')}
              maxLength={LIMITS.nickname[1]}
              placeholder="실명 대신 닉네임"
              autoComplete="nickname"
              {...aria('nickname')}
            />
          </Field>
          <Field id="category" label="작업 분류" error={errors.category}>
            <select id="category" value={form.category} onChange={set('category')} {...aria('category')}>
              <option value="">선택하세요</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field id="title" label="제목" error={errors.title}>
          <input
            id="title"
            value={form.title}
            onChange={set('title')}
            maxLength={LIMITS.title[1]}
            placeholder="예) 거실 차단기가 자꾸 내려가요"
            {...aria('title')}
          />
        </Field>

        <div className="form-row">
          <Field id="region" label="지역" error={errors.region} hint="동 단위까지만 적어 주세요.">
            <input
              id="region"
              value={form.region}
              onChange={set('region')}
              maxLength={LIMITS.region[1]}
              placeholder="예) 대구 북구 ○○동"
              {...aria('region')}
            />
          </Field>
          <Field id="preferredDate" label="희망 날짜 (선택)" error={errors.preferredDate}>
            <input
              id="preferredDate"
              type="date"
              min={todayISO()}
              value={form.preferredDate}
              onChange={set('preferredDate')}
              {...aria('preferredDate')}
            />
          </Field>
        </div>

        <Field id="description" label="증상 및 요청 내용" error={errors.description}>
          <textarea
            id="description"
            rows={5}
            value={form.description}
            onChange={set('description')}
            maxLength={LIMITS.description[1]}
            placeholder="언제부터, 어떤 증상이 있는지 자세히 적어 주실수록 정확한 안내가 가능해요."
            {...aria('description')}
          />
          <span className="counter">
            {form.description.length}/{LIMITS.description[1]}
          </span>
        </Field>

        <div className="field">
          <span className="label">사진 (최대 3장)</span>
          <PhotoPicker
            photos={form.photos}
            onChange={(photos) => setForm((f) => ({ ...f, photos }))}
            disabled={submitting}
          />
        </div>

        <div className="private-box">
          <p className="private-title">
            <LockIcon width={15} height={15} /> 비공개 정보
          </p>
          <Field id="phone" label="연락처" error={errors.phone} hint="게시판에 공개되지 않으며, 업체 확인용으로만 쓰여요.">
            <input
              id="phone"
              type="tel"
              inputMode="numeric"
              value={form.phone}
              onChange={set('phone')}
              placeholder="010-0000-0000"
              autoComplete="tel"
              maxLength={13}
              {...aria('phone')}
            />
          </Field>
          <label className={`consent${errors.consent ? ' consent--invalid' : ''}`}>
            <input id="consent" type="checkbox" checked={form.consent} onChange={set('consent')} />
            <span>
              <strong>[필수] 개인정보 수집·이용 동의</strong>
              <br />
              수집 항목: 휴대전화 번호 · 목적: 작업 상담 연락 · 보유 기간: 의뢰 삭제 시 즉시 파기
            </span>
          </label>
          {errors.consent && <p className="field-error">{errors.consent}</p>}
        </div>

        {submitError && (
          <div className="notice notice--error" role="alert">
            {submitError}
          </div>
        )}

        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
          {submitting ? <span className="spinner spinner--light" /> : '의뢰 등록하기'}
        </button>
      </form>
    </Modal>
  );
}
