# ⚡ 원석전기 작업 의뢰 게시판

[![Deploy](https://github.com/1msuk/electric_web/actions/workflows/deploy.yml/badge.svg)](https://github.com/1msuk/electric_web/actions/workflows/deploy.yml)
[![Firestore Rules Test](https://github.com/1msuk/electric_web/actions/workflows/rules-test.yml/badge.svg)](https://github.com/1msuk/electric_web/actions/workflows/rules-test.yml)

> 고객은 회원가입 없이 사진과 함께 전기 작업을 의뢰하고, 관리자는 일정·완료·후기·베스트 사례로 작업 과정을 투명하게 공개하는 웹 서비스

**Live Demo** → https://1msuk.github.io/electric_web/

| 라이트 / 다크 모드 | 모바일 하단 시트 | 사진 압축 · EXIF 제거 |
| --- | --- | --- |
| OS 설정 자동 감지 + 수동 토글 | 반응형 모달 | 클라이언트에서 JPEG 재인코딩 |

## 기술 스택

| 구분 | 사용 기술 | 선택 이유 |
| --- | --- | --- |
| Frontend | React 18, Vite 5 | 경량 번들, 빠른 HMR |
| Backend | Firebase Firestore, Anonymous Auth | 서버리스, 무료(Spark) 요금제로 운영 가능 |
| 배포 | GitHub Actions → GitHub Pages | Secrets 주입 빌드, push 시 자동 배포 |
| 스타일 | Vanilla CSS (CSS 변수 기반 디자인 토큰) | 런타임 의존성 0, 테마 전환 비용 최소 |

## 주요 기능

| 대상 | 기능 |
| --- | --- |
| 고객 (익명) | 회원가입 없이 의뢰 등록(사진 최대 3장), 본인 의뢰 삭제, 해결 완료 후 별점 후기 작성 |
| 모두 | 의뢰 게시판 열람, 진행 단계(접수 → 진행 중 → 해결 완료) 확인, 진행 일정·예상 완료일 확인, 후기·베스트 사례 열람 |
| 관리자 (`#admin`) | 의뢰 상태 변경, 연락처 확인, 의뢰에서 바로 일정 등록, 작업 종료(일정 종료 + 의뢰 완료 동시 처리), 모든 의뢰·후기 삭제, 베스트 사례 선정 |

- **베스트 사례 홍보**: 완료 의뢰 + 고객 후기를 스냅샷으로 묶어 홈 상단에 노출, 해결 완료 건수·평균 별점 통계 표시
- **데모 모드**: Firebase 미연결 시 localStorage 로 고객·관리자 흐름 전체 체험 가능

## 아키텍처

```
src/
├── config/env.js                 # 환경 변수 단일 진입점
├── lib/
│   ├── validators.js             # 입력 검증 (보안 규칙과 동일 제약)
│   └── imageCompressor.js        # Canvas 재인코딩: 용량 제한 + EXIF 제거
├── repositories/                 # Repository 패턴
│   ├── index.js                  # 설정 유무에 따라 구현체 선택 (동적 import)
│   ├── firebaseRequestRepository.js
│   └── localRequestRepository.js # Firebase 미설정 시 데모 모드
├── hooks/  (useRequests, useTheme)
└── components/ (NavBar, Hero, RequestBoard, RequestCard, RequestForm, RequestDetail, PhotoPicker, Modal)
```

### Firestore 데이터 모델

| 경로 | 읽기 | 쓰기 | 내용 |
| --- | --- | --- | --- |
| `requests/{id}` | 모두 | 생성: 고객 / 상태: 관리자 / 삭제: 작성자·관리자 | 의뢰 본문 + 썸네일 |
| `requests/{id}/photos/{0..2}` | 모두 | 작성자 | 원본 사진 (≤300KB) |
| `requests/{id}/private/contact` | **작성자·관리자** | 작성자 | 휴대전화, 동의 시각 |
| `reviews/{requestId}` | 모두 | 생성: 완료된 의뢰의 작성자 / 삭제: 작성자·관리자 | 별점·후기 (의뢰당 1건) |
| `schedules/{id}` | 모두 | 관리자 | 진행 일정, 완료 예정일 |
| `showcases/{id}` (+`photos`) | 모두 | 관리자 | 베스트 사례, 후기 스냅샷 |
| `admins/{uid}` | 본인 | **콘솔만** | 관리자 목록 |
| `rateLimits/{uid}` | 본인 | 본인 | 60초 도배 방지 |

## 보안 · 개인정보 보호

- **키 하드코딩 금지**: Firebase 설정은 `.env.local` / GitHub Secrets 로만 주입 (`.gitignore` 로 차단)
- **Firestore 보안 규칙**: 필드 화이트리스트(`hasOnly`), 길이·형식·정규식 검증, 소유자 검증, 기본 거부
- **개인정보 최소 수집**: 실명 대신 닉네임, 주소는 동 단위, 연락처는 공개 문서와 물리적으로 분리
- **EXIF 제거**: 사진 재인코딩으로 GPS 위치 정보 제거
- **XSS 방어**: React 자동 이스케이프(`dangerouslySetInnerHTML` 미사용) + 빌드 시 CSP 메타 태그(인라인 스크립트 SHA-256 해시 허용)
- **CSRF**: 쿠키 세션을 쓰지 않고 Firebase ID 토큰(Authorization 헤더) 기반이라 구조적으로 해당 없음

## 시작하기

```bash
git clone https://github.com/1msuk/electric_web.git
cd electric_web
npm install
cp .env.example .env.local   # Firebase 값 입력 (비워 두면 데모 모드)
npm run dev
```

### Firebase 설정 (1회)

1. [Firebase 콘솔](https://console.firebase.google.com)에서 프로젝트 생성 → **웹 앱 추가** → 설정값을 `.env.local` 에 입력
2. **Authentication → 로그인 방법 → 익명** 사용 설정
3. **Firestore Database** 생성 (프로덕션 모드)
4. 규칙 · 인덱스 배포
   ```bash
   npm i -g firebase-tools && firebase login
   firebase use --add            # 프로젝트 선택 (.firebaserc 는 gitignore 대상)
   npm run deploy:rules
   ```
5. **Authentication → 설정 → 승인된 도메인**에 `1msuk.github.io` 추가

### 관리자 계정 만들기

관리자 권한은 클라이언트에서 부여할 수 없도록 설계되어 있어 콘솔에서 직접 등록합니다.

1. **Authentication → 로그인 방법 → 이메일/비밀번호** 사용 설정
2. **Authentication → 사용자 → 사용자 추가**로 관리자 이메일·비밀번호 생성 → 생성된 **UID 복사**
3. **Firestore → 컬렉션 시작** → 컬렉션 ID `admins`, 문서 ID에 복사한 UID, 필드 `role: "owner"` 저장
4. 사이트의 자물쇠 아이콘(`#admin`)에서 로그인

### GitHub Pages 배포

저장소 **Settings → Secrets and variables → Actions** 에 Secret 을 등록하면 `main` push 시 자동 배포됩니다.

| Secret | 값 |
| --- | --- |
| `FIREBASE_WEB_CONFIG` (권장) | 콘솔의 `firebaseConfig` 객체를 JSON 으로 (`{"apiKey":"...","authDomain":"...",...}`) |
| `VITE_FIREBASE_*` 6개 (대안) | 개별 값. JSON Secret 이 있으면 무시됨 |
| `VITE_CONTACT_PHONE` (선택) | 상단 전화 상담 번호 |

> Firebase 웹 API 키는 브라우저에 노출되는 식별자이며 실제 보호는 보안 규칙이 담당합니다. 그래도 저장소에 커밋하지 않고 Secrets 로 관리해 키 교체·환경 분리를 쉽게 합니다. Google Cloud 콘솔에서 API 키에 **HTTP 리퍼러 제한**(`1msuk.github.io/*`)을 거는 것을 권장합니다.

## 테스트

```bash
npm run test:rules   # Firebase 에뮬레이터에서 보안 규칙 15개 시나리오 검증 (Java 21 필요)
```

고객·다른 고객·관리자·비로그인 4개 역할로 권한 상승, 연락처 열람, 도배, 후기 조건 등을 검증하며 CI(GitHub Actions)에서 자동 실행됩니다.

## 설계 포인트

- **Storage 대신 Firestore 에 사진 저장**: 신규 Firebase 프로젝트의 Storage 는 Blaze(종량제) 요금제가 필요해, 클라이언트 압축 후 Data URL 로 저장해 무료 요금제에서 운영
- **목록/원본 분리**: 목록은 썸네일만 읽어 페이지당 전송량을 약 1/10 로 절감, 원본은 상세에서 지연 로딩
- **원자적 쓰기**: 게시물 · 사진 · 연락처 · 레이트리밋을 `writeBatch` 하나로 커밋해 고아 문서 방지
- **역할 판별을 데이터로**: Custom Claims(Cloud Functions 필요) 대신 `admins/{uid}` 문서 존재로 관리자 판별 → 무료 요금제 유지
- **후기 의뢰당 1건**: 문서 ID = 의뢰 ID 로 중복을 구조적으로 차단 (별도 중복 검사 쿼리 불필요)
- **커서 페이지네이션**: `startAfter` 로 페이지당 O(pageSize) 읽기 (offset 방식은 건너뛴 문서까지 과금)

## 향후 개선

- App Check(reCAPTCHA Enterprise) 연동으로 봇 등록 차단 (현재 레이트리밋은 익명 계정 재발급으로 우회 가능)
- 새 의뢰·후기 알림 (Cloud Functions + FCM / 카카오 알림톡)
- 익명 계정 → 전화번호/소셜 로그인 연결(`linkWithCredential`)로 기기 변경 시에도 소유권 유지
- 신규 의뢰 알림(Cloud Functions + 카카오 알림톡/FCM)
- 사진 증가 시 Storage + CDN 으로 이전 (Repository 패턴으로 UI 변경 없이 교체)
