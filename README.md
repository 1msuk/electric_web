# ⚡ 원석전기 작업 의뢰 게시판

> 사진(최대 3장)과 함께 전기 작업을 의뢰하고, 누구나 의뢰 현황을 볼 수 있는 공개 게시판형 웹 서비스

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

- **의뢰 작성**: 닉네임 · 분류 · 제목 · 지역(동 단위) · 희망 날짜 · 내용 · 사진 최대 3장
- **공개 게시판**: 분류 필터, 커서 기반 페이지네이션(더 보기), 스켈레톤 로딩
- **상세 보기**: `#request/{id}` 해시 링크로 공유 가능, 스와이프 사진 갤러리
- **작성자 관리**: 본인 의뢰만 완료 표시 / 삭제 (익명 Auth uid 기반 소유권)
- **마스터 계정 없음**: 사업주는 Firebase 콘솔에서 의뢰·연락처를 확인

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

| 경로 | 공개 여부 | 내용 |
| --- | --- | --- |
| `requests/{id}` | 공개 | 게시물 본문 + 썸네일(≤60KB) |
| `requests/{id}/photos/{0..2}` | 공개 | 원본 사진(≤300KB), 상세에서만 조회 |
| `requests/{id}/private/contact` | **작성자만** | 휴대전화 번호, 동의 시각 |
| `rateLimits/{uid}` | 본인만 | 마지막 등록 시각 (60초 도배 방지) |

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

### GitHub Pages 배포

저장소 **Settings → Secrets and variables → Actions** 에 아래 Secrets 를 등록하면 `main` push 시 자동 배포됩니다.

`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_CONTACT_PHONE`(선택)

> Firebase 웹 API 키는 브라우저에 노출되는 식별자이며 실제 보호는 보안 규칙이 담당합니다. 그래도 저장소에 커밋하지 않고 Secrets 로 관리해 키 교체·환경 분리를 쉽게 합니다. Google Cloud 콘솔에서 API 키에 **HTTP 리퍼러 제한**(`1msuk.github.io/*`)을 거는 것을 권장합니다.

## 설계 포인트

- **Storage 대신 Firestore 에 사진 저장**: 신규 Firebase 프로젝트의 Storage 는 Blaze(종량제) 요금제가 필요해, 클라이언트 압축 후 Data URL 로 저장해 무료 요금제에서 운영
- **목록/원본 분리**: 목록은 썸네일만 읽어 페이지당 전송량을 약 1/10 로 절감, 원본은 상세에서 지연 로딩
- **원자적 쓰기**: 게시물 · 사진 · 연락처 · 레이트리밋을 `writeBatch` 하나로 커밋해 고아 문서 방지
- **커서 페이지네이션**: `startAfter` 로 페이지당 O(pageSize) 읽기 (offset 방식은 건너뛴 문서까지 과금)

## 향후 개선

- App Check(reCAPTCHA Enterprise) 연동으로 봇 등록 차단
- 익명 계정 → 전화번호/소셜 로그인 연결(`linkWithCredential`)로 기기 변경 시에도 소유권 유지
- 신규 의뢰 알림(Cloud Functions + 카카오 알림톡/FCM)
- 사진 증가 시 Storage + CDN 으로 이전 (Repository 패턴으로 UI 변경 없이 교체)
