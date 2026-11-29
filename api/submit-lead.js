export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const owner = 'cym10003-cyber';
  const repo = 'landing-page-assets';
  const legacyRepo = 'landing-page';
  const path = 'data/leads.json';
  const token = (process.env.GITHUB_TOKEN || '').trim();

  // GET: Fetch all leads from GitHub REST API (data repo first, legacy fallback)
  if (req.method === 'GET') {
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

  // POST: Submit a new lead
  if (req.method === 'POST') {
    try {
      const body = req.body || {};
      const rawType = body.type || 'buyer';
      const name = String(body.name || body.customerName || '고객').trim();
      const phone = String(body.phone || body.customerPhone || '연락처 미기재').trim();
      if (!name) {
        return res.status(400).json({ error: 'Name is required' });
      }

      const isBriefing = rawType === 'briefing' || 
        (body.category && body.category.includes('브리핑')) || 
        (body.propertyType && body.propertyType.includes('브리핑')) || 
        (name && name.includes('브리핑'));

      const type = isBriefing ? 'briefing' : rawType;
      const category = String(body.category || body.propertyType || body.propType || (isBriefing ? '🎯 브리핑 1순위 픽/상담' : '상가/사무실')).trim();
      const location = String(body.location || body.area || body.propTitle || body.address || '-').trim();
      const floor = String(body.floor || (isBriefing ? '-' : '전체층')).trim();
      const pyeong = String(body.pyeong || '-').trim();
      const budget = String(body.budget || body.price || body.pickType || '-').trim();
      const notes = String(body.notes || body.memo || body.consultMemo || body.customerMemo || body.message || '').trim();

      const leadObj = {
        id: Date.now(),
        type,
        name,
        phone,
        category,
        location,
        floor,
        pyeong,
        budget,
        notes,
        date: new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })
      };

      const escEmail = (s) => String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

      // Send Email Notification to cym10003@naver.com & Telegram Notification
      try {
        const targetEmail = process.env.ADMIN_NOTIFY_EMAIL || 'cym10003@naver.com';
        const leadTypeStr = isBriefing 
          ? '🎯 [VIP 브리핑] 1순위 픽 & 조건협의 접수' 
          : (leadObj.type === 'seller' ? '🏢 [건물주/임차인] 매물내놓기' : '🔍 [손님] 매물구함');
        
        const emailSubject = isBriefing
          ? `🔥 [최가네 브리핑 픽] ${leadObj.name}님이 [${leadObj.budget || '1순위 픽'}] 요청을 남기셨습니다!`
          : `🔔 [최가네부동산] 새 ${leadObj.type === 'seller' ? '매물내놓기' : '매물구함'} 접수! (${leadObj.name || '고객'}님)`;
        
        const htmlBody = `
          <div style="font-family: 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
            <div style="text-align: center; padding-bottom: 16px; border-bottom: 2px solid ${isBriefing ? '#d97706' : '#2563eb'};">
              <h2 style="color: ${isBriefing ? '#b45309' : '#1e3a8a'}; margin: 0; font-size: 20px;">
                ${isBriefing ? '🎯 [최가네 VIP 브리핑] 실시간 1순위 픽 & 조건협의 접수' : '🔔 [최가네부동산] 실시간 매물 의뢰 접수'}
              </h2>
              <p style="color: #64748b; font-size: 13px; margin-top: 4px;">
                ${isBriefing ? 'VIP 고객님이 전용 브리핑 보드를 확인하고 매물 선택 및 협의 사항을 남기셨습니다. 최우선 응대 바랍니다!' : '홈페이지를 통해 손님이 새로 접수한 매물 의뢰 내역입니다.'}
              </p>
            </div>
            
            <table style="width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 14px;">
              <tr style="background-color: #f8fafc;">
                <td style="padding: 12px; font-weight: bold; width: 32%; border-bottom: 1px solid #e2e8f0; color: #475569;">의뢰 구분</td>
                <td style="padding: 12px; font-weight: bold; color: ${isBriefing ? '#d97706' : (leadObj.type === 'seller' ? '#7c3aed' : '#2563eb')}; border-bottom: 1px solid #e2e8f0;">${escEmail(leadTypeStr)}</td>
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
                <td style="padding: 12px; font-weight: bold; border-bottom: 1px solid #e2e8f0; color: #475569;">${isBriefing ? '의뢰 구분' : '매물종류 / 업종'}</td>
                <td style="padding: 12px; font-weight: bold; color: #0f172a; border-bottom: 1px solid #e2e8f0;">${escEmail(leadObj.category || '-')}</td>
              </tr>
              <tr style="background-color: #f8fafc;">
                <td style="padding: 12px; font-weight: bold; border-bottom: 1px solid #e2e8f0; color: #475569;">${isBriefing ? '선택 매물' : '위치 / 층수 / 평수'}</td>
                <td style="padding: 12px; color: #0f172a; border-bottom: 1px solid #e2e8f0;">${escEmail(leadObj.location || '-')} ${leadObj.floor !== '-' ? `(${escEmail(leadObj.floor)}, ${escEmail(leadObj.pyeong)})` : ''}</td>
              </tr>
              <tr>
                <td style="padding: 12px; font-weight: bold; border-bottom: 1px solid #e2e8f0; color: #475569;">${isBriefing ? '요청 구분' : '예산 / 조건 / 권리금'}</td>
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

        // Send via FormSubmit directly to cym10003@naver.com
        await fetch(`https://formsubmit.co/ajax/${targetEmail}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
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
        }).catch(() => {});

        // Send via Resend API if key is present
        const resendApiKey = process.env.RESEND_API_KEY;
        if (resendApiKey) {
          await fetch('https://api.resend.com/emails', {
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
          }).catch(() => {});
        }

        // Also Telegram Notification (if token is available)
        const text = isBriefing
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
            `🌐 대시보드: https://www.choi114.com/admin.html`;

        const botToken = process.env.TELEGRAM_BOT_TOKEN;
        const chatId = process.env.TELEGRAM_CHAT_ID || '8970218844';

        if (botToken && chatId) {
          await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text })
          }).catch(() => {});
        }
      } catch(e) {}

      // Persist lead to GitHub data/leads.json with 409 SHA conflict retry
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
              const getRes = await fetch(readUrl, { headers });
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

            const putRes = await fetch(writeUrl, {
              method: 'PUT',
              headers: { ...headers, 'Content-Type': 'application/json' },
              body: JSON.stringify(putBody)
            });
            if (putRes.ok) break;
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

      return res.status(200).json({ success: true, lead: leadObj });
    } catch(e) {
      return res.status(500).json({ error: e.message });
    }
  }

  // DELETE: Remove lead(s) with 409 SHA conflict retry
  if (req.method === 'DELETE') {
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
