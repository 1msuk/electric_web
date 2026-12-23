import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { CATEGORIES, LIMITS, validateShowcaseInput } from '../../lib/validators.js';
import Modal from '../Modal.jsx';
import PhotoPicker from '../PhotoPicker.jsx';
import { Field, StarRating, ariaFor } from '../common.jsx';

/**
 * 베스트 사례 등록 폼 (관리자).
 * 완료된 의뢰에서 열면 분류·지역·후기를 자동으로 가져온다.
 * 후기는 '스냅샷'으로 복사 저장 → 원본 후기가 삭제돼도 홍보 문구가 깨지지 않는다.
 */
export default function ShowcaseForm({ fromRequest, onClose }) {
  const { repo, notify, invalidate } = useApp();
  const [form, setForm] = useState({
    title: fromRequest?.title ?? '',
    summary: '',
    category: fromRequest?.category ?? '',
    region: fromRequest?.region ?? '',
    requestId: fromRequest?.id ?? '',
    before: [], // 작업 전 (최대 1장)
    after: [], // 작업 후 (최대 2장)
  });
  const [review, setReview] = useState(null);
  const [includeReview, setIncludeReview] = useState(true);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!fromRequest) return;
    repo.reviews.get(fromRequest.id).then(setReview).catch(() => setReview(null));
  }, [repo, fromRequest]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const photos = [...form.before, ...form.after];
    const found = validateShowcaseInput({ ...form, photos });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await repo.showcases.create(
        { ...form, beforeCount: form.before.length, review: includeReview ? review : null },
        photos,
      );
      notify('베스트 사례로 등록했어요. 홈 상단에 노출됩니다.');
      invalidate();
      onClose();
    } catch (err) {
      setErrors({ submit: err.message });
      setBusy(false);
    }
  };

  return (
    <Modal title="베스트 사례 등록" onClose={busy ? () => {} : onClose}>
      <form className="form" onSubmit={submit} noValidate>
        <Field id="sc-title" label="홍보 제목" error={errors.title}>
          <input
            id="sc-title"
            value={form.title}
            maxLength={LIMITS.showcaseTitle[1]}
            placeholder="예) 30년 된 분전반, 하루 만에 교체 완료"
            onChange={set('title')}
            {...ariaFor(errors, 'title')}
          />
        </Field>
        <div className="form-row">
          <Field id="sc-cat" label="작업 분류" error={errors.category}>
            <select id="sc-cat" value={form.category} onChange={set('category')} {...ariaFor(errors, 'category')}>
              <option value="">선택하세요</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field id="sc-region" label="지역" error={errors.region}>
            <input id="sc-region" value={form.region} maxLength={LIMITS.region[1]} onChange={set('region')} {...ariaFor(errors, 'region')} />
          </Field>
        </div>
        <Field id="sc-summary" label="작업 소개" error={errors.summary}>
          <textarea
            id="sc-summary"
            rows={5}
            maxLength={LIMITS.showcaseSummary[1]}
            value={form.summary}
            placeholder="어떤 문제를, 어떻게 해결했는지 적어 주세요. 고객에게 신뢰를 주는 핵심 문구가 됩니다."
            onChange={set('summary')}
            {...ariaFor(errors, 'summary')}
          />
        </Field>
        <div className="form-row">
          <div className="field">
            <span className="label">작업 전 사진 (1장)</span>
            <PhotoPicker max={1} photos={form.before} onChange={(before) => setForm((f) => ({ ...f, before }))} disabled={busy} />
          </div>
          <div className="field">
            <span className="label">작업 후 사진 (최대 2장)</span>
            <PhotoPicker max={2} photos={form.after} onChange={(after) => setForm((f) => ({ ...f, after }))} disabled={busy} />
          </div>
        </div>
        <p className="hint">전·후 사진을 모두 올리면 홈 화면에서 슬라이드로 비교할 수 있어요.</p>
        {review && (
          <label className="consent">
            <input type="checkbox" checked={includeReview} onChange={(e) => setIncludeReview(e.target.checked)} />
            <span>
              <strong>고객 후기 함께 게시</strong>
              <br />
              <StarRating value={review.rating} size={12} /> “{review.content}” - {review.nickname}
            </span>
          </label>
        )}
        {errors.submit && <div className="notice notice--error">{errors.submit}</div>}
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
          {busy ? <span className="spinner spinner--light" /> : '베스트 사례로 게시'}
        </button>
      </form>
    </Modal>
  );
}
