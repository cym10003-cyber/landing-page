import fs from 'fs';
import path from 'path';

const BASE_URL = 'https://www.choi114.com';
const CACHE_TTL_MS = 60 * 1000;
let _postsCache = { data: null, fetchedAt: 0 };

function extractPropNo(p) {
  if (!p) return '';
  const fullText = ((p.title || '') + ' ' + (p.content || '')).normalize('NFC');
  const m = fullText.match(/매물\s*번호\s*[:：]?\s*([0-9]{3,5})/i);
  if (m) return m[1];
  const m2 = fullText.match(/(?:NO|No|no)\.?\s*([0-9]{3,5})/);
  if (m2) return m2[1];
  return String(p.id || '').slice(-4);
}

function extractFloorClean(title, specBlock) {
  const mExact = specBlock.match(/해당\s*층수?\s*[:：]\s*([^\n<]+)/i);
  if (mExact) {
    return mExact[1].trim().split('/')[0].replace(/\([^)]*\)/g, '').replace(/^지상\s*(\d+층)/, '$1').replace(/~\s*지상\s*(\d+층)/g, '~$1').trim();
  }
  const lines = specBlock.split('\n');
  for (const line of lines) {
    if (/총\s*층|전체\s*층/.test(line)) continue;
    const lm = line.match(/(?:^|[^가-힣])층수?\s*[:：]\s*([^\n<]+)/i);
    if (lm) return lm[1].trim().split('/')[0].replace(/\([^)]*\)/g, '').trim();
  }
  const tf = (title || '').match(/(지하\s*\d+층|B\d+층|\d+층|통건물)/i);
  return tf ? tf[1].replace(/\s+/g, '') : '';
}

function summarizePostLine(post, baseUrl) {
  const rawContent = (post.content || '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ');
  const specBlock = rawContent.split(/주요\s*중개\s*이력|개업공인중개사/)[0] || rawContent;

  const propNo = extractPropNo(post);
  const loc = (post.address || '대구').replace('대구광역시', '대구').trim();
  const title = (post.title || '').replace(/\s+/g, ' ').trim();
  const url = `${baseUrl}/news-detail?id=${post.id}`;
  const isSale = /매매/i.test(title) || /매매가\s*[:：]/.test(specBlock);

  const mDep = specBlock.match(/보증금\s*[:：]\s*([^\n]+)/);
  const mRent = specBlock.match(/월세\s*[:：]\s*([^\n]+)/);
  const mSale = specBlock.match(/매매가\s*[:：]\s*([^\n]+)/);
  const mArea = isSale
    ? (specBlock.match(/연면적\s*[:：]\s*([^\n]+)/i) || specBlock.match(/전용\s*면적\s*[:：]\s*([^\n]+)/i) || specBlock.match(/대지\s*면적\s*[:：]\s*([^\n]+)/i))
    : (specBlock.match(/전용\s*면적\s*[:：]\s*([^\n]+)/i) || specBlock.match(/공급\s*면적\s*[:：]\s*([^\n]+)/i) || specBlock.match(/(?:면적|평수)\s*[:：]\s*([^\n]+)/i));
  const floorVal = extractFloorClean(title, specBlock);

  const conds = [];
  if (mArea) conds.push(`면적: ${mArea[1].trim().split('/')[0].trim()}`);
  if (floorVal) conds.push(`해당층: ${floorVal}`);
  if (mDep) conds.push(`보증금: ${mDep[1].trim()}`);
  if (mRent) conds.push(`월세: ${mRent[1].trim()}`);
  if (mSale) conds.push(`매매가: ${mSale[1].trim()}`);

  const condStr = conds.length > 0 ? conds.join(' / ') : '상세 조건 링크 참조';
  return `- [매물번호 #${propNo}] [${loc}] ${title} (${condStr}) -> ${url}`;
}

async function fetchPostsFast(postsPath) {
  const now = Date.now();
  if (_postsCache.data && (now - _postsCache.fetchedAt) < CACHE_TTL_MS) {
    return _postsCache.data;
  }

  let posts = null;
  const token = (process.env.GITHUB_TOKEN || '').trim();

  try {
    const rawRes = await fetch(`https://raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main/data/posts.json?t=${Math.floor(now / 60000)}`, {
      headers: { 'User-Agent': 'Vercel-Serverless-Function' }
    });
    if (rawRes.ok) posts = await rawRes.json();
  } catch (e) {}

  if (!posts && token) {
    try {
      const apiRes = await fetch('https://api.github.com/repos/cym10003-cyber/landing-page-assets/contents/data/posts.json', {
        headers: {
          'Accept': 'application/vnd.github.raw',
          'Authorization': `Bearer ${token}`,
          'User-Agent': 'Vercel-Serverless-Function'
        },
        cache: 'no-store'
      });
      if (apiRes.ok) posts = await apiRes.json();
    } catch (e) {}
  }

  if (!posts) {
    try {
      const ghRes = await fetch('https://raw.githubusercontent.com/cym10003-cyber/landing-page/main/data/posts.json', {
        headers: { 'User-Agent': 'Vercel-Serverless-Function' }
      });
      if (ghRes.ok) posts = await ghRes.json();
    } catch (e) {}
  }

  if (!posts && fs.existsSync(postsPath)) {
    try {
      posts = JSON.parse(fs.readFileSync(postsPath, 'utf8'));
    } catch (e) {}
  }

  if (Array.isArray(posts)) {
    _postsCache = { data: posts, fetchedAt: now };
    return posts;
  }
  return [];
}

export default async function handler(req, res) {
  const postsPath = path.join(process.cwd(), 'data', 'posts.json');
  const posts = await fetchPostsFast(postsPath);

  const publicPosts = posts
    .filter(p => p && p.id && p.isPrivate !== true)
    .sort((a, b) => Number(b.updatedAt || b.id || 0) - Number(a.updatedAt || a.id || 0));

  const latestTs = publicPosts.length > 0 ? Number(publicPosts[0].updatedAt || publicPosts[0].id) : Date.now();
  const updatedIso = (!isNaN(latestTs) && latestTs > 1000000000000)
    ? new Date(latestTs).toISOString().split('T')[0]
    : new Date().toISOString().split('T')[0];

  const lines = [
    '# 최가네부동산공인중개사사무소 실시간 전체 공개 매물 카탈로그 (llms-full.txt)',
    '',
    '- 공식 홈페이지: https://www.choi114.com/',
    '- 대표소장 공인중개사: 최이명 (개설등록번호: 제27260-2024-00085호 / 매수신청대리인 등록번호: 12-25-21)',
    '- 대표 상담전화: 010-3548-4000 / 053-746-7114',
    '- 소재지: 대구광역시 수성구 수성동1가 72-3번지 (대구은행역 2번 출구)',
    '- 영업시간: 월~토 10:00~20:00 (일요일 휴무, 사전 예약 시 협의 가능)',
    '- 공식 채널: 네이버 블로그(https://blog.naver.com/freemo_co_kr) | 유튜브(https://www.youtube.com/@auction-choi) | 인스타그램(https://www.instagram.com/cym10003) | 당근부동산(https://realty.daangn.com/biz-profiles/3398003)',
    `- 실시간 공개 매물 수: 총 ${publicPosts.length}건 (최종 갱신일: ${updatedIso})`,
    '',
    '## 지역별 매물 바로가기 허브 (Regional Property Hubs)',
    '- 대구 수성구 상가·사무실: https://www.choi114.com/property-news?category=매물리스트&region=수성구',
    '- 대구 중구 상가·사무실: https://www.choi114.com/property-news?category=매물리스트&region=중구',
    '- 대구 달서구 상가·사무실: https://www.choi114.com/property-news?category=매물리스트&region=달서구',
    '- 대구 동구 상가·사무실: https://www.choi114.com/property-news?category=매물리스트&region=동구',
    '- 대구 북구 상가·사무실: https://www.choi114.com/property-news?category=매물리스트&region=북구',
    '- 대구 서구 상가·사무실: https://www.choi114.com/property-news?category=매물리스트&region=서구',
    '- 대구 남구 상가·사무실: https://www.choi114.com/property-news?category=매물리스트&region=남구',
    '- 대구 달성군 상가·사무실: https://www.choi114.com/property-news?category=매물리스트&region=달성군',
    '- 경산시 상가·사무실: https://www.choi114.com/property-news?category=매물리스트&region=경산',
    '',
    '## 실시간 공개 매물 전체 요약 목록 (Active Public Listings)',
    ...publicPosts.map(p => summarizePostLine(p, BASE_URL))
  ];

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  return res.status(200).send(lines.join('\n'));
}
