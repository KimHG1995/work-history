# 프로젝트 목록

[경력기술서](../experience.md)로 돌아갑니다.

## 회사 프로젝트

### 공공 교육 플랫폼

2025-11 ~ 현재 / [프로젝트 개요](public-education/README.md)

| 작업 | 요약 |
| --- | --- |
| [예약 안내를 알림톡으로 전환](public-education/reservation-messages.md) | 알림톡 전환을 제안하고 발송 방식을 바꿔 건당 비용을 30원에서 7.5원으로 낮췄습니다. |
| [출결 관리와 단체 인증](public-education/attendance.md) | 출결 상태를 한 트랜잭션에서 변경하고 단체 인증은 병렬로 처리해 실패한 건을 따로 표시했습니다. |
| [예약과 취소의 동시 요청 처리](public-education/reservation.md) | 여러 요청이 겹쳐도 예약 상태와 잔여 인원이 어긋나지 않도록 트랜잭션과 MySQL 잠금을 적용했습니다. |
| [운영 데이터 집계와 Google Sheets 자동화](public-education/google-sheets-automation.md) | 시트 18개를 정기적으로 갱신하고, 원본 데이터가 약 1천만 건인 작업은 데이터를 나눠 처리했습니다. |
| [공공 교육 플랫폼 개발과 운영](public-education/operations.md) | 예약과 출결 관리 API, 일부 React 화면을 개발하고 운영 중 발생하는 오류에 대응하고 있습니다. |

### 교육 서비스

2024-01 ~ 2025-10 / [프로젝트 개요](education-services/README.md)

| 작업 | 요약 |
| --- | --- |
| [쿠폰 발급과 제휴사 연동](education-services/promotion.md) | 판매처별 구매 정보를 받아 쿠폰을 발급하는 서버와 관리자 화면을 개발하고 공통 정책을 템플릿으로 분리했습니다. |
| [AI 그림 심리검사 서비스 개편](education-services/assessment-renewal.md) | 여러 서비스가 검사 기능을 함께 쓸 수 있도록 Java Spring 서버를 NestJS와 Drizzle 기반의 공통 서버로 전환했습니다. |
| [통합 알림 시스템](education-services/notifications.md) | 서비스마다 따로 보내던 알림을 한 시스템에서 처리하고 요청부터 최종 전송 결과까지 추적할 수 있게 했습니다. |
| [계열사 연동 서비스 개편](education-services/art-service-renewal.md) | Java 서버를 NestJS로 전환하고 배포를 자동화했으며, ‘자랑하기’ 페이지와 관리자 화면을 개발했습니다. |
| [개인 고객용 서비스의 관리자 화면](education-services/b2c-admin.md) | 관리자 시스템을 인수해 수업, 출석, 사용자 등급을 관리하는 화면과 API를 개발하고 유지보수했습니다. |
| [수강 앱 서버 개발과 데이터 이전](education-services/class-app-server.md) | 선임 개발자가 주도한 설계를 지원하고 수강 앱 서버 개발과 기존 데이터 이전을 맡았습니다. |

### 단기 구인구직 플랫폼

2021-07 ~ 2024-01 / [프로젝트 개요](platform-operations/README.md)

| 작업 | 요약 |
| --- | --- |
| [사내 관리자 시스템 구축](platform-operations/initial-admin.md) | 운영자가 개발자에게 요청하던 업무를 직접 처리할 수 있도록 사내 관리자 시스템을 단독으로 개발했습니다. |
| [급여 정산과 환불 관리](platform-operations/settlement.md) | 사내에서 급여 지급과 환불을 처리할 수 있도록 관리자 화면, 서버, 데이터베이스를 단독으로 개발했습니다. |
| [관리자 화면의 단계별 전환](platform-operations/admin-improvement.md) | 인터널팀을 이끌며 화면 개편을 기획하고 기능을 하나씩 전환할 수 있도록 API 버전을 나눴습니다. |
| [데이터 분석 환경과 대시보드](platform-operations/data-analytics.md) | 분석 담당자와 데이터 구조를 정하고 대시보드에서 미리 집계한 통계를 조회할 수 있게 했습니다. |
| [개발 환경과 운영 환경의 배포 자동화](platform-operations/deployment.md) | Bitbucket Pipelines에서 개발 서버는 자동으로, 운영 서버는 승인 후에 배포하도록 설정했습니다. |
| [이벤트 공통 기능 개발](platform-operations/event-system.md) | 광고 유입 추적, 푸시 발송, 지표 수집 기능을 여러 이벤트에서 재사용할 수 있도록 공통 모듈로 만들었습니다. |

### TTS 서비스

2020-12 ~ 2021-06 (인턴) / [발음 교정과 웹 서비스 유지보수](../experience.md#tts-서비스-기업)

## 사이드 프로젝트

### PaperTrail 전자문서 생성과 검증

2026-07 / [프로젝트 개요](papertrail/README.md)

| 작업 | 요약 |
| --- | --- |
| [PaperTrail 문서 생성과 검증](papertrail/platform.md) | PDF를 비동기로 생성하고 같은 입력과 템플릿으로 다시 만든 문서의 해시를 비교하는 기능을 구현했습니다. |

### AI 코딩 도구와 코드 검증 자동화

2026-05 ~ 현재 / [프로젝트 개요](ai-development-setup/README.md)

| 작업 | 요약 |
| --- | --- |
| [Codex 코드 검증 자동화](ai-development-setup/codex-quality.md) | Codex가 변경한 파일에 맞는 검사를 고르고 오류를 수정한 뒤 관련 검사를 다시 실행하도록 설정했습니다. |
| [Claude Code 편집 전후 검사](ai-development-setup/claude-workflow.md) | 편집 전에 작업 브랜치를 확인하고 편집 후에는 파일에 맞춰 타입 검사나 테스트를 실행하는 훅을 만들었습니다. |
| [TypeScript 코드 분석 도구 연동](ai-development-setup/typescript-graph.md) | 프로젝트의 의존성을 바꾸지 않고 AI가 함수 호출 관계와 타입을 조회할 수 있도록 분석 도구를 MCP로 연결했습니다. |

### loglens API 로그 분석

2026-07 / [프로젝트 개요](loglens/README.md)

| 작업 | 요약 |
| --- | --- |
| [loglens API 로그 분석](loglens/mvp.md) | ClickHouse에서 로그를 저장할 때 통계를 미리 집계하고 트래픽이나 서버 오류가 급증하면 Slack으로 알리도록 했습니다. |

### NetBox Cloud Inventory

2026-07 / [프로젝트 개요](netbox-cloud-inventory/README.md)

| 작업 | 요약 |
| --- | --- |
| [NetBox 클라우드 자산 관리](netbox-cloud-inventory/inventory.md) | AWS와 NAVER Cloud Platform에서 내려받은 파일을 같은 형식으로 변환하고 승인한 변경 사항만 NetBox에 반영하도록 했습니다. |

### HR 계약과 현장 운영 SaaS

2025-09 ~ 2025-11, 본업 병행 / [프로젝트 개요](hr-saas/README.md)

| 작업 | 요약 |
| --- | --- |
| [전자계약과 현장 업무 관리](hr-saas/mvp.md) | 관리자용 웹과 사용자용 웹, 서버를 개발하고 배포 환경에서 전자계약과 현장 업무 보고 기능을 검증했습니다. |
