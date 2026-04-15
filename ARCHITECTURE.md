# harness-front Architecture

> 이 문서는 프로젝트의 **실제 구조**를 기술합니다.
> "왜 이렇게 하는가"는 [CONSTITUTION.md](./CONSTITUTION.md)를 참고합니다.

---

## 1. 애플리케이션 구성

Phase 단계별 진행. 현재 **Phase 1 (SPA MVP, mock 데이터 기반)**.

- **Phase 1**: SPA MVP — 라우트 4종 + mock 데이터 + `apiFetch` 유틸 ← **현재**
- **Phase 2**: Vitest 단위 테스트 + Playwright E2E + 실제 백엔드 연동
- **Phase 3**: 배포 파이프라인 구축 (정적 호스팅 타겟 확정 및 환경별 주입)

### 토폴로지

```
[Browser]
    │
    ▼ (정적 자산 로드)
[Static Host (dev/staging/prod)]
    │
    ▼ Vite 번들 → React 19 SPA 부팅
[React App]
    ├── Router (react-router-dom v7)
    ├── Layout (헤더 + 사이드바 + <Outlet>)
    └── Pages (Dashboard / Services / Pods / Logs)
          │
          ▼ apiFetch<T>(path)
    [API Client (src/api/client.ts)]
          │
          ▼ fetch(`${VITE_API_BASE}${path}`)
[Backend Gateway :8080]  ← harness-back
          │
          ▼ (백엔드 내부 라우팅)
    reserve / user / payment / ...
```

---

## 2. 페이지 구성

| 페이지 | 경로 | 파일 | 역할 | 주요 API |
|--------|------|------|------|----------|
| Dashboard | `/` | `src/pages/Dashboard.tsx` | 서비스 상태 요약 카드 + 테이블 | (TODO) `/api/v1/...` |
| Services | `/services` | `src/pages/Services.tsx` | 서비스 목록 (name / namespace / replicas / port) | (TODO) `/api/v1/services` |
| Pods | `/pods` | `src/pages/Pods.tsx` | Pod 목록 (status / restarts / age) | (TODO) `/api/v1/pods` |
| Logs | `/logs` | `src/pages/Logs.tsx` | 로그 뷰어 (터미널 스타일) | (TODO) `/api/v1/logs` |

현재는 모든 페이지가 mock 데이터를 사용하며 `// TODO: apiFetch로 교체` 주석으로 표시되어 있다.

---

## 3. 라우팅

- `src/App.tsx`의 `<BrowserRouter>` + `<Routes>` 트리가 경로를 선언한다.
- `Layout`이 공통 셸 역할을 하며 `<Outlet>`에 각 페이지를 렌더링한다.
- `Layout.tsx`의 `navItems` 배열이 사이드바 내비게이션의 단일 소스이므로, 새 페이지 추가 시 Route와 `navItems`를 동시에 갱신해야 한다.
- 404 처리는 현재 미구현. Phase 2에서 `NotFound` 페이지와 와일드카드 Route를 도입한다.

---

## 4. API 클라이언트 계층

- 파일: `src/api/client.ts`
- 시그니처: `apiFetch<T>(path: string, init?: RequestInit): Promise<T>`
- 동작:
  - `Content-Type: application/json` 기본 헤더
  - `fetch(`${import.meta.env.VITE_API_BASE}${path}`, init)` 호출
  - 응답이 non-OK면 `Error`를 throw
- Base URL: `import.meta.env.VITE_API_BASE` (기본값 `http://localhost:8080`)
- 응답 계약: 백엔드 `ApiResponse<T>` 포맷 `{ status, data, message, code }`. 공유 타입은 필요 시 `src/api/types.ts`에 두는 것을 허용한다. (CONSTITUTION의 "types.ts 금지"는 컴포넌트 지역 타입에 한함)
- 호출 예시:

```ts
const services = await apiFetch<Service[]>('/api/v1/services');
setServices(services);
```

---

## 5. 환경 및 환경변수

| 변수 | 예시 (dev) | 예시 (prod) | 용도 |
|------|------------|-------------|------|
| `VITE_API_BASE` | `http://localhost:8080` | `https://api.example.com` | 백엔드 Gateway URL |

- `.env.sample`을 템플릿으로 제공하고 실제 `.env*`는 gitignore 처리한다.
- `VITE_*` 접두어만 클라이언트 번들에 노출된다. 비밀값은 클라이언트에 주입하지 않는다.

---

## 6. 빌드 및 배포 토폴로지

- 빌드: `npm run build` → `tsc -b && vite build` → `dist/` 생성
- 프리뷰: `npm run preview` (빌드 산출물 로컬 서빙)
- 배포: `dist/`를 정적 호스팅(CDN/Vercel/Netlify 등)에 업로드. 환경별 `VITE_API_BASE`를 빌드 시 주입한다.
- CI: Install → Type Check → Lint → Vite Build → 배포 업로드

---

## 7. 프로젝트 디렉터리 구조

```
harness-front/
├── AGENTS.md
├── ARCHITECTURE.md
├── CONSTITUTION.md
├── CLAUDE.md
├── README.md
├── index.html
├── package.json
├── vite.config.ts
├── eslint.config.js
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── public/
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── index.css
│   ├── api/
│   │   └── client.ts           # apiFetch<T> — 모든 API 호출의 단일 진입점
│   ├── components/
│   │   ├── Layout.tsx          # 공통 셸 (헤더 + 사이드바 + <Outlet>)
│   │   └── Layout.css
│   ├── pages/
│   │   ├── Dashboard.tsx
│   │   ├── Services.tsx
│   │   ├── Pods.tsx
│   │   ├── Logs.tsx
│   │   └── Pages.css
│   └── assets/
└── docs/
    ├── design-docs/
    │   └── index.md
    ├── exec-plans/
    │   ├── active/index.md
    │   └── completed/index.md
    └── service-specs/
        └── index.md
```

---

## 변경 이력

| 날짜 | 버전 | 변경 내용 | 작성자 |
|------|------|-----------|--------|
| 2026-04-15 | v1.0.0 | 최초 작성 (SPA 토폴로지, 페이지 4종, apiFetch 계층) | operator |
