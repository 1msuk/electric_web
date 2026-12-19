import { useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { LIMITS, validateReviewInput } from '../lib/validators.js';
import { Field, StarRating, ariaFor } from './common.jsx';

/** 해결 완료된 본인 의뢰에 대한 후기 작성 폼 (상세 모달 내부) */
export default function ReviewForm({ request, onCreated }) {
  const { repo, notify, invalidate } = useApp();
  const [form, setForm] = useState({ rating: 5, content: '', nickname: request.nickname });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const found = validateReviewInput(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await repo.reviews.create(request, form);
      notify('후기를 남겨 주셔서 감사합니다!');
      invalidate();
      onCreated();
    } catch (err) {
      setErrors({ submit: err.message });
      setBusy(false);
    }
  };

  return (
    <form className="review-form" onSubmit={submit} noValidate>
      <p className="review-form-title">작업은 만족스러우셨나요?</p>
      <StarRating value={form.rating} onChange={(rating) => setForm((f) => ({ ...f, rating }))} size={28} />
      {errors.rating && <p className="field-error">{errors.rating}</p>}
      <Field id="review-content" label="후기" error={errors.content}>
        <textarea
          id="review-content"
          rows={3}
          maxLength={LIMITS.reviewContent[1]}
          value={form.content}
          placeholder="친절했던 점, 작업 결과 등을 자유롭게 남겨 주세요."
          onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
          {...ariaFor(errors, 'content')}
        />
      </Field>
      <Field id="review-nickname" label="닉네임" error={errors.nickname}>
        <input
          id="review-nickname"
          maxLength={LIMITS.nickname[1]}
          value={form.nickname}
          onChange={(e) => setForm((f) => ({ ...f, nickname: e.target.value }))}
          {...ariaFor(errors, 'nickname')}
        />
      </Field>
      {errors.submit && <div className="notice notice--error">{errors.submit}</div>}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? <span className="spinner spinner--light" /> : '후기 등록'}
      </button>
    </form>
  );
}
