# harness-front Architecture

> 이 문서는 프로젝트의 **실제 구조**를 기술합니다.
> "왜 이렇게 하는가"는 [CONSTITUTION.md](./CONSTITUTION.md)를 참고합니다.

---

## 1. 애플리케이션 구성

**Phase 2 (백엔드 연동 완료, 티켓팅 UI 적용)** 상태. 도메인은 K8s 모니터링에서 **이벤트 좌석 예약**으로 재설계됨(2026-04-15 마이그레이션).

- **Phase 1**: SPA MVP + mock 데이터 ← 완료
- **Phase 2**: Tailwind v4 도입, 백엔드 `ApiResponse<T>` 언래핑, Events/MyReservations 실 API 연동, Vite dev 프록시로 CORS 해소 ← 완료
- **Phase 3**: Vitest 단위 테스트(30건) + Playwright E2E + GitHub Actions CI ← **현재**

### 토폴로지

```
[Browser]
    │
    ▼ (정적 자산 로드)
[Vite Dev Server :5173] ── (dev)              [정적 호스팅]  ── (prod)
    │                                             │
    ▼  Vite 번들 → React 19 SPA                    ▼
[React App]
    ├── UserProvider (Context — userId localStorage 지속)
    ├── Router (react-router-dom v7, BrowserRouter)
    ├── Layout (상단 헤더 네비 + <Outlet>, 중앙 max-w 컨테이너)
    └── Pages (Events / EventDetail / Reserve / WaitingRoom / PaymentPage / MyReservations / Profile / NotFound)
          │
          ▼  도메인 API 함수 (eventsApi / seatsApi / reservationsApi / usersApi)
    [src/api/api.ts]
          │
          ▼  apiFetch<T>(path, init?)  ── GET in-flight dedup, ApiResponse<T> 언래핑, ApiError throw
    [src/api/client.ts]
          │
          ▼  dev: 상대 경로 → Vite 프록시 → http://localhost:8080
          ▼  prod: VITE_API_BASE 절대 URL
[Backend Gateway :8080]  ← harness-back
          │
          ▼ (백엔드 내부 라우팅)
    reserve-service / user-service / payment-service
```

---

## 2. 페이지 구성

| 페이지 | 경로 | 파일 | 역할 | 사용 API |
|--------|------|------|------|----------|
| Events | `/`, `/events` | `src/pages/Events.tsx` | 진행 중 공연 포스터 카드 (랜딩, 30초 폴링) | `eventsApi.list('OPEN')` |
| EventDetail | `/events/:eventId` | `src/pages/EventDetail.tsx` | 섹션 잔여석 + STAGE 인디케이터 + 좌석 맵 + 스티키 액션바 | `seatsApi.sections(eventId)`, `seatsApi.map(eventId)` |
| Reserve | `/events/:eventId/reserve` | `src/pages/Reserve.tsx` | 예매 확인 + 대기열 등록 | `reservationsApi.enqueue(...)` |
| WaitingRoom | `/events/:eventId/waiting` | `src/pages/WaitingRoom.tsx` | 좌석 배정 대기 (3초 폴링) | `reservationsApi.queuePosition(...)`, `reservationsApi.cancel(...)` |
| PaymentPage | `/events/:eventId/pay` | `src/pages/PaymentPage.tsx` | HOLD 카운트다운 + 결제 + sagaId 폴링 | `reservationsApi.pay(...)`, `reservationsApi.sagaStatus(sagaId)` |
| MyReservations | `/my` | `src/pages/MyReservations.tsx` | 티켓 스터브 카드 리스트 | `reservationsApi.my(userId)` |
| Profile | `/users/:id` | `src/pages/Profile.tsx` | 사용자 조회/수정 폼 | `usersApi.get(id)`, `usersApi.update(id, body)` |
| NotFound | `*` | `src/pages/NotFound.tsx` | 존재하지 않는 경로 안내 | - |

모든 페이지는 실제 백엔드 API를 호출한다. 사용자 식별은 인증 미도입 원칙에 따라 상단 헤더 `UserPicker`의 localStorage 지속 userId를 사용한다.

---

## 3. 라우팅 + 공통 셸

- `src/App.tsx`의 `<UserProvider> → <BrowserRouter> → <Routes>` 트리가 경로를 선언한다.
- `src/components/Layout.tsx`이 공통 셸: 좌측 `TICKETLAB` 브랜드 + 중앙 네비(Events/My Tickets) + 우측 Profile 버튼 + UserPicker. 본문은 `<Outlet>`에 `max-w-6xl` 중앙 컨테이너로 렌더.
- 네비 항목은 `Layout.tsx` 상단의 `navItems` 배열이 단일 소스. 새 페이지 추가 시 Route와 동시에 갱신한다.
- 404: `path="*"` 와일드카드 Route가 `NotFound` 페이지를 Layout 셸 안에서 렌더.

---

## 4. API 클라이언트 계층

계층 구조:

```
페이지/컴포넌트
    ↓
src/api/api.ts   — 도메인 함수 (eventsApi, seatsApi, reservationsApi, usersApi)
    ↓
src/api/client.ts — apiFetch<T>: dedup + unwrap + timeout + ApiError throw
    ↓
src/api/types.ts — ApiResponse<T>, ApiError, ErrorCode 유니언, 요청/응답 DTO
```

- **api.ts**: 도메인별 객체로 엔드포인트를 타입드 함수로 캡슐화. 페이지는 URL 문자열을 직접 쓰지 않는다.
- **client.ts**:
  - `apiFetch<T>(path, init?)`가 상대 경로를 받아 `${API_BASE}${path}`로 요청 (dev는 빈 문자열 → Vite 프록시 경유, prod는 `VITE_API_BASE`).
  - 기본 헤더 `Content-Type: application/json`.
  - 백엔드 `ApiResponse<T>` = `{ status, data, message, code? }` 포맷을 내부에서 파싱하고 성공 시 `data`만 반환.
  - 에러(`!res.ok` 또는 `status === 'error'`)는 `ApiError(message, code, httpStatus)`를 throw — 페이지에서 `instanceof ApiError`로 분기.
  - **GET 요청 in-flight dedup**: 같은 path의 GET이 진행 중이면 동일 Promise를 재사용. `<StrictMode>`의 이펙트 이중 실행이 중복 HTTP 요청을 만들지 않는다.
  - **요청 타임아웃**: `AbortController` 기반 10초 타임아웃. 호출자가 `init.signal`을 직접 넘기면 타임아웃을 추가하지 않는다. 타임아웃 시 `ApiError('요청 시간이 초과되었습니다')`를 throw.
- **types.ts**: `ApiResponse<T>`, `ApiError` 클래스, 백엔드 `ErrorCode` 13종 유니언, `PayResult`(seatId+sagaId), `SagaStatusResponse`(step/status 기반 Saga 추적), 요청/응답 DTO.

### 호출 예시

```ts
import { eventsApi } from '../api/api';
import { ApiError } from '../api/types';

try {
    const events = await eventsApi.list('OPEN');
    setEvents(events);
} catch (e) {
    setError(e instanceof ApiError ? e.message : '이벤트 목록을 불러오지 못했습니다');
}
```

---

## 5. 스타일 / UI 레이어

- **Tailwind CSS v4** + `@tailwindcss/vite` 플러그인. 진입점은 `src/index.css`의 `@import "tailwindcss";`.
- 컴포넌트별 `.css` 파일 없음. 모든 스타일은 className 유틸리티로.
- 다크 모드: `@media (prefers-color-scheme: dark)` 기반 Tailwind `dark:` 변형자.
- 티켓팅 테마: 포스터 카드(그라디언트 + 날짜 스탬프), STAGE 인디케이터, 점선 티켓 스터브, rose 액센트 컬러.
- 재사용 컴포넌트:
  - `SeatMap` (메모 + 내부 `SeatCell` 메모, 그룹핑/정렬 `useMemo` 캐시)
  - `SectionList` (메모 + 내부 `SectionItem` 메모)
  - `UserPicker` (헤더 userId 입력)

---

## 6. 상태 관리 / 리렌더 최적화

- 상태 라이브러리 없음 — `useState` / `useEffect` + `useMemo` / `useCallback` + `React.memo`로 충분.
- `UserContext`는 value 객체를 `useMemo`로 고정해 소비자 리렌더 폭발 방지.
- 상세 규칙은 CLAUDE.md "리렌더링 최소화" 섹션 참조.

---

## 7. 환경 및 환경변수

| 변수 | dev 기본 | prod 예시 | 용도 |
|------|----------|-----------|------|
| `VITE_API_BASE` | `''` (빈 문자열 = 상대 경로) | `https://api.example.com` | 프로덕션 빌드 시 백엔드 절대 URL |
| `VITE_DEV_BACKEND` | `http://localhost:8080` | - | Vite dev 프록시 타겟 (backend Gateway) |

- `vite.config.ts`의 `server.proxy`가 `/api`, `/api-docs`, `/swagger-ui`, `/v3/api-docs`를 `VITE_DEV_BACKEND`로 포워딩 → dev에서 same-origin, CORS 불필요.
- `.env.sample`을 템플릿으로 제공. 실제 `.env`, `.env.*`는 gitignore (단 `.env.sample`은 예외).
- `VITE_*` 접두어만 클라이언트 번들에 노출. 비밀값 주입 금지.

---

## 8. 품질 가드

- **TypeScript strict**: `tsc -b`가 `npm run build` 파이프라인에 포함.
- **ESLint**: `npm run lint` — `@eslint/js` recommended + `typescript-eslint` recommended + `eslint-plugin-react-hooks` (`set-state-in-effect` 포함) + `eslint-plugin-react-refresh`. 프로젝트 추가 규칙 `indent: ['error', 4, { SwitchCase: 1, ignoredNodes: ['TemplateLiteral *'] }]`.
- **Vite build**: `vite build`가 번들 + CSS 생성. 현재 gzip JS ~85KB, CSS ~8KB.
- **Vitest**: `npm run test:ci` — 단위 테스트 30건(API 클라이언트, 도메인 함수, usePolling 훅, 페이지 렌더링). `vite.config.ts`의 `test` 블록으로 설정.
- **Playwright**: `npx playwright test` — E2E 테스트. `playwright.config.ts` + `e2e/` 디렉터리. `webServer`로 Vite dev 서버 자동 기동.

---

## 9. 빌드 및 배포 토폴로지

- `npm run dev` → Vite dev 서버 http://localhost:5173, 프록시 경유로 백엔드 연결
- `npm run build` → `tsc -b && vite build` → `dist/`
- `npm run preview` → 빌드 산출물 로컬 서빙 (프록시 없음, `VITE_API_BASE` 절대 URL 필요)
- `npm run lint` → ESLint 검사 (CI 차단 대상)
- 배포: `dist/`를 정적 호스팅에 업로드, 환경별 `VITE_API_BASE` 빌드 시 주입
- CI 파이프라인: `.github/workflows/ci.yml` — Install → Lint → Type Check → Unit Test → Build → E2E

---

## 10. 프로젝트 디렉터리 구조

```
harness-front/
├── AGENTS.md
├── ARCHITECTURE.md
├── CONSTITUTION.md
├── CLAUDE.md
├── README.md
├── index.html
├── package.json
├── vite.config.ts                    # React + Tailwind v4 + dev 프록시
├── eslint.config.js                  # 4-space indent 강제
├── tsconfig{,.app,.node}.json
├── .env.sample                       # 실제 .env* 는 gitignore
├── public/
├── src/
│   ├── main.tsx                      # <StrictMode>에서 App 부팅
│   ├── App.tsx                       # UserProvider + BrowserRouter + Routes
│   ├── index.css                     # @import "tailwindcss"; + base 레이어
│   ├── api/
│   │   ├── client.ts                 # apiFetch: unwrap + GET dedup + timeout + ApiError
│   │   ├── api.ts                    # eventsApi/seatsApi/reservationsApi/usersApi
│   │   └── types.ts                  # ApiResponse, ApiError, DTO, ErrorCode
│   ├── hooks/
│   │   └── usePolling.ts             # 범용 폴링 훅 (백오프 + jitter + maxAttempts)
│   ├── components/
│   │   ├── Layout.tsx                # 헤더 네비 + max-w-6xl <Outlet>
│   │   ├── UserContext.tsx           # UserProvider (localStorage 지속)
│   │   ├── userContextValue.ts       # React Context 객체 분리 (fast refresh 요건)
│   │   ├── useUser.ts                # useUser 훅
│   │   ├── UserPicker.tsx            # 헤더 userId 입력
│   │   ├── SeatMap.tsx               # memo + SeatCell memo
│   │   └── SectionList.tsx           # memo + SectionItem memo
│   ├── pages/
│   │   ├── Events.tsx                # 포스터 카드 랜딩
│   │   ├── EventDetail.tsx           # STAGE + 섹션/좌석 + 스티키 액션바 + 10초 좌석 맵 폴링
│   │   ├── Reserve.tsx               # 예매 확인 + 대기열 등록
│   │   ├── WaitingRoom.tsx           # 좌석 배정 대기 (3초 큐 폴링)
│   │   ├── PaymentPage.tsx           # HOLD 카운트다운 + 결제 + 결과 폴링
│   │   ├── MyReservations.tsx        # 티켓 스터브 카드 리스트
│   │   ├── Profile.tsx               # 사용자 조회/수정
│   │   └── NotFound.tsx              # 404 와일드카드
│   └── assets/
└── docs/
    ├── design-docs/index.md
    ├── exec-plans/
    │   ├── active/index.md
    │   ├── completed/index.md
    │   ├── completed/reservation-ui-migration.md
    │   ├── completed/realtime-reservation-flow.md
    │   ├── completed/frontend-testing-pipeline.md
    │   ├── completed/seat-pick-payment-pending-badge.md
    │   ├── completed/seat-pick-queue-polling.md
    │   └── completed/queue-polling-optimization.md
    └── service-specs/index.md
```

원격: https://github.com/EpsteinKim/harness-engineering-msa-front

---

## 변경 이력

| 날짜 | 버전 | 변경 내용 | 작성자 |
|------|------|-----------|--------|
| 2026-04-15 | v1.0.0 | 최초 작성 (SPA 토폴로지, K8s 모니터링 4페이지, apiFetch 계층) | operator |
| 2026-04-15 | v2.0.0 | 이벤트 예약 도메인으로 재설계: 5페이지(Events/EventDetail/Reserve/MyReservations/Profile), Tailwind v4, api.ts 도메인 함수 계층, ApiResponse 언래핑 + GET dedup, Vite dev 프록시, UserContext, SeatMap/SectionList memo, 4-space lint, 티켓팅 UI 테마 | claude |
| 2026-04-24 | v3.0.0 | 실시간 예약 플로우: Reserve→WaitingRoom→PaymentPage 3페이지 분리, usePolling 범용 훅, EventDetail 10초 좌석 맵 폴링, HOLD 카운트다운, 결제 결과 비동기 폴링, useQueuePolling 제거, 404 NotFound 추가 | claude |
| 2026-04-26 | v3.1.0 | 부하 테스트 대응 폴링 최적화: apiFetch 10초 타임아웃, usePolling 지수 백오프+jitter+maxAttempts, Events 30초 자동 갱신, PaymentPage 예약 로드 재시도+reservedAt 기반 카운트다운+결제 ref guard, saga 폴링 maxAttempts=60, EventDetail usePolling 전환 | claude |
