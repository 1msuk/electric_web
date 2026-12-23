import { useApp } from '../context/AppContext.jsx';
import { PhoneIcon } from './Icons.jsx';
import { SectionHead } from './common.jsx';

/**
 * 이용 안내: 출장비 기준 · A/S · 상담 시간 + FAQ.
 * 값은 관리자 대시보드 "이용 안내" 탭에서 수정하며, 저장 전에는 사실 확인이 필요 없는 기본 문구를 보여준다.
 */
export default function GuideSection() {
  const { settings, phone, session } = useApp();
  const tel = (phone || '').replace(/[^\d+]/g, '');

  const cards = [
    { icon: '🚚', title: '출장비 기준', value: settings.callFee, note: settings.callFeeNote },
    { icon: '🛠️', title: 'A/S 보장', value: settings.warranty, note: settings.warrantyNote },
    { icon: '🕘', title: '상담 시간', value: settings.hours, note: settings.emergency },
  ];

  return (
    <section className="section" id="guide">
      <SectionHead eyebrow="Guide" title="이용 안내" sub="비용과 품질, 미리 궁금한 것들을 정리했어요." />
      {session.isAdmin && settings.isDefault && (
        <div className="notice notice--info guide-admin-hint">
          관리자 안내: 아직 기본 문구가 표시되고 있어요. 대시보드 → <a href="#admin">이용 안내</a> 탭에서 실제 출장비·A/S 기간·상담 시간을 입력해 주세요.
        </div>
      )}
      <div className="guide-grid">
        {cards.map((c) => (
          <article key={c.title} className="guide-card">
            <span className="guide-icon" aria-hidden="true">
              {c.icon}
            </span>
            <p className="guide-label">{c.title}</p>
            <p className="guide-value">{c.value}</p>
            <p className="guide-note">{c.note}</p>
          </article>
        ))}
      </div>
      {tel && (
        <div className="center">
          <a className="btn btn-ghost" href={`tel:${tel}`}>
            <PhoneIcon width={16} height={16} /> 전화 상담 {phone}
          </a>
        </div>
      )}

      <h3 className="sub-title faq-title">자주 묻는 질문</h3>
      <div className="faq">
        {settings.faq.map((f, i) => (
          <details key={`${i}-${f.q}`} className="faq-item">
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
