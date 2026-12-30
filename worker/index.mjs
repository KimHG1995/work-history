import { DurableObject } from 'cloudflare:workers';
import docs from './generated/docs.json';
import { hashDocuments } from './docs-version.mjs';
import { publicSites, publicSite, documentsForSite, withSiteCors } from './public-sites.mjs';
import { verifyReceipt } from './cost.mjs';
import { verifiedModel, freeRouter } from './free-model.mjs';
import { reserve, finish } from './policy.mjs';
import { selectContext } from './search.mjs';
import { validateQuestion, makePayload, providerResult } from './chat.mjs';

// Cache by the two approved site profiles, never by arbitrary request headers.
const indexes = new Map();
const versions = new Map();
function siteDocuments(site) {
  if (!indexes.has(site)) indexes.set(site, documentsForSite(docs, site));
  return indexes.get(site);
}
function currentDocsVersion(site = publicSites[0]) {
  if (!versions.has(site)) versions.set(site, hashDocuments(siteDocuments(site)));
  return versions.get(site);
}
const origin = publicSites[0].origin;
const unavailable = { message: '지금은 AI 답변을 제공하기 어렵습니다. 관련 문서를 확인해 주세요.' };
const encode = new TextEncoder();
function json(body, status = 200) {
  return Response.json(body, { status, headers: {
    'Access-Control-Allow-Origin': origin, 'Vary': 'Origin',
    'Access-Control-Expose-Headers': 'Retry-After', 'Cache-Control': 'no-store',
    ...(body.retryAfter ? { 'Retry-After': String(body.retryAfter) } : {})
  }});
}
export async function readBounded(stream, limit) {
  if (!stream) throw new Error('empty');
  const reader = stream.getReader(); const parts = []; let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new Error('large'); }
      parts.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const part of parts) { bytes.set(part, offset); offset += part.length; }
  return new TextDecoder().decode(bytes);
}
async function digest(value) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', encode.encode(value))), b => b.toString(16).padStart(2, '0')).join('');
}
export default {
  async fetch(request, env) {
    const pathname = new URL(request.url).pathname;
    const requestedOrigin = request.headers.get('Origin');
    const site = publicSite(requestedOrigin);
    if ((pathname === '/chat' && !site) || (pathname === '/health' && requestedOrigin !== null && !site)) {
      return new Response(null, {status:403, headers:{Vary:'Origin', 'Cache-Control':'no-store'}});
    }
    const response = await handleRequest(request, env, site || publicSites[0]);
    // Recovery remains signed and has no browser CORS access.
    return withSiteCors(response, pathname === '/admin/verify-cost' ? null : site);
  }
};

async function handleRequest(request, env, site) {
    if (request.method === 'GET' && new URL(request.url).pathname === '/health') {
      try { return await env.CHAT_GATE.get(env.CHAT_GATE.idFromName('global-v1')).fetch('https://internal/health', {headers:{'X-Public-Origin':site.origin}}); }
      catch { return json({ready:false},503); }
    }
    if (new URL(request.url).pathname === '/admin/verify-cost') {
      // Only a deployment operator with the secret can request recovery.
      if (request.method !== 'POST' || !env.ORCAROUTER_API_KEY) return new Response(null, {status:403});
      try {
        const {id, timestamp, signature} = JSON.parse(await readBounded(request.body, 1024));
        if (!Number.isFinite(timestamp) || Math.abs(Date.now()-timestamp)>300000 || typeof id!=='string' || !/^[a-f0-9]{64}$/.test(signature)) throw new Error('invalid');
        const key = await crypto.subtle.importKey('raw', encode.encode(env.ORCAROUTER_API_KEY), {name:'HMAC',hash:'SHA-256'},false,['verify']);
        const bytes = Uint8Array.from(signature.match(/../g), x=>parseInt(x,16));
        if (!await crypto.subtle.verify('HMAC', key, bytes, encode.encode(`cost-recovery:${timestamp}:${id}`))) throw new Error('invalid');
        return await env.CHAT_GATE.get(env.CHAT_GATE.idFromName('global-v1')).fetch('https://internal/recover', {method:'POST',body:JSON.stringify({id})});
      } catch { return new Response(null,{status:403}); }
    }
    if (new URL(request.url).pathname !== '/chat') return json({message: 'Not found'}, 404);
    if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: {
      'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST',
      'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin'
    }});
    if (request.method !== 'POST') return json({message: 'POST only'}, 405);
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({message: 'JSON required'}, 415);
    let question; let payload;
    try { payload = JSON.parse(await readBounded(request.body, 4096)); question = validateQuestion(payload); }
    catch (e) { return json({message: '질문을 500자 이내로 입력해 주세요.'}, e.message === 'large' ? 413 : 400); }
    if (payload.docsDigest !== undefined && payload.docsDigest !== await currentDocsVersion(site)) {
      return json({code:'docs_outdated', message:'문서가 갱신되었습니다. 아래의 최신 문서 링크를 확인해 주세요.'}, 409);
    }
    // Shared career-summary logic recognizes the existing GitHub homepage path.
    // Select context in that layout, then rebase every source to the caller's site.
    const found = documentsForSite(selectContext(question, siteDocuments(publicSites[0])), site);
    const sources = found.map(({title, url}) => ({title, url}));
    if (!found.length) return json({answer: '공개 문서에서 관련 내용을 찾지 못했습니다. 프로젝트명이나 기술 이름을 넣어 질문해 주세요.', sources});
    if (!env.ORCAROUTER_API_KEY) return json({...unavailable, sources}, 503);
    const ip = request.headers.get('CF-Connecting-IP');
    if (!ip) return json({...unavailable, sources}, 503);
    try {
      const key = await crypto.subtle.importKey('raw', encode.encode(env.ORCAROUTER_API_KEY), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
      const signed = await crypto.subtle.sign('HMAC', key, encode.encode(`chat-ip:${new Date().toISOString().slice(0,10)}:${ip}`));
      const ipHash = Array.from(new Uint8Array(signed), b => b.toString(16).padStart(2, '0')).join('');
      const stub = env.CHAT_GATE.get(env.CHAT_GATE.idFromName('global-v1'));
      return await stub.fetch('https://internal/chat', {method: 'POST', body: JSON.stringify({question, found, sources, ipHash, hash: await digest(question)})});
    } catch (error) {
      const detail=String(error?.message || '');
      const code=/CPU|cpu/.test(detail) ? 'worker_cpu_limit' : /reset|restart|disconnected|updated/i.test(detail) ? 'worker_restarting' : 'worker_internal';
      return json({...unavailable, code, sources}, 503);
    }
}

export class ChatGate extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.cache = new Map(); }
  async fetch(request) {
    if (new URL(request.url).pathname === '/health') {
      await this.ctx.storage.get('policy');
      const site = publicSite(request.headers.get('X-Public-Origin')) || publicSites[0];
      return json({ready:true,release:this.env.RELEASE_SHA || 'dev',docsDigest:await currentDocsVersion(site)});
    }
    if (new URL(request.url).pathname === '/recover') {
      const {id} = await request.json();
      if (!await verifyReceipt(id, this.env.ORCAROUTER_API_KEY)) return json({recovered:false},503);
      await this.ctx.storage.transaction(async txn=> {
        const state=await txn.get('policy') || {};
        await txn.put('policy',{...state,disabled:false});
      });
      return json({recovered:true});
    }
    const {question, found, sources, ipHash, hash} = await request.json();
    const now = Date.now(); const cacheKey = `${ipHash}:${hash}`;
    for (const [key, entry] of this.cache) if (entry.until <= now) this.cache.delete(key);
    const cached = this.cache.get(cacheKey);
    if (cached) return json({...cached.result, sources});
    const slot = await this.ctx.storage.transaction(async txn => {
      const previous = await txn.get('policy') || {};
      if (previous.disabled) return {ok: false, disabled: true};
      const next = reserve(previous, ipHash, hash, Date.now());
      if (next.ok) await txn.put('policy', next.state);
      return next;
    });
    if (!slot.ok) {
      if (slot.disabled) return json({...unavailable, code:'cost_unverified', sources}, 503);
      const messages = {
        duplicate: '같은 질문을 이미 받았습니다. 관련 문서를 확인해 주세요.',
        provider: 'AI 요청을 잠시 쉬고 있습니다. 관련 문서를 확인해 주세요.',
        rate: 'AI 요청 한도에 도달했습니다. 관련 문서를 확인해 주세요.'
      };
      return json({message: messages[slot.reason], code: slot.reason, retryAfter: slot.retryAfter, sources}, 429);
    }
    let result;
    try {
      // Choose once before generation. Never send a second prompt on failure.
      const model = await verifiedModel('glm').catch(() => freeRouter);
      const response = await fetch('https://api.orcarouter.ai/v1/chat/completions', {
        method: 'POST', redirect:'manual', headers: {'Authorization': `Bearer ${this.env.ORCAROUTER_API_KEY}`, 'Content-Type': 'application/json', 'X-OrcaRouter-Include-Cost': 'true'},
        body: JSON.stringify(makePayload(question, found, model)), signal: AbortSignal.timeout(30000)
      });
      let body = {};
      try { body = JSON.parse(await readBounded(response.body, 65536)); } catch {}
      if (response.ok && body?.usage?.cost_usd == null && await verifyReceipt(response.headers.get('X-Orca-Request-Id'), this.env.ORCAROUTER_API_KEY)) {
        body.usage = {...body.usage, cost_usd:0};
      }
      result = providerResult(response.status, body, response.headers.get('Retry-After'));
    } catch { result = {ok: false, status: 503, code: 'provider_connection_failed', ...unavailable}; }
    await this.ctx.storage.transaction(async txn => {
      const state = await txn.get('policy') || {};
      const next = finish(state, slot.id, Date.now(), result.retryAfter ? Date.now() + result.retryAfter * 1000 : 0);
      if (result.disable) next.disabled = true;
      await txn.put('policy', next);
    });
    const output = result.ok ? {answer: result.answer, cost: 0} : {message: result.message, code: result.code, retryAfter: result.retryAfter};
    if (result.ok) {
      if (this.cache.size >= 100) this.cache.delete(this.cache.keys().next().value);
      this.cache.set(cacheKey, {until: now + 60000, result: output});
    }
    return json({...output, sources}, result.status);
  }
}
