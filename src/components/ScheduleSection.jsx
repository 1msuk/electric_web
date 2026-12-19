import { useApp } from '../context/AppContext.jsx';
import { useAsyncList } from '../hooks/useAsyncList.js';
import { daysBetween, todayISO } from '../lib/validators.js';
import { CalendarIcon, PinIcon } from './Icons.jsx';
import { SectionHead, formatDate } from './common.jsx';

/**
 * 진행률 계산: (오늘 - 시작) / (종료 - 시작), 0~100% 로 클램프.
 * 시작일 = 종료일인 당일 작업은 0 으로 나누지 않도록 총 기간을 최소 1일로 본다.
 */
export function scheduleProgress(s, today = todayISO()) {
  const total = Math.max(1, daysBetween(s.startDate, s.endDate) + 1);
  const elapsed = daysBetween(s.startDate, today) + 1;
  return Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)));
}

export function etaLabel(endDate, today = todayISO()) {
  const left = daysBetween(today, endDate);
  if (left > 0) return `약 ${left}일 후 완료 예정`;
  if (left === 0) return '오늘 완료 예정';
  return '마무리 작업 중';
}

export function ScheduleCard({ schedule, children }) {
  const today = todayISO();
  const upcoming = schedule.startDate > today;
  const pct = upcoming ? 0 : scheduleProgress(schedule, today);
  return (
    <article className="schedule-card">
      <div className="schedule-top">
        <span className={`badge ${upcoming ? 'badge--open' : 'badge--progress'}`}>
          {upcoming ? '예정' : '진행 중'}
        </span>
        <span className="schedule-eta">{upcoming ? `${formatDate(schedule.startDate)} 시작` : etaLabel(schedule.endDate, today)}</span>
      </div>
      <h3 className="schedule-title">{schedule.title}</h3>
      <p className="schedule-meta">
        <span>
          <PinIcon width={13} height={13} /> {schedule.region}
        </span>
        <span>
          <CalendarIcon width={13} height={13} /> {formatDate(schedule.startDate)} ~ {formatDate(schedule.endDate)}
        </span>
      </p>
      <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${pct}%` }} />
      </div>
      {schedule.note && <p className="schedule-note">{schedule.note}</p>}
      {children}
    </article>
  );
}

/** 공개 섹션: 현재 진행 중인 작업과 예상 완료 시점 */
export default function ScheduleSection() {
  const { repo, dataVersion } = useApp();
  const { items, loading } = useAsyncList(() => repo?.schedules.list({ status: 'active' }), [repo, dataVersion]);

  if (!loading && items.length === 0) return null;

  return (
    <section className="section" id="schedule">
      <SectionHead
        eyebrow="Now Working"
        title="지금 진행 중인 작업"
        sub="현재 작업 일정과 예상 완료 시점이에요. 새 의뢰 일정 잡을 때 참고해 주세요."
      />
      <div className="schedule-grid">
        {loading
          ? Array.from({ length: 3 }, (_, i) => <div key={i} className="schedule-card shimmer" style={{ height: 170 }} />)
          : items.map((s) => <ScheduleCard key={s.id} schedule={s} />)}
      </div>
    </section>
  );
}
