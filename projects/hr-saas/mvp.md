# 전자계약과 현장 업무 관리

[프로젝트 개요](README.md)로 돌아갑니다.

전자계약과 현장 업무 보고 기능을 갖춘 HR 서비스의 MVP를 개발했습니다.
관리자용 웹과 사용자용 웹, 서버를 배포하고 실제로 접속해 업무 절차를 검증했습니다.

## 기본 정보

| 항목 | 내용 |
| --- | --- |
| 작업 기간 | 2025-09 ~ 2025-11 |
| 맡은 범위 | 관리자용 웹과 사용자용 웹, 서버, DB, 인증, 파일 저장, 배포 |
| 개발 상태 | MVP 개발과 작업물 전달 완료 |
| 운영 상태 | 검증 환경 배포와 결과물 전달 후 프로젝트 종료 |

## 배경과 과제

HR 서비스의 실현 가능성을 검증하는 프로젝트(PoC)였습니다.
관리자와 사용자가 웹에서 계약을 주고받고 현장 업무를 보고할 수 있도록 인증, 전자계약, 파일 저장 기능을 연결해야 했습니다.

## 기술 스택

| 구분 | 기술 |
| --- | --- |
| 언어 | TypeScript |
| 프론트엔드 | Next.js |
| 백엔드 | NestJS, Prisma, Zod |
| API 스펙 | Swagger, OpenAPI, openapi-typescript-codegen |
| 공통 코드 관리 | pnpm workspace, Turborepo |
| 데이터베이스 | Supabase PostgreSQL |
| 인증 | Supabase Auth |
| 스토리지 | Supabase Storage, S3 방식 파일 저장 |
| 배포 | Vercel, Render |
| 도메인과 라우팅 | Cloudflare |
| 전자계약 연동 | Glosign |

## 어떻게 해결했는지

### 서버와 프론트엔드 구조

서버는 업무별 NestJS 모듈로 나누고, 요청 처리와 업무 로직, DB 접근을 분리했습니다.

| 구성 | 맡은 일 |
| --- | --- |
| Controller | API 요청과 응답 처리 |
| Service | 계약, 출퇴근, 급여 등 업무 로직 처리 |
| Repository | Prisma를 통한 DB 조회와 저장 |
| DTO와 Zod | 요청 데이터 구조 정의와 입력값 검증 |
| 공통 처리 | 인증, 권한 검사, 응답 형식과 오류 처리 |

Prisma 스키마는 별도 저장소에서 관리하고 서버에 Git submodule로 연결했습니다.
전자계약은 Glosign 연동 코드를 분리해 계약 생성과 전송, 상태 동기화에 사용했습니다.

관리자용 웹과 사용자용 웹은 하나의 모노레포에서 관리했습니다.

| 경로 | 맡은 일 |
| --- | --- |
| `apps/admin` | 관리자 웹 |
| `apps/client` | 사용자 웹 |
| `packages/lib` | 인증, API 호출, 업무별 공통 로직 |
| `packages/ui` | 공통 UI |
| `packages/types`, `packages/config` | 공통 타입과 설정 |

### OpenAPI 기반 코드 생성

서버의 DTO와 Swagger 설정에서 API 스펙을 생성했습니다.
인증 방식과 성공 및 오류 응답을 정의하는 데코레이터를 여러 API에서 함께 쓸 수 있도록 만들었습니다.
Swagger UI는 `/api`, JSON 스펙은 `/api-json`으로 제공하도록 구성했습니다.
운영 환경에서는 Swagger를 비활성화했습니다.

프론트엔드에서 개발을 시작하거나 기본 빌드를 실행하기 전에 OpenAPI 명세를 내려받도록 했습니다.
`openapi-typescript-codegen`으로 TypeScript 타입과 Axios 호출 코드를 생성해 `packages/lib/src/generated/api`에 저장합니다.

두 웹 앱은 이 코드를 함께 사용합니다.
각 업무에 맞는 서비스 코드에서 인증 토큰과 응답을 처리합니다.
예약 동기화와 자동 PR 생성은 구현을 마치지 못했습니다.

```mermaid
flowchart TB
    dto["NestJS DTO와 Swagger 설정"] --> spec["OpenAPI JSON: /api-json"]
    spec --> fetch["개발 시작 또는 빌드 전 스펙 수신"]
    fetch --> codegen["TypeScript 타입과 Axios 코드 생성"]
    codegen --> shared["공통 패키지: packages/lib"]
    shared --> admin["관리자 웹"]
    shared --> client["사용자 웹"]
```

### 회사와 역할별 접근 범위

여러 회사가 하나의 서비스를 사용하는 멀티테넌트 구조로 설계했습니다.
역할은 `WORKER`, `OWNER`, `ADMIN`, `MANAGER`, `SUPER_ADMIN`으로 구분했습니다.
회사와 역할에 따라 접근 범위와 조회할 수 있는 계약이 달라지도록 구현했습니다.

### 전자계약과 현장 업무

관리자가 템플릿을 올리고 계약을 생성해 참여자에게 보낼 수 있게 했습니다.
참여자와 계약 상태를 관리하고, 전자계약 서비스의 변경 사항을 반영했습니다.

협력사 관리, 작업 보고, 알림 기능도 개발했습니다.
계약 문서와 보고서 파일은 스토리지에 저장합니다.
사용자, 회사, 초대, 계약, 출퇴근, 급여, 문의, 약관, 대시보드는 업무별로 API를 나눴습니다.

### 배포와 검증

Next.js로 개발한 두 웹 앱은 Vercel에, NestJS 서버는 Render 무료 요금제에 배포했습니다.
Cloudflare에서 도메인과 라우팅을 설정해 비용 한도 안에서 서비스를 검증할 수 있게 했습니다.

## 서비스 구성

```mermaid
flowchart TB
    cloudflare["Cloudflare<br/>도메인 및 라우팅"]

    subgraph web["Vercel / Next.js"]
        direction LR
        admin["관리자 웹"]
        client["사용자 웹"]
    end

    subgraph apiLayer["Render"]
        server["NestJS API"]
    end

    subgraph supabase["Supabase"]
        direction LR
        auth["Auth"]
        db[("PostgreSQL")]
        files[("Storage")]
    end

    glosign["Glosign<br/>전자계약 API"]

    cloudflare -.->|도메인| admin
    cloudflare -.->|도메인| client
    cloudflare -.->|도메인| server
    admin -->|API 요청| server
    client -->|API 요청| server
    server ---|인증 연동| auth
    server -->|Prisma| db
    server -->|파일 저장 및 조회| files
    server -->|전자계약 연동| glosign
```

Supabase에서 인증, 업무 데이터와 파일 저장을 관리합니다. NestJS 서버는 계약과 출퇴근 업무를 처리하고 접근 권한을 확인합니다. 그림의 점선은 Cloudflare를 통한 도메인 연결을 나타냅니다.

## 계약 처리 흐름

```mermaid
flowchart TD
    template["계약 템플릿 업로드와 관리"] --> create["계약 생성"]
    create --> participant["참여자 관리"]
    participant --> send["계약 전송"]
    send --> status["상태 조회와 동기화"]
    status --> view["회사와 역할에 따른 계약 조회"]
```

## 결과와 현재 상태

배포한 환경에서 로그인, 전자계약, 파일 저장 등 핵심 기능을 확인했습니다. 검증을 마친 뒤 결과물을 전달하고 프로젝트를 종료했습니다.
