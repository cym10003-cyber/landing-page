#!/usr/bin/env node
// ============================================================================
// Daily 07:00 KST Unattended Content Factory (Real Estate + Side-Hustle OSMU)
// Zero npm dependencies — runs cleanly on Node 22 in GitHub Actions or locally.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';

const REPO_ROOT = process.cwd();
const DRAFT_JSON_PATH = path.join(REPO_ROOT, 'data', 'daily-content-draft.json');
const REPORT_MD_PATH = process.env.REPORT_PATH || '/tmp/daily-content-report.md';

const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const THREADS_USER_ID = (process.env.THREADS_USER_ID || '').trim();
const THREADS_ACCESS_TOKEN = (process.env.THREADS_ACCESS_TOKEN || '').trim();
const THREADS_AUTO_PUBLISH = String(process.env.THREADS_AUTO_PUBLISH || 'false').toLowerCase() === 'true';
const CUSTOM_TOPIC = (process.env.CUSTOM_TOPIC || '').trim();
const RESEND_API_KEY = (process.env.RESEND_API_KEY || '').trim();
const ADMIN_NOTIFY_EMAIL = (process.env.ADMIN_NOTIFY_EMAIL || '').trim();
const SKIP_EMAIL = String(process.env.SKIP_EMAIL || 'false').toLowerCase() === 'true';

function getKstNow() {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const yyyy = kst.getUTCFullYear();
  const mm = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(kst.getUTCDate()).padStart(2, '0');
  const hh = String(kst.getUTCHours()).padStart(2, '0');
  const mi = String(kst.getUTCMinutes()).padStart(2, '0');
  const dowNames = ['일', '월', '화', '수', '목', '금', '토'];
  const dowIdx = kst.getUTCDay();
  return {
    dateIso: `${yyyy}-${mm}-${dd}`,
    dateKst: `${yyyy}.${mm}.${dd}(${dowNames[dowIdx]})`,
    generatedAt: `${yyyy}-${mm}-${dd} ${hh}:${mi} KST`,
    dowIdx
  };
}

function decodeXml(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

async function fetchGoogleNewsRss(query, limit = 6) {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=ko&gl=KR&ceid=KR:ko`;
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ChoiContentFactory/1.0)' },
      signal: ctrl.signal
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const re = /<item>([\s\S]*?)<\/item>/g;
    const seen = new Set();
    const items = [];
    let m;
    while ((m = re.exec(xml)) !== null && items.length < limit) {
      const block = m[1];
      const rawTitle = decodeXml((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');
      const link = ((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '').trim();
      const pubDate = ((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '').trim();
      const rawSrc = decodeXml((block.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1] || '');
      if (!rawTitle) continue;
      let title = rawTitle;
      let publisher = rawSrc || '언론보도';
      const dash = rawTitle.lastIndexOf(' - ');
      if (dash > 8) {
        title = rawTitle.slice(0, dash).trim();
        if (!rawSrc) publisher = rawTitle.slice(dash + 3).trim();
      }
      if (/프로야구|연예|드라마|예능|부고|인사발령/i.test(title)) continue;
      const key = title.replace(/[^가-힣a-zA-Z0-9]/g, '').slice(0, 16);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const dateStr = pubDate ? new Date(pubDate).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' }) : '';
      items.push({ title, publisher, link, dateStr });
    }
    return items;
  } catch (_) {
    return [];
  } finally {
    clearTimeout(tid);
  }
}

function buildFallbackOsmu(track, topic, headlines, kst) {
  const isRealEstate = track === 'realestate';
  const brand = isRealEstate ? '최가네부동산공인중개사사무소 (최이명 소장 · 010-3548-4000)' : '자영업·창업 실무노트';
  const bulletLines = headlines.slice(0, 4).map((h, i) => `${i + 1}. ${h.title} (${h.publisher})`);
  const checklist = isRealEstate
    ? ['건축물대장 용도와 주차대수 사전 확인', '보증금·월세·관리비·부가세 포함 월 고정비 계산', '렌트프리 및 원상복구 범위 특약 명시', '인근 공실률과 대로변 접근성 현장 확인']
    : ['공식 공고문에서 신청 자격과 마감일 확인', '국세·지방세 완납증명서 등 필수 서류 미리 준비', '지자체(대구 등) 추가 지원 중복 가능 여부 체크', '신청 전 예산·세무 처리 방식 확인'];

  return {
    factSheet: {
      summary: `${kst.dateKst} 기준 '${topic}' 관련 최신 보도 ${headlines.length}건을 모아 정리한 팩트시트입니다.`,
      keyFacts: bulletLines.length ? bulletLines : [`${topic} 관련 실무 핵심 이슈 정리`],
      checklists: checklist,
      caution: '세부 기준과 지원 조건은 시기·지자체별로 바뀔 수 있으므로 계약·신청 전 관할 기관 공고를 꼭 확인하세요.'
    },
    naverBlog: {
      title: isRealEstate ? `${topic} | 대구 상가·사무실 실무 체크` : `${topic} | 신청 조건·체크리스트 정리`,
      body: [
        `안녕하세요. ${isRealEstate ? '최가네부동산 최이명 소장입니다.' : '오늘 꼭 챙겨두실 실무 정보를 정리해 드립니다.'}`,
        '',
        `오늘 기준으로 많이 검색되는 '${topic}' 내용을 현장 관점에서 핵심만 정리했습니다.`,
        '',
        '1. 오늘 나온 주요 소식',
        ...(bulletLines.length ? bulletLines : [`- ${topic}`]),
        '',
        '2. 바로 확인해 두실 실무 체크리스트',
        ...checklist.map(c => `- ${c}`),
        '',
        '3. 마무리 안내',
        isRealEstate
          ? `대구 상가·사무실·빌딩 임대나 매매 조건이 궁금하시면 편하게 연락 주세요.\n${brand} / www.choi114.com`
          : '도움이 되셨다면 글을 저장해 두시고, 궁금한 주제는 댓글로 남겨주세요.'
      ].join('\n'),
      tags: isRealEstate
        ? ['대구상가임대', '대구사무실임대', '수성구상가', '상가임대차', '최가네부동산']
        : ['소상공인지원금', '자영업정보', '정책자금', '창업체크리스트', '사업자절세']
    },
    tistoryAdsense: {
      title: `${topic} 핵심 정리 및 실무 체크리스트 (${kst.dateIso})`,
      seoMeta: `${topic} 관련 최신 기준, 신청·계약 전 확인사항과 실수하기 쉬운 포인트를 한눈에 정리했습니다.`,
      bodyMarkdown: [
        `## ${topic} 핵심 요약`,
        `${kst.dateKst} 기준 주요 이슈를 바탕으로 실무에서 꼭 확인할 내용만 정리했습니다.`,
        '',
        '<!-- ADSENSE_SLOT -->',
        '',
        '## 주요 보도 및 현황',
        ...(bulletLines.length ? bulletLines.map(b => `- ${b}`) : [`- ${topic}`]),
        '',
        '## 실전 체크리스트',
        ...checklist.map(c => `- ${c}`),
        '',
        '<!-- ADSENSE_SLOT -->',
        '',
        '## 자주 묻는 질문',
        '### Q. 세부 기준은 어디서 확인하나요?',
        '관할 구청, 소상공인시장진흥공단, 국세청 등 공식 홈페이지의 최신 공고문을 기준으로 확인하시는 것이 가장 안전합니다.'
      ].join('\n'),
      adPlacementTip: '첫 요약 아래(상단)와 체크리스트 아래(중하단) 2곳에 애드센스 반응형 광고를 배치하면 체류시간과 클릭률이 안정적입니다.',
      tags: isRealEstate ? ['대구상권', '상가임대차', '꼬마빌딩'] : ['소상공인지원금', '정책자금', '자영업절세']
    },
    threads: {
      posts: [
        `오늘 아침 꼭 체크할 이슈:\n"${topic}"\n\n현장에서 바로 써먹을 핵심만 3줄로 정리해 둡니다.`,
        `최근 보도 핵심:\n${bulletLines.slice(0, 2).join('\n') || topic}`,
        `실무 체크리스트:\n${checklist.slice(0, 3).map((c, i) => `${i + 1}. ${c}`).join('\n')}`,
        isRealEstate
          ? '대구 상가·사무실·빌딩 조건 비교나 현장 확인이 필요하시면 편하게 문의해 주세요. (choi114.com)'
          : '놓치기 쉬운 지원금·창업 실무 체크표, 저장해 두시고 필요할 때 바로 꺼내 보세요.'
      ]
    },
    instagram: {
      slides: [
        { slideNo: 1, headline: topic.slice(0, 28), body: `${kst.dateKst} 핵심 실무 요약` },
        { slideNo: 2, headline: '오늘의 핵심 포인트', body: bulletLines[0] || topic },
        { slideNo: 3, headline: '놓치기 쉬운 체크 1', body: checklist[0] },
        { slideNo: 4, headline: '놓치기 쉬운 체크 2', body: checklist[1] },
        { slideNo: 5, headline: '저장 후 바로 확인', body: isRealEstate ? '최가네부동산 010-3548-4000' : '저장하고 지인 사장님께 공유하세요' }
      ],
      caption: `${topic}\n\n${checklist.map(c => '• ' + c).join('\n')}\n\n${isRealEstate ? '문의: 최가네부동산 010-3548-4000 (www.choi114.com)' : '도움이 되셨다면 저장해 두세요.'}`,
      hashtags: isRealEstate ? ['#대구상가임대', '#대구사무실', '#수성구상가', '#최가네부동산'] : ['#소상공인지원금', '#자영업자', '#창업준비', '#절세팁']
    },
    kakaoBrief: `[${kst.dateKst}] ${topic}\n\n• ${checklist[0]}\n• ${checklist[1]}\n\n${isRealEstate ? '관련해 궁금하신 점은 편하게 연락 주세요. 최가네부동산 010-3548-4000' : '참고해 두셨다가 필요하실 때 바로 활용해 보세요.'}`
  };
}

async function generateWithGemini(track, topic, headlines, kst) {
  if (!GEMINI_API_KEY) return null;
  const isRealEstate = track === 'realestate';
  const prompt = [
    '당신은 한국 부동산·1인 수익화 콘텐츠 실무 에디터입니다.',
    `기준일: ${kst.dateKst}`,
    `트랙: ${isRealEstate ? '대구 상가·사무실·빌딩 중개 본업 (최가네부동산 최이명 소장 · 010-3548-4000 · www.choi114.com)' : '투잡 수익형 정보 채널 (소상공인 지원금·창업·절세·애드센스 고단가 키워드)'}`,
    `주제: ${topic}`,
    '참고 뉴스 헤드라인:',
    ...headlines.map((h, i) => `${i + 1}. [${h.dateStr}] ${h.title} (${h.publisher})`),
    '',
    '규칙:',
    '1. AI 상투어("엄선한", "살펴보겠습니다", "압도적", "완벽한", "물론입니다!", "최적의")와 과한 느낌표를 절대 쓰지 말고 담백한 "합니다/습니다" 실무체로 쓰세요.',
    '2. 확인되지 않은 법조문 번호나 가짜 통계를 지어내지 마세요.',
    '3. 스레드 각 글은 420자 이내로 4연타 작성하세요.',
    '4. 순수 JSON만 출력하세요: {"factSheet":{"summary":"","keyFacts":[""],"checklists":[""],"caution":""},"naverBlog":{"title":"","body":"","tags":[""]},"tistoryAdsense":{"title":"","seoMeta":"","bodyMarkdown":"","adPlacementTip":"","tags":[""]},"threads":{"posts":["","","",""]},"instagram":{"slides":[{"slideNo":1,"headline":"","body":""}],"caption":"","hashtags":[""]},"kakaoBrief":""}'
  ].join('\n');

  const models = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.1-flash-lite'];
  for (const model of models) {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 35000);
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 16384 }
        }),
        signal: ctrl.signal
      });
      if (!res.ok) continue;
      const json = await res.json();
      const parts = json?.candidates?.[0]?.content?.parts || [];
      const txt = parts.filter(p => p && !p.thought && typeof p.text === 'string').map(p => p.text).join('\n').trim();
      const cleaned = txt.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      const parsed = JSON.parse(cleaned.match(/\{[\s\S]*\}/)?.[0] || cleaned);
      if (parsed && parsed.naverBlog && parsed.threads) {
        return { model, data: parsed };
      }
    } catch (_) {
    } finally {
      clearTimeout(tid);
    }
  }
  return null;
}

async function publishThreadsChain(posts) {
  if (!THREADS_AUTO_PUBLISH || !THREADS_USER_ID || !THREADS_ACCESS_TOKEN) {
    return { published: false, reason: 'disabled_or_not_configured' };
  }
  const cleanPosts = (posts || []).map(p => String(p || '').trim().slice(0, 500)).filter(Boolean).slice(0, 4);
  if (!cleanPosts.length) return { published: false, reason: 'empty_posts' };

  const publishedIds = [];
  let replyToId = '';
  try {
    for (const text of cleanPosts) {
      const p1 = new URLSearchParams({ media_type: 'TEXT', text, access_token: THREADS_ACCESS_TOKEN });
      if (replyToId) p1.set('reply_to_id', replyToId);
      const r1 = await fetch(`https://graph.threads.net/v1.0/${encodeURIComponent(THREADS_USER_ID)}/threads`, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: p1.toString()
      });
      const d1 = await r1.json().catch(() => ({}));
      if (!r1.ok || !d1.id) return { published: false, reason: d1?.error?.message || 'create_failed', publishedIds };
      await new Promise(r => setTimeout(r, 1500));
      const p2 = new URLSearchParams({ creation_id: d1.id, access_token: THREADS_ACCESS_TOKEN });
      const r2 = await fetch(`https://graph.threads.net/v1.0/${encodeURIComponent(THREADS_USER_ID)}/threads_publish`, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: p2.toString()
      });
      const d2 = await r2.json().catch(() => ({}));
      if (!r2.ok || !d2.id) return { published: false, reason: d2?.error?.message || 'publish_failed', publishedIds };
      publishedIds.push(d2.id);
      replyToId = d2.id;
    }
    return { published: true, publishedIds };
  } catch (err) {
    return { published: false, reason: err.message, publishedIds };
  }
}

async function maybeSendResendEmail(subject, mdBody) {
  if (SKIP_EMAIL || !RESEND_API_KEY || !ADMIN_NOTIFY_EMAIL) return;
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: '최가네 콘텐츠공장 <onboarding@resend.dev>',
        to: [ADMIN_NOTIFY_EMAIL],
        subject,
        text: mdBody.slice(0, 18000)
      })
    });
  } catch (_) {}
}

async function main() {
  const kst = getKstNow();

  // Rotate side-hustle niche cleanly by weekday so daily revenue articles cover all high-CPC verticals!
  const sideNicheByDow = {
    1: { key: 'grant', label: '소상공인 지원금·정책자금', query: '("소상공인 지원금" OR "소상공인 정책자금" OR "창업 지원금") when:7d' },
    2: { key: 'tax', label: '사업자 세금·절세', query: '("개인사업자 세금" OR "부가가치세" OR "종합소득세" 절세) when:10d' },
    3: { key: 'startup', label: '자영업·창업 트렌드', query: '("자영업 창업" OR "소상공인 매출" OR "배달앱 수수료") when:7d' },
    4: { key: 'ai', label: 'AI 부업·1인 기업', query: '("AI 부업" OR "AI 자동화" OR "블로그 수익화" OR "스레드 마케팅") when:10d' },
    5: { key: 'grant', label: '소상공인 지원금·창업', query: '("소상공인 지원" OR "정부 지원금 신청" OR "소상공인 대출") when:7d' }
  };
  const sideCfg = sideNicheByDow[kst.dowIdx] || sideNicheByDow[1];

  const [reNews, shNews] = await Promise.all([
    fetchGoogleNewsRss(CUSTOM_TOPIC ? `${CUSTOM_TOPIC} when:14d` : '("대구 상권" OR "상가 공실" OR "상가임대차" OR "꼬마빌딩" OR "수성구 부동산") when:7d', 6),
    fetchGoogleNewsRss(sideCfg.query, 6)
  ]);

  const reTopic = CUSTOM_TOPIC || (reNews[0] ? reNews[0].title : '대구 상가·사무실 임대차 계약 전 필수 체크사항');
  const shTopic = shNews[0] ? shNews[0].title : `${sideCfg.label} 핵심 신청 조건과 체크리스트`;

  const [reGem, shGem] = await Promise.all([
    generateWithGemini('realestate', reTopic, reNews, kst),
    generateWithGemini('sidehustle', shTopic, shNews, kst)
  ]);

  const reOsmu = reGem ? reGem.data : buildFallbackOsmu('realestate', reTopic, reNews, kst);
  const shOsmu = shGem ? shGem.data : buildFallbackOsmu('sidehustle', shTopic, shNews, kst);
  const engine = (reGem || shGem) ? `Gemini (${(reGem || shGem).model})` : 'RSS 자동 정리 (GitHub Secrets에 GEMINI_API_KEY 등록 시 AI 원고 자동 확장)';

  const threadsResult = await publishThreadsChain(reOsmu?.threads?.posts || []);

  const draftPayload = {
    dateIso: kst.dateIso,
    dateKst: kst.dateKst,
    generatedAt: kst.generatedAt,
    engine,
    threadsPublished: Boolean(threadsResult.published),
    threadsPublishInfo: threadsResult,
    realestate: {
      niche: 'realestate',
      topic: reTopic,
      headlines: reNews.slice(0, 5),
      osmu: reOsmu
    },
    sidehustle: {
      niche: sideCfg.key,
      nicheLabel: sideCfg.label,
      topic: shTopic,
      headlines: shNews.slice(0, 5),
      osmu: shOsmu
    }
  };

  fs.mkdirSync(path.dirname(DRAFT_JSON_PATH), { recursive: true });
  fs.writeFileSync(DRAFT_JSON_PATH, JSON.stringify(draftPayload, null, 2) + '\n', 'utf8');

  const issueTitle = `[아침 7시 콘텐츠 공장] ${kst.dateKst} 부동산·투잡 4채널 원고 배달`;
  const mdLines = [
    `# 🌅 ${issueTitle}`,
    '',
    `- **생성 시각**: ${kst.generatedAt}`,
    `- **생성 엔진**: ${engine}`,
    `- **관리자 바로 열기**: https://www.choi114.com/admin (💰 콘텐츠·투잡 공장 탭에서 1클릭 복사·발행 가능)`,
    `- **스레드 자동 발행**: ${threadsResult.published ? `✅ 완료 (${threadsResult.publishedIds.length}연타)` : '대기 (관리자 화면에서 1클릭 발행 가능)'}`,
    '',
    '---',
    `## 1. 🏠 부동산 본업 트랙: ${reTopic}`,
    '',
    '### 📝 네이버 블로그 초안',
    `**제목**: ${reOsmu?.naverBlog?.title || reTopic}`,
    '',
    reOsmu?.naverBlog?.body || '',
    '',
    '### 🧵 스레드 4연타',
    ...((reOsmu?.threads?.posts || []).map((p, i) => `**${i + 1}번 글**\n${p}\n`)),
    '',
    '---',
    `## 2. 💰 투잡 수익형 트랙 (${sideCfg.label}): ${shTopic}`,
    '',
    '### 💰 티스토리·워드프레스 (구글 애드센스용)',
    `**제목**: ${shOsmu?.tistoryAdsense?.title || shTopic}`,
    '',
    shOsmu?.tistoryAdsense?.bodyMarkdown || '',
    '',
    '### 🧵 스레드 4연타',
    ...((shOsmu?.threads?.posts || []).map((p, i) => `**${i + 1}번 글**\n${p}\n`))
  ];
  const mdBody = mdLines.join('\n');
  fs.writeFileSync(REPORT_MD_PATH, mdBody, 'utf8');

  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `title=${issueTitle}\n`);
  }

  await maybeSendResendEmail(issueTitle, mdBody);
  console.log(`✅ Generated daily content factory draft: ${DRAFT_JSON_PATH}`);
  console.log(`   Real Estate: ${reTopic}`);
  console.log(`   Side-Hustle: ${shTopic}`);
  console.log(`   Engine: ${engine}`);
}

main().catch((err) => {
  console.error('❌ daily-content-factory failed:', err);
  process.exit(1);
});
