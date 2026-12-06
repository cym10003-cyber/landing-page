#!/usr/bin/env node
/**
 * 최가네부동산 (choi114.com) 매일 아침 08:30(KST) 자동 리포트
 * - 어제/최근 24시간 브리핑 열람 · 체류시간 · PDF/전화/지도/찜 · 1순위 픽 반응
 * - 미열람 브리핑 팔로업 리스트 (경과 일수 표시)
 * - 어제 신규 손님 의뢰(리드) 및 미처리(new) 누적 요약
 * - 어제 홈페이지 방문·문의 클릭·인기 검색어 요약
 * - 대표님 이메일(cym10003@naver.com) 자동 발송 + GitHub Issue(개인정보 마스킹) 기록
 */

import fs from 'node:fs';

const REPORT_PATH = process.env.REPORT_PATH || '/tmp/daily-briefing-report.md';
const TARGET_EMAIL = (process.env.ADMIN_NOTIFY_EMAIL || 'cym10003@naver.com').trim();
const SKIP_EMAIL = process.argv.includes('--no-email') || process.env.SKIP_EMAIL === 'true';
const ASSETS_RAW = 'https://raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main/data';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function getKstParts(ts = Date.now()) {
  const d = new Date(ts + KST_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
  const dow = weekdays[d.getUTCDay()];
  return {
    ymd: `${y}-${m}-${day}`,
    label: `${y}-${m}-${day} (${dow})`,
    datetime: `${y}-${m}-${day} ${hh}:${mm} KST`,
    startOfDayUtcMs: Date.UTC(y, d.getUTCMonth(), d.getUTCDate()) - KST_OFFSET_MS
  };
}

function parseKoreanDateMs(str, fallbackTs = 0) {
  if (typeof str === 'number' && Number.isFinite(str) && str > 1e11) return str;
  const s = String(str || '').trim();
  const m = s.match(/(\d{4})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]) - 1;
    const d = Number(m[3]);
    let hour = 12;
    let min = 0;
    const tm = s.match(/(오전|오후)?\s*(\d{1,2}):(\d{2})/);
    if (tm) {
      hour = Number(tm[2]);
      min = Number(tm[3]);
      if (tm[1] === '오후' && hour < 12) hour += 12;
      if (tm[1] === '오전' && hour === 12) hour = 0;
    }
    return Date.UTC(y, mo, d, hour, min) - KST_OFFSET_MS;
  }
  const n = Number(fallbackTs);
  return Number.isFinite(n) && n > 1e11 ? n : 0;
}

function formatStaySec(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  if (s <= 0) return '-';
  if (s < 60) return `${s}초`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m}분 ${rem}초` : `${m}분`;
}

function maskPhone(raw) {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (digits.length === 11) return `${digits.slice(0, 3)}-****-${digits.slice(7)}`;
  if (digits.length === 10) return `${digits.slice(0, 3)}-***-${digits.slice(6)}`;
  return digits ? '***-****' : '-';
}

function maskCustomerForPublic(name) {
  const s = String(name || '').trim();
  if (!s) return '고객';
  // Phone number as customer name
  if (/01\d[-\s]?\d{3,4}[-\s]?\d{4}/.test(s)) {
    return s.replace(/01\d[-\s]?\d{3,4}[-\s]?\d{4}/g, m => maskPhone(m));
  }
  return s;
}

async function fetchJsonSafe(url, fallback) {
  try {
    const res = await fetch(`${url}?t=${Date.now()}`, {
      headers: { 'User-Agent': 'choi114-daily-report/1.0' }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn(`Fetch failed for ${url}:`, err.message);
    return fallback;
  }
}

async function sendEmailReport({ subject, emailFields, htmlBody }) {
  if (SKIP_EMAIL) {
    return { ok: true, channel: 'skipped (--no-email)' };
  }

  // 1. Resend API (if secret RESEND_API_KEY is configured)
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
          from: '최가네부동산 자동리포트 <onboarding@resend.dev>',
          to: [TARGET_EMAIL],
          subject,
          html: htmlBody
        })
      });
      if (res.ok) return { ok: true, channel: 'Resend' };
      console.warn('Resend failed:', res.status, await res.text().catch(() => ''));
    } catch (e) {
      console.warn('Resend error:', e.message);
    }
  }

  // 2. FormSubmit (already active on choi114.com -> cym10003@naver.com, 0원/무설정)
  try {
    const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(TARGET_EMAIL)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Referer': 'https://www.choi114.com/',
        'Origin': 'https://www.choi114.com',
        'User-Agent': 'choi114-daily-report/1.0'
      },
      body: JSON.stringify({
        _subject: subject,
        _template: 'table',
        _captcha: 'false',
        ...emailFields
      })
    });
    const txt = await res.text().catch(() => '');
    if (res.ok) {
      return { ok: true, channel: 'FormSubmit', detail: txt.slice(0, 120) };
    }
    return { ok: false, channel: 'FormSubmit', detail: `HTTP ${res.status} ${txt.slice(0, 120)}` };
  } catch (err) {
    return { ok: false, channel: 'FormSubmit', detail: err.message };
  }
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function main() {
  const nowTs = Date.now();
  const today = getKstParts(nowTs);
  const yesterday = getKstParts(nowTs - DAY_MS);
  const windowStartTs = Math.min(yesterday.startOfDayUtcMs, nowTs - DAY_MS);

  const [briefingStore, leadsRaw, analytics] = await Promise.all([
    fetchJsonSafe(`${ASSETS_RAW}/briefings.json`, { briefings: [] }),
    fetchJsonSafe(`${ASSETS_RAW}/leads.json`, []),
    fetchJsonSafe(`${ASSETS_RAW}/analytics.json`, {})
  ]);

  const allBriefings = Array.isArray(briefingStore.briefings) ? briefingStore.briefings : [];
  const realBriefings = allBriefings.filter(b => !String(b.id || '').startsWith('sample_'));
  const allLeads = Array.isArray(leadsRaw) ? leadsRaw : [];

  // 1) Recent briefing views / engagements / picks (since yesterday 00:00 KST or last 24h)
  const activeBriefings = [];
  for (const b of realBriefings) {
    const lastViewTs = Number(b.lastViewedTs) || 0;
    const lastEngTs = Number(b.lastEngagedTs) || 0;
    const hist = Array.isArray(b.viewHistory) ? b.viewHistory : [];
    const recentHist = hist.filter(h => (Number(h.ts) || 0) >= windowStartTs);
    const picks = Array.isArray(b.customerPicks) ? b.customerPicks : [];
    const recentPicks = picks.filter(pk => (Number(pk.timestamp) || 0) >= windowStartTs);

    if (lastViewTs >= windowStartTs || lastEngTs >= windowStartTs || recentHist.length > 0 || recentPicks.length > 0) {
      activeBriefings.push({
        b,
        recentViews: recentHist.length || (lastViewTs >= windowStartTs ? 1 : 0),
        recentPicks
      });
    }
  }
  activeBriefings.sort((a, b) =>
    Math.max(Number(b.b.lastEngagedTs) || 0, Number(b.b.lastViewedTs) || 0) -
    Math.max(Number(a.b.lastEngagedTs) || 0, Number(a.b.lastViewedTs) || 0)
  );

  // Also keep recently viewed briefings (all time top 3) as context when yesterday had 0
  const recentViewedFallback = realBriefings
    .filter(b => (Number(b.viewCount) || 0) > 0)
    .sort((a, b) => (Number(b.lastViewedTs) || 0) - (Number(a.lastViewedTs) || 0))
    .slice(0, 3);

  // 2) Unread briefings (follow-up targets)
  const unreadBriefings = realBriefings
    .filter(b => (Number(b.viewCount) || 0) === 0)
    .map(b => {
      const createdTs = parseKoreanDateMs(b.createdAt, b.updatedAt);
      const ageDays = createdTs > 0 ? Math.max(0, Math.floor((nowTs - createdTs) / DAY_MS)) : 0;
      return { b, ageDays };
    })
    .sort((a, b) => b.ageDays - a.ageDays);

  // 3) High-interest briefings overall
  const hotBriefings = realBriefings.filter(b => {
    const picks = Array.isArray(b.customerPicks) ? b.customerPicks.length : 0;
    return picks > 0 || (Number(b.pdfCount) || 0) > 0 || (Number(b.callCount) || 0) > 0 || (Number(b.favCount) || 0) > 0 || (Number(b.maxStaySec) || 0) >= 60;
  });

  // 4) Leads (yesterday / last 24h + open 'new' leads)
  const recentLeads = [];
  const openNewLeads = [];
  for (const l of allLeads) {
    const ts = parseKoreanDateMs(l.date, l.id);
    if (ts >= windowStartTs) recentLeads.push({ l, ts });
    if (!l.status || l.status === 'new') openNewLeads.push({ l, ts });
  }
  recentLeads.sort((a, b) => b.ts - a.ts);
  openNewLeads.sort((a, b) => b.ts - a.ts);

  // 5) Yesterday analytics traffic & inquiries & top searches
  const dailyHist = (analytics && analytics.dailyHistory) || {};
  const yStat = dailyHist[yesterday.ymd] || {};
  const yPv = Number(yStat.count ?? yStat.pageviews ?? yStat.pv ?? (typeof yStat === 'number' ? yStat : 0)) || 0;
  const yUv = Number(yStat.uniqueCount ?? yStat.uniqueVisitors ?? yStat.uv ?? 0) || 0;
  const yInqObj = (yStat && yStat.inquiries) || {};
  const recentInqAll = Array.isArray(analytics.recentInquiries) ? analytics.recentInquiries : [];
  const yInqList = recentInqAll.filter(x => {
    const ts = Number(x.timestamp) || parseKoreanDateMs(x.date);
    return ts >= windowStartTs;
  });
  const yInqTotal = Number(yInqObj.total) || yInqList.length;
  const yInqDetail = [
    Number(yInqObj.call) > 0 ? `전화 ${yInqObj.call}` : '',
    Number(yInqObj.kakao) > 0 ? `카톡 ${yInqObj.kakao}` : '',
    Number(yInqObj.callback) > 0 ? `콜백 ${yInqObj.callback}` : ''
  ].filter(Boolean).join('/');
  const yRefs = Object.entries((yStat && yStat.referrers) || {})
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .slice(0, 3)
    .map(([k, v]) => `${k.replace(/\s*\([^)]*\)/g, '')} ${v}`)
    .join(' · ');
  const searchLogs = Array.isArray(analytics.searchLogs) ? analytics.searchLogs : [];
  const topSearches = (() => {
    const freq = new Map();
    for (const entry of searchLogs.slice(0, 200)) {
      const kw = String(typeof entry === 'string' ? entry : (entry && (entry.keyword || entry.query || entry.term)) || '').trim();
      if (!kw || kw.length > 30) continue;
      freq.set(kw, (freq.get(kw) || 0) + 1);
    }
    return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  })();

  const fmtBriefingLine = (b, isPublic) => {
    const cust = isPublic ? maskCustomerForPublic(b.customerName) : (b.customerName || '고객');
    const metrics = [
      `열람 ${Number(b.viewCount) || 0}회`,
      Number(b.maxStaySec) > 0 ? `최대체류 ${formatStaySec(b.maxStaySec)}` : '',
      Number(b.pdfCount) > 0 ? `PDF ${b.pdfCount}회` : '',
      Number(b.callCount) > 0 ? `전화 ${b.callCount}회` : '',
      Number(b.mapClickCount) > 0 ? `지도 ${b.mapClickCount}회` : '',
      Number(b.favCount) > 0 ? `찜 ${b.favCount}건` : '',
      Array.isArray(b.customerPicks) && b.customerPicks.length > 0 ? `🔥픽 ${b.customerPicks.length}건` : ''
    ].filter(Boolean).join(' · ');
    const lastMeta = [b.lastViewedAt, b.lastViewDevice].filter(Boolean).join(' / ');
    return `- **${cust}** — ${b.title || '맞춤 브리핑'} (${metrics}${lastMeta ? ` · 최근 ${lastMeta}` : ''})`;
  };

  // Build private email summary text & HTML
  const emailActiveText = activeBriefings.length > 0
    ? activeBriefings.map(({ b, recentPicks }) => {
        const base = fmtBriefingLine(b, false).replace(/\*\*/g, '');
        const pickTxt = recentPicks.length > 0
          ? `\n   └ 🔥 손님 픽: ${recentPicks.map(p => `[매물 ${p.propNo}] ${p.pickType}${p.customerMemo ? ' "' + p.customerMemo + '"' : ''}`).join(', ')}`
          : '';
        return base + pickTxt;
      }).join('\n')
    : `최근 24시간 신규 브리핑 열람 없음` +
      (recentViewedFallback.length > 0
        ? `\n[참고: 최근 열람 브리핑]\n${recentViewedFallback.map(b => fmtBriefingLine(b, false).replace(/\*\*/g, '')).join('\n')}`
        : '');

  const emailUnreadText = unreadBriefings.length > 0
    ? unreadBriefings.slice(0, 12).map(({ b, ageDays }) =>
        `- [D+${ageDays}일] ${b.customerName || '고객'} · ${b.title || '브리핑'} (생성 ${b.createdAt || '-'})`
      ).join('\n')
    : '미열람 브리핑 없음 (모든 고객 열람 완료!)';

  const emailLeadsText = recentLeads.length > 0
    ? recentLeads.map(({ l }) =>
        `- [${l.type || '문의'}] ${l.name || '-'} (${l.phone || '-'}) · ${l.location || l.category || '-'} / ${l.budget || '-'}${l.notes ? ' / 메모: ' + l.notes : ''}`
      ).join('\n')
    : `어제(${yesterday.ymd}) 신규 접수 의뢰 없음 (현재 미처리 '신규' 상태 총 ${openNewLeads.length}건)`;

  const emailOpenLeadsText = openNewLeads.slice(0, 8).map(({ l }) =>
    `- ${l.date || '-'} | ${l.name || '-'} (${l.phone || '-'}) | ${l.location || l.category || '-'} | ${l.budget || '-'}`
  ).join('\n') || '미처리 의뢰 없음';

  const subject = `[최가네 아침 리포트] ${today.label} — 열람 ${activeBriefings.length}건 · 미열람 ${unreadBriefings.length}건 · 신규문의 ${recentLeads.length}건`;

  const emailFields = {
    '리포트 기준일': `${today.datetime} (어제 ${yesterday.ymd} 포함 최근 24시간)`,
    '한눈에 요약': `브리핑 최근 열람 ${activeBriefings.length}건 | 전체 미열람 ${unreadBriefings.length}건 | 고관심 브리핑 ${hotBriefings.length}건 | 신규 의뢰 ${recentLeads.length}건 (미처리 누적 ${openNewLeads.length}건) | 어제 PV ${yPv}회`,
    '🔥 최근 24시간 브리핑 열람·반응': emailActiveText,
    '⏳ 미열람 브리핑 팔로업 대상': emailUnreadText,
    '📩 어제·최근 24시간 신규 의뢰': emailLeadsText,
    '📋 미처리(신규) 손님 의뢰 요약': emailOpenLeadsText,
    '📊 어제 트래픽·문의클릭·인기검색어': `방문 ${yPv}PV (순방문 ${yUv}명) · 문의클릭 ${yInqTotal}회${yInqDetail ? ` (${yInqDetail})` : ''}${yRefs ? ` · 유입: ${yRefs}` : ''} · 인기검색어: ${topSearches.map(([k, v]) => `${k}(${v})`).join(', ') || '기록 없음'}`,
    '바로 작업하기': 'https://www.choi114.com/admin.html (메모창고/브리핑 → 미열람 카드 [💬 맞춤 답장] 클릭!)'
  };

  const htmlBody = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Malgun Gothic',sans-serif;max-width:680px;margin:0 auto;color:#0f172a;line-height:1.6">
      <div style="background:#0B2545;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0">
        <div style="font-size:12px;opacity:.8">최가네부동산 자동화 브리핑</div>
        <h2 style="margin:4px 0 0;font-size:18px">${escapeHtml(subject)}</h2>
      </div>
      <div style="border:1px solid #e2e8f0;border-top:none;padding:20px 24px;border-radius:0 0 12px 12px;background:#fff">
        ${Object.entries(emailFields).map(([k, v]) => `
          <div style="margin-bottom:16px">
            <div style="font-weight:800;font-size:13px;color:#003891;margin-bottom:4px">${escapeHtml(k)}</div>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;font-size:13px;white-space:pre-line">${escapeHtml(v)}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  const emailRes = await sendEmailReport({ subject, emailFields, htmlBody });
  const emailBadge = emailRes.ok
    ? `✅ 이메일 발송 완료 (${TARGET_EMAIL}, ${emailRes.channel})`
    : `⚠️ 이메일 발송 실패 (${emailRes.channel}: ${emailRes.detail || 'unknown'}) — 아래 GitHub Issue에서 확인하세요`;

  // Build GitHub Issue Markdown (PII phone numbers strictly masked for public repo safety!)
  const mdLines = [
    `## ☀️ 최가네부동산 매일 아침 브리핑 열람 · 문의 리포트`,
    '',
    `- **발행 시각**: ${today.datetime}`,
    `- **집계 구간**: 어제(${yesterday.ymd}) ~ 현재`,
    `- **이메일 발송**: ${emailBadge}`,
    `- **관리자 바로가기**: https://www.choi114.com/admin.html`,
    '',
    '### 📌 핵심 지표 요약',
    '| 항목 | 수치 | 비고 |',
    '| :--- | :---: | :--- |',
    `| 🔥 최근 24시간 브리핑 열람·반응 | **${activeBriefings.length}건** | 누적 고관심 브리핑 ${hotBriefings.length}건 |`,
    `| ⏳ 미열람 브리핑 (팔로업 대상) | **${unreadBriefings.length}건** | 전체 실브리핑 ${realBriefings.length}건 중 |`,
    `| 📩 최근 24시간 신규 손님 의뢰 | **${recentLeads.length}건** | 미처리(\`신규\`) 누적 ${openNewLeads.length}건 |`,
    `| 📊 어제(${yesterday.ymd}) 홈페이지 방문 | **${yPv} PV** | 순방문 ${yUv}명 · 문의클릭 ${yInqTotal}회${yInqDetail ? ` (${yInqDetail})` : ''}${yRefs ? ` · 유입: ${yRefs}` : ''} |`,
    '',
    '### 🔥 1. 최근 24시간 브리핑 열람 및 고객 반응',
    ...(activeBriefings.length > 0
      ? activeBriefings.map(({ b, recentPicks }) => {
          const line = fmtBriefingLine(b, true);
          const pickLine = recentPicks.length > 0
            ? `\n  - 🔥 **손님 픽**: ${recentPicks.map(p => `[매물 ${p.propNo}] ${p.pickType}`).join(', ')}`
            : '';
          return line + pickLine;
        })
      : [
          '- 최근 24시간 내 신규 브리핑 열람 기록이 없습니다.',
          ...(recentViewedFallback.length > 0
            ? ['', '**[참고] 최근 열람된 브리핑 상위 3건**', ...recentViewedFallback.map(b => fmtBriefingLine(b, true))]
            : [])
        ]),
    '',
    '### ⏳ 2. 미열람 브리핑 팔로업 리스트',
    ...(unreadBriefings.length > 0
      ? [
          '| 경과 | 고객명 | 브리핑 제목 | 생성일 | 링크 |',
          '| :---: | :--- | :--- | :---: | :---: |',
          ...unreadBriefings.slice(0, 15).map(({ b, ageDays }) =>
            `| **D+${ageDays}일** | ${maskCustomerForPublic(b.customerName)} | ${String(b.title || '맞춤 브리핑').replace(/\|/g, '/')} | ${b.createdAt || '-'} | [열기](https://www.choi114.com/briefing?id=${encodeURIComponent(b.id)}&preview=admin) |`
          )
        ]
      : ['- 🎉 현재 미열람 브리핑이 없습니다!']),
    '',
    '### 📩 3. 손님 의뢰(리드) 현황 *(전화번호는 보안상 마스킹 표시 — 전체 연락처는 이메일·관리자 페이지에서 확인)*',
    ...(recentLeads.length > 0
      ? [
          '**최근 24시간 신규 의뢰**',
          ...recentLeads.map(({ l }) => `- [${l.type || '문의'}] **${maskCustomerForPublic(l.name)}** (${maskPhone(l.phone)}) · ${l.location || l.category || '-'} / ${l.budget || '-'}`),
          ''
        ]
      : [`- 어제(${yesterday.ymd}) 신규 접수된 온라인 의뢰는 없습니다.`, '']),
    ...(openNewLeads.length > 0
      ? [
          `**현재 미처리(\`신규\`) 의뢰 최근 ${Math.min(openNewLeads.length, 8)}건 (총 ${openNewLeads.length}건)**`,
          ...openNewLeads.slice(0, 8).map(({ l }) => `- ${l.date || '-'} | **${maskCustomerForPublic(l.name)}** (${maskPhone(l.phone)}) | ${l.location || l.category || '-'} | ${l.budget || '-'}`)
        ]
      : ['- ✅ 미처리 의뢰가 모두 정리되었습니다!']),
    '',
    '### 🔎 4. 최근 인기 검색어 Top 5',
    ...(topSearches.length > 0
      ? [topSearches.map(([k, v], i) => `${i + 1}. \`${k}\` (${v}회)`).join(' · ')]
      : ['- 최근 검색 기록 없음']),
    '',
    '---',
    '> 💡 **1초 팔로업 팁**: [관리자 페이지](https://www.choi114.com/admin.html) → **메모창고/브리핑** → **`⏳ 미열람 (팔로업)`** 필터 클릭 → 각 카드의 **`💬 맞춤 답장`** 버튼을 누르면 카톡 재전송 문구가 바로 완성됩니다.'
  ];

  const report = mdLines.join('\n');
  fs.writeFileSync(REPORT_PATH, report, 'utf8');
  console.log(report);

  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + '\n');
  }
  if (process.env.GITHUB_OUTPUT) {
    const issueTitle = `[최가네 일일 리포트] ${today.label} — 열람 ${activeBriefings.length}건 · 미열람 ${unreadBriefings.length}건 · 신규문의 ${recentLeads.length}건`;
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `title=${issueTitle}\ndate=${today.ymd}\nemail_ok=${emailRes.ok}\n`
    );
  }
}

main().catch(err => {
  console.error('Daily briefing report failed:', err);
  process.exitCode = 1;
});
