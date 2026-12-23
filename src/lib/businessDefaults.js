/**
 * 이용 안내 기본값.
 * 관리자가 대시보드 "이용 안내" 탭에서 실제 출장비·A/S 기간·영업시간을 저장하기 전까지 표시된다.
 * 실제와 다를 수 있는 금액·기간은 지어내지 않고, 사이트 이용 절차처럼 사실인 내용만 기본값으로 둔다.
 */
export const DEFAULT_SETTINGS = Object.freeze({
  callFee: '현장 확인 후 안내',
  callFeeNote: '지역과 시간대에 따라 달라요. 방문 전에 출장비 기준을 먼저 알려 드리고, 작업을 진행하면 견적에 포함해 안내해요.',
  warranty: '시공 부위 A/S',
  warrantyNote: '보장 기간과 범위는 작업 종류에 따라 견적서에 적어 드려요.',
  hours: '상담 가능 시간은 문의해 주세요',
  emergency: '정전·스파크 같은 긴급 건은 의뢰 시 "긴급"을 선택해 주세요.',
  phone: '',
  faq: [
    {
      q: '의뢰하면 어떻게 진행되나요?',
      a: '접수 → 상담 → 방문 예정 → 견적 → 작업 → 완료 순서로 진행돼요. 단계가 바뀔 때마다 게시판과 "내 의뢰"에서 바로 확인할 수 있어요.',
    },
    {
      q: '연락처나 상호가 다른 사람에게 보이나요?',
      a: '아니요. 연락처, 상호, 도면은 비공개로 따로 저장되어 작성자 본인과 담당자만 볼 수 있어요. 게시판에는 닉네임과 동 단위 지역만 보여요.',
    },
    {
      q: '사진은 꼭 올려야 하나요?',
      a: '필수는 아니지만 분전반, 콘센트, 고장 부위 사진이 있으면 준비물과 견적을 훨씬 정확하게 안내드릴 수 있어요. 사진 속 위치 정보는 자동으로 지워져요.',
    },
    {
      q: '공장·상가·인테리어 회사도 의뢰할 수 있나요?',
      a: '네. "업체"를 선택하면 상호, 단상/3상, 필요 용량(kW), 작업 가능 시간, 도면 PDF까지 한 번에 보내실 수 있어요.',
    },
    {
      q: '급한 고장은 어떻게 하나요?',
      a: '타는 냄새, 연기, 스파크가 있으면 먼저 안전 안내를 따라 주세요. 의뢰할 때 "긴급"을 선택하면 우선 확인해요.',
    },
    {
      q: '진행 상황은 어디서 보나요?',
      a: '의뢰를 등록한 같은 기기와 브라우저에서 홈 화면 "내 의뢰"에 진행 단계가 표시되고, 단계가 바뀌면 알림으로 알려 드려요.',
    },
  ],
});

/** 저장된 값과 기본값 병합: 빈 칸은 기본값으로 채운다 */
export function mergeSettings(saved) {
  if (!saved) return { ...DEFAULT_SETTINGS, isDefault: true };
  const merged = { ...DEFAULT_SETTINGS, isDefault: false };
  for (const key of ['callFee', 'callFeeNote', 'warranty', 'warrantyNote', 'hours', 'emergency', 'phone']) {
    if (typeof saved[key] === 'string' && saved[key].trim()) merged[key] = saved[key];
  }
  if (Array.isArray(saved.faq) && saved.faq.length) {
    merged.faq = saved.faq.filter((f) => f && typeof f.q === 'string' && typeof f.a === 'string');
  }
  return merged;
}
