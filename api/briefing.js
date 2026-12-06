import crypto from 'crypto';

function isAuthorizedAdmin(req, bodyData = null) {
  const expectedPw = (process.env.ADMIN_PASSWORD || 'choi!!@@').trim();
  const provided = String(
    (req.headers && (req.headers['x-admin-password'] || req.headers['X-Admin-Password'])) ||
    (bodyData && bodyData.password) ||
    (req.query && req.query.password) ||
    ''
  ).trim();
  if (!provided || !expectedPw) return false;
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expectedPw).digest();
  return crypto.timingSafeEqual(a, b);
}

const ALLOWED_IMG_HOSTS = new Set([
  'www.choi114.com',
  'choi114.com',
  'cdn.jsdelivr.net',
  'fastly.jsdelivr.net',
  'gcore.jsdelivr.net',
  'raw.githubusercontent.com',
  'cdn.statically.io',
  'images.unsplash.com',
  'lh3.googleusercontent.com',
  'tile.openstreetmap.org',
  'a.tile.openstreetmap.org',
  'b.tile.openstreetmap.org',
  'c.tile.openstreetmap.org'
]);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Cache-Control, Pragma, X-Admin-Password');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  // CORS-safe Image Proxy for Mobile A4 PDF Export (keeps total Vercel Serverless Functions within Hobby 12-function limit!)
  if (req.method === 'GET' && req.query?.action === 'img_proxy') {
    const rawUrl = req.query?.url;
    if (!rawUrl || typeof rawUrl !== 'string') {
      return res.status(400).json({ error: 'Missing url parameter' });
    }
    let target;
    try {
      target = new URL(rawUrl);
    } catch (e) {
      return res.status(400).json({ error: 'Invalid url parameter' });
    }
    if ((target.protocol !== 'https:' && target.protocol !== 'http:') || !ALLOWED_IMG_HOSTS.has(target.hostname.toLowerCase())) {
      return res.status(403).json({ error: 'Host not allowed' });
    }
    try {
      const fetchHeaders = {
        'User-Agent': 'Choi114BriefingPDF/1.0 (+https://www.choi114.com)',
        'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8'
      };
      let upstream = await fetch(target.toString(), { headers: fetchHeaders });
      if (!upstream.ok) {
        const jsdMatch = target.toString().match(/(?:cdn|fastly|gcore)\.jsdelivr\.net\/gh\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)(?:@[^/]+)?\/(.+?)(?:\?.*)?$/);
        if (jsdMatch) {
          const fallbackUrl = `https://raw.githubusercontent.com/${jsdMatch[1]}/${jsdMatch[2]}/main/${jsdMatch[3]}`;
          upstream = await fetch(fallbackUrl, { headers: fetchHeaders });
        }
      }
      if (!upstream.ok) return res.status(upstream.status).end();
      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/') && !contentType.includes('octet-stream')) {
        return res.status(415).json({ error: 'Unsupported media type' });
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
      return res.status(200).send(buf);
    } catch (e) {
      return res.status(502).json({ error: 'Image fetch failed' });
    }
  }

  const owner = 'cym10003-cyber';
  const repo = 'landing-page-assets';
  const legacyRepo = 'landing-page';
  const path = 'data/briefings.json';
  const token = (process.env.GITHUB_TOKEN || '').trim();

  async function fetchCurrentData() {
    let sha = null;
    let dataObj = null;

    if (token) {
      for (const rName of [repo, legacyRepo]) {
        try {
          const url = `https://api.github.com/repos/${owner}/${rName}/contents/${path}?t=${Date.now()}`;
          const ghRes = await fetch(url, {
            headers: {
              'Accept': 'application/vnd.github.v3+json',
              'Authorization': `Bearer ${token}`,
              'Cache-Control': 'no-cache'
            }
          });
          if (ghRes.ok) {
            const json = await ghRes.json();
            if (rName === repo) sha = json.sha || null;
            if (json.content) {
              const contentStr = Buffer.from(json.content, 'base64').toString('utf8');
              dataObj = JSON.parse(contentStr);
              break;
            }
          }
        } catch (e) {}
      }
    }

    if (!dataObj) {
      for (const rName of [repo, legacyRepo]) {
        try {
          const rawRes = await fetch(`https://raw.githubusercontent.com/${owner}/${rName}/main/${path}?t=${Date.now()}`);
          if (rawRes.ok) {
            dataObj = await rawRes.json();
            break;
          }
        } catch (e) {}
      }
    }

    if (!dataObj || typeof dataObj !== 'object') {
      dataObj = { updatedAt: Date.now(), memos: [], briefings: [] };
    }
    if (!Array.isArray(dataObj.memos)) dataObj.memos = [];
    if (!Array.isArray(dataObj.briefings)) dataObj.briefings = [];

    return { sha, dataObj };
  }

  async function saveDataToGithub(dataObj, commitMessage) {
    if (!token) {
      return { ok: false, error: 'Missing GITHUB_TOKEN' };
    }
    const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
    const headers = {
      'Accept': 'application/vnd.github.v3+json',
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        let sha = null;
        const getRes = await fetch(`${url}?t=${Date.now()}`, { headers });
        if (getRes.ok) {
          const getData = await getRes.json();
          sha = getData.sha || null;
        }

        const contentBase64 = Buffer.from(JSON.stringify(dataObj, null, 2), 'utf8').toString('base64');
        const body = {
          message: commitMessage || 'briefing: update memos and customer briefings [skip ci] [skip vercel]',
          content: contentBase64,
          branch: 'main'
        };
        if (sha) body.sha = sha;

        const putRes = await fetch(url, {
          method: 'PUT',
          headers,
          body: JSON.stringify(body)
        });
        if (putRes.ok) {
          return { ok: true };
        }
      } catch (e) {}
      await new Promise(r => setTimeout(r, 600));
    }
    return { ok: false, error: 'Failed after 3 retries' };
  }

  if (req.method === 'GET') {
    const { dataObj } = await fetchCurrentData();
    const id = req.query && req.query.id ? String(req.query.id).trim() : '';

    if (id) {
      const briefing = dataObj.briefings.find(b => String(b.id) === id);
      if (!briefing) {
        return res.status(404).json({ error: 'Briefing not found' });
      }
      const attachedIds = Array.isArray(briefing.attachedMemoIds) ? briefing.attachedMemoIds : [];
      const attachedMemos = dataObj.memos.filter(m => attachedIds.includes(m.id));
      return res.status(200).json({ briefing, attachedMemos });
    }

    return res.status(200).json(dataObj);
  }

  if (req.method === 'POST') {
    let body = req.body || {};
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_) { body = {}; }
    }
    const action = body.action || 'save_all';

    if (action === 'save_all') {
      if (!isAuthorizedAdmin(req, body)) {
        return res.status(401).json({ ok: false, error: '관리자 인증이 필요합니다.' });
      }
      const { dataObj: current } = await fetchCurrentData();
      const updated = {
        updatedAt: Date.now(),
        memos: Array.isArray(body.memos) ? body.memos : current.memos,
        briefings: Array.isArray(body.briefings) ? body.briefings : current.briefings
      };
      const result = await saveDataToGithub(updated, 'briefing: update memos and briefings [skip ci] [skip vercel]');
      return res.status(200).json({ ok: result.ok, data: updated });
    }

    if (action === 'customer_feedback' || action === 'customer_pick') {
      const { briefingId, itemId, propNo, itemTitle, pickType, customerMemo, customerPhone } = body;
      const { dataObj } = await fetchCurrentData();
      const bIdx = dataObj.briefings.findIndex(b => String(b.id) === String(briefingId));

      const nowStr = new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });
      const pickEntry = {
        id: 'pick_' + Date.now(),
        itemId: itemId || '',
        propNo: propNo || '',
        itemTitle: itemTitle || '',
        pickType: pickType || '1순위 조건 협의 요청',
        customerMemo: customerMemo || '',
        customerPhone: customerPhone || '',
        date: nowStr,
        timestamp: Date.now()
      };

      let customerName = '브리핑 고객';
      let phone = customerPhone || '';
      if (bIdx !== -1) {
        customerName = dataObj.briefings[bIdx].customerName || '브리핑 고객';
        if (!phone) phone = dataObj.briefings[bIdx].customerPhone || '';
        if (!Array.isArray(dataObj.briefings[bIdx].customerPicks)) {
          dataObj.briefings[bIdx].customerPicks = [];
        }
        dataObj.briefings[bIdx].customerPicks.unshift(pickEntry);
        if (dataObj.briefings[bIdx].customerPicks.length > 30) {
          dataObj.briefings[bIdx].customerPicks = dataObj.briefings[bIdx].customerPicks.slice(0, 30);
        }
        dataObj.updatedAt = Date.now();
        await saveDataToGithub(dataObj, `briefing: customer feedback on ${briefingId} [skip ci] [skip vercel]`);
      }

      // Send email alert via FormSubmit so admin gets notified immediately
      try {
        const targetEmail = process.env.ADMIN_NOTIFY_EMAIL || 'cym10003@naver.com';
        await fetch(`https://formsubmit.co/ajax/${targetEmail}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Referer': 'https://www.choi114.com/'
          },
          body: JSON.stringify({
            "_subject": `🔥 [최가네 브리핑 픽] ${customerName}님이 [매물 ${propNo || '전체'}] ${pickType}!`,
            "고객명": customerName,
            "연락처": phone || '브리핑보드접수',
            "브리핑ID": briefingId || '-',
            "선택구분_요청": pickType || '-',
            "매물번호": propNo || '-',
            "매물제목": itemTitle || '-',
            "고객남기실말씀": customerMemo || '-',
            "선택일시": nowStr,
            "_template": "table",
            "_captcha": "false"
          })
        }).catch(() => {});
      } catch (e) {}

      return res.status(200).json({ ok: true, pick: pickEntry });
    }

    if (action === 'track_view') {
      const briefingId = String(body.briefingId || '').trim();
      const device = String(body.device || '웹').slice(0, 20);
      if (!briefingId) {
        return res.status(400).json({ ok: false, error: 'Missing briefingId' });
      }
      const { dataObj } = await fetchCurrentData();
      const bIdx = dataObj.briefings.findIndex(b => String(b.id) === briefingId);
      if (bIdx === -1) {
        return res.status(404).json({ ok: false, error: 'Briefing not found' });
      }
      const target = dataObj.briefings[bIdx];
      const nowTs = Date.now();
      // Basic 15-second burst guard so accidental double-fires don't overcount
      if (target.lastViewedTs && (nowTs - Number(target.lastViewedTs)) < 15000) {
        return res.status(200).json({
          ok: true,
          deduped: true,
          viewCount: Number(target.viewCount) || 1,
          lastViewedAt: target.lastViewedAt || ''
        });
      }
      const nowKst = new Date(nowTs).toLocaleString('ko-KR', {
        timeZone: 'Asia/Seoul',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
      target.viewCount = (Number(target.viewCount) || 0) + 1;
      target.lastViewedAt = nowKst;
      target.lastViewedTs = nowTs;
      target.lastViewDevice = device;
      if (!Array.isArray(target.viewHistory)) target.viewHistory = [];
      target.viewHistory.unshift({ at: nowKst, ts: nowTs, device, staySec: 0 });
      if (target.viewHistory.length > 15) {
        target.viewHistory = target.viewHistory.slice(0, 15);
      }
      dataObj.updatedAt = nowTs;
      const saved = await saveDataToGithub(dataObj, `briefing: track view on ${briefingId} [skip ci] [skip vercel]`);
      return res.status(200).json({
        ok: saved.ok,
        viewCount: target.viewCount,
        lastViewedAt: target.lastViewedAt,
        lastViewDevice: target.lastViewDevice
      });
    }

    if (action === 'track_engagement') {
      const briefingId = String(body.briefingId || '').trim();
      const event = String(body.event || '').trim();
      if (!briefingId || !['dwell', 'pdf', 'call', 'map', 'fav'].includes(event)) {
        return res.status(400).json({ ok: false, error: 'Invalid engagement payload' });
      }
      const { dataObj } = await fetchCurrentData();
      const bIdx = dataObj.briefings.findIndex(b => String(b.id) === briefingId);
      if (bIdx === -1) {
        return res.status(404).json({ ok: false, error: 'Briefing not found' });
      }
      const target = dataObj.briefings[bIdx];
      const nowTs = Date.now();
      let changed = false;

      if (event === 'dwell') {
        const staySec = Math.max(0, Math.min(3600, Math.round(Number(body.staySec) || 0)));
        if (staySec >= 5) {
          target.totalStaySec = (Number(target.totalStaySec) || 0) + staySec;
          target.maxStaySec = Math.max(Number(target.maxStaySec) || 0, staySec);
          if (Array.isArray(target.viewHistory) && target.viewHistory.length > 0 && (nowTs - Number(target.viewHistory[0].ts || 0)) < 3600000) {
            target.viewHistory[0].staySec = Math.max(Number(target.viewHistory[0].staySec) || 0, staySec);
          }
          changed = true;
        }
      } else if (event === 'pdf') {
        target.pdfCount = (Number(target.pdfCount) || 0) + 1;
        changed = true;
      } else if (event === 'call') {
        target.callCount = (Number(target.callCount) || 0) + 1;
        changed = true;
      } else if (event === 'map') {
        target.mapClickCount = (Number(target.mapClickCount) || 0) + 1;
        changed = true;
      } else if (event === 'fav') {
        const favCount = Math.max(0, Math.min(50, Math.round(Number(body.favCount) || 0)));
        if (favCount !== (Number(target.favCount) || 0)) {
          target.favCount = favCount;
          changed = true;
        }
      }

      if (!changed) {
        return res.status(200).json({ ok: true, skipped: true });
      }
      target.lastEngagedTs = nowTs;
      dataObj.updatedAt = nowTs;
      const saved = await saveDataToGithub(dataObj, `briefing: track ${event} on ${briefingId} [skip ci] [skip vercel]`);
      return res.status(200).json({ ok: saved.ok, event });
    }

    return res.status(400).json({ error: 'Unknown action' });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
