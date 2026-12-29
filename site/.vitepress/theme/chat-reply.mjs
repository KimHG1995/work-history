import { asksAboutDeveloper, careerStats, matches, search, searchTerms } from '../../../worker/search.mjs';

const source = ({ title, url }) => ({ title, url });
const missing = { answer: '공개 문서에서 관련 내용을 찾지 못했습니다. 프로젝트명이나 기술 이름을 넣어 질문해 주세요.', sources: [] };

// Only quote original paragraphs. selectContext also contains instructions intended for the model.
function excerpt(question, sections) {
  const terms = searchTerms(question);
  const paragraphs = sections.filter(({ title, text }) =>
    text !== title && !text.includes('---') && !/^(?:- |\d+\. |.*돌아갑니다\.)/.test(text) && /[.!?]$/.test(text)
  );
  const score = ({text}) => terms.filter(term => matches(text.toLowerCase(), term)).length;
  const best = [...paragraphs].sort((a, b) => score(b) - score(a))[0];
  if (!best) return '';
  return [...new Set([paragraphs[0], best])].map(p => p.text).join('\n\n');
}

export function documentReply(question, docs, now = new Date()) {
  const home = docs.filter(doc => doc.url === '/' || doc.url === '/work-history/');
  const durationQuestion = /총\s*경력|몇\s*년\s*차|연차|경력.*(기간|얼마|몇|궁금|인턴)|인턴.*(포함|제외).*경력|^(?:몇\s*년\s*일|(?:일한|근무한|개발한)\s*지\s*얼마)/;
  // Do not present overall tenure as the time spent with a specific tool or project.
  if (home.length && durationQuestion.test(question) && !/[a-z]|플랫폼|프로젝트|회사|서비스|프론트엔드|사이드/i.test(question)) {
    const {asOf, employment, months, regular} = careerStats(home, now);
    if (employment.length) {
      const include = /인턴.*(?:포함|합쳐|까지)|인턴도/.test(question) && !/인턴.*(?:제외|빼고)/.test(question);
      const total = include ? months : regular;
      const [year, month] = asOf.split('-');
      const years = Math.floor(total / 12);
      const duration = [years && years + '년', total % 12 && total % 12 + '개월'].filter(Boolean).join(' ') || '0개월';
      const answer = `${year}년 ${Number(month)}월 기준으로 인턴 ${include ? '포함' : '제외'} 경력은 약 ${duration}으로 ${years + 1}년 차입니다.\n\n경력기술서에 적힌 근무 기간을 월 단위로 계산했습니다.`;
      return { answer, sources: [source(home[0])], direct: true };
    }
  }
  const current = home.find(d => /근무 기간.*현재/.test(d.text));
  if (current && /^(?:주로|주요|주력|사용하는|사용한|현재|어떤|백엔드|쓰는|\s)*(?:기술|개발\s*언어|프로그래밍\s*언어|언어)/.test(question)) {
    const stack = current.text.split('\n').map(line => line.trim()).filter(line =>
      /^(사용 언어|백엔드|프론트엔드|데이터베이스|인프라)/.test(line)
    );
    if (stack.length) return { answer: '현재 맡고 있는 서비스의 기술 스택입니다.\n\n' + stack.join('\n'), sources: [source(current)] };
  }
  if (/인턴/.test(question)) {
    const internship = home.findIndex(d => /역할\s+인턴/.test(d.text));
    if (internship >= 0) {
      const period = home[internship].text.match(/근무 기간\s+(.+)/)?.[1].trim();
      const work = home[internship + 1]?.text;
      if (period && work) return {answer: period + '\n\n' + work, sources: [source(home[internship])]};
    }
  }
  if (asksAboutDeveloper(question) || /^(안녕|누구)|강점|자기소개/.test(question)) {
    const profile = docs.filter(d => d.url.endsWith('/profile'));
    const focus = /강점|장점|잘하|역량/.test(question) ? /강점|비용을 분석/ :
      /목표|성장|앞으로/.test(question) ? /성장하고자|목표|전문성을/ :
      /가치관|철학|중요/.test(question) ? /기능을 개발할 때|기술을 선택할 때/ : null;
    const paragraphs = focus ? profile.filter(d => focus.test(d.text)) : profile;
    if (paragraphs.length) return {answer: paragraphs.slice(0, 2).map(d => d.text).join('\n\n'), sources: [source(profile[0])]};
  }
  if (home.length && /^(현재|지금|요즘).*(업무|일|담당)|^경력(은|이|을|\s|$)|(?:경력|이력)\s*요약|^(?:(?:대표|어떤|주요)\s*)?프로젝트|^소개해/.test(question)) {
    const summary = home.filter(d => !d.text.includes('---') && !d.text.startsWith('-')).slice(0, 2);
    if (summary.length) return { answer: summary.map(d => d.text).join('\n\n'), sources: [source(home[0])] };
  }
  const hits = search(question, docs);
  const results = [];
  const broad = /사이드\s*프로젝트|(?:^|\s)(?:ai|ax)\s*(?:관련|경험|작업|활용)|구인구직\s*플랫폼/i.test(question);
  for (const hit of hits) {
    const answer = excerpt(question, docs.filter(d => d.url === hit.url));
    if (!answer) continue;
    if (!broad) return {answer, sources: [source(hit)]};
    results.push({source:source(hit), text:answer.split('\n')[0]});
  }
  if (!results.length) return missing;
  return {
    answer: results.map((item, i) => '[' + (i + 1) + '] ' + item.text).join('\n\n'),
    sources: results.map(item => item.source)
  };
}

// Provider errors never replace an answer from the public index or disable local search.
export async function readChatReply(response, local, index) {
  const fallback = {answer:local.answer, sources:local.sources, ai:false, wait:10};
  if (!response) return fallback;
  let body;
  try { body = await response.json(); } catch { return fallback; }
  const seconds = body?.retryAfter ?? Number(response.headers.get('Retry-After'));
  if (!response.ok || body?.cost !== 0 || typeof body.answer !== 'string' || !body.answer.trim()) {
    if (Number.isFinite(seconds) && seconds > 0) fallback.wait = Math.min(86400, Math.ceil(seconds));
    return fallback;
  }
  if (!Array.isArray(body.sources) || !body.sources.length) return fallback;
  const sources = body.sources.map(item => index.find(d => d.url === item?.url));
  if (!sources.every(Boolean)) return fallback;
  return {answer:body.answer, sources:sources.map(source), ai:true, wait:10};
}
