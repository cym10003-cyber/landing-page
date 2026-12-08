import fs from 'fs';
import path from 'path';

export default async function handler(req, res) {
  let id = req.query?.id;
  if (!id && req.url) {
    try {
      const parsedUrl = new URL(req.url, 'https://www.choi114.com');
      id = parsedUrl.searchParams.get('id');
    } catch (e) {}
  }
  if (!id) id = 'sample_vip_01';

  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

  const htmlPath = path.join(process.cwd(), 'briefing.html');
  let html = '';
  try {
    html = fs.readFileSync(htmlPath, 'utf8');
  } catch (e) {
    return res.status(500).send('Error reading briefing.html template');
  }

  // 1. Fetch live briefing data from GitHub first (with 4s timeout), fallback to BOM-safe local JSON
  let briefing = null;
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 4000);
    const ghUrl = `https://raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main/data/briefings.json?t=${Date.now()}`;
    const ghRes = await fetch(ghUrl, { headers: { 'Cache-Control': 'no-cache' }, signal: ctrl.signal });
    clearTimeout(tid);
    if (ghRes.ok) {
      const rawText = (await ghRes.text()).replace(/^\uFEFF/, '');
      const store = JSON.parse(rawText);
      briefing = (store.briefings || []).find(b => String(b.id) === String(id));
    }
  } catch (e) {}

  if (!briefing) {
    const localBriefingsPath = path.join(process.cwd(), 'data', 'briefings.json');
    try {
      if (fs.existsSync(localBriefingsPath)) {
        const raw = fs.readFileSync(localBriefingsPath, 'utf8').replace(/^\uFEFF/, '');
        const store = JSON.parse(raw);
        briefing = (store.briefings || []).find(b => String(b.id) === String(id));
      }
    } catch (e) {}
  }

  const baseUrl = 'https://www.choi114.com';
  const pageTitle = '매물 브리핑 자료ㅣ최가네부동산';
  const ogTitle = '매물 브리핑 자료ㅣ최가네부동산';
  const itemCount = briefing && Array.isArray(briefing.items) ? briefing.items.length : 0;
  // Never expose customer PII (customerName) in unauthenticated OG link previews
  const ogDesc = itemCount > 0
    ? `최가네부동산 VIP 전용 맞춤 매물 리포트 (추천 매물 ${itemCount}건 · 상담 010-3548-4000)`
    : '최가네부동산 VIP 전용 맞춤 매물 리포트 (상담 010-3548-4000)';
  const ogImage = `${baseUrl}/og_briefing.jpg?v=4`;
  const ogUrl = `${baseUrl}/briefing?id=${encodeURIComponent(id)}`;

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // Construct Dynamic Meta Tags Block
  const ogTagsHtml = `
    <!-- Dynamic Open Graph & Social Preview Tags for SMS / KakaoTalk / iMessage -->
    <title>${esc(pageTitle)}</title>
    <meta name="description" content="${esc(ogDesc)}" />
    <meta name="robots" content="noindex, nofollow" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="최가네부동산 VIP 맞춤 브리핑" />
    <meta property="og:url" content="${esc(ogUrl)}" />
    <meta property="og:title" content="${esc(ogTitle)}" />
    <meta property="og:description" content="${esc(ogDesc)}" />
    <meta property="og:image" content="${esc(ogImage)}" />
    <meta property="og:image:secure_url" content="${esc(ogImage)}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${esc(ogTitle)}" />
    <link rel="image_src" href="${esc(ogImage)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(ogTitle)}" />
    <meta name="twitter:description" content="${esc(ogDesc)}" />
    <meta name="twitter:image" content="${esc(ogImage)}" />
  `;

  // Remove any legacy tags (including existing meta description) before injecting fresh ones
  html = html.replace(/<meta\s+name=["']description["'][^>]*>/gi, '');
  html = html.replace(/<meta\s+name=["']robots["'][^>]*>/gi, '');
  html = html.replace(/<meta\s+property=["']og:[^"']+["'][^>]*>/gi, '');
  html = html.replace(/<meta\s+name=["']twitter:[^"']+["'][^>]*>/gi, '');
  html = html.replace(/<link\s+rel=["']image_src["'][^>]*>/gi, '');
  if (html.includes('<title>')) {
    html = html.replace(/<title>[\s\S]*?<\/title>/i, () => ogTagsHtml.trim());
  } else {
    html = html.replace('<head>', () => `<head>\n${ogTagsHtml.trim()}`);
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  return res.status(200).send(html);
}
