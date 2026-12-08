import fs from 'fs';
import path from 'path';

const BASE_URL = 'https://www.choi114.com';
const CACHE_TTL_MS = 60 * 1000;
let _postsCache = { data: null, fetchedAt: 0 };

function toCdnImgUrl(url) {
  if (!url) return '';
  const u = String(url).trim();
  if (u.includes('raw.githubusercontent.com')) {
    return u.replace(/raw\.githubusercontent\.com\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)\/main\//g, 'cdn.jsdelivr.net/gh/$1/$2@main/');
  }
  return u;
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

  // Tier 1: Direct raw.githubusercontent.com from landing-page-assets (no 1MB limit, fast)
  try {
    const rawRes = await fetchWithTimeout(`https://raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main/data/posts.json?t=${Math.floor(now / 60000)}`, {
      headers: { 'User-Agent': 'Vercel-Serverless-Function' }
    }, 6000);
    if (rawRes.ok) posts = await rawRes.json();
  } catch (e) {}

  // Tier 2: GitHub REST API with raw accept header (supports up to 100MB)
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

  // Tier 3: Legacy repo raw fallback
  if (!posts) {
    try {
      const ghRes = await fetchWithTimeout('https://raw.githubusercontent.com/cym10003-cyber/landing-page/main/data/posts.json', {
        headers: { 'User-Agent': 'Vercel-Serverless-Function' }
      }, 6000);
      if (ghRes.ok) posts = await ghRes.json();
    } catch (e) {}
  }

  // Tier 4: Bundled local file fallback
  if (!posts && fs.existsSync(postsPath)) {
    try {
      posts = JSON.parse(fs.readFileSync(postsPath, 'utf8'));
    } catch (e) {
      console.error('Error reading posts.json for Sitemap:', e);
    }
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

  const escXml = (s) => String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

  const toIsoDate = (ts, fallback) => {
    const num = Number(ts);
    if (!isNaN(num) && num > 1000000000000) {
      return new Date(num).toISOString().split('T')[0];
    }
    return fallback;
  };

  // Real latest post timestamp for dynamic hubs (avoid fake "always today" lastmod which Google ignores)
  const latestListingTs = publicPosts.length > 0 ? Number(publicPosts[0].updatedAt || publicPosts[0].id) : 0;
  const latestContentDate = toIsoDate(latestListingTs, '2026-11-28');

  const regionalHubs = ['수성구', '달서구', '중구', '동구', '북구', '서구', '남구', '달성군', '경산'].map(r => ({
    loc: `${BASE_URL}/property-news?category=${encodeURIComponent('매물리스트')}&region=${encodeURIComponent(r)}`,
    lastmod: latestContentDate,
    changefreq: 'daily',
    priority: '0.8'
  }));

  const staticUrls = [
    { loc: `${BASE_URL}/`, lastmod: latestContentDate, changefreq: 'daily', priority: '1.0' },
    { loc: `${BASE_URL}/property-news`, lastmod: latestContentDate, changefreq: 'daily', priority: '0.9' },
    { loc: `${BASE_URL}/map`, lastmod: latestContentDate, changefreq: 'daily', priority: '0.9' },
    { loc: `${BASE_URL}/about`, lastmod: '2026-12-08', changefreq: 'monthly', priority: '0.8' },
    { loc: `${BASE_URL}/card`, lastmod: '2026-12-08', changefreq: 'monthly', priority: '0.6' },
    ...regionalHubs
  ];

  // Dynamic Post URLs (Public listings only, sorted newest first, with valid Image Sitemap tags)
  const postUrls = publicPosts.map(post => {
    const pubDate = toIsoDate(post.updatedAt || post.id, latestContentDate);
    const contentStr = String(post.content || '');
    const mdImgMatches = [...contentStr.matchAll(/!\[.*?\]\((https?:\/\/[^\s)]+)\)/g)].map(m => toCdnImgUrl(m[1]));
    const htmlImgMatches = [...contentStr.matchAll(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/gi)].map(m => toCdnImgUrl(m[1]));
    const uniqueImgs = [...new Set([...mdImgMatches, ...htmlImgMatches])].filter(Boolean).slice(0, 5);

    return {
      loc: `${BASE_URL}/news-detail?id=${post.id}`,
      lastmod: pubDate,
      changefreq: 'weekly',
      priority: '0.8',
      images: uniqueImgs
    };
  });

  const allUrls = [...staticUrls, ...postUrls];

  const xmlItems = allUrls.map(item => {
    let itemXml = '  <url>\n';
    itemXml += `    <loc>${escXml(item.loc)}</loc>\n`;
    if (item.lastmod) {
      itemXml += `    <lastmod>${escXml(item.lastmod)}</lastmod>\n`;
    }
    itemXml += `    <changefreq>${item.changefreq}</changefreq>\n`;
    itemXml += `    <priority>${item.priority}</priority>\n`;
    if (Array.isArray(item.images) && item.images.length > 0) {
      item.images.forEach(imgUrl => {
        itemXml += '    <image:image>\n';
        itemXml += `      <image:loc>${escXml(imgUrl)}</image:loc>\n`;
        itemXml += '    </image:image>\n';
      });
    }
    itemXml += '  </url>';
    return itemXml;
  }).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${xmlItems}
</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600');
  return res.status(200).send(xml);
}
