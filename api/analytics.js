import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

function isAuthorizedAdmin(req, bodyData = null) {
  const expectedPw = String(process.env.ADMIN_PASSWORD || '').trim();
  const provided = String(
    (req.headers && (req.headers['x-admin-password'] || req.headers['X-Admin-Password'])) ||
    (bodyData && bodyData.password) ||
    (req.body && req.body.password) ||
    (req.query && req.query.password) ||
    ''
  ).trim();
  if (!provided || !expectedPw) return false;
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expectedPw).digest();
  return crypto.timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Cache-Control, Pragma, Authorization, X-Requested-With, X-Admin-Password');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const owner = 'cym10003-cyber';
  const repo = 'landing-page-assets';
  const legacyRepo = 'landing-page';
  const searchLogsPath = 'data/search_logs.json';
  const analyticsPath = 'data/analytics.json';
  const token = (process.env.GITHUB_TOKEN || '').trim();

  // GET: Fetch search logs or full analytics summary from GitHub API (admin only)
  if (req.method === 'GET') {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: '관리자 인증이 필요합니다.' });
    }
    const type = req.query?.type || 'search';
    const targetPath = type === 'analytics' ? analyticsPath : searchLogsPath;
    for (const rName of [repo, legacyRepo]) {
      try {
        const url = `https://api.github.com/repos/${owner}/${rName}/contents/${targetPath}`;
        const headers = { 'Accept': 'application/vnd.github.v3+json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const ghRes = await fetch(`${url}?t=${Date.now()}`, { headers });
        if (ghRes.ok) {
          const data = await ghRes.json();
          if (data && data.content) {
            const contentStr = Buffer.from(data.content, 'base64').toString('utf8');
            const parsed = JSON.parse(contentStr);
            return res.status(200).json(parsed);
          }
        }
      } catch(e) {}
    }

    // Fallback to local filesystem if GitHub API fetch fails or token is missing
    try {
      const localFilePath = path.join(process.cwd(), targetPath);
      if (fs.existsSync(localFilePath)) {
        const fileContent = fs.readFileSync(localFilePath, 'utf8');
        return res.status(200).json(JSON.parse(fileContent));
      }
    } catch(e) {}

    return res.status(200).json(type === 'analytics' ? {} : []);
  }

  // POST: Record pageviews, postviews, likes, inquiry_click, search logs, or admin day cleanup
  if (req.method === 'POST') {
    try {
      let bodyData = req.body || {};
      if (typeof bodyData === 'string') {
        try { bodyData = JSON.parse(bodyData); } catch (_) { bodyData = {}; }
      }
      const { type } = bodyData;

      const BOT_UA_REGEX = /bot|crawl|spider|slurp|googlebot|bingbot|yeti|naverbot|daumoa|yandex|baiduspider|duckduckbot|facebookexternalhit|facebot|twitterbot|kakaotalk-scrap|kakaostory|slackbot|discordbot|telegrambot|whatsapp|linkedinbot|applebot|petalbot|ahrefsbot|semrushbot|mj12bot|dotbot|bytespider|gptbot|claudebot|oai-searchbot|perplexitybot|headlesschrome|playwright|puppeteer|selenium|phantomjs|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|curl\/|wget\/|python-requests|python-urllib|axios\/|go-http-client|java\/|okhttp|httpclient/i;
      const reqUa = String(req.headers['user-agent'] || '').trim();
      const isBotRequest = !reqUa || BOT_UA_REGEX.test(reqUa);

      // Helper: atomic GitHub read-modify-write with 409 conflict retry (up to 4 attempts)
      const saveAnalyticsWithRetry = async (mutatorFn, commitLabel) => {
        if (!token) {
          try {
            const localFilePath = path.join(process.cwd(), analyticsPath);
            if (fs.existsSync(localFilePath)) {
              let analytics = JSON.parse(fs.readFileSync(localFilePath, 'utf8'));
              analytics = mutatorFn(analytics);
              fs.writeFileSync(localFilePath, JSON.stringify(analytics, null, 2), 'utf8');
              return { success: true, analytics, localOnly: true };
            }
          } catch (e) {}
          return { success: true, localOnly: true };
        }

        const url = `https://api.github.com/repos/${owner}/${repo}/contents/${analyticsPath}`;
        const headers = {
          'Accept': 'application/vnd.github.v3+json',
          'Authorization': `Bearer ${token}`
        };

        let lastAnalytics = null;
        for (let attempt = 0; attempt < 4; attempt++) {
          const getRes = await fetch(`${url}?t=${Date.now()}`, { headers });
          let sha = null;
          let analytics = { totalPageviews: 0, todayPageviews: 0, todayUniqueVisitors: 0, todayDate: '', dailyHistory: {}, likes: {}, totalLikes: 0, recentLikes: [] };

          if (getRes.ok) {
            const data = await getRes.json();
            sha = data.sha;
            try {
              const contentStr = Buffer.from(data.content, 'base64').toString('utf8');
              analytics = JSON.parse(contentStr);
            } catch (e) {}
          }

          analytics = mutatorFn(analytics);
          lastAnalytics = analytics;

          const jsonStr = JSON.stringify(analytics, null, 2);
          const contentBase64 = Buffer.from(jsonStr, 'utf8').toString('base64');

          const putRes = await fetch(url, {
            method: 'PUT',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: `analytics: ${commitLabel} [skip ci] [skip vercel]`,
              content: contentBase64,
              ...(sha ? { sha } : {})
            })
          });

          if (putRes.ok) {
            return { success: true, analytics };
          }
          if (putRes.status === 409 || putRes.status === 422) {
            await new Promise(r => setTimeout(r, 140 + Math.floor(Math.random() * 220)));
            continue;
          }
          break;
        }
        return { success: true, analytics: lastAnalytics, fallback: true };
      };

      // Admin-authenticated daily bot-cleanup / reconciliation action
      if (type === 'admin_clean_day') {
        if (!isAuthorizedAdmin(req, bodyData)) {
          return res.status(401).json({ error: 'Unauthorized' });
        }

        const targetDate = String(bodyData.targetDate || new Date(Date.now() + 9 * 3600 * 1000).toISOString().split('T')[0]).trim();
        const result = await saveAnalyticsWithRetry((analytics) => {
          if (!analytics.dailyHistory) analytics.dailyHistory = {};
          const prev = analytics.dailyHistory[targetDate] || { date: targetDate, count: 0, uniqueCount: 0, referrers: {}, postViews: {}, likes: {}, inflowLandings: {} };
          const prevCount = Number(prev.count || 0);

          const nextCount = typeof bodyData.count === 'number' ? Math.max(0, bodyData.count) : prevCount;
          const nextUnique = typeof bodyData.uniqueCount === 'number' ? Math.max(0, bodyData.uniqueCount) : (prev.uniqueCount || 0);
          const nextReferrers = (bodyData.referrers && typeof bodyData.referrers === 'object') ? bodyData.referrers : (prev.referrers || {});
          const nextPostViews = (bodyData.postViews && typeof bodyData.postViews === 'object') ? bodyData.postViews : (prev.postViews || {});

          analytics.dailyHistory[targetDate] = {
            ...prev,
            date: targetDate,
            count: nextCount,
            uniqueCount: nextUnique,
            referrers: nextReferrers,
            postViews: nextPostViews
          };

          const delta = prevCount - nextCount;
          if (delta > 0 && typeof analytics.totalPageviews === 'number') {
            analytics.totalPageviews = Math.max(0, analytics.totalPageviews - delta);
          }
          if (analytics.todayDate === targetDate) {
            analytics.todayPageviews = nextCount;
            analytics.todayUniqueVisitors = nextUnique;
          }
          return analytics;
        }, `clean bot traffic ${targetDate}`);
        return res.status(200).json(result);
      }

      // Drop automated crawlers / search bots / headless scrapers on all tracking writes
      if (isBotRequest) {
        return res.status(200).json({ success: true, ignoredBot: true });
      }

      // Handle pageview, postview, combined pageview_and_postview, like, and inquiry_click centrally
      if (type === 'pageview' || type === 'postview' || type === 'pageview_and_postview' || type === 'like' || type === 'inquiry_click') {
        const updateAnalyticsData = (analytics) => {
          const todayStr = new Date(Date.now() + 9 * 3600 * 1000).toISOString().split('T')[0];
          if (!analytics.dailyHistory) analytics.dailyHistory = {};
          if (!analytics.dailyHistory[todayStr]) {
            analytics.dailyHistory[todayStr] = { date: todayStr, count: 0, uniqueCount: 0, referrers: {}, postViews: {}, likes: {}, inflowLandings: {}, inquiries: { call: 0, kakao: 0, callback: 0, total: 0 } };
          }
          if (analytics.todayDate !== todayStr) {
            analytics.todayDate = todayStr;
            analytics.todayPageviews = analytics.dailyHistory[todayStr].count || 0;
            analytics.todayUniqueVisitors = analytics.dailyHistory[todayStr].uniqueCount || 0;
          }

          if (type === 'pageview' || type === 'pageview_and_postview') {
            analytics.totalPageviews = (analytics.totalPageviews || 0) + 1;
            analytics.dailyHistory[todayStr].count = (analytics.dailyHistory[todayStr].count || 0) + 1;
            analytics.todayPageviews = Math.max((analytics.todayPageviews || 0) + 1, analytics.dailyHistory[todayStr].count);

            if (bodyData.isNewVisitor === true) {
              analytics.dailyHistory[todayStr].uniqueCount = (analytics.dailyHistory[todayStr].uniqueCount || 0) + 1;
              analytics.todayUniqueVisitors = Math.max((analytics.todayUniqueVisitors || 0) + 1, analytics.dailyHistory[todayStr].uniqueCount);
            }

            const referrer = bodyData.referrer || '직접 접속 / 카카오톡 링크';
            if (referrer !== '내부 이동' && !referrer.includes('vercel.app') && !referrer.includes('choi114.com') && !referrer.includes('localhost') && !referrer.includes('127.0.0.1')) {
              let cleanRef = referrer;
              if (cleanRef.includes('chatgpt.com')) cleanRef = 'ChatGPT (AI 추천 검색)';
              if (!analytics.dailyHistory[todayStr].referrers) analytics.dailyHistory[todayStr].referrers = {};
              analytics.dailyHistory[todayStr].referrers[cleanRef] = (analytics.dailyHistory[todayStr].referrers[cleanRef] || 0) + 1;
            }
          }

          if ((type === 'postview' || type === 'pageview_and_postview') && bodyData.postId) {
            const pid = String(bodyData.postId);
            if (!analytics.dailyHistory[todayStr].postViews) analytics.dailyHistory[todayStr].postViews = {};
            analytics.dailyHistory[todayStr].postViews[pid] = (analytics.dailyHistory[todayStr].postViews[pid] || 0) + 1;
            if (bodyData.inflowLandingEngine) {
              const eng = String(bodyData.inflowLandingEngine).trim();
              const lKey = `${eng}||${pid}`;
              if (!analytics.dailyHistory[todayStr].inflowLandings) analytics.dailyHistory[todayStr].inflowLandings = {};
              analytics.dailyHistory[todayStr].inflowLandings[lKey] = (analytics.dailyHistory[todayStr].inflowLandings[lKey] || 0) + 1;
            }
          }

          if ((type === 'pageview' || type === 'postview' || type === 'pageview_and_postview') && bodyData.inflowKeyword && String(bodyData.inflowKeyword).trim().length >= 2) {
            const kw = String(bodyData.inflowKeyword).trim();
            const src = bodyData.inflowSource || '검색유입';
            const key = `[${src}] ${kw}`;
            if (!analytics.dailyHistory[todayStr].searchKeywords) analytics.dailyHistory[todayStr].searchKeywords = {};
            analytics.dailyHistory[todayStr].searchKeywords[key] = (analytics.dailyHistory[todayStr].searchKeywords[key] || 0) + 1;
          }

          if (type === 'like' && bodyData.postId) {
            const pid = String(bodyData.postId);
            const isUnlike = bodyData.action === 'unlike';
            if (!analytics.likes) analytics.likes = {};
            const cur = analytics.likes[pid] || 0;
            const updated = isUnlike ? Math.max(0, cur - 1) : cur + 1;
            if (updated > 0) {
              analytics.likes[pid] = updated;
            } else {
              delete analytics.likes[pid];
            }
            analytics.totalLikes = Math.max(0, (analytics.totalLikes || 0) + (isUnlike ? -1 : 1));

            if (!analytics.dailyHistory[todayStr].likes) analytics.dailyHistory[todayStr].likes = {};
            const dayCur = analytics.dailyHistory[todayStr].likes[pid] || 0;
            const dayUpdated = isUnlike ? Math.max(0, dayCur - 1) : dayCur + 1;
            if (dayUpdated > 0) {
              analytics.dailyHistory[todayStr].likes[pid] = dayUpdated;
            } else {
              delete analytics.dailyHistory[todayStr].likes[pid];
            }

            if (!isUnlike) {
              if (!analytics.recentLikes) analytics.recentLikes = [];
              analytics.recentLikes.unshift({
                postId: pid,
                propNumber: bodyData.propNumber || '',
                title: bodyData.title || '',
                timestamp: Date.now(),
                date: new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }),
                device: bodyData.device === 'desktop' ? 'desktop' : 'mobile'
              });
              if (analytics.recentLikes.length > 100) analytics.recentLikes.pop();
            }
          }

          if (type === 'inquiry_click') {
            const rawChannel = String(bodyData.channel || 'call').trim().toLowerCase();
            const channel = (rawChannel === 'kakao' || rawChannel === 'callback' || rawChannel === 'sms') ? rawChannel : 'call';
            const pid = String(bodyData.postId || 'general').trim();
            const propNumber = String(bodyData.propNumber || '').trim();
            const title = String(bodyData.title || '').trim().slice(0, 120);

            if (!analytics.inquiries || typeof analytics.inquiries !== 'object') {
              analytics.inquiries = { call: 0, kakao: 0, sms: 0, callback: 0, total: 0 };
            }
            analytics.inquiries[channel] = (analytics.inquiries[channel] || 0) + 1;
            analytics.inquiries.total = (analytics.inquiries.total || 0) + 1;

            if (!analytics.dailyHistory[todayStr].inquiries) {
              analytics.dailyHistory[todayStr].inquiries = { call: 0, kakao: 0, sms: 0, callback: 0, total: 0 };
            }
            analytics.dailyHistory[todayStr].inquiries[channel] = (analytics.dailyHistory[todayStr].inquiries[channel] || 0) + 1;
            analytics.dailyHistory[todayStr].inquiries.total = (analytics.dailyHistory[todayStr].inquiries.total || 0) + 1;

            if (pid && pid !== 'general') {
              if (!analytics.postInquiries || typeof analytics.postInquiries !== 'object') analytics.postInquiries = {};
              const cur = analytics.postInquiries[pid] || { call: 0, kakao: 0, sms: 0, callback: 0, total: 0, title: '', propNumber: '' };
              cur[channel] = (cur[channel] || 0) + 1;
              cur.total = (cur.total || 0) + 1;
              if (title) cur.title = title;
              if (propNumber) cur.propNumber = propNumber;
              cur.lastAt = Date.now();
              analytics.postInquiries[pid] = cur;
            }

            if (!Array.isArray(analytics.recentInquiries)) analytics.recentInquiries = [];
            analytics.recentInquiries.unshift({
              channel,
              postId: pid,
              propNumber,
              title: title || (pid === 'general' ? '홈페이지 공통 문의' : '매물 상세'),
              device: bodyData.device === 'desktop' ? 'desktop' : 'mobile',
              timestamp: Date.now(),
              date: new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })
            });
            if (analytics.recentInquiries.length > 100) analytics.recentInquiries.pop();
          }

          // Limit history to 60 days
          const dates = Object.keys(analytics.dailyHistory).sort();
          if (dates.length > 60) {
            dates.slice(0, dates.length - 60).forEach(d => delete analytics.dailyHistory[d]);
          }
          return analytics;
        };

        try {
          const result = await saveAnalyticsWithRetry(updateAnalyticsData, `record ${type}`);
          return res.status(200).json(result);
        } catch (e) {
          console.error("Central analytics update failed:", e);
          return res.status(200).json({ success: true, fallback: true });
        }
      }

      // Handle search log recording (existing query handler + external search engine inflow keywords)
      const { query, source, device, timestamp, date, dateKey } = bodyData;
      if (!query || String(query).trim().length < 2) {
        return res.status(400).json({ error: 'Valid query required' });
      }

      const kstDateStr = dateKey || new Date(Date.now() + 9 * 3600 * 1000).toISOString().split('T')[0];
      const logObj = {
        query: String(query).trim(),
        source: String(source || '홈페이지 검색').trim(),
        device: device === 'mobile' ? 'mobile' : 'desktop',
        timestamp: timestamp || Date.now(),
        date: date || new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }),
        dateKey: kstDateStr
      };

      if (token) {
        const url = `https://api.github.com/repos/${owner}/${repo}/contents/${searchLogsPath}`;
        const headers = {
          'Accept': 'application/vnd.github.v3+json',
          'Authorization': `Bearer ${token}`
        };

        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const getRes = await fetch(`${url}?t=${Date.now()}`, { headers });
            let sha = null;
            let logsList = [];

            if (getRes.ok) {
              const data = await getRes.json();
              sha = data.sha;
              try {
                const contentStr = Buffer.from(data.content, 'base64').toString('utf8');
                logsList = JSON.parse(contentStr);
              } catch(e) {}
            }

            if (!Array.isArray(logsList)) logsList = [];

            const lastLog = logsList[0];
            if (!lastLog || lastLog.query !== logObj.query || Math.abs(lastLog.timestamp - logObj.timestamp) > 5000) {
              logsList.unshift(logObj);
              if (logsList.length > 2000) logsList.pop();

              const jsonStr = JSON.stringify(logsList, null, 2);
              const contentBase64 = Buffer.from(jsonStr, 'utf8').toString('base64');

              const putBody = {
                message: `analytics: search log ${logObj.query} [skip ci] [skip vercel]`,
                content: contentBase64
              };
              if (sha) putBody.sha = sha;

              const putRes = await fetch(url, {
                method: 'PUT',
                headers: { ...headers, 'Content-Type': 'application/json' },
                body: JSON.stringify(putBody)
              });
              if (putRes.ok) break;
              if ((putRes.status === 409 || putRes.status === 422) && attempt < 3) {
                await new Promise(r => setTimeout(r, 200 * attempt));
                continue;
              }
            }
            break;
          } catch(e) {
            console.error("Analytics save error:", e);
            if (attempt < 3) await new Promise(r => setTimeout(r, 200 * attempt));
          }
        }
      }

      return res.status(200).json({ success: true, log: logObj });
    } catch(e) {
      return res.status(500).json({ error: e.message });
    }
  }

  // DELETE: Admin-only — clear all search logs
  if (req.method === 'DELETE') {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: '관리자 인증이 필요합니다.' });
    }
    try {
      if (!token) return res.status(401).json({ error: 'Token missing' });

      const url = `https://api.github.com/repos/${owner}/${repo}/contents/${searchLogsPath}`;
      const headers = {
        'Accept': 'application/vnd.github.v3+json',
        'Authorization': `Bearer ${token}`
      };

      const getRes = await fetch(url, { headers });
      if (!getRes.ok) return res.status(200).json({ success: true, logs: [] });
      const data = await getRes.json();
      const sha = data.sha;

      const contentBase64 = Buffer.from('[]', 'utf8').toString('base64');

      await fetch(url, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'analytics: clear search logs [skip ci] [skip vercel]',
          content: contentBase64,
          sha
        })
      });

      return res.status(200).json({ success: true, logs: [] });
    } catch(e) {
      return res.status(500).json({ error: e.message });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
