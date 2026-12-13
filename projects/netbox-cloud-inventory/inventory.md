# NetBox 클라우드 자산 관리

[프로젝트 개요](README.md)로 돌아갑니다.

AWS와 NAVER Cloud Platform의 여러 계정에 있는 인프라 자산을 NetBox에 모아 조회하는 시제품(PoC)을 개발했습니다.
사용자가 클라우드 콘솔에서 내려받은 파일을 올리고 변경 내용을 승인하면 NetBox에 반영합니다.

[코드 저장소](https://github.com/KimHG1995/netbox-cloud-inventory)

## 기본 정보

| 항목 | 내용 |
| --- | --- |
| 작업 기간 | 2026-07 |
| 맡은 범위 | 자산 모델과 동기화 정책 설계, FastAPI 화면과 API, 파일 변환, PostgreSQL 작업 큐, NetBox 연동, 테스트와 로컬 통합 환경 |
| 개발 상태 | 파일을 직접 올려 자산을 등록하는 기능 개발 완료 |
| 운영 상태 | 합성 데이터와 테스트 계정으로 로컬 통합 검증 완료, 운영 계정 연동 전 |

## 배경과 과제

서버에 연결된 네트워크, IP, DNS, 데이터베이스를 파악하려면 클라우드 계정마다 콘솔을 따로 열어야 했습니다.
자산 정보를 문서에 직접 적어 관리하다 보면 실제 구성과 기록이 달라질 수 있었습니다.

자산 조회와 관리는 NetBox에 맡기고, 클라우드별로 다른 파일 형식을 공통 데이터 구조로 변환하는 기능을 개발했습니다.

## 기술 스택

| 구분 | 기술 |
| --- | --- |
| 언어 | Python 3.12 |
| API와 UI | FastAPI, 서버 렌더링 HTML |
| 제어 데이터베이스 | PostgreSQL, SQLAlchemy, Alembic |
| 자산 관리 | NetBox 4.6, NetBox Custom Objects |
| 파일 처리 | CSV, XLSX, JSON Schema |
| 개발 환경 | uv, Docker Compose |
| 테스트와 자동화 | pytest, GitHub Actions |

## 어떻게 해결했는지

### 자산 정보와 작업 이력 분리

NetBox에는 자산과 자산 간 연결 관계를 저장했습니다.
PostgreSQL에는 파일 정보, 작업 큐, 실행 상태와 변경 미리보기 등 파일을 처리하는 데 필요한 정보만 저장했습니다.

여러 클라우드에서 공통으로 쓰는 자산은 NetBox 기본 모델로, 공급자별로 다른 항목은 Custom Object로 관리했습니다.

- Region과 Zone
- VPC와 Subnet
- Virtual Machine과 Network Interface
- 사설 IP와 공인 IP
- Load Balancer
- Domain과 DNS
- Managed Database
- Object Storage
- Business Service와 Owner

### 공급자별 입력을 공통 모델로 정규화

파일 형식과 관계없이 같은 절차로 자산을 비교하고 반영할 수 있도록 각 파서의 출력 형식을 `ResourceBatch`로 통일했습니다.

현재 다음 파일을 직접 올릴 수 있습니다.

- AWS Resource Explorer CSV
- NAVER Cloud Platform Server 목록 XLSX
- NAVER Cloud Platform Public IP 목록 XLSX
- NAVER Cloud Platform Load Balancer 목록 XLSX
- NAVER Cloud Platform Object Storage 목록 XLSX
- 전체 관계를 표현하는 표준 JSON Import Bundle

같은 파일을 여러 번 올려도 같은 자산을 식별하도록 `cloud_uid`를 만들었습니다.
클라우드 공급자, 영역(realm), 계정 ID, 리전, 자산 유형, 외부 ID를 조합한 값입니다.

### 변경 내용 확인과 승인

파일을 읽어 공통 형식으로 변환한 뒤 NetBox에 저장된 정보와 비교합니다. 새로 만들거나 수정할 항목, 경고와 오류를 미리 보여 줍니다.

미리보기 단계에서 변경 내용의 해시를 저장했습니다. 승인 후 반영할 때 해시가 일치하는지 확인해 사용자가 검토한 내용만 적용합니다.

자산 간 의존 관계에 따라 순서대로 반영하고 각 단계의 완료 지점을 저장합니다. 도중에 실패하면 마지막으로 완료한 단계에 이어서 처리할 수 있습니다.

### 기존 운영 정보와 수동 편집 보존

VM 상태, VPC, 서브넷, IP는 파일에서 읽은 값으로 갱신합니다.
NetBox에서 운영자가 직접 관리하는 담당자, 업무 서비스, 설명, 운영 메모는 그대로 유지합니다.

### 불완전한 파일로 인한 잘못된 비활성화 방지

사용자가 올린 파일에 모든 자산이 들어 있다는 보장이 없습니다. 파일에서 찾지 못한 자산도 NetBox에서 자동으로 비활성화하거나 삭제하지 않습니다.

향후 자동 수집기에는 별도의 정책을 적용할 계획입니다.
전체 범위를 성공적으로 조회한 경우에만 누락 여부를 판단합니다.
처음 누락된 자산은 확인 대상으로 두고 연속으로 누락될 때만 비활성화하도록 설계했습니다.
영구 삭제는 수집기의 역할에서 제외했습니다.

### 파일 업로드와 작업 처리를 API에서 분리

API는 파일 크기와 확장자, 실제 파일 형식을 검사하고 원본을 별도로 저장합니다.
시간이 오래 걸리는 비교와 반영 작업은 PostgreSQL 작업 큐를 통해 워커에 전달합니다.

워커는 파일을 `ResourceBatch`로 변환하고 NetBox의 현재 상태와 비교한 결과를 보여 줍니다.
사용자가 승인한 내용만 반영하고 자산별로 생성, 변경, 변경 없음 중 하나를 기록합니다.

### 클라우드 API 연동 계획

현재 구현한 범위는 파일을 직접 올려 자산을 조회하고 변경 사항을 반영하는 단계까지입니다.
향후 AWS와 NAVER Cloud Platform의 API 수집기도 `ResourceBatch`를 반환하도록 설계했습니다.
이렇게 하면 파일 처리에 쓰는 비교와 반영 코드를 다시 사용할 수 있습니다.

## 처리 흐름

### 파일 처리와 변경 내용 미리보기

```mermaid
flowchart TB
    export["AWS 또는 NCP<br/>자산 파일"]
    validate["파일 검증과 원본 저장"]
    parser["공급자별 파일 분석"]
    batch["공통 ResourceBatch"]
    current["현재 NetBox 자산 조회"]
    diff["생성, 변경, 경고, 오류 비교"]
    preview["변경 내용과<br/>해시 저장"]

    export --> validate
    validate --> parser
    parser --> batch
    batch --> current
    current --> diff
    diff --> preview
```

### 승인한 변경 사항 반영과 결과 기록

```mermaid
flowchart TB
    preview["변경 내용과<br/>해시 저장"]
    approve["사용자 확인 후 반영"]
    worker["워커가 단계별로 반영"]
    netbox["NetBox Upsert<br/>관계 연결"]
    history["실행 결과와 완료 지점 기록"]

    preview --> approve
    approve --> worker
    worker --> netbox
    netbox --> history
```

미리보기에서 승인한 변경 내용과 반영할 내용의 해시가 같은지 확인한 뒤 작업을 시작합니다.

## 결과와 현재 상태

AWS의 CSV 파일, NAVER Cloud Platform의 XLSX 파일과 표준 JSON 파일을 같은 형식으로 변환했습니다.
승인한 변경 사항만 반영하며, 같은 파일을 다시 올려도 기존 자산과 운영자가 작성한 정보를 유지합니다.

합성 데이터와 테스트 계정으로 Docker Compose 환경에서 전체 과정을 검증했습니다.
GitHub Actions에도 기본 검사를 설정했습니다.
클라우드 API를 통한 자동 수집, 운영 계정 연결, SSO와 Secret Manager 연동은 남아 있습니다.
