# AGENTS.md — 최가네부동산 프로젝트 AI 코딩 가드레일

> `Karpathy Skills` + `Ponytail` 원칙을 이 저장소에 맞게 압축한 경량 엔지니어링 규칙입니다.
> 모든 AI 코딩 에이전트(Antigravity, Claude Code, Codex, Cursor)는 코드 수정 전 이 문서와 `DESIGN.md`를 먼저 확인합니다.

---

## 1. 작업 전 3초 확인 (Think Before Coding)

1. **원격 최신 상태 먼저 확인**: 작업 시작·푸시 전 반드시 `git fetch origin`으로 원격 `main`에 다른 세션이나 자동화(아침 7시/8시30분 워크플로우) 커밋이 있는지 확인합니다.
2. **기존 디자인·폰트 불변**: `DESIGN.md`에 명시된 공개 페이지(`index.html`, `about.html`, `map.html`, `property-news.html`, `card.html`)의 디자인·폰트(`Pretendard`)·색상·레이아웃은 명시적 요청 없이 절대 건드리지 않습니다.
3. **중복 기능 금지 (`Ponytail` 원칙)**: 이미 있는 모듈(`db.js`, `broker-suite.js`, `broker-automation.js`, `ai-pro-suite.js`, `content-studio.js`, `osmu-studio.js`, `reels-studio.js`, `media-library.js`, `cardnews-generator.js`)을 먼저 검색해 재사용하고, 같은 목적의 기능을 이중으로 만들지 않습니다.

---

## 2. 아키텍처 절대 제약 (Hard Limits)

1. **Vercel Hobby 서버리스 함수 12개 한도 엄수**:
   - `api/` 폴더에는 현재 12개 파일이 가득 차 있습니다.
   - **절대 `api/` 폴더에 새 `.js` 파일을 추가하지 마세요.** 새 백엔드 액션이 필요하면 반드시 `api/config.js`의 인증된 `POST` 핸들러에 `action=...` 분기로 추가합니다.
2. **보안·인증 엄수**:
   - 관리자 전용 기능(`api/config.js`)은 반드시 `safePasswordEquals` 비밀번호 인증을 통과해야 하며, `GET` 요청에서 토큰/비밀번호를 노출하지 않습니다.
   - `admin.html`, `cardnews.html`, `skills-admin.html`, `news-write.html`, `building-finder.html`은 `noindex, nofollow`와 관리자 인증 게이트를 유지합니다.
3. **클라이언트 0원 우선 + AI Graceful Fallback**:
   - 핵심 기능(카드뉴스 PNG, 릴스 영상, 브리핑 PPTX, OSMU 로컬 생성, 등기부 분석 등)은 API 키나 유료 과금 없이 브라우저에서 즉시 작동해야 합니다.
   - Gemini API 연동 기능은 쿼터 초과(`HTTP 429`/`503`)나 키 미설정 시 깨지지 않고 로컬 폴백으로 부드럽게 전환되어야 합니다.
4. **표시·광고법 자동 검증**:
   - 매물 홍보·브리핑·영상·PPTX·OSMU 모듈을 수정할 때는 `DESIGN.md` 4장의 **개업공인중개사 5요소**와 **중개대상물 18~19종(특히 `㎡` 병기 및 방향 기준점)**이 누락되지 않는지 반드시 검증합니다.

---

## 3. 코드 수정 원칙 (Minimal & Surgical)

- **최소 변경(Surgical Edit)**: 요청과 무관한 기존 코드·주석·스타일을 대량 리팩터링하지 않습니다.
- **신규 기능은 독립 JS 모듈로 분리**: `admin.html`이 이미 8,600줄 이상이므로, 새 기능은 별도 파일(예: `reels-studio.js`, `briefing-pptx.js`, `media-library.js`)로 만들고 `admin.html`에는 마운트 div, 버튼, `<script src="...js?v=YYYYMMDD_vN">`만 최소 연결합니다.
- **브라우저 캐시 무효화**: 수정한 JS 파일은 `admin.html` 등의 `<script src="...?v=...">` 쿼리 버전을 함께 올려 배포 즉시 반영되게 합니다.
- **XSS 방지**: 동적 HTML 삽입 시 모든 DB·사용자 입력 문자열을 반드시 이스케이프(`esc*`) 처리합니다.
- **비동기 마운트 레이스 방지**: 다른 탭에서 `open*` / 딥링크로 진입할 때는 고정 `setTimeout` 대신 마운트 완료 후 큐(`pending*`)를 소비하는 패턴을 사용합니다.
- **카드뉴스·릴스 제작물 자동 보관함 등록**: AI 에이전트가 새 카드뉴스 또는 9:16 릴스 콘텐츠(정보형/매물형/공구형 포함)를 제작하면, 아티팩트만 제공하지 말고 반드시 `landing-page-assets/data/media-library.json`의 `items` 배열에도 구조화 항목(`cards`, `reelsScenes`, `copies`, `facts`)을 추가·푸시해 `choi114.com/admin.html` → `카드·릴스 보관함` 목록에서 즉시 열람·편집·다운로드할 수 있게 합니다.

---

## 4. 배포 전 필수 검증 체크리스트 (Goal-Driven Verification)

커밋·푸시 전 아래 항목을 반드시 실행합니다:
1. `node --check <수정한 모든 .js 파일>` — 문법 오류 0건
2. `ls -1 api/*.js | wc -l` — **12 이하** 확인
3. 수정한 HTML 파일(`admin.html`, `briefing.html`, `skills-admin.html` 등)의 모든 인라인 `<script>` 블록 `new Function(code)` 구문 검증 통과
4. 실제 `landing-page-assets/data/posts.json` 샘플 데이터로 핵심 로직(법정 표기 추출, `㎡` 및 방향 기준점, 에러 없음) 검증
5. 모바일 390px 기준 가로 스크롤 오버플로(`min-w-0`, `overflow-x-hidden`, `flex-wrap`) 점검
