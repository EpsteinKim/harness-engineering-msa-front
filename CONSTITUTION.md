# harness-front Constitution

> 이 문서는 프로젝트의 **원칙, 컨벤션, 배포 규칙**을 정의합니다.
> "왜 이렇게 하는가"에 대한 답을 담으며, "실제로 어떻게 생겼는가"는 [ARCHITECTURE.md](./ARCHITECTURE.md)를 참고합니다.
> 모든 기여자는 이 문서를 숙지하고 준수해야 합니다.

---

## 1. 프로젝트 개요

| 항목 | 내용 |
|------|------|
| 프로젝트명 | harness-front |
| 아키텍처 | SPA (Single Page Application, 정적 자산 배포) |
| 주요 기능 | MSA / K8s 백엔드 서비스 상태 모니터링 대시보드 |
| 언어/프레임워크 | TypeScript 5.9 / React 19.2 / Vite 8 / react-router-dom 7 |
| 런타임 | 브라우저 (ES2020+), 빌드 시 Node 20+ |
| 산출물 | 정적 자산 (`dist/`) |
| 환경 | dev / staging / prod |

---

## 2. 핵심 원칙

- **단일 책임**: 각 컴포넌트와 페이지는 하나의 관심사만 담당한다.
- **계층 분리**: `src/api`, `src/components`, `src/pages`의 경계를 유지한다.
- **단방향 데이터 흐름**: 상위 → 하위로만 props를 전달하며, 전역 상태 라이브러리는 도입하지 않는다.
- **단일 API 진입점**: 모든 백엔드 호출은 `src/api/client.ts`의 `apiFetch`를 경유한다.
- **실패 격리**: 네트워크 실패가 SPA 전체를 다운시키지 않도록 페이지 로컬에서 처리한다.
- **빌드 타임 안전성**: TypeScript strict와 ESLint 미통과 시 배포를 금지한다.

---

## 3. API 클라이언트 규율

- 모든 HTTP 호출은 `apiFetch<T>(path, init?)`만 사용한다. `fetch`/`axios` 등 직접 호출 금지.
- Base URL은 `VITE_API_BASE` 환경변수에서만 주입한다. URL 하드코딩 금지.
- 경로는 백엔드 Gateway 규약(`/api/v1/...`)을 따른다. 상세는 [ARCHITECTURE.md](./ARCHITECTURE.md)를 참고.
- 응답 포맷은 백엔드의 `ApiResponse<T>` 표준(`{ status, data, message, code }`)을 공유 타입으로 선언한다.
- 에러 처리: `apiFetch`가 throw한 Error는 페이지/컴포넌트의 `useEffect` 내 try/catch에서 소비한다.

---

## 4. 컴포넌트/페이지 설계 원칙

- 라우트 최상위는 `src/pages/*`, 재사용 UI는 `src/components/*`에만 위치한다.
- 새 페이지 추가 시 `src/App.tsx`의 Route와 `src/components/Layout.tsx`의 `navItems`를 함께 갱신한다.
- 타입은 사용하는 파일 상단에 `interface`로 선언한다. 공용 `types.ts` 파일은 만들지 않는다. (단, API 응답 공유 타입은 `src/api/` 내부에 둘 수 있다.)
- 스타일은 컴포넌트/페이지별 `.css` 파일을 분리해 사용한다. CSS-in-JS, CSS Modules 금지.
- 상태 관리 라이브러리(Redux, Zustand, Jotai 등) 도입 금지. 현재 규모에서는 `useState`/`useEffect`로 충분하다.

---

## 5. 브랜치 전략

```
main          # 프로덕션 배포 브랜치
└── staging   # 스테이징 검증 브랜치
    └── dev   # 개발 통합 브랜치
        └── feature/{issue}-{name}   # 기능 개발
        └── fix/{issue}-{name}       # 버그 수정
        └── hotfix/{issue}-{name}    # 긴급 수정
```

### 브랜치 규칙

- `main` 직접 push 금지. PR + 승인 필수.
- PR은 최소 1명 이상 승인 후 머지.
- 머지 전 CI 파이프라인 통과 필수.

---

## 6. 코딩 컨벤션

### 6.1 커밋 메시지

```
{type}({scope}): {short_description}

예시)
feat(dashboard): 서비스 상태 요약 카드 추가
fix(api): apiFetch 에러 메시지 처리 수정
chore(ci): 파이프라인 스크립트 수정
```

| 타입 | 설명 |
|------|------|
| `feat` | 새로운 기능 |
| `fix` | 버그 수정 |
| `hotfix` | 긴급 버그 수정 |
| `refactor` | 리팩토링 |
| `test` | 테스트 추가/수정 |
| `chore` | 빌드, 설정, CI 관련 |
| `docs` | 문서 수정 |

- Co-Authored-By 트레일러는 넣지 않는다.

### 6.2 TypeScript / React 컨벤션

- `tsconfig`의 strict 옵션을 준수하며 `any` 사용을 지양한다.
- 컴포넌트는 함수형 + Hook만 사용한다. 클래스 컴포넌트 금지.
- `eslint-plugin-react-hooks` 경고는 에러로 취급한다.
- Nullable/undefined는 optional chaining(`?.`)과 nullish coalescing(`??`)으로 가드한다.
- 사용자 노출 문구(버튼 라벨, 에러 메시지 등)는 한글로 작성한다.

### 6.3 ESLint

- `npm run lint` 무경고를 원칙으로 한다.
- 기본 flat config(`eslint.config.js`) 외 린터/플러그인 추가는 사용자 승인이 필요하다.

---

## 7. 배포 원칙

### 7.1 환경별 원칙

| 환경 | 배포 조건 | 승인 |
|------|-----------|------|
| dev | PR 머지 시 자동 배포 | 불필요 |
| staging | dev 검증 후 수동 트리거 | QA 승인 |
| prod | staging 검증 후 수동 트리거 | CEO 최종 승인 |

### 7.2 빌드 파이프라인

```
[Install] → [Type Check (tsc -b)] → [Lint (eslint)] → [Vite Build] → [정적 자산 배포]
```

### 7.3 환경변수 주입

- 빌드 시 환경별 `VITE_API_BASE`를 주입한다. (dev/staging/prod 각기 다른 값)
- 기본값은 `http://localhost:8080`이며, 환경 값 미주입 시 prod 빌드는 실패 처리한다.

### 7.4 롤백 원칙

- 배포 후 오류 감지 시 이전 정적 아티팩트로 즉시 롤백한다.
- 롤백은 Developer가 담당한다. (AGENTS.md 참고)

---

## 8. 문서 생성 정책

| 대상 | 정책 | 비고 |
|------|------|------|
| `package.json` 의존성 추가/변경 | **사용자 승인 필수** | 승인 없이 자동 변경 금지 |
| `VITE_*` 환경변수 신설/제거 | **사용자 승인 필수** | ARCHITECTURE.md 환경변수 표도 함께 갱신 |
| 라우트 경로 변경 | **사용자 승인 필요** | 외부 링크/북마크 영향 범위 검토 |
| API 타입 | 수동 동기 | 백엔드 API.md와 어긋나지 않도록 관리 (자동 생성 도구 미도입) |

---

## 변경 이력

| 날짜 | 버전 | 변경 내용 | 작성자 |
|------|------|-----------|--------|
| 2026-04-15 | v1.0.0 | 최초 작성 (원칙/구조 분리) | operator |
