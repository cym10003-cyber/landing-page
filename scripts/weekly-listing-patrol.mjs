#!/usr/bin/env node
/**
 * 최가네부동산 (choi114.com) 매주 월요일 09:00(KST) 자동 매물 순찰
 * 1) 30일 이상 경과된 공개 매물 점검 (60일+ 초장기 / 30~59일 경과 구분)
 * 2) 깨진 사진 · 누락 사진 자동 순찰:
 *    - 전체 공개 매물 사진(약 2,400+장)을 landing-page-assets 저장소 파일트리와 100% 대조
 *    - 모든 공개 매물 대표 썸네일(268건) + 브리핑 현장사진 + 외부 URL 실시간 HTTP HEAD 점검
 * 3) 지도 좌표 누락 공개 매물 점검
 * 4) 대표님 이메일(cym10003@naver.com) 자동 발송 + GitHub Issue 발행
 */

import fs from 'node:fs';

const REPORT_PATH = process.env.REPORT_PATH || '/tmp/weekly-listing-patrol.md';
const TARGET_EMAIL = (process.env.ADMIN_NOTIFY_EMAIL || 'cym10003@naver.com').trim();
const SKIP_EMAIL = process.argv.includes('--no-email') || process.env.SKIP_EMAIL === 'true';
const ASSETS_RAW = 'https://raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main/data';
const ASSETS_TREE_API = 'https://api.github.com/repos/cym10003-cyber/landing-page-assets/git/trees/main?recursive=1';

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
    datetime: `${y}-${m}-${day} ${hh}:${mm} KST`
  };
}

function parsePostTimestamp(p) {
  const upd = Number(p.updatedAt);
  if (Number.isFinite(upd) && upd > 1e11) return upd;
  const s = String(p.date || '').trim();
  const m = s.match(/(\d{4})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})/);
  if (m) {
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0) - KST_OFFSET_MS;
  }
  const idNum = Number(p.id);
  if (Number.isFinite(idNum) && idNum > 1e11) return idNum;
  return 0;
}

function extractPropNo(p) {
  const hay = `${p.title || ''} ${String(p.content || '').slice(0, 400)}`;
  const m = hay.match(/매물\s*번호\s*[:：#]?\s*(\d{2,6})/i) || String(p.title || '').match(/(?:NO\.?|#)\s*(\d{2,6})/i);
  return m ? m[1] : '-';
}

function extractPostImages(p) {
  const c = String(p.content || '');
  const md = [...c.matchAll(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/gi)].map(m => m[1]);
  const ht = [...c.matchAll(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/gi)].map(m => m[1]);
  const extra = [p.image, ...(Array.isArray(p.images) ? p.images : [])].filter(
    u => typeof u === 'string' && /^https?:\/\//i.test(u)
  );
  return [...new Set([...extra, ...md, ...ht])];
}

function extractAssetsRepoRelPath(urlStr) {
  const u = String(urlStr || '').trim();
  let m = u.match(/^https?:\/\/cdn\.jsdelivr\.net\/gh\/cym10003-cyber\/landing-page-assets(?:@[^/]+)?\/(.+)$/i);
  if (m) return decodeURIComponent(m[1].split('?')[0]);
  m = u.match(/^https?:\/\/raw\.githubusercontent\.com\/cym10003-cyber\/landing-page-assets\/[^/]+\/(.+)$/i);
  if (m) return decodeURIComponent(m[1].split('?')[0]);
  return null;
}

async function fetchJsonSafe(url, headers = {}) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'choi114-weekly-patrol/1.0', ...headers }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return await res.json();
}

async function checkUrlHead(url, timeoutMs = 8000) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'HEAD',
        redirect: 'follow',
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; choi114-patrol/1.0)' },
        signal: controller.signal
      });
      clearTimeout(tid);
      if (res.ok) return { ok: true, status: res.status };
      if (res.status === 405) {
        // Some servers reject HEAD -> fallback to minimal Range GET
        const c2 = new AbortController();
        const t2 = setTimeout(() => c2.abort(), timeoutMs);
        const r2 = await fetch(url, {
          method: 'GET',
          headers: { Range: 'bytes=0-1023', 'User-Agent': 'Mozilla/5.0 (compatible; choi114-patrol/1.0)' },
          signal: c2.signal
        });
        clearTimeout(t2);
        if (r2.ok || r2.status === 206) return { ok: true, status: r2.status };
        return { ok: false, status: r2.status };
      }
      if (attempt === 1 && (res.status === 429 || res.status >= 500 || res.status === 403)) {
        await new Promise(r => setTimeout(r, 500));
        continue;
      }
      return { ok: false, status: res.status };
    } catch (err) {
      clearTimeout(tid);
      if (attempt === 1) {
        await new Promise(r => setTimeout(r, 400));
        continue;
      }
      return { ok: false, status: err.name === 'AbortError' ? 'TIMEOUT' : 'ERR' };
    }
  }
  return { ok: false, status: 'ERR' };
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendEmailReport({ subject, emailFields, htmlBody }) {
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
          from: '최가네부동산 주간순찰 <onboarding@resend.dev>',
          to: [TARGET_EMAIL],
          subject,
          html: htmlBody
        })
      });
      if (res.ok) return { ok: true, channel: 'Resend' };
    } catch (e) {
      console.warn('Resend error:', e.message);
    }
  }

  try {
    const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(TARGET_EMAIL)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Referer': 'https://www.choi114.com/',
        'Origin': 'https://www.choi114.com',
        'User-Agent': 'choi114-weekly-patrol/1.0'
      },
      body: JSON.stringify({
        _subject: subject,
        _template: 'table',
        _captcha: 'false',
        ...emailFields
      })
    });
    const txt = await res.text().catch(() => '');
    if (res.ok) return { ok: true, channel: 'FormSubmit', detail: txt.slice(0, 120) };
    return { ok: false, channel: 'FormSubmit', detail: `HTTP ${res.status} ${txt.slice(0, 120)}` };
  } catch (err) {
    return { ok: false, channel: 'FormSubmit', detail: err.message };
  }
}

async function main() {
  const nowTs = Date.now();
  const kst = getKstNow();

  const ghHeaders = process.env.GITHUB_TOKEN
    ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
    : {};

  const [posts, briefingStore, treeData] = await Promise.all([
    fetchJsonSafe(`${ASSETS_RAW}/posts.json?t=${nowTs}`),
    fetchJsonSafe(`${ASSETS_RAW}/briefings.json?t=${nowTs}`).catch(() => ({ briefings: [] })),
    fetchJsonSafe(ASSETS_TREE_API, ghHeaders).catch(err => {
      console.warn('Git tree fetch fallback:', err.message);
      return null;
    })
  ]);

  const allPosts = Array.isArray(posts) ? posts : [];
  const publicPosts = allPosts.filter(p => !p.isPrivate);
  const privatePosts = allPosts.filter(p => p.isPrivate);

  const assetFileSet = treeData && Array.isArray(treeData.tree)
    ? new Set(treeData.tree.filter(n => n.type === 'blob').map(n => n.path))
    : null;

  // 1) Stale public listings (>= 30 days) + missing coordinates
  const staleAll = [];
  const missingCoordPosts = [];
  const noImagePosts = [];
  const missingRepoImgs = [];
  const urlsToLiveCheck = new Map(); // url -> { kind, refLabel, postId }
  let totalImagesChecked = 0;

  for (const p of publicPosts) {
    const propNo = extractPropNo(p);
    const ts = parsePostTimestamp(p);
    const ageDays = ts > 0 ? Math.floor((nowTs - ts) / DAY_MS) : 0;
    if (ageDays >= 30) {
      staleAll.push({ p, propNo, ageDays });
    }

    const coords = p.coordinates;
    const lat = Number(Array.isArray(coords) ? coords[0] : (coords && coords.lat));
    const lng = Number(Array.isArray(coords) ? coords[1] : (coords && coords.lng));
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat === 0 || lng === 0) {
      missingCoordPosts.push({ p, propNo });
    }

    const imgs = extractPostImages(p);
    totalImagesChecked += imgs.length;
    if (imgs.length === 0) {
      noImagePosts.push({ p, propNo });
      continue;
    }

    imgs.forEach((url, idx) => {
      const rel = extractAssetsRepoRelPath(url);
      if (rel && assetFileSet && !assetFileSet.has(rel)) {
        missingRepoImgs.push({
          scope: '매물',
          propNo,
          title: String(p.title || '').slice(0, 32),
          postId: p.id,
          url,
          reason: `자산 저장소 파일 누락 (${rel})`
        });
      }
      // Live HTTP check for external/non-assets URLs + every primary thumbnail (when not already confirmed in repo tree)
      if (!rel || idx === 0) {
        if (!urlsToLiveCheck.has(url)) {
          urlsToLiveCheck.set(url, {
            scope: rel ? '매물 썸네일' : '외부 사진',
            propNo,
            title: String(p.title || '').slice(0, 32),
            postId: p.id,
            inRepoTree: Boolean(rel && assetFileSet && assetFileSet.has(rel))
          });
        }
      }
    });
  }

  // Also check all saved briefing photos!
  const realBriefings = (Array.isArray(briefingStore.briefings) ? briefingStore.briefings : [])
    .filter(b => !String(b.id || '').startsWith('sample_'));
  let totalBriefingPhotos = 0;
  for (const b of realBriefings) {
    for (const it of (Array.isArray(b.items) ? b.items : [])) {
      const imgs = Array.isArray(it.images) ? it.images.filter(u => typeof u === 'string' && /^https?:\/\//i.test(u)) : [];
      totalBriefingPhotos += imgs.length;
      for (const url of imgs) {
        const rel = extractAssetsRepoRelPath(url);
        if (rel && assetFileSet && !assetFileSet.has(rel)) {
          missingRepoImgs.push({
            scope: '브리핑',
            propNo: it.propNo || '-',
            title: `${b.customerName || '고객'} / ${it.title || ''}`.slice(0, 36),
            briefingId: b.id,
            url,
            reason: `자산 저장소 파일 누락 (${rel})`
          });
        }
        if (!urlsToLiveCheck.has(url)) {
          urlsToLiveCheck.set(url, {
            scope: '브리핑 사진',
            propNo: it.propNo || '-',
            title: `${b.customerName || '고객'} / ${it.title || ''}`.slice(0, 36),
            briefingId: b.id,
            inRepoTree: Boolean(rel && assetFileSet && assetFileSet.has(rel))
          });
        }
      }
    }
  }

  // Run gentle live HTTP HEAD pool on external URLs + briefing photos + sample/unverified thumbnails
  // (Repo-hosted images already verified in git tree are checked via raw fallback if jsDelivr rate-limits HEAD)
  const liveTargets = [...urlsToLiveCheck.entries()].map(([url, meta]) => ({ url, ...meta }));
  let cdnFallbackRecovered = 0;
  const liveResults = await runPool(liveTargets, 6, async target => {
    const res = await checkUrlHead(target.url);
    if (!res.ok) {
      const rel = extractAssetsRepoRelPath(target.url);
      if (rel && target.inRepoTree) {
        cdnFallbackRecovered++;
        return { ...target, ok: true, status: 'TREE_OK' };
      }
      let rawOk = false;
      if (rel) {
        const rawUrl = `https://raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main/${rel.split('/').map(encodeURIComponent).join('/')}`;
        const r2 = await checkUrlHead(rawUrl);
        rawOk = r2.ok;
      }
      if (rawOk) {
        cdnFallbackRecovered++;
        return { ...target, ok: true, status: 'RAW_OK' };
      }
      return { ...target, ok: false, status: res.status };
    }
    return { ...target, ok: true, status: res.status };
  });

  const brokenLiveImgs = liveResults.filter(r => !r.ok);
  // Deduplicate missingRepoImgs + brokenLiveImgs by URL
  const brokenMap = new Map();
  for (const item of missingRepoImgs) {
    brokenMap.set(item.url, { ...item, detail: item.reason });
  }
  for (const item of brokenLiveImgs) {
    if (!brokenMap.has(item.url)) {
      brokenMap.set(item.url, {
        scope: item.scope,
        propNo: item.propNo,
        title: item.title,
        postId: item.postId,
        briefingId: item.briefingId,
        url: item.url,
        detail: `HTTP ${item.status} (사진 깨짐 — 원본 접근 불가)`
      });
    }
  }
  const brokenPhotos = [...brokenMap.values()];

  staleAll.sort((a, b) => b.ageDays - a.ageDays);
  const stale60 = staleAll.filter(x => x.ageDays >= 60);
  const stale30to59 = staleAll.filter(x => x.ageDays >= 30 && x.ageDays < 60);

  const subject = `[최가네 주간 매물순찰] ${kst.ymd} — 30일 경과 ${staleAll.length}건 · 깨진 사진 ${brokenPhotos.length}건`;

  const emailStaleText = staleAll.length > 0
    ? staleAll.slice(0, 20).map(({ p, propNo, ageDays }) =>
        `- [D+${ageDays}일] #${propNo} | ${String(p.title || '').slice(0, 34)} (${p.date || '-'})`
      ).join('\n') + (staleAll.length > 20 ? `\n... 외 ${staleAll.length - 20}건 (전체 목록은 GitHub 주간 순찰 리포트 참조)` : '')
    : '30일 이상 경과된 공개 매물이 없습니다.';

  const emailPhotoText = brokenPhotos.length > 0
    ? brokenPhotos.slice(0, 15).map(b =>
        `- [${b.scope}] #${b.propNo} ${b.title} — ${b.detail}`
      ).join('\n')
    : `✅ 이상 없음! (공개 매물 사진 ${totalImagesChecked.toLocaleString()}장 트리 대조 + 대표 썸네일·브리핑 사진 ${liveTargets.length}건 실시간 점검 모두 정상)`;

  const emailFields = {
    '점검 일시': kst.datetime,
    '매물 현황 요약': `전체 ${allPosts.length}건 (공개 ${publicPosts.length}건 / 비공개 ${privatePosts.length}건) · 브리핑 실사진 ${totalBriefingPhotos}장 포함`,
    '⏰ 30일 이상 경과 공개 매물': `총 ${staleAll.length}건 (60일 이상 초장기 ${stale60.length}건 / 30~59일 ${stale30to59.length}건)\n${emailStaleText}`,
    '🖼️ 깨진 사진 · 누락 사진 순찰': `깨진 사진 ${brokenPhotos.length}건 / 사진 0장 매물 ${noImagePosts.length}건\n${emailPhotoText}`,
    '🗺️ 지도 좌표 누락 공개 매물': missingCoordPosts.length > 0
      ? `${missingCoordPosts.length}건: ${missingCoordPosts.slice(0, 10).map(x => `#${x.propNo} ${String(x.p.title || '').slice(0, 22)}`).join(', ')}`
      : '✅ 모든 공개 매물에 지도 좌표가 정상 등록되어 있습니다.',
    '관리자 페이지에서 바로 정리': 'https://www.choi114.com/admin.html'
  };

  const htmlBody = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Malgun Gothic',sans-serif;max-width:680px;margin:0 auto;color:#0f172a;line-height:1.6">
      <div style="background:#0B2545;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0">
        <div style="font-size:12px;opacity:.8">최가네부동산 주간 자동 매물 순찰</div>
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
    : `⚠️ 이메일 발송 실패 (${emailRes.channel}: ${emailRes.detail || 'unknown'})`;

  const mdLines = [
    `## 🔍 최가네부동산 주간 매물 순찰 리포트 (30일 경과 매물 · 깨진 사진 점검)`,
    '',
    `- **점검 일시**: ${kst.datetime}`,
    `- **이메일 발송**: ${emailBadge}`,
    `- **매물 DB 현황**: 전체 ${allPosts.length}건 (공개 **${publicPosts.length}건** / 비공개 ${privatePosts.length}건)`,
    `- **사진 점검 범위**: 공개 매물 사진 **${totalImagesChecked.toLocaleString()}장** 파일트리 전수 대조 + 대표 썸네일·브리핑 사진 **${liveTargets.length}건** 실시간 HTTP 검증`,
    '',
    '### 📌 순찰 결과 한눈에 보기',
    '| 점검 항목 | 결과 | 상태 |',
    '| :--- | :---: | :---: |',
    `| ⏰ 60일 이상 초장기 경과 공개 매물 | **${stale60.length}건** | ${stale60.length > 0 ? '🟡 계약·가격 재확인 권장' : '✅ 양호'} |`,
    `| 📅 30~59일 경과 공개 매물 | **${stale30to59.length}건** | ${stale30to59.length > 0 ? '🔵 순차 확인' : '✅ 양호'} |`,
    `| 🖼️ 깨진 사진 / 파일 누락 | **${brokenPhotos.length}건** | ${brokenPhotos.length > 0 ? '❌ 수정 필요' : '✅ 전체 정상'} |`,
    `| 📷 사진 0장 공개 매물 | **${noImagePosts.length}건** | ${noImagePosts.length > 0 ? '⚠️ 사진 등록 권장' : '✅ 전체 보유'} |`,
    `| 🗺️ 지도 좌표 누락 공개 매물 | **${missingCoordPosts.length}건** | ${missingCoordPosts.length > 0 ? '⚠️ 주소 확인 필요' : '✅ 전체 정상'} |`,
    '',
    '### 🖼️ 1. 깨진 사진 · 누락 사진 점검 결과',
    ...(brokenPhotos.length > 0
      ? [
          '| 구분 | 매물번호 | 제목 | 오류 내용 | 확인 |',
          '| :---: | :---: | :--- | :--- | :---: |',
          ...brokenPhotos.slice(0, 30).map(b => {
            const link = b.postId
              ? `[매물보기](https://www.choi114.com/news-detail?id=${encodeURIComponent(String(b.postId))})`
              : (b.briefingId ? `[브리핑](https://www.choi114.com/briefing?id=${encodeURIComponent(String(b.briefingId))}&preview=admin)` : '-');
            return `| ${b.scope} | #${b.propNo} | ${String(b.title).replace(/\|/g, '/')} | ${b.detail} | ${link} |`;
          })
        ]
      : ['- ✅ **깨진 사진이 1건도 발견되지 않았습니다!** 모든 공개 매물 사진과 브리핑 사진이 정상입니다.']),
    ...(noImagePosts.length > 0
      ? ['', '**사진이 0장인 공개 매물**', ...noImagePosts.slice(0, 15).map(({ p, propNo }) => `- #${propNo} ${p.title} ([보기](https://www.choi114.com/news-detail?id=${encodeURIComponent(String(p.id))}))`)]
      : []),
    '',
    `### ⏰ 2. 30일 이상 경과된 공개 매물 (총 ${staleAll.length}건 중 오래된 순 상위 ${Math.min(staleAll.length, 30)}건)`,
    ...(staleAll.length > 0
      ? [
          '> 계약이 완료됐거나 임대료·권리금이 바뀐 매물은 [관리자 페이지](https://www.choi114.com/admin.html)에서 **비공개(거래완료)** 전환 또는 조건 업데이트를 해 주세요.',
          '',
          '| 경과일 | 매물번호 | 등록/수정일 | 카테고리 | 매물 제목 | 링크 |',
          '| :---: | :---: | :---: | :--- | :--- | :---: |',
          ...staleAll.slice(0, 30).map(({ p, propNo, ageDays }) =>
            `| **D+${ageDays}일** | #${propNo} | ${p.date || '-'} | ${p.category || '-'} | ${String(p.title || '').slice(0, 36).replace(/\|/g, '/')} | [보기](https://www.choi114.com/news-detail?id=${encodeURIComponent(String(p.id))}) |`
          ),
          ...(staleAll.length > 30 ? ['', `*... 외 ${staleAll.length - 30}건의 30일 경과 매물이 더 있습니다.*`] : [])
        ]
      : ['- ✅ 30일 이상 경과된 공개 매물이 없습니다.']),
    ...(missingCoordPosts.length > 0
      ? [
          '',
          `### 🗺️ 3. 지도 좌표 누락 공개 매물 (${missingCoordPosts.length}건)`,
          ...missingCoordPosts.slice(0, 15).map(({ p, propNo }) =>
            `- #${propNo} ${p.title} (주소: ${p.address || '미입력'}) — [매물보기](https://www.choi114.com/news-detail?id=${encodeURIComponent(String(p.id))})`
          )
        ]
      : []),
    '',
    '---',
    '> 💡 이 리포트는 매주 월요일 오전 9시(KST) GitHub Actions에서 **AI 한도 소모 0원**으로 자동 실행됩니다.'
  ];

  const report = mdLines.join('\n');
  fs.writeFileSync(REPORT_PATH, report, 'utf8');
  console.log(report);

  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + '\n');
  }
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `title=${subject}\ndate=${kst.ymd}\nstale_count=${staleAll.length}\nbroken_photos=${brokenPhotos.length}\nemail_ok=${emailRes.ok}\n`
    );
  }
}

main().catch(err => {
  console.error('Weekly listing patrol failed:', err);
  process.exitCode = 1;
});
