# Reservation UI Migration — 백엔드 도메인(이벤트 예약) 기반 재설계

- **시작일**: 2026-04-15
- **담당**: operator + claude
- **상태**: Implementation Complete · Phase 3 (문서 정합·마감) 진행 중
- **관련 백엔드 계획**: [../../../../backend/docs/exec-plans/active/event-listing-api.md](../../../../backend/docs/exec-plans/active/event-listing-api.md)
- **원격 저장소**: https://github.com/EpsteinKim/harness-engineering-msa-front

## 진행 상황 (2026-04-15 기준 · 세션 중단 시 여기서 재개)

### ✅ 완료

- **Phase 0 — DTO 동결**: `src/api/types.ts`에 `ApiResponse<T>`, `EventSummaryResponse`, `MyReservationItem`, `SeatMapEntry`, `SectionAvailabilityResponse`, 요청 DTO, `ErrorCode` 13종 유니언 정의. 백엔드 `reserve-service/dto/Responses.kt`와 필드 1:1 일치 확인.
- **Phase 1-front-a — apiFetch unwrap 선행**: `src/api/client.ts`가 `ApiResponse<T>` 파싱 + 성공 시 `data` 반환 + 실패 시 `ApiError(message, code, httpStatus)` throw.
- **Phase 1-front-b — 페이지/컴포넌트 구현**:
  - 기존 mock 페이지(Dashboard/Services/Pods/Logs) + 관련 CSS 전부 삭제
  - 5개 페이지 신규 생성: Events, EventDetail, Reserve, MyReservations, Profile
  - 공통 컴포넌트: `UserProvider` + `useUser`, `UserPicker`, `SeatMap` (memo + SeatCell), `SectionList` (memo + SectionItem)
  - `App.tsx` 라우트 트리 + `Layout.tsx` 상단 네비(Events/My Tickets/Profile) 갱신
- **Phase 2 — mock→apiFetch 교체**: Events, MyReservations가 `eventsApi.list` / `reservationsApi.my`로 실 백엔드 호출.

### ➕ 원 계획 외 추가 반영 사항

다음 항목은 원 계획 문서에 없었지만 작업 중 사용자 요청/필요에 따라 도입되었고 모두 완료 상태.

- **Tailwind CSS v4 전면 도입**: `tailwindcss@^4` + `@tailwindcss/vite` 설치. 전 컴포넌트/페이지 Tailwind 클래스로 재작성. `src/components/*.css`, `src/pages/Pages.css` 전부 삭제. CLAUDE.md "스타일 규칙" 섹션 갱신.
- **API 모듈 집약**: `src/api/api.ts`에 `eventsApi` / `seatsApi` / `reservationsApi` / `usersApi` 도메인 객체를 두고 페이지는 URL 문자열을 직접 쓰지 않음. CLAUDE.md "API 호출 규약" 섹션 추가.
- **Vite dev 프록시로 CORS 해소**: `vite.config.ts`의 `server.proxy`가 `/api`, `/api-docs`, `/swagger-ui`, `/v3/api-docs`를 `VITE_DEV_BACKEND`(기본 http://localhost:8080)로 포워딩. `apiFetch`는 상대 경로 사용.
- **GET 요청 in-flight dedup**: `apiFetch` 내부 `Map<string, Promise>`로 같은 path의 GET 중복 요청을 병합. `<StrictMode>` 이중 이펙트 실행의 중복 HTTP 호출 제거.
- **리렌더 최소화**: `UserContext` value `useMemo`, `EventDetail` 파생값/핸들러 `useMemo`/`useCallback`, `SeatMap`·`SectionList` + 내부 아이템 `React.memo`. CLAUDE.md "리렌더링 최소화" 섹션 추가.
- **ESLint 4-space indent 강제**: `eslint.config.js`에 `indent: ['error', 4, { SwitchCase: 1 }]` 추가. 전 파일 `eslint --fix`로 일괄 재정렬. CLAUDE.md "코드 규칙"에 명시.
- **Git 초기화 + 원격 푸시**: main 브랜치로 `EpsteinKim/harness-engineering-msa-front` 생성 후 push. `.env`, `.env.*`, `.claude/settings.local.json` gitignore 처리.
- **티켓팅 UI 테마**: 헤더 `TICKETLAB` 브랜딩, Events 포스터 카드, EventDetail STAGE 인디케이터 + 좌석 범례 + 스티키 액션바, Reserve 스텝퍼 + 티켓 스터브, MyReservations 티켓 스터브 카드.

### 🔜 남은 일

- [ ] 본 문서를 `completed/`로 이동 + `completed/index.md`에 등록 (백엔드 `event-listing-api.md` 마감과 함께 관리자가 조율)
- [ ] `docs/service-specs/index.md`의 페이지 명세 상세화 (API 입출력 예시, 에러 코드별 UX)
- [ ] Phase 3 테스트 도입 계획 분리 신규 exec-plan으로 — Vitest 단위 테스트, Playwright E2E, 배포 파이프라인
- [ ] 404 페이지 + 와일드카드 Route

### 현재 검증 상태

- `npm run build` ✓
- `npm run lint` ✓ (0건)
- Vite dev 프록시로 backend gateway 기동 시 같은 origin으로 동작 확인 완료

## 배경

현재 프론트엔드는 K8s/MSA 모니터링 테마(Dashboard/Services/Pods/Logs, mock 데이터)이다.
백엔드(`harness-back`)는 **이벤트 좌석 예약 시스템**(Event/Seat/User/Payment, Saga 오케스트레이션)으로 진화했으므로 프론트를 백엔드 도메인에 맞춰 재설계한다.

## 목표

1. 모니터링 테마의 4개 페이지를 **이벤트 예약 플로우**로 교체
2. 기존 레이아웃 셸(`Layout.tsx`)과 스타일(`Pages.css` 클래스 `.data-table` / `.stat-card` / `.status-badge`)은 재사용
3. `apiFetch`를 백엔드 `ApiResponse<T>` 래퍼에 맞춰 정렬
4. 사용자 식별은 인증 미도입 원칙에 따라 상단 헤더의 **userId 선택 박스**(로컬 상태)로 대체

## 새 페이지/라우트 구성

| 페이지 | 경로 | 역할 | 주요 API |
|--------|------|------|----------|
| Events | `/` (+ `/events`) | 진행 중 이벤트 카드 목록 (랜딩) | **GET /api/v1/reservations/events** (신규 필요) |
| Event Detail | `/events/:eventId` | 이벤트 정보 + 섹션별 잔여석 + 좌석 맵 | `GET /api/v1/reservations/seats/{eventId}`, `.../sections` |
| Reserve | `/events/:eventId/reserve` | 예약 대기열 등록 + 결제 진행 | `POST /api/v1/reservations`, `POST /api/v1/reservations/pay` |
| My Reservations | `/my` | 현재 userId의 결제/예약 이력 | **GET /api/v1/reservations/my?userId=** (신규 필요) |
| Profile | `/users/:id` | 사용자 조회/수정 | `GET/PATCH /api/v1/users/{id}` |

네비게이션(`Layout.tsx`의 `navItems`): `Events` / `My Reservations` / `Profile`.

## API 클라이언트 정렬

백엔드 표준 응답은 `{ status, data, message, code }`. 현재 `apiFetch<T>`는 바디를 그대로 `T`로 반환하므로 두 방향 중 하나를 택한다. 본 계획에서는 **래퍼 unwrap 도입**을 채택한다.

- `src/api/types.ts` 신설: `interface ApiResponse<T> { status: 'success'|'error'; data: T; message: string; code?: string }`
- `src/api/client.ts` 수정:
  - `apiFetch<T>`가 내부적으로 `ApiResponse<T>`를 파싱하고 `status === 'error'`이면 `message`와 `code`를 담은 Error를 throw, 성공 시 `data`만 반환
- 에러 코드 타입: 백엔드 `ErrorCode`(EVENT_NOT_OPEN, SEAT_ALREADY_RESERVED 등)를 문자열 리터럴 유니언으로 선언

## 작업 순서

> **크로스-프로젝트 조율 (2026-04-15)**: 루트 관리자 결정에 따라 `apiFetch` unwrap을 **단독 선행**으로 분리 병합한 뒤 나머지 페이지 작업을 진행한다. 백엔드 `event-listing-api.md`는 프론트와 병렬로 진행하며, Events/MyReservations는 DTO 동결된 mock 상태로 먼저 구현 → 백엔드 머지 후 `apiFetch` 교체 커밋으로 마감한다.

1. **의존성 점검**: 현재 의존성(`react-router-dom` v7, React 19)으로 충분. 추가 도입 없음.
2. **타입/클라이언트 정렬 (선행 독립 병합)** — `src/api/types.ts` 신설, `src/api/client.ts` unwrap 적용
3. **공통 컴포넌트 추가** — `src/components/` 하위에 `UserPicker`(헤더 내 userId 선택), `SeatMap`(섹션/좌석 클릭 가능 그리드), `SectionList`(잔여석 바)
4. **페이지 구현 (기존 페이지 삭제 후 추가)**
   - `pages/Events.tsx` — 이벤트 카드 목록
   - `pages/EventDetail.tsx` — 섹션 잔여석 + 좌석 맵 + 선택
   - `pages/Reserve.tsx` — 대기열 등록 → HOLD → 결제
   - `pages/MyReservations.tsx` — 이력
   - `pages/Profile.tsx` — 사용자 조회/수정
5. **라우트/네비 갱신** — `App.tsx` Route 트리 + `Layout.tsx` `navItems` 동시 수정
6. **기존 파일 정리** — `pages/{Dashboard,Services,Pods,Logs}.tsx` 삭제
7. **ARCHITECTURE.md / docs/service-specs/index.md 갱신** — 새 페이지 목록 반영
8. **Swagger UI로 계약 검증** — `http://localhost:8080/swagger-ui/index.html?urls.primaryName={서비스명}` 스키마와 TypeScript 인터페이스 일치 확인

## 의존성 / 선행 조건

- 백엔드 `event-listing-api.md` 완료 후 Events/MyReservations 페이지가 실데이터로 동작 가능. **선행 완료를 기다리지 않고**, mock 상태에서 페이지 구조부터 구현한 뒤 API 연결은 후속 커밋으로 분리한다.
- 백엔드 Swagger가 기동 중이어야 타입/스키마 검증 가능.

## 승인 필요 항목 (AGENTS.md 기준)

- `package.json` 의존성 추가 발생 시 승인 요청 (현 계획에는 없음)
- 라우트 경로 변경은 외부 링크 영향 범위 없음(내부 실습 프로젝트) → 운영자에게 변경 내역 보고만

## 검증 방법

- 각 페이지 `npm run dev` 상태에서 수동 스모크: Events → EventDetail → Reserve → (Payment 결과) → MyReservations 플로우 완주
- `npm run build` 통과 (tsc strict + vite build)
- `npm run lint` 무경고
- 백엔드 기동 시 실제 API 응답과 페이지 렌더 일치 확인 (Swagger UI 대조)

## 완료 처리

작업 완료 시 본 파일을 `frontend/docs/exec-plans/completed/`로 이동하고 `completed/index.md` 표에 요약 1줄을 추가한다.
