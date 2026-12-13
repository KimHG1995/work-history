# AI 코딩 도구와 코드 검증 자동화

[프로젝트 목록](../README.md)으로 돌아갑니다.

Codex와 Claude Code가 작업 범위를 확인하고 코드를 수정한 뒤 검사 결과에 따라 오류를 고치도록 설정했습니다.
기존 프로젝트의 의존성을 바꾸지 않고 함수 호출 관계와 타입을 조회할 수 있는 분석 도구도 연결했습니다.

## 기본 정보

| 항목 | 내용 |
| --- | --- |
| 프로젝트 구분 | 사이드 |
| 회사 설명 | 해당 없음 |
| 참여 기간 | 2026-05 ~ 현재 |
| 맡은 범위 | 작업 규칙 설계, 코드 검사 자동화, 도구 설치와 회귀 테스트, MCP를 통한 TypeScript 분석 도구 연동 |

## 설계 목표

프로젝트마다 검사 명령이 달라 공통 작업 규칙과 프로젝트별 설정을 분리했습니다.
타입 검사, 린트, 테스트 결과를 AI에 전달해 다음 수정에 활용하도록 했습니다.

| 도구 | 역할 |
| --- | --- |
| Codex | 변경한 파일에 맞는 검사 선택, 오류 수정 후 재검사 |
| Claude Code | Rules, Skills, Hooks를 이용한 요구사항 확인과 편집 전후 검사 |
| TypeScript 코드 그래프 | MCP를 통한 심볼, 타입, 함수 호출 관계 조회 |

## 전체 흐름

### 규칙 확인과 구현

```mermaid
flowchart TB
    request["요구사항과 완료 조건 확인"]
    context["규칙과 코드 관계 확인"]
    implement["요청 범위 안에서 구현"]
    tsGraph["TypeScript 코드 그래프 MCP"]

    request --> context
    context --> implement
    tsGraph --> context
```

### 검사와 수정

```mermaid
flowchart TB
    implement["요청 범위 안에서 구현"]
    select["변경 범위에 맞는 검사 선택"]
    check["typecheck, lint, test 실행"]
    feedback["검사 결과를 AI에 전달"]
    decision{"수정 필요"}
    fix["문제 수정"]
    report["변경 내용과 검증 결과 보고"]

    implement --> select
    select --> check
    check --> feedback
    feedback --> decision
    decision -->|있음| fix
    fix --> select
    decision -->|없음| report
```

## 검증 기준

작업을 마칠 때는 실제 코드 변경 내용과 프로젝트의 타입 검사, 린트, 테스트 결과를 함께 확인합니다.
코드 그래프는 호출 관계를 파악할 때 사용합니다. 함수가 실제로 어떻게 동작하는지는 원본 코드와 테스트로 확인합니다.

## 작업 목록

| 작업 | 요약 |
| --- | --- |
| [Codex 코드 검증 자동화](codex-quality.md) | Codex가 변경한 파일에 맞는 검사를 고르고 오류를 수정한 뒤 관련 검사를 다시 실행하도록 설정했습니다. |
| [Claude Code 편집 전후 검사](claude-workflow.md) | 편집 전에 작업 브랜치를 확인하고 편집 후에는 파일에 맞춰 타입 검사나 테스트를 실행하는 훅을 만들었습니다. |
| [TypeScript 코드 분석 도구 연동](typescript-graph.md) | 프로젝트의 의존성을 바꾸지 않고 AI가 함수 호출 관계와 타입을 조회할 수 있도록 분석 도구를 MCP로 연결했습니다. |
