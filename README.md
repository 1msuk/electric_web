<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-full-white.png" />
  <img src="public/logo-full.png" alt="원석전기 WONSEOK ELECTRIC" width="120" />
</picture>

# 원석전기 작업 의뢰 플랫폼

**고객은 회원가입 없이 사진과 함께 전기 작업을 의뢰하고,<br/>사업자는 일정·완료·후기·베스트 사례로 작업 과정을 투명하게 공개하는 웹 서비스**

[![Deploy](https://github.com/1msuk/electric_web/actions/workflows/deploy.yml/badge.svg)](https://github.com/1msuk/electric_web/actions/workflows/deploy.yml)
[![Firestore Rules Test](https://github.com/1msuk/electric_web/actions/workflows/rules-test.yml/badge.svg)](https://github.com/1msuk/electric_web/actions/workflows/rules-test.yml)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Firestore%20%7C%20Auth-FFCA28?logo=firebase&logoColor=black)

### [🔗 Live Demo · 1msuk.github.io/electric_web](https://1msuk.github.io/electric_web/)

<img src="docs/images/cover.webp" alt="라이트·다크 모드 메인 화면" width="100%" />

</div>

<br/>

## 목차

1. [프로젝트 소개](#1-프로젝트-소개)
2. [주요 기능 & 화면](#2-주요-기능--화면)
3. [시스템 아키텍처](#3-시스템-아키텍처)
4. [데이터 모델 & 보안 규칙](#4-데이터-모델--보안-규칙)
5. [핵심 설계 결정](#5-핵심-설계-결정)
6. [트러블슈팅](#6-트러블슈팅)
7. [테스트 & CI/CD](#7-테스트--cicd)
8. [시작하기](#8-시작하기)
9. [향후 개선](#9-향후-개선)

<br/>

## 1. 프로젝트 소개

소규모 전기공사업체(원석전기)의 실제 운영 흐름을 웹으로 옮긴 프로젝트입니다.

| 기존 문제 | 해결 방법 |
| --- | --- |
| 전화로 증상을 설명하기 어렵고, 현장 확인 전까지 상황 파악이 안 됨 | **사진 최대 3장**과 함께 증상을 남기는 의뢰 게시판 |
| 고객은 지금 업체가 바쁜지, 언제 가능한지 알 수 없음 | **진행 일정과 예상 완료일**을 공개 (진행률 바) |
| 처리 결과와 품질을 보여줄 수단이 없음 | **해결 완료 공개 → 고객 후기 → 베스트 사례 홍보** 로 이어지는 신뢰 루프 |
| 회원가입이 번거로우면 고객이 이탈 | **익명 인증**으로 가입 없이 의뢰, 본인 글은 같은 브라우저에서 관리 |

### 기술 스택

| 영역 | 기술 | 선택 이유 |
| --- | --- | --- |
| Frontend | React 18, Vite 5 | 가벼운 번들, 빠른 개발 서버 |
| Backend | Firebase Firestore, Firebase Auth (익명 + 이메일) | 서버리스, **무료(Spark) 요금제만으로 운영** 가능 |
| 스타일 | Vanilla CSS + CSS 변수 디자인 토큰 | 런타임 의존성 0, 테마 전환 비용 최소 |
| 테스트 | `@firebase/rules-unit-testing` + Firestore Emulator + `node:test` | 보안 규칙을 실제 엔진으로 검증 |
| 배포 | GitHub Actions → GitHub Pages | Secrets 주입 빌드, push 시 자동 배포 |

<br/>

## 2. 주요 기능 & 화면

### 역할별 기능

| 역할 | 할 수 있는 일 |
| --- | --- |
| **방문자 (누구나)** | **분야 타일 → 바로 의뢰 + 분야별 후기** · 의뢰 게시판 · 진행 일정과 예상 완료일 · 후기·베스트 사례(전후 비교 슬라이더) · 이용 안내·FAQ |
| **고객 (익명 인증)** | 회원가입 없이 의뢰 등록(사진 3장) · **가정/업체 유형별 폼**(업체: 상호·단상/3상·용량 kW·작업 가능 시간·도면 PDF) · **긴급도 선택과 안전 안내** · **내 의뢰 실시간 진행 알림** · 본인 의뢰 삭제 · 완료 후 별점 후기 |
| **관리자 (이메일 인증 + `admins` 등록)** | **6단계 상태 변경**(방문 예정일 포함) · **신규 접수 실시간 알림** · 연락처·상호·도면 열람 · 일정 등록/종료 · 의뢰·후기 삭제 · **전후 사진 베스트 사례** · **이용 안내(출장비·A/S·FAQ) 편집** |

### 의뢰 처리 흐름

```mermaid
stateDiagram-v2
    direction LR
    [*] --> 접수: 고객 의뢰 (가정/업체, 긴급도)
    접수 --> 상담: 관리자 확인
    상담 --> 방문예정: 방문일 지정
    방문예정 --> 견적: 현장 확인
    견적 --> 작업: 일정 등록
    작업 --> 완료: 작업 종료
    완료 --> 후기: 의뢰 작성자만
    후기 --> 베스트사례: 관리자 선정 (전·후 사진)
```

### 시공 사례 & 진행 일정

| 베스트 시공 사례 (홍보 통계 포함) | 진행 중인 작업 (예상 완료일 · 진행률) |
| :---: | :---: |
| <img src="docs/images/best-light.webp" alt="베스트 시공 사례" /> | <img src="docs/images/schedule-light.webp" alt="진행 일정" /> |

### 의뢰 게시판 & 작성

| 공개 의뢰 게시판 (분류 필터 · 상태 배지) | 의뢰 작성 (사진 3장 · 연락처 비공개 분리) |
| :---: | :---: |
| <img src="docs/images/board-light.webp" alt="의뢰 게시판" /> | <img src="docs/images/form-light.webp" alt="의뢰 작성 폼" /> |

### 의뢰 상세

| 해결 완료 + 고객 후기 (작성자 시점) | 관리자 패널 (상태 변경 · 연락처 · 일정 등록) |
| :---: | :---: |
| <img src="docs/images/detail-done-light.webp" alt="완료된 의뢰와 후기" /> | <img src="docs/images/admin-detail-dark.webp" alt="관리자 상세 패널" /> |

### 관리자 대시보드 (`#admin`)

| 의뢰 관리 (상태별 필터) | 진행 일정 관리 (수정 · 작업 종료 · 삭제) |
| :---: | :---: |
| <img src="docs/images/admin-requests-dark.webp" alt="관리자 의뢰 관리" /> | <img src="docs/images/admin-schedules-dark.webp" alt="관리자 일정 관리" /> |

### 모바일 · 다크 모드

<div align="center">
<img src="docs/images/mobile.webp" alt="모바일 화면 (다크 홈, 베스트 사례, 하단 시트 상세)" width="85%" />
</div>

| 디자인 요소 | 구현 |
| --- | --- |
| 애플 스타일 | 큰 타이포그래피, 반투명 블러 내비게이션(`backdrop-filter`), 알약형 버튼 |
| 둥근 형태 | 카드 24px · 모달 28px · 버튼 `999px` 반경을 디자인 토큰으로 통일 |
| 다크 모드 | OS 설정 자동 감지 + 수동 토글, `<html data-theme>` 하나로 CSS 변수 전환, 첫 페인트 전 인라인 스크립트로 깜빡임 방지 |
| 로고 | 검정 단색 투명 PNG 한 벌을 다크 모드에서 `filter: invert(1)` 로 반전, 첫 진입 시 스플래시 |
| 모바일 | 모달이 하단 시트로 전환, 16px 이상 입력 폰트로 iOS 자동 확대 방지, `safe-area-inset` 대응 |
| 접근성 | `role="dialog"`, ESC 닫기, 포커스 복원, `aria-invalid`, `prefers-reduced-motion` 대응 |

<br/>

## 3. 시스템 아키텍처

```mermaid
flowchart LR
    subgraph Client["브라우저 (GitHub Pages)"]
        UI["React UI<br/>components/*"]
        CTX["AppContext<br/>세션 · 토스트 · 데이터 버전"]
        REPO{"Repository<br/>팩토리"}
        FB["firebaseRepository"]
        LOCAL["localRepository<br/>(데모 모드)"]
        IMG["imageCompressor<br/>Canvas 재인코딩"]
        UI --> CTX --> REPO
        UI --> IMG
        REPO -- "설정 있음<br/>(동적 import)" --> FB
        REPO -- "설정 없음" --> LOCAL
    end

    subgraph Firebase["Firebase (Spark 무료)"]
        AUTH["Auth<br/>익명 · 이메일"]
        RULES["Security Rules<br/>권한 · 스키마 · 레이트리밋"]
        FS[("Firestore<br/>asia-northeast3 (서울)")]
        RULES --> FS
    end

    subgraph CI["GitHub Actions"]
        DEPLOY["deploy.yml<br/>Secrets 주입 빌드 → Pages"]
        TEST["rules-test.yml<br/>Emulator 규칙 테스트"]
    end

    FB --> AUTH
    FB --> RULES
    LOCAL -.-> LS[("localStorage")]
    DEPLOY -. "dist/" .-> Client
    TEST -. "firestore.rules 검증" .-> RULES
```

### 폴더 구조

```
src/
├── config/env.js                 # 환경 변수 단일 진입점 (JSON Secret / 개별 변수 모두 지원)
├── context/AppContext.jsx        # 저장소 · 세션(uid, isAdmin) · 토스트 · 재조회 트리거
├── repositories/                 # Repository 패턴: UI 는 구현체를 모른다
│   ├── index.js                  #   설정 유무로 구현체 선택 (Firebase 는 동적 import)
│   ├── firebaseRepository.js     #   auth / requests / reviews / schedules / showcases
│   └── localRepository.js        #   동일 인터페이스의 localStorage 데모 구현
├── hooks/                        # useRequests(커서 페이지네이션) · useAsyncList · useTheme
├── lib/
│   ├── validators.js             # 입력 검증 (보안 규칙과 동일한 제약)
│   └── imageCompressor.js        # 용량 제한 + EXIF(GPS) 제거
└── components/
    ├── admin/                    # AdminPage · ScheduleForm · ShowcaseForm
    ├── Logo.jsx                  # 로고 · 로더 · 스플래시 제어
    └── ...                       # 게시판 · 상세 · 일정 · 후기 · 베스트 사례
firestore.rules                   # 보안 규칙
tests/firestore.rules.test.mjs    # 규칙 테스트 22건
```

<br/>

## 4. 데이터 모델 & 보안 규칙

```mermaid
erDiagram
    REQUESTS ||--o{ PHOTOS : "0~3장"
    REQUESTS ||--|| PRIVATE_CONTACT : "비공개 분리"
    REQUESTS ||--o| REVIEWS : "문서ID = 의뢰ID"
    REQUESTS ||--o{ SCHEDULES : "requestId 로 연결"
    REQUESTS ||--o{ SHOWCASES : "requestId 로 연결"
    SHOWCASES ||--o{ SHOWCASE_PHOTOS : "0~3장"

    REQUESTS {
        string title "2~40자"
        string category "6개 분류"
        string region "동 단위"
        string status "open, progress, done"
        timestamp completedAt "완료 시 서버 시각"
        string thumb "썸네일 60KB 이하"
        string uid "작성자 익명 uid"
    }
    PRIVATE_CONTACT {
        string phone "작성자, 관리자만 읽기"
        timestamp consentAt "개인정보 동의 시각"
    }
    REVIEWS {
        int rating "1~5"
        string content "5~500자"
        string uid "의뢰 작성자와 같아야 함"
    }
    SCHEDULES {
        string startDate "YYYY-MM-DD"
        string endDate "시작일 이후"
        string status "active, finished"
    }
    SHOWCASES {
        string title "홍보 제목"
        string summary "작업 소개"
        map review "후기 스냅샷"
    }
```

| 경로 | 읽기 | 쓰기 |
| --- | --- | --- |
| `requests/{id}` | 누구나 | 생성: 익명 고객 · 상태: **관리자만** · 삭제: 작성자/관리자 |
| `requests/{id}/photos/{0..2}` | 누구나 | 작성자 |
| `requests/{id}/private/contact` | **작성자 · 관리자** | 작성자 |
| `reviews/{requestId}` | 누구나 | 생성: **해결 완료된 의뢰의 작성자** · 삭제: 작성자/관리자 |
| `schedules/{id}`, `showcases/{id}` | 누구나 | 관리자 |
| `admins/{uid}` | 본인 | **Firebase 콘솔만** (클라이언트 쓰기 불가) |
| `requests/{id}/private/drawing` | **작성자 · 관리자** | 작성자 (PDF 매직넘버·크기 검증) |
| `settings/business` | 누구나 | 관리자 (출장비·A/S·상담 시간·FAQ) |
| `rateLimits/{uid}` | 본인 | 본인 (60초 간격 강제) |

### 의뢰 등록 시퀀스 (원자적 배치 + 서버 검증)

```mermaid
sequenceDiagram
    autonumber
    actor C as 고객
    participant UI as React
    participant IMG as imageCompressor
    participant A as Firebase Auth
    participant R as Security Rules
    participant DB as Firestore

    UI->>A: signInAnonymously() (최초 1회)
    C->>UI: 사진 선택 (최대 3장)
    UI->>IMG: Canvas 재인코딩
    IMG-->>UI: JPEG 원본(≤280KB) + 썸네일(≤55KB), EXIF 제거
    C->>UI: 의뢰 등록
    UI->>R: writeBatch.commit()<br/>requests + photos + private/contact + rateLimits
    R->>R: 필드 화이트리스트 · 길이 · 정규식 검증
    R->>R: getAfter(rateLimits).lastPostAt == request.time<br/>이전 등록 후 60초 경과?
    alt 모두 통과
        R->>DB: 4종 문서 원자적 저장
        DB-->>UI: 성공 → 상세 화면으로 이동
    else 하나라도 실패
        R-->>UI: permission-denied (아무것도 저장되지 않음)
    end
```

### 보안 · 개인정보 보호 체크리스트

| 위협 | 대응 |
| --- | --- |
| 키 유출 | Firebase 설정은 GitHub Secrets → 빌드 시 주입, 저장소에 없음 (`.gitignore` 로 `.env*`, 서비스 계정 키 차단) |
| 권한 상승 | `admins` 컬렉션은 `write: if false` → 콘솔에서만 관리자 지정 가능 (테스트로 검증) |
| 개인정보 노출 | 연락처를 공개 문서와 **물리적으로 분리**, 공개 문서는 `keys().hasOnly()` 로 연락처 필드 저장 자체를 차단 |
| 사진 속 위치 정보 | Canvas 재인코딩으로 EXIF(GPS) 자동 제거 |
| 최소 수집 | 실명 대신 닉네임, 주소는 동 단위, 의뢰 삭제 시 연락처·후기 즉시 파기, 수집 동의 체크 필수 |
| XSS | React 자동 이스케이프(`dangerouslySetInnerHTML` 미사용) + 빌드 시 **CSP 메타 태그** 주입 (인라인 스크립트는 SHA-256 해시로만 허용) |
| CSRF | 쿠키 세션 없이 ID 토큰(Authorization 헤더) 기반이라 구조적으로 해당 없음 |
| 도배 | 보안 규칙에서 계정당 60초 1건 강제 (클라이언트 우회 불가) |

<br/>

## 5. 핵심 설계 결정

| 결정 | 이유 | 트레이드오프 |
| --- | --- | --- |
| **사진을 Firestore 에 Data URL 로 저장** | 신규 프로젝트의 Storage 는 유료(Blaze) 요금제 필요 → 무료로 운영 | 읽기 비용·전송량 증가 → 아래 분리 전략으로 완화 |
| **목록(썸네일) / 원본(하위 컬렉션) 분리** | 목록 1페이지 전송량을 약 1/10 로 절감, 원본은 상세에서 지연 로딩 | 상세 진입 시 추가 요청 1회 |
| **관리자 판별 = `admins/{uid}` 문서 존재** | Custom Claims 는 Cloud Functions(유료) 필요 | 규칙마다 `exists()` 읽기 1회 발생 |
| **후기 문서 ID = 의뢰 ID** | 의뢰당 후기 1건을 구조적으로 보장, 중복 검사 쿼리 불필요 | 후기 수정은 삭제 후 재작성 |
| **베스트 사례에 후기 스냅샷 복사** | 원본 후기가 삭제돼도 홍보 문구 유지 | 데이터 중복(비정규화) |
| **`writeBatch` 원자적 처리** | 의뢰·사진·연락처·레이트리밋, 일정 종료·의뢰 완료를 한 번에 커밋 → 고아 문서 방지 | 배치당 500 작업 제한 (현재 최대 6) |
| **커서 페이지네이션 (`startAfter`)** | 페이지당 O(pageSize) 읽기. offset 방식은 건너뛴 문서까지 과금 | 임의 페이지 점프 불가 ("더 보기" 방식) |
| **완료 건수 = 집계 쿼리 (`getCountFromServer`)** | 문서를 내려받지 않고 개수만 조회 (1,000건당 읽기 1회) | 실시간 반영 아님 |
| **Repository 패턴 + 데모 모드** | Firebase 없이도 전체 흐름 체험, 백엔드 교체 시 UI 무변경 | 두 구현체를 같은 정책으로 유지해야 함 |
| **실시간 알림 = Firestore `onSnapshot`** | FCM 푸시는 Cloud Functions(유료) 필요 → 사이트가 열려 있는 동안 상태 변경·신규 접수를 즉시 알림, 백그라운드 탭은 브라우저 Notification | 브라우저를 닫으면 알림 불가 |
| **"새 소식" 판단 = 상태 값 비교** | 서버 타임스탬프는 로컬 예측값과 ms 단위로 달라 오탐 발생 → 마지막으로 본 상태와 비교 | 같은 상태로 되돌아가면 감지 못함 |
| **이용 안내를 DB 설정으로** | 출장비·A/S 기간을 코드에 하드코딩하지 않고 관리자가 직접 수정 → 재배포 불필요, 지어낸 수치 노출 방지 | 설정 문서 1회 추가 읽기 |
| **해시 라우팅 (`#admin`, `#request/{id}`)** | GitHub Pages 는 서버 리라이트가 없어 History API 라우팅 시 새로고침 404 | URL 이 덜 깔끔함 |

<br/>

## 6. 트러블슈팅

> 개발과 배포 과정에서 **실제로 겪은** 문제들입니다.

<details>
<summary><b>① 배포 후에도 계속 "데모 모드"로 동작</b></summary>

- **증상**: Secret 을 등록했는데 사이트 상단에 데모 모드 안내가 계속 표시됨
- **원인 추적**: Actions 빌드 로그에서 `VITE_FIREBASE_CONFIG:` 값이 비어 있음을 확인 (Secret 이 주입되면 `***` 로 마스킹됨) → 저장소 Secrets 목록을 보니 이름이 워크플로가 기대한 것과 달랐음
- **해결**: 워크플로에서 `${{ secrets.FIREBASE_WEB_CONFIG || secrets.FIREBASE_IP }}` 로 대체 이름도 허용 → 재배포 후 로그에 `***` 확인
- **배운 점**: "값이 비었는지"는 앱이 아니라 **빌드 로그의 마스킹 여부**로 먼저 확인한다
</details>

<details>
<summary><b>② 콘솔의 firebaseConfig 를 그대로 붙여 넣으면 파싱 실패</b></summary>

- **증상**: Firebase 콘솔이 보여주는 설정은 `const firebaseConfig = { apiKey: "..." };` 형태의 **JS 객체 리터럴**이라 `JSON.parse` 불가
- **해결**: `eval` 없이 정규식으로 따옴표 없는 키를 JSON 키로 변환하는 관대한 파서 작성. 이때 `//` 주석 제거 정규식이 `"https://..."` 값까지 지우는 버그를 테스트로 발견 → 공백 뒤의 `//` 만 주석으로 인식하도록 수정
</details>

<details>
<summary><b>③ 규칙 테스트 의존성 충돌 (ERESOLVE / Java 버전)</b></summary>

- `@firebase/rules-unit-testing` 최신 v4 는 firebase 11+ 를 요구 → 프로젝트(firebase 10)와 호환되는 **v3 로 고정**
- 최신 `firebase-tools` 는 Java 25+ 요구 → Java 21 환경과 호환되는 **v14 로 고정**, CI 에서도 `setup-java 21`
- 로컬 환경에서 에뮬레이터 바이너리 다운로드가 막혀 **CI(GitHub Actions)에서 규칙 테스트 실행** → 22/22 통과
</details>

<details>
<summary><b>④ vite preview 에서 흰 화면 + JS 404</b></summary>

- **원인**: `base` 경로를 `command === 'build'` 일 때만 설정 → preview 서버는 `/` 로 서비스하는데 HTML 은 `/electric_web/assets/...` 를 요청
- **해결**: `command === 'build' || isPreview` 일 때 base 적용
</details>

<details>
<summary><b>⑤ 인라인 스크립트 CSP 해시와 개발 서버 충돌</b></summary>

- **증상**: CSP 메타 태그를 `index.html` 에 직접 넣으면 Vite 개발 서버의 HMR 인라인 스크립트가 차단됨
- **해결**: `apply: 'build'` Vite 플러그인이 빌드 결과물의 인라인 스크립트 SHA-256 해시를 **자동 계산해 CSP 를 주입** (GitHub Pages 는 응답 헤더 설정 불가라 메타 태그 방식)
</details>

<details>
<summary><b>⑥ 오래된 응답이 최신 목록을 덮어쓰는 경쟁 상태</b></summary>

- **증상**: 분류 필터를 빠르게 바꾸면 늦게 도착한 이전 필터 결과가 화면에 남을 수 있음
- **해결**: 요청마다 시퀀스 번호(`useRef`)를 부여하고, 응답 도착 시 최신 번호가 아니면 폐기
</details>

<br/>

## 7. 테스트 & CI/CD

### 보안 규칙 테스트 (22건, Firestore Emulator)

| 영역 | 검증 시나리오 |
| --- | --- |
| 의뢰 | 익명 등록 가능 · 비로그인 열람 가능 · 연락처는 작성자/관리자만 · 허용 외 필드 거부 · 60초 내 재등록 거부 · 상태 변경은 관리자만 · 삭제는 작성자/관리자만 |
| 후기 | 완료 전 작성 불가 · 타인 의뢰 작성 불가 · 별점 범위 검증 · 관리자 삭제 가능 / 제3자 불가 |
| 관리 | 일정 관리자 전용 · 종료일 < 시작일 거부 · 베스트 사례 관리자 전용 · **클라이언트의 관리자 자기 지정 차단** |

```bash
npm run test:rules   # Java 21 필요
```

### 파이프라인

```mermaid
flowchart LR
    PUSH["git push main"] --> D1["npm ci"] --> D2["vite build<br/>Secrets 주입 · CSP 해시 주입"] --> D3["upload-pages-artifact"] --> D4["deploy-pages"]
    PUSH -- "rules · tests 변경 시" --> T1["setup-java 21"] --> T2["Firestore Emulator"] --> T3["node --test<br/>22 cases"]
```

<br/>

## 8. 시작하기

```bash
git clone https://github.com/1msuk/electric_web.git
cd electric_web
npm install
npm run dev          # Firebase 설정이 없으면 자동으로 데모 모드
```

### Firebase 연결

1. Firebase 프로젝트 생성 → **웹 앱 추가**
2. **Authentication** → 로그인 방법: **익명**, **이메일/비밀번호** 사용 설정 → 승인된 도메인에 배포 도메인 추가
3. **Firestore** 생성 (프로덕션 모드)
4. 규칙·인덱스 배포: `npx firebase login && npx firebase use --add && npm run deploy:rules`
5. 설정값 주입
   - 로컬: `.env.example` → `.env.local` 복사 후 입력
   - 배포: 저장소 **Settings → Secrets → Actions** 에 `FIREBASE_WEB_CONFIG` 등록 (콘솔의 `firebaseConfig` 스니펫을 그대로 붙여 넣어도 됨)

### 관리자 계정 만들기

> 관리자 권한은 클라이언트에서 부여할 수 없도록 설계되어 있어 **콘솔에서만** 지정합니다.

1. **Authentication → 사용자 추가** (이메일/비밀번호) → UID 복사
2. **Firestore → `admins` 컬렉션**에 문서 ID = UID, 필드 `role: "owner"`
3. 사이트의 자물쇠 아이콘 또는 하단 **관리자 로그인**(`#admin`)에서 로그인

<br/>

## 9. 향후 개선

- [ ] **App Check (reCAPTCHA Enterprise)**: 익명 계정 재발급으로 레이트리밋을 우회하는 봇 차단
- [ ] **신규 의뢰 알림**: Cloud Functions + FCM / 카카오 알림톡
- [ ] **익명 계정 연결** (`linkWithCredential`): 브라우저 데이터 삭제 후에도 의뢰 소유권 유지
- [ ] **이미지 저장소 이전**: 트래픽 증가 시 Storage + CDN (Repository 패턴으로 UI 변경 없이 교체)
- [ ] **일정 캘린더 뷰** 및 예약 가능 시간대 표시
- [ ] **API 키 HTTP 리퍼러 제한** (`1msuk.github.io/*`)

<br/>

<div align="center">
<sub>© 원석전기 · README 화면은 데모 모드의 샘플 데이터로 촬영했습니다.</sub>
</div>
