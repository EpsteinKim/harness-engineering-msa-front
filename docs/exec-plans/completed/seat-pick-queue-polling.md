# SEAT_PICK 대기열 순번 폴링 + 자동 결제 진행

- **시작일**: 2026-04-16
- **완료일**: 2026-04-16
- **담당**: operator + claude
- **상태**: Completed
- **관련 백엔드 계획**: [../../../../backend/docs/exec-plans/active/payment-seat-state-fix.md](../../../../backend/docs/exec-plans/active/payment-seat-state-fix.md) (#1 큐 포지션 GET 머지 완료)

## 구현 요약 (2026-04-16 완료)

- `src/api/types.ts`: `QueuePositionResponse { position, inQueue }` 추가
- `src/api/api.ts`: `reservationsApi.queuePosition(eventId, userId)` 추가 — `GET /api/v1/reservations/queue/{eventId}/{userId}`
- `src/components/useQueuePolling.ts` 신설: 2초 간격 `setInterval` + 즉시 1회 호출. `enabled=false` 또는 `userId=null`이면 타이머 비가동. `done`은 `enabled && !inQueue`로 **파생값**(ESLint `react-hooks/set-state-in-effect` 회피). 에러는 state에 저장하되 폴링 계속.
- `src/pages/Reserve.tsx`: 상태머신을 `idle | enqueued | paying | paid | failed` 5단계로 재구성. `seatId`가 있으면 SEAT_PICK으로 판별(query param 기반, 별도 API 호출 없음). SEAT_PICK은 `enqueue` → `enqueued`(폴링) → `done` 시 `seatsApi.map`으로 좌석 검증 → `PAYMENT_PENDING`이면 `paying`, 아니면 `failed`. SECTION_SELECT는 `enqueue` → `paying` 직행. Stepper는 3칸("예매 신청/결제/완료")을 유지하고 `enqueued`·`paying`·`failed`를 2번째 칸에 매핑.
- `src/pages/MyReservations.tsx`: `paymentStatus === null`인 항목은 amber "결제 대기(HOLD)" 뱃지 표시.
- 검증: `npm run build` ✓, `npm run lint` 0건.

## 배경

현재 `src/pages/Reserve.tsx`는 `reservationsApi.enqueue()` 응답의 `position`을 한 번만 표시하고, 사용자가 수동으로 "결제 진행" 버튼을 눌러야 Step 2(결제 수단 선택)로 전환된다. SEAT_PICK 예매는 순번이 도래하면 `reserve-service` 스케줄러가 Seat 상태를 `PAYMENT_PENDING`으로 전환한다. UI가 이를 감지하지 못하므로 사용자는 언제 결제 버튼이 유효해지는지 알 수 없다.

사용자 결정: **SEAT_PICK 모드에 한해** 순번을 2초 간격으로 폴링하고, 내 차례가 되면(또는 큐에서 사라지면) **자동으로 좌석 유효성을 확인한 뒤 Step 2로 진행**한다. SECTION_SELECT는 기존 수동 플로우를 유지한다.

## 선행 조건

- 백엔드 `payment-seat-state-fix.md`의 **#1 (큐 포지션 GET 엔드포인트)** 선행 필요. 머지 전까지는 본 계획의 API 연동부를 진행할 수 없다.
- 백엔드 **#2 (`reservedAt` 설정 시점 정정)** 이후 `MyReservationItem.reservedAt`은 HOLD 단계에서 `null`이 된다. 프론트 `MyReservations.tsx` 표시 로직은 이미 optional이므로 별도 조치 불필요지만 UI 확인 필요.

## 작업 범위

### 1. 타입 / API 함수 추가

- `src/api/types.ts`
  - `interface QueuePositionResponse { position: number | null; inQueue: boolean }`
- `src/api/api.ts`
  - `reservationsApi.queuePosition(eventId: number, userId: string): Promise<QueuePositionResponse>`
    - 내부 구현: `apiFetch<QueuePositionResponse>(\`/api/v1/reservations/queue/\${eventId}/\${userId}\`)`

### 2. 폴링 훅 신설

- 신규 파일: `src/components/useQueuePolling.ts`
- 시그니처: `useQueuePolling(eventId: number, userId: string | null, enabled: boolean): { position: number | null; inQueue: boolean; error: ApiError | null; done: boolean }`
- 동작:
  - `enabled === false` 또는 `userId === null`이면 타이머 기동하지 않음
  - `setInterval` 2초, 즉시 1회 호출 포함
  - 각 tick에서 `reservationsApi.queuePosition()` 호출 → state 갱신
  - 종료 조건(`done=true`): `inQueue === false` **또는** `position === 0`
  - cleanup: 컴포넌트 언마운트 / deps 변경 시 `clearInterval`
  - 중복 호출 안전성: `apiFetch`의 in-flight dedup이 동일 GET을 병합하므로 StrictMode 이중 마운트에서도 문제 없음
- 에러 처리: `ApiError` 캐치 → `error` state에 저장, 폴링은 계속(서버 일시 오류 내성)

### 3. `Reserve.tsx` 플로우 보강

- SEAT_PICK 모드 판별: 이벤트 상세에서 받은 `seatSelectionType === 'SEAT_PICK'` 또는 query param에 `seatId`가 있는 경우로 판단
- `enqueued` 단계에 진입하면 `useQueuePolling(eventId, userId, seatSelectionType === 'SEAT_PICK')` 가동
- `done === true`가 되는 순간:
  1. `seatsApi.map(eventId)`로 좌석 맵 재조회
  2. 선택한 `seatId`의 엔트리를 찾아 검증
     - 없음 / `status !== 'PAYMENT_PENDING'` / 내가 아닌 다른 사람의 소유 → `failed` 단계로 전환, 메시지: "선택한 좌석이 유효하지 않습니다. 다른 좌석을 선택해 주세요."
     - 정상(내 `PAYMENT_PENDING`) → Step 2(`paying`) 자동 전환, 결제 수단 선택 UI 활성화
- SECTION_SELECT 모드는 기존 수동 흐름 유지 (폴링 미적용)

### 4. UI 요소

- `enqueued` 화면 (SEAT_PICK일 때)
  - "예상 순번: N" (N은 폴링 값) + "내 차례가 되면 자동으로 결제 단계로 이동합니다" 안내
  - `position === 0` 순간 "내 차례입니다 — 좌석 확인 중…" 스피너 (자동 진행 전 과도기)
  - 폴링 에러 발생 시 "연결 상태를 확인하는 중입니다" 작은 회색 문구 (실패가 아니라 재시도 중임을 시사)
- SECTION_SELECT는 기존 UI 유지

### 5. `MyReservations.tsx` null 뱃지 보강

현재 `paymentStatus === null`일 때 뱃지가 표시되지 않는 것으로 보인다. 백엔드 `payment-seat-state-fix.md` #2 이후 `reservedAt`도 null일 수 있어 표시 일관성을 정리한다.

- `paymentStatus === null`인 항목: amber 뱃지 "결제 대기(HOLD)" + `reservedAt` 없음 처리
- 기존 SUCCEEDED/PENDING/FAILED 뱃지는 유지

### 6. API 호출 규약 준수 (CLAUDE.md)

- 페이지에서 URL 문자열이나 `setInterval`을 직접 쓰지 않는다 — 모두 `reservationsApi.queuePosition` + `useQueuePolling` 경유
- 에러는 `ApiError`로만 다룬다

### 7. 의존성 변경

없음. `setInterval`로 충분.

## 승인 필요 항목 (AGENTS.md 기준)

- 의존성·환경변수·라우트 경로 변경 없음 → 승인 불필요

## 검증 방법

- `npm run build` / `npm run lint` 무경고
- `npm run dev` 상태에서 백엔드 기동 + 신규 `/queue/{eventId}/{userId}` 머지된 환경:
  - SEAT_PICK 이벤트에서 enqueue → 2초마다 "예상 순번" 감소 확인 (네트워크 탭에 2초 간격 GET 호출)
  - 스케줄러가 내 좌석을 `PAYMENT_PENDING`으로 전환하는 순간 UI가 자동으로 Step 2로 넘어가는지 확인
  - Step 2 도달 후 정상 결제 완주
- 좌석 강제 무효화(DB 수동 변경으로 `status=AVAILABLE`) 후: `failed` 단계로 전환 + 메시지 표시
- 페이지 이탈 시 네트워크 탭에서 폴링 중단(추가 GET 없음) 확인
- SECTION_SELECT 모드에서는 폴링이 시작되지 않음을 확인 (네트워크 탭)

## 완료 처리

작업 완료 시 본 파일을 `frontend/docs/exec-plans/completed/`로 이동하고 `completed/index.md` 표에 요약 1행 추가.
