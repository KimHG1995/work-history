# 계열사 연동 서비스 개편

[프로젝트 개요](README.md)로 돌아갑니다.

계열사 교육 플랫폼과 연동되는 서비스의 Java 서버를 NestJS로 전환했습니다.
인프라 구성과 배포 자동화, 사용자용 ‘자랑하기’ 페이지와 관리자 화면 개발도 맡았습니다.

## 기본 정보

| 항목 | 내용 |
| --- | --- |
| 작업 기간 | 2024-01 ~ 2025-10 재직 중 |
| 맡은 범위 | 서버 분석과 전환, 인프라 구성, 배포 자동화, 사용자 웹과 관리자 화면 개발 |
| 개발 상태 | 개발 완료 |
| 운영 상태 | 재직 당시 운영 반영 |

## 배경과 과제

계열사 교육 플랫폼에 APK로 연동되는 서비스의 기존 기능을 유지해야 했습니다.
일정이 짧아 먼저 Java 코드에서 기능별로 요청과 데이터를 처리하는 과정을 파악했습니다.

## 역할 분담

| 담당 역할 | 맡은 일 |
| --- | --- |
| 본인 | 인프라 구성, 서버 개발, GitHub Actions와 ECR을 이용한 배포 자동화, ‘자랑하기’ 페이지와 관리자 화면 개발 |
| 기존 클라이언트 담당자 | 클라이언트 전체 개발 |
| 클라이언트 유지보수 담당자 | 클라이언트 유지보수와 추가 개발 |

## 기술 스택

| 구분 | 기술 |
| --- | --- |
| 언어 | TypeScript |
| 프론트엔드 | Next.js, Tailwind CSS, TanStack |
| 백엔드 | NestJS, Zod, Prisma |
| 데이터베이스 | MySQL |
| 인프라와 배포 | GitHub Actions, EC2, ECR, Docker |
| 배포 알림 | Slack |

TanStack은 관리자 페이지에 사용했습니다.

## 어떻게 해결했는지

### 기존 서버 분석과 재구성

기존 기능이 같은 방식으로 동작하도록 Java 서버의 처리 절차를 확인하고 NestJS, Prisma, MySQL로 다시 구현했습니다.

### 사용자 페이지와 관리자 화면

사용자가 이용하는 ‘자랑하기’ 페이지를 Next.js로 개발했습니다.
관리자가 사용자 등급에 따라 표시할 화면을 설정할 수 있도록 관리 화면과 API를 개발했습니다.
운영 대시보드에는 그림 수와 유입 지표를 표시했습니다.

### 인프라와 배포 자동화

GitHub Actions에서 개발 환경과 운영 환경의 배포 절차를 나눴습니다.

- **개발**　`develop` 푸시 시 EC2에서 Prisma 클라이언트 생성, 서버 빌드 및 실행
- **운영**　`main` 푸시 시 Docker 이미지 빌드, ECR 등록 후 EC2 컨테이너 교체
- **결과 확인**　성공, 실패 알림을 Slack으로 전달

## 작업 흐름

```mermaid
flowchart TD
    analyze["기존 Java 서버와<br/>처리 흐름 분석"] --> spec["기존 요구사항과 기능 확인"]
    spec --> server["기존 기능을 유지한<br/>NestJS 서버 개발"]
    spec --> web["자랑하기 웹 페이지와 관리자 페이지 개발"]
    server --> infra["개발과 운영 인프라 구성"]
    infra --> deploy["GitHub Actions 배포 자동화"]
```

## 개발과 운영 배포 흐름

### 개발 환경 배포

```mermaid
flowchart TB
    dev["develop 브랜치 푸시"] --> devaction["GitHub Actions"]
    devaction --> devec2["개발 EC2 접속"]
    devec2 --> build["Prisma 클라이언트 생성<br/>서버 빌드"]
    build --> run["개발 서버 실행"]
    devaction -.->|배포 결과| slack["Slack 배포 알림"]
```

### 운영 환경 배포

```mermaid
flowchart TB
    prod["main 브랜치 푸시"] --> prodaction["GitHub Actions"]
    prodaction --> image["Docker 이미지 빌드"]
    image --> ecr["ECR에 이미지 저장"]
    ecr --> prodec2["운영 EC2 접속<br/>이미지 다운로드"]
    prodec2 --> replace["기존 컨테이너 교체와 실행"]
    prodaction -.->|배포 결과| slack["Slack 배포 알림"]
```

## 결과와 현재 상태

기존 서비스 기능을 유지하면서 서버를 교체하고 사용자 페이지와 관리자 기능을 함께 배포했습니다. 개발 환경과 운영 환경 모두 배포 결과를 Slack에서 확인할 수 있게 됐습니다.
