import crypto from 'crypto';

function isAuthorizedAdmin(req, bodyData = null) {
  const expectedPw = String(process.env.ADMIN_PASSWORD || '').trim();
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
    if (target.protocol !== 'https:' || !ALLOWED_IMG_HOSTS.has(target.hostname.toLowerCase())) {
      return res.status(403).json({ error: 'Host not allowed' });
    }
    const fetchImg = async (u) => {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 8000);
      try {
        return await fetch(u, {
          redirect: 'follow',
          headers: {
            'User-Agent': 'Choi114BriefingPDF/2.0 (+https://www.choi114.com)',
            'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8'
          },
          signal: ctrl.signal
        });
      } finally {
        clearTimeout(tid);
      }
    };
    try {
      let upstream = null;
      try {
        upstream = await fetchImg(target.toString());
      } catch (_) {
        upstream = null;
      }
      if (!upstream || !upstream.ok) {
        const jsdMatch = target.toString().match(/(?:cdn|fastly|gcore)\.jsdelivr\.net\/gh\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)(?:@([^/]+))?\/(.+?)(?:\?.*)?$/);
        if (jsdMatch) {
          const branch = jsdMatch[3] || 'main';
          const fallbackUrl = `https://raw.githubusercontent.com/${jsdMatch[1]}/${jsdMatch[2]}/${branch}/${jsdMatch[4]}`;
          upstream = await fetchImg(fallbackUrl);
        }
      }
      if (!upstream || !upstream.ok) return res.status((upstream && upstream.status) || 502).end();
      const contentType = String(upstream.headers.get('content-type') || '').toLowerCase();
      const hasImgExt = /\.(jpe?g|png|webp|gif|avif)(?:\?.*)?$/i.test(target.pathname);
      if (!contentType.startsWith('image/') && !(contentType.includes('octet-stream') && hasImgExt)) {
        return res.status(415).json({ error: 'Unsupported media type' });
      }
      const contentLen = Number(upstream.headers.get('content-length') || 0);
      if (contentLen > 10 * 1024 * 1024) {
        return res.status(413).json({ error: 'Image too large' });
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length > 10 * 1024 * 1024) {
        return res.status(413).json({ error: 'Image too large' });
      }
      res.setHeader('Content-Type', contentType.startsWith('image/') ? contentType : 'image/jpeg');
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

  function maskBlindAddress(addr) {
    const s = String(addr || '').trim();
    if (!s) return '';
    // Keep up to 구/군/동/읍/면 and strip lot/street numbers & building names
    const m = s.match(/^((?:대구(?:광역시)?|경북|경상북도|경산시?)?\s*(?:[가-힣]{1,5}(?:구|군|시)\s*)?[가-힣0-9]{1,6}(?:동\d*가?|읍|면))/);
    return m ? `${m[1].trim()} 일대 (정확한 지번·상호는 현장 안내 시 공개)` : '대구권 (정확한 위치는 상담 시 공개)';
  }

  function jitterCoord(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return val;
    // Snap to ~150m grid so exact parcel cannot be reverse-engineered from JSON
    return Math.round(n * 650) / 650;
  }

  function sanitizeBriefingForPublic(briefing) {
    const cloned = JSON.parse(JSON.stringify(briefing));
    delete cloned.customerPhone;
    if (Array.isArray(cloned.customerPicks)) {
      cloned.customerPicks = cloned.customerPicks.map(p => {
        const copy = Object.assign({}, p);
        delete copy.customerPhone;
        return copy;
      });
    }
    if (cloned.blindAddress === true && Array.isArray(cloned.items)) {
      cloned.items = cloned.items.map(it => {
        const item = Object.assign({}, it);
        if (item.address) item.address = maskBlindAddress(item.address);
        if (Array.isArray(item.coords) && item.coords.length === 2) {
          item.coords = [jitterCoord(item.coords[0]), jitterCoord(item.coords[1])];
        }
        if (Array.isArray(item.coordinates) && item.coordinates.length === 2) {
          item.coordinates = [jitterCoord(item.coordinates[0]), jitterCoord(item.coordinates[1])];
        }
        if (item.lat != null) item.lat = jitterCoord(item.lat);
        if (item.lng != null) item.lng = jitterCoord(item.lng);
        return item;
      });
    }
    return cloned;
  }

  async function fetchCurrentData() {
    let sha = null;
    let dataObj = null;

    if (token) {
      for (const rName of [repo, legacyRepo]) {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 7000);
        try {
          const url = `https://api.github.com/repos/${owner}/${rName}/contents/${path}?t=${Date.now()}`;
          const ghRes = await fetch(url, {
            headers: {
              'Accept': 'application/vnd.github.v3+json',
              'Authorization': `Bearer ${token}`,
              'Cache-Control': 'no-cache'
            },
            signal: ctrl.signal
          });
          if (ghRes.ok) {
            const json = await ghRes.json();
            if (rName === repo) sha = json.sha || null;
            if (json.content) {
              const contentStr = Buffer.from(json.content, 'base64').toString('utf8').replace(/^\uFEFF/, '');
              dataObj = JSON.parse(contentStr);
              break;
            }
          }
        } catch (e) {} finally {
          clearTimeout(tid);
        }
      }
    }

    if (!dataObj) {
      for (const rName of [repo, legacyRepo]) {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 6000);
        try {
          const rawRes = await fetch(`https://raw.githubusercontent.com/${owner}/${rName}/main/${path}?t=${Date.now()}`, { signal: ctrl.signal });
          if (rawRes.ok) {
            const rawText = (await rawRes.text()).replace(/^\uFEFF/, '');
            dataObj = JSON.parse(rawText);
            break;
          }
        } catch (e) {} finally {
          clearTimeout(tid);
        }
      }
    }

    if (!dataObj || typeof dataObj !== 'object') {
      dataObj = { updatedAt: Date.now(), memos: [], briefings: [] };
    }
    if (!Array.isArray(dataObj.memos)) dataObj.memos = [];
    if (!Array.isArray(dataObj.briefings)) dataObj.briefings = [];

    return { sha, dataObj };
  }

  async function saveDataToGithub(dataOrMutator, commitMessage) {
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
        let latestObj = { updatedAt: Date.now(), memos: [], briefings: [] };
        const getRes = await fetch(`${url}?t=${Date.now()}`, { headers });
        if (getRes.ok) {
          const getData = await getRes.json();
          sha = getData.sha || null;
          if (getData.content) {
            try {
              const parsed = JSON.parse(Buffer.from(getData.content, 'base64').toString('utf8').replace(/^\uFEFF/, ''));
              if (parsed && typeof parsed === 'object') {
                latestObj = parsed;
                if (!Array.isArray(latestObj.memos)) latestObj.memos = [];
                if (!Array.isArray(latestObj.briefings)) latestObj.briefings = [];
              }
            } catch (_) {}
          }
        }

        const payloadObj = typeof dataOrMutator === 'function' ? dataOrMutator(latestObj) : dataOrMutator;
        if (!payloadObj) return { ok: false, error: 'Target not found' };

        const contentBase64 = Buffer.from(JSON.stringify(payloadObj, null, 2), 'utf8').toString('base64');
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
          return { ok: true, data: payloadObj };
        }
        if (putRes.status !== 409 && putRes.status !== 422) {
          return { ok: false, error: `GitHub HTTP ${putRes.status}` };
        }
      } catch (e) {}
      await new Promise(r => setTimeout(r, 350 * attempt));
    }
    return { ok: false, error: 'Failed after 3 retries' };
  }

  if (req.method === 'GET') {
    const id = req.query && req.query.id ? String(req.query.id).trim() : '';
    const adminAuthed = isAuthorizedAdmin(req);

    // Require admin authentication when requesting the entire briefings & memos store
    if (!id) {
      if (!adminAuthed) {
        return res.status(401).json({ error: '관리자 인증이 필요합니다.' });
      }
      const { dataObj } = await fetchCurrentData();
      return res.status(200).json(dataObj);
    }

    const { dataObj } = await fetchCurrentData();
    const briefing = dataObj.briefings.find(b => String(b.id) === id);
    if (!briefing) {
      return res.status(404).json({ error: 'Briefing not found' });
    }

    // Enforce server-side expiration for non-admin visitors
    if (!adminAuthed && briefing.expiresAt) {
      const expStr = String(briefing.expiresAt).trim();
      const expTs = /^\d{4}-\d{2}-\d{2}$/.test(expStr)
        ? new Date(`${expStr}T23:59:59+09:00`).getTime()
        : new Date(expStr).getTime();
      if (Number.isFinite(expTs) && Date.now() > expTs) {
        return res.status(410).json({
          error: '열람 기한이 만료된 브리핑입니다. 최가네부동산(010-3548-4000)으로 문의해 주세요.',
          expired: true,
          expiresAt: briefing.expiresAt
        });
      }
    }

    const attachedIds = Array.isArray(briefing.attachedMemoIds) ? briefing.attachedMemoIds : [];
    const attachedMemos = dataObj.memos.filter(m => attachedIds.includes(m.id));
    const safeBriefing = adminAuthed ? briefing : sanitizeBriefingForPublic(briefing);
    return res.status(200).json({ briefing: safeBriefing, attachedMemos });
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
      const result = await saveDataToGithub((latest) => {
        const nextMemos = Array.isArray(body.memos) ? body.memos : latest.memos;
        let nextBriefings = Array.isArray(body.briefings) ? body.briefings : latest.briefings;
        // Preserve recent customerPicks & view stats written concurrently while admin was editing
        if (Array.isArray(body.briefings) && Array.isArray(latest.briefings)) {
          const latestById = new Map(latest.briefings.map(b => [String(b.id), b]));
          nextBriefings = body.briefings.map(b => {
            const lb = latestById.get(String(b.id));
            if (!lb) return b;
            const merged = Object.assign({}, b);
            if ((Number(lb.viewCount) || 0) > (Number(merged.viewCount) || 0)) {
              merged.viewCount = lb.viewCount;
              merged.lastViewedAt = lb.lastViewedAt;
              merged.lastViewedTs = lb.lastViewedTs;
              merged.lastViewDevice = lb.lastViewDevice;
              merged.viewHistory = lb.viewHistory;
            }
            if ((Number(lb.totalStaySec) || 0) > (Number(merged.totalStaySec) || 0)) {
              merged.totalStaySec = lb.totalStaySec;
              merged.maxStaySec = Math.max(Number(lb.maxStaySec) || 0, Number(merged.maxStaySec) || 0);
            }
            const curPicks = Array.isArray(merged.customerPicks) ? merged.customerPicks : [];
            const latPicks = Array.isArray(lb.customerPicks) ? lb.customerPicks : [];
            if (latPicks.length > curPicks.length) {
              const seen = new Set(curPicks.map(p => String(p.id)));
              merged.customerPicks = [...latPicks.filter(p => !seen.has(String(p.id))), ...curPicks].slice(0, 30);
            }
            return merged;
          });
        }
        return { updatedAt: Date.now(), memos: nextMemos, briefings: nextBriefings };
      }, 'briefing: update memos and briefings [skip ci] [skip vercel]');
      return res.status(200).json({ ok: result.ok, data: result.data });
    }

    if (action === 'customer_feedback' || action === 'customer_pick') {
      const briefingId = String(body.briefingId || '').trim().slice(0, 80);
      const itemId = String(body.itemId || '').trim().slice(0, 80);
      const propNo = String(body.propNo || '').trim().slice(0, 20);
      const itemTitle = String(body.itemTitle || '').trim().slice(0, 200);
      const pickType = String(body.pickType || '1순위 조건 협의 요청').trim().slice(0, 80);
      const customerMemo = String(body.customerMemo || '').trim().slice(0, 1000);
      const customerPhone = String(body.customerPhone || '').trim().slice(0, 30);

      const nowStr = new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });
      const pickEntry = {
        id: 'pick_' + Date.now(),
        itemId,
        propNo,
        itemTitle,
        pickType,
        customerMemo,
        customerPhone,
        date: nowStr,
        timestamp: Date.now()
      };

      let customerName = '브리핑 고객';
      let phone = customerPhone || '';
      const saved = await saveDataToGithub((latest) => {
        const bIdx = latest.briefings.findIndex(b => String(b.id) === briefingId);
        if (bIdx === -1) return null;
        customerName = latest.briefings[bIdx].customerName || '브리핑 고객';
        if (!phone) phone = latest.briefings[bIdx].customerPhone || '';
        if (!Array.isArray(latest.briefings[bIdx].customerPicks)) {
          latest.briefings[bIdx].customerPicks = [];
        }
        latest.briefings[bIdx].customerPicks.unshift(pickEntry);
        if (latest.briefings[bIdx].customerPicks.length > 30) {
          latest.briefings[bIdx].customerPicks = latest.briefings[bIdx].customerPicks.slice(0, 30);
        }
        latest.updatedAt = Date.now();
        return latest;
      }, `briefing: customer feedback on ${briefingId} [skip ci] [skip vercel]`);

      // Optional legacy FormSubmit notification (skipped when caller uses unified /api/submit-lead)
      if (!body.skipEmail) {
        try {
          const targetEmail = process.env.ADMIN_NOTIFY_EMAIL || 'cym10003@naver.com';
          const ctrl = new AbortController();
          const tid = setTimeout(() => ctrl.abort(), 5000);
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
            }),
            signal: ctrl.signal
          }).catch(() => {}).finally(() => clearTimeout(tid));
        } catch (e) {}
      }

      return res.status(200).json({ ok: saved.ok, pick: pickEntry });
    }

    if (action === 'track_view') {
      const briefingId = String(body.briefingId || '').trim();
      const device = String(body.device || '웹').slice(0, 20);
      if (!briefingId) {
        return res.status(400).json({ ok: false, error: 'Missing briefingId' });
      }
      let outMeta = null;
      let deduped = false;
      const nowTs = Date.now();
      const nowKst = new Date(nowTs).toLocaleString('ko-KR', {
        timeZone: 'Asia/Seoul',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });

      const saved = await saveDataToGithub((latest) => {
        const bIdx = latest.briefings.findIndex(b => String(b.id) === briefingId);
        if (bIdx === -1) return null;
        const target = latest.briefings[bIdx];
        if (target.lastViewedTs && (nowTs - Number(target.lastViewedTs)) < 15000) {
          deduped = true;
          outMeta = { viewCount: Number(target.viewCount) || 1, lastViewedAt: target.lastViewedAt || '', lastViewDevice: target.lastViewDevice || device };
          return null;
        }
        target.viewCount = (Number(target.viewCount) || 0) + 1;
        target.lastViewedAt = nowKst;
        target.lastViewedTs = nowTs;
        target.lastViewDevice = device;
        if (!Array.isArray(target.viewHistory)) target.viewHistory = [];
        target.viewHistory.unshift({ at: nowKst, ts: nowTs, device, staySec: 0 });
        if (target.viewHistory.length > 15) {
          target.viewHistory = target.viewHistory.slice(0, 15);
        }
        latest.updatedAt = nowTs;
        outMeta = { viewCount: target.viewCount, lastViewedAt: target.lastViewedAt, lastViewDevice: target.lastViewDevice };
        return latest;
      }, `briefing: track view on ${briefingId} [skip ci] [skip vercel]`);

      if (deduped && outMeta) {
        return res.status(200).json(Object.assign({ ok: true, deduped: true }, outMeta));
      }
      if (!outMeta) {
        return res.status(404).json({ ok: false, error: 'Briefing not found' });
      }
      return res.status(200).json(Object.assign({ ok: saved.ok }, outMeta));
    }

    if (action === 'track_engagement') {
      const briefingId = String(body.briefingId || '').trim();
      const event = String(body.event || '').trim();
      if (!briefingId || !['dwell', 'pdf', 'call', 'map', 'fav'].includes(event)) {
        return res.status(400).json({ ok: false, error: 'Invalid engagement payload' });
      }
      let found = false;
      let changed = false;
      const nowTs = Date.now();

      const saved = await saveDataToGithub((latest) => {
        const bIdx = latest.briefings.findIndex(b => String(b.id) === briefingId);
        if (bIdx === -1) return null;
        found = true;
        const target = latest.briefings[bIdx];
        changed = false;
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
        if (!changed) return null;
        target.lastEngagedTs = nowTs;
        latest.updatedAt = nowTs;
        return latest;
      }, `briefing: track ${event} on ${briefingId} [skip ci] [skip vercel]`);

      if (!found) {
        return res.status(404).json({ ok: false, error: 'Briefing not found' });
      }
      if (!changed) {
        return res.status(200).json({ ok: true, skipped: true });
      }
      return res.status(200).json({ ok: saved.ok, event });
    }

    return res.status(400).json({ error: 'Unknown action' });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
