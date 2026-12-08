import fs from 'fs';
import path from 'path';

const BASE_URL = 'https://www.choi114.com';
const CACHE_TTL_MS = 60 * 1000;
let _postsCache = { data: null, fetchedAt: 0 };

function escapeXml(unsafe) {
  return String(unsafe || '').replace(/[<>&'"]/g, function (c) {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&apos;';
      case '"': return '&quot;';
      default: return c;
    }
  });
}

async function fetchWithTimeout(url, init = {}, ms = 6000) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, Object.assign({}, init, { signal: ctrl.signal }));
  } finally {
    clearTimeout(tid);
  }
}

async function fetchPostsFast(postsPath) {
  const now = Date.now();
  if (_postsCache.data && (now - _postsCache.fetchedAt) < CACHE_TTL_MS) {
    return _postsCache.data;
  }

  let posts = null;
  const token = (process.env.GITHUB_TOKEN || '').trim();

  try {
    const rawRes = await fetchWithTimeout(`https://raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main/data/posts.json?t=${Math.floor(now / 60000)}`, {
      headers: { 'User-Agent': 'Vercel-Serverless-Function' }
    }, 6000);
    if (rawRes.ok) posts = await rawRes.json();
  } catch (e) {}

  if (!posts && token) {
    try {
      const apiRes = await fetchWithTimeout('https://api.github.com/repos/cym10003-cyber/landing-page-assets/contents/data/posts.json', {
        headers: {
          'Accept': 'application/vnd.github.raw',
          'Authorization': `Bearer ${token}`,
          'User-Agent': 'Vercel-Serverless-Function'
        },
        cache: 'no-store'
      }, 6000);
      if (apiRes.ok) posts = await apiRes.json();
    } catch (e) {}
  }

  if (!posts) {
    try {
      const ghRes = await fetchWithTimeout('https://raw.githubusercontent.com/cym10003-cyber/landing-page/main/data/posts.json', {
        headers: { 'User-Agent': 'Vercel-Serverless-Function' }
      }, 6000);
      if (ghRes.ok) posts = await ghRes.json();
    } catch (e) {}
  }

  if (!posts && fs.existsSync(postsPath)) {
    try {
      posts = JSON.parse(fs.readFileSync(postsPath, 'utf8'));
    } catch (e) {
      console.error('Error reading posts.json for RSS:', e);
    }
  }

  if (Array.isArray(posts)) {
    _postsCache = { data: posts, fetchedAt: now };
    return posts;
  }
  return [];
}

function buildCleanRssDescription(post) {
  const raw = String(post.content || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1');

  // Strip repetitive header/footer boilerplate so Naver RSS indexes unique listing facts first
  const specBlock = raw
    .split(/주요\s*중개\s*이력|개업공인중개사/)[0]
    .replace(/✨[^✨\n]*✨/g, '')
    .replace(/😊[^\n]*010-3548-4000[^\n]*/g, '')
    .replace(/📢[^📢\n]*📢/g, '')
    .replace(/━+[\s\S]*?━+/g, '')
    .replace(/[🏢⭐🔎💼✅🗺️👉#*`_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (specBlock.length > 260) {
    return specBlock.substring(0, 260) + '...';
  }
  return specBlock || String(post.title || '최가네부동산 실매물 정보');
}

export default async function handler(req, res) {
  const postsPath = path.join(process.cwd(), 'data', 'posts.json');
  const posts = await fetchPostsFast(postsPath);

  // Sort strictly newest-first by creation id and take latest 30 public listings
  const publicPosts = posts
    .filter(p => p && p.id && p.isPrivate !== true)
    .sort((a, b) => Number(b.id || b.updatedAt || 0) - Number(a.id || a.updatedAt || 0));
  const latestPosts = publicPosts.slice(0, 30);

  const rssItems = latestPosts.map(post => {
    const postUrl = `${BASE_URL}/news-detail?id=${post.id}`;
    const plainText = buildCleanRssDescription(post);
    const createdTs = Number(post.id);
    const fallbackTs = Number(post.updatedAt);
    const ts = (!isNaN(createdTs) && createdTs > 1000000000000) ? createdTs : fallbackTs;
    const pubDate = (!isNaN(ts) && ts > 1000000000000) ? new Date(ts).toUTCString() : new Date().toUTCString();

    return `
    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(postUrl)}</link>
      <guid isPermaLink="true">${escapeXml(postUrl)}</guid>
      <description>${escapeXml(plainText)}</description>
      <pubDate>${pubDate}</pubDate>
    </item>`;
  }).join('');

  const latestBuildTs = latestPosts.length > 0 ? Number(latestPosts[0].updatedAt || latestPosts[0].id) : Date.now();
  const lastBuildDate = (!isNaN(latestBuildTs) && latestBuildTs > 1000000000000)
    ? new Date(latestBuildTs).toUTCString()
    : new Date().toUTCString();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>최가네부동산공인중개사사무소</title>
    <link>${BASE_URL}/</link>
    <description>대구 전 지역 상가, 사무실 임대 및 건물 매매 추천 리스트</description>
    <language>ko-KR</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <atom:link href="${BASE_URL}/rss.xml" rel="self" type="application/rss+xml" />
    ${rssItems}
  </channel>
</rss>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600');
  return res.status(200).send(xml);
}
