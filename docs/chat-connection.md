# 기존 AI Worker 연결

기준일: 2026-12-30

## 기본 동작

`VITE_CHAT_API_URL`은 따로 등록하지 않아도 됩니다. [공개 설정](../site/chat.config.mjs)의 기존 주소를 사용하며 API 키는 기존 Worker Secret에만 보관합니다.

```text
https://work-history-chat.kim-h-g199510.workers.dev
```

| 설정값 | 동작 |
| --- | --- |
| 미등록, 빈 문자열, 공백 | 기존 Worker 주소 사용 |
| 올바른 Worker HTTPS Origin | 명시한 주소로 교체 |
| `off` | AI를 끄고 로컬 문서 검색만 사용 |
| 그 외 | 설정 오류로 중단 |

브라우저 호출과 CSP의 허용 주소는 같은 설정을 사용합니다. 일반 문서 검사와 사이트 빌드에서 주소 조회나 Worker 배포를 하지 않습니다.

## 배포와 연결 확인

[이전 CI 안내](ci-cd-policy.md)와 다르면 이 문서와 실제 워크플로를 기준으로 합니다.

| 목적 | 워크플로와 입력 | 실행 범위 |
| --- | --- | --- |
| 공개 문서 자동 동기화 | `main` 반영 후 두 사이트 배포 성공 | 두 사이트에 게시된 색인이 빌드와 일치하고 Worker 문서 버전이 다르면 재배포 |
| Worker 코드 또는 키 변경, 수동 복구 | `AI Worker 배포`, main, confirm 체크 | 테스트, 무료 계정 사전 확인, 기존 Worker 배포, 두 사이트의 health와 문서 버전 확인 |
| 배포 없이 연결 상태 확인 | `AI 연결 확인 (배포 없음)`, main, confirm 체크 | 두 Origin의 health, release와 문서 해시, 두 사이트의 OPTIONS 확인 |
| 실제 무료 답변 1회 확인 | 같은 연결 확인 화면에서 live_verify 추가 체크 | 연결 확인 후 `/chat` 1회. 유료 대체나 자동 재시도 없음 |

Worker 배포 과정은 실제 모델을 호출하지 않습니다. 독립 연결 확인은 Cloudflare 토큰이나 OrcaRouter 키를 받지 않으며 의존성 설치와 사이트 빌드, 배포도 하지 않습니다. 실제 AI 요청이 실패하면 연결 확인 실행은 실패로 남기지만 이미 성공한 Worker 배포를 실패로 바꾸거나 다시 실행하지 않습니다.

[Worker 배포 워크플로](../.github/workflows/chat-deploy.yml), [독립 연결 확인](../.github/workflows/chat-verify.yml), [검증 코드](../scripts/verify-chat.mjs).

## 사이트별 문서와 제한

[허용 목록](../worker/public-sites.mjs)에 있는 GitHub Origin과 확인된 Pages Origin만 허용합니다. 임의의 하위 도메인이나 미리보기 주소를 추가하지 않습니다.

사이트별 `/work-history/`와 `/` 경로를 반영해 공개 문서 해시와 출처 링크를 맞춥니다. 같은 Worker와 `global-v1`을 사용하므로 사이트를 바꿔도 요청 한도가 별도로 생기지 않습니다.

브라우저는 사용자가 질문할 때 문서 버전을 확인합니다. 버전 불일치와 연결 실패에는 최신 로컬 문서 검색을 제공합니다. 자동 동기화는 두 사이트에 모두 게시된 문서를 기준으로 합니다. 한쪽 배포나 색인 확인이 실패하면 해당 실행을 복구한 뒤 다시 동기화합니다. Worker만 바꾸거나 GitHub Actions의 `ORCAROUTER_API_KEY`를 교체하면 수동 배포합니다. 연결 확인에서 `provider_http_401`이 나오면 제공자가 인증을 거부한 상태입니다.

## 확인한 운영 결과

[실행 36514274673](https://github.com/KimHG1995/work-history/actions/runs/36514274673/job/109232982902)에서 기존 Worker 배포와 두 Origin의 health, release, CORS, 문서 버전 검증은 통과했습니다. 마지막 무료 실호출만 `429 / err_free_access_denied`로 실패했습니다. 사용자는 이후 챗봇 답변이 정상이라고 확인했습니다. 이를 해당 자동 검증 실행의 성공으로 바꾸지는 않습니다.

## 무료 AI 이용 제한과 문서 답변

2026-12-30에 같은 키로 확인한 결과, [무료 라우터](https://github.com/KimHG1995/work-history/actions/runs/52641897760)는 짧은 질문에도 `402 / free_quota_exhausted`와 `err_free_used`를 반환했습니다. [GLM 무료 모델](https://github.com/KimHG1995/work-history/actions/runs/52642232151)은 공개 문서 질문에 답했고 정산액은 0달러였습니다.

Worker는 요청 제한과 캐시를 먼저 확인합니다. 새로 답변을 만들 때 [공식 모델 목록](https://api.orcarouter.ai/v1/models)에서 `z-ai/glm-5.3-flash-free`의 요청 단가가 0이고 다른 요금 항목이 없는지 확인합니다. 모델 목록을 조회할 때 질문과 API 키는 전송하지 않습니다. 조건이 맞으면 이 모델을 사용하고 확인할 수 없으면 기존 무료 전용 라우터 `orcarouter/free`를 사용합니다. 한 질문은 한 번만 보냅니다. 유료 모델로 전환하지 않습니다.

GLM은 추론과 답변을 합쳐 2,048토큰까지 사용합니다. [기존 512토큰 검사](https://github.com/KimHG1995/work-history/actions/runs/52642033086)에서는 답변이 비어 있어 추론 강도를 낮추고 한도를 조정했습니다. 답변 비용은 응답이나 정산 내역에서 0달러로 확인합니다. 비용을 확인하지 못하면 AI 호출을 중단합니다.

`무료 AI 응답 진단`에서 경로를 고르면 지정한 무료 경로에만 질문을 한 번 보냅니다. `sample`을 선택하면 실제 공개 문서를 사용합니다. 로그에서 HTTP 상태, 오류 코드, 답변 유무, 종료 이유와 정산액을 확인합니다. [무료 모델 한도](https://docs.orcarouter.ai/routing/free-models)는 계정과 모델에 따라 달라지며, 일일 한도는 한국 시간 오전 9시에 갱신됩니다.

Worker 상태와 문서 버전이 정상이어도 실제 답변 요청은 거절될 수 있습니다. [OrcaRouter 오류 안내](https://docs.orcarouter.ai/operations/errors)에 따라 HTTP 402의 알려진 코드만 구분합니다. 무료 모델이 요청을 처리할 수 없으면 `free_quota_exhausted`를, 워크스페이스 크레딧이 부족하면 `insufficient_user_quota`를 반환합니다. 원인을 구분할 수 없으면 `provider_http_402`로 표시합니다. 제공자가 보낸 오류 원문은 노출하지 않습니다.

402와 429가 발생하면 제공자의 대기 시간을 따릅니다. 시간 정보가 없을 때는 60초 동안 추가 호출을 막습니다. 대기 시간이 지나도 질문을 자동으로 다시 보내지 않습니다. 무료 접근이 복구되는 시점은 제공자 사정에 따라 달라집니다.

총 경력은 브라우저에서 공개 문서의 근무 기간으로 계산합니다. AI 요청이 실패하거나 대기 중이면 공개 문서에서 관련 문단과 출처를 보여 줍니다. 문서 검색은 AI 요청 횟수에 포함되지 않으며, 실호출 검증에서는 AI가 실제로 응답하고 비용이 0인 경우만 성공으로 처리합니다.

Worker 오류 처리 코드를 변경하면 문서 버전이 같아도 main 반영 후 별도로 Worker를 배포해야 합니다.
