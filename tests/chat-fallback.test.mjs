import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { documentsForSite, publicSites } from '../worker/public-sites.mjs';
import { documentReply, readChatReply } from '../site/.vitepress/theme/chat-reply.mjs';

const docs = JSON.parse(readFileSync('worker/generated/docs.json', 'utf8'));
for (const site of publicSites) {
  const index = documentsForSite(docs, site);
  const reply = question => documentReply(question, index, new Date('2026-09-17T00:00:00Z'));
  test(site.base + ' career answers use the existing month calculation, never the AI instructions', () => {
    const regular = reply('총 경력이 궁금해');
    assert.equal(regular.direct, true);
    assert.match(regular.answer, /2026년 9월.*인턴 제외.*5년 1개월\(6년 차\)입니다/);
    assert.match(reply('인턴 포함해서 몇 년 차야?').answer, /인턴 포함.*5년 7개월/);
    assert.match(reply('인턴 제외한 경력은?').answer, /인턴 제외.*5년 1개월/);
    assert.deepEqual(regular.sources, [{ title: '경력기술서', url: site.base }]);
    assert.doesNotMatch(reply('NestJS 경력은 몇 년인가요?').answer, /인턴 제외|5년 1개월/);
    assert.doesNotMatch(regular.answer, /기본 답변|작업 목록|추가 합산/);
  });
  test(site.base + ' extracts cite actual public passages, with a safe no-match state', () => {
    for (const [question, part, path] of [
      ['쿠폰 시스템은 어떻게 개발했나요?', /판매처.*쿠폰/s, 'projects/education-services/promotion'],
      ['예약 안내 발송 비용은?', /30원.*7.5원.*75%/, 'projects/public-education/reservation-messages'],
      ['Google Sheets 자동화', /18개/, 'projects/public-education/google-sheets-automation'],
      ['개발자로서 강점은?', /강점/, 'profile'],
      ['현재 어떤 일을 하나요?', /예약과 출결/, ''],
      ['어떤 프로젝트 했어?', /구인구직/, ''],
      ['인턴 기간은?', /2020-12.*2021-06/, ''],
      ['주로 사용하는 기술이 뭐야?', /TypeScript.*NestJS/s, ''],
      ['주요 기술 스택 알려줘', /TypeScript.*NestJS/s, ''],
      ['PaperTrail', /PDF/, 'projects/papertrail/platform']
    ]) {
      const result = reply(question);
      assert.match(result.answer, part, question);
      assert.doesNotMatch(result.answer, /---|추가 합산|프로젝트 개요로 돌아갑니다/);
      assert.equal(result.sources[0].url, site.base + path);
      assert.ok(result.sources.every(s => index.some(d => d.url === s.url && s.title === d.title)));
    }
    assert.equal(reply('내일 날씨').sources.length, 0);
    assert.match(reply('AI 관련 경험 알려줘').answer, /Codex/);
    assert.match(reply('AI 관련 경험 알려줘').answer, /심리검사/);
    assert.doesNotMatch(reply('내일 날씨').answer, /개월|기본 답변/);
  });
}
test('a failed request cannot replace local text or sources, or lock out local questions', async () => {
  const local = documentReply('쿠폰 시스템', docs);
  for (const response of [
    null, new Response('bad response', {status: 502}),
    Response.json({answer: 'invalid', code:'provider_http_402'}, {status:503}),
    Response.json({answer: 'invalid', cost: 1}),
    Response.json({answer: 'invalid', cost: 0, sources: [{url: 'https://example.org/'}]}),
    Response.json({message: 'private', answer: 'invalid', retryAfter: 120}, { status:429 })
  ]) {
    const result = await readChatReply(response, local, docs);
    assert.equal(result.answer, local.answer);
    assert.deepEqual(result.sources, local.sources);
    assert.equal(result.ai, false);
    if (response?.status === 429) assert.equal(result.wait, 120);
  }
});
test('zero-cost answers keep source numbers and use local titles only', async () => {
  const local = documentReply('쿠폰 시스템', docs);
  const source = local.sources[0];
  const response = Response.json({answer: '정상 답변 [1]', cost:0, sources:[{...source,title:'private'}]});
  const result = await readChatReply(response, local, docs);
  assert.deepEqual(result, {answer:'정상 답변 [1]', sources:[source], ai:true, wait:10});
});
