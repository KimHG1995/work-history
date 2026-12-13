import { defineConfig } from 'vitepress';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { resolveChatApiUrl } from '../chat.config.mjs';
import { readSiteConfig, pageUrl, applyPageMetadata } from '../../scripts/site-config.mjs';

const site = readSiteConfig();

const projects = path.resolve(import.meta.dirname, '../../projects');
const title = file => readFileSync(file, 'utf8').match(/^# (.+)$/m)?.[1] ?? path.basename(file, '.md');
const groups = readdirSync(projects, { withFileTypes: true }).filter(entry => entry.isDirectory());
const projectGroups = new Map(groups.map(group => [group.name, {
  text: title(path.join(projects, group.name, 'README.md')),
  collapsed: false,
  items: [
    { text: '프로젝트 개요', link: `/projects/${group.name}/` },
    ...readdirSync(path.join(projects, group.name)).filter(name => name.endsWith('.md') && name !== 'README.md')
      .map(name => ({ text: title(path.join(projects, group.name, name)), link: `/projects/${group.name}/${name.replace(/\.md$/, '')}` }))
  ]
}]));
const groupedNames = new Set(['public-education', 'education-services', 'platform-operations', 'hr-saas', 'loglens', 'papertrail', 'netbox-cloud-inventory', 'ai-development-setup']);
const profile = { text: '자기소개', link: '/profile' };
const sidebar = [
  projectGroups.get('public-education'),
  projectGroups.get('education-services'),
  projectGroups.get('platform-operations'),
  {
    text: '사이드 프로젝트',
    collapsed: false,
    items: [projectGroups.get('papertrail'), projectGroups.get('ai-development-setup'), projectGroups.get('loglens'), projectGroups.get('netbox-cloud-inventory'), projectGroups.get('hr-saas')]
  },
  ...groups.filter(group => !groupedNames.has(group.name)).map(group => projectGroups.get(group.name))
];

export default defineConfig({
  lang: 'ko-KR',
  title: '백엔드 개발 포트폴리오',
  description: '구인구직 플랫폼과 교육 서비스의 백엔드 개발 경력, 프로젝트별 역할과 성과',
  base: site.base,
  sitemap: {
    hostname: site.origin + site.base,
    transformItems: items => items.flatMap(item => {
      // VitePress 1.6.4 supplies '' for the home page and '404' with cleanUrls.
      // Adapt only sitemap input; keep source-file path validation unchanged.
      const route = item.url.replace(/^\//, '');
      const file = route === '' ? 'index.md' : route === '404' ? '404.md' : route;
      const url = pageUrl(site, file);
      return url ? [{ ...item, url }] : [];
    })
  },
  transformPageData(page) {
    let source = '';
    if (page.relativePath.startsWith('projects/') && page.relativePath.endsWith('.md')) {
      try { source = readFileSync(path.resolve(import.meta.dirname, '../content', page.relativePath), 'utf8'); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    applyPageMetadata(page, site, source);
  },
  srcDir: './content',
  cleanUrls: true,
  lastUpdated: false,
  vite: {
    define: {
      __WORK_HISTORY_ADS_ENABLED__: JSON.stringify(site.adsMode === 'enabled'),
      __WORK_HISTORY_AD_ORIGIN__: JSON.stringify(site.origin),
      __WORK_HISTORY_AD_PUBLISHER__: JSON.stringify(site.publisherId),
      __WORK_HISTORY_AD_SLOT__: JSON.stringify(site.slotId),
      'import.meta.env.VITE_CHAT_API_URL': JSON.stringify(resolveChatApiUrl(process.env.VITE_CHAT_API_URL))
    }
  },
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${site.base}favicon.svg` }],
    ['script', { type: 'text/javascript' }, `
      (function(c,l,a,r,i,t,y){
        if (location.origin !== ${JSON.stringify(site.origin)}) return;
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
      })(window, document, "clarity", "script", "yjhqhaqtdd");
    `]
  ],
  themeConfig: {
    siteTitle: '백엔드 개발 포트폴리오',
    nav: [
      { text: '경력기술서', link: '/' },
      profile,
      { text: '프로젝트 목록', link: '/projects/' },
      { text: '경력 연표', link: '/timeline' },
      { text: '사이트 안내', items: [{ text: '사이트 소개', link: '/about' }, { text: '개인정보 안내', link: '/privacy' }] }
    ],
    sidebar: [{ text: '경력과 프로젝트', items: [
      { text: '경력기술서', link: '/' },
      profile,
      { text: '프로젝트 목록', link: '/projects/' },
      { text: '경력 연표', link: '/timeline' }
    ] }, ...sidebar],
    outline: { level: [2, 3], label: '이 페이지에서' },
    search: { provider: 'local', options: { locales: { root: { translations: { button: { buttonText: '검색', buttonAriaLabel: '문서 검색' }, modal: { noResultsText: '검색 결과가 없습니다.', resetButtonTitle: '검색어 지우기', footer: { selectText: '선택', navigateText: '이동', closeText: '닫기' } } } } } } },
    docFooter: { prev: '이전 문서', next: '다음 문서' },
    sidebarMenuLabel: '목차',
    returnToTopLabel: '맨 위로',
    darkModeSwitchLabel: '화면 테마',
    lightModeSwitchTitle: '밝은 화면',
    darkModeSwitchTitle: '어두운 화면',
    footer: { message: '백엔드 개발과 서비스 운영 경험을 정리했습니다.' }
  },
  markdown: {
    config(md) {
      const original = md.renderer.rules.fence;
      md.renderer.rules.fence = (tokens, index, options, env, self) => {
        if (tokens[index].info.trim() === 'mermaid') {
          // Give every diagram the nearest Markdown heading as its accessible name.
          let heading = '다이어그램';
          for (let i = index - 1; i > 0; i--) {
            if (tokens[i].type === 'inline' && tokens[i - 1]?.type === 'heading_open') {
              heading = tokens[i].content.replace(/[`*_]/g, '').trim() || heading;
              break;
            }
          }
          return `<MermaidDiagram encoded="${encodeURIComponent(tokens[index].content)}" heading="${encodeURIComponent(heading)}" />`;
        }
        return original(tokens, index, options, env, self);
      };
    }
  }
});
