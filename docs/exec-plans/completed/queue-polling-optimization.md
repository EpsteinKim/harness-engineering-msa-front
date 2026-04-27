# 대기열 부하 테스트 시 프론트엔드 문제점 분석

> 백엔드 enqueue 부하테스트(20K TPS) 시 프론트엔드에서 발생하는 문제점 분석.
> 백엔드 최적화 계획: `backend/docs/exec-plans/` 참조.

---

## Context

백엔드에서 `remainingSeats` 감소가 파이프라인 끝에서만 일어나고(1-2초 지연), Kafka Consumer concurrency=1(처리량 200 TPS)인 상태에서 프론트엔드의 폴링 패턴이 부하를 악화시키는 구조.

---

## 문제점 목록

### F1. 공격적인 폴링 주기 + 백오프 없음 (가장 치명적)

| 페이지 | 폴링 대상 | 주기 | 100명 동시 접속 시 |
|--------|----------|------|-------------------|
| WaitingRoom.tsx | `/queue/{eventId}/{userId}` | **3초** | **33 req/s** |
| PaymentPage.tsx | `/saga/{sagaId}` | **3초** | **33 req/s** |
| EventDetail.tsx | `/seats/{eventId}` | 10초 | 10 req/s |
| MyReservations.tsx | `/saga/{sagaId}` + `/my` | **3초** | 33+ req/s |

**문제:** `usePolling` 훅(`hooks/usePolling.ts`)에 **지수 백오프(exponential backoff)가 없다.**
에러 발생 시에도 동일한 3초 간격으로 계속 폴링 → 백엔드가 느려질수록 더 많은 요청이 쌓임 (cascading failure).

**관련 파일:**
- `src/hooks/usePolling.ts`
- `src/pages/WaitingRoom.tsx:16-28`
- `src/pages/PaymentPage.tsx:80-105`

### F2. 잔여석 표시가 갱신되지 않음

`Events.tsx`에서 이벤트 목록의 `remainingSeats`는 **최초 로드 시 1회만** 가져온다.
이후 다른 유저가 enqueue해서 잔여석이 줄어도 화면에는 구 값이 표시된다.

**백엔드 병목과 결합 시:** 백엔드에서 remainingSeats가 늦게 감소 + 프론트에서 갱신 안 함 = 유저가 이미 매진된 이벤트에 진입 → `NO_REMAINING_SEATS` 에러 → 나쁜 UX.

**관련 파일:**
- `src/pages/Events.tsx:34-53`

### F3. WaitingRoom → PaymentPage 전환 시 레이스 컨디션

```
WaitingRoom: inQueue=false 감지 → navigate('/events/{id}/pay')
PaymentPage: useEffect → reservationsApi.my(userId) → find(paymentStatus='PENDING')
```

**문제:** WaitingRoom에서 `inQueue=false`가 되는 시점과 PaymentPage에서 reservation을 조회하는 시점 사이에 갭이 있다.
Saga 시작이 느리면(Kafka 파이프라인 지연) PaymentPage에서 "결제 대기 중인 예약을 찾을 수 없습니다" 에러가 표시된다.

**관련 파일:**
- `src/pages/WaitingRoom.tsx:23-27`
- `src/pages/PaymentPage.tsx:39-63`

### F4. 요청 타임아웃 없음

`api/client.ts`의 `apiFetch`에 타임아웃이 설정되어 있지 않다.
백엔드가 느려지면 요청이 무한 대기 → UI가 멈춤 → 유저가 새로고침 → 중복 요청 폭탄.

**관련 파일:**
- `src/api/client.ts`

### F5. Saga 폴링 무한 루프 가능성

PaymentPage에서 saga status 폴링은 `COMPLETED` 또는 `COMPENSATED`일 때만 멈춘다.
만약 saga가 `EXPIRED` 상태에서 `COMPENSATED`로 전이되지 않으면 **영원히 3초마다 폴링**.

**관련 파일:**
- `src/pages/PaymentPage.tsx:80-105`

### F6. 결제 버튼 중복 클릭 방지 미흡

PaymentPage에서 `handlePay`는 `setBusy(true)`로 막지만, 네트워크 지연 시 `finally { setBusy(false) }`로 버튼이 다시 활성화된다.
유저가 재클릭하면 **saga가 2개 생성**될 수 있다 (백엔드에 멱등성 키 없음).

**관련 파일:**
- `src/pages/PaymentPage.tsx:122-135`

### F7. HOLD 타임아웃 프론트/백 불일치 가능

PaymentPage의 `HOLD_SECONDS = 600` (10분)이 하드코딩되어 있다.
백엔드의 `ReserveConfig.HOLD_TTL_MS`와 동기화되지 않으면:
- 프론트: "아직 5분 남음" 표시
- 백엔드: 이미 HOLD 만료 → 좌석 해제됨
- 유저가 결제 버튼 누르면 실패

**관련 파일:**
- `src/pages/PaymentPage.tsx:14` (HOLD_SECONDS 상수)

---

## 부하 테스트 시 예상 시나리오

```
20K 유저 동시 enqueue
  ↓
~10K 유저 WaitingRoom 진입 (3초 폴링)
= 3,300 req/s 폴링 부하 (queue position 조회)
  ↓
백엔드 Consumer=1 → 좌석 배정 200 TPS
= 유저 대기 시간 50초+ (10K / 200 TPS)
= 그 동안 3,300 req/s × 50초 = 165,000 폴링 요청
  ↓
좌석 배정된 유저 → PaymentPage (3초 폴링)
= 추가 폴링 부하 누적
  ↓
백엔드 응답 지연 → 프론트 타임아웃 없음 → 요청 누적 → 연쇄 장애
```

---

## 상태

**구현 완료** (2026-04-26).

### 적용된 수정 사항

| ID | 수정 내용 | 파일 |
|----|----------|------|
| F1 | usePolling 지수 백오프(cap 30s) + ±20% jitter | `usePolling.ts` |
| F2 | Events 잔여석 30초 자동 갱신 (usePolling 전환) | `Events.tsx` |
| F3 | PaymentPage 예약 로드 재시도 루프 (10회, 500ms~5s 백오프) | `PaymentPage.tsx` |
| F4 | apiFetch AbortController 기반 10초 타임아웃 | `client.ts` |
| F5 | saga 폴링 maxAttempts=60 (~3분) 한도 적용 | `PaymentPage.tsx`, `MyReservations.tsx` |
| F6 | 결제 버튼 useRef 동기 가드 (더블클릭 방지) | `PaymentPage.tsx`, `MyReservations.tsx` |
| F7 | HOLD 카운트다운을 reservedAt 기준 실제 남은 시간으로 계산 | `PaymentPage.tsx` |
