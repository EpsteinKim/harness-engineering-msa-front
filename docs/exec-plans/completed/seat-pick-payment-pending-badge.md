# SEAT_PICK 모드에서 PAYMENT_PENDING 좌석을 "선점됨"으로 표시

- **시작/완료일**: 2026-04-16
- **담당**: operator + claude
- **상태**: Completed

## 배경

백엔드는 HOLD 상태의 좌석을 enum 이름 그대로 `PAYMENT_PENDING`으로 응답에 담아 내려준다 (backend `SeatStatus.PAYMENT_PENDING`, 리네이밍 제안은 `payment-seat-state-fix.md` #5 — 승인 대기). 프론트 `SeatCacheStatus` 유니언은 `'AVAILABLE' | 'HELD' | 'RESERVED'`로 실제 응답과 불일치였고, `SeatMap`의 `statusClass` 룩업이 `PAYMENT_PENDING`에 매칭되지 않아 해당 좌석이 스타일 없이 렌더되고 있었다. SEAT_PICK 이벤트에서 사용자가 이미 선점된 좌석을 시각적으로 식별할 수 있도록 타입을 실제 응답에 정렬하고 "선점됨" 뱃지를 SEAT_PICK 모드 한정으로 표시한다.

## 사용자 결정

- 타입 정렬 전략: **HELD를 PAYMENT_PENDING으로 교체** (HELD는 제거)
- 적용 범위: **SEAT_PICK 모드만** (SECTION_SELECT에선 중립 회색)

## 변경 사항

### 1. `src/api/types.ts`

```diff
- export type SeatCacheStatus = 'AVAILABLE' | 'HELD' | 'RESERVED';
+ export type SeatCacheStatus = 'AVAILABLE' | 'PAYMENT_PENDING' | 'RESERVED';
```

### 2. `src/components/SeatMap.tsx`

- `SeatSelectionType` 임포트 추가
- Props에 `seatSelectionType?: SeatSelectionType` 추가
- `statusClass`에서 `HELD` 제거, `PAYMENT_PENDING` 키 추가 (기존 amber 스타일 이관)
- `cellClass(status, seatSelectionType)` 헬퍼 도입: `PAYMENT_PENDING`이면서 모드가 `SEAT_PICK`이 아니면 `RESERVED`와 동일한 회색 스타일 반환
- `SeatCell`에 `seatSelectionType` prop 전달 (memo 동등성 유지)
- `disabled` 조건(`seat.status !== 'AVAILABLE'`)은 불변 — PAYMENT_PENDING은 어느 모드에서든 클릭 불가

### 3. `src/pages/EventDetail.tsx`

- `eventsApi` 임포트 추가, `SeatSelectionType` 타입 임포트 추가
- `useEffect`의 `Promise.all`에 `eventsApi.get(eventId)` 추가 → `seatSelectionType` 상태에 저장
- `<SeatMap seatSelectionType={seatSelectionType ?? undefined} ... />` prop 전달
- 범례: "선점됨" 항목은 `seatSelectionType === 'SEAT_PICK'`일 때만 렌더. "선택 가능 / 예약 완료"는 공통 유지

## 검증

- `npm run build` ✓ (tsc strict + vite build 성공)
- `npm run lint` ✓ (0건)
- 수동 확인 필요 (백엔드 기동 시): SEAT_PICK 이벤트에서 다른 사용자가 HOLD 중인 좌석 → 황색 "선점됨" 비활성 표시 + 범례 노출. SECTION_SELECT 이벤트 → PAYMENT_PENDING 좌석 회색 비활성 + 범례 "선점됨" 숨김.

## 관련

- 보류 중인 폴링 계획: [../active/seat-pick-queue-polling.md](../active/seat-pick-queue-polling.md) — 백엔드 `payment-seat-state-fix.md` #1 (큐 포지션 GET) 머지 후 재개.
- 백엔드 enum 리네이밍(#5)이 추후 승인되어 `HELD`로 바뀌면 `SeatCacheStatus`와 `SeatMap`의 `PAYMENT_PENDING` 키를 다시 교체해야 함.
