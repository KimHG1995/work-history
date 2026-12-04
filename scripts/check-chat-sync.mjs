import { appendFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { resolveChatApiUrl } from '../site/chat.config.mjs';
import { documentsForSite, publicSites } from '../worker/public-sites.mjs';
import { hashDocuments } from '../worker/docs-version.mjs';
import { verifyPublishedFiles } from './verify-public-site.mjs';

export async function needsChatDeploy({ documents, api, fetchImpl = fetch, pause }) {
  const endpoint = resolveChatApiUrl(api);
  if (!endpoint) return false;
  let outdated = false;
  for (const site of publicSites) {
    const index = documentsForSite(documents, site);
    await verifyPublishedFiles({
      origin: site.origin,
      files: [{ route: site.base + 'chat-docs.json', bytes: Buffer.from(JSON.stringify(index)) }],
      fetchImpl, pause
    });
    const response = await fetchImpl(endpoint + '/health', {
      headers: { Origin: site.origin }, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10000)
    });
    if (!response.ok || response.headers.get('Access-Control-Allow-Origin') !== site.origin) {
      throw new Error(`Worker health or CORS check failed for ${site.origin} (HTTP ${response.status})`);
    }
    const health = await response.json();
    if (health.ready !== true || !/^[a-f0-9]{64}$/.test(health.docsDigest)) {
      throw new Error(`Worker did not report a ready document index for ${site.origin}`);
    }
    const digest = await hashDocuments(index);
    console.log(`${site.origin} published=${digest} worker=${health.docsDigest}`);
    if (health.docsDigest !== digest) outdated = true;
  }
  return outdated;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const documents = JSON.parse(await readFile(new URL('../worker/generated/docs.json', import.meta.url), 'utf8'));
  const api = process.env.VITE_CHAT_API_URL;
  const deploy = await needsChatDeploy({ documents, api });
  await appendFile(process.env.GITHUB_OUTPUT, `deploy=${deploy}\n`);
  let message = '두 사이트와 Worker의 문서 버전이 일치합니다.';
  if (!resolveChatApiUrl(api)) message = 'AI 연결이 꺼져 있어 동기화를 건너뜁니다.';
  if (deploy) message = '두 사이트의 공개 색인을 확인했습니다. Worker 문서를 갱신합니다.';
  console.log(message);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, message + '\n');
}
