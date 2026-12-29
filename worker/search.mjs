const ignored=new Set(['어떻게','무엇','어떤','했어','했나요','개발','프로젝트','알려줘','내용','대한','관련','사용','설명','있어']);
export function matches(text,term){
 // Short English names such as AI must not match Tailwind or mail.
 if(/^[a-z0-9+#.]+$/.test(term)){
  const escaped=term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`,'u').test(text);
 }
 return text.includes(term);
}
export function searchTerms(question) {
 const words=question.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}+#.]+/gu)||[];
 return [...new Set(words.map(w=>w.replace(/(에서는|에서|으로|까지|했던|했던가|인가요|했나요|했어|은|는|을|를|이|가|와|과|에)$/u,'')).filter(w=>w.length>=2&&!ignored.has(w)))];
}
export function search(question,docs){
 const terms=searchTerms(question);
 if(!terms.length)return [];
 // AX is a search synonym, not a claim that an organisation-wide rollout occurred.
 const expanded=terms.includes('ax')?[...new Set([...terms,'ai','코딩','검증'])]:terms;
 const groups=new Map();
 for(const doc of docs){
  const title=doc.title.toLowerCase();const text=doc.text.toLowerCase();
  const metadata=`${doc.group||''} ${doc.category||''}`.toLowerCase();
  const passageScore=expanded.reduce((s,t)=>s+(matches(text,t)?2:0),0);
  const score=expanded.reduce((s,t)=>s+(matches(title,t)?8:0)+(matches(metadata,t)?6:0),0)+passageScore;
  if(!groups.has(doc.url))groups.set(doc.url,{...doc,score:0,sections:[],matchedTerms:new Set()});
  const group=groups.get(doc.url);
  group.score=Math.max(group.score,score);
  for(const term of expanded){
   if(matches(title,term)||matches(text,term)||matches(metadata,term))group.matchedTerms.add(term);
  }
  group.sections.push({text:doc.text,score:passageScore});
 }
 // Prefer source project pages, then documents that cover more of the query terms.
 const selected=[...groups.values()].filter(d=>d.score>0).sort((a,b)=>
  Number(b.url.includes('/projects/'))-Number(a.url.includes('/projects/'))||
  b.matchedTerms.size-a.matchedTerms.size||
  b.score-a.score
 ).slice(0,4);
 const budget=Math.floor(2000/Math.max(1,selected.length));
 return selected.map(doc=>{
  const passages=[...doc.sections].sort((a,b)=>b.score-a.score);
  const label=[doc.group,doc.category&&`${doc.category} 프로젝트`].filter(Boolean).join(' / ');
  // Keep the introduction alongside the strongest matching passages.
  const sections=[...new Set([doc.sections[0].text,...passages.map(p=>p.text)])];
  const text=[label,...sections].filter(Boolean).join('\n\n').slice(0,budget);
  return {title:doc.title,url:doc.url,text};
 });
}

function monthsCovered(sections, asOf) {
 const intervals=sections.flatMap(section=>{
  const match=section.text.match(/근무 기간\s+(\d{4})-(\d{2})\s*~\s*(?:(\d{4})-(\d{2})|(현재))/);
  if(!match)return [];
  const start=Number(match[1])*12+Number(match[2])-1;
  const end=match[5] ? Number(asOf.slice(0,4))*12+Number(asOf.slice(5,7))-1 : Number(match[3])*12+Number(match[4])-1;
  return end>=start?[[start,end]]:[];
 }).sort((a,b)=>a[0]-b[0]);
 let total=0,end=-Infinity;
 for(const [start,stop] of intervals){total+=Math.max(0,stop-Math.max(start,end));end=Math.max(end,stop);}
 return total;
}

export function asksAboutDeveloper(question) {
 const introduction = /자기\s*소개|자소서|개발자\s*소개|어떤\s*개발자|가치관|개발\s*철학|개발.*중요하게|성장\s*(방향|목표)|앞으로.*(목표|성장)/;
 const strengths = /^(강점|장점|특기|잘하는)|개발자.*(강점|장점|잘하|역량)|직무\s*역량|주도적으로.*개선|비즈니스.*기여/;
 return introduction.test(question) || strengths.test(question.trim());
}

export function careerStats(docs, now = new Date()) {
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit'}).formatToParts(now);
 const asOf=`${parts.find(p=>p.type==='year').value}-${parts.find(p=>p.type==='month').value}`;
 const employment=docs.filter(d=>(d.url==='/'||d.url==='/work-history/')&&/근무 기간\s+\d{4}-\d{2}/.test(d.text));
 const months=monthsCovered(employment,asOf);
 const regular=monthsCovered(employment.filter(d=>!/역할\s+인턴/.test(d.text)),asOf);
 return {asOf, employment, months, regular};
}

export function selectContext(question,docs,now=new Date()) {
 // A profile spans several short paragraphs. Keep the examples and goals together.
 if (asksAboutDeveloper(question)) {
  const profile = docs.filter(doc => doc.url === '/profile' || doc.url === '/work-history/profile');
  if (profile.length) {
   const { title, url } = profile[0];
   const text = profile.map(doc => doc.text).join('\n\n').slice(0, 2000);
   return [{ title, url, text }];
  }
 }
 const hits=search(question,docs);
 const overviewQuestion=/(총.*경력|전체.*경력|경력.*(기간|요약|소개|얼마|몇|궁금)|몇\s*년|연차|경력\s*(알려|어떻|있|돼|되)|(?:일한|근무한|개발한)\s*지\s*얼마|어떤\s*개발자|자기\s*소개|경험.*요약)/.test(question);
 if(hits.length&&!overviewQuestion)return hits;
 const {asOf, employment, months, regular}=careerStats(docs,now);
 if(!employment.length)return hits;
 const catalog=[...new Set(docs.filter(d=>d.url.includes('/projects/')).map(d=>d.title))].join(', ').slice(0,350);
 const summaries=employment.map(d=>d.text.split('\n').filter(line=>/회사 설명|근무 기간|역할|직급|사용 언어|백엔드|프론트엔드/.test(line)).join('\n'));
 const duration=m=>`${m}개월 (약 ${Math.floor(m/12)}년 ${m%12}개월, ${m>0?Math.floor(m/12)+1:0}년 차)`;
 const calculation=`문서의 근무 기간을 월 차이로 계산한 참고값: 인턴 포함 ${duration(months)}, 인턴 제외 ${duration(regular)}. 기본 답변은 인턴 제외 기준의 기간과 연차를 함께 제시. 연차는 누적 근무 개월을 12로 나눈 몫에 1을 더한 기준이며 회사별 산정과 다를 수 있음. 같은 기간은 중복 합산하지 않음. 정확한 입퇴사 일자는 없어 대략적인 기간으로 설명할 것. 현재 재직 중인 기간은 ${asOf} 기준으로 계산함. 종료된 근무 이후의 기간과 사이드 프로젝트 기간은 추가 합산하지 말 것.`;
 const text=[calculation,...summaries.map(s=>s.slice(0,Math.floor(1350/employment.length))),`작업 목록: ${catalog}`].join('\n\n').slice(0,2000);
 return [{title:'경력기술서',url:employment[0].url,text}];
}
