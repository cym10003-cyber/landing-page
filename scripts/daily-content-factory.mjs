#!/usr/bin/env node
// ============================================================================
// Daily 07:00 KST Copyright-Safe Original Content Factory (v2)
// - Track 1 (본업): 100% 자체 보유 매물 DB(268+건) 실데이터 통계 기반 대구 상권 리포트
// - Track 2 (투잡): 고단가(CPC) 자체 실무 가이드 캘린더 (공식 기관 링크·계산식·비교표)
// - 외부 뉴스 기사 본문·제목 무단 복제 금지 (트렌드는 출처 링크 참고용으로만 분리)
// - 자체 저작권·AI 말투 자가검증(auditDraftQuality) 내장
// Zero npm dependencies — runs cleanly on Node 22 in GitHub Actions or locally.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';

const REPO_ROOT = process.cwd();
const DRAFT_JSON_PATH = path.join(REPO_ROOT, 'data', 'daily-content-draft.json');
const LOCAL_POSTS_PATH = path.join(REPO_ROOT, 'data', 'posts.json');
const GEMINI_CFG_PATH = path.join(REPO_ROOT, 'config', 'gemini-models.json');
const REPORT_MD_PATH = process.env.REPORT_PATH || '/tmp/daily-content-report.md';

const ASSETS_POSTS_URL = 'https://raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main/data/posts.json';
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const THREADS_USER_ID = (process.env.THREADS_USER_ID || '').trim();
const THREADS_ACCESS_TOKEN = (process.env.THREADS_ACCESS_TOKEN || '').trim();
const THREADS_AUTO_PUBLISH = String(process.env.THREADS_AUTO_PUBLISH || 'false').toLowerCase() === 'true';
const CUSTOM_TOPIC = (process.env.CUSTOM_TOPIC || '').trim();
const RESEND_API_KEY = (process.env.RESEND_API_KEY || '').trim();
const ADMIN_NOTIFY_EMAIL = (process.env.ADMIN_NOTIFY_EMAIL || 'cym10003@naver.com').trim();
const SKIP_EMAIL = String(process.env.SKIP_EMAIL || 'false').toLowerCase() === 'true';
const GITHUB_EVENT_NAME = (process.env.GITHUB_EVENT_NAME || '').trim();
const DEDUP_IF_SENT = String(process.env.DEDUP_IF_SENT || 'false').toLowerCase() === 'true';

const ADVERTORIAL_OR_SPAM_RE = /위기브|고향사랑기부|수강생\s*모집|특강\s*모집|세미나\s*모집|무료\s*상담\s*이벤트|할인\s*쿠폰|프로모션|오픈\s*기념|출시\s*기념|선착순\s*모집|브랜드\s*대상|어워즈|국민배우|연예인|아이돌|가수|방송인|인플루언서|프로야구|연예|드라마|예능|부고|인사발령|화보|포토뉴스|MOU\s*체결|장관상\s*수상|표창\s*수상|봉사활동|기부금|나눔\s*행사|^\[(?:패트롤|동정|인사|부고|포토|사진|영상|알림|단신|게시판|모집|AD|광고|PR)\]/i;
const SPAM_PUBLISHER_RE = /위기브|와디즈|텀블벅|PR뉴스와이어|뉴스와이어|보도자료/i;
const AI_CLICHE_RE = /엄선한|살펴보겠습니다|압도적|완벽한|파괴적인|최적화되어|물론입니다!|늘\s*든든한|0순위\s*강력\s*추천|100점\s*만점/g;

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
  const startOfYear = Date.UTC(yyyy, 0, 1);
  const weekOfYear = Math.floor((kst.getTime() - startOfYear) / (7 * 86400000));
  return {
    yyyy,
    mm,
    dd,
    dateIso: `${yyyy}-${mm}-${dd}`,
    dateKst: `${yyyy}.${mm}.${dd}(${dowNames[dowIdx]})`,
    monthLabel: `${yyyy}년 ${Number(mm)}월`,
    generatedAt: `${yyyy}-${mm}-${dd} ${hh}:${mi} KST`,
    dowIdx,
    weekOfYear
  };
}

// Strip XML/HTML tags FIRST, then decode entities cleanly
function decodeXmlSafe(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

async function fetchWithTimeout(url, opts = {}, timeoutMs = 10000) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(tid);
  }
}

async function fetchFilteredTrends(query, isRealEstate, limit = 4) {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=ko&gl=KR&ceid=KR:ko`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { 'User-Agent': 'Choi114MarketPulse/2.0 (+https://www.choi114.com)' }
    }, 9000);
    if (!res.ok) return [];
    const xml = await res.text();
    const re = /<item>([\s\S]*?)<\/item>/g;
    const seen = new Set();
    const items = [];
    let m;
    while ((m = re.exec(xml)) !== null && items.length < limit) {
      const block = m[1];
      const rawTitle = decodeXmlSafe((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');
      const link = ((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '').trim();
      const pubDate = ((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '').trim();
      const rawSrc = decodeXmlSafe((block.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1] || '');
      if (!rawTitle) continue;
      let title = rawTitle;
      let publisher = rawSrc || '언론보도';
      const dash = rawTitle.lastIndexOf(' - ');
      if (dash > 8) {
        title = rawTitle.slice(0, dash).trim();
        if (!rawSrc) publisher = rawTitle.slice(dash + 3).trim();
      }
      if (ADVERTORIAL_OR_SPAM_RE.test(title) || SPAM_PUBLISHER_RE.test(publisher)) continue;
      if (isRealEstate) {
        if (/(?:양구군?|화천군?|인제군?|강원|충북|충남|전북|전남|경남|제주|부산|광주|대전|인천|세종|울산|군산|여수|목포|순천|전주|청주|춘천|강릉|원주|속초|수원|용인|성남|고양|화성|평택|창원|포항|구미)/.test(title) && !/대구|경산|전국/.test(title)) continue;
        if (/신사동.*빌딩|강남.*연예인|국민배우|연예인.*건물/.test(title)) continue;
        if (!/(?:대구|경산|수성구|상가|사무실|오피스|임대차|권리금|공실|부동산|건물|빌딩|금리|임대료|보증금)/.test(title)) continue;
      }
      const key = title.replace(/[^가-힣a-zA-Z0-9]/g, '').slice(0, 16);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const dateStr = pubDate ? new Date(pubDate).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' }) : '';
      items.push({ title, publisher, link, dateStr });
    }
    return items;
  } catch (_) {
    return [];
  }
}

// ============================================================================
// PROPRIETARY DAEGU LISTINGS ANALYZER (100% 최가네부동산 자체 실데이터 — 저작권 0% 이슈)
// ============================================================================
function parseKoreanManwon(raw) {
  const s = String(raw || '').replace(/,/g, '').replace(/\s+/g, '');
  if (!s) return 0;
  let total = 0;
  const eok = s.match(/([0-9]+(?:\.[0-9]+)?)억/);
  if (eok) total += parseFloat(eok[1]) * 10000;
  const afterEok = eok ? s.slice(s.indexOf(eok[0]) + eok[0].length) : s;
  const cheon = afterEok.match(/([0-9]+(?:\.[0-9]+)?)천/);
  if (cheon) {
    total += parseFloat(cheon[1]) * 1000;
  } else {
    const man = afterEok.match(/([0-9]+(?:\.[0-9]+)?)만/);
    if (man) total += parseFloat(man[1]);
    else if (eok) {
      const rem = afterEok.match(/^([0-9]{1,4})/);
      if (rem) total += parseFloat(rem[1]);
    } else {
      const num = s.match(/([0-9]+(?:\.[0-9]+)?)/);
      if (num) total += parseFloat(num[1]);
    }
  }
  return Math.round(total);
}

function fmtManwon(val) {
  const n = Math.round(Number(val) || 0);
  if (n <= 0) return '문의';
  if (n >= 10000) {
    const eok = Math.floor(n / 10000);
    const rem = n % 10000;
    return rem > 0 ? `${eok}억 ${rem.toLocaleString()}만 원` : `${eok}억 원`;
  }
  return `${n.toLocaleString()}만 원`;
}

function median(arr) {
  const nums = arr.filter(n => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (!nums.length) return 0;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 === 1 ? nums[mid] : Math.round((nums[mid - 1] + nums[mid]) / 2);
}

async function loadOwnPublicListings() {
  let posts = null;
  try {
    const res = await fetchWithTimeout(`${ASSETS_POSTS_URL}?t=${Date.now()}`, {
      headers: { 'User-Agent': 'Choi114ContentFactory/2.0' }
    }, 10000);
    if (res.ok) posts = await res.json();
  } catch (_) {}
  if (!Array.isArray(posts) && fs.existsSync(LOCAL_POSTS_PATH)) {
    try { posts = JSON.parse(fs.readFileSync(LOCAL_POSTS_PATH, 'utf8')); } catch (_) {}
  }
  if (!Array.isArray(posts)) return [];

  return posts
    .filter(p => p && !p.isPrivate && (!p.category || p.category === '매물리스트'))
    .map(p => {
      const raw = String(p.content || '').split(/주요\s*중개\s*이력|개업공인중개사/)[0] || '';
      const plain = raw.replace(/!\[[^\]]*\]\([^)]+\)/g, '').replace(/<[^>]+>/g, ' ');
      const title = String(p.title || '').trim();
      const propNo = (title + ' ' + plain).match(/매물\s*번호\s*[:：]?\s*([0-9]{3,5})/)?.[1] || String(p.id || '').slice(-4);
      const guMatch = `${p.address || ''} ${title} ${plain.slice(0, 300)}`.match(/(수성구|중구|동구|서구|남구|북구|달서구|달성군|경산시?)/);
      const gu = guMatch ? (guMatch[1] === '경산' ? '경산시' : guMatch[1]) : '대구';
      const depRaw = plain.match(/보증금\s*[:：]\s*([^\n]+)/)?.[1] || '';
      const rentRaw = plain.match(/(?:월세|임대료)\s*[:：]\s*([^\n]+)/)?.[1] || '';
      const saleRaw = plain.match(/매매가\s*[:：]\s*([^\n]+)/)?.[1] || '';
      const pyRaw = plain.match(/전용\s*면적\s*[:：]\s*([^\n]+)/)?.[1]
        || plain.match(/연면적\s*[:：]\s*([^\n]+)/)?.[1]
        || plain.match(/(?:^|\n)\s*✅?\s*면적\s*[:：]\s*([^\n]+)/)?.[1] || '';
      const floorRaw = plain.match(/해당\s*층수?\s*[:：]\s*([^\n]+)/)?.[1] || '';
      const parkRaw = plain.match(/주차\s*[:：]\s*([^\n]+)/)?.[1] || '';
      const deposit = parseKoreanManwon(depRaw);
      const rent = parseKoreanManwon(rentRaw);
      const salePrice = parseKoreanManwon(saleRaw);
      let pyeong = 0;
      const pm = pyRaw.match(/([0-9]+(?:\.[0-9]+)?)\s*평/) || title.match(/([0-9]+(?:\.[0-9]+)?)\s*평/);
      if (pm) pyeong = Math.round(parseFloat(pm[1]) * 10) / 10;
      else {
        const sqm = pyRaw.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:㎡|m2)/i);
        if (sqm) pyeong = Math.round((parseFloat(sqm[1]) / 3.305785) * 10) / 10;
      }
      const isSale = /매매/.test(plain.match(/거래\s*형태\s*[:：]\s*([^\n]+)/)?.[1] || '') || (salePrice > 0 && rent === 0);
      const isNoPremium = /무권리|권리금\s*(?:\([^)]*\))?\s*[:：]\s*(?:없음|0원?|무권리)/.test(title + ' ' + plain);
      const hasInterior = /인테리어\s*완비|시설\s*완비|풀인테리어/.test(title + ' ' + plain);
      const rentPerPyeong = (!isSale && rent > 0 && pyeong > 0) ? Math.round((rent / pyeong) * 10) / 10 : 0;
      const sqm = pyeong > 0 ? Math.round(pyeong * 3.3058 * 10) / 10 : 0;
      const imgMd = String(p.content || '').match(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/);
      const imgHtml = String(p.content || '').match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
      const rawPhoto = (imgMd && imgMd[1]) || (imgHtml && imgHtml[1]) || (p.image && /^https?:\/\//i.test(p.image) ? p.image : '');
      const photoUrl = rawPhoto ? rawPhoto.replace(/raw\.githubusercontent\.com\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)\/main\//g, 'cdn.jsdelivr.net/gh/$1/$2@main/') : '';
      return {
        id: String(p.id),
        propNo,
        title,
        gu,
        address: String(p.address || gu).trim(),
        isSale,
        deposit,
        rent,
        salePrice,
        pyeong,
        sqm,
        photoUrl,
        rentPerPyeong,
        isNoPremium,
        hasInterior,
        floor: floorRaw.replace(/\([^)]*\)/g, '').trim().slice(0, 18) || '-',
        parking: parkRaw.trim().slice(0, 22) || '현장 확인',
        url: `https://www.choi114.com/news-detail?id=${p.id}`
      };
    });
}

function selectDailyRealEstateFocus(listings, kst) {
  const focuses = [
    {
      key: 'suseong_office',
      topic: `${kst.monthLabel} 대구 수성구 상가·사무실 실매물 임대 시세와 계약 체크포인트`,
      shortLabel: '대구 수성구 상가·사무실 시황',
      filter: l => !l.isSale && l.gu === '수성구' && l.rent > 0 && l.pyeong >= 15,
      angle: '수성구 범어·만촌·시지 일대 실제 등록된 상가·사무실 보증금·월세·평당 임대료 분포와 현장 체크 기준'
    },
    {
      key: 'no_premium',
      topic: `${kst.monthLabel} 대구 무권리·시설완비 상가·사무실 초기비용 절감 실무 분석`,
      shortLabel: '대구 무권리·시설완비 상가 분석',
      filter: l => !l.isSale && l.isNoPremium && l.rent > 0 && l.pyeong >= 15,
      angle: '권리금 부담을 줄이려는 창업자·법인 담당자를 위한 대구 무권리 실매물 조건과 원상복구 특약 주의점'
    },
    {
      key: 'junggu_donggu',
      topic: `${kst.monthLabel} 대구 중구·동대구역(동구) 역세권 사무실·상가 임대 조건 비교`,
      shortLabel: '중구·동대구역 역세권 임대 비교',
      filter: l => !l.isSale && (l.gu === '중구' || l.gu === '동구') && l.rent > 0 && l.pyeong >= 15,
      angle: '반월당·동성로·동대구역권 사무실·상가의 평당 월세·주차 조건 비교와 법인 이전 실무 기준'
    },
    {
      key: 'dalseo_gyeongsan',
      topic: `${kst.monthLabel} 대구 달서구·서구·경산 상가·사무실 임대 시세와 업종별 입지 기준`,
      shortLabel: '달서구·경산 상권 실매물 분석',
      filter: l => !l.isSale && ['달서구', '서구', '남구', '북구', '경산시'].includes(l.gu) && l.rent > 0 && l.pyeong >= 15,
      angle: '수성구 외곽 및 달서·경산권 가성비 상가·사무실의 평당 임대료와 업종 인허가 체크포인트'
    },
    {
      key: 'building_sale',
      topic: `${kst.monthLabel} 대구 상가건물·통건물·꼬마빌딩 매매 호가와 수익률 검토 기준`,
      shortLabel: '대구 상가건물·빌딩 매매 분석',
      filter: l => l.isSale && l.salePrice >= 30000,
      angle: '대구 등록 수익형 상가건물·사옥용 통건물 매매 시 표면수익률 외 실수익률·명도·세무 점검 기준'
    }
  ];

  // Rotate Monday(1)..Friday(5), weekend falls back to 0/1 cleanly
  const idx = (kst.dowIdx >= 1 && kst.dowIdx <= 5) ? (kst.dowIdx - 1) : (kst.dowIdx === 6 ? 1 : 0);
  const chosen = focuses[idx];
  const matched = listings.filter(chosen.filter);
  const pool = matched.length >= 3 ? matched : listings.filter(l => !l.isSale && l.rent > 0);
  const isSaleFocus = chosen.key === 'building_sale' && matched.length >= 3;

  const rents = pool.map(l => l.rent).filter(Boolean);
  const deps = pool.map(l => l.deposit).filter(Boolean);
  const rpp = pool.map(l => l.rentPerPyeong).filter(n => n > 0 && n < 50);
  const sales = pool.map(l => l.salePrice).filter(Boolean);
  const pyeongs = pool.map(l => l.pyeong).filter(Boolean);
  const noPremCnt = pool.filter(l => l.isNoPremium).length;
  const interiorCnt = pool.filter(l => l.hasInterior).length;

  // Pick 3 representative listings spanning compact / mid / large sizes
  const sortedBySize = [...pool].filter(l => l.pyeong > 0).sort((a, b) => a.pyeong - b.pyeong);
  const picks = [];
  if (sortedBySize.length >= 3) {
    picks.push(sortedBySize[Math.floor(sortedBySize.length * 0.25)]);
    picks.push(sortedBySize[Math.floor(sortedBySize.length * 0.55)]);
    picks.push(sortedBySize[Math.floor(sortedBySize.length * 0.85)]);
  } else {
    picks.push(...pool.slice(0, 3));
  }

  const allRentals = listings.filter(l => !l.isSale && l.rent > 0);
  const allNoPremRatio = allRentals.length ? Math.round((allRentals.filter(l => l.isNoPremium).length / allRentals.length) * 100) : 0;

  return {
    focus: chosen,
    isSaleFocus,
    totalPublicCount: listings.length,
    segmentCount: pool.length,
    medianDeposit: median(deps),
    medianRent: median(rents),
    medianRentPerPyeong: rpp.length ? median(rpp.map(v => Math.round(v * 10))) / 10 : 0,
    medianSalePrice: median(sales),
    medianPyeong: pyeongs.length ? median(pyeongs.map(v => Math.round(v * 10))) / 10 : 0,
    noPremiumRatio: chosen.key === 'no_premium' ? allNoPremRatio : (pool.length ? Math.round((noPremCnt / pool.length) * 100) : 0),
    interiorRatio: pool.length ? Math.round((interiorCnt / pool.length) * 100) : 0,
    picks
  };
}

// ============================================================================
// ORIGINAL HIGH-CPC SIDE-HUSTLE GUIDE LIBRARY (100% 자체 집필, 광고성 기사 0%)
// ============================================================================
function getDailySideHustleBlueprint(kst) {
  const blueprints = [
    {
      niche: 'grant',
      nicheLabel: '소상공인 지원금·정책자금',
      topic: `${kst.monthLabel} 소상공인 정책자금 직접대출·대리대출 조건 비교와 신청 전 점검표`,
      summary: '소상공인시장진흥공단 정책자금은 공단 직접대출과 시중은행 대리대출에 따라 심사 절차, 보증서 필요 여부, 자금 소진 속도가 다릅니다.',
      officialLinks: [
        { name: '소상공인정책자금 공식 포털', url: 'https://ols.semas.or.kr' },
        { name: '소상공인24 통합지원 플랫폼', url: 'https://www.sbiz24.kr' },
        { name: '기업마당(지자체 지원사업)', url: 'https://www.bizinfo.go.kr' }
      ],
      tableMd: [
        '| 구분 | 공단 직접대출 | 은행 대리대출(보증서) |',
        '| :--- | :--- | :--- |',
        '| 심사 주체 | 소상공인시장진흥공단 직접 심사 | 지역신용보증재단 + 시중은행 |',
        '| 주요 대상 | 저신용·업력별 특화·재도전 등 정책 트랙 | 일반 경영안정자금·지자체 이차보전 연계 |',
        '| 핵심 준비물 | 국세·지방세 완납, 매출 증빙, 사업계획 요약 | 보증심사 서류, 임대차계약서, 재무/부가세 자료 |',
        '| 주의 포인트 | 분기·월별 예산 선착순 조기 마감 빈번 | 보증료 및 지자체 이자지원(이차보전) 중복 확인 |'
      ].join('\n'),
      keyFacts: [
        '국세·지방세 체납이 단 1만 원이라도 있으면 정책자금 접수가 즉시 반려되므로 신청 1주일 전 홈택스·위택스 완납증명서를 먼저 발급해야 합니다.',
        '공단 직접대출은 공고 당일 오전 중 예산이 마감되는 경우가 많아 소상공인정책자금 사이트 사전 회원가입과 공동인증서 등록이 필수입니다.',
        '중앙정부 자금 외에 대구광역시 등 지자체 경영안정자금(이차보전 1.5~2.5%p 지원)을 병행하면 실제 이자 부담을 낮출 수 있습니다.',
        '신규 창업 1년 미만 사업자는 부가세 과세표준증명원 대신 카드매출·현금영수증 집계표와 사업장 임대차계약서로 영업 실적을 소명합니다.'
      ],
      checklists: [
        '국세·지방세 납세증명서(완납증명서) 유효기간 확인',
        '부가가치세 과세표준증명원 또는 최근 3개월 매출 증빙 준비',
        '사업장 임대차계약서 사본 및 사업자등록증명원 구비',
        '소상공인24·기업마당에서 관할 지자체 이차보전 공고 동시 확인'
      ],
      faqs: [
        { q: '기존 은행 대출이 있어도 정책자금 신청이 가능한가요?', a: '가능합니다. 다만 기존 정책자금 잔액과 신용보증재단 보증 한도 합산 기준을 적용하므로, 소상공인정책자금 포털 또는 관할 지역신보에서 잔여 한도를 먼저 조회해야 합니다.' },
        { q: '예산 마감 전에 놓치지 않으려면 언제 확인해야 하나요?', a: '통상 매월 초 또는 분기 시작일(1월·4월·7월·10월) 전후로 공고가 올라오므로, 매월 마지막 주에 소상공인24와 지자체 공고를 미리 확인해 두는 것이 안전합니다.' }
      ],
      tags: ['소상공인정책자금', '소상공인지원금', '자영업자대출', '이차보전', '소상공인24']
    },
    {
      niche: 'tax',
      nicheLabel: '사업자 세금·절세',
      topic: `${kst.monthLabel} 개인사업자 부가가치세·종합소득세 경비처리 누락 방지 실무 체크표`,
      summary: '개인사업자가 세금을 과다 납부하는 가장 흔한 원인은 적격증빙(세금계산서·현금영수증·사업용 카드) 누락과 사업용 계좌 미분리입니다.',
      officialLinks: [
        { name: '국세청 홈택스', url: 'https://www.hometax.go.kr' },
        { name: '국세법령정보시스템', url: 'https://txsi.hometax.go.kr' }
      ],
      tableMd: [
        '| 지출 항목 | 부가세 매입세액 공제 | 종소세 필요경비 인정 | 필수 증빙 |',
        '| :--- | :---: | :---: | :--- |',
        '| 상가 월세·공용관리비 | 가능 (세금계산서) | 가능 | 전자세금계산서 |',
        '| 인테리어·집기·비품 | 가능 | 가능 (감가상각/비용) | 세금계산서·사업용카드 |',
        '| 전기·수도·통신·가스요금 | 가능 (사업자 전환 시) | 가능 | 사업자용 청구서 |',
        '| 거래처 경조사비(건당 20만 이하) | 불가 | 가능 (접대비 한도 내) | 청첩장·부고장 + 이체내역 |'
      ].join('\n'),
      keyFacts: [
        '홈택스에 사업용 신용카드와 사업용 계좌를 미리 등록해 두면 매입 내역이 자동 집계되어 신고 시 누락 위험이 크게 줄어듭니다.',
        '상가 임대인이 간이과세자이거나 미등록인 경우 세금계산서 발급이 불가해 부가세 공제는 안 되더라도, 임대차계약서와 계좌이체 내역으로 종소세 필요경비 처리는 가능합니다.',
        '전기·도시가스·인터넷 요금은 개업 직후 고객센터에 사업자등록번호를 등록해 두어야 매달 세금계산서 형태로 부가세 매입공제를 받을 수 있습니다.',
        '노란우산공제는 사업소득 금액 구간에 따라 연간 최대 500만~600만 원 소득공제 혜택과 압류금지 보호 기능이 있어 자영업자 절세 수단으로 활용도가 높습니다.'
      ],
      checklists: [
        '홈택스 [사업용 신용카드] 등록 및 개인 소비와 결제 수단 분리',
        '한전·도시가스·통신사 명의/사업자번호 등록 여부 점검',
        '인테리어·설비 계약 시 부가세 포함 여부와 세금계산서 발행 시점 확인',
        '부가세 신고(1월·7월) 및 종소세 신고(5월) 전 월별 매출·매입 장부 대조'
      ],
      faqs: [
        { q: '간이과세자로 시작하면 무조건 유리한가요?', a: '초기 인테리어·설비 투자금이 크다면 일반과세자가 부가가치세 매입세액 환급을 받을 수 있어 유리할 수 있습니다. 초기 시설비와 주 고객층(B2B 세금계산서 요구 여부)을 함께 계산해야 합니다.' },
        { q: '현금으로 결제한 소액 소모품은 경비 처리가 안 되나요?', a: '지출증빙용 현금영수증(사업자등록번호 발급)을 받으면 부가세 공제와 종소세 경비 처리가 모두 가능합니다. 3만 원 이하 영수증도 보관하면 종소세 경비로 반영할 수 있습니다.' }
      ],
      tags: ['개인사업자절세', '부가가치세신고', '종합소득세경비처리', '사업용카드', '노란우산공제']
    },
    {
      niche: 'startup',
      nicheLabel: '자영업·창업·매장 운영',
      topic: `${kst.monthLabel} 상가 창업 전 월 고정비와 손익분기점(BEP) 계산법 실전 가이드`,
      summary: '창업 실패의 상당수는 예상 매출을 낙관적으로 잡고, 월세 외 숨은 고정비(부가세·관리비·카드수수료·배달수수료·감가상각)를 빼먹는 데서 시작됩니다.',
      officialLinks: [
        { name: '소상공인 상권정보시스템', url: 'https://sg.sbiz.or.kr' },
        { name: '소상공인시장진흥공단 창업가이드', url: 'https://www.semas.or.kr' }
      ],
      tableMd: [
        '| 비용 구분 | 포함 항목 | 실무 점검 기준 |',
        '| :--- | :--- | :--- |',
        '| 점포 고정비 | 월세 + 부가세 10% + 공용·개별관리비 | 매출 대비 10~15% 이내 권장 |',
        '| 인건비·4대보험 | 직원 급여 + 주휴수당 + 퇴직금 충당 | 매출 대비 20~25% 이내 관리 |',
        '| 변동비(원가·수수료) | 식자재/상품 원가 + 카드·배달앱 수수료 | 공헌이익률 = 1 - 변동비율 |',
        '| 초기 투자 회수 | 보증금 외 인테리어·장비·권리금 | 최소 18~24개월 내 회수 목표 |'
      ].join('\n'),
      keyFacts: [
        '손익분기점 매출 공식은 [월 고정비 합계 ÷ (1 - 변동비율)]입니다. 예를 들어 월 고정비가 600만 원이고 원가·수수료 등 변동비율이 40%라면 월 매출 1,000만 원을 넘어야 본전입니다.',
        '상가 월세 300만 원(부가세 별도)에 공용관리비 50만 원, 전기·수도·냉난방비 40만 원이 붙으면 실제 점포 유지비는 월 420만 원으로 40% 더 커집니다.',
        '개업 후 최소 6개월간 적자를 버틸 운전자금(월 고정비 × 6개월)을 초기 인테리어 예산과 별도로 떼어 두어야 폐업 위기를 넘길 수 있습니다.',
        '계약 전 소상공인 상권정보시스템(sg.sbiz.or.kr)에서 반경 500m 동종 업소 밀도와 폐업 추이를 교차 확인하는 습관이 안전합니다.'
      ],
      checklists: [
        '월세·부가세·관리비·공과금을 합산한 실제 점포 고정비 계산',
        '변동비율(원가+수수료) 반영한 일·월 손익분기점(BEP) 매출 산출',
        '초기 시설비 외 6개월 치 비상 운전자금 별도 확보',
        '임대차 계약 전 업종 인허가·정화조·주차·렌트프리 조건 사전 확인'
      ],
      faqs: [
        { q: '매출 대비 적정 임대료 비중은 어느 정도인가요?', a: '업종마다 다르지만 음식점·카페 등 소매업은 매출의 10~15% 이내, 객단가가 높은 병의원·전문 서비스업은 10~18% 선을 넘지 않게 설계하는 편이 안정적입니다.' },
        { q: '무권리 상가와 권리금 있는 상가 중 어느 쪽이 유리한가요?', a: '무권리 상가는 초기 현금 유출이 적지만 인테리어·설비비와 상권 안착 기간이 필요합니다. 권리금 상가는 기존 매출·단골 승계 여부를 POS 실매출 자료로 검증한 뒤 비교해야 합니다.' }
      ],
      tags: ['자영업창업', '손익분기점계산', '상가월고정비', '창업비용체크', '상권분석']
    },
    {
      niche: 'ai',
      nicheLabel: 'AI 부업·1인 기업',
      topic: `${kst.monthLabel} 1인 사업자가 AI 글쓰기 자동화할 때 저품질·저작권 피하는 4단계 루틴`,
      summary: 'AI로 남의 뉴스를 그대로 베끼거나 뻔한 말투를 양산하면 저작권 분쟁과 검색 저품질로 이어집니다. 자체 데이터·현장 메모·말투 사전(voice.md) 결합이 핵심입니다.',
      officialLinks: [
        { name: '한국저작권위원회 저작권 상담', url: 'https://www.copyright.or.kr' },
        { name: '네이버 검색어드바이저 가이드', url: 'https://searchadvisor.naver.com' }
      ],
      tableMd: [
        '| 단계 | 잘못된 AI 자동화 (저품질·위험) | 정교한 1인 수익화 루틴 (안전·고효율) |',
        '| :--- | :--- | :--- |',
        '| 1. 소재 선정 | 남의 기사 제목·본문 그대로 복붙 | 내 현장 상담·자체 데이터·공식 공고 기반 |',
        '| 2. 팩트 정리 | 검증 없는 가짜 통계·법조문 생성 | 공식 기관 링크·실제 계산식·체크표 정리 |',
        '| 3. 문체 적용 | 기계적인 번역체·과장 수식어 도배 | 나만의 말투 사전(voice.md) + 금지어 필터 |',
        '| 4. 다채널 배포 | 복붙 동일 문구 도배 | 네이버(경험)·티스토리(표/FAQ)·스레드(3줄 요약) 분리 |'
      ].join('\n'),
      keyFacts: [
        '언론사 기사의 제목·문장 구조·고유 표현을 그대로 복사해 블로그나 전자책에 쓰면 저작권법 및 부정경쟁방지법 분쟁 소지가 발생합니다.',
        '검색 엔진(네이버 C-Rank·구글 E-E-A-T)은 복제 요약글보다 실제 현장 사례, 직접 만든 비교표, 구체적 계산 예시가 들어간 1차 경험 문서를 상위 노출합니다.',
        '하나의 검증된 주제를 정리할 때 ① 팩트·계산표 먼저 고정 → ② 플랫폼별 문법(블로그·애드센스·스레드)으로 변환 → ③ AI 상투어 제거 순서를 밟으면 작업 시간이 70% 이상 줄어듭니다.',
        '쿠팡 파트너스·제휴 링크를 넣을 때는 본문 최상단 또는 하단에 공정거래위원회 권장 대가성 문구를 빠짐없이 명시해야 계정 정지와 과태료를 피할 수 있습니다.'
      ],
      checklists: [
        '외부 기사 문장·제목 복붙 여부 확인 (100% 자체 문장 재구성)',
        '내 현장 메모·실제 숫자·공식 기관 출처 2개 이상 포함',
        '기계적인 AI 번역체·과장 수식어 0건 검수',
        '제휴 링크 사용 시 공정위 경제적 이해관계 고지 문구 확인'
      ],
      faqs: [
        { q: 'AI로 쓴 글을 그대로 올려도 애드센스 승인이 나나요?', a: '단순 AI 번역·요약 글은 "가치가 낮은 콘텐츠"로 거절되는 경우가 많습니다. 실제 계산 예시, 직접 정리한 비교표, 현장 경험을 최소 30% 이상 섞어 고유 정보를 담아야 승인과 단가가 안정됩니다.' },
        { q: '뉴스 이슈를 블로그 소재로 쓸 때 저작권 안전 기준은 무엇인가요?', a: '사실 관계(정책 시행일, 금리 변동 수치 등) 자체는 저작권 보호 대상이 아니지만, 기사의 문장 표현과 구성을 베끼면 안 됩니다. 공식 기관 원문(gov.kr, law.go.kr 등)을 확인해 본인 언어로 새로 작성하세요.' }
      ],
      tags: ['AI자동화', '1인기업수익화', '블로그저품질예방', '저작권안전가이드', '스레드마케팅']
    },
    {
      niche: 'realestate_law',
      nicheLabel: '상가임대차·권리금 실무',
      topic: `${kst.monthLabel} 상가 임대차 환산보증금(대구 5억4천) 계산과 5% 인상 상한·권리금 핵심 정리`,
      summary: '상가건물 임대차보호법은 환산보증금 초과 여부에 따라 임대료 5% 인상 상한 적용이 달라지므로, 계약 전 계산식을 정확히 짚어두어야 분쟁을 막을 수 있습니다.',
      officialLinks: [
        { name: '국가법령정보센터 상가건물 임대차보호법', url: 'https://www.law.go.kr' },
        { name: '대한법률구조공단 상가임대차 분쟁조정', url: 'https://www.klac.or.kr' }
      ],
      tableMd: [
        '| 구분 | 대구광역시 기준 (광역시) | 경산시 기준 (그 밖의 지역) |',
        '| :--- | :--- | :--- |',
        '| 환산보증금 기준 | 5억 4,000만 원 이하 | 3억 7,000만 원 이하 |',
        '| 계산 공식 | 보증금 + (월세 × 100) | 보증금 + (월세 × 100) |',
        '| 기준 이하 적용 | 5% 증액 상한, 묵시적 갱신 등 전면 보호 | 동일 |',
        '| 기준 초과 시에도 보호 | 10년 갱신요구권, 권리금 보호, 대항력, 3기 연체 해지 | 동일 |'
      ].join('\n'),
      keyFacts: [
        '환산보증금은 [보증금 + (월세 × 100)]으로 계산합니다. 예를 들어 보증금 5,000만 원에 월세 450만 원이면 환산보증금은 5억 원으로 대구광역시 기준(5억 4,000만 원) 이내입니다.',
        '환산보증금을 초과하더라도 최초 임대차 기간 포함 전체 10년 계약갱신요구권, 권리금 회수기회 보호, 대항력, 3기 차임 연체 해지 규정은 동일하게 적용됩니다.',
        '계약 갱신 요구는 임대차 기간 만료 6개월 전부터 1개월 전 사이에 반드시 문자·내용증명 등 기록이 남는 방식으로 통보해야 안전합니다.',
        '권리금 회수기회 보호는 임대차 종료 6개월 전부터 종료 시까지 적용되므로, 양도 계획이 있다면 최소 6개월 전에 신규 임차인 주선 일정을 잡아야 합니다.'
      ],
      checklists: [
        '보증금 + (월세 × 100) 공식으로 관할 지역 환산보증금 초과 여부 계산',
        '만료 6개월~1개월 전 갱신요구 통지일 캘린더 사전 등록',
        '원상복구 범위(입주 전 상태 사진 촬영) 및 관리비 내역 특약 명시',
        '부가세 별도 조건 시 월세 계산 기준과 세금계산서 발행일 확인'
      ],
      faqs: [
        { q: '환산보증금 계산할 때 월세에 부가가치세나 관리비도 포함하나요?', a: '실무상 순수 차임(월세) 기준으로 산정하는 것이 일반적이나, 관리비 명목에 실질 차임이 섞여 있거나 계약서 기재 방식에 따라 다툼이 생길 수 있어 계약서에 차임과 공용관리비를 명확히 분리 기재해야 합니다.' },
        { q: '10년 갱신요구권을 다 쓴 뒤에는 무조건 나가야 하나요?', a: '10년 이후에도 임대인과 합의하면 재계약이 가능합니다. 다만 10년 만료 시점에는 법정 강제 갱신권이 종료되므로, 인테리어 투자 회수 기간과 권리금 회수 시기를 사전에 설계해야 합니다.' }
      ],
      tags: ['상가임대차보호법', '환산보증금계산', '상가권리금', '대구상가임대', '임대료5프로상한']
    }
  ];

  const idx = ((kst.dowIdx >= 1 && kst.dowIdx <= 5 ? kst.dowIdx - 1 : kst.dowIdx) + kst.weekOfYear) % blueprints.length;
  return blueprints[idx];
}

// ============================================================================
// BUILD 100% ORIGINAL DATA-BACKED OSMU (Works cleanly even WITHOUT Gemini key!)
// ============================================================================
function buildRealEstateOriginalOsmu(reStats, marketSignals, kst) {
  const { focus, isSaleFocus, totalPublicCount, segmentCount, medianDeposit, medianRent, medianRentPerPyeong, medianSalePrice, medianPyeong, noPremiumRatio, interiorRatio, picks } = reStats;
  const topic = CUSTOM_TOPIC || focus.topic;
  const brand = '최가네부동산공인중개사사무소 (최이명 소장 · 010-3548-4000 · www.choi114.com)';

  const statFacts = isSaleFocus
    ? [
        `최가네부동산 공개 실매물 전체 ${totalPublicCount}건 중 현재 검토 가능한 대구 상가건물·빌딩 매매 물건은 ${segmentCount}건입니다.`,
        `등록 매물 기준 중앙 매매가는 ${fmtManwon(medianSalePrice)}, 중앙 연면적은 약 ${medianPyeong}평 수준으로 분포하고 있습니다.`,
        `매매 검토 시 표면 수익률뿐 아니라 공실 리스크, 명도 가능 여부, 대출 금리 대비 순수익률과 취득세·부가세 포괄양수도 조건을 함께 따져봐야 합니다.`
      ]
    : [
        `최가네부동산 공개 실매물 전체 ${totalPublicCount}건 중 '${focus.shortLabel}' 조건에 해당하는 활성 매물은 ${segmentCount}건입니다.`,
        `실매물 집계 기준 중앙 보증금은 ${fmtManwon(medianDeposit)}, 중앙 월세는 ${fmtManwon(medianRent)}(전용 평당 약 ${medianRentPerPyeong}만 원, 중앙 면적 약 ${medianPyeong}평) 수준입니다.`,
        `해당 구역 활성 매물 가운데 무권리 매물 비중은 ${noPremiumRatio}%, 인테리어·시설 완비 매물은 ${interiorRatio}%로 초기 시설비 부담을 낮출 수 있는 선택지가 형성되어 있습니다.`
      ];

  const pickLines = picks.map((p, i) => {
    const cond = p.isSale
      ? `매매가 ${fmtManwon(p.salePrice)}`
      : `보증금 ${fmtManwon(p.deposit)} / 월세 ${fmtManwon(p.rent)}${p.isNoPremium ? ' (무권리)' : ''}`;
    return `${i + 1}. [매물번호 #${p.propNo}] ${p.address} · 약 ${p.pyeong}평 · ${p.floor} · ${cond} (상세: ${p.url})`;
  });

  const pickTableRows = picks.map(p => {
    const cond = p.isSale ? `매매 ${fmtManwon(p.salePrice)}` : `보 ${fmtManwon(p.deposit)} / 월 ${fmtManwon(p.rent)}`;
    return `| #${p.propNo} | ${p.address} | 약 ${p.pyeong}평 (${p.floor}) | ${cond} | ${p.isNoPremium ? '무권리' : '협의'} |`;
  });

  const checklists = isSaleFocus
    ? [
        '건축물대장상 위반건축물 등재 여부 및 주차대수·승강기 확인',
        '임대차 현황표(보증금 합계·만기일·연체 여부)와 명도 조건 점검',
        '대출 금리 반영 실수익률 및 포괄양수도·부가세 환급 구조 확인',
        '토지이용계획확인원상 용도지역과 향후 개발·도로 접도 조건 확인'
      ]
    : [
        '건축물대장 용도(1·2종 근생, 업무시설)와 입점 업종 인허가 일치 여부 확인',
        '월세 + 부가세 10% + 공용관리비 합산 월 실제 고정비 계산',
        '인테리어 공사 기간 렌트프리 및 퇴거 시 원상복구 범위 특약 명시',
        '정화조 용량·주차 대수·승강기 및 대로변 간판 노출 위치 현장 실사'
      ];

  const refBlock = marketSignals.length
    ? `\n\n[함께 참고할 최신 시황 링크 — 원문 확인용]\n${marketSignals.slice(0, 3).map(s => `• (${s.publisher}, ${s.dateStr}) ${s.link}`).join('\n')}`
    : '';

  const naverBody = [
    '안녕하세요. 최가네부동산 최이명 소장입니다.',
    '',
    `저희 최가네부동산(choi114.com)에 현재 실제로 등록·공개된 대구 상업용 매물 ${totalPublicCount}건의 실조건 데이터를 직접 집계해 '${focus.shortLabel}' 시세와 실무 기준을 정리해 드립니다.`,
    '',
    '1. 자체 실매물 데이터로 본 현재 시세 흐름',
    ...statFacts.map(f => `• ${f}`),
    '',
    '2. 대표 실매물 비교 (면적대별 실조건)',
    ...(pickLines.length ? pickLines : ['• 조건별 상세 실매물은 choi114.com 매물지도에서 실시간 확인하실 수 있습니다.']),
    '',
    '3. 현장 계약 전 반드시 점검할 4가지',
    ...checklists.map((c, i) => `${i + 1}) ${c}`),
    '',
    '4. 현장 안내',
    `같은 구역이라도 층수·전면 폭·주차 대수·렌트프리 협의 여부에 따라 체감 조건이 크게 달라집니다. 업종과 예산에 맞는 후보 3~5곳을 비교 브리핑으로 정리해 드립니다.`,
    brand
  ].join('\n');

  const tistoryMd = [
    `## ${topic}`,
    `${kst.dateKst} 기준 최가네부동산 자체 공개 매물 DB(${totalPublicCount}건) 실데이터를 바탕으로 정리한 대구 상권 리포트입니다.`,
    '',
    '<!-- ADSENSE_SLOT -->',
    '',
    '## 1. 대구 실매물 데이터 핵심 요약',
    ...statFacts.map(f => `- ${f}`),
    '',
    '## 2. 대표 매물 조건 비교표',
    '| 매물번호 | 위치 | 면적 / 층수 | 거래 조건 | 권리금 |',
    '| :---: | :--- | :--- | :--- | :---: |',
    ...(pickTableRows.length ? pickTableRows : ['| 실시간 조회 | 대구 전 지역 | 15~300평대 | choi114.com 참고 | 무권리 다수 |']),
    '',
    '<!-- ADSENSE_SLOT -->',
    '',
    '## 3. 계약 전 실무 체크리스트',
    ...checklists.map(c => `- ${c}`),
    '',
    '## 자주 묻는 질문',
    '### Q. 표시된 임대료 외에 추가로 들어가는 월 고정비는 무엇인가요?',
    '상업용 임대는 월세에 부가가치세 10%가 별도 부과되는 경우가 많고, 건물 공용관리비와 전기·수도 등 개별 실비가 추가됩니다. 계약 전 총 월 고정비 기준으로 예산을 잡으시는 것이 안전합니다.',
    '',
    '### Q. 무권리 매물이라도 원상복구 특약이 필요한가요?',
    '네. 기존 인테리어를 무상으로 인수하더라도 퇴거 시 최초 준공 상태 기준 원상복구인지, 입주 당시 현황 기준 원상복구인지 계약서 특약에 명확히 적어두고 입주 전 사진을 보관해 두어야 분쟁을 막을 수 있습니다.',
    refBlock
  ].join('\n');

  const firstPick = picks[0];
  const firstPickText = firstPick
    ? `실매물 예시 (#${firstPick.propNo}, ${firstPick.address} 약 ${firstPick.pyeong}평): ${firstPick.isSale ? `매매 ${fmtManwon(firstPick.salePrice)}` : `보증금 ${fmtManwon(firstPick.deposit)} / 월세 ${fmtManwon(firstPick.rent)}`}`
    : `활성 매물 ${segmentCount}건 실시간 비교 가능`;

  return {
    factSheet: {
      summary: `${kst.dateKst} 기준 최가네부동산 자체 공개 매물 ${totalPublicCount}건 실데이터에서 '${focus.shortLabel}' ${segmentCount}건을 직접 집계한 오리지널 시황 리포트입니다.`,
      keyFacts: statFacts,
      checklists,
      caution: '자체 등록 실매물 집계 기준이며, 거래 체결·조건 변경에 따라 실시간으로 변동될 수 있습니다. 계약 전 건축물대장·등기부등본과 관할 구청 기준을 직접 확인하세요.',
      dataSource: `최가네부동산 자체 실매물 DB (공개 ${totalPublicCount}건 · ${kst.dateIso} 집계)`
    },
    naverBlog: {
      title: topic,
      body: naverBody,
      tags: ['대구상가임대', '대구사무실임대', '수성구상가', '대구무권리상가', '최가네부동산']
    },
    tistoryAdsense: {
      title: topic,
      seoMeta: `${kst.monthLabel} 대구 실매물 ${segmentCount}건 집계 기반 보증금·월세·무권리 비중과 상가 계약 전 필수 체크리스트를 정리했습니다.`,
      bodyMarkdown: tistoryMd,
      adPlacementTip: '데이터 요약 아래(상단)와 매물 비교표 아래(중단) 2곳에 애드센스 반응형 광고를 배치하세요.',
      tags: ['대구상권시세', '대구상가임대', '대구사무실', '상가계약체크리스트']
    },
    threads: {
      posts: [
        `${kst.monthLabel} ${focus.shortLabel}, 뉴스 대신 저희 실제 대구 매물 ${segmentCount}건 숫자로 뽑아봤습니다.\n\n${isSaleFocus ? `• 중앙 매매가: ${fmtManwon(medianSalePrice)}\n• 중앙 연면적: 약 ${medianPyeong}평` : `• 중앙 월세: ${fmtManwon(medianRent)} (평당 약 ${medianRentPerPyeong}만 원)\n• 무권리 비중: ${noPremiumRatio}% · 시설완비: ${interiorRatio}%`}`,
        `현장에서 바로 비교해 볼 만한 기준선입니다.\n${firstPickText}\n\n요즘 임차인분들은 표면 월세보다 초기 시설비 절감과 주차·렌트프리 조건을 먼저 보십니다.`,
        `계약서 쓰기 전 3가지만 먼저 챙겨두세요.\n1. ${checklists[0]}\n2. ${checklists[1]}\n3. ${checklists[2]}`,
        `대구 상가·사무실·빌딩 실매물 비교표나 현장 안내가 필요하시면 편하게 연락 주세요.\n최가네부동산 최이명 소장 (choi114.com / 010-3548-4000)`
      ]
    },
    instagram: {
      slides: [
        { slideNo: 1, headline: focus.shortLabel, body: `${kst.dateKst} 자체 실매물 ${segmentCount}건 집계` },
        { slideNo: 2, headline: '실매물 시세 요약', body: isSaleFocus ? `중앙 매매가 ${fmtManwon(medianSalePrice)} / 약 ${medianPyeong}평` : `중앙 월세 ${fmtManwon(medianRent)} / 평당 약 ${medianRentPerPyeong}만 원` },
        { slideNo: 3, headline: '초기비용 절감 포인트', body: isSaleFocus ? '실수익률·명도·세무 구조 동시 점검' : `무권리 ${noPremiumRatio}% · 시설완비 ${interiorRatio}% 분포` },
        { slideNo: 4, headline: '계약 전 필수 체크', body: `${checklists[0]}\n${checklists[1]}` },
        { slideNo: 5, headline: '대구 실매물 비교 문의', body: '최가네부동산 010-3548-4000 · choi114.com' }
      ],
      caption: `${topic}\n\n${statFacts.map(f => '• ' + f).join('\n')}\n\n실시간 매물지도: www.choi114.com\n문의: 최가네부동산 최이명 소장 010-3548-4000`,
      hashtags: ['#대구상가임대', '#대구사무실임대', '#수성구상가', '#대구무권리상가', '#최가네부동산']
    },
    kakaoBrief: `[${kst.dateKst}] ${focus.shortLabel}\n\n• ${statFacts[1]}\n• ${checklists[0]}\n• ${checklists[2]}\n\n조건 맞는 후보 매물 비교표가 필요하시면 편하게 말씀해 주세요.\n최가네부동산 최이명 소장 (010-3548-4000)`
  };
}

function buildSideHustleOriginalOsmu(bp, kst) {
  const officialLines = bp.officialLinks.map(l => `- [${l.name}](${l.url})`);
  const naverBody = [
    '안녕하세요. 자영업·1인 사업자 실무 정보를 정리해 드립니다.',
    '',
    bp.summary,
    '',
    '1. 실무에서 반드시 알아둘 핵심 기준 4가지',
    ...bp.keyFacts.map((f, i) => `${i + 1}) ${f}`),
    '',
    '2. 실행 전 점검 체크리스트',
    ...bp.checklists.map(c => `• ${c}`),
    '',
    '3. 자주 묻는 질문',
    ...bp.faqs.flatMap(f => [`Q. ${f.q}`, `A. ${f.a}`, '']),
    '4. 공식 확인 경로',
    ...bp.officialLinks.map(l => `• ${l.name}: ${l.url}`),
    '',
    '세부 요건과 예산은 시기·지자체별로 바뀔 수 있으므로 신청·신고 전 위 공식 사이트 공고를 꼭 확인하세요. 도움이 되셨다면 저장해 두시고 필요할 때 꺼내 보시기 바랍니다.'
  ].join('\n');

  const tistoryMd = [
    `## ${bp.topic}`,
    bp.summary,
    '',
    '<!-- ADSENSE_SLOT -->',
    '',
    '## 1. 한눈에 보는 핵심 비교표',
    bp.tableMd,
    '',
    '## 2. 실무 핵심 포인트',
    ...bp.keyFacts.map(f => `- ${f}`),
    '',
    '<!-- ADSENSE_SLOT -->',
    '',
    '## 3. 바로 실행할 체크리스트',
    ...bp.checklists.map(c => `- [ ] ${c}`),
    '',
    '## 4. 자주 묻는 질문 (FAQ)',
    ...bp.faqs.flatMap(f => [`### Q. ${f.q}`, f.a, '']),
    '## 공식 기관 바로가기',
    ...officialLines
  ].join('\n');

  return {
    factSheet: {
      summary: bp.summary,
      keyFacts: bp.keyFacts,
      checklists: bp.checklists,
      caution: '세부 자격·금액·세법 기준은 시기 및 지자체별로 달라질 수 있으므로 반드시 공식 기관 포털의 최신 공고를 확인하세요.',
      dataSource: `자체 실무 가이드 + 공식 기관 안내 (${bp.officialLinks.map(l => l.name).join(', ')})`
    },
    naverBlog: {
      title: bp.topic,
      body: naverBody,
      tags: bp.tags
    },
    tistoryAdsense: {
      title: bp.topic,
      seoMeta: `${bp.summary.slice(0, 105)} 비교표·체크리스트·FAQ를 한 번에 정리했습니다.`,
      bodyMarkdown: tistoryMd,
      adPlacementTip: '도입 요약 아래(상단)와 핵심 포인트 아래(중단) 2곳(<!-- ADSENSE_SLOT -->)에 반응형 광고를 배치하세요.',
      tags: bp.tags.slice(0, 4)
    },
    threads: {
      posts: [
        `${bp.nicheLabel}, 몰라서 손해 보는 경우가 정말 많습니다.\n\n${bp.summary}\n핵심만 4편으로 정리해 둡니다.`,
        `실무 핵심 2가지:\n1) ${bp.keyFacts[0]}\n2) ${bp.keyFacts[1]}`,
        `바로 챙길 체크리스트:\n• ${bp.checklists[0]}\n• ${bp.checklists[1]}\n• ${bp.checklists[2]}`,
        `공식 확인처: ${bp.officialLinks.map(l => `${l.name}(${l.url.replace(/^https?:\/\//, '')})`).join(' · ')}\n저장해 두시고 필요할 때 바로 꺼내 보세요.`
      ]
    },
    instagram: {
      slides: [
        { slideNo: 1, headline: bp.nicheLabel, body: bp.topic.replace(kst.monthLabel, '').trim() },
        { slideNo: 2, headline: '핵심 기준 1', body: bp.keyFacts[0] },
        { slideNo: 3, headline: '핵심 기준 2', body: bp.keyFacts[1] },
        { slideNo: 4, headline: '실전 체크리스트', body: bp.checklists.slice(0, 2).join('\n') },
        { slideNo: 5, headline: '저장 후 공식처 확인', body: bp.officialLinks[0]?.name || '공식 기관 포털 확인' }
      ],
      caption: `${bp.topic}\n\n${bp.checklists.map(c => '• ' + c).join('\n')}\n\n공식 확인: ${bp.officialLinks[0]?.url || ''}\n도움이 되셨다면 저장해 두세요.`,
      hashtags: bp.tags.map(t => '#' + t)
    },
    kakaoBrief: `[${kst.dateKst}] ${bp.nicheLabel} 핵심 정리\n\n• ${bp.keyFacts[0]}\n• ${bp.checklists[0]}\n• 공식 확인: ${bp.officialLinks[0]?.url || ''}\n\n필요하실 때 참고해 보세요.`
  };
}

// ============================================================================
// COPYRIGHT & QUALITY SELF-AUDIT GUARD (저작권 유사도 + AI 말투 자동 검증)
// ============================================================================
function tokenizeKorean(s) {
  return String(s || '').replace(/[^가-힣a-zA-Z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length >= 2);
}

function calcMaxHeadlineOverlap(text, headlines) {
  const targetTokens = new Set(tokenizeKorean(text));
  if (!targetTokens.size || !headlines.length) return 0;
  let maxOverlap = 0;
  for (const h of headlines) {
    const hToks = tokenizeKorean(h.title || h);
    if (hToks.length < 3) continue;
    let hits = 0;
    for (const w of hToks) if (targetTokens.has(w)) hits++;
    const ratio = Math.round((hits / hToks.length) * 100);
    if (ratio > maxOverlap) maxOverlap = ratio;
  }
  return maxOverlap;
}

function auditDraftQuality(osmu, referenceHeadlines = []) {
  const titleText = `${osmu?.naverBlog?.title || ''} ${osmu?.tistoryAdsense?.title || ''}`;
  const fullText = [
    titleText,
    osmu?.naverBlog?.body || '',
    osmu?.tistoryAdsense?.bodyMarkdown || '',
    ...(osmu?.threads?.posts || [])
  ].join('\n');

  const titleOverlapPct = calcMaxHeadlineOverlap(titleText, referenceHeadlines);
  const clicheMatches = fullText.match(AI_CLICHE_RE) || [];
  const hasAdvertorial = ADVERTORIAL_OR_SPAM_RE.test(fullText);
  const warnings = [];
  if (titleOverlapPct >= 55) warnings.push(`외부 헤드라인 유사도 ${titleOverlapPct}% (제목 재작성 권장)`);
  if (clicheMatches.length > 0) warnings.push(`AI 상투어 ${clicheMatches.length}건 감지 (${[...new Set(clicheMatches)].slice(0, 3).join(', ')})`);
  if (hasAdvertorial) warnings.push('광고/홍보성 키워드 감지');

  const originalityScore = Math.max(0, Math.min(100, 100 - Math.max(0, titleOverlapPct - 20) - clicheMatches.length * 8 - (hasAdvertorial ? 30 : 0)));
  return {
    copyrightSafe: titleOverlapPct < 55 && !hasAdvertorial,
    titleOverlapPct,
    clicheCount: clicheMatches.length,
    hasAdvertorial,
    originalityScore,
    warnings
  };
}

function loadGeminiModelsFromConfig() {
  const defaultLabels = {
    'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
    'gemini-3.8-flash': 'Gemini 3.8 Flash',
    'gemini-3.6-flash': 'Gemini 3.6 Flash',
    'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite'
  };
  let cfg = null;
  try {
    if (fs.existsSync(GEMINI_CFG_PATH)) {
      cfg = JSON.parse(fs.readFileSync(GEMINI_CFG_PATH, 'utf8'));
    }
  } catch (_) {}

  const labels = Object.assign({}, defaultLabels, (cfg && cfg.labels) || {});
  const list = [];
  const add = (id, thinking, maxAttempts) => {
    const cleanId = String(id || '').trim();
    if (!cleanId || /^gemini-2\./i.test(cleanId)) return;
    if (list.some(m => m.id === cleanId)) return;
    list.push({
      id: cleanId,
      label: labels[cleanId] || cleanId,
      thinking: thinking !== undefined ? thinking : (/lite/i.test(cleanId) ? null : 'LOW'),
      maxAttempts: Math.max(1, Number(maxAttempts) || 1)
    });
  };

  if (cfg && cfg.primary && cfg.primary.id) {
    add(cfg.primary.id, cfg.primary.thinking ?? (/lite/i.test(cfg.primary.id) ? null : 'LOW'), cfg.primary.maxAttempts || 3);
  } else {
    add('gemini-4-hydrogen', 'LOW', 3);
  }
  if (cfg && cfg.secondary && cfg.secondary.id) {
    add(cfg.secondary.id, cfg.secondary.thinking ?? (/lite/i.test(cfg.secondary.id) ? null : 'LOW'), cfg.secondary.maxAttempts || 2);
  } else {
    add('gemini-3.8-flash', 'LOW', 2);
  }
  if (cfg && Array.isArray(cfg.ranked)) {
    for (const rid of cfg.ranked) add(rid, /lite/i.test(rid) ? null : 'LOW', 1);
  }
  if (cfg && cfg.fallback && cfg.fallback.id) {
    add(cfg.fallback.id, cfg.fallback.thinking ?? null, cfg.fallback.maxAttempts || 1);
  }
  for (const lid of Object.keys(labels)) {
    add(lid, /lite/i.test(lid) ? null : 'LOW', 1);
  }
  return list.slice(0, 4);
}

async function expandWithGemini(track, baseOsmu, extraContext, kst) {
  if (!GEMINI_API_KEY) return null;
  const isRealEstate = track === 'realestate';
  const prompt = [
    '당신은 한국 상업용 부동산·1인 사업자 실무 콘텐츠 전문 에디터입니다.',
    `기준일: ${kst.dateKst}`,
    `트랙: ${isRealEstate ? '최가네부동산공인중개사사무소 본업 (대구 상가·사무실·빌딩 · 최이명 소장 · 010-3548-4000 · www.choi114.com)' : '자영업·1인 사업자 투잡 수익형 정보 채널'}`,
    '',
    '[저작권 및 품질 절대 원칙]',
    '1. 외부 뉴스 기사 제목·문장을 절대 그대로 베끼지 마세요. 100% 자체 문장과 자체 데이터·공식 기준만으로 집필하세요.',
    '2. AI 상투어("엄선한", "살펴보겠습니다", "압도적", "완벽한", "파괴적인", "물론입니다!", "최적의")와 과한 느낌표를 쓰지 말고 담백한 "합니다/습니다" 실무체로 작성하세요.',
    '3. 아래 제공된 자체 실데이터·공식 출처에 없는 가짜 통계나 확인 안 된 법조문 번호를 절대 지어내지 마세요.',
    '4. 스레드 각 글은 420자 이내로 4연타 작성하세요.',
    '5. 순수 JSON만 출력하세요 (코드펜스 금지):',
    '{"factSheet":{"summary":"","keyFacts":[""],"checklists":[""],"caution":"","dataSource":""},"naverBlog":{"title":"","body":"","tags":[""]},"tistoryAdsense":{"title":"","seoMeta":"","bodyMarkdown":"","adPlacementTip":"","tags":[""]},"threads":{"posts":["","","",""]},"instagram":{"slides":[{"slideNo":1,"headline":"","body":""}],"caption":"","hashtags":[""]},"kakaoBrief":""}',
    '',
    '[100% 자체 검증 기초 자료 — 이를 바탕으로 더 자연스럽고 밀도 높게 확장하세요]',
    extraContext,
    '',
    '[기초 초안 JSON 참고]',
    JSON.stringify(baseOsmu).slice(0, 5500)
  ].join('\n');

  const models = loadGeminiModelsFromConfig();
  const primary = models[0] || null;
  let primaryAttempts = 0;

  for (let i = 0; i < models.length; i++) {
    const m = models[i];
    const isPrimary = i === 0;
    const maxAttempts = m.maxAttempts || (isPrimary ? 3 : i === 1 ? 2 : 1);
    let useThinking = Boolean(m.thinking);
    let droppedThinkingOnce = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (isPrimary) primaryAttempts++;
      try {
        const generationConfig = {
          responseMimeType: 'application/json',
          maxOutputTokens: 24576
        };
        if (useThinking && m.thinking) {
          generationConfig.thinkingConfig = { thinkingLevel: m.thinking };
        }
        const res = await fetchWithTimeout(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m.id)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig
            })
          },
          36000
        );
        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          console.warn(`[daily-content-factory] ${track} ${m.id} attempt ${attempt}/${maxAttempts} failed: HTTP ${res.status}`);
          if (res.status === 400 && useThinking && !droppedThinkingOnce && /thinking/i.test(errText)) {
            useThinking = false;
            droppedThinkingOnce = true;
            if (isPrimary && primaryAttempts > 0) primaryAttempts--;
            attempt--;
            continue;
          }
          if (res.status === 404 || res.status === 401 || res.status === 403) break;
          if (attempt < maxAttempts) {
            await new Promise(r => setTimeout(r, attempt === 1 ? 2000 : 4000));
            continue;
          }
          break;
        }
        const json = await res.json();
        const parts = json?.candidates?.[0]?.content?.parts || [];
        const txt = parts.filter(p => p && !p.thought && typeof p.text === 'string').map(p => p.text).join('\n').trim();
        const cleaned = txt.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        const parsed = JSON.parse(cleaned.match(/\{[\s\S]*\}/)?.[0] || cleaned);
        if (parsed && parsed.naverBlog?.body && parsed.tistoryAdsense?.bodyMarkdown && Array.isArray(parsed.threads?.posts) && parsed.threads.posts.length >= 2) {
          const fellBack = Boolean(primary && m.id !== primary.id);
          return {
            model: m.id,
            modelLabel: m.label,
            primaryAttempts,
            fallbackFrom: fellBack && primary ? primary.label : undefined,
            data: parsed
          };
        }
        console.warn(`[daily-content-factory] ${track} ${m.id} attempt ${attempt}/${maxAttempts}: invalid schema`);
      } catch (err) {
        console.warn(`[daily-content-factory] ${track} ${m.id} attempt ${attempt}/${maxAttempts} error: ${err?.message || err}`);
      }
      if (attempt < maxAttempts) {
        await new Promise(r => setTimeout(r, attempt === 1 ? 1500 : 3000));
      }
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
      const r1 = await fetchWithTimeout(`https://graph.threads.net/v1.0/${encodeURIComponent(THREADS_USER_ID)}/threads`, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: p1.toString()
      }, 15000);
      const d1 = await r1.json().catch(() => ({}));
      if (!r1.ok || !d1.id) return { published: false, reason: d1?.error?.message || 'create_failed', publishedIds };
      await new Promise(r => setTimeout(r, 1500));
      const p2 = new URLSearchParams({ creation_id: d1.id, access_token: THREADS_ACCESS_TOKEN });
      const r2 = await fetchWithTimeout(`https://graph.threads.net/v1.0/${encodeURIComponent(THREADS_USER_ID)}/threads_publish`, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: p2.toString()
      }, 15000);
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

function escapeEmailHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildDailyFactoryEmailHtml({ kst, engine, reStats, reTopic, reOsmu, reAudit, shBlueprint, shTopic, shOsmu, shAudit, threadsResult }) {
  const esc = escapeEmailHtml;
  const fmtBody = (txt) => esc(String(txt || '').replace(/^#{1,4}\s*/gm, '').replace(/\*\*(.*?)\*\*/g, '$1').trim()).replace(/\n/g, '<br>');
  const renderThreads = (posts) => (posts || []).map((p, i) => `
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;margin-bottom:8px;">
      <div style="font-size:12px;font-weight:700;color:#003891;margin-bottom:4px;">${i + 1}번 글</div>
      <div style="font-size:14px;line-height:1.65;color:#1e293b;">${fmtBody(p)}</div>
    </div>`).join('');

  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"></head>
<body style="margin:0;padding:16px;background:#f1f5f9;font-family:'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif;color:#0f172a;">
  <div style="max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="background:#0B2545;color:#ffffff;padding:22px 24px;">
      <div style="font-size:12px;color:#93c5fd;font-weight:700;margin-bottom:6px;">최가네부동산 자동 콘텐츠 공장 · ${esc(kst.generatedAt)}</div>
      <h1 style="margin:0;font-size:20px;line-height:1.4;font-weight:800;">🌅 ${esc(kst.dateKst)} 부동산·투잡 오리지널 원고</h1>
    </div>

    <div style="padding:20px 24px;">
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px;border:1px solid #e2e8f0;border-radius:10px;">
        <tr style="background:#f8fafc;">
          <td style="padding:10px 12px;font-weight:700;color:#475569;width:120px;border-bottom:1px solid #e2e8f0;">생성 엔진</td>
          <td style="padding:10px 12px;color:#0f172a;border-bottom:1px solid #e2e8f0;">${esc(engine)}</td>
        </tr>
        <tr>
          <td style="padding:10px 12px;font-weight:700;color:#475569;border-bottom:1px solid #e2e8f0;">저작권 검증</td>
          <td style="padding:10px 12px;color:#047857;font-weight:700;border-bottom:1px solid #e2e8f0;">🛡️ 본업 ${esc(reAudit.originalityScore)}점 · 투잡 ${esc(shAudit.originalityScore)}점 (외부 기사 복제 0%)</td>
        </tr>
        <tr style="background:#f8fafc;">
          <td style="padding:10px 12px;font-weight:700;color:#475569;">스레드 발행</td>
          <td style="padding:10px 12px;color:#334155;">${threadsResult.published ? `✅ 완료 (${threadsResult.publishedIds.length}연타)` : '검수 대기 (관리자 화면에서 1클릭 발행)'}</td>
        </tr>
      </table>

      <div style="text-align:center;margin:18px 0 24px;">
        <a href="https://www.choi114.com/admin" style="display:inline-block;background:#003891;color:#ffffff;text-decoration:none;font-weight:800;font-size:14px;padding:12px 24px;border-radius:10px;">
          💻 관리자 화면에서 1클릭 복사 · 스레드 발행하기
        </a>
      </div>

      <div style="border-top:2px solid #003891;padding-top:18px;margin-bottom:26px;">
        <div style="font-size:12px;font-weight:800;color:#003891;margin-bottom:4px;">1. 🏠 본업 트랙 (자체 실매물 ${esc(reStats.totalPublicCount)}건 집계)</div>
        <h2 style="margin:0 0 12px;font-size:17px;color:#0B2545;">${esc(reOsmu?.naverBlog?.title || reTopic)}</h2>
        <div style="font-size:14px;line-height:1.75;color:#1e293b;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin-bottom:14px;">
          ${fmtBody(reOsmu?.naverBlog?.body || '')}
        </div>
        <div style="font-size:13px;font-weight:800;color:#0f172a;margin-bottom:8px;">🧵 본업 스레드 4연타</div>
        ${renderThreads(reOsmu?.threads?.posts)}
      </div>

      <div style="border-top:2px solid #4f46e5;padding-top:18px;">
        <div style="font-size:12px;font-weight:800;color:#4f46e5;margin-bottom:4px;">2. 💰 투잡 수익형 트랙 (${esc(shBlueprint.nicheLabel)})</div>
        <h2 style="margin:0 0 12px;font-size:17px;color:#0B2545;">${esc(shOsmu?.tistoryAdsense?.title || shTopic)}</h2>
        <div style="font-size:14px;line-height:1.75;color:#1e293b;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin-bottom:14px;">
          ${fmtBody(shOsmu?.tistoryAdsense?.bodyMarkdown || '')}
        </div>
        <div style="font-size:13px;font-weight:800;color:#0f172a;margin-bottom:8px;">🧵 투잡 스레드 4연타</div>
        ${renderThreads(shOsmu?.threads?.posts)}
      </div>
    </div>

    <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:14px 24px;font-size:12px;color:#64748b;text-align:center;">
      최가네부동산공인중개사사무소 자동 발송 리포트 · www.choi114.com
    </div>
  </div>
</body></html>`;
}

async function maybeSendResendEmail(subject, mdBody, htmlBody) {
  if (SKIP_EMAIL || !RESEND_API_KEY || !ADMIN_NOTIFY_EMAIL) return { sent: false, reason: 'not_configured' };
  try {
    const payload = {
      from: process.env.RESEND_FROM_EMAIL || '최가네 콘텐츠공장 <onboarding@resend.dev>',
      to: [ADMIN_NOTIFY_EMAIL],
      subject,
      text: mdBody.slice(0, 18000)
    };
    if (htmlBody) payload.html = htmlBody;
    const res = await fetchWithTimeout('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    }, 10000);
    if (res.ok) return { sent: true, status: res.status };
    const errTxt = (await res.text().catch(() => '')).replace(/<[^>]+>/g, '').slice(0, 160);
    return { sent: false, status: res.status, detail: errTxt };
  } catch (err) {
    return { sent: false, reason: err.message };
  }
}

async function main() {
  const kst = getKstNow();

  // Same-day deduplication guard for scheduled runs & Vercel Cron dispatches (prevents duplicate emails)
  if ((GITHUB_EVENT_NAME === 'schedule' || DEDUP_IF_SENT) && !CUSTOM_TOPIC && fs.existsSync(DRAFT_JSON_PATH)) {
    try {
      const prev = JSON.parse(fs.readFileSync(DRAFT_JSON_PATH, 'utf8'));
      const alreadyDelivered = Boolean(
        prev &&
        prev.dateIso === kst.dateIso &&
        (prev.emailSent === true || SKIP_EMAIL || !RESEND_API_KEY)
      );
      if (alreadyDelivered) {
        console.log(`⏭️ Skip scheduled run: ${kst.dateIso} draft & email already delivered (${prev.generatedAt || 'today'}).`);
        if (process.env.GITHUB_OUTPUT) {
          fs.appendFileSync(process.env.GITHUB_OUTPUT, `skipped=true\n`);
        }
        return;
      }
    } catch (_) {}
  }

  const [listings, reMarketSignals] = await Promise.all([
    loadOwnPublicListings(),
    fetchFilteredTrends('("대구 상권" OR "대구 상가" OR "상가임대차" OR "수성구 부동산") when:7d', true, 4)
  ]);

  const reStats = selectDailyRealEstateFocus(listings, kst);
  const shBlueprint = getDailySideHustleBlueprint(kst);
  const shMarketSignals = await fetchFilteredTrends(
    shBlueprint.niche === 'grant' ? '("소상공인 정책자금" OR "소상공인 지원금") when:7d'
      : shBlueprint.niche === 'tax' ? '("개인사업자 세금" OR "부가가치세" OR "종합소득세") when:10d'
      : shBlueprint.niche === 'startup' ? '("자영업" 창업 OR "소상공인" 매출) when:7d'
      : '("AI 자동화" 업무 OR "1인 기업" AI) when:10d',
    false,
    3
  );

  const reBase = buildRealEstateOriginalOsmu(reStats, reMarketSignals, kst);
  const shBase = buildSideHustleOriginalOsmu(shBlueprint, kst);

  const [reGem, shGem] = await Promise.all([
    expandWithGemini('realestate', reBase, `자체 실매물 통계: 공개 ${reStats.totalPublicCount}건 중 대상 ${reStats.segmentCount}건, 중앙 월세 ${fmtManwon(reStats.medianRent)}, 무권리 ${reStats.noPremiumRatio}%`, kst),
    expandWithGemini('sidehustle', shBase, `공식 출처: ${shBlueprint.officialLinks.map(l => `${l.name}(${l.url})`).join(', ')}`, kst)
  ]);

  const reOsmu = reGem ? reGem.data : reBase;
  const shOsmu = shGem ? shGem.data : shBase;
  const reAudit = auditDraftQuality(reOsmu, reMarketSignals);
  const shAudit = auditDraftQuality(shOsmu, shMarketSignals);
  const isAiGenerated = Boolean(reGem || shGem);

  const usedGem = reGem || shGem;
  const engine = isAiGenerated
    ? `자체 실데이터 + Gemini AI (${usedGem.modelLabel || usedGem.model}${usedGem.fallbackFrom ? ` · ${usedGem.fallbackFrom} ${usedGem.primaryAttempts}회 시도 후 자동 전환` : ''})`
    : `자체 실데이터·오리지널 실무 가이드 엔진 (관리자 화면에서 버튼 1번으로 Vercel Gemini AI 심화 확장 가능)`;

  // Safety gate: NEVER auto-publish to Threads unless AI-verified AND copyrightSafe
  const threadsResult = (isAiGenerated && reAudit.copyrightSafe)
    ? await publishThreadsChain(reOsmu?.threads?.posts || [])
    : { published: false, reason: isAiGenerated ? 'copyright_guard_hold' : 'awaiting_admin_review' };

  const reTopic = CUSTOM_TOPIC || reStats.focus.topic;
  const shTopic = shBlueprint.topic;

function buildDailyMediaBundles(kst, reStats, reTopic, reOsmu, shBlueprint, shTopic, shOsmu) {
  const nowTs = Date.now();
  const picks = Array.isArray(reStats.picks) ? reStats.picks : [];
  const rePhotos = [...new Set(picks.map(p => p && p.photoUrl).filter(Boolean))];
  if (rePhotos.length === 0) rePhotos.push('https://www.choi114.com/og_home.jpg');

  const pickPoints = picks.length > 0
    ? picks.map(p => {
        const areaStr = p.sqm > 0 ? `약 ${p.sqm}㎡ (${p.pyeong}평)` : `약 ${p.pyeong}평`;
        const cond = p.isSale
          ? `매매 ${fmtManwon(p.salePrice)}`
          : `보 ${fmtManwon(p.deposit)} / 월 ${fmtManwon(p.rent)}${p.isNoPremium ? ' · 무권리' : ''}`;
        return `매물 #${p.propNo} | ${p.address} · ${areaStr} · ${p.floor} · ${cond}`;
      })
    : [`실매물 안내 | 대구·경산 공개 ${reStats.totalPublicCount}건 실시간 비교 (choi114.com)`];

  const reFacts = (reOsmu && reOsmu.factSheet && Array.isArray(reOsmu.factSheet.keyFacts)) ? reOsmu.factSheet.keyFacts : [];
  const reChecks = (reOsmu && reOsmu.factSheet && Array.isArray(reOsmu.factSheet.checklists)) ? reOsmu.factSheet.checklists : [];
  const firstPick = picks[0];
  const firstPickArea = firstPick ? (firstPick.sqm > 0 ? `${firstPick.sqm}㎡(${firstPick.pyeong}평)` : `${firstPick.pyeong}평`) : '';

  const reBundle = {
    id: `ml_daily_${kst.dateIso}_re`,
    kind: 'bundle',
    category: '🌅 아침 7시 자동배달 (부동산)',
    title: `[${kst.dateKst}] ${reTopic}`,
    subtitle: `자체 실매물 ${reStats.totalPublicCount}건 중 ${reStats.segmentCount}건 분석 · 카드 6장 + 9:16 릴스 5컷 자동 제작`,
    tags: [kst.dateIso, '아침7시자동배달', '대구실매물', '올인원'],
    status: 'draft',
    theme: 'classic',
    dmKeyword: '대구시세',
    mode: 'info',
    coverThumb: rePhotos[0],
    photoUrls: rePhotos.slice(0, 6),
    createdAt: new Date(nowTs).toISOString(),
    updatedAt: nowTs,
    cards: [
      {
        kind: 'cover',
        kicker: `🌅 ${kst.dateKst} 최가네 실매물 리포트`,
        title: `${reStats.focus.shortLabel}\n핵심 시세 정리`,
        highlight: reStats.isSaleFocus
          ? `공개 ${reStats.segmentCount}건 · 중앙 매매가 ${fmtManwon(reStats.medianSalePrice)}`
          : `공개 ${reStats.segmentCount}건 · 중앙 월세 ${fmtManwon(reStats.medianRent)} · 무권리 ${reStats.noPremiumRatio}%`,
        points: [
          `집계 기준 | 최가네부동산 공개 실매물 ${reStats.totalPublicCount}건 직접 분석`,
          reStats.isSaleFocus
            ? `중앙 연면적 | 약 ${Math.round(reStats.medianPyeong * 3.3058 * 10) / 10}㎡ (${reStats.medianPyeong}평)`
            : `평당 임대료 | 전용 평당 약 ${reStats.medianRentPerPyeong}만 원 (중앙 보증금 ${fmtManwon(reStats.medianDeposit)})`,
          `초기비용 | 무권리 비중 ${reStats.noPremiumRatio}% · 시설완비 ${reStats.interiorRatio}%`
        ],
        tip: '최가네부동산 자체 실데이터 100% · 밀어서 보기 →'
      },
      {
        kind: 'content',
        badgeNo: '01',
        kicker: '자체 실매물 통계 요약',
        title: '뉴스가 아닌\n실제 매물 숫자로 확인',
        highlight: `${kst.dateKst} 공개 ${reStats.totalPublicCount}건 중 ${reStats.segmentCount}건 집계`,
        points: (reFacts.length > 0 ? reFacts.slice(0, 3) : [`공개 ${reStats.totalPublicCount}건 중 대상 ${reStats.segmentCount}건 실시간 집계`]).map((f, i) => `핵심 ${i + 1} | ${f}`),
        tip: '체결·조건 변경에 따라 실시간 변동될 수 있습니다.'
      },
      {
        kind: 'content',
        badgeNo: '02',
        kicker: '대표 실매물 조건 비교 (㎡ 병기)',
        title: '면적대별 대표\n실매물 3건 비교',
        highlight: '매물번호로 choi114.com에서 즉시 상세·지도 확인',
        points: pickPoints.slice(0, 4),
        tip: '방향 기준점·층수·주차대수 등 상세 18종은 매물 상세페이지에서 확인하세요.'
      },
      {
        kind: 'content',
        badgeNo: '03',
        kicker: '계약 전 필수 실무 점검',
        title: '계약서 도장 전\n꼭 챙길 4가지',
        highlight: '초기 시설비·원상복구·고정비 분쟁 예방 체크표',
        points: (reChecks.length > 0 ? reChecks.slice(0, 4) : ['건축물대장 주용도 및 업종 인허가 확인', '월세·부가세·관리비 합산 실고정비 점검', '렌트프리 및 퇴거 원상복구 특약 명시']).map((c, i) => `체크 0${i + 1} | ${c}`),
        tip: '월세 외 부가세 10% + 공용관리비 합산 월 실고정비를 먼저 계산하세요.'
      },
      {
        kind: 'content',
        badgeNo: '04',
        kicker: '자주 묻는 실무 질문 (FAQ)',
        title: '임차인·대표님이\n가장 많이 묻는 2가지',
        highlight: '부가세·관리비 & 무권리 원상복구 특약 기준',
        points: [
          'Q1 월 고정비 | 월세 + 부가세 10% + 공용관리비 + 개별 실비 합산 예산 책정 필수',
          'Q2 원상복구 | 무권리 인수라도 준공 기준 vs 입주 현황 기준 특약 명시 + 입주 사진 보관'
        ],
        tip: '업종별 인허가·정화조 용량·렌트프리 협의도 함께 안내해 드립니다.'
      },
      {
        kind: 'closing',
        kicker: '대구 상가·사무실·사옥 중개 전문',
        title: '조건 맞는 후보 3~5곳\n비교 브리핑 받아보세요',
        highlight: '댓글에 "대구시세" 남기거나 편하게 연락 주세요',
        points: [
          '중개사무소 | 최가네부동산공인중개사사무소',
          '대표 공인중개사 | 최이명',
          '소재지 | 대구광역시 수성구 수성동1가 72-3',
          '등록번호 | 제27260-2024-00085호 (매수신청대리인 제12-25-21호)',
          '상담문의 | 010-3548-4000 · www.choi114.com · 최가네부동산로그'
        ],
        tip: `※ ${kst.dateKst} 최가네부동산 자체 실매물 DB 집계 기준`
      }
    ],
    reelsScenes: [
      {
        id: 'df_r1',
        duration: 3.5,
        badge: `${kst.dateKst} 대구 실매물`,
        bigStat: `${reStats.segmentCount}건 직접 집계`,
        headline: `${reStats.focus.shortLabel}\n오늘 시세 20초 요약`,
        subtext: `최가네부동산 공개 ${reStats.totalPublicCount}건 자체 데이터 분석`,
        script: `${kst.monthLabel} ${reStats.focus.shortLabel}, 뉴스 대신 저희 실제 대구 매물 ${reStats.segmentCount}건 숫자로 핵심만 정리해 드립니다.`
      },
      {
        id: 'df_r2',
        duration: 5.0,
        badge: '① 핵심 시세 숫자',
        bigStat: reStats.isSaleFocus ? `중앙 ${fmtManwon(reStats.medianSalePrice)}` : `월세 ${fmtManwon(reStats.medianRent)}`,
        headline: reStats.isSaleFocus ? `중앙 연면적 약 ${reStats.medianPyeong}평\n수익형·사옥 매매 분포` : `평당 약 ${reStats.medianRentPerPyeong}만 원\n무권리 비중 ${reStats.noPremiumRatio}%`,
        subtext: reStats.isSaleFocus ? '실수익률·명도·세무 구조 동시 점검 필수' : `중앙 보증금 ${fmtManwon(reStats.medianDeposit)} · 시설완비 ${reStats.interiorRatio}%`,
        script: reStats.isSaleFocus
          ? `현재 검토 가능한 매매 매물의 중앙 매매가는 ${fmtManwon(reStats.medianSalePrice)}, 중앙 면적은 약 ${reStats.medianPyeong}평입니다.`
          : `중앙 보증금 ${fmtManwon(reStats.medianDeposit)}, 중앙 월세 ${fmtManwon(reStats.medianRent)}이며 무권리 비중이 ${reStats.noPremiumRatio}퍼센트입니다.`
      },
      {
        id: 'df_r3',
        duration: 5.0,
        badge: '② 대표 실매물 예시',
        bigStat: firstPick ? `매물 #${firstPick.propNo}` : '실매물 비교',
        headline: firstPick ? `${firstPick.address}\n${firstPickArea}` : '면적대별 실매물 비교',
        subtext: firstPick ? (firstPick.isSale ? `매매 ${fmtManwon(firstPick.salePrice)} · ${firstPick.floor}` : `보 ${fmtManwon(firstPick.deposit)} / 월 ${fmtManwon(firstPick.rent)} · ${firstPick.floor}`) : 'choi114.com 매물지도에서 실시간 조회',
        script: firstPick
          ? `대표 실매물 ${firstPick.propNo}번은 ${firstPick.address} 약 ${firstPick.pyeong}평으로 ${firstPick.isSale ? `매매가 ${fmtManwon(firstPick.salePrice)}` : `보증금 ${fmtManwon(firstPick.deposit)}, 월세 ${fmtManwon(firstPick.rent)}`} 조건입니다.`
          : '면적대별 대표 실매물은 최가네부동산 매물지도에서 바로 비교하실 수 있습니다.'
      },
      {
        id: 'df_r4',
        duration: 5.0,
        badge: '③ 계약 전 필수 체크',
        bigStat: '3가지 먼저 체크',
        headline: '건축물대장 용도 ·\n실고정비 · 원상복구 특약',
        subtext: reChecks.slice(0, 2).join(' / '),
        script: `계약 전 건축물대장 업종 인허가와 부가세·관리비를 포함한 월 실고정비, 원상복구 특약을 꼭 먼저 확인하세요.`
      },
      {
        id: 'df_r5',
        duration: 4.5,
        badge: '④ 맞춤 비교 브리핑',
        bigStat: '댓글에 "대구시세"',
        headline: '최가네부동산공인중개사사무소\n대표 최이명 · 010-3548-4000',
        subtext: '대구 수성구 수성동1가 72-3 | 제27260-2024-00085호 | choi114.com',
        script: '업종과 예산에 맞는 후보 비교표가 필요하시면 댓글에 대구시세 남기시거나 최가네부동산으로 편하게 문의하세요.'
      }
    ],
    copies: {
      instagram: (reOsmu && reOsmu.instagram && reOsmu.instagram.caption) || '',
      threads: ((reOsmu && reOsmu.threads && reOsmu.threads.posts) || []).map((p, i, arr) => `[${i + 1}/${arr.length}]\n${p}`).join('\n\n'),
      blog: `[추천 제목] ${(reOsmu && reOsmu.naverBlog && reOsmu.naverBlog.title) || reTopic}\n\n${(reOsmu && reOsmu.naverBlog && reOsmu.naverBlog.body) || ''}`
    },
    facts: reFacts.map((f, idx) => ({
      category: `실데이터 ${idx + 1}`,
      summary: f,
      status: '자체 DB 집계',
      source: `최가네부동산 (${kst.dateIso})`
    }))
  };

  const shFacts = (shOsmu && shOsmu.factSheet && Array.isArray(shOsmu.factSheet.keyFacts)) ? shOsmu.factSheet.keyFacts : (shBlueprint.keyFacts || []);
  const shChecks = (shOsmu && shOsmu.factSheet && Array.isArray(shOsmu.factSheet.checklists)) ? shOsmu.factSheet.checklists : (shBlueprint.checklists || []);

  const shBundle = {
    id: `ml_daily_${kst.dateIso}_sh`,
    kind: 'bundle',
    category: '🌅 아침 7시 자동배달 (투잡)',
    title: `[${kst.dateKst}] ${shTopic}`,
    subtitle: `${shBlueprint.nicheLabel} 고CPC 실무 가이드 · 카드 5장 + 9:16 릴스 5컷 자동 제작`,
    tags: [kst.dateIso, '아침7시자동배달', shBlueprint.nicheLabel, '올인원'],
    status: 'draft',
    theme: 'minimal_white',
    dmKeyword: '가이드',
    mode: 'info',
    coverThumb: '',
    photoUrls: [],
    brandTexts: {
      brandTop: '현장사장 실무·AI 노트',
      tipTitle: '💡 실전 한 줄 체크포인트',
      cardFooterLeft: '현장사장 실무·AI 노트',
      cardFooterRight: '밀어서 보기 →',
      reelsFooter: `현장사장 실무·AI 노트  |  ${shBlueprint.nicheLabel}`
    },
    createdAt: new Date(nowTs - 1000).toISOString(),
    updatedAt: nowTs - 1000,
    cards: [
      {
        kind: 'cover',
        kicker: `💰 ${kst.dateKst} ${shBlueprint.nicheLabel}`,
        title: shTopic.slice(0, 44),
        highlight: '공식 기관 기준 핵심 비교표 · 실전 체크리스트',
        points: (shFacts.length ? shFacts.slice(0, 3) : [shBlueprint.summary]).map((f, i) => `핵심 ${i + 1} | ${f}`),
        tip: '저장해 두시고 신청·신고 전 공식 포털을 꼭 확인하세요 →'
      },
      {
        kind: 'content',
        badgeNo: '01',
        kicker: '핵심 기준 정리',
        title: '모르면 손해 보는\n실무 핵심 2가지',
        highlight: shBlueprint.nicheLabel,
        points: (shFacts.length ? shFacts.slice(0, 2) : [shBlueprint.summary]).map((f, i) => `기준 ${i + 1} | ${f}`),
        tip: shBlueprint.summary
      },
      {
        kind: 'content',
        badgeNo: '02',
        kicker: '추가 확인 기준',
        title: '함께 챙겨야 할\n세부 포인트',
        highlight: '사전 준비로 심사·신고 오류 예방',
        points: (shFacts.slice(2, 4).length > 0
          ? shFacts.slice(2, 4).map((f, i) => `기준 ${i + 3} | ${f}`)
          : (shChecks.slice(0, 2).length > 0 ? shChecks.slice(0, 2).map((c, i) => `포인트 ${i + 1} | ${c}`) : [`핵심 요약 | ${shBlueprint.summary}`])),
        tip: '공식 공고문 기준은 시기·지자체별로 변동될 수 있습니다.'
      },
      {
        kind: 'content',
        badgeNo: '03',
        kicker: '바로 실행 체크리스트',
        title: '신청·실행 전\n필수 점검표',
        highlight: '서류 누락 없이 한 번에 준비하기',
        points: (shChecks.length ? shChecks.slice(0, 4) : [shBlueprint.summary]).map((c, i) => `체크 0${i + 1} | ${c}`),
        tip: '미리 체크해 두면 불필요한 반려와 지연을 줄일 수 있습니다.'
      },
      {
        kind: 'closing',
        kicker: '공식 기관 바로 확인하기',
        title: '지금 저장해 두고\n필요할 때 꺼내 보세요 📌',
        highlight: '공식 포털 최신 공고 확인 필수',
        points: (shBlueprint.officialLinks || []).map(l => `${l.name} | ${l.url}`),
        tip: '공식 포털 기준 자체 집필 실무 가이드 · 최신 공고를 확인하세요'
      }
    ],
    reelsScenes: [
      { id: 'sh_r1', duration: 3.5, badge: shBlueprint.nicheLabel, bigStat: '핵심 총정리', headline: shTopic.slice(0, 34), subtext: '자영업·1인 사업자 실무 가이드', script: `${shBlueprint.nicheLabel}, 몰라서 손해 보지 않도록 핵심만 20초 만에 정리해 드립니다.` },
      { id: 'sh_r2', duration: 5.0, badge: '① 핵심 기준 1', bigStat: '반드시 확인', headline: '가장 먼저 확인할\n핵심 요건', subtext: shFacts[0] || '', script: `첫째, ${shFacts[0] || shBlueprint.summary}` },
      { id: 'sh_r3', duration: 5.0, badge: '② 핵심 기준 2', bigStat: '실무 포인트', headline: '놓치기 쉬운\n두 번째 기준', subtext: shFacts[1] || '', script: `둘째, ${shFacts[1] || ''}` },
      { id: 'sh_r4', duration: 5.0, badge: '③ 실행 체크표', bigStat: '사전 점검', headline: '신청 전 2가지\n미리 챙기세요', subtext: shChecks.slice(0, 2).join(' / '), script: `실행 전에 ${shChecks.slice(0, 2).join(', 그리고 ')} 부분을 꼭 먼저 점검해 두세요.` },
      { id: 'sh_r5', duration: 4.0, badge: '④ 저장 · 공식확인', bigStat: '저장 필수', headline: '공식 포털에서\n최신 공고 확인', subtext: (shBlueprint.officialLinks || []).map(l => l.name).join(' · '), script: '도움이 되셨다면 저장해 두시고 공식 포털에서 최신 공고를 꼭 확인해 보세요.' }
    ],
    copies: {
      instagram: (shOsmu && shOsmu.instagram && shOsmu.instagram.caption) || '',
      threads: ((shOsmu && shOsmu.threads && shOsmu.threads.posts) || []).map((p, i, arr) => `[${i + 1}/${arr.length}]\n${p}`).join('\n\n'),
      blog: `[추천 제목] ${(shOsmu && shOsmu.naverBlog && shOsmu.naverBlog.title) || shTopic}\n\n${(shOsmu && shOsmu.naverBlog && shOsmu.naverBlog.body) || ''}`
    },
    facts: (shBlueprint.officialLinks || []).map(l => ({
      category: l.name,
      summary: l.url,
      status: '공식 기관',
      source: l.name
    }))
  };

  return [reBundle, shBundle];
}

  const mediaBundles = buildDailyMediaBundles(kst, reStats, reTopic, reOsmu, shBlueprint, shTopic, shOsmu);

  const issueTitle = `[아침 7시 콘텐츠 공장] ${kst.dateKst} 자체 데이터 기반 부동산·투잡 오리지널 원고`;
  const buildMdBody = (emailBadge) => [
    `# 🌅 ${issueTitle}`,
    '',
    `- **생성 시각**: ${kst.generatedAt}`,
    `- **생성 방식**: ${engine}`,
    `- **이메일 발송**: ${emailBadge}`,
    `- **🎨 이미자 직원 자동배달**: 본업·투잡 **카드뉴스 + 9:16 릴스 올인원 2세트** → \`카드·릴스 보관함\` 자동 등록 완료`,
    `- **🛡️ 저작권·품질 검증**: 본업 **${reAudit.originalityScore}점**(${reAudit.copyrightSafe ? '저작권 안전 · 기사복제 0%' : '검토 필요'}) / 투잡 **${shAudit.originalityScore}점**(${shAudit.copyrightSafe ? '저작권 안전 · 기사복제 0%' : '검토 필요'})`,
    `- **관리자 바로 열기**: https://www.choi114.com/admin (🤖 AI 회사 OS / 🗂️ 카드·릴스 보관함 / 💰 콘텐츠·투잡 공장)`,
    `- **스레드 발행**: ${threadsResult.published ? `✅ 완료 (${threadsResult.publishedIds.length}연타)` : '검수 대기 (관리자 화면에서 1클릭 발행)'}`,
    '',
    '> 💡 **저작권 안전 원칙**: 외부 언론사 기사 제목·본문을 퍼오지 않고, **최가네부동산 자체 실매물 DB 통계**와 **공식 기관(국세청·소진공·국가법령정보센터) 기준 자체 실무 가이드**로만 생성합니다.',
    '',
    '---',
    `## 1. 🏠 본업 트랙 (자체 실매물 ${reStats.totalPublicCount}건 집계): ${reTopic}`,
    '',
    '### 📝 네이버 블로그 원고',
    `**제목**: ${reOsmu?.naverBlog?.title || reTopic}`,
    '',
    reOsmu?.naverBlog?.body || '',
    '',
    '### 🧵 스레드 4연타',
    ...((reOsmu?.threads?.posts || []).map((p, i) => `**${i + 1}번 글**\n${p}\n`)),
    '',
    '---',
    `## 2. 💰 투잡 수익형 트랙 (${shBlueprint.nicheLabel}): ${shTopic}`,
    '',
    '### 💰 티스토리·워드프레스 (구글 애드센스 수익형)',
    `**제목**: ${shOsmu?.tistoryAdsense?.title || shTopic}`,
    '',
    shOsmu?.tistoryAdsense?.bodyMarkdown || '',
    '',
    '### 🧵 스레드 4연타',
    ...((shOsmu?.threads?.posts || []).map((p, i) => `**${i + 1}번 글**\n${p}\n`))
  ].join('\n');

  const emailHtml = buildDailyFactoryEmailHtml({
    kst, engine, reStats, reTopic, reOsmu, reAudit, shBlueprint, shTopic, shOsmu, shAudit, threadsResult
  });
  const emailResult = await maybeSendResendEmail(issueTitle, buildMdBody('Resend 발송 진행'), emailHtml);
  const emailBadge = emailResult.sent
    ? '✅ 관리자 알림 메일 자동 발송 완료 (Resend)'
    : `⚠️ 메일 미발송 (${emailResult.status || emailResult.reason || 'unknown'})`;

  const draftPayload = {
    version: 3,
    dateIso: kst.dateIso,
    dateKst: kst.dateKst,
    generatedAt: kst.generatedAt,
    emailSent: Boolean(emailResult.sent),
    emailChannel: emailResult.sent ? 'resend' : (emailResult.reason || String(emailResult.status || 'none')),
    engine,
    aiExpanded: isAiGenerated,
    copyrightPolicy: '100% 자체 실매물 데이터 및 자체 집필 실무 가이드 기반 (외부 기사 본문·제목 무단 복제 0%)',
    threadsPublished: Boolean(threadsResult.published),
    threadsPublishInfo: threadsResult,
    mediaBundles,
    realestate: {
      niche: 'realestate',
      topic: reTopic,
      statsSummary: {
        totalPublicCount: reStats.totalPublicCount,
        segmentCount: reStats.segmentCount,
        medianDeposit: reStats.medianDeposit,
        medianRent: reStats.medianRent,
        medianRentPerPyeong: reStats.medianRentPerPyeong,
        noPremiumRatio: reStats.noPremiumRatio
      },
      referenceLinks: reMarketSignals.slice(0, 3),
      qualityAudit: reAudit,
      osmu: reOsmu
    },
    sidehustle: {
      niche: shBlueprint.niche,
      nicheLabel: shBlueprint.nicheLabel,
      topic: shTopic,
      officialLinks: shBlueprint.officialLinks,
      referenceLinks: shMarketSignals.slice(0, 3),
      qualityAudit: shAudit,
      osmu: shOsmu
    }
  };

  fs.mkdirSync(path.dirname(DRAFT_JSON_PATH), { recursive: true });
  fs.writeFileSync(DRAFT_JSON_PATH, JSON.stringify(draftPayload, null, 2) + '\n', 'utf8');

  const mdBody = buildMdBody(emailBadge);
  fs.writeFileSync(REPORT_MD_PATH, mdBody, 'utf8');

  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `skipped=false\ntitle=${issueTitle}\n`);
  }

  console.log(`✅ Generated v3 copyright-safe content factory draft + ${mediaBundles.length} media bundles: ${DRAFT_JSON_PATH}`);
  console.log(`   Engine: ${engine}`);
  console.log(`   Email (Resend -> ${ADMIN_NOTIFY_EMAIL}): ${emailResult.sent ? `✅ SENT (HTTP ${emailResult.status})` : `⚠️ NOT SENT (${emailResult.status || emailResult.reason || ''} ${emailResult.detail || ''})`}`);
  console.log(`   Real Estate (${reStats.segmentCount}/${reStats.totalPublicCount} listings): ${reTopic} [Score ${reAudit.originalityScore}]`);
  console.log(`   Side-Hustle (${shBlueprint.nicheLabel}): ${shTopic} [Score ${shAudit.originalityScore}]`);
}

main().catch((err) => {
  console.error('❌ daily-content-factory failed:', err);
  process.exit(1);
});
