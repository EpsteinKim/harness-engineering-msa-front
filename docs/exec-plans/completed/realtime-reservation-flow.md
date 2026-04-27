# 실시간 예약 플로우 + Saga 연동

- **시작일**: 2026-04-25
- **담당**: operator + claude
- **상태**: Completed
- **완료일**: 2026-04-26

## 배경

백엔드에서 Saga 오케스트레이션을 도입했다. POST /pay 응답에 sagaId가 포함되고, GET /reservations/saga/{sagaId}로 결제 진행 상태를 조회할 수 있다. 프론트엔드도 이에 맞춰 비동기 결제 플로우를 구현해야 한다.

## 백엔드 API 변경사항

### POST /api/v1/reservations/pay

```json
// 요청
{ "userId": 1, "eventId": 1, "method": "CARD" }

// 응답 (202 Accepted)
{
  "status": "success",
  "data": { "seatId": 10, "sagaId": 1 },
  "message": "결제 요청이 접수되었습니다"
}
```

### GET /api/v1/reservations/saga/{sagaId} (신규)

```json
// 응답
{
  "status": "success",
  "data": {
    "sagaId": 1,
    "eventId": 1,
    "userId": 1,
    "seatId": 10,
    "paymentId": 100,
    "step": "COMPLETED",
    "status": "COMPLETED"
  }
}
```

**step 값:**
- `SEAT_HELD` → 좌석 배정 완료, 결제 생성 대기
- `PAYMENT_CREATED` → 결제 대기 중 (사용자가 /pay 가능)
- `PAYMENT_PROCESSING` → 결제 처리 중
- `COMPLETED` → 결제 성공, 예약 확정
- `COMPENSATED` → 보상 완료 (실패/만료/취소)

**status 값:**
- `IN_PROGRESS` → 진행 중
- `COMPLETED` → 성공
- `FAILED` → 결제 실패
- `EXPIRED` → 시간 초과
- `CANCELLED` → 사용자 취소

## 플로우 변경

### 현재

```
이벤트 선택 → 좌석/구역 선택 → POST /reservations → 바로 결제 버튼
```

### 변경

```
이벤트 선택 → 좌석/구역 선택 → POST /reservations
→ 대기 화면 (폴링: GET /reservations/queue/{eventId}/{userId})
  → inQueue: false → 좌석 배정 완료
→ 결제 페이지 (결제 수단 선택 + HOLD 카운트다운)
  → POST /reservations/pay → sagaId 수신
  → 결제 결과 폴링 (GET /reservations/saga/{sagaId})
    → step: COMPLETED → 성공 화면
    → step: COMPENSATED + status: FAILED → 실패 안내
    → step: COMPENSATED + status: EXPIRED → 시간 초과 안내
```

## 구현 항목

### 1. API 타입 추가 (src/api/types.ts)

```typescript
interface SagaStatusResponse {
    sagaId: number;
    eventId: number;
    userId: number;
    seatId: number;
    paymentId: number | null;
    step: 'SEAT_HELD' | 'PAYMENT_CREATED' | 'PAYMENT_PROCESSING' | 'COMPLETED' | 'COMPENSATED';
    status: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'EXPIRED' | 'CANCELLED';
}

// PaymentOrchestrationResult 변경
interface PayResult {
    seatId: number;
    sagaId: number;
}
```

### 2. API 함수 추가 (src/api/api.ts)

```typescript
export const reservationsApi = {
    // 기존 유지...

    pay: (body: PaymentRequest) =>
        apiFetch<PayResult>('/api/v1/reservations/pay', { method: 'POST', body: JSON.stringify(body) }),

    sagaStatus: (sagaId: number) =>
        apiFetch<SagaStatusResponse>(`/api/v1/reservations/saga/${sagaId}`),
};
```

### 3. usePolling 훅 (src/hooks/usePolling.ts)

여러 페이지에서 폴링을 사용하므로 공통 훅으로 추출.

```typescript
function usePolling<T>(
    fetcher: () => Promise<T>,
    intervalMs: number,
    options?: { enabled?: boolean; onSuccess?: (data: T) => void }
): { data: T | null; loading: boolean; error: Error | null }
```

### 4. WaitingRoom 페이지 (src/pages/WaitingRoom.tsx)

```
경로: /events/:eventId/waiting
역할: enqueue 후 좌석 배정 대기

UI:
  - 로딩 스피너 + "좌석을 배정하고 있습니다..."
  - 취소 버튼

동작:
  - 3초 간격 폴링: GET /reservations/queue/{eventId}/{userId}
  - inQueue: false → /events/:eventId/pay로 이동
  - 취소 클릭 → DELETE /reservations/queue/{eventId}/{userId} → 이벤트 상세로 복귀
```

### 5. PaymentPage 페이지 (src/pages/PaymentPage.tsx)

```
경로: /events/:eventId/pay
역할: 결제 수단 선택 + 결제 + 결과 대기

UI:
  - 배정된 좌석 정보 (좌석번호, 구역, 가격)
  - 결제 수단 선택 (CARD, BANK_TRANSFER)
  - 결제하기 버튼
  - HOLD 남은 시간 카운트다운 (10분)

결제 흐름:
  1. 결제하기 클릭 → POST /reservations/pay → sagaId 수신
  2. 결과 폴링: GET /reservations/saga/{sagaId} (3초 간격)
     - step: COMPLETED → 성공 화면 (paymentId 표시)
     - step: COMPENSATED → 실패/만료 안내
  3. HOLD 카운트다운 0 → "결제 시간이 만료되었습니다" → 이벤트로 복귀
```

### 6. Reserve.tsx 변경

- 결제 로직 분리 (PaymentPage로 이동)
- enqueue 성공 후 → /events/:eventId/waiting으로 이동

### 7. EventDetail.tsx 변경

- 좌석 맵 10초 간격 폴링 (다른 사용자의 선점 반영)

### 8. 라우팅 추가 (App.tsx)

```
/events/:eventId/waiting → WaitingRoom
/events/:eventId/pay → PaymentPage
```

## 에러 처리

| 상황 | 처리 |
|------|------|
| HOLD 만료 | "결제 시간이 만료되었습니다" → 이벤트 상세로 이동 |
| 결제 실패 (status: FAILED) | "결제에 실패했습니다" → 재시도 또는 이벤트로 복귀 |
| 좌석 선점 실패 | "이미 선택된 좌석입니다" → 좌석 맵 갱신 |
| 네트워크 에러 | 폴링 실패 시 재시도, 3회 연속 실패 시 안내 |

## 파일 구성

```
src/
├── api/
│   ├── api.ts          (변경: sagaStatus 추가, pay 응답 타입 변경)
│   └── types.ts        (변경: SagaStatusResponse, PayResult 추가)
├── hooks/
│   └── usePolling.ts   (신규)
├── pages/
│   ├── WaitingRoom.tsx  (신규)
│   ├── PaymentPage.tsx  (신규)
│   ├── Reserve.tsx      (변경: 결제 로직 분리)
│   └── EventDetail.tsx  (변경: 좌석 맵 폴링)
└── App.tsx             (변경: 라우팅 추가)
```

## 구현 순서

1. types.ts + api.ts 업데이트
2. usePolling 훅 작성
3. WaitingRoom 구현
4. PaymentPage 구현
5. Reserve.tsx 결제 분리
6. EventDetail.tsx 좌석 맵 폴링
7. App.tsx 라우팅 추가
8. Layout.tsx navItems 확인
