# 프론트엔드 테스트 + 배포 파이프라인 도입

- **시작일**: 2026-04-23
- **담당**: operator + claude
- **상태**: Completed
- **완료일**: 2026-04-24

## 배경

reservation-ui-migration Phase 2까지 완료되어 5개 페이지가 백엔드 API와 연동 중이다. ARCHITECTURE.md에 "Phase 3: Vitest 단위 테스트 + Playwright E2E, 배포 파이프라인"으로 예고되었으나 현재 테스트 없이 `npm run build` + `npm run lint`만으로 품질을 확인하고 있어 회귀 방지가 불가하다.

## 목표

1. Vitest 단위 테스트: API 클라이언트 계층(`client.ts`, `api.ts`) + 훅(`useUser`, `useQueuePolling`) + 페이지 렌더링
2. Playwright E2E 테스트: 핵심 예약 플로우 자동화
3. CI 파이프라인: Install → Type Check → Lint → Unit Test → Build → E2E → Deploy

## Phase 3-A: Vitest 단위 테스트

### 의존성 (승인 필요)

| 패키지 | devDependency | 용도 |
|--------|:---:|------|
| `vitest` | yes | 테스트 러너 |
| `@testing-library/react` | yes | React 컴포넌트 테스트 |
| `@testing-library/jest-dom` | yes | DOM assertion 매처 |
| `jsdom` | yes | Vitest 브라우저 환경 |

### 테스트 대상 및 우선순위

| 우선순위 | 대상 | 파일 | 테스트 내용 |
|:---:|------|------|------------|
| P0 | apiFetch unwrap | `src/api/client.ts` | success → data 반환, error → ApiError throw, GET dedup |
| P0 | API 함수 | `src/api/api.ts` | 각 함수가 올바른 path/method로 apiFetch 호출 |
| P1 | useUser 훅 | `src/components/useUser.ts` | Context에서 userId 읽기, null 처리 |
| P1 | useQueuePolling 훅 | `src/components/useQueuePolling.ts` | 폴링 간격, done 파생값, enabled=false 시 비가동 |
| P2 | Events 페이지 | `src/pages/Events.tsx` | 로딩/에러/빈 목록/카드 렌더링 |
| P2 | NotFound 페이지 | `src/pages/NotFound.tsx` | 한글 메시지 + 홈 링크 렌더 |

### 파일 구조

```
src/
├── __tests__/
│   ├── api/
│   │   ├── client.test.ts
│   │   └── api.test.ts
│   ├── components/
│   │   ├── useUser.test.tsx
│   │   └── useQueuePolling.test.ts
│   └── pages/
│       ├── Events.test.tsx
│       └── NotFound.test.tsx
```

### 설정

- `vite.config.ts`에 `test` 블록 추가 (Vitest in-config 방식)
- `package.json`에 `"test": "vitest"`, `"test:ci": "vitest run"` 스크립트 추가

## Phase 3-B: Playwright E2E 테스트

### 의존성 (승인 필요)

| 패키지 | devDependency | 용도 |
|--------|:---:|------|
| `@playwright/test` | yes | E2E 테스트 프레임워크 |

### 테스트 시나리오

| 시나리오 | 플로우 | 검증 포인트 |
|---------|--------|------------|
| 공연 목록 | `/` 접근 → 카드 렌더 | 카드 최소 1장, "진행 중인 공연" 헤딩 |
| 이벤트 상세 | 카드 클릭 → `/events/:id` | 섹션 리스트/좌석 맵 렌더, 스티키 액션바 |
| 예매 완주 | 좌석 선택 → 예매 → 결제 → 완료 | "예매 완료" 메시지, paymentId 표시 |
| 내 티켓 | `/my` 접근 | 결제 완료 티켓 카드 표시 |
| 404 | 존재하지 않는 경로 접근 | "페이지를 찾을 수 없습니다" 메시지 |

### 환경

- Vite dev 서버(`localhost:5173`) + 백엔드 mock 서버(MSW 또는 별도 fixture)로 실행
- CI에서는 `webServer` 옵션으로 Vite 자동 기동

## Phase 3-C: CI 파이프라인

### GitHub Actions 워크플로우

```yaml
# .github/workflows/ci.yml
name: CI
on: [push, pull_request]
jobs:
  quality:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npm run lint
      - run: npx tsc -b
      - run: npm run test:ci
      - run: npm run build
  e2e:
    needs: quality
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npx playwright install --with-deps
      - run: npx playwright test
```

## 구현 순서

1. Vitest 설정 + P0 테스트 (client.ts, api.ts)
2. P1 테스트 (hooks)
3. P2 테스트 (pages)
4. Playwright 설정 + E2E 시나리오
5. GitHub Actions CI 워크플로우
6. ARCHITECTURE.md Phase 3 상태 갱신

## 승인 필요 항목 (AGENTS.md 기준)

- `package.json` devDependency 5건 추가: vitest, @testing-library/react, @testing-library/jest-dom, jsdom, @playwright/test

## 완료 처리

작업 완료 시 본 파일을 `completed/`로 이동하고 `completed/index.md`에 등록.
