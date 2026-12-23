import { useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { LIMITS, todayISO, validateScheduleInput } from '../../lib/validators.js';
import Modal from '../Modal.jsx';
import { Field, ariaFor } from '../common.jsx';

/**
 * 관리자 일정 등록/수정 폼.
 * @param {object} [schedule] 수정 대상 (없으면 신규)
 * @param {object} [fromRequest] 의뢰에서 바로 일정을 잡을 때 제목·지역 미리 채움
 */
export default function ScheduleForm({ schedule, fromRequest, onClose, onSaved }) {
  const { repo, notify, invalidate } = useApp();
  const [form, setForm] = useState(() => ({
    title: schedule?.title ?? fromRequest?.title ?? '',
    region: schedule?.region ?? fromRequest?.region ?? '',
    startDate: schedule?.startDate ?? todayISO(),
    endDate: schedule?.endDate ?? fromRequest?.preferredDate ?? todayISO(),
    note: schedule?.note ?? '',
    requestId: schedule?.requestId ?? fromRequest?.id ?? '',
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const found = validateScheduleInput(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      if (schedule) await repo.schedules.update(schedule, form);
      else await repo.schedules.create(form);
      notify(schedule ? '일정을 수정했어요.' : '일정을 공개했어요.');
      invalidate();
      onSaved?.();
      onClose();
    } catch (err) {
      setErrors({ submit: err.message });
      setBusy(false);
    }
  };

  return (
    <Modal title={schedule ? '일정 수정' : '진행 일정 등록'} onClose={busy ? () => {} : onClose}>
      <form className="form" onSubmit={submit} noValidate>
        {form.requestId && (
          <p className="notice notice--info">연결된 의뢰가 있어요. 등록하면 의뢰가 ‘작업’ 단계로 바뀌고 고객에게 바로 표시돼요.</p>
        )}
        <Field id="s-title" label="작업명" error={errors.title}>
          <input id="s-title" value={form.title} maxLength={LIMITS.scheduleTitle[1]} onChange={set('title')} {...ariaFor(errors, 'title')} />
        </Field>
        <Field id="s-region" label="지역" error={errors.region} hint="동 단위까지만 공개돼요.">
          <input id="s-region" value={form.region} maxLength={LIMITS.region[1]} onChange={set('region')} {...ariaFor(errors, 'region')} />
        </Field>
        <div className="form-row">
          <Field id="s-start" label="시작일" error={errors.startDate}>
            <input id="s-start" type="date" value={form.startDate} onChange={set('startDate')} {...ariaFor(errors, 'startDate')} />
          </Field>
          <Field id="s-end" label="완료 예정일" error={errors.endDate}>
            <input
              id="s-end"
              type="date"
              min={form.startDate}
              value={form.endDate}
              onChange={set('endDate')}
              {...ariaFor(errors, 'endDate')}
            />
          </Field>
        </div>
        <Field id="s-note" label="공개 메모 (선택)" error={errors.note}>
          <textarea
            id="s-note"
            rows={3}
            maxLength={LIMITS.scheduleNote[1]}
            value={form.note}
            placeholder="예) 분전반 교체 후 배선 정리 예정"
            onChange={set('note')}
          />
        </Field>
        {errors.submit && <div className="notice notice--error">{errors.submit}</div>}
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
          {busy ? <span className="spinner spinner--light" /> : schedule ? '수정 저장' : '일정 공개하기'}
        </button>
      </form>
    </Modal>
  );
}
