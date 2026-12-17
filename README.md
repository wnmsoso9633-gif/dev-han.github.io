<p align="center">
  <img src="assets/profile/banner.jpg" width="100%" alt="어두운 심해를 떠다니는 해파리 사진 위에 Han Seungho, Backend · Full-Stack Developer라고 적힌 배너" />
</p>

<p align="center">
  <a href="https://wnmsoso9633-gif.github.io/dev-han.github.io/"><img src="https://img.shields.io/badge/Portfolio-0b1620?style=flat-square&logo=githubpages&logoColor=9fc9d4" alt="Portfolio" /></a>
  <a href="https://wnmsoso9633-gif.github.io/dev-han.github.io/demos.html"><img src="https://img.shields.io/badge/Live_Demo-0b1620?style=flat-square&logo=chartdotjs&logoColor=9fc9d4" alt="Live Demo" /></a>
  <a href="mailto:wnmsoso9633@gmail.com"><img src="https://img.shields.io/badge/wnmsoso9633@gmail.com-0b1620?style=flat-square&logo=gmail&logoColor=9fc9d4" alt="Email" /></a>
</p>

<br />

<img src="assets/profile/profile.png" width="168" align="right" alt="한승호 프로필 사진" />

### About

탄소·ESG 데이터 플랫폼에서 백엔드와 분석 화면을 개발하고 있습니다.
ERP·MES·IoT에서 들어오는 데이터를 하나의 기준으로 정리하고, 그 데이터로 제품 탄소발자국(PCF), CBAM, 조직 배출량(OCF)을 계산하는 기능을 만듭니다.

- **Main** — C# · .NET 9 · ASP.NET Core · Dapper · SQL
- **Latest** — CarbonHub: OCF·CBAM·PCF 통합 탄소관리 플랫폼 + 로컬 LLM 컨설턴트
- **Front** — Next.js · React · TypeScript · htmx · jQuery · Chart.js · Three.js

<br clear="right" />

### Featured — CarbonHub

<img src="assets/shots/dashboard.webp" width="100%" alt="CarbonHub 대시보드 화면" />

컨설팅사가 여러 고객사의 조직 배출량(OCF)·EU CBAM 내재배출량·제품 탄소발자국(PCF)을 입력·산정·검증·보고하는 웹 플랫폼입니다.
실행마다 입력·계수·규칙을 스냅샷과 SHA-256 해시로 남겨 같은 입력이면 언제나 같은 결과가 나오고, 사내 PC에서 도는 로컬 LLM(Ollama)이 상담과 업무 실행을 돕습니다.

| 지표 | 결과 |
| --- | --- |
| 단위 테스트(골든 검산) | 152 / 152 |
| 메뉴별 E2E (실제 브라우저 조작, 메뉴당 약 100건) | 전 메뉴 100% |
| AI 문장 → 활동자료 추출 | 100 / 100 |
| 현실 사례 독립 손계산 | 102 / 102 |
| 기존 PCF 시스템 동등성 | 108 / 108 |

<table>
  <tr>
    <td><img src="assets/shots/ocf.webp" alt="OCF 산정" /></td>
    <td><img src="assets/shots/cbam.webp" alt="CBAM 산정" /></td>
    <td><img src="assets/shots/ai-consult.webp" alt="AI 컨설턴트" /></td>
  </tr>
  <tr>
    <td align="center"><sub>OCF 산정</sub></td>
    <td align="center"><sub>CBAM 내재배출량</sub></td>
    <td align="center"><sub>로컬 AI 컨설턴트</sub></td>
  </tr>
</table>

### Tech Stack

| 분야 | 기술 |
| --- | --- |
| Backend | C# · .NET 9 · ASP.NET Core (MVC · Razor Pages) · Dapper · EF Core 9 · Java · Spring Boot · Python |
| Database | MariaDB · MySQL · PostgreSQL 16 (pgvector, JSONB) · Oracle · SQL Server |
| Frontend | Next.js · React · TypeScript · htmx · JavaScript · jQuery · Chart.js · Three.js (WebGL) · HTML / CSS |
| AI · Vision | Ollama (Qwen3) · bge-m3 임베딩 · RAG · Tool Calling · YOLO11 · ByteTrack · OpenCV · PaddleOCR(ONNX) |
| Quality | xUnit 골든 테스트 · Puppeteer E2E · 독립 재계산기 교차 검증 |
| Tools | Claude Code (AI 페어 프로그래밍) · Docker · Git · Visual Studio · VS Code |

### Projects

| 프로젝트 | 내용 | 링크 |
| --- | --- | --- |
| **CarbonHub 통합 탄소관리 플랫폼** | OCF·CBAM·PCF 산정, 감축 시나리오, 로컬 AI 컨설턴트, 기존 시스템 동등성 검증 | [자세히](https://wnmsoso9633-gif.github.io/dev-han.github.io/projects.html#carbonhub) |
| **탄소종합솔루션 데이터 기반** | 여러 시스템의 데이터를 공통 기준으로 모으고, PCF·CBAM·OCF가 같은 데이터를 함께 쓰도록 만든 플랫폼 | — |
| **정적·동적 탄소발자국 비교 대시보드** | 저장된 산정값과 현재 데이터로 다시 계산한 값을 한 화면에서 비교 | — |
| **동적 재계산 파이프라인** | 원본은 그대로 두고 계산용 테이블에 재적재·재계산·동기화를 한 번에 처리 | — |
| **감사 · 협력사 ESG 현황** | 부적합·시정조치 추이와 협력사 ESG 진단 결과를 보는 대시보드 | — |
| **OCF · CBAM · PCF 계산기 3종** | 조직 배출량(Scope 1·2·3), CBAM 내재배출량·인증서 비용, 제품 탄소발자국 what-if를 브라우저에서 직접 계산 | [OCF](https://wnmsoso9633-gif.github.io/dev-han.github.io/demos/ocf.html) · [CBAM](https://wnmsoso9633-gif.github.io/dev-han.github.io/demos/cbam-calc.html) · [PCF](https://wnmsoso9633-gif.github.io/dev-han.github.io/demos/pcf.html) |
| **멀티 테넌트 DB 스키마 동기화** | 고객사별 DB의 스키마 diff → 의존성 안전 순서의 DDL 실행 계획, 원복 스크립트·백업, 신규 고객 DB 자동 구성 (C# .NET 8 · MySQL) | — |
| **로컬 LLM 항목 매칭** | Ollama로 데이터를 외부로 보내지 않고 항목 간 유사도를 분석 | — |
| **Carbon Factors API** | IPCC 2006 배출계수·GWP 조회와 고정연소 산정 .NET 9 Minimal API — trace, ProblemDetails, xUnit 42건, Docker, CI | [GitHub](https://github.com/wnmsoso9633-gif/carbon-factors-api) · [문서](https://wnmsoso9633-gif.github.io/dev-han.github.io/demos/factor-api.html) |
| **private.rag** | 브라우저 안에서 임베딩 검색 + 로컬 LLM(WebLLM)으로 답하는 문서 Q&A — 문서가 기기 밖으로 나가지 않음, 문서 밖 질문 차단 | [데모](https://wnmsoso9633-gif.github.io/dev-han.github.io/demos/doc-qa.html) |
| **블랙박스 위반 탐지 · 신고 자료 생성기** | YOLO11 + ByteTrack 추적, 차선·등화 규칙으로 위반 후보 탐지, 번호판 OCR, 클립·사진·신고 문안 생성 (PC · PWA · Android), 브라우저 실시간 검출 데모 | [데모](https://wnmsoso9633-gif.github.io/dev-han.github.io/demos/blackbox-live.html) |
| **shop-base 쇼핑몰 템플릿** | Next.js 16 · Prisma 풀스택 커머스, 드래그 앤 드롭 페이지 빌더, 하이브리드 추천, 보안·개인정보 대응, Playwright E2E 17건 + CI | 비공개 |
| **YOLO 객체 추적** | 영상 속 객체를 검출하고 추적하는 실습 | [저장소](https://github.com/wnmsoso9633-gif/yolo-object-tracking) |

<sub>데모와 화면의 회사·프로젝트 이름과 수치는 모두 일반화한 예시 데이터입니다.</sub>

### About this repository

포트폴리오 사이트의 소스입니다. 빌드 도구 없이 HTML · CSS · JavaScript로 만들었습니다.

- 배경은 **Three.js(WebGL)** 로 실시간 렌더링하는 심해 씬입니다 — 셰이더로 만든 생물발광 해파리, 인스턴스 물고기 떼(boids), 해양 설광, 수면 광선, 해저 지형, 블룸 후처리.
- 스크롤하면 카메라가 해저까지 내려가고, 마우스를 움직이면 발광 플랑크톤이, 클릭하면 충격파가 생깁니다. <kbd>F</kbd> 키로 먹이를 주고, 배경에는 혹등고래·대왕고래·향유고래·범고래가 종별 로프트 모델(몸통 단면 프로파일·지느러미·무늬)로 천천히 지나가고, <kbd>W</kbd> 키로 부른 고래는 화면 속 물고기를 쫓아가 잡아먹습니다.
- `demos/` 폴더의 데모는 모두 브라우저에서 바로 동작합니다. 차량 검출(ONNX Runtime Web)과 문서 Q&A(WebLLM·transformers.js)는 모델까지 브라우저 안에서 실행되고, 탄소 산정 계산기 3종은 의존성 없는 Vanilla JS + SVG 차트입니다. 영상 샘플은 번호판을 모자이크 처리했습니다.
- `assets/shots/` 의 CarbonHub 화면은 로컬에서 실행한 최신 빌드를 캡처한 것입니다.

### Contact

- Email — [wnmsoso9633@gmail.com](mailto:wnmsoso9633@gmail.com)
- Portfolio — [wnmsoso9633-gif.github.io/dev-han.github.io](https://wnmsoso9633-gif.github.io/dev-han.github.io/)
