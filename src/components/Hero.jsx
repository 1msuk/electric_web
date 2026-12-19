import { CATEGORIES } from '../lib/validators.js';
import { PhoneIcon } from './Icons.jsx';

/** 첫 화면: 큰 헤드라인 + 두 개의 알약형 CTA (애플 제품 페이지 문법) */
export default function Hero({ business, onCreate }) {
  const tel = business.phone.replace(/[^\d+]/g, '');
  return (
    <header className="hero" id="top">
      <div className="hero-glow" aria-hidden="true" />
      <p className="eyebrow">{business.serviceArea} 전기 공사 · 수리</p>
      <h1 className="hero-title">
        전기 문제,
        <br />
        <span className="gradient-text">사진 한 장이면 충분합니다.</span>
      </h1>
      <p className="hero-sub">
        증상을 적고 사진을 최대 3장 올려 주세요.
        <br className="br-desktop" /> {business.name}에서 내용을 확인하고 직접 연락드립니다.
      </p>
      <div className="hero-cta">
        <button type="button" className="btn btn-primary btn-lg" onClick={onCreate}>
          작업 의뢰하기
        </button>
        <a href="#board" className="btn btn-ghost btn-lg">
          의뢰 둘러보기 <span aria-hidden="true">›</span>
        </a>
      </div>
      {tel && (
        <a className="hero-phone" href={`tel:${tel}`}>
          <PhoneIcon width={16} height={16} /> 급하시면 전화 상담 {business.phone}
        </a>
      )}

      <section className="services" id="services" aria-label="제공 서비스">
        {CATEGORIES.filter((c) => c.id !== 'etc').map((c) => (
          <div key={c.id} className="service-tile">
            <span className="service-emoji" aria-hidden="true">
              {c.emoji}
            </span>
            <span>{c.label}</span>
          </div>
        ))}
      </section>
    </header>
  );
}
