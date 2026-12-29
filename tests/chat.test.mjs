import test from 'node:test';
import assert from 'node:assert/strict';
import { reserve, finish } from '../worker/policy.mjs';
import { search } from '../worker/search.mjs';
import { validateQuestion, makePayload, providerResult } from '../worker/chat.mjs';

test('limits survive serialization, concurrent slots expire, and failed calls retain rate usage',()=>{
 let state={}; let a=reserve(state,'a','q1',100000);assert.equal(a.ok,true);state=a.state;
 assert.equal(reserve(state,'b','q2',100001).ok,false);
 let b=reserve(state,'b','q2',101000);assert.equal(b.ok,true);
 assert.equal(reserve(b.state,'c','q3',102000).retryAfter,43);
 state=finish(JSON.parse(JSON.stringify(b.state)),a.id,102000);
 assert.equal(reserve(state,'a','different',103000).ok,false);
 assert.equal(reserve(state,'c','q3',147000).ok,true);
});
test('global minute cap and same-IP minute cap',()=>{
 let s={};for(let i=0;i<8;i++){const r=reserve(s,'ip'+i,'q',100000+i*1100);assert.ok(r.ok);s=finish(r.state,r.id,100001+i*1100);}
 assert.equal(reserve(s,'last','q',110000).ok,false);
 assert.ok(reserve(s,'last','q',161000).ok);
 s={};for(let i=0;i<3;i++){const r=reserve(s,'same','q'+i,100000+i*11000);assert.ok(r.ok);s=finish(r.state,r.id,100001+i*11000);}
 assert.equal(reserve(s,'same','q4',133000).ok,false);
});
test('duplicate requests do not reserve a new call and provider cooldown persists',()=>{
 let a=reserve({},'a','q',100000);assert.equal(reserve(a.state,'a','q',112000).reason,'duplicate');
 let s=finish(a.state,a.id,100001,200000);assert.equal(reserve(s,'b','q',150000).retryAfter,50);
});
test('question validation and free-only payload ignore untrusted options',()=>{
 assert.throws(()=>validateQuestion({question:'x',model:'paid'}));
 assert.throws(()=>validateQuestion({question:'x'.repeat(501)}));
 const q=validateQuestion({question:' 정산 작업 '});assert.equal(q,'정산 작업');
 const p=makePayload(q,[{title:'정산',text:'급여 처리',url:'/work-history/projects/settlement'}]);
 assert.equal(p.model,'orcarouter/free');assert.equal(p.max_tokens,512);assert.equal(p.tools,undefined);assert.equal(p.extra_body,undefined);
});
test('search finds Korean topic with particles and excludes unrelated questions',()=>{
 const docs=[{title:'급여 정산',text:'출퇴근 기록으로 급여를 정산했다.',url:'/a'},{title:'쿠폰 이벤트',text:'구매 이력 ID로 중복 발송을 방지했다.',url:'/b'}];
 assert.equal(search('쿠폰은 어떻게 개발했어?',docs)[0].url,'/b');
 assert.deepEqual(search('내일 날씨',docs),[]);
});
test('provider failures never expose raw messages, missing or nonzero cost is rejected',()=>{
 assert.equal(providerResult(400,{error:{metadata:{reason:'err_free_prompt_cap'}}},null).code,'err_free_prompt_cap');
 assert.equal(providerResult(429,{error:{code:'free_rate_limited',metadata:{reason:'err_free_access_denied'}}},null).code,'err_free_access_denied');
 assert.equal(providerResult(429,{error:{message:'secret',metadata:{retry_after_seconds:30}}},null).retryAfter,30);
 assert.equal(providerResult(200,{choices:[{message:{content:'답변'}}],usage:{cost_usd:0}},null).answer,'답변');
 assert.equal(providerResult(200,{choices:[{message:{content:'답변'}}]},null).ok,false);
 assert.equal(providerResult(200,{usage:{cost_usd:1}},null).ok,false);
});

test('settlement lookup requires USD zero, only retries unsettled 404, never generates again',async()=>{
 const {verifyReceipt,isZeroCost}=await import('../worker/cost.mjs');
 assert.equal(isZeroCost(false),false);assert.equal(isZeroCost(' '),false);
 let calls=0;
 assert.equal(await verifyReceipt('request-id','test',async url=>{
  assert.ok(url.startsWith('https://api.orcarouter.ai/v1/generation?id='));calls++;
  return calls===1?new Response(null,{status:404}):Response.json({data:{total_cost:0,cost_currency:'USD'}});
 },async()=>{}),true);assert.equal(calls,2);
 assert.equal(await verifyReceipt('id','test',async()=>Response.json({data:{total_cost:1,cost_currency:'USD'}})),false);
 assert.equal(await verifyReceipt('id','test',async()=>Response.json({data:{cost_currency:'USD'}})),false);
});

test('natural career questions include every employment period and keep context bounded',async()=>{
 const {selectContext}=await import('../worker/search.mjs');
 const docs=[
  {title:'경력기술서',url:'/work-history/',text:'회사 설명 교육 기업\n근무 기간 2024-01 ~ 2025-10\n역할 백엔드'},
  {title:'경력기술서',url:'/work-history/',text:'회사 설명 플랫폼\n근무 기간 2021-07 ~ 2024-01\n역할 백엔드'},
  {title:'경력기술서',url:'/work-history/',text:'회사 설명 TTS\n근무 기간 2020-12 ~ 2021-06 (6개월)\n역할 인턴'},
  {title:'쿠폰 이벤트',url:'/work-history/projects/coupon',text:'구매 이력으로 쿠폰을 발행했다.'}
 ];
 for(const question of ['총 경력이 궁금해','몇 년 일했어?','어떤 개발자인지 소개해 줘','잘하는 게 뭐야?']){
  const context=selectContext(question,docs);const text=context.map(d=>d.text).join('');
  assert.ok(text.includes('2020-12'));assert.ok(text.includes('2021-07'));assert.ok(text.includes('2025-10'));assert.ok(text.length<=2000);assert.ok(text.includes('인턴 포함 57개월'));assert.ok(text.includes('인턴 제외 51개월'));
 }
 assert.equal(selectContext('쿠폰 어떻게 발행했어?',docs)[0].url,'/work-history/projects/coupon');
});


test('career overview counts ongoing employment to the supplied month without counting side work',async()=>{
 const {selectContext}=await import('../worker/search.mjs');
 const docs=[
  {title:'경력기술서',url:'/work-history/',text:'회사 설명 공공 교육 서비스\n근무 기간 2025-11 ~ 현재\n역할 백엔드'},
  {title:'경력기술서',url:'/work-history/',text:'회사 설명 교육 기업\n근무 기간 2024-01 ~ 2025-10\n역할 백엔드'},
  {title:'경력기술서',url:'/work-history/',text:'사이드 프로젝트\n2025-09 ~ 2025-11'}
 ];
 const context=selectContext('총 경력이 궁금해',docs,new Date('2026-09-17T00:00:00Z'));
 assert.ok(context[0].text.includes('인턴 포함 31개월'));
 assert.ok(context[0].text.includes('2026-09'));
});

test('AI and AX questions retrieve side projects as well as company projects',async()=>{
 const {readFile}=await import('node:fs/promises');
 const docs=JSON.parse(await readFile(new URL('../worker/generated/docs.json',import.meta.url),'utf8'));
 for(const question of ['ai, ax 관련 내용이 있어?','AI 관련 경험 알려줘','AX 관련 작업 있어?','사이드 프로젝트 알려줘']){
  const hits=search(question,docs);
  for(const slug of ['codex-quality','claude-workflow','typescript-graph'])assert.ok(hits.some(d=>d.url.endsWith(slug)),`${question}: missing ${slug}`);
  assert.ok(hits.reduce((sum,d)=>sum+d.text.length,0)<=2000);
 }
 assert.ok(search('AI 관련 경험 알려줘',docs).some(d=>d.url.endsWith('assessment-renewal')));
 assert.ok(search('AI 심리검사 서버',docs)[0].url.endsWith('assessment-renewal'));
 assert.ok(search('Claude Code 훅',docs)[0].url.endsWith('claude-workflow'));
 assert.ok(search('쿠폰 중복 발송',docs)[0].url.endsWith('promotion'));
 assert.deepEqual(search('내일 날씨',docs),[]);
});

test('profile questions use the introduction on both sites while career and project questions keep their sources', async () => {
  const { readFile } = await import('node:fs/promises');
  const { publicSites, documentsForSite } = await import('../worker/public-sites.mjs');
  const { selectContext } = await import('../worker/search.mjs');
  const docs = JSON.parse(await readFile(new URL('../worker/generated/docs.json', import.meta.url), 'utf8'));
  for (const site of publicSites) {
    const index = documentsForSite(docs, site);
    for (const question of ['자기소개 해주세요', '어떤 개발자인가요?', '개발 가치관이 궁금해', '이 개발자의 강점은?', '앞으로 어떤 개발자가 되고 싶나요?']) {
      const [profile] = selectContext(question, index);
      assert.equal(profile.url, site.base + 'profile', question);
      assert.equal(profile.title, '자기소개');
      assert.match(profile.text, /알림톡/);
      assert.match(profile.text, /분산 시스템/);
      assert.ok(profile.text.length <= 2000);
    }
    assert.equal(selectContext('총 경력이 몇 년인가요?', index)[0].url, site.base);
    assert.equal(selectContext('쿠폰 이벤트 시스템', index)[0].url, site.base + 'projects/education-services/promotion');
  }
});

test('English search terms do not match inside unrelated words',()=>{
 assert.deepEqual(search('AI', [{title:'웹 화면',text:'Tailwind CSS를 사용했습니다.',url:'/web'}]),[]);
});

test('career duration and year-of-career handle casual questions and month boundaries',async()=>{
 const {selectContext}=await import('../worker/search.mjs');
 const {readFile}=await import('node:fs/promises');
 const docs=JSON.parse(await readFile(new URL('../worker/generated/docs.json',import.meta.url),'utf8'));
 for(const question of ['경력 알려줘','몇년차야?','연차가 어떻게 돼?','백엔드 경력 얼마나 됐어?','개발한 지 얼마나 됐어?']){
  const context=selectContext(question,docs,new Date('2026-09-18T00:00:00Z'));
  assert.equal(context[0].title,'경력기술서');
  assert.match(context[0].text,/인턴 제외 61개월.*5년 1개월.*6년 차/);
  assert.match(context[0].text,/인턴 포함 67개월.*5년 7개월.*6년 차/);
  assert.ok(context[0].text.length<=2000);
 }
 const sample=[{title:'경력기술서',url:'/work-history/',text:'근무 기간 2025-09 ~ 현재\n역할 백엔드'}];
 assert.match(selectContext('몇 년 차?',sample,new Date('2026-08-31T14:00:00Z'))[0].text,/11개월.*0년 11개월.*1년 차/);
 assert.match(selectContext('몇 년 차?',sample,new Date('2026-08-31T15:00:00Z'))[0].text,/12개월.*1년 0개월.*2년 차/);
 assert.ok(selectContext('쿠폰 프로젝트 경력',docs)[0].url.endsWith('promotion'));
});

test('provider quota and access errors have safe diagnostics, distinct from traffic limits', () => {
  for (const code of ['free_quota_exhausted', 'insufficient_user_quota', 'private-token']) {
    const failure = providerResult(402, {error:{code, message:'private details'}}, null);
    assert.equal(failure.code, code === 'private-token' ? 'provider_http_402' : code);
    assert.equal(failure.status, 503);
    assert.equal(failure.retryAfter, 60);
    assert.doesNotMatch(JSON.stringify(failure), /private|요청이 많/);
    assert.ok(!failure.disable);
  }
  const denied = providerResult(429, {error:{metadata:{reason:'err_free_access_denied'}}}, '90');
  assert.doesNotMatch(denied.message, /요청이 많/);
  assert.equal(denied.retryAfter, 90);
  const first = reserve({}, 'ip', 'question', 100000);
  assert.equal(reserve(first.state, 'ip', 'question', 154500).retryAfter, 6);
});
