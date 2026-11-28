#!/usr/bin/env node
import fs from 'fs';
import { execSync } from 'child_process';

const BASE_URL = 'https://www.choi114.com';
const ASSETS_RAW = 'https://raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main/data';
const SKIP_INDEXNOW = process.argv.includes('--skip-indexnow');
const REPORT_PATH = process.env.REPORT_PATH || '/tmp/seo-weekly-report.md';

const KST_NOW = new Date(Date.now() + 9 * 60 * 60 * 1000);
const KST_DATE = KST_NOW.toISOString().slice(0, 10);
const KST_DATETIME = `${KST_DATE} ${KST_NOW.toISOString().slice(11, 16)} KST`;

const checks = [];
function record(category, name, ok, detail = '') {
  checks.push({ category, name, ok: Boolean(ok), detail });
}

async function fetchLive(path, follow = true) {
  const url = `${BASE_URL}${path}`;
  const started = Date.now();
  const res = await fetch(url, {
    redirect: follow ? 'follow' : 'manual',
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
    }
  });
  const text = await res.text();
  return {
    path,
    status: res.status,
    ms: Date.now() - started,
    location: res.headers.get('location') || '',
    cacheControl: res.headers.get('cache-control') || '',
    vercelCache: res.headers.get('x-vercel-cache') || '',
    xRobots: res.headers.get('x-robots-tag') || '',
    title: text.match(/<title>([^<]+)<\/title>/i)?.[1] || '',
    metaRobots: text.match(/<meta[^>]*name=["']robots["'][^>]*content=["']([^"']+)["']/i)?.[1] || '',
    text
  };
}

function validateXml(xmlStr) {
  try {
    execSync('python3 -c "import sys, xml.etree.ElementTree as ET; ET.fromstring(sys.stdin.read())"', {
      input: xmlStr,
      stdio: ['pipe', 'pipe', 'pipe']
    });
    return { ok: true, error: '' };
  } catch (e) {
    return { ok: false, error: (e.stderr?.toString() || e.message || '').trim().slice(0, 180) };
  }
}

function getPropertyNo(p) {
  if (!p) return '';
  const text = `${p.title || ''} ${p.content || ''}`.normalize('NFC');
  const m = text.match(/매물\s*번호\s*[:：]?\s*([0-9]{3,5})/i) || text.match(/(?:NO|No|no)\.?\s*([0-9]{3,5})/);
  return m ? m[1] : String(p.id || '').slice(-4);
}

function classifyReferrer(key) {
  if (/네이버|naver/i.test(key)) return 'naver';
  if (/구글|google/i.test(key)) return 'google';
  if (/bing/i.test(key)) return 'bing';
  if (/perplexity|chatgpt|openai|claude|gemini|copilot|you\.com|phind/i.test(key)) return 'ai';
  if (/다음|daum/i.test(key)) return 'daum';
  if (/직접|카카오톡/i.test(key)) return 'direct';
  return 'other';
}

function formatDelta(curr, prev) {
  const diff = curr - prev;
  if (diff > 0) return `+${diff} ▲`;
  if (diff < 0) return `${diff} ▼`;
  return '0 -';
}

async function main() {
  // 1. Load live posts & analytics from landing-page-assets
  const postsRes = await fetch(`${ASSETS_RAW}/posts.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!postsRes.ok) throw new Error(`Failed to fetch posts.json: HTTP ${postsRes.status}`);
  const posts = await postsRes.json();
  const publicPosts = posts
    .filter(p => p && !p.isPrivate)
    .sort((a, b) => {
      const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : Number(a.id || 0);
      const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : Number(b.id || 0);
      return tb - ta;
    });
  const privatePosts = posts.filter(p => p && p.isPrivate === true);
  const postById = new Map(posts.map(p => [String(p.id), p]));

  let analytics = null;
  try {
    const anRes = await fetch(`${ASSETS_RAW}/analytics.json?t=${Date.now()}`, { cache: 'no-store' });
    if (anRes.ok) analytics = await anRes.json();
  } catch (e) {
    console.warn('analytics.json fetch failed:', e.message);
  }

  // 2. Core static pages
  const home = await fetchLive('/');
  record('핵심 페이지', '홈 (`/`)', home.status === 200 && home.text.includes('https://www.choi114.com/') && home.text.includes('FAQPage'), `HTTP ${home.status} (${home.ms}ms)`);

  const listPage = await fetchLive('/property-news');
  record('핵심 페이지', '매물리스트 (`/property-news`)', listPage.status === 200 && listPage.text.includes('id="seo-all-listings-index"'), `HTTP ${listPage.status} (${listPage.ms}ms)`);

  const mapPage = await fetchLive('/map');
  record('핵심 페이지', '매물지도 (`/map`)', mapPage.status === 200 && mapPage.text.includes('/news-detail?id='), `HTTP ${mapPage.status} (${mapPage.ms}ms)`);

  const aboutPage = await fetchLive('/about');
  record('핵심 페이지', '회사소개 (`/about`)', aboutPage.status === 200 && aboutPage.text.includes('RealEstateAgent'), `HTTP ${aboutPage.status} (${aboutPage.ms}ms)`);

  // 3. Public detail SSR spot-check (newest 3 public listings)
  const sampleListings = publicPosts.filter(p => !p.category || p.category === '매물리스트').slice(0, 3);
  for (const sp of sampleListings) {
    const d = await fetchLive(`/news-detail?id=${sp.id}`);
    const ldMatch = d.text.match(/<script[^>]*id="schema-jsonld"[^>]*>([\s\S]*?)<\/script>/);
    let schemaOk = false;
    if (ldMatch) {
      try {
        const ld = JSON.parse(ldMatch[1]);
        const s = JSON.stringify(ld);
        schemaOk = s.includes('RealEstateListing') && s.includes('"Place"') && !s.includes('CommercialProperty');
      } catch (_) {}
    }
    const noBadDong = !/최가네부동(?!산)/.test(d.text);
    const titleOk = d.title.length >= 15 && d.title.length <= 75;
    const faqVisible = d.text.includes('<details');
    const canonicalOk = d.text.includes(`<link rel="canonical" href="${BASE_URL}/news-detail?id=${sp.id}"`);
    const ok = d.status === 200 && schemaOk && noBadDong && titleOk && faqVisible && canonicalOk && !d.xRobots.includes('noindex');
    record(
      '매물 상세 SSR',
      `공개 매물 #${getPropertyNo(sp)} (\`${sp.id}\`)`,
      ok,
      `HTTP ${d.status} · 제목 ${d.title.length}자 · Schema:${schemaOk ? 'OK' : 'ERR'} · FAQ:${faqVisible ? 'OK' : 'ERR'} · Cache:${d.vercelCache || '-'}`
    );
  }

  // 4. Private post, 404 Soft-404 guard, redirects, noindex admin/briefing
  if (privatePosts.length > 0) {
    const priv = privatePosts[0];
    const pd = await fetchLive(`/news-detail?id=${priv.id}`);
    const ok = pd.status === 200 && pd.xRobots.includes('noindex') && pd.metaRobots.includes('noindex') && !pd.text.includes('id="schema-jsonld"');
    record('보안/색인차단', `비공개 매물 차단 (\`${priv.id}\`)`, ok, `HTTP ${pd.status} · X-Robots:${pd.xRobots || '없음'}`);
  }

  const notFound = await fetchLive('/news-detail?id=9999999999999');
  record('보안/색인차단', '없는 매물 404 처리 (Soft 404 방지)', notFound.status === 404 && notFound.xRobots.includes('noindex'), `HTTP ${notFound.status} · X-Robots:${notFound.xRobots || '없음'}`);

  const bareDetail = await fetchLive('/news-detail', false);
  record('리다이렉트', '`/news-detail` 단독 접속 리다이렉트', bareDetail.status === 302 && bareDetail.location.includes('/property-news'), `HTTP ${bareDetail.status} -> ${bareDetail.location}`);

  const legacyNews = await fetchLive('/news', false);
  record('리다이렉트', '구 경로 `/news` 영구 리다이렉트', (legacyNews.status === 301 || legacyNews.status === 308) && legacyNews.location === '/property-news', `HTTP ${legacyNews.status} -> ${legacyNews.location}`);

  const briefing = await fetchLive('/briefing?id=audit-test');
  record('보안/색인차단', '브리핑 페이지 `noindex`', briefing.status === 200 && briefing.metaRobots.includes('noindex'), `HTTP ${briefing.status} · meta:${briefing.metaRobots || '없음'}`);

  const skillsAdmin = await fetchLive('/skills-admin.html');
  record('보안/색인차단', '관리자 페이지 `noindex` (`/skills-admin.html`)', skillsAdmin.status === 200 && skillsAdmin.xRobots.includes('noindex'), `HTTP ${skillsAdmin.status} · X-Robots:${skillsAdmin.xRobots || '없음'}`);

  // 5. Feeds & AI GEO files
  const sitemap = await fetchLive('/sitemap.xml');
  const smXml = validateXml(sitemap.text);
  const smUrls = (sitemap.text.match(/<loc>/g) || []).length;
  const expectedSmUrls = 4 + publicPosts.length;
  const smLeakedPriv = privatePosts.some(p => sitemap.text.includes(`id=${p.id}`));
  const smRawGh = sitemap.text.includes('raw.githubusercontent.com');
  record(
    '사이트맵/피드',
    'Sitemap XML (`/sitemap.xml`)',
    sitemap.status === 200 && smXml.ok && Math.abs(smUrls - expectedSmUrls) <= 2 && !smLeakedPriv && !smRawGh,
    `HTTP ${sitemap.status} · URL ${smUrls}개(기대 ${expectedSmUrls}개) · XML:${smXml.ok ? '정상' : smXml.error} · 비공개누출:${smLeakedPriv ? '있음' : '0건'}`
  );

  const rss = await fetchLive('/rss.xml');
  const rssXml = validateXml(rss.text);
  const rssItems = (rss.text.match(/<item>/g) || []).length;
  const rssSelfOk = rss.text.includes('https://www.choi114.com/rss.xml');
  record(
    '사이트맵/피드',
    '네이버 RSS (`/rss.xml`)',
    rss.status === 200 && rssXml.ok && rssItems >= 10 && rssSelfOk,
    `HTTP ${rss.status} · 항목 ${rssItems}건 · XML:${rssXml.ok ? '정상' : rssXml.error}`
  );

  const robots = await fetchLive('/robots.txt');
  const robotsOk = robots.status === 200 && robots.text.includes('Sitemap: https://www.choi114.com/sitemap.xml') && robots.text.includes('OAI-SearchBot') && robots.text.includes('/skills-admin');
  record('사이트맵/피드', '크롤러 정책 (`/robots.txt`)', robotsOk, `HTTP ${robots.status} · OAI-SearchBot & 차단 규칙 확인`);

  const llms = await fetchLive('/llms.txt');
  record('GEO (AI 검색)', 'AI 안내문 (`/llms.txt`)', llms.status === 200 && llms.text.includes('landing-page-assets/main/data/posts.json'), `HTTP ${llms.status}`);

  const llmsFull = await fetchLive('/llms-full.txt');
  const llmsCount = (llmsFull.text.match(/news-detail\?id=/g) || []).length;
  record('GEO (AI 검색)', 'AI 전체 카탈로그 (`/llms-full.txt`)', llmsFull.status === 200 && Math.abs(llmsCount - publicPosts.length) <= 2, `HTTP ${llmsFull.status} · 공개 매물 ${llmsCount}건`);

  // 6. Weekly IndexNow push (Naver + Bing/ChatGPT)
  let indexNowSummary = '건너뜀 (`--skip-indexnow`)';
  if (!SKIP_INDEXNOW) {
    try {
      const idxRes = await fetch(`${BASE_URL}/api/indexnow?batch=latest`);
      const idxJson = await idxRes.json();
      const allEnginesOk = Array.isArray(idxJson.results) && idxJson.results.every(r => r.ok);
      record('즉시 색인 신호', 'IndexNow 주간 전송 (네이버·Bing/ChatGPT)', idxRes.ok && idxJson.ok && allEnginesOk, `${idxJson.submittedCount || 0}개 URL 전송 완료`);
      indexNowSummary = (idxJson.results || []).map(r => `${r.engine}: HTTP ${r.status}`).join(' / ');
    } catch (e) {
      record('즉시 색인 신호', 'IndexNow 주간 전송 (네이버·Bing/ChatGPT)', false, e.message);
      indexNowSummary = `오류: ${e.message}`;
    }
  }

  // 7. Weekly Search Traffic Report from analytics.json (Recent 7 days vs Previous 7 days)
  let trafficMd = '_트래픽 데이터를 불러오지 못했습니다._';
  if (analytics && analytics.dailyHistory) {
    // Exclude incomplete "today" if very early morning, or take last 7 completed dates up to yesterday KST
    const allDates = Object.keys(analytics.dailyHistory).sort();
    const completedDates = allDates.filter(d => d < KST_DATE);
    const refDates = completedDates.length >= 7 ? completedDates : allDates;
    const recent7 = refDates.slice(-7);
    const prev7 = refDates.slice(-14, -7);

    const sumWindow = (dateList) => {
      const acc = { pv: 0, uv: 0, naver: 0, google: 0, bing: 0, ai: 0, daum: 0, direct: 0, other: 0 };
      const landings = {};
      for (const dt of dateList) {
        const day = analytics.dailyHistory[dt] || {};
        acc.pv += Number(day.count || 0);
        acc.uv += Number(day.uniqueCount || 0);
        for (const [ref, cnt] of Object.entries(day.referrers || {})) {
          acc[classifyReferrer(ref)] += Number(cnt || 0);
        }
        for (const [k, cnt] of Object.entries(day.inflowLandings || {})) {
          landings[k] = (landings[k] || 0) + Number(cnt || 0);
        }
      }
      return { acc, landings };
    };

    const curr = sumWindow(recent7);
    const prev = sumWindow(prev7);
    const currRange = recent7.length ? `${recent7[0]} ~ ${recent7[recent7.length - 1]}` : '-';
    const prevRange = prev7.length ? `${prev7[0]} ~ ${prev7[prev7.length - 1]}` : '-';

    // Top 5 search-inflow listings in recent 7 days
    const topSearchListings = Object.entries(curr.landings)
      .filter(([k]) => !k.startsWith('직접'))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    trafficMd = [
      `- **비교 기간**: 최근 7일 (\`${currRange}\`) vs 직전 7일 (\`${prevRange}\`)`,
      '',
      '| 유입 채널 | 최근 7일 | 직전 7일 | 증감 |',
      '| :--- | ---: | ---: | ---: |',
      `| **네이버 (Naver)** | **${curr.acc.naver}건** | ${prev.acc.naver}건 | ${formatDelta(curr.acc.naver, prev.acc.naver)} |`,
      `| **구글 (Google)** | **${curr.acc.google}건** | ${prev.acc.google}건 | ${formatDelta(curr.acc.google, prev.acc.google)} |`,
      `| **빙 (Bing)** | ${curr.acc.bing}건 | ${prev.acc.bing}건 | ${formatDelta(curr.acc.bing, prev.acc.bing)} |`,
      `| **AI 검색 (Perplexity·ChatGPT 등)** | ${curr.acc.ai}건 | ${prev.acc.ai}건 | ${formatDelta(curr.acc.ai, prev.acc.ai)} |`,
      `| 다음 / 카카오 검색 | ${curr.acc.daum}건 | ${prev.acc.daum}건 | ${formatDelta(curr.acc.daum, prev.acc.daum)} |`,
      `| 직접 접속 / 카카오톡 | ${curr.acc.direct}건 | ${prev.acc.direct}건 | ${formatDelta(curr.acc.direct, prev.acc.direct)} |`,
      `| **전체 페이지뷰** | **${curr.acc.pv}회${curr.acc.uv > 0 ? ` (순방문자 ${curr.acc.uv}명)` : ''}** | ${prev.acc.pv}회${prev.acc.uv > 0 ? ` (순방문자 ${prev.acc.uv}명)` : ''} | ${formatDelta(curr.acc.pv, prev.acc.pv)} |`
    ].join('\n');

    if (topSearchListings.length > 0) {
      trafficMd += '\n\n#### 최근 7일 검색 유입 TOP 5 매물\n';
      for (const [key, cnt] of topSearchListings) {
        const [engine, pid] = key.split('||');
        const p = postById.get(String(pid));
        const cleanTitle = p ? (p.title || '').replace(/매물\s*번호\s*[:：]?\s*\d+/gi, '').trim() : '';
        const shortTitle = cleanTitle.length > 36 ? `${cleanTitle.slice(0, 36).trim()}…` : cleanTitle;
        const label = p ? `#${getPropertyNo(p)} ${shortTitle}` : `ID ${pid}`;
        trafficMd += `- **[${engine} ${cnt}회]** [${label}](${BASE_URL}/news-detail?id=${pid})\n`;
      }
    }
  }

  // 8. Build final Korean Markdown report
  const passed = checks.filter(c => c.ok).length;
  const failed = checks.filter(c => !c.ok);
  const allOk = failed.length === 0;

  const statusBadge = allOk
    ? `✅ 전체 정상 (${passed}/${checks.length} 통과)`
    : `⚠️ 점검 필요 (${failed.length}건 이상 / ${passed}/${checks.length} 통과)`;

  const rows = checks.map(c => `| ${c.ok ? '✅' : '❌'} | ${c.category} | ${c.name} | ${c.detail} |`).join('\n');

  const report = [
    `## 최가네부동산(\`choi114.com\`) 주간 SEO · AEO · GEO 자동 점검 리포트`,
    '',
    `- **점검 일시**: ${KST_DATETIME}`,
    `- **종합 결과**: **${statusBadge}**`,
    `- **현재 매물 현황**: 전체 ${posts.length}건 (공개 **${publicPosts.length}건** / 비공개 ${privatePosts.length}건)`,
    `- **주간 IndexNow 결과**: ${indexNowSummary}`,
    '',
    ...(failed.length > 0
      ? [
          '### ⚠️ 주의 / 확인이 필요한 항목',
          ...failed.map(f => `- ❌ **[${f.category}] ${f.name}**: ${f.detail}`),
          ''
        ]
      : []),
    '### 1. 최근 7일 검색 유입 성적표 (네이버 · 구글 · AI)',
    trafficMd,
    '',
    '### 2. 기술 SEO · AEO · GEO 실시간 응답 점검표',
    '| 상태 | 구분 | 점검 항목 | 상세 결과 |',
    '| :---: | :--- | :--- | :--- |',
    rows,
    '',
    '---',
    '> 💡 **구글 실제 검색 색인 수(`site:choi114.com`) 확인 방법**: 구글에서 `site:choi114.com`을 검색하시거나, Antigravity 채팅창에 **"구글 색인 다시 봐줘"**라고 말씀해 주시면 즉시 정밀 분석해 드립니다.'
  ].join('\n');

  fs.writeFileSync(REPORT_PATH, report, 'utf8');
  console.log(report);

  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `status=${allOk ? 'PASS' : 'FAIL'}\ndate=${KST_DATE}\ntitle=[SEO 주간 자동점검] ${KST_DATE} — ${statusBadge}\n`
    );
  }

  if (!allOk) {
    process.exitCode = 1;
  }
}

main().catch(err => {
  console.error('Weekly SEO audit crashed:', err);
  fs.writeFileSync(
    REPORT_PATH,
    `## ⚠️ 최가네부동산 주간 SEO 자동 점검 실행 오류 (${KST_DATETIME})\n\n\`\`\`\n${err.stack || err.message}\n\`\`\`\n`,
    'utf8'
  );
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `status=FAIL\ndate=${KST_DATE}\ntitle=[SEO 주간 자동점검] ${KST_DATE} — ⚠️ 점검 스크립트 실행 오류\n`
    );
  }
  process.exitCode = 1;
});
