# 경력기술서

[전체 안내](README.md)로 돌아갑니다.

구인구직 플랫폼과 교육 서비스에서 백엔드를 개발하고 운영해 왔습니다.
단기 구인구직 플랫폼에서는 사내 관리자 시스템을 개발하고 인터널팀을 이끌었습니다.

현재는 공공 교육 플랫폼에서 예약과 출결 관리 기능을 담당합니다.
예약 안내를 장문 문자에서 알림톡으로 바꿔 발송 단가를 75% 낮췄습니다.
운영 데이터를 집계해 시트 18개를 갱신하는 작업도 자동화했습니다.

[자기소개 보기](profile.md) / [프로젝트 목록](projects/README.md) / [경력 연표](timeline.md)

## 공공 교육 플랫폼

| 항목 | 내용 |
| --- | --- |
| 회사 설명 | 공공기관을 위한 교육 플랫폼을 개발하고 운영하는 기업 |
| 근무 기간 | 2025-11 ~ 현재 |
| 소속 | 개발팀 |
| 역할 | 백엔드 개발 |
| 직급 | 대리 |
| 사용 언어 | TypeScript |
| 백엔드 | NestJS, Node.js, TypeORM |
| 프론트엔드 | React |
| 데이터베이스 | MySQL |
| 인프라와 메시지 발송 | NCP, NCP SENS |
| 서비스 규모 | 활성 사용자 150만 명 이상 |

- [예약 안내 발송 방식](projects/public-education/reservation-messages.md)을 알림톡으로 바꾸자고 제안하고 직접 구현했습니다. 건당 비용은 30원에서 7.5원으로 줄었습니다.
- [예약과 취소 요청](projects/public-education/reservation.md)이 겹쳐도 예약 상태와 잔여 인원이 함께 바뀌도록 트랜잭션과 MySQL 잠금을 적용했습니다.
- [출결 관리와 단체 인증](projects/public-education/attendance.md)을 개선해 출결 상태를 한 번에 변경하고, 운영자가 인증에 실패한 건만 따로 확인할 수 있게 했습니다.
- [운영 데이터 집계와 Google Sheets 갱신](projects/public-education/google-sheets-automation.md)을 자동화했습니다. 원본 데이터가 약 1천만 건인 작업은 데이터를 나눠 처리했습니다.
- [공공 교육 플랫폼](projects/public-education/operations.md)의 백엔드 API와 일부 React 화면을 개발하고 운영합니다.

[공공 교육 플랫폼 프로젝트 개요](projects/public-education/README.md)

## 교육 서비스 기업

| 항목 | 내용 |
| --- | --- |
| 회사 설명 | 수강 앱과 심리검사 서비스를 운영하는 에듀테크 기업의 계열사 |
| 서비스 규모 | 재직 당시 월간 활성 사용자(MAU) 약 10만 명 |
| 근무 기간 | 2024-01 ~ 2025-10 |
| 역할 | 백엔드 개발 |
| 직급 | 대리 |
| 사용 언어 | TypeScript |
| 백엔드 | NestJS, Prisma, Drizzle |
| 데이터베이스와 스토리지 | MySQL, DynamoDB, S3 |
| 메시지 처리와 알림 | AWS SQS, Biztalk, Twilio, SendGrid |
| 프론트엔드 | React, Next.js, Tailwind CSS, Refine, MUI Pro |

- 판매처의 구매 정보를 받아 [쿠폰을 발급하는 시스템](projects/education-services/promotion.md)을 만들었습니다. 데이터베이스를 설계하고 서버와 관리자 화면을 개발했습니다.
- 여러 서비스에서 [AI 그림 심리검사](projects/education-services/assessment-renewal.md)를 함께 쓸 수 있도록 Java Spring 서버를 NestJS와 Drizzle 기반의 공통 서버로 전환했습니다.
- [통합 알림 시스템](projects/education-services/notifications.md)을 설계하고 구현했습니다. 발송 요청부터 최종 전송 결과까지 단계별로 추적할 수 있게 했습니다.
- [계열사 연동 서비스](projects/education-services/art-service-renewal.md)의 기존 기능을 유지하며 Java 서버를 NestJS로 전환하고 배포를 자동화했습니다.
- [개인 고객용 서비스의 관리자 시스템](projects/education-services/b2c-admin.md)을 인수해 수업, 출석, 사용자 등급을 관리하는 화면과 API를 개발했습니다.
- [수강 앱 서버 개발과 데이터 이전](projects/education-services/class-app-server.md)을 맡았습니다. 선임 개발자가 주도한 데이터베이스와 시스템 설계에도 참여했습니다.

[교육 서비스 프로젝트 개요](projects/education-services/README.md)

## 단기 구인구직 플랫폼

| 항목 | 내용 |
| --- | --- |
| 회사 설명 | 단기 일자리를 찾는 사람과 채용 기업을 연결하는 플랫폼 기업 |
| 근무 기간 | 2021-07 ~ 2024-01 |
| 역할 | 백엔드 개발, 인터널팀 리드 |
| 서비스 대상 | 기업 대상 서비스(B2B), 개인 대상 서비스(B2C) |
| 서비스 규모 | 재직 당시 월간 활성 사용자(MAU) 평소 약 30만 명, 최대 100만 명 |
| 재직 당시 투자 단계 | 시리즈 A, 시리즈 B |
| 사용 언어 | JavaScript, TypeScript |
| 코드 관리 | Bitbucket |

- [사내 관리자 시스템](projects/platform-operations/initial-admin.md)을 단독으로 구축했습니다. 운영자는 개발자에게 DB 수정을 요청하던 일을 관리자 화면에서 직접 처리할 수 있게 됐습니다.
- 약 한 달 동안 [급여 정산과 환불 기능](projects/platform-operations/settlement.md)을 단독으로 개발했습니다. 사내 관리자 화면에서 환불을 요청하고 결과를 조회할 수 있게 했습니다.
- [관리자 화면 개편](projects/platform-operations/admin-improvement.md)을 기획하고 기능을 하나씩 전환할 수 있도록 API 버전을 나눴습니다.
- 분석 담당자와 데이터 구조를 정하고 [데이터 분석 환경](projects/platform-operations/data-analytics.md)을 구축했습니다. 대시보드는 미리 집계한 통계를 조회하도록 바꿨습니다.
- 선임 개발자가 구성한 환경에 맞춰 [배포 파이프라인](projects/platform-operations/deployment.md)을 작성했습니다. 운영 서버에 배포할 때는 승인을 거치도록 했습니다.
- 영업팀과 마케팅팀의 요청을 반영해 광고 유입 추적, 푸시 발송, 지표 수집을 [이벤트 공통 기능](projects/platform-operations/event-system.md)으로 만들었습니다.

[단기 구인구직 플랫폼 프로젝트 개요](projects/platform-operations/README.md)

## TTS 서비스 기업

| 항목 | 내용 |
| --- | --- |
| 회사 설명 | 텍스트를 음성으로 변환해 영상과 교육 자료 제작을 지원하는 외국계 기업 |
| 근무 기간 | 2020-12 ~ 2021-06 (6개월) |
| 역할 | 인턴 |
| 주요 분야 | TTS(텍스트 음성 변환) |
| 맡은 업무 | TTS 발음 교정 기능 개발, 웹 서비스 유지보수와 기능 개선 |
| 사용 언어 | TypeScript |
| 프론트엔드 | React, React Admin, MobX |
| 백엔드 | NestJS, Express |
| 데이터베이스 | MongoDB |

### TTS 발음 교정

원하는 음성을 직접 추출하기 어려워 텍스트로 발음을 교정하는 기능을 개발했습니다.
서버 로직과 데이터베이스 설계를 전담했습니다.
원문과 원하는 발음에 가까운 표기를 짝지어 저장하고 음성을 합성할 때 입력 문구를 바꾸도록 했습니다.
재직 당시 서비스에 적용해 같은 발음 규칙을 다시 쓸 수 있게 했습니다.

### 웹 서비스 유지보수

웹 화면과 서버 기능을 개선하고 유지보수하는 데 참여했습니다.
변경한 기능은 재직 당시 서비스에 반영했습니다.

## 사이드 프로젝트

### [AI 코딩 도구와 코드 검증 자동화](projects/ai-development-setup/README.md)

- [Codex](projects/ai-development-setup/codex-quality.md)가 변경한 파일에 맞는 검사를 고르고 오류를 수정한 뒤 다시 검사하도록 설정했습니다.
- [Claude Code](projects/ai-development-setup/claude-workflow.md)에서 편집 전에 브랜치를 확인하고 편집 후에는 파일에 맞춰 타입 검사나 테스트를 실행하는 훅을 만들었습니다.
- 기존 프로젝트의 의존성을 유지하면서 AI가 함수 호출 관계와 타입을 조회하도록 [TypeScript 분석 도구](projects/ai-development-setup/typescript-graph.md)를 MCP로 연결했습니다.

### [PaperTrail](projects/papertrail/README.md)

[PDF 생성과 검증](projects/papertrail/platform.md)을 담당하는 서비스를 개발했습니다.
로컬에서 같은 템플릿과 입력값으로 문서를 다시 만들어 파일의 해시가 일치하는지 확인했습니다.

### [loglens](projects/loglens/README.md)

[API 요청 로그](projects/loglens/mvp.md)를 저장할 때 ClickHouse에서 통계를 미리 집계하도록 구현했습니다.
트래픽이나 서버 오류가 급증하면 Slack으로 알리도록 했습니다.

### [NetBox Cloud Inventory](projects/netbox-cloud-inventory/README.md)

AWS와 NAVER Cloud Platform에서 내려받은 [자산 정보](projects/netbox-cloud-inventory/inventory.md)를 같은 형식으로 변환했습니다.
사용자가 변경 내용을 확인하고 승인하면 NetBox에 반영하도록 했습니다.

### [HR 계약과 현장 운영 SaaS](projects/hr-saas/README.md)

2025년 9월부터 11월까지 본업과 병행해 [전자계약과 현장 업무 관리 서비스](projects/hr-saas/mvp.md)를 개발했습니다.
관리자용 웹과 사용자용 웹, 서버, 인증, 파일 저장과 배포를 맡았습니다.
