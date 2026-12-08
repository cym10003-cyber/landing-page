import crypto from 'crypto';

function isAuthorizedAdmin(req) {
  const expectedPw = (process.env.ADMIN_PASSWORD || 'choi!!@@').trim();
  const provided = String(
    (req.headers && (req.headers['x-admin-password'] || req.headers['X-Admin-Password'])) ||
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
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Admin-Password');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const owner = 'cym10003-cyber';
  const repo = 'landing-page-assets';
  const legacyRepo = 'landing-page';
  const path = 'data/leads.json';
  const token = (process.env.GITHUB_TOKEN || '').trim();

  // GET: Admin-only — fetch all leads from GitHub REST API (protects customer PII)
  if (req.method === 'GET') {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: '관리자 인증이 필요합니다.' });
    }
    for (const rName of [repo, legacyRepo]) {
      try {
        const url = `https://api.github.com/repos/${owner}/${rName}/contents/${path}`;
        const headers = {
          'Accept': 'application/vnd.github.v3+json'
        };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const ghRes = await fetch(`${url}?t=${Date.now()}`, { headers });
        if (ghRes.ok) {
          const data = await ghRes.json();
          if (data && data.content) {
            const contentStr = Buffer.from(data.content, 'base64').toString('utf8');
            const leads = JSON.parse(contentStr);
            return res.status(200).json(Array.isArray(leads) ? leads : []);
          }
        }
      } catch(e) {}
    }

    // Fallback to raw GitHub
    for (const rName of [repo, legacyRepo]) {
      try {
        const rawRes = await fetch(`https://raw.githubusercontent.com/${owner}/${rName}/main/${path}?t=${Date.now()}`);
        if (rawRes.ok) {
          const leads = await rawRes.json();
          return res.status(200).json(Array.isArray(leads) ? leads : []);
        }
      } catch(e) {}
    }

    return res.status(200).json([]);
  }

  // POST: Public — submit a new lead (buyer / seller / briefing / callback)
  if (req.method === 'POST') {
    try {
      let body = req.body || {};
      if (typeof body === 'string') {
        try { body = JSON.parse(body); } catch (_) { body = {}; }
      }
      // Honeypot bot guard
      if (body._hp && String(body._hp).trim()) {
        return res.status(200).json({ success: true, ignored: true });
      }
      const rawType = String(body.type || 'buyer').trim().slice(0, 24);
      const isCallback = rawType === 'callback';
      const isBriefingInput = !isCallback && (
        rawType === 'briefing' ||
        (body.category && String(body.category).includes('브리핑')) ||
        (body.propertyType && String(body.propertyType).includes('브리핑')) ||
        (body.name && String(body.name).includes('브리핑'))
      );

      const rawName = String(body.name || body.customerName || '').trim().slice(0, 80);
      const rawPhone = String(body.phone || body.customerPhone || '').trim().slice(0, 30);
      const phoneDigits = rawPhone.replace(/[^0-9]/g, '');

      if (body.privacyAgreed === false || body.privacyAgreed === 'false') {
        return res.status(400).json({ error: '개인정보 수집·이용 동의가 필요합니다.' });
      }
      if (!isCallback && !isBriefingInput && !rawName && phoneDigits.length < 8) {
        return res.status(400).json({ error: '성함과 유효한 연락처를 입력해 주세요.' });
      }
      if (!isBriefingInput && phoneDigits.length < 8) {
        return res.status(400).json({ error: '유효한 연락처(숫자 8자리 이상)를 입력해 주세요.' });
      }

      const name = rawName || (isCallback ? '콜백 요청 고객' : (isBriefingInput ? '브리핑 고객' : '고객'));
      const phone = rawPhone || '브리핑보드접수';

      const isBriefing = isBriefingInput;
      const type = isCallback ? 'callback' : (isBriefing ? 'briefing' : (rawType === 'seller' ? 'seller' : 'buyer'));
      const propNo = String(body.propNo || '').trim().slice(0, 20);
      const postId = String(body.postId || '').trim().slice(0, 40);
      const preferredTime = String(body.preferredTime || '').trim().slice(0, 80);

      const category = String(
        body.category || body.propertyType || body.propType ||
        (isCallback ? `📲 10초 콜백요청${propNo ? ` (#${propNo})` : ''}` : (isBriefing ? '🎯 브리핑 1순위 픽/상담' : '상가/사무실'))
      ).trim().slice(0, 120);
      const location = String(body.location || body.area || body.propTitle || body.address || '-').trim().slice(0, 200);
      const floor = String(body.floor || ((isBriefing || isCallback) ? '-' : '전체층')).trim().slice(0, 60);
      const pyeong = String(body.pyeong || '-').trim().slice(0, 60);
      const budget = String(body.budget || body.price || body.pickType || preferredTime || '-').trim().slice(0, 140);
      const notes = String(body.notes || body.memo || body.consultMemo || body.customerMemo || body.message || '').trim().slice(0, 2000);

      const leadObj = {
        id: Date.now(),
        type,
        status: 'new',
        name,
        phone,
        category,
        location,
        floor,
        pyeong,
        budget,
        notes,
        ...(propNo ? { propNo } : {}),
        ...(postId ? { postId } : {}),
        ...(preferredTime ? { preferredTime } : {}),
        date: new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })
      };

      const escEmail = (s) => String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

      const fetchWithTimeout = (url, init, ms = 6000) => {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), ms);
        return fetch(url, Object.assign({}, init, { signal: ctrl.signal })).finally(() => clearTimeout(tid));
      };

      // Send Email Notification (Resend primary; FormSubmit fallback only if Resend is unconfigured or fails) + Telegram
      let emailSent = false;
      try {
        const targetEmail = process.env.ADMIN_NOTIFY_EMAIL || 'cym10003@naver.com';
        const leadTypeStr = isCallback
          ? `📲 [10초 콜백 요청]${propNo ? ` 매물번호 #${propNo}` : ''}`
          : (isBriefing
            ? '🎯 [VIP 브리핑] 1순위 픽 & 조건협의 접수'
            : (leadObj.type === 'seller' ? '🏢 [건물주/임차인] 매물내놓기' : '🔍 [손님] 매물구함'));

        const emailSubject = isCallback
          ? `📲 [최가네 10초 콜백] ${propNo ? `#${propNo} ` : ''}${leadObj.phone} (${preferredTime || '빠른 연락 희망'})`
          : (isBriefing
            ? `🔥 [최가네 브리핑 픽] ${leadObj.name}님이 [${leadObj.budget || '1순위 픽'}] 요청을 남기셨습니다!`
            : `🔔 [최가네부동산] 새 ${leadObj.type === 'seller' ? '매물내놓기' : '매물구함'} 접수! (${leadObj.name || '고객'}님)`);

        const accentColor = isCallback ? '#059669' : (isBriefing ? '#d97706' : '#2563eb');
        const headingColor = isCallback ? '#047857' : (isBriefing ? '#b45309' : '#1e3a8a');

        const htmlBody = `
          <div style="font-family: 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
            <div style="text-align: center; padding-bottom: 16px; border-bottom: 2px solid ${accentColor};">
              <h2 style="color: ${headingColor}; margin: 0; font-size: 20px;">
                ${isCallback ? '📲 [최가네부동산] 매물 상세 10초 콜백 요청 접수' : (isBriefing ? '🎯 [최가네 VIP 브리핑] 실시간 1순위 픽 & 조건협의 접수' : '🔔 [최가네부동산] 실시간 매물 의뢰 접수')}
              </h2>
              <p style="color: #64748b; font-size: 13px; margin-top: 4px;">
                ${isCallback ? '고객님이 매물을 보시고 빠른 회신(전화/문자)을 요청하셨습니다!' : (isBriefing ? 'VIP 고객님이 전용 브리핑 보드를 확인하고 매물 선택 및 협의 사항을 남기셨습니다. 최우선 응대 바랍니다!' : '홈페이지를 통해 손님이 새로 접수한 매물 의뢰 내역입니다.')}
              </p>
            </div>
            
            <table style="width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 14px;">
              <tr style="background-color: #f8fafc;">
                <td style="padding: 12px; font-weight: bold; width: 32%; border-bottom: 1px solid #e2e8f0; color: #475569;">의뢰 구분</td>
                <td style="padding: 12px; font-weight: bold; color: ${isCallback ? '#059669' : (isBriefing ? '#d97706' : (leadObj.type === 'seller' ? '#7c3aed' : '#2563eb'))}; border-bottom: 1px solid #e2e8f0;">${escEmail(leadTypeStr)}</td>
              </tr>
              <tr>
                <td style="padding: 12px; font-weight: bold; border-bottom: 1px solid #e2e8f0; color: #475569;">성함 / 상호</td>
                <td style="padding: 12px; font-weight: bold; font-size: 16px; color: #0f172a; border-bottom: 1px solid #e2e8f0;">${escEmail(leadObj.name || '-')}</td>
              </tr>
              <tr style="background-color: #f8fafc;">
                <td style="padding: 12px; font-weight: bold; border-bottom: 1px solid #e2e8f0; color: #475569;">연락처</td>
                <td style="padding: 12px; font-weight: bold; font-size: 16px; border-bottom: 1px solid #e2e8f0;">
                  <a href="tel:${escEmail(leadObj.phone)}" style="color: #2563eb; text-decoration: none;">📞 ${escEmail(leadObj.phone || '-')}</a>
                </td>
              </tr>
              <tr>
                <td style="padding: 12px; font-weight: bold; border-bottom: 1px solid #e2e8f0; color: #475569;">${isCallback ? '관심 매물번호' : (isBriefing ? '의뢰 구분' : '매물종류 / 업종')}</td>
                <td style="padding: 12px; font-weight: bold; color: #0f172a; border-bottom: 1px solid #e2e8f0;">${escEmail(leadObj.category || '-')}</td>
              </tr>
              <tr style="background-color: #f8fafc;">
                <td style="padding: 12px; font-weight: bold; border-bottom: 1px solid #e2e8f0; color: #475569;">${(isBriefing || isCallback) ? '선택 매물' : '위치 / 층수 / 평수'}</td>
                <td style="padding: 12px; color: #0f172a; border-bottom: 1px solid #e2e8f0;">${escEmail(leadObj.location || '-')} ${leadObj.floor !== '-' ? `(${escEmail(leadObj.floor)}, ${escEmail(leadObj.pyeong)})` : ''}</td>
              </tr>
              <tr>
                <td style="padding: 12px; font-weight: bold; border-bottom: 1px solid #e2e8f0; color: #475569;">${isCallback ? '희망 연락 시간/방식' : (isBriefing ? '요청 구분' : '예산 / 조건 / 권리금')}</td>
                <td style="padding: 12px; font-weight: bold; color: #059669; border-bottom: 1px solid #e2e8f0;">${escEmail(leadObj.budget || '-')}</td>
              </tr>
              <tr style="background-color: #fffbeb;">
                <td style="padding: 12px; font-weight: bold; border-bottom: 1px solid #e2e8f0; color: #92400e;">고객 남기실 말씀 (상담 메모)</td>
                <td style="padding: 12px; color: #1e293b; border-bottom: 1px solid #e2e8f0; white-space: pre-wrap; font-weight: 500;">${escEmail(leadObj.notes || '남기신 말씀 없음')}</td>
              </tr>
              <tr>
                <td style="padding: 12px; font-weight: bold; color: #475569;">접수 일시</td>
                <td style="padding: 12px; color: #64748b; font-size: 13px;">${escEmail(leadObj.date || new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }))}</td>
              </tr>
            </table>

            <div style="margin-top: 24px; text-align: center;">
              <a href="https://www.choi114.com/admin.html" style="display: inline-block; background-color: #2563eb; color: #ffffff; padding: 12px 28px; border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 14px;">
                💻 관리자 대시보드 바로가기
              </a>
            </div>
          </div>
        `;

        // 1. Primary: Resend API (when configured)
        const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
        if (resendApiKey) {
          const rs = await fetchWithTimeout('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${resendApiKey}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              from: '최가네부동산 <onboarding@resend.dev>',
              to: [targetEmail],
              subject: emailSubject,
              html: htmlBody
            })
          }, 6000).catch(() => null);
          if (rs && rs.ok) emailSent = true;
        }

        // 2. Fallback: FormSubmit only when Resend did not send (prevents duplicate emails!)
        if (!emailSent) {
          const fsRes = await fetchWithTimeout(`https://formsubmit.co/ajax/${targetEmail}`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
              'User-Agent': 'choi114-lead-notifier/2.0',
              'Referer': 'https://www.choi114.com/'
            },
            body: JSON.stringify({
              "_subject": emailSubject,
              "의뢰구분": leadTypeStr,
              "성함_상호": leadObj.name || '-',
              "연락처": leadObj.phone || '-',
              "매물종류_업종": leadObj.category || '-',
              "선택매물_위치": `${leadObj.location || '-'} ${leadObj.floor !== '-' ? `(${leadObj.floor}, ${leadObj.pyeong})` : ''}`,
              "요청구분_예산": leadObj.budget || '-',
              "상담요청메모": leadObj.notes || '-',
              "접수일시": leadObj.date || new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }),
              "_template": "table",
              "_captcha": "false"
            })
          }, 6000).catch(() => null);
          if (fsRes && fsRes.ok) emailSent = true;
        }

        // 3. Telegram Notification (if configured)
        const text = isCallback
          ? `📲 [최가네부동산] 10초 콜백 요청 접수!\n\n` +
            `• 매물번호: ${propNo ? `#${propNo}` : '-'}\n` +
            `• 관심매물: ${leadObj.location}\n` +
            `• 연락처: ${leadObj.phone}\n` +
            `• 희망시간/방식: ${leadObj.budget}\n` +
            `• 메모: ${leadObj.notes || '-'}\n` +
            (postId ? `🔗 매물보기: https://www.choi114.com/news-detail?id=${encodeURIComponent(postId)}\n` : '') +
            `📞 바로 전화걸기: ${leadObj.phone}\n` +
            `🌐 대시보드: https://www.choi114.com/admin.html`
          : (isBriefing
            ? `🔥 [최가네부동산] VIP 브리핑 1순위 픽 접수!\n\n` +
              `• 고객명: ${leadObj.name}\n` +
              `• 연락처: ${leadObj.phone}\n` +
              `• 요청구분: ${leadObj.budget}\n` +
              `• 선택매물: ${leadObj.location}\n` +
              `• 남기실 말씀:\n${leadObj.notes || '-'}\n\n` +
              `📞 바로 전화걸기: ${leadObj.phone}\n` +
              `🌐 관리자 대시보드: https://www.choi114.com/admin.html`
            : `🔔 [최가네부동산] 실시간 매물 의뢰 접수!\n\n` +
              `• 구분: ${leadTypeStr}\n` +
              `• 성함/상호: ${leadObj.name}\n` +
              `• 연락처: ${leadObj.phone}\n` +
              `• 매물종류/업종: ${leadObj.category}\n` +
              `• 위치/소재지: ${leadObj.location}\n` +
              `• 층수: ${leadObj.floor || '전체층'}\n` +
              `• 평수: ${leadObj.pyeong}\n` +
              `• 조건/권리금: ${leadObj.budget}\n` +
              `• 요청사항: ${leadObj.notes || '-'}\n\n` +
              `📞 바로 전화걸기: ${leadObj.phone}\n` +
              `🌐 대시보드: https://www.choi114.com/admin.html`);

        const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
        const chatId = (process.env.TELEGRAM_CHAT_ID || '8970218844').trim();

        if (botToken && chatId) {
          await fetchWithTimeout(`https://api.telegram.org/bot${botToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text })
          }, 5000).catch(() => {});
        }
      } catch(e) {}

      // Persist lead to GitHub data/leads.json with 409 SHA conflict retry
      let savedToGithub = false;
      if (token) {
        const writeUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
        const headers = {
          'Accept': 'application/vnd.github.v3+json',
          'Authorization': `Bearer ${token}`
        };

        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            let sha = null;
            let leadsList = [];

            for (const rName of [repo, legacyRepo]) {
              const readUrl = `https://api.github.com/repos/${owner}/${rName}/contents/${path}?t=${Date.now()}`;
              const getRes = await fetchWithTimeout(readUrl, { headers }, 6000);
              if (getRes.ok) {
                const data = await getRes.json();
                if (rName === repo) sha = data.sha;
                try {
                  const contentStr = Buffer.from(data.content, 'base64').toString('utf8');
                  const parsed = JSON.parse(contentStr);
                  if (Array.isArray(parsed)) {
                    leadsList = parsed;
                    break;
                  }
                } catch(e) {}
              }
            }

            if (!Array.isArray(leadsList)) leadsList = [];
            if (!leadsList.some(l => String(l.id) === String(leadObj.id))) {
              leadsList.unshift(leadObj);
            }

            const jsonStr = JSON.stringify(leadsList, null, 2);
            const contentBase64 = Buffer.from(jsonStr, 'utf8').toString('base64');

            const putBody = {
              message: `feat: new customer lead submission by ${leadObj.name} [skip ci] [skip vercel]`,
              content: contentBase64
            };
            if (sha) putBody.sha = sha;

            const putRes = await fetchWithTimeout(writeUrl, {
              method: 'PUT',
              headers: { ...headers, 'Content-Type': 'application/json' },
              body: JSON.stringify(putBody)
            }, 7000);
            if (putRes.ok) {
              savedToGithub = true;
              break;
            }
            if ((putRes.status === 409 || putRes.status === 422) && attempt < 3) {
              await new Promise(r => setTimeout(r, 250 * attempt));
              continue;
            }
            break;
          } catch(e) {
            console.error("GitHub leads save error:", e);
            if (attempt < 3) await new Promise(r => setTimeout(r, 250 * attempt));
          }
        }
      }

      if (!savedToGithub && !emailSent) {
        return res.status(502).json({ success: false, error: '접수 서버와 연결이 지연되고 있습니다. 잠시 후 다시 시도하거나 010-3548-4000으로 바로 연락해 주세요.' });
      }
      return res.status(200).json({ success: true, savedToGithub, emailSent, lead: leadObj });
    } catch(e) {
      return res.status(500).json({ error: e.message });
    }
  }

  // PATCH: Admin-only — sync lead status ('new' | 'progress' | 'done') & adminMemo across PC and mobile
  if (req.method === 'PATCH') {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: '관리자 인증이 필요합니다.' });
    }
    try {
      let body = req.body || {};
      if (typeof body === 'string') {
        try { body = JSON.parse(body); } catch (_) { body = {}; }
      }
      const id = body.id ?? req.query?.id;
      const allowedStatuses = new Set(['new', 'progress', 'done']);
      const status = body.status !== undefined ? String(body.status) : undefined;
      const adminMemo = body.adminMemo !== undefined ? String(body.adminMemo).slice(0, 1000) : undefined;

      if (!id) return res.status(400).json({ error: 'Lead id is required' });
      if (status !== undefined && !allowedStatuses.has(status)) {
        return res.status(400).json({ error: 'Invalid status' });
      }
      if (!token) return res.status(401).json({ error: 'Token missing' });

      const writeUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
      const headers = {
        'Accept': 'application/vnd.github.v3+json',
        'Authorization': `Bearer ${token}`
      };

      let lastErr = 'Failed to update lead status';
      for (let attempt = 1; attempt <= 3; attempt++) {
        let sha = null;
        let leadsList = null;
        for (const rName of [repo, legacyRepo]) {
          const readUrl = `https://api.github.com/repos/${owner}/${rName}/contents/${path}?t=${Date.now()}`;
          const getRes = await fetch(readUrl, { headers });
          if (getRes.ok) {
            const data = await getRes.json();
            if (rName === repo) sha = data.sha;
            try {
              leadsList = JSON.parse(Buffer.from(data.content, 'base64').toString('utf8')) || [];
              break;
            } catch(e) {}
          }
        }
        if (!Array.isArray(leadsList)) return res.status(404).json({ error: 'File not found' });

        const idx = leadsList.findIndex(l => String(l.id) === String(id));
        if (idx === -1) return res.status(404).json({ error: 'Lead not found' });

        if (status !== undefined) leadsList[idx].status = status;
        if (adminMemo !== undefined) leadsList[idx].adminMemo = adminMemo;
        leadsList[idx].statusUpdatedAt = Date.now();

        const putBody = {
          message: `feat: update lead ${id} status=${leadsList[idx].status || 'new'} [skip ci] [skip vercel]`,
          content: Buffer.from(JSON.stringify(leadsList, null, 2), 'utf8').toString('base64')
        };
        if (sha) putBody.sha = sha;

        const putRes = await fetch(writeUrl, {
          method: 'PUT',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify(putBody)
        });

        if (putRes.ok) {
          return res.status(200).json({ success: true, lead: leadsList[idx] });
        }
        const errData = await putRes.json().catch(() => ({}));
        lastErr = errData.message || `GitHub status ${putRes.status}`;
        if ((putRes.status === 409 || putRes.status === 422) && attempt < 3) {
          await new Promise(r => setTimeout(r, 250 * attempt));
          continue;
        }
        break;
      }
      return res.status(500).json({ error: lastErr });
    } catch (e) {
      return res.status(500).json({ error: e.message });
    }
  }

  // DELETE: Admin-only — remove lead(s) with 409 SHA conflict retry
  if (req.method === 'DELETE') {
    if (!isAuthorizedAdmin(req)) {
      return res.status(401).json({ error: '관리자 인증이 필요합니다.' });
    }
    try {
      const id = req.query?.id ?? req.body?.id;
      if (!token) return res.status(401).json({ error: 'Token missing' });

      const writeUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
      const headers = {
        'Accept': 'application/vnd.github.v3+json',
        'Authorization': `Bearer ${token}`
      };

      let lastErr = 'Failed to update GitHub';
      for (let attempt = 1; attempt <= 3; attempt++) {
        let sha = null;
        let leadsList = null;
        for (const rName of [repo, legacyRepo]) {
          const readUrl = `https://api.github.com/repos/${owner}/${rName}/contents/${path}?t=${Date.now()}`;
          const getRes = await fetch(readUrl, { headers });
          if (getRes.ok) {
            const data = await getRes.json();
            if (rName === repo) sha = data.sha;
            const contentStr = Buffer.from(data.content, 'base64').toString('utf8');
            try {
              leadsList = JSON.parse(contentStr) || [];
              break;
            } catch(e) {}
          }
        }
        if (!Array.isArray(leadsList)) return res.status(404).json({ error: 'File not found' });

        if (id) {
          leadsList = leadsList.filter(l => String(l.id) !== String(id));
        } else {
          leadsList = [];
        }

        const jsonStr = JSON.stringify(leadsList, null, 2);
        const contentBase64 = Buffer.from(jsonStr, 'utf8').toString('base64');

        const putBody = {
          message: id ? `feat: delete lead ${id} [skip ci] [skip vercel]` : 'feat: clear all leads [skip ci] [skip vercel]',
          content: contentBase64
        };
        if (sha) putBody.sha = sha;

        const delRes = await fetch(writeUrl, {
          method: 'PUT',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify(putBody)
        });

        if (delRes.ok) {
          return res.status(200).json({ success: true, leads: leadsList });
        }
        const errData = await delRes.json().catch(() => ({}));
        lastErr = errData.message || `GitHub status ${delRes.status}`;
        if ((delRes.status === 409 || delRes.status === 422) && attempt < 3) {
          await new Promise(r => setTimeout(r, 250 * attempt));
          continue;
        }
        break;
      }
      return res.status(500).json({ error: lastErr });
    } catch(e) {
      return res.status(500).json({ error: e.message });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
