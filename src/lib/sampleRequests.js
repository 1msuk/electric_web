/**
 * 예시 의뢰 데이터 (관리자 대시보드에서 일괄 등록/삭제).
 *
 * - 실제 고객 의뢰로 오인되지 않도록 sample: true 로 저장되고 화면에 "예시" 배지가 붙는다.
 * - 실제 기업명은 쓰지 않고 지역 + 업종 + ○○ 표기만 사용한다.
 * - 연락처·후기는 만들지 않는다 (가짜 후기는 고객을 오도하므로 생성하지 않음).
 *
 * hoursAgo: 등록 시각을 현재로부터 몇 시간 전으로 둘지 (게시판 정렬을 자연스럽게)
 * photos: public/samples/ 의 일러스트 파일명
 */
export const SAMPLE_REQUESTS = [
  {
    nickname: '○○정밀 시설팀',
    category: 'panel',
    title: '가공 라인 증설에 따른 분전반 증설',
    region: '칠곡군 왜관읍',
    description:
      'CNC 선반 2대 추가 입고 예정이라 기존 분전반 용량이 부족합니다. 3상 동력용 분기 회로 4개 증설과 차단기 교체 견적 부탁드립니다. 주말 작업 희망합니다.',
    status: 'progress',
    hoursAgo: 30,
    preferredInDays: 5,
    photos: ['panel-1', 'factory-control'],
  },
  {
    nickname: '○○인테리어',
    category: 'install',
    title: '카페 신규 매장 전기 협력 시공 요청',
    region: '대구 중구 삼덕동',
    description:
      '30평 카페 인테리어 공사 중입니다. 주방 동력(커피머신, 제빙기) 전용 회로와 홀 콘센트 배선, 간판 전원까지 전기 공정 협력 업체를 찾고 있습니다. 도면 공유 가능합니다.',
    status: 'open',
    hoursAgo: 3,
    preferredInDays: 10,
    photos: ['cable-tray'],
  },
  {
    nickname: '○○섬유 공무과',
    category: 'leak',
    title: '공장동 누전차단기 반복 트립 점검',
    region: '대구 서구 비산동',
    description:
      '비 오는 날마다 2동 누전차단기가 떨어져 생산이 멈춥니다. 절연저항 측정과 원인 회로 확인 부탁드립니다. 급한 건이라 빠른 방문 원합니다.',
    status: 'done',
    hoursAgo: 220,
    photos: ['tester', 'panel-2'],
  },
  {
    nickname: '○○베이커리',
    category: 'outlet',
    title: '오븐 교체로 전용 콘센트 증설',
    region: '대구 북구 칠성동',
    description:
      '대형 컨벡션 오븐으로 교체하면서 전용 콘센트(32A)가 필요합니다. 기존 콘센트 2개는 접지가 불량한 것 같아 함께 점검 부탁드려요.',
    status: 'open',
    hoursAgo: 8,
    photos: ['outlet'],
  },
  {
    nickname: '○○물류 관리팀',
    category: 'lighting',
    title: '물류창고 고천장 LED 투광등 교체',
    region: '칠곡군 석적읍',
    description:
      '창고 천장 높이 약 9m, 메탈할라이드 등 24개를 LED 투광등으로 교체하려고 합니다. 고소작업차 필요 여부와 전체 견적 문의드립니다.',
    status: 'progress',
    hoursAgo: 52,
    preferredInDays: 3,
    photos: ['led-2'],
  },
  {
    nickname: '○○디자인 스튜디오',
    category: 'lighting',
    title: '의류 매장 트랙 조명 재배치',
    region: '대구 중구 동성로',
    description:
      '매장 레이아웃 변경으로 트랙 레일 2줄 추가와 스포트 조명 12개 재배치가 필요합니다. 인테리어 마감 일정에 맞춰 야간 작업 가능한 업체 찾습니다.',
    status: 'done',
    hoursAgo: 160,
    photos: ['store-light'],
  },
  {
    nickname: '○○금속 생산팀',
    category: 'install',
    title: '용접기 전원 이설 및 케이블 트레이 설치',
    region: '구미시 공단동',
    description:
      '작업장 동선 변경으로 용접기 6대 전원 위치를 옮겨야 합니다. 천장 케이블 트레이 약 40m 신설 포함 견적 부탁드립니다.',
    status: 'open',
    hoursAgo: 14,
    preferredInDays: 14,
    photos: ['cable-tray', 'factory-control'],
  },
  {
    nickname: '○○치과 원장',
    category: 'panel',
    title: '병원 리모델링 분전반 교체',
    region: '대구 수성구 범어동',
    description:
      '진료실 리모델링에 맞춰 노후 분전반 교체와 회로 정리를 원합니다. 진료 장비가 많아 회로별 라벨링까지 꼼꼼히 부탁드려요. 휴진일 작업 희망.',
    status: 'done',
    hoursAgo: 300,
    photos: ['panel-2'],
  },
  {
    nickname: '○○건설 현장소장',
    category: 'install',
    title: '상가주택 신축 전기 협력업체 모집',
    region: '대구 동구 신암동',
    description:
      '4층 상가주택 신축 현장입니다. 인입부터 세대 분전반, 공용부 조명까지 전기 공정 전체 협력 가능한 업체 연락 부탁드립니다. 공정표 공유 가능합니다.',
    status: 'open',
    hoursAgo: 26,
    photos: [],
  },
  {
    nickname: '○○식품 공장장',
    category: 'leak',
    title: '냉동창고 정전 원인 점검',
    region: '경산시 진량읍',
    description:
      '새벽마다 냉동창고 쪽 전원이 내려갑니다. 컴프레서 기동 전류 문제인지 확인이 필요합니다. 재고 손실 우려가 있어 긴급 점검 요청드립니다.',
    status: 'progress',
    hoursAgo: 20,
    preferredInDays: 1,
    photos: ['tester'],
  },
  {
    nickname: '○○PC방 사장',
    category: 'outlet',
    title: 'PC방 좌석 증설 콘센트 공사',
    region: '대구 달서구 상인동',
    description:
      '좌석 20석 증설 예정이라 바닥 콘센트와 회로 증설이 필요합니다. 영업 중이라 새벽 시간대 작업 가능 여부 알려주세요.',
    status: 'open',
    hoursAgo: 40,
    photos: ['outlet'],
  },
  {
    nickname: '○○오피스 관리단',
    category: 'lighting',
    title: '사무실 형광등 LED 평판등 일괄 교체',
    region: '대구 동구 신천동',
    description:
      '3개 층 사무실 형광등 약 120개를 LED 평판등으로 교체하려 합니다. 층별로 나눠 주말 작업 가능한지, 전체 견적 부탁드립니다.',
    status: 'done',
    hoursAgo: 410,
    photos: ['led-1'],
  },
  {
    nickname: '○○하우징',
    category: 'install',
    title: '아파트 리모델링 세대 전기 협력 시공',
    region: '대구 북구 침산동',
    description:
      '34평 아파트 전체 리모델링입니다. 주방 아일랜드 콘센트 신설, 거실 간접조명 배선, 세대 분전반 교체까지 협력 부탁드립니다. 다음 달 착공 예정.',
    status: 'open',
    hoursAgo: 5,
    preferredInDays: 20,
    photos: ['panel-1'],
  },
  {
    nickname: '○○플라스틱 설비',
    category: 'panel',
    title: '사출기 제어반 차단기 교체',
    region: '칠곡군 지천면',
    description:
      '사출기 3호기 제어반 차단기가 과열 흔적이 있습니다. 동일 사양 교체와 단자 조임 점검 부탁드립니다.',
    status: 'done',
    hoursAgo: 190,
    photos: ['factory-control', 'panel-1'],
  },
  {
    nickname: '○○헤어살롱',
    category: 'outlet',
    title: '미용실 드라이기 사용 시 차단기 내려감',
    region: '대구 남구 대명동',
    description:
      '드라이기 여러 대를 동시에 쓰면 차단기가 내려갑니다. 회로 분리나 용량 증설이 필요한지 점검 부탁드려요.',
    status: 'open',
    hoursAgo: 11,
    photos: [],
  },
  {
    nickname: '○○자동차정비',
    category: 'install',
    title: '정비소 리프트 동력 배선 신설',
    region: '구미시 임수동',
    description:
      '2주식 리프트 1대 추가 설치로 3상 동력 배선이 필요합니다. 기존 분전반에서 분기 가능한지 확인 부탁드립니다.',
    status: 'progress',
    hoursAgo: 70,
    preferredInDays: 2,
    photos: ['cable-tray'],
  },
  {
    nickname: '○○공방',
    category: 'lighting',
    title: '공방 작업대 조명 및 콘센트 추가',
    region: '칠곡군 동명면',
    description:
      '목공 작업대 위 조명이 어두워 LED 바 조명 4개와 작업대별 콘센트를 추가하고 싶습니다. 소규모 작업도 가능하신지요?',
    status: 'open',
    hoursAgo: 60,
    photos: ['led-1'],
  },
  {
    nickname: '○○스포츠센터',
    category: 'leak',
    title: '헬스장 런닝머신 구역 누전 점검',
    region: '대구 수성구 지산동',
    description:
      '런닝머신 구역에서 가끔 찌릿한 느낌이 있다는 회원 민원이 있습니다. 접지 상태와 누전 여부 점검 부탁드립니다.',
    status: 'done',
    hoursAgo: 260,
    photos: ['tester'],
  },
  {
    nickname: '○○인테리어',
    category: 'lighting',
    title: '음식점 간판 및 외부 조명 공사 협력',
    region: '대구 북구 복현동',
    description:
      '신규 음식점 인테리어 마무리 단계입니다. 돌출 간판 전원과 외부 벽부등 6개, 타이머 설치까지 협력 부탁드립니다.',
    status: 'progress',
    hoursAgo: 90,
    preferredInDays: 4,
    photos: ['store-light'],
  },
  {
    nickname: '○○농산 선별장',
    category: 'panel',
    title: '선별장 동력반 노후 교체',
    region: '칠곡군 약목면',
    description:
      '선별기와 컨베이어 동력반이 20년 넘어 부품 수급이 어렵습니다. 동력반 교체와 비상정지 회로 정비까지 견적 부탁드립니다.',
    status: 'open',
    hoursAgo: 100,
    photos: ['panel-2', 'factory-control'],
  },
];
