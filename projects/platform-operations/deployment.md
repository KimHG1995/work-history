# 개발 환경과 운영 환경의 배포 자동화

[프로젝트 개요](README.md)로 돌아갑니다.

Bitbucket Pipelines로 빌드와 테스트, 배포를 자동화했습니다.
개발 서버에는 코드 병합 후 자동으로 배포하고, 운영 서버에 배포할 때는 승인을 거치도록 했습니다.

## 기본 정보

| 항목 | 내용 |
| --- | --- |
| 작업 기간 | 2021-07 ~ 2024-01 재직 중 |
| 맡은 범위 | Bitbucket Pipelines 작성 |
| 개발 상태 | 개발 완료 |
| 운영 상태 | 재직 당시 운영 반영 |

## 배경과 과제

기존에는 배포할 때마다 EC2에 접속해 같은 절차를 반복했습니다. 반복 작업을 줄이면서 운영 배포 시점을 담당자가 결정할 수 있어야 했습니다.

## 역할 분담

- **선임 개발자**　AWS Elastic Beanstalk 환경 구성
- **본인**　해당 환경에 배포하는 Bitbucket Pipelines 작성

## 기술 스택

| 구분 | 기술 |
| --- | --- |
| 배포 자동화 | Bitbucket Pipelines |
| 배포 환경 | AWS Elastic Beanstalk |

## 어떻게 해결했는지

코드를 병합하면 Bitbucket Pipelines에서 빌드와 테스트를 실행하도록 했습니다.
두 단계를 통과하면 개발 환경에는 바로 배포합니다.
운영 환경에서는 담당자가 승인한 뒤에만 Elastic Beanstalk에 배포하도록 설정했습니다.

## 결과와 현재 상태

재직 당시 이 절차를 도입해 개발자가 EC2에서 직접 반복하던 배포 작업을 줄였습니다. 운영 환경에는 수동 승인 절차를 유지했습니다.

## 배포 방식 변경

```mermaid
flowchart TD
    merge["코드 병합"] --> pipeline["Bitbucket Pipelines<br/>자동 실행"]
    pipeline --> build["코드 빌드와 테스트"]
    build --> environment{"배포 환경"}
    environment -->|개발| dev["개발 환경에 배포"]
    environment -->|운영| verify["운영 배포 수동 승인"]
    verify --> prod["운영 환경에 배포"]
```
