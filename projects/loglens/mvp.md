# loglens API 로그 분석

[프로젝트 개요](README.md)로 돌아갑니다.

API 로그를 저장할 때 ClickHouse에서 요청 수와 응답 시간, 오류 건수를 미리 집계합니다.
운영자는 리포트 API로 통계를 조회하고 트래픽이나 서버 오류가 급증하면 Slack으로 알림을 받습니다.

[코드 저장소](https://github.com/KimHG1995/loglens)

## 기본 정보

| 항목 | 내용 |
| --- | --- |
| 작업 기간 | 2026-07 |
| 맡은 범위 | 요구사항과 데이터 구조 설계, 로그 수집 파이프라인, ClickHouse 집계, 리포트 API, 급증 탐지와 Slack 알림, 테스트와 CI |
| 개발 상태 | MVP 개발 완료 |
| 운영 상태 | 로컬 환경과 E2E 테스트에서 동작 확인 |

## 배경과 과제

운영 지표를 확인할 때마다 원본 로그를 다시 읽고 같은 통계를 계산해야 했습니다.
Kibana에서 제공하는 기능 중 트래픽, 응답 시간, 오류 현황에 초점을 맞췄습니다. 이 세 가지 통계를 미리 계산하고 리포트 API로 제공했습니다.

## 기술 스택

| 구분 | 기술 |
| --- | --- |
| 언어 | TypeScript |
| 백엔드 | NestJS 11, Zod, nestjs-cls, Pino |
| 데이터베이스 | ClickHouse 25.3 LTS |
| 데이터 처리 | MergeTree, SummingMergeTree, AggregatingMergeTree, Materialized View |
| API 문서와 타입 | Swagger, OpenAPI, openapi-typescript |
| 자동화와 알림 | NestJS Schedule, Slack Webhook, GitHub Actions |
| 개발 환경 | pnpm, Docker Compose, Jest |

## 어떻게 해결했는지

### 로그 수집과 배치 저장

서비스 자체의 요청은 Access Log 미들웨어에서 수집합니다. 외부 서비스는 `POST /v1/logs`로 한 번에 최대 1,000건을 보낼 수 있습니다.

애플리케이션의 버퍼에 로그를 모았다가 기본 설정으로 1,000건이 쌓이거나 2초가 지나면 ClickHouse에 저장합니다.
여러 저장 작업이 겹치지 않도록 순서대로 실행하고, 애플리케이션을 종료할 때는 버퍼에 남은 로그까지 저장합니다.

저장 방식은 `LogSink` 인터페이스로 분리했습니다. 추후 Kafka 등 다른 수집 도구를 연결할 수 있도록 한 설계입니다.

### 로그 저장 시점에 통계 집계

원본 로그는 `raw_events`에 저장합니다. 새 로그가 들어오면 ClickHouse의 Materialized View가 통계별 집계 테이블을 갱신합니다.

- 분, 시간 단위 요청 수는 `SummingMergeTree`로 집계했습니다.
- API별 평균 응답 시간과 p50, p95, p99는 `AggregatingMergeTree`와 분위수 집계 상태(quantile state)를 사용해 계산했습니다.
- 4xx와 5xx 오류는 별도 집계 테이블에 저장했습니다.

리포트 API는 원본 로그 전체를 다시 읽을 필요 없이 집계 테이블만 조회합니다.

### 운영 리포트 API

다음 지표를 API로 제공합니다.

- 분, 시간 단위 트래픽과 상태 코드별 요청 수
- API별 평균, p50, p95, p99 응답 시간
- 오류가 많은 API와 4xx, 5xx 필터
- 트래픽과 5xx 급증 탐지 이력

모든 리포트는 JSON 응답과 CSV 다운로드를 지원합니다.

### 급증 탐지와 Slack 알림

매분 직전 1분의 요청 수와 5xx 오류 건수를 이전 구간의 이동 평균과 비교합니다.

최소 건수와 이동 평균의 배수를 기준으로 정한 임계값을 넘으면 급증으로 판단합니다.
탐지 이력은 ClickHouse에 저장하고 Slack 웹훅으로 담당자에게 알립니다.
Slack이 설정되지 않았거나 전송에 실패해도 탐지 작업 자체는 계속 동작하도록 분리했습니다.

### 공통 API 규칙과 검증

- `x-request-id`를 기준으로 traceId를 생성하거나 이어받아 구조화 로그, 오류 응답과 저장 로그에 함께 전달했습니다.
- 모든 API 오류는 RFC 7807 `problem+json` 형식으로 통일했습니다.
- 환경 변수와 요청, 응답 스키마는 Zod를 기준으로 정의했습니다.
- Zod DTO에서 OpenAPI 문서를 생성하고 `openapi-typescript`로 프론트에서 사용할 타입을 자동 생성했습니다.
- GitHub Actions에서 린트, 빌드, 단위 테스트와 ClickHouse 기반 E2E 테스트를 실행하고 OpenAPI 문서가 최신 상태인지 확인합니다.

## 처리 흐름

### 로그 수집과 사전 집계

```mermaid
flowchart TB
    service["자체 또는 외부 서비스<br/>API 로그"]
    sink["LogSink"]
    buffer["인메모리 버퍼"]
    batch["배치 단위 ClickHouse 저장"]
    raw["ClickHouse raw_events"]
    traffic["분, 시간 트래픽 집계"]
    latency["API 응답 시간 집계"]
    error["오류 집계"]

    service --> sink
    sink --> buffer
    buffer --> batch
    batch --> raw
    raw -->|Materialized View| traffic
    raw -->|Materialized View| latency
    raw -->|Materialized View| error
```

### 리포트 조회와 급증 탐지

```mermaid
flowchart LR
    subgraph Collection["집계 테이블"]
        latency["API 응답 시간 집계"]
        traffic["분, 시간 트래픽 집계"]
        error["오류 집계"]
    end

    subgraph Core["조회와 탐지"]
        report["집계 테이블 기반 리포트 API"]
        detect["매분 급증 탐지"]
    end

    subgraph Action["결과와 알림"]
        history["탐지 이력 저장"]
        slack["Slack 알림"]
    end

    latency --> report
    traffic --> report
    traffic --> detect
    error --> report
    error --> detect
    detect --> history
    detect --> slack
```

## 결과와 현재 상태

요청 수, 응답 시간과 오류 통계를 JSON 또는 CSV로 조회할 수 있습니다.
로컬 환경에서 로그 수집부터 집계와 조회까지 확인했고, 리팩터링 후 단위 테스트 24건과 E2E 테스트 21건을 통과했습니다.
GitHub Actions에서도 같은 검사를 실행하도록 설정했습니다.
