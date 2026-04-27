# Page Specs Index

> 각 페이지의 상세 명세. 페이지별 역할, 주요 데이터, 연동 API, 의존 관계를 정의한다.
> (프론트엔드는 마이크로서비스 대신 "페이지"를 명세 단위로 삼되, 디렉터리명은 백엔드와의 일관성을 위해 `service-specs/`를 유지한다.)

## 페이지 목록

| 페이지 | 경로 | 파일 | 상태 | 사용 API |
|--------|------|------|------|----------|
| Events | `/`, `/events` | `src/pages/Events.tsx` | API 연동 완료 | `eventsApi.list(status='OPEN')` |
| EventDetail | `/events/:eventId` | `src/pages/EventDetail.tsx` | API 연동 완료 | `seatsApi.sections(eventId)`, `seatsApi.map(eventId)` |
| Reserve | `/events/:eventId/reserve` | `src/pages/Reserve.tsx` | API 연동 완료 | `reservationsApi.enqueue(body)` |
| WaitingRoom | `/events/:eventId/waiting` | `src/pages/WaitingRoom.tsx` | API 연동 완료 | `reservationsApi.queuePosition(...)`, `reservationsApi.cancel(...)` |
| PaymentPage | `/events/:eventId/pay` | `src/pages/PaymentPage.tsx` | API 연동 완료 | `reservationsApi.pay(body)`, `reservationsApi.sagaStatus(sagaId)` |
| MyReservations | `/my` | `src/pages/MyReservations.tsx` | API 연동 완료 | `reservationsApi.my(userId)` |
| Profile | `/users/:id` | `src/pages/Profile.tsx` | API 연동 완료 | `usersApi.get(id)`, `usersApi.update(id, body)` |
| NotFound | `*` | `src/pages/NotFound.tsx` | - | - |

## 페이지별 요약

### Events (랜딩)
- 진행 중(`OPEN`) 이벤트 카드 목록. 포스터 그라디언트 + 날짜 스탬프 + 잔여석(`remainingSeats <= 10` 시 "마감 임박" 뱃지).
- 카드 클릭 → `/events/:eventId`.

#### API 입출력 예시

**`eventsApi.list('OPEN')`** — `GET /api/v1/reservations/events?status=OPEN`

요청: query string `status=OPEN`

```json
// 응답 (ApiResponse<EventSummaryResponse[]>)
{
  "status": "success",
  "data": [
    {
      "id": 1,
      "name": "2026 봄 콘서트",
      "eventTime": "2026-05-01T18:00:00",
      "status": "OPEN",
      "ticketOpenTime": "2026-04-20T10:00:00",
      "ticketCloseTime": "2026-04-30T23:59:59",
      "seatSelectionType": "SEAT_PICK",
      "remainingSeats": 120
    }
  ],
  "message": "success"
}
```

### EventDetail
- 상단: 브레드크럼 + 페이지 타이틀.
- 1단 섹션 리스트 (`SectionList`) — 섹션 잔여석 바 + 가격, 매진 섹션 disabled.
- 2단 좌석 맵 (`SeatMap`) — STAGE 인디케이터 + 범례(선택 가능/선점됨/예약 완료) + 섹션 필터 반영.
- 하단 스티키 액션바: 선택된 좌석/섹션 요약 + 가격 + "예매 진행" CTA.
- 좌석 선택 vs 섹션 선택 배타: 섹션 먼저 선택 시 `selectedSeatId=null`, 좌석 선택 시 `selectedSection` 유지.
- CTA → `/events/:eventId/reserve?seatId=...` 또는 `?section=...`.

#### API 입출력 예시

**`seatsApi.sections(eventId)`** — `GET /api/v1/reservations/seats/{eventId}/sections`

```json
// 응답 (ApiResponse<SectionAvailabilityResponse[]>)
{
  "status": "success",
  "data": [
    { "section": "A", "availableCount": 45, "totalCount": 50, "priceAmount": 110000 },
    { "section": "B", "availableCount": 0, "totalCount": 80, "priceAmount": 88000 }
  ],
  "message": "success"
}
```

**`seatsApi.map(eventId, section?)`** — `GET /api/v1/reservations/seats/{eventId}?section=A`

```json
// 응답 (ApiResponse<SeatMapEntry[]>)
{
  "status": "success",
  "data": [
    { "seatId": 101, "section": "A", "seatNumber": "A-1", "status": "AVAILABLE", "priceAmount": 110000 },
    { "seatId": 102, "section": "A", "seatNumber": "A-2", "status": "PAYMENT_PENDING", "priceAmount": 110000 },
    { "seatId": 103, "section": "A", "seatNumber": "A-3", "status": "RESERVED", "priceAmount": 110000 }
  ],
  "message": "success"
}
```

### Reserve
- 예매 확인 + 대기열 등록 전용 페이지 (결제 로직은 PaymentPage로 분리).
- 우측 사이드바: 점선 티켓 스터브 카드 (이벤트/선택/사용자 요약).
- "대기열 등록" 버튼 → `reservationsApi.enqueue(...)` → 성공 시 `/events/:eventId/waiting`으로 이동.
- userId 미선택 / 좌석·섹션 미선택 시 amber 안내 배너.

#### API 입출력 예시

**`reservationsApi.enqueue(body)`** — `POST /api/v1/reservations`

```json
// 요청 (ReservationRequest)
{ "userId": "42", "eventId": 1, "seatId": 101 }
// 또는 섹션 선택: { "userId": "42", "eventId": 1, "section": "A" }

// 응답 (ApiResponse<EnqueueResponse>)
{
  "status": "success",
  "data": { "userId": "42", "position": 3 },
  "message": "success"
}
```

### WaitingRoom
- 좌석 배정 대기 화면. 3초 간격 큐 포지션 폴링(`usePolling`).
- 순번 표시 + "좌석을 배정하고 있습니다" 메시지 + 펄스 애니메이션.
- `inQueue: false` → 자동으로 `/events/:eventId/pay`로 이동.
- "대기 취소" 버튼 → `reservationsApi.cancel(...)` → 이벤트 상세로 복귀.

#### API 입출력 예시

**`reservationsApi.queuePosition(eventId, userId)`** — `GET /api/v1/reservations/queue/{eventId}/{userId}`

```json
// 응답 (ApiResponse<QueuePositionResponse>)
{
  "status": "success",
  "data": { "position": 3, "inQueue": true },
  "message": "success"
}
```

### PaymentPage
- HOLD 카운트다운(10분) + 결제 수단 선택 + 결제.
- 마운트 시 `reservationsApi.my(userId)`로 배정된 좌석 정보 로드 (`paymentStatus === 'PENDING'` 필터).
- 결제 → `reservationsApi.pay(...)` → sagaId 수신 → 3초 간격 Saga 상태 폴링(`usePolling`).
- `step: COMPLETED` → 완료 카드 + "내 티켓 보기" CTA.
- `step: COMPENSATED` → 실패/만료/취소 안내 + "다시 시도" CTA.
- 카운트다운 만료 → 이벤트 상세로 자동 이동.

#### API 입출력 예시

**`reservationsApi.pay(body)`** — `POST /api/v1/reservations/pay`

```json
// 요청 (PaymentRequest)
{ "userId": 42, "eventId": 1, "method": "CARD" }

// 응답 (ApiResponse<PayResult>) — 202 Accepted
{
  "status": "success",
  "data": { "seatId": 101, "sagaId": 1 },
  "message": "결제 요청이 접수되었습니다"
}
```

**`reservationsApi.sagaStatus(sagaId)`** — `GET /api/v1/reservations/saga/{sagaId}`

```json
// 응답 (ApiResponse<SagaStatusResponse>)
{
  "status": "success",
  "data": {
    "sagaId": 1, "eventId": 1, "userId": 42, "seatId": 101,
    "paymentId": 100, "step": "COMPLETED", "status": "COMPLETED"
  },
  "message": "success"
}
// step: SEAT_HELD → PAYMENT_CREATED → PAYMENT_PROCESSING → COMPLETED | COMPENSATED
// status: IN_PROGRESS | COMPLETED | FAILED | EXPIRED | CANCELLED
```

### MyReservations
- 상단에 `userId = N` 표시. userId 미선택 시 amber 안내.
- 티켓 스터브 카드 리스트: 좌측 컬러 블록(섹션 + 좌석 번호), 중앙 이벤트 이름/결제 상태 뱃지/공연 시간·확정 시각·paymentId, 우측 금액.
- `paymentStatus`에 따라 결제 완료(emerald) / 결제 대기(amber) / 결제 실패(red) 뱃지.

#### API 입출력 예시

**`reservationsApi.my(userId)`** — `GET /api/v1/reservations/my?userId=42`

```json
// 응답 (ApiResponse<MyReservationItem[]>)
{
  "status": "success",
  "data": [
    {
      "eventId": 1,
      "eventName": "2026 봄 콘서트",
      "eventTime": "2026-05-01T18:00:00",
      "seatId": 101,
      "seatNumber": "A-1",
      "section": "A",
      "priceAmount": 110000,
      "paymentId": 7,
      "paymentStatus": "SUCCEEDED",
      "reservedAt": "2026-04-20T10:05:30"
    }
  ],
  "message": "success"
}
```

### Profile
- `userId`를 path param으로 조회. Layout 헤더의 Profile 버튼이 `/users/${userId}`로 이동.
- 이메일/이름 입력 폼. 변경 항목만 PATCH payload에 포함.
- 저장 결과를 로컬 state에 반영, 성공 시 "저장되었습니다" notice.

#### API 입출력 예시

**`usersApi.get(id)`** — `GET /api/v1/users/42`

```json
// 응답 (ApiResponse<UserResponse>)
{
  "status": "success",
  "data": { "id": 42, "email": "user@example.com", "name": "김철수" },
  "message": "success"
}
```

**`usersApi.update(id, body)`** — `PATCH /api/v1/users/42`

```json
// 요청 (UserUpdateRequest) — 변경 필드만 포함
{ "name": "김영희" }

// 응답 (ApiResponse<UserResponse>)
{
  "status": "success",
  "data": { "id": 42, "email": "user@example.com", "name": "김영희" },
  "message": "success"
}
```

### NotFound
- 존재하지 않는 경로 접근 시 표시.
- 한글 안내 메시지 + "공연 목록으로 돌아가기" CTA.
- API 호출 없음.

## 공통 UX 규칙

- userId 미선택 상태에서 `/my`, `/events/:id/reserve` 접근 시 amber 안내 배너로 가드.
- 모든 API 에러는 `ApiError` catch 후 `message` (있으면 한글) 표시.
- `busy` / `loading` 플래그로 이중 클릭 방지 (POST/PATCH는 dedup 대상이 아니므로 호출부에서 처리).

## 에러 코드별 UX 매핑

`ApiError.code` 값에 따른 페이지별 사용자 경험 매핑. 현재 구현에서는 백엔드가 내려주는 `ApiError.message`(한글)를 그대로 표시하며, 향후 `code`로 분기해 프론트 고정 메시지를 출력하는 방식으로 전환할 수 있다.

| ErrorCode | 발생 페이지 | 사용자 메시지 | UI 동작 |
|-----------|------------|-------------|---------|
| `EVENT_NOT_OPEN` | EventDetail, Reserve | 해당 이벤트는 현재 예매할 수 없습니다 | 에러 배너 (red) |
| `NO_REMAINING_SEATS` | EventDetail, Reserve | 잔여 좌석이 없습니다 | 에러 배너 + CTA 비활성화 |
| `INVALID_REQUEST` | Reserve, Profile | 요청 형식이 올바르지 않습니다 | 에러 배너 (red) |
| `INVALID_SECTION` | EventDetail, Reserve | 유효하지 않은 섹션입니다 | 에러 배너 (red) |
| `SEAT_NOT_FOUND` | EventDetail, Reserve | 해당 좌석을 찾을 수 없습니다 | 에러 배너 (red) |
| `SEAT_ALREADY_RESERVED` | EventDetail, Reserve | 이미 예약된 좌석입니다 | 에러 배너 + 좌석 맵 갱신 |
| `SEAT_UNAVAILABLE` | EventDetail, Reserve | 선택할 수 없는 좌석입니다 | 에러 배너 + 좌석 맵 갱신 |
| `SECTION_FULL` | EventDetail, Reserve | 해당 섹션이 매진되었습니다 | 에러 배너 + 섹션 disabled |
| `ALREADY_IN_QUEUE` | Reserve | 이미 대기열에 등록되어 있습니다 | 에러 배너 (amber) |
| `QUEUE_NOT_FOUND` | Reserve | 대기열 정보를 찾을 수 없습니다 | 에러 배너 (red) |
| `USER_NOT_FOUND` | Profile | 사용자를 찾을 수 없습니다 | 에러 메시지 표시 |
| `PAYMENT_PENDING_NOT_FOUND` | Reserve | 결제 대기 정보를 찾을 수 없습니다 | 에러 배너 (red) |
| `PAYMENT_FAILED` | Reserve | 결제에 실패했습니다 | `failed` 스텝 전환 + 재시도 CTA |
