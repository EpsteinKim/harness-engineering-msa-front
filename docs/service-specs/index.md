# Page Specs Index

> 각 페이지의 상세 명세. 페이지별 역할, 주요 데이터, 연동 API, 의존 관계를 정의한다.
> (프론트엔드는 마이크로서비스 대신 "페이지"를 명세 단위로 삼되, 디렉터리명은 백엔드와의 일관성을 위해 `service-specs/`를 유지한다.)

## 페이지 목록

| 페이지 | 경로 | 파일 | 상태 | 사용 API |
|--------|------|------|------|----------|
| Events | `/`, `/events` | `src/pages/Events.tsx` | API 연동 완료 | `eventsApi.list(status='OPEN')` |
| EventDetail | `/events/:eventId` | `src/pages/EventDetail.tsx` | API 연동 완료 | `seatsApi.sections(eventId)`, `seatsApi.map(eventId)` |
| Reserve | `/events/:eventId/reserve` | `src/pages/Reserve.tsx` | API 연동 완료 | `reservationsApi.enqueue(body)`, `reservationsApi.pay(body)` |
| MyReservations | `/my` | `src/pages/MyReservations.tsx` | API 연동 완료 | `reservationsApi.my(userId)` |
| Profile | `/users/:id` | `src/pages/Profile.tsx` | API 연동 완료 | `usersApi.get(id)`, `usersApi.update(id, body)` |

## 페이지별 요약

### Events (랜딩)
- 진행 중(`OPEN`) 이벤트 카드 목록. 포스터 그라디언트 + 날짜 스탬프 + 잔여석(`remainingSeats <= 10` 시 "마감 임박" 뱃지).
- 카드 클릭 → `/events/:eventId`.

### EventDetail
- 상단: 브레드크럼 + 페이지 타이틀.
- 1단 섹션 리스트 (`SectionList`) — 섹션 잔여석 바 + 가격, 매진 섹션 disabled.
- 2단 좌석 맵 (`SeatMap`) — STAGE 인디케이터 + 범례(선택 가능/선점됨/예약 완료) + 섹션 필터 반영.
- 하단 스티키 액션바: 선택된 좌석/섹션 요약 + 가격 + "예매 진행" CTA.
- 좌석 선택 vs 섹션 선택 배타: 섹션 먼저 선택 시 `selectedSeatId=null`, 좌석 선택 시 `selectedSection` 유지.
- CTA → `/events/:eventId/reserve?seatId=...` 또는 `?section=...`.

### Reserve
- 3단계 스텝퍼: 예매 신청 → 결제 → 완료 (실패 시 빨간 스텝).
- 우측 사이드바: 점선 티켓 스터브 카드 (이벤트/선택/사용자 요약).
- Step 1 `idle`: "대기열 등록" 버튼 → `reservationsApi.enqueue({ userId: String(userId), eventId, seatId?, section? })`. 응답 `position`으로 순번 표시.
- Step 2 `enqueued`: 결제 수단 선택(CARD/BANK_TRANSFER/POINTS) → `reservationsApi.pay({ userId, eventId, method })`.
- Step 3 `paid`: 성공 시 paymentId 노출 + "내 티켓 보기" / "다른 공연 보기" CTA.
- `failed`: `PaymentOrchestrationResult.message` 표시 + "다시 시도" → `/events/:eventId`.
- userId 미선택 / 좌석·섹션 미선택 시 amber 안내 배너.

### MyReservations
- 상단에 `userId = N` 표시. userId 미선택 시 amber 안내.
- 티켓 스터브 카드 리스트: 좌측 컬러 블록(섹션 + 좌석 번호), 중앙 이벤트 이름/결제 상태 뱃지/공연 시간·확정 시각·paymentId, 우측 금액.
- `paymentStatus`에 따라 결제 완료(emerald) / 결제 대기(amber) / 결제 실패(red) 뱃지.

### Profile
- `userId`를 path param으로 조회. Layout 헤더의 Profile 버튼이 `/users/${userId}`로 이동.
- 이메일/이름 입력 폼. 변경 항목만 PATCH payload에 포함.
- 저장 결과를 로컬 state에 반영, 성공 시 "저장되었습니다" notice.

## 공통 UX 규칙

- userId 미선택 상태에서 `/my`, `/events/:id/reserve` 접근 시 amber 안내 배너로 가드.
- 모든 API 에러는 `ApiError` catch 후 `message` (있으면 한글) 표시.
- `busy` / `loading` 플래그로 이중 클릭 방지 (POST/PATCH는 dedup 대상이 아니므로 호출부에서 처리).
