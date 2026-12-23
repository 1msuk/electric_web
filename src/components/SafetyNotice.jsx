import { useApp } from '../context/AppContext.jsx';
import { PhoneIcon } from './Icons.jsx';
import Modal from './Modal.jsx';

/**
 * 전기 사고 긴급 안전 안내.
 * 의뢰보다 사람의 안전이 먼저이므로, 긴급 선택 시 폼 위에 가장 먼저 노출한다.
 * 문구는 일반적인 전기 안전 수칙(접근 금지 → 차단 → 119 신고) 순서를 따른다.
 */
const STEPS = [
  {
    title: '가까이 가지 마세요',
    body: '타는 냄새, 연기, 스파크, 지지직 소리가 나면 그 장소와 기기에서 떨어지세요. 젖은 손으로 만지지 마세요.',
  },
  {
    title: '안전할 때만 차단기를 내리세요',
    body: '분전반에 안전하게 닿을 수 있을 때만 메인 차단기를 내리세요. 불꽃·연기가 분전반 쪽이면 접근하지 마세요.',
  },
  {
    title: '불꽃·연기가 계속되면 119',
    body: '화재 우려가 있으면 의뢰보다 119 신고가 먼저예요. 물로 끄지 마세요.',
  },
  {
    title: '감전된 사람이 있다면',
    body: '맨손으로 만지지 말고, 차단기를 내리거나 마른 나무·플라스틱으로 떼어낸 뒤 바로 119에 신고하세요.',
  },
];

export function SafetyNotice({ compact = false }) {
  const { phone } = useApp();
  const tel = (phone || '').replace(/[^\d+]/g, '');
  return (
    <section className={`safety${compact ? ' safety--compact' : ''}`} role="alert" aria-label="긴급 안전 안내">
      <p className="safety-title">⚠️ 먼저 안전을 확인하세요</p>
      <ol className="safety-steps">
        {STEPS.map((s) => (
          <li key={s.title}>
            <strong>{s.title}</strong>
            {!compact && <span>{s.body}</span>}
          </li>
        ))}
      </ol>
      <div className="safety-actions">
        <a className="btn btn-sos" href="tel:119">
          119 신고
        </a>
        {tel && (
          <a className="btn btn-ghost" href={`tel:${tel}`}>
            <PhoneIcon width={15} height={15} /> 바로 전화 상담
          </a>
        )}
      </div>
      <p className="safety-foot">동네 전체가 정전됐다면 한국전력 국번 없이 123으로도 확인할 수 있어요.</p>
    </section>
  );
}

/** 히어로의 "긴급 상황인가요?" 버튼에서 여는 안전 안내 */
export function SafetyModal({ onClose, onRequest }) {
  return (
    <Modal title="긴급 상황 안전 안내" onClose={onClose}>
      <div className="form">
        <SafetyNotice />
        <button type="button" className="btn btn-primary btn-block btn-lg" onClick={onRequest}>
          안전을 확인했어요, 긴급 의뢰하기
        </button>
      </div>
    </Modal>
  );
}
