# Frontend — MSA / K8s 테스트 대시보드

React 19 + TypeScript + Vite로 구성된 MSA 모니터링 프론트엔드.
백엔드와 분리된 정적 SPA로, K8s 환경의 마이크로서비스 상태를 시각화한다.

## 하네스 엔지니어링 문서 참조

이 프로젝트는 백엔드(`harness-back`)와 동일한 하네스 엔지니어링 문서 체계를 따른다.
모든 작업은 아래 문서를 먼저 확인한 뒤 수행한다.

- 프로젝트 원칙/규칙: [CONSTITUTION.md](./CONSTITUTION.md)
- 실제 구조/토폴로지: [ARCHITECTURE.md](./ARCHITECTURE.md)
- 역할 및 권한: [AGENTS.md](./AGENTS.md)
- 페이지 명세: [docs/service-specs/index.md](./docs/service-specs/index.md)
- 아키텍처 결정 기록(ADR): [docs/design-docs/index.md](./docs/design-docs/index.md)

### Critical Rules

- 사용자의 **의도를 먼저 파악**한 뒤 구현한다.
- **`package.json` 의존성**과 **`VITE_*` 환경변수** 변경은 사용자 승인이 필요하다.
- 사용자 노출 문구(버튼/에러 메시지 등)는 **한글**로 작성한다.

## Execution Plans

실행 계획은 `docs/exec-plans/`에서 관리한다.

- 진행 중인 계획: `docs/exec-plans/active/`에 `{slug}.md`로 작성하고, `docs/exec-plans/active/index.md` 표에 등록한다.
- **완료된 계획은 반드시 `docs/exec-plans/completed/`로 이동하고, `docs/exec-plans/completed/index.md`에 등록한다.**

## 개발 명령어

```bash
npm run dev       # 개발 서버 실행 (http://localhost:5173)
npm run build     # 타입 체크 + 프로덕션 빌드
npm run lint      # ESLint 검사
npm run preview   # 빌드 결과물 미리보기
npm run test      # Vitest 워치 모드
npm run test:ci   # Vitest 단일 실행 (CI용)
```

## 프로젝트 구조

```
src/
├── api/
│   ├── client.ts              # apiFetch 내부 유틸 — ApiResponse<T> 언래핑 + GET dedup + 10초 타임아웃 + ApiError throw
│   ├── api.ts                 # 모든 엔드포인트 함수 (eventsApi/seatsApi/reservationsApi/usersApi)
│   └── types.ts               # ApiResponse, ApiError, 요청/응답 DTO, ErrorCode 유니언
├── hooks/
│   └── usePolling.ts          # 범용 폴링 훅 (지수 백오프 + jitter + maxAttempts)
├── components/
│   ├── Layout.tsx             # 공통 레이아웃 (헤더 네비 + <Outlet>)
│   ├── UserContext.tsx        # UserProvider (localStorage 지속)
│   ├── userContextValue.ts    # Context 객체 (React Fast Refresh 요건으로 분리)
│   ├── useUser.ts             # useUser 훅
│   ├── UserPicker.tsx         # 헤더 userId 입력
│   ├── SeatMap.tsx            # 섹션별 좌석 그리드 (AVAILABLE/HELD/RESERVED)
│   └── SectionList.tsx        # 섹션 잔여석 카드 리스트
├── pages/
│   ├── Events.tsx             # 진행 중 이벤트 포스터 카드 (랜딩, 30초 폴링)
│   ├── EventDetail.tsx        # STAGE 인디케이터 + 섹션/좌석 선택 + 10초 좌석 맵 폴링
│   ├── Reserve.tsx            # 예매 확인 + 대기열 등록
│   ├── WaitingRoom.tsx        # 좌석 배정 대기 (3초 큐 폴링)
│   ├── PaymentPage.tsx        # HOLD 카운트다운 + 결제 + 결과 폴링
│   ├── MyReservations.tsx     # 티켓 스텁 카드 리스트
│   ├── Profile.tsx            # 사용자 조회/수정
│   └── NotFound.tsx           # 404 와일드카드
└── main.tsx
```

## 라우팅

`react-router-dom v7` 사용. `Layout`이 공통 셸 역할을 하고 내부에서 페이지를 렌더링한다.

| 경로 | 페이지 |
|---|---|
| `/`, `/events` | Events |
| `/events/:eventId` | EventDetail |
| `/events/:eventId/reserve` | Reserve |
| `/events/:eventId/waiting` | WaitingRoom |
| `/events/:eventId/pay` | PaymentPage |
| `/my` | MyReservations |
| `/users/:id` | Profile |
| `*` | NotFound |

## 백엔드 연동

개발 모드에서는 **Vite dev proxy**가 `/api`, `/api-docs`, `/swagger-ui`, `/v3/api-docs` 요청을 `http://localhost:8080`(backend Gateway)로 포워딩한다. 따라서 프론트는 항상 **상대 경로**(`/api/v1/...`)로 호출하며 same-origin으로 처리되어 CORS가 발생하지 않는다. 백엔드 포트를 바꿔야 하면 `VITE_DEV_BACKEND=http://host:port` 환경변수로 오버라이드한다.

배포(프리뷰/프로덕션 빌드)에서는 Vite 서버가 없으므로 `VITE_API_BASE`로 절대 URL을 주입한다 — 미설정 시 상대 경로로 동작하므로, 프론트와 백엔드가 서로 다른 도메인이면 반드시 설정한다.

```bash
# .env.local (필요 시)
VITE_API_BASE=https://api.example.com   # 프리뷰/프로덕션 용
# VITE_DEV_BACKEND=http://localhost:8080 # 개발 프록시 타겟 (기본값)
```

### API 호출 규약

- **페이지/컴포넌트에서 `apiFetch`나 URL 문자열을 직접 쓰지 않는다.** 모든 엔드포인트는 `src/api/api.ts`에 도메인 객체(`eventsApi`, `seatsApi`, `reservationsApi`, `usersApi`)의 타입드 함수로 정의되어 있으며, 페이지는 그 함수만 호출한다.
- 새 엔드포인트를 추가할 때는:
  1. 요청/응답 타입을 `src/api/types.ts`에 정의 (백엔드 DTO와 필드 1:1 일치)
  2. `src/api/api.ts`의 해당 도메인 객체에 함수 추가 — 내부에서 `apiFetch<T>(path, init?)`로 위임
  3. 페이지는 함수명으로 호출 (`await eventsApi.list('OPEN')`)
- 경로·쿼리 조합 로직(예: 선택적 `section` 파라미터)은 `api.ts` 함수 안에서 처리하고 호출부에는 노출하지 않는다.
- 오류 처리는 `ApiError`를 `catch`해 `message` / `code`로 분기한다. 페이지에서 HTTP 상태를 직접 다루지 않는다.
- **GET 요청은 `apiFetch` 내부에서 in-flight dedup된다.** 같은 path의 GET이 이미 진행 중이면 동일 Promise를 반환하므로 `<StrictMode>`의 이중 이펙트 실행이나 동일 경로 병렬 호출이 중복 HTTP 요청을 만들지 않는다. POST/PATCH/DELETE는 의도된 중복일 수 있어 dedup 대상이 아니다 — 버튼 이중 클릭 방지는 호출부에서 `useRef` 동기 가드 + `busy` 상태 플래그로 처리한다.
- **요청 타임아웃**: `apiFetch`는 `AbortController` 기반 10초 타임아웃이 내장되어 있다. 호출자가 `init.signal`을 직접 넘기면 타임아웃을 추가하지 않는다.

```ts
// 예시 — 페이지 내부
import { eventsApi } from '../api/api';
import { ApiError } from '../api/types';

try {
  const events = await eventsApi.list('OPEN');
  setEvents(events);
} catch (e) {
  setError(e instanceof ApiError ? e.message : '이벤트 목록을 불러오지 못했습니다');
}
```

### API 스펙 확인 (Swagger UI)

백엔드가 기동 중이면 아래에서 실제 API 시그니처와 스키마를 확인한다. `apiFetch` 호출 경로·타입은 코드 추측이 아닌 Swagger를 먼저 참조한다.

- 통합 UI: `http://localhost:8080/swagger-ui/index.html`
- 서비스별: `http://localhost:8080/swagger-ui/index.html?urls.primaryName={reserve-service|user-service|payment-service}`

## 스타일 규칙

- **Tailwind CSS v4** 단독 사용. `@tailwindcss/vite` 플러그인이 Vite에 등록되어 있으며 전역 진입점은 `src/index.css`의 `@import "tailwindcss";`이다.
- 컴포넌트/페이지별 `.css` 파일을 만들지 않는다. 모든 스타일은 JSX `className`의 유틸리티 클래스로 표현한다. `src/index.css`는 전역 base 레이어 용도(body 폰트 등)로만 사용한다.
- 다크 모드는 `@media (prefers-color-scheme: dark)`를 따르는 Tailwind v4 기본 동작을 그대로 사용한다 — `dark:` 변형자만 쓰고 JS 토글은 만들지 않는다.
- 동일한 className 조합을 여러 번 반복하면 컴포넌트로 추출한다. 별도 `@apply` 유틸이나 디자인 토큰 추상화는 현재 규모에서 도입하지 않는다.
- 조건부 클래스는 배열 join 또는 템플릿 리터럴로 조합한다. `classnames`/`clsx` 등 추가 라이브러리를 도입하지 않는다.

## 코드 규칙

- **들여쓰기는 4-space**로 고정. `eslint.config.js`의 `indent: ['error', 4, { SwitchCase: 1 }]` 규칙이 강제하며, 신규/수정 파일은 반드시 통과해야 한다. 편집 후 `npm run lint` 또는 `npx eslint . --fix`로 확인.
- 상태 관리 라이브러리 없음 — `useState` / `useEffect`로 충분
- 공통 컴포넌트는 `src/components/`에, 페이지는 `src/pages/`에만 둔다
- 새 페이지 추가 시 `Layout.tsx`의 `navItems` 배열에도 항목을 추가해야 한다
- 공용/API 타입은 `src/api/types.ts`에 모은다. 페이지·컴포넌트 내부 전용 props/state 타입만 각 파일 상단에 `interface`로 선언한다.

## 리렌더링 최소화

리액트 업데이트 비용을 낮추기 위해 아래 규칙을 **기본값**으로 따른다. 렌더 프로파일링 없이도 체크리스트로 적용 가능한 항목만 명시한다.

- **Context value는 항상 `useMemo`로 래핑한다.** Provider가 매 렌더마다 새 객체를 넘기면 모든 `useContext` 소비자가 강제 리렌더된다. `{{ a, setA }}` 형태의 value는 `useMemo(() => ({ a, setA }), [a])` 패턴을 쓴다.
- **파생 상태는 `useMemo`로 캐시한다.** `array.filter`/`array.find`/`Object.keys().sort()`처럼 참조 동일성이 중요한 결과가 하위 prop으로 전달되면 반드시 메모이즈한다. 원시값 파생은 비용이 낮으면 생략 가능.
- **하위 컴포넌트에 prop으로 내려가는 핸들러는 `useCallback`으로 고정한다.** 인라인 `onClick={() => ...}`은 매 렌더마다 새 참조를 만들어 `React.memo`를 무력화한다. 같은 파일 안에서만 쓰이는 이벤트 바인딩(예: `<button onClick={() => setOpen(true)}>`)은 고정할 필요 없다.
- **순수한 리프/프레젠테이셔널 컴포넌트는 `memo`로 감싼다.** `SeatMap`, `SectionList`처럼 props가 바뀌지 않으면 렌더 결과가 같은 컴포넌트가 대상. 큰 리스트에서는 개별 아이템(`SeatCell`, `SectionItem`)까지 memo한다.
- **상수는 컴포넌트 바깥으로 호이스트한다.** 색상 배열·스타일 매핑·정렬 순서 등은 모듈 스코프 `const`로 둔다. 컴포넌트 안에서 매 렌더 새로 만들지 않는다.
- **상태는 업데이트 빈도에 따라 분리한다.** 고빈도 필드(예: 드래그 좌표)와 저빈도 필드(예: 선택된 아이템)를 하나의 오브젝트에 합치면 저빈도 소비자까지 리렌더된다.
- **불필요한 state 대신 derivation을 쓴다.** props나 다른 state로부터 계산 가능한 값을 `useEffect + setState`로 싱크하지 말고, 렌더 시 계산(필요하면 `useMemo`)한다.
- **Effect 안에서 동기적으로 setState하지 않는다.** ESLint `react-hooks/set-state-in-effect`가 차단한다. 조건부 초기값은 `useState` 초기화 함수나 조건부 렌더로 대체한다.

예외: 최적화가 **오히려 가독성을 해치거나**, 측정상 렌더 비용이 무시할 수준이면 과용하지 않는다. 프로파일링 없이 `memo`/`useMemo`/`useCallback`을 모든 곳에 뿌리지 않는다.
