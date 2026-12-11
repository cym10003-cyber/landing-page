#!/usr/bin/env node
/**
 * 최가네부동산 (choi114.com) 주간 소방·다중이용업 법령 개정 자동 감시봇
 * - 국가법령정보센터 공식 MCP(https://www.law.go.kr/lawmcp)에 5대 핵심 소방 법령을 실시간 조회
 * - data/fire-law-snapshot.json 기준선(시행일자·공포번호·MST·시행예정)과 정밀 대조
 * - 개정 또는 신규 시행예정(또는 시행 D-14 이내 임박) 감지 시:
 *   1) 상세 변경 조문·제개정이유 Markdown 리포트 생성 (/tmp/fire-law-watch.md)
 *   2) GitHub Issue 자동 발행 (fire-law-watch 라벨)
 *   3) 대표님 이메일(ADMIN_NOTIFY_EMAIL) Resend 자동 발송 (AI/유료 과금 0원)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SNAPSHOT_PATH = path.resolve(__dirname, '../data/fire-law-snapshot.json');
const REPORT_PATH = process.env.REPORT_PATH || '/tmp/fire-law-watch.md';
const TARGET_EMAIL = (process.env.ADMIN_NOTIFY_EMAIL || 'cym10003@naver.com').trim();
const SKIP_EMAIL = process.argv.includes('--no-email') || process.env.SKIP_EMAIL === 'true';
const FORCE_NOTIFY = process.argv.includes('--force-notify') || process.env.FORCE_NOTIFY === 'true';
const LAW_MCP_URL = 'https://www.law.go.kr/lawmcp';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function getKstNow() {
  const d = new Date(Date.now() + KST_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return {
    ymd: `${y}-${m}-${day}`,
    ymdCompact: `${y}${m}${day}`,
    datetime: `${y}-${m}-${day} ${hh}:${mm} KST`,
    utcDayStart: Date.UTC(y, Number(m) - 1, Number(day))
  };
}

function fmtYmd(raw) {
  const s = String(raw || '').replace(/[^0-9]/g, '');
  if (s.length === 8) return `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}`;
  return String(raw || '-');
}

function diffDaysFromToday(ymdCompact, kstNow) {
  const s = String(ymdCompact || '').replace(/[^0-9]/g, '');
  if (s.length !== 8) return null;
  const target = Date.UTC(Number(s.slice(0, 4)), Number(s.slice(4, 6)) - 1, Number(s.slice(6, 8)));
  return Math.round((target - kstNow.utcDayStart) / DAY_MS);
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function callLawMcp(tool, args, timeoutMs = 15000) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(LAW_MCP_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json, text/event-stream',
          'User-Agent': 'choi114-fire-law-watch/1.0'
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now() + Math.floor(Math.random() * 1000),
          method: 'tools/call',
          params: { name: tool, arguments: args }
        }),
        signal: controller.signal
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const contentType = String(res.headers.get('content-type') || '').toLowerCase();
      let rpc = null;
      if (contentType.includes('text/event-stream')) {
        const sseText = await res.text();
        const dataLines = sseText
          .split(/\r?\n/)
          .filter(line => line.startsWith('data:'))
          .map(line => line.slice(5).trim())
          .filter(line => line && line !== '[DONE]');
        for (let i = dataLines.length - 1; i >= 0; i--) {
          try {
            const cand = JSON.parse(dataLines[i]);
            if (cand && (cand.result || cand.error)) {
              rpc = cand;
              break;
            }
          } catch (_) {}
        }
        if (!rpc) throw new Error('SSE 응답 파싱 실패');
      } else {
        rpc = await res.json();
      }

      if (rpc.error) throw new Error(rpc.error.message || 'MCP 오류');
      const content = rpc.result && Array.isArray(rpc.result.content) ? rpc.result.content : [];
      const textItem = content.find(c => c && c.type === 'text') || content[0];
      const rawText = (textItem && textItem.text) || '';
      let parsed = null;
      try {
        parsed = JSON.parse(rawText);
      } catch (_) {
        parsed = { rawText };
      }
      return { ok: !(rpc.result && rpc.result.isError), data: parsed };
    } catch (err) {
      lastErr = err;
      if (attempt === 1) await new Promise(r => setTimeout(r, 1200));
    } finally {
      clearTimeout(tid);
    }
  }
  throw lastErr || new Error('국가법령정보센터 호출 실패');
}

function normalizeUpcomingList(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .map(u => ({
      effectiveDate: String(u['시행일자'] || u.effectiveDate || '').replace(/[^0-9]/g, ''),
      promulgationNo: String(u['공포번호'] || u.promulgationNo || '').trim(),
      mst: String(u.mst || u['법령일련번호'] || '').trim()
    }))
    .filter(u => u.effectiveDate)
    .sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate) || a.promulgationNo.localeCompare(b.promulgationNo));
}

async function sendEmailReport({ subject, htmlBody }) {
  if (SKIP_EMAIL) {
    return { ok: true, channel: 'skipped (--no-email)' };
  }
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL || '최가네부동산 법령감시 <onboarding@resend.dev>',
          to: [TARGET_EMAIL],
          subject,
          html: htmlBody
        })
      });
      if (res.ok) return { ok: true, channel: 'Resend' };
      const errTxt = (await res.text().catch(() => '')).replace(/<[^>]+>/g, '').slice(0, 120);
      return { ok: false, channel: 'Resend', detail: `HTTP ${res.status} ${errTxt}` };
    } catch (e) {
      return { ok: false, channel: 'Resend', detail: e.message };
    }
  }
  return { ok: true, channel: 'github-issue' };
}

async function main() {
  const kst = getKstNow();
  const snapshot = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf8'));
  const laws = Array.isArray(snapshot.laws) ? snapshot.laws : [];

  const results = [];
  for (const base of laws) {
    try {
      const infoRes = await callLawMcp('get_law_info', { law_name: base.lawName });
      const d = infoRes.data || {};
      const cur = d['현행_시행본'] || d['현행'] || {};
      const liveEffective = String(cur['시행일자'] || d['시행일자'] || '').replace(/[^0-9]/g, '');
      const livePromDate = String(cur['공포일자'] || d['공포일자'] || '').replace(/[^0-9]/g, '');
      const livePromNo = String(cur['공포번호'] || d['공포번호'] || '').trim();
      const liveMst = String(cur.mst || d.mst || '').trim();
      const liveUpcoming = normalizeUpcomingList(d['시행예정'] || []);
      const baseUpcoming = normalizeUpcomingList(base.upcoming || []);

      const changes = [];
      if (liveEffective && liveEffective !== base.effectiveDate) {
        changes.push(`현행 시행일자 변경: ${fmtYmd(base.effectiveDate)} → **${fmtYmd(liveEffective)}**`);
      }
      if (livePromNo && livePromNo !== base.promulgationNo) {
        changes.push(`현행 공포번호 변경: 제${base.promulgationNo}호 → **제${livePromNo}호**`);
      }
      if (liveMst && liveMst !== base.mst) {
        changes.push(`법령 MST 버전 변경: ${base.mst} → **${liveMst}**`);
      }

      const baseUpKeys = new Set(baseUpcoming.map(u => `${u.effectiveDate}|${u.promulgationNo}`));
      const liveUpKeys = new Set(liveUpcoming.map(u => `${u.effectiveDate}|${u.promulgationNo}`));
      for (const u of liveUpcoming) {
        const k = `${u.effectiveDate}|${u.promulgationNo}`;
        if (!baseUpKeys.has(k)) {
          changes.push(`신규 시행예정 감지: **${fmtYmd(u.effectiveDate)}** (공포 제${u.promulgationNo}호)`);
        }
      }
      for (const u of baseUpcoming) {
        const k = `${u.effectiveDate}|${u.promulgationNo}`;
        if (!liveUpKeys.has(k) && (!liveEffective || u.effectiveDate > liveEffective)) {
          changes.push(`기존 시행예정 변동/철회: ${fmtYmd(u.effectiveDate)} (공포 제${u.promulgationNo}호)`);
        }
      }

      // Check if any brokerage-relevant upcoming date is within D-14 (imminent enforcement alert)
      const imminentUpcoming = [];
      for (const u of liveUpcoming) {
        const matchedBase = (base.upcoming || []).find(
          bu => bu.effectiveDate === u.effectiveDate && bu.promulgationNo === u.promulgationNo
        );
        if (matchedBase && matchedBase.brokerImpact === false) continue;
        const dday = diffDaysFromToday(u.effectiveDate, kst);
        if (dday !== null && dday >= 0 && dday <= 14) {
          imminentUpcoming.push({ ...u, dday });
        }
      }

      // Fetch upcoming detail / reason if changed or upcoming exists
      let upcomingDetail = null;
      if (changes.length > 0 || liveUpcoming.length > 0) {
        try {
          const upRes = await callLawMcp('get_upcoming_changes', { law_name: base.lawName });
          upcomingDetail = upRes.data || null;
        } catch (_) {}
      }

      results.push({
        base,
        ok: true,
        liveEffective,
        livePromDate,
        livePromNo,
        liveMst,
        liveUpcoming,
        changes,
        imminentUpcoming,
        upcomingDetail
      });
    } catch (err) {
      results.push({
        base,
        ok: false,
        error: err.message,
        changes: [],
        imminentUpcoming: []
      });
    }
  }

  const changedItems = results.filter(r => r.ok && r.changes.length > 0);
  const imminentItems = results.filter(r => r.ok && r.imminentUpcoming.length > 0);
  const failedItems = results.filter(r => !r.ok);
  const hasChange = changedItems.length > 0;
  const hasImminent = imminentItems.length > 0;
  const shouldNotify = hasChange || hasImminent || FORCE_NOTIFY;

  const subject = hasChange
    ? `[최가네 소방법령 개정 감지] ${changedItems.length}개 법령 변동 (${kst.ymd})`
    : hasImminent
      ? `[최가네 소방법령 시행 임박] ${imminentItems.length}개 법령 D-14 이내 (${kst.ymd})`
      : `[최가네 소방법령 주간 점검] 5대 법령 최신 기준 일치 (${kst.ymd})`;

  let emailRes = { ok: true, channel: 'not-needed (no changes)' };
  if (shouldNotify) {
    const htmlRows = results.map(r => {
      const statusTxt = !r.ok
        ? `⚠️ 조회 오류 (${r.error})`
        : r.changes.length > 0
          ? `🚨 변동 감지 (${r.changes.length}건)`
          : r.imminentUpcoming.length > 0
            ? `⏰ 시행 임박 (D-${r.imminentUpcoming[0].dday})`
            : '✅ 최신 일치';
      const detailTxt = !r.ok
        ? r.error
        : r.changes.length > 0
          ? r.changes.map(c => c.replace(/\*\*/g, '')).join(' / ')
          : `현행 시행 ${fmtYmd(r.liveEffective)} (제${r.livePromNo}호)`;
      return `<tr>
        <td style="padding:8px;border:1px solid #e2e8f0;font-weight:700">${escapeHtml(r.base.lawName)}</td>
        <td style="padding:8px;border:1px solid #e2e8f0;text-align:center">${escapeHtml(statusTxt)}</td>
        <td style="padding:8px;border:1px solid #e2e8f0">${escapeHtml(detailTxt)}</td>
      </tr>`;
    }).join('');

    const htmlBody = `
      <div style="font-family:Pretendard,-apple-system,sans-serif;max-width:680px;margin:0 auto;color:#0f172a">
        <div style="background:${hasChange ? '#b91c1c' : '#0B2545'};color:#fff;padding:18px 22px;border-radius:12px 12px 0 0">
          <div style="font-size:12px;opacity:.85">최가네부동산 소방·다중이용업 법령 자동 감시봇 (0원)</div>
          <h2 style="margin:4px 0 0;font-size:18px">${escapeHtml(subject)}</h2>
        </div>
        <div style="border:1px solid #e2e8f0;border-top:none;padding:18px 22px;border-radius:0 0 12px 12px;background:#fff">
          <p style="font-size:13px;line-height:1.6;margin-top:0">
            국가법령정보센터(law.go.kr) 실시간 조회 결과입니다. 개정 법령이 감지된 경우 <b>fire-safety-checker.js</b> 판정 기준과 <b>data/fire-law-snapshot.json</b> 기준선을 업데이트해 주세요.
          </p>
          <table style="width:100%;border-collapse:collapse;font-size:12.5px">
            <thead>
              <tr style="background:#f8fafc">
                <th style="padding:8px;border:1px solid #e2e8f0;text-align:left">법령명</th>
                <th style="padding:8px;border:1px solid #e2e8f0">상태</th>
                <th style="padding:8px;border:1px solid #e2e8f0;text-align:left">세부 내용</th>
              </tr>
            </thead>
            <tbody>${htmlRows}</tbody>
          </table>
          <p style="font-size:12px;color:#475569;margin-top:14px">
            점검 시각: ${escapeHtml(kst.datetime)} | 관리자 확인: <a href="https://www.choi114.com/admin.html">choi114.com/admin.html</a>
          </p>
        </div>
      </div>
    `;
    emailRes = await sendEmailReport({ subject, htmlBody });
  }

  const mdLines = [
    `## 🔥 최가네부동산 소방 · 다중이용업 5대 법령 개정 감시 리포트`,
    '',
    `- **점검 일시**: ${kst.datetime}`,
    `- **기준선 버전**: \`data/fire-law-snapshot.json\` (기준일 ${snapshot.baselineCheckedAt})`,
    `- **종합 판정**: ${hasChange ? `🚨 **${changedItems.length}개 법령 개정/변동 감지 — 코드 업데이트 검토 필요**` : hasImminent ? `⏰ **시행 임박 법령 ${imminentItems.length}건 (D-14 이내)**` : '✅ **5대 소방 법령 모두 현행 기준선과 100% 일치**'}`,
    `- **이메일 알림**: ${emailRes.ok ? emailRes.channel : `실패 (${emailRes.detail})`}`,
    ...(failedItems.length > 0 ? [`- **조회 오류**: ⚠️ ${failedItems.length}건 (${failedItems.map(f => f.base.lawName).join(', ')})`] : []),
    '',
    '### 📋 5대 핵심 소방 법령 실시간 대조 결과',
    '| 법령명 | 기준선 시행일(공포번호) | 실시간 시행일(공포번호) | 시행예정 | 상태 |',
    '| :--- | :---: | :---: | :---: | :---: |',
    ...results.map(r => {
      const baseCol = `${fmtYmd(r.base.effectiveDate)} (제${r.base.promulgationNo}호)`;
      if (!r.ok) {
        return `| ${r.base.lawName} | ${baseCol} | 조회 실패 | - | ⚠️ ${r.error} |`;
      }
      const liveCol = `${fmtYmd(r.liveEffective)} (제${r.livePromNo}호)`;
      const upCol = r.liveUpcoming.length > 0
        ? r.liveUpcoming.map(u => {
            const dday = diffDaysFromToday(u.effectiveDate, kst);
            return `${fmtYmd(u.effectiveDate)}${dday !== null ? ` (D-${dday})` : ''}`;
          }).join(', ')
        : '없음';
      const st = r.changes.length > 0
        ? '🚨 **변동 감지**'
        : r.imminentUpcoming.length > 0
          ? '⏰ **시행 임박**'
          : '✅ 일치';
      return `| ${r.base.lawName} | ${baseCol} | ${liveCol} | ${upCol} | ${st} |`;
    }),
    ''
  ];

  if (hasChange) {
    mdLines.push('### 🚨 감지된 법령 개정 · 변동 내역');
    for (const r of changedItems) {
      mdLines.push(`#### ${r.base.lawName}`);
      mdLines.push(`- **감시 대상 실무 기준**: ${r.base.watchScope}`);
      for (const c of r.changes) mdLines.push(`- ${c}`);
      const upList = r.upcomingDetail && Array.isArray(r.upcomingDetail['시행예정']) ? r.upcomingDetail['시행예정'] : [];
      if (upList.length > 0) {
        const first = upList[0];
        if (first['제개정이유']) {
          mdLines.push(`- **제개정이유 요약**: ${String(first['제개정이유']).replace(/\s+/g, ' ').slice(0, 320)}`);
        }
      }
      mdLines.push('');
    }
    mdLines.push('> 🛠️ **후속 조치**: `fire-safety-checker.js` 판정 기준 반영 여부 확인 후 `data/fire-law-snapshot.json` 기준선을 최신 버전으로 갱신하세요.');
    mdLines.push('');
  }

  // Known upcoming enforcement tracker
  const allUpcoming = results.flatMap(r =>
    (r.ok ? r.liveUpcoming : []).map(u => {
      const matchedBase = (r.base.upcoming || []).find(bu => bu.effectiveDate === u.effectiveDate && bu.promulgationNo === u.promulgationNo);
      return {
        lawName: r.base.lawName,
        effectiveDate: u.effectiveDate,
        promulgationNo: u.promulgationNo,
        dday: diffDaysFromToday(u.effectiveDate, kst),
        note: matchedBase ? matchedBase.note : '국가법령정보센터 신규 시행예정 (조문 확인 필요)'
      };
    })
  );
  if (allUpcoming.length > 0) {
    mdLines.push('### 🗓️ 추적 중인 시행예정 법령 목록');
    for (const u of allUpcoming) {
      mdLines.push(`- **${fmtYmd(u.effectiveDate)}** (D-${u.dday ?? '?'}) · **${u.lawName}** (공포 제${u.promulgationNo}호): ${u.note}`);
    }
    mdLines.push('');
  }

  mdLines.push('---');
  mdLines.push('> 💡 매주 월요일 07:47(KST) 국가법령정보센터(`law.go.kr/lawmcp`)에서 AI 과금 **0원**으로 자동 감시합니다. 관리자 페이지 `🔥 소방·완비증명` 탭에서도 언제든 실시간 조회가 가능합니다.');

  const report = mdLines.join('\n');
  fs.writeFileSync(REPORT_PATH, report, 'utf8');
  console.log(report);

  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + '\n');
  }
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `changed=${hasChange}\nimminent=${hasImminent}\nshould_notify=${shouldNotify}\ntitle=${subject}\ndate=${kst.ymd}\nfailed=${failedItems.length}\n`
    );
  }
}

main().catch(err => {
  console.error('Fire law watch failed:', err);
  process.exitCode = 1;
});
