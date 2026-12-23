import { useRef, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PdfError, readPdf } from '../lib/pdfReader.js';
import {
  CATEGORIES,
  CUSTOMER_TYPES,
  LIMITS,
  PHASES,
  URGENCIES,
  todayISO,
  validateRequestInput,
} from '../lib/validators.js';
import { CloseIcon, LockIcon } from './Icons.jsx';
import Modal from './Modal.jsx';
import PhotoPicker from './PhotoPicker.jsx';
import { SafetyNotice } from './SafetyNotice.jsx';
import { Field, ariaFor } from './common.jsx';

const INITIAL = {
  customerType: 'home',
  urgency: 'normal',
  nickname: '',
  category: '',
  title: '',
  region: '',
  preferredDate: '',
  description: '',
  phone: '',
  consent: false,
  photos: [],
  // 업체 전용
  companyName: '',
  phase: 'unknown',
  capacityKw: '',
  availableTime: '',
  drawing: null, // { name, size, dataUrl }
};

/** 버튼형 단일 선택 (라디오 그룹) */
function Choice({ name, options, value, onChange, variant }) {
  return (
    <div className={`choice${variant ? ` choice--${variant}` : ''}`} role="radiogroup" aria-label={name}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          className={`choice-item${value === o.id ? ' is-active' : ''} choice-item--${o.id}`}
          onClick={() => onChange(o.id)}
        >
          <strong>{o.label}</strong>
          {o.desc && <span>{o.desc}</span>}
        </button>
      ))}
    </div>
  );
}

/**
 * 의뢰 작성 폼.
 * - 가정: 꼭 필요한 항목만 (간단히)
 * - 업체: 상호·단상/3상·용량(kW)·작업 가능 시간·도면 PDF 추가
 * - 긴급: 폼보다 안전 안내를 먼저 보여준다
 * @param {{ category?: string, urgency?: string }} preset 서비스 타일·긴급 버튼에서 넘어온 초기값
 */
export default function RequestForm({ onClose, onCreated, preset = {} }) {
  const { repo } = useApp();
  const [form, setForm] = useState(() => ({ ...INITIAL, ...preset }));
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const pdfInput = useRef(null);

  const isBusiness = form.customerType === 'business';

  const update = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };
  const set = (key) => (e) => update(key, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
  const aria = (key) => ariaFor(errors, key);

  const handlePdf = async (file) => {
    if (!file) return;
    setPdfBusy(true);
    try {
      update('drawing', await readPdf(file));
    } catch (e) {
      setErrors((er) => ({ ...er, drawing: e instanceof PdfError ? e.message : '도면을 읽지 못했습니다.' }));
    } finally {
      setPdfBusy(false);
      if (pdfInput.current) pdfInput.current.value = '';
    }
  };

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
      // 가정 의뢰로 바꿨다면 입력해 두었던 업체 정보·도면은 보내지 않는다 (개인정보 최소 수집)
      const payload = isBusiness ? form : { ...form, companyName: '', drawing: null };
      const id = await repo.requests.create(payload, form.photos);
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
        <div className="field">
          <span className="label">고객 유형</span>
          <Choice name="고객 유형" options={CUSTOMER_TYPES} value={form.customerType} onChange={(v) => update('customerType', v)} />
        </div>

        <div className="field" id="urgency">
          <span className="label">긴급도</span>
          <Choice name="긴급도" options={URGENCIES} value={form.urgency} onChange={(v) => update('urgency', v)} variant="urgency" />
          {errors.urgency && <p className="field-error">{errors.urgency}</p>}
        </div>

        {form.urgency === 'emergency' && <SafetyNotice />}

        <div className="form-row">
          <Field id="nickname" label={isBusiness ? '담당자 닉네임' : '닉네임'} error={errors.nickname}>
            <input
              id="nickname"
              value={form.nickname}
              onChange={set('nickname')}
              maxLength={LIMITS.nickname[1]}
              placeholder={isBusiness ? '예) ○○정밀 시설팀' : '실명 대신 닉네임'}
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
            placeholder={isBusiness ? '예) 가공 라인 증설에 따른 분전반 증설' : '예) 거실 차단기가 자꾸 내려가요'}
            {...aria('title')}
          />
        </Field>

        <div className="form-row">
          <Field id="region" label="지역" error={errors.region} hint="동 단위까지만 공개돼요.">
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

        {isBusiness && (
          <fieldset className="biz-box">
            <legend>업체 정보</legend>
            <div className="form-row">
              <Field id="phase" label="전원 방식" error={errors.phase}>
                <select id="phase" value={form.phase} onChange={set('phase')} {...aria('phase')}>
                  {PHASES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="capacityKw" label="필요 용량 (kW, 선택)" error={errors.capacityKw}>
                <input
                  id="capacityKw"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={LIMITS.maxCapacityKw}
                  step="0.1"
                  value={form.capacityKw}
                  onChange={set('capacityKw')}
                  placeholder="예) 75"
                  {...aria('capacityKw')}
                />
              </Field>
            </div>
            <Field id="availableTime" label="작업 가능 시간 (선택)" error={errors.availableTime}>
              <input
                id="availableTime"
                value={form.availableTime}
                onChange={set('availableTime')}
                maxLength={LIMITS.availableTime[1]}
                placeholder="예) 평일 18시 이후, 주말 가능"
                {...aria('availableTime')}
              />
            </Field>
            <div className="field" id="drawing">
              <span className="label">도면 PDF (선택, 600KB 이하 · 비공개)</span>
              {form.drawing ? (
                <div className="file-chip">
                  📄 {form.drawing.name} <span className="muted">({Math.round(form.drawing.size / 1024)}KB)</span>
                  <button type="button" className="icon-btn" aria-label="도면 삭제" onClick={() => update('drawing', null)}>
                    <CloseIcon width={14} height={14} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={pdfBusy || submitting}
                  onClick={() => pdfInput.current?.click()}
                >
                  {pdfBusy ? '읽는 중…' : '도면 PDF 첨부'}
                </button>
              )}
              <input
                ref={pdfInput}
                type="file"
                accept="application/pdf,.pdf"
                hidden
                onChange={(e) => handlePdf(e.target.files?.[0])}
              />
              {errors.drawing && <p className="field-error">{errors.drawing}</p>}
            </div>
          </fieldset>
        )}

        <Field id="description" label="증상 및 요청 내용" error={errors.description}>
          <textarea
            id="description"
            rows={isBusiness ? 5 : 4}
            value={form.description}
            onChange={set('description')}
            maxLength={LIMITS.description[1]}
            placeholder={
              isBusiness
                ? '작업 범위, 설비 대수, 현장 상황을 적어 주세요. 도면이 있으면 위에 첨부해 주세요.'
                : '언제부터, 어떤 증상이 있는지 적어 주실수록 정확한 안내가 가능해요.'
            }
            {...aria('description')}
          />
          <span className="counter">
            {form.description.length}/{LIMITS.description[1]}
          </span>
        </Field>

        <div className="field">
          <span className="label">사진 (최대 3장)</span>
          <PhotoPicker photos={form.photos} onChange={(photos) => update('photos', photos)} disabled={submitting} />
        </div>

        <div className="private-box">
          <p className="private-title">
            <LockIcon width={15} height={15} /> 비공개 정보
          </p>
          {isBusiness && (
            <Field id="companyName" label="상호" error={errors.companyName} hint="게시판에는 공개되지 않아요.">
              <input
                id="companyName"
                value={form.companyName}
                onChange={set('companyName')}
                maxLength={LIMITS.companyName[1]}
                placeholder="예) ○○정밀"
                autoComplete="organization"
                {...aria('companyName')}
              />
            </Field>
          )}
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
              수집 항목: 휴대전화 번호{isBusiness ? ', 상호, 도면(첨부 시)' : ''} · 목적: 작업 상담 연락 · 보유 기간: 의뢰 삭제 시 즉시 파기
            </span>
          </label>
          {errors.consent && <p className="field-error">{errors.consent}</p>}
        </div>

        {submitError && (
          <div className="notice notice--error" role="alert">
            {submitError}
          </div>
        )}

        <button
          type="submit"
          className={`btn btn-block btn-lg ${form.urgency === 'emergency' ? 'btn-sos' : 'btn-primary'}`}
          disabled={submitting || pdfBusy}
        >
          {submitting ? <span className="spinner spinner--light" /> : form.urgency === 'emergency' ? '긴급 의뢰 등록하기' : '의뢰 등록하기'}
        </button>
      </form>
    </Modal>
  );
}
