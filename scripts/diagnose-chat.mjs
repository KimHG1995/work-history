import { createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { makePayload } from '../worker/chat.mjs';
import { isZeroCost } from '../worker/cost.mjs';
import { selectContext } from '../worker/search.mjs';
import { freeGlm, freeRouter, verifiedModel } from '../worker/free-model.mjs';
const key = process.env.ORCAROUTER_API_KEY;
if (!key) throw new Error('Missing API secret.');
const model = await verifiedModel(process.env.FREE_ROUTE || 'glm');
const question = '쿠폰 시스템은 어떻게 개발했나요?';
const sample = process.env.SAMPLE_CHAT === 'true';
const payload = sample
  ? makePayload(question, selectContext(question, JSON.parse(await readFile('worker/generated/docs.json', 'utf8'))), model === freeGlm ? freeGlm : freeRouter)
  : {messages:[{role:'user',content:'한국어로 연결 확인이라고만 답하세요.'}],max_tokens:16,stream:false};
const response = await fetch('https://api.orcarouter.ai/v1/chat/completions', {
  method:'POST', redirect:'error',
  headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json','X-OrcaRouter-Include-Cost':'true'},
  body:JSON.stringify({...payload,model}),
  signal:AbortSignal.timeout(30000)
});
const body = await response.json();
const {code, metadata} = body.error || {};
const choice = body.choices?.[0];
const hasAnswer = typeof choice?.message?.content === 'string' && !!choice.message.content.trim();
console.log(JSON.stringify({status:response.status,model,code,reason:metadata?.reason,
  hasAnswer, finish:choice?.finish_reason,
  promptTokens:body.usage?.prompt_tokens,completionTokens:body.usage?.completion_tokens,
  retryAfter:metadata?.retry_after_seconds,cost:body.usage?.cost_usd}));
const id = response.headers.get('X-Orca-Request-Id');
let zeroCost = isZeroCost(body.usage?.cost_usd);
if (response.ok && id) {
  await new Promise(resolve=>setTimeout(resolve,2000));
  const receipt = await fetch(`https://api.orcarouter.ai/v1/generation?id=${encodeURIComponent(id)}`,{redirect:'error',headers:{Authorization:`Bearer ${key}`},signal:AbortSignal.timeout(10000)});
  const record = await receipt.json();
  zeroCost = receipt.ok && isZeroCost(record.data?.total_cost) && record.data?.cost_currency === 'USD'
    && (body.usage?.cost_usd == null || zeroCost);
  console.log(JSON.stringify({receiptStatus:receipt.status,totalCost:record.data?.total_cost,currency:record.data?.cost_currency,fields:Object.keys(record)}));
  if (process.env.RECOVER_CHAT === 'true' && zeroCost && (!sample || hasAnswer)) {
    const timestamp=Date.now();
    const signature=createHmac('sha256',key).update(`cost-recovery:${timestamp}:${id}`).digest('hex');
    const recovery=await fetch('https://work-history-chat.kim-h-g199510.workers.dev/admin/verify-cost',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,timestamp,signature}),signal:AbortSignal.timeout(15000)});
    if (!recovery.ok) throw new Error(`Cost recovery failed (${recovery.status}).`);
    console.log('Cost verification recovered after confirming settled USD 0; rate counters preserved.');
  }
} else console.log('No successful response or request ID for cost receipt.');
if (!response.ok || !zeroCost || (sample && !hasAnswer)) {
  throw new Error('Could not verify a free response. Check the diagnostic fields above.');
}
