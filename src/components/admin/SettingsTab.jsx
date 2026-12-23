import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { DEFAULT_SETTINGS } from '../../lib/businessDefaults.js';
import { CloseIcon, PlusIcon } from '../Icons.jsx';
import { Field } from '../common.jsx';

const MAX_FAQ = 12;
// 보안 규칙(isStr 상한)과 같은 길이 제한
const LIMIT = { callFee: 60, callFeeNote: 200, warranty: 60, warrantyNote: 200, hours: 60, emergency: 100, phone: 20, q: 80, a: 400 };

const FIELDS = [
  { key: 'callFee', label: '출장비 기준', placeholder: '예) 대구·칠곡 3만 원' },
  { key: 'callFeeNote', label: '출장비 설명', placeholder: '예) 작업 진행 시 견적에 포함, 야간·휴일 별도', textarea: true },
  { key: 'warranty', label: 'A/S 보장', placeholder: '예) 시공 부위 1년 무상' },
  { key: 'warrantyNote', label: 'A/S 설명', placeholder: '예) 자재 하자는 제조사 보증 기간에 따름', textarea: true },
  { key: 'hours', label: '상담 시간', placeholder: '예) 평일 08:00 ~ 18:00' },
  { key: 'emergency', label: '긴급 대응 안내', placeholder: '예) 정전·누전 긴급 건은 야간에도 전화 주세요' },
  { key: 'phone', label: '상담 전화번호', placeholder: '예) 053-000-0000' },
];

/**
 * 관리자: 이용 안내(출장비·A/S·상담 시간·전화·FAQ) 편집.
 * 코드 수정이나 재배포 없이 실제 운영 정보를 바로 반영하기 위한 화면.
 */
export default function SettingsTab() {
  const { repo, settings, notify, invalidate } = useApp();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  // 저장된 값(없으면 기본값)으로 폼 초기화
  useEffect(() => {
    const base = settings.isDefault ? { ...DEFAULT_SETTINGS } : settings;
    setForm({
      ...Object.fromEntries(FIELDS.map((f) => [f.key, base[f.key] ?? ''])),
      faq: (base.faq ?? []).map((x) => ({ q: x.q, a: x.a })),
    });
  }, [settings]);

  if (!form) return null;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value.slice(0, LIMIT[key]) }));
  const setFaq = (i, key, value) =>
    setForm((f) => ({ ...f, faq: f.faq.map((x, j) => (j === i ? { ...x, [key]: value.slice(0, LIMIT[key]) } : x)) }));

  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    const faq = form.faq.map((x) => ({ q: x.q.trim(), a: x.a.trim() })).filter((x) => x.q && x.a);
    setBusy(true);
    try {
      await repo.settings.save({
        ...Object.fromEntries(FIELDS.map((f) => [f.key, form[f.key].trim()])),
        faq,
      });
      notify('이용 안내를 저장했어요. 홈 화면에 바로 반영돼요.');
      invalidate();
    } catch (err) {
      notify(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form settings-form" onSubmit={save} noValidate>
      <p className="muted">
        실제 출장비, A/S 기간, 상담 시간을 입력하면 홈의 “이용 안내”에 표시돼요. 비워 둔 칸은 기본 문구가 보여요.
      </p>
      <div className="settings-grid">
        {FIELDS.map((f) => (
          <Field key={f.key} id={`st-${f.key}`} label={f.label}>
            {f.textarea ? (
              <textarea id={`st-${f.key}`} rows={2} value={form[f.key]} placeholder={f.placeholder} onChange={set(f.key)} />
            ) : (
              <input id={`st-${f.key}`} value={form[f.key]} placeholder={f.placeholder} onChange={set(f.key)} />
            )}
          </Field>
        ))}
      </div>

      <h3 className="sub-title">자주 묻는 질문 ({form.faq.length}/{MAX_FAQ})</h3>
      <div className="faq-editor">
        {form.faq.map((x, i) => (
          <div key={i} className="faq-edit-row">
            <div className="faq-edit-fields">
              <input aria-label={`질문 ${i + 1}`} value={x.q} placeholder="질문" onChange={(e) => setFaq(i, 'q', e.target.value)} />
              <textarea aria-label={`답변 ${i + 1}`} rows={2} value={x.a} placeholder="답변" onChange={(e) => setFaq(i, 'a', e.target.value)} />
            </div>
            <button
              type="button"
              className="icon-btn"
              aria-label={`질문 ${i + 1} 삭제`}
              onClick={() => setForm((f) => ({ ...f, faq: f.faq.filter((_, j) => j !== i) }))}
            >
              <CloseIcon width={16} height={16} />
            </button>
          </div>
        ))}
        {form.faq.length < MAX_FAQ && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setForm((f) => ({ ...f, faq: [...f.faq, { q: '', a: '' }] }))}
          >
            <PlusIcon width={14} height={14} /> 질문 추가
          </button>
        )}
      </div>

      <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
        {busy ? <span className="spinner spinner--light" /> : '이용 안내 저장'}
      </button>
    </form>
  );
}
