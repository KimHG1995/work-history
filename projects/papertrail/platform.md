# PaperTrail 문서 생성과 검증

[프로젝트 개요](README.md)로 돌아갑니다.

여러 업무 시스템이 함께 사용할 수 있는 PDF 생성 서비스를 개발했습니다.
어떤 템플릿과 입력값으로 문서를 만들었는지 추적하고, 같은 조건에서 다시 만든 파일의 해시를 비교할 수 있습니다.

[코드 저장소](https://github.com/KimHG1995/papertrail)

## 기본 정보

| 항목 | 내용 |
| --- | --- |
| 작업 기간 | 2026-07 |
| 맡은 범위 | 제품과 시스템 설계, NestJS 게이트웨이와 워커, 데이터 모델, PDF 생성, 보안과 감사 로그, Next.js 관리자 화면, 로컬 인프라 |
| 개발 상태 | 핵심 기능 개발 완료, 확장 기능 일부 진행 |
| 운영 상태 | 로컬에서 실제 렌더링 엔진으로 검증 완료, 운영 환경 배포 전 |

## 배경과 과제

업무 시스템마다 PDF를 생성하고 템플릿을 따로 관리하면 문서가 어떤 버전과 입력값으로 만들어졌는지 일관되게 확인하기 어렵습니다.
문제가 생겼을 때 같은 조건에서 결과를 다시 만들 수 있어야 했습니다.

PDF 생성과 PDF/A 변환에는 CPU와 메모리가 많이 필요합니다.
이 작업이 다른 API 요청의 응답 시간에 영향을 주지 않도록 문서 생성과 API 요청 처리를 분리했습니다.

## 기술 스택

| 구분 | 기술 |
| --- | --- |
| 언어 | TypeScript |
| 프론트엔드 | Next.js 15 |
| 백엔드 | NestJS 11, Zod, Drizzle ORM |
| 데이터베이스 | PostgreSQL, ClickHouse |
| 큐 | Redis, BullMQ |
| 스토리지 | S3, MinIO |
| 렌더링 | Papermake, Typst, PDF/A |
| 보안 | API Key, HMAC-SHA256, AES-256-GCM |
| 관측성 | OpenTelemetry, Prometheus |
| 개발 환경 | pnpm workspace, Docker Compose |

## 어떻게 해결했는지

### 여러 고객사가 함께 쓰는 문서 생성 API

- NestJS 게이트웨이가 인증, 테넌트 격리, 입력 검증과 문서 상태를 관리하도록 했습니다.
- API Key와 스코프로 접근 범위를 나누고 테넌트별 데이터가 섞이지 않도록 조회와 저장 기준을 분리했습니다.
- 같은 요청이 반복돼도 문서가 중복 생성되지 않도록 멱등성을 적용했습니다.
- 고객사별로 분당 요청 수와 월간 문서 생성량을 제한했습니다.

### API와 렌더링 서버 분리

게이트웨이는 요청을 검증하고, 별도 워커가 PDF 생성과 PDF/A 변환을 맡습니다.

- **PaperTrail API**　인증, 테넌트 격리, 템플릿 버전, 문서 상태, 멱등성, 증적 해시와 감사 로그 관리
- **Render Worker, Papermake**　실제 Typst 해석, PDF 생성 및 PDF/A 변환
- **S3, MinIO**　결과 파일 저장. PostgreSQL에는 상태, 해시와 객체 키 등 메타데이터 유지

요청 수와 문서 생성량에 따라 게이트웨이, 워커, 렌더링 서버를 각각 확장할 수 있습니다.

### Papermake와 Rust, Typst를 선택한 이유

문서를 생성할 때마다 별도 프로세스를 실행하는 부담을 줄이고, 문서 생성 서버를 독립적으로 확장할 수 있어 Papermake를 선택했습니다.

Papermake는 Rust로 작성한 렌더링 엔진에서 Typst를 라이브러리로 직접 호출합니다.
Typst의 다중 코어 처리를 활용할 수 있고, Axum과 Tokio를 사용하는 Papermake 서버를 API와 별도로 실행할 수 있습니다.
렌더링에 걸리는 시간은 템플릿과 폰트, 이미지, PDF/A 변환 여부, CPU에 따라 달라집니다.

### 비동기 문서 생성

게이트웨이는 문서 생성을 요청받으면 작업을 큐에 등록하고 먼저 응답합니다.

1. 게이트웨이에서 API Key와 테넌트를 확인합니다.
2. 템플릿 버전과 JSON Schema를 확인하고 입력을 검증합니다.
3. 입력과 템플릿 기준으로 증적용 해시를 계산하고 문서 상태를 `QUEUED`로 저장합니다.
4. BullMQ에 렌더 작업을 넣고 API는 202로 먼저 응답합니다.
5. 별도 NestJS 워커가 작업을 가져와 Papermake로 실제 PDF 또는 PDF/A를 생성합니다.
6. 결과 파일을 S3 호환 스토리지에 저장하고 outputHash와 상태를 갱신합니다.
7. 작업이 끝나면 서명한 웹훅으로 결과를 알리고, 만료 시간이 있는 다운로드 링크(Signed URL)를 제공합니다.

실패한 작업은 다시 시도하고 재시도 한도를 넘긴 작업은 별도 큐(DLQ)로 옮깁니다.
Redis 기반 분산 세마포어로 고객사마다 동시에 생성할 수 있는 문서 수도 제한했습니다.

### 템플릿 버전과 재현성 검증

템플릿은 `DRAFT`, `REVIEWING`, `APPROVED`, `PUBLISHED` 단계로 관리합니다.
일반 문서 생성에는 발행한 버전만 사용합니다.

문서마다 템플릿과 입력값, 결과 파일의 해시를 기록합니다.
같은 조건으로 문서를 다시 생성한 뒤 기존 `outputHash`와 비교하는 검증 API를 구현했습니다.

### 대량 생성과 외부 연동

CSV 파일로 여러 문서를 한 번에 요청하고 전체 작업의 진행률을 확인할 수 있습니다.
웹훅은 HMAC-SHA256으로 서명하고 전송에 실패하면 다시 시도합니다.
전송 이력도 저장합니다.
결과 파일은 스토리지에 직접 접근하지 않고 만료 시간이 있는 링크로 내려받습니다.

### 개인정보와 감사 추적

기본 설정에서는 입력 원문을 보관하지 않습니다. 관리자 화면의 미리보기에는 개인정보(PII)를 가려서 표시합니다.
재현성 검증을 위해 원문 보관이 필요할 때만 AES-256-GCM으로 암호화해 S3 호환 스토리지에 저장합니다.

인증된 변경 요청은 새 기록만 추가할 수 있는 감사 로그에 남깁니다.
고객사, 요청자, 작업 내용과 `traceId`를 통해 변경 이력을 확인할 수 있습니다.

### 분석과 관측성

- PostgreSQL은 문서 상태와 테넌트, API Key, Webhook 같은 트랜잭션 데이터를 관리하도록 했습니다.
- ClickHouse에는 렌더 이벤트를 append-only로 적재하고 처리 시간과 성공률 같은 통계를 조회하도록 역할을 분리했습니다.
- Prometheus HTTP RED 메트릭을 제공하고 OpenTelemetry의 W3C trace context를 BullMQ 작업에 함께 전달해 게이트웨이와 워커를 하나의 트레이스로 연결했습니다.

### 관리자 화면

Next.js 15로 다음 기능을 갖춘 관리자 화면을 개발했습니다.

- 사용량과 렌더 통계 대시보드
- 템플릿 등록과 승인 상태 전환
- 감사 로그 조회
- 변수 입력 후 생성한 PDF 미리보기와 다운로드
- 문서 해시 비교, 재현성 검증과 개인정보 마스킹 확인
- 문서와 배치 목록, 상태와 진행률 조회

브라우저에 API Key가 노출되지 않도록 서버 컴포넌트, 서버 액션과 라우트 핸들러가 게이트웨이를 호출하도록 구성했습니다.

## 처리 흐름

### 요청 검증과 작업 등록

```mermaid
flowchart TB
    client["업무 시스템"]
    gateway["NestJS API Gateway"]
    auth["인증, 테넌트, 멱등성<br/>입력 검증"]
    queue["QUEUED 저장 및<br/>BullMQ 작업 등록"]
    worker["Render Worker"]

    client --> gateway
    gateway --> auth
    auth --> queue
    queue --> worker
```

### PDF 생성과 파일 저장

```mermaid
flowchart TB
    worker["Render Worker"]
    renderer["Papermake / Typst 렌더"]
    storage["S3 / MinIO<br/>PDF 저장"]
    signed["Signed URL"]

    worker --> renderer
    renderer --> storage
    storage --> signed
```

### 증적과 결과 전달

```mermaid
flowchart TB
    worker["Render Worker"]
    evidence["입력, 템플릿,<br/>출력 해시 증적"]
    analytics["ClickHouse 렌더 이벤트"]
    webhook["서명 Webhook"]
    verify["동일 조건 재렌더 및 해시 비교"]

    worker -.->|출력 해시와 상태 갱신| evidence
    worker -.->|렌더 이벤트| analytics
    worker -.->|완료 결과| webhook
    evidence -.->|별도 요청 시| verify
```

재현성 검증은 문서 생성이 끝난 뒤 별도로 요청할 수 있습니다.

## 결과와 현재 상태

로컬 환경에서 Papermake로 PDF/A 문서를 생성하고 내려받는 과정을 확인했습니다.
같은 템플릿과 입력값으로 문서를 다시 만들었을 때 두 파일의 `outputHash`가 일치했습니다.

핵심 기능은 구현했고 일부 확장 기능을 개발하고 있습니다.
자동화 테스트와 CI 구성, 운영 환경 배포가 남아 있습니다.
