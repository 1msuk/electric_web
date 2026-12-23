import { useMemo, useRef, useState } from 'react';
import { CATEGORIES, CATEGORY_MAP } from '../lib/validators.js';
import { ReviewCard } from './ReviewSection.jsx';
import { SafetyNotice } from './SafetyNotice.jsx';
import { StarRating } from './common.jsx';

/** 분야별 한 줄 소개 */
const DESCRIPTIONS = {
  lighting: 'LED 교체, 매장·사무실 조명, 고천장 투광등, 간판·외부 조명',
  outlet: '콘센트 증설·교체, 스위치, 전용 회로, 접지 점검',
  panel: '분전반 교체·증설, 누전차단기, 동력반, 용량 증설',
  leak: '누전·정전 원인 점검, 절연저항 측정, 반복 트립 해결',
  install: '신규 배선, 3상 동력 배선, 인테리어·신축 협력 시공',
  etc: '어느 분야인지 모르겠다면 여기로 상담해 주세요',
};

/**
 * 히어로 아래 서비스 타일.
 * 타일을 누르면 해당 분야 패널이 열리고 → 바로 의뢰(분류 자동 선택) + 그 분야 후기·사례를 보여준다.
 * 후기는 이미 불러온 최근 후기 목록에서 분류로 거른다 (추가 쿼리·복합 색인 불필요).
 */
export default function ServiceExplorer({ reviews, showcases, onRequest }) {
  const [selected, setSelected] = useState(null);
  const panelRef = useRef(null);

  const select = (id) => {
    const next = selected === id ? null : id;
    setSelected(next);
    if (next) {
      // 패널이 그려진 다음 프레임에 부드럽게 스크롤
      requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    }
  };

  const { catReviews, catShowcases, avg } = useMemo(() => {
    if (!selected) return { catReviews: [], catShowcases: [], avg: 0 };
    const r = reviews.filter((x) => x.category === selected);
    return {
      catReviews: r.slice(0, 4),
      catShowcases: showcases.filter((x) => x.category === selected).slice(0, 2),
      avg: r.length ? r.reduce((sum, x) => sum + x.rating, 0) / r.length : 0,
    };
  }, [selected, reviews, showcases]);

  const cat = selected ? CATEGORY_MAP[selected] : null;

  return (
    <section className="services-wrap" id="services" aria-label="제공 서비스">
      <p className="services-hint">어떤 작업이 필요하세요? 분야를 누르면 바로 의뢰하고 후기를 볼 수 있어요.</p>
      <div className="services" role="tablist" aria-label="작업 분야">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={selected === c.id}
            aria-controls="service-panel"
            className={`service-tile${selected === c.id ? ' is-active' : ''}`}
            onClick={() => select(c.id)}
          >
            <span className="service-emoji" aria-hidden="true">
              {c.emoji}
            </span>
            <span>{c.label}</span>
          </button>
        ))}
      </div>

      {cat && (
        <div className="service-panel" id="service-panel" role="tabpanel" ref={panelRef}>
          <div className="service-panel-head">
            <div>
              <h3>
                {cat.emoji} {cat.label}
              </h3>
              <p className="muted">{DESCRIPTIONS[cat.id]}</p>
              {avg > 0 && (
                <p className="service-score">
                  <StarRating value={Math.round(avg)} size={14} /> {avg.toFixed(1)} · 후기 {catReviews.length}건
                </p>
              )}
            </div>
            <div className="service-panel-cta">
              <button type="button" className="btn btn-primary" onClick={() => onRequest({ category: cat.id })}>
                {cat.label} 의뢰하기
              </button>
              {cat.id === 'leak' && (
                <button
                  type="button"
                  className="btn btn-sos"
                  onClick={() => onRequest({ category: cat.id, urgency: 'emergency' })}
                >
                  긴급 의뢰
                </button>
              )}
            </div>
          </div>

          {cat.id === 'leak' && <SafetyNotice compact />}

          {catShowcases.length > 0 && (
            <div className="service-cases">
              {catShowcases.map((s) => (
                <a key={s.id} href="#best" className="service-case">
                  {s.thumb && <img src={s.thumb} alt="" loading="lazy" />}
                  <span>
                    <span className="badge badge--best">BEST</span> {s.title}
                  </span>
                </a>
              ))}
            </div>
          )}

          {catReviews.length > 0 ? (
            <div className="review-grid">
              {catReviews.map((r) => (
                <ReviewCard key={r.id} review={r} />
              ))}
            </div>
          ) : (
            <p className="service-empty">아직 이 분야 후기가 없어요. 첫 후기의 주인공이 되어 주세요.</p>
          )}
        </div>
      )}
    </section>
  );
}
