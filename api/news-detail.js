import fs from 'fs';
import path from 'path';

const BASE_URL = 'https://www.choi114.com';
const POSTS_CACHE_TTL_MS = 60 * 1000;

let _postsCache = { data: null, metaMap: null, fetchedAt: 0 };

const NON_PLACE_DONG = new Set([
  '부동', '유동', '자동', '공동', '이동', '변동', '활동', '운동', '행동', '연동', '노동', '진동',
  '가동', '작동', '일동', '단동', '독동', '최가네부동', '대구부동', '가네부동', '고용노동',
  '상가부동', '사무실부동', '대구동', '경북동', '영남동',
  '전용면', '공급면', '연면', '계약면', '전면', '정면', '측면', '후면', '도로면', '평면',
  '방면', '배면', '지면', '이면', '대지면', '건축면', '토지면', '임대면', '양면', '삼면',
  '사면', '단면', '외면', '내면', '표면', '실면', '가면', '하면', '되면', '보면', '주면'
]);

function toCdnImgUrl(url) {
  if (!url) return '';
  const u = String(url).trim();
  if (u.includes('raw.githubusercontent.com')) {
    return u.replace(/raw\.githubusercontent\.com\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)\/main\//g, 'cdn.jsdelivr.net/gh/$1/$2@main/');
  }
  return u;
}

function escHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractPropertyNumber(p) {
  if (!p) return '';
  const fullText = ((p.title || '') + ' ' + (p.content || '')).normalize('NFC');
  const m = fullText.match(/매물\s*번호\s*[:：]?\s*([0-9]{3,5})/i);
  if (m) return m[1];
  const m2 = fullText.match(/(?:NO|No|no)\.?\s*([0-9]{3,5})/);
  if (m2) return m2[1];
  return String(p.id || '').slice(-4);
}

function extractDong(cleanLoc, title, specBlock) {
  const candidates = [cleanLoc, title, specBlock];
  const re = /(?:^|[\s,(·/\[])([가-힣]{1,5}(?:동[0-9]*가?|읍|면|로[0-9]+가))(?=$|[\s,.)·/\]0-9]|상가|사무실|빌딩|건물|임대|매매|역|인근|대로|네거리|사거리|오거리|육거리|삼거리|시장|공원|병원|학교|초등학교|중학교|고등학교|아파트|타워|스퀘어|프라자|센터|오피스|주택|토지|공장|식당|카페|학원|의원|약국)/g;
  for (const text of candidates) {
    if (!text) continue;
    const cleaned = String(text)
      .replace(/최가네부동산[^\s]*/g, ' ')
      .replace(/부동산/g, ' ')
      .replace(/유동인구/g, ' ')
      .replace(/자동문/g, ' ');
    let m;
    re.lastIndex = 0;
    while ((m = re.exec(cleaned)) !== null) {
      const token = m[1];
      if (!token || token.length < 2) continue;
      if (NON_PLACE_DONG.has(token)) continue;
      if (/(?:부동|유동|자동|공동|이동|활동|운동|행동|노동|전용면|공급면|계약면|연면|대지면|건축면|토지면|도로면|전면|정면|측면|방면|이면)$/.test(token)) continue;
      return token;
    }
  }
  return '';
}

function formatFloorDisplay(rawFloor) {
  let f = String(rawFloor || '').trim().split('/')[0].trim();
  f = f.replace(/\([^)]*\)/g, '').trim();
  if (/^\d+$/.test(f)) f += '층';
  f = f
    .replace(/^지상\s*(\d+층)/, '$1')
    .replace(/~\s*지상\s*(\d+층)/g, '~$1')
    .replace(/^(\d+)층~(\d+층)$/, '$1~$2')
    .replace(/지하\s*(\d+)층~(\d+층)/g, '지하$1~$2')
    .replace(/\s+/g, ' ')
    .trim();
  return f;
}

function extractFloor(title, specBlock) {
  // 1. Explicitly match "해당 층수" / "해당층" first (never "총 층수")
  const mExact = specBlock.match(/해당\s*층수?\s*[:：]\s*([^\n<]+)/i);
  if (mExact) return formatFloorDisplay(mExact[1]);

  // 2. Fallback: standalone floor line not prefixed by 총/전체
  const lines = specBlock.split('\n');
  for (const line of lines) {
    if (/총\s*층|전체\s*층/.test(line)) continue;
    const lm = line.match(/(?:^|[^가-힣])층수?\s*[:：]\s*([^\n<]+)/i);
    if (lm) return formatFloorDisplay(lm[1]);
  }

  // 3. Fallback from title
  const tf = title.match(/(지하\s*\d+층|B\d+층|\d+층|통건물|전층)/i);
  return tf ? tf[1].replace(/\s+/g, '') : '';
}

function extractArea(title, specBlock, isSale) {
  const patterns = isSale
    ? [
        { label: '연면적', re: /연면적\s*[:：]\s*([^\n<]+)/i },
        { label: '전용', re: /전용\s*면적\s*[:：]\s*([^\n<]+)/i },
        { label: '대지', re: /대지\s*면적\s*[:：]\s*([^\n<]+)/i },
        { label: '', re: /공급\s*면적\s*[:：]\s*([^\n<]+)/i }
      ]
    : [
        { label: '전용', re: /전용\s*면적\s*[:：]\s*([^\n<]+)/i },
        { label: '공급', re: /공급\s*면적\s*[:：]\s*([^\n<]+)/i },
        { label: '', re: /계약\s*면적\s*[:：]\s*([^\n<]+)/i },
        { label: '', re: /(?:면적|평수)\s*[:：]\s*([^\n<]+)/i }
      ];

  for (const { label, re } of patterns) {
    const m = specBlock.match(re);
    if (!m) continue;
    const raw = m[1].trim();
    const pm = raw.match(/([0-9]+(?:\.[0-9]+)?)\s*평/);
    if (pm) {
      const pyeong = Math.round(parseFloat(pm[1]));
      return { display: `${label ? label + ' ' : ''}${pyeong}평`, pyeong };
    }
    const m2 = raw.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:㎡|m2)/i);
    if (m2) {
      const pyeong = Math.round(parseFloat(m2[1]) / 3.30578);
      return { display: `${label ? label + ' ' : ''}${pyeong}평`, pyeong };
    }
  }

  const tp = (title + ' ' + specBlock).match(/([0-9]+(?:\.[0-9]+)?)\s*평/);
  if (tp) {
    const pyeong = Math.round(parseFloat(tp[1]));
    return { display: `${pyeong}평`, pyeong };
  }
  return { display: '', pyeong: 0 };
}

function parseKoreanPriceToWon(rawVal) {
  if (!rawVal) return 0;
  const s = String(rawVal).replace(/,/g, '').trim();
  if (/협의|문의|별도/.test(s) && !/\d/.test(s)) return 0;
  // Explicit small won-only string like "5000원" without 억/천/만
  if (!/[억천만]/.test(s) && /원/.test(s)) {
    const mWon = s.match(/([0-9]+(?:\.[0-9]+)?)\s*원/);
    if (mWon) return Math.round(parseFloat(mWon[1]));
  }
  let totalManwon = 0;
  const eokMatch = s.match(/([0-9]+(?:\.[0-9]+)?)\s*억/);
  let rest = s;
  if (eokMatch) {
    totalManwon += parseFloat(eokMatch[1]) * 10000;
    rest = s.slice(s.indexOf(eokMatch[0]) + eokMatch[0].length);
  }
  const cheonMatch = rest.match(/([0-9]+(?:\.[0-9]+)?)\s*천/);
  if (cheonMatch) {
    totalManwon += parseFloat(cheonMatch[1]) * 1000;
    rest = rest.slice(rest.indexOf(cheonMatch[0]) + cheonMatch[0].length);
  }
  const manMatch = rest.match(/([0-9]+(?:\.[0-9]+)?)\s*만/);
  if (manMatch) {
    totalManwon += parseFloat(manMatch[1]);
  } else {
    // Handle trailing bare digits like "1억 5000" (manwon) or plain "200" (manwon)
    const pureNum = rest.match(/([0-9]+(?:\.[0-9]+)?)/);
    if (pureNum) {
      const n = parseFloat(pureNum[1]);
      if (eokMatch && n > 0 && n < 10000) totalManwon += n;
      else if (!eokMatch && !cheonMatch) totalManwon += n;
    }
  }
  return Math.round(totalManwon * 10000);
}

function formatCompactPriceVal(v) {
  return String(v || '')
    .replace(/부가세\s*별도/gi, '')
    .replace(/부가세\s*포함/gi, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/만원/g, '만')
    .replace(/억원/g, '억')
    .replace(/원/g, '')
    .replace(/\b(\d+)0000만/g, '$1억')
    .replace(/\b(\d)000만/g, '$1천')
    .replace(/\s+/g, '')
    .trim();
}

function parsePostMeta(post, baseUrl = BASE_URL) {
  const isListing = !post.category || post.category === '매물리스트' || post.category === '매물';
  const rawContent = (post.content || '').replace(/<style[\s\S]*?<\/style>/gi, '');
  const content = rawContent
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ');
  const specBlock = content.split(/주요\s*중개\s*이력|개업공인중개사/)[0] || content;

  const title = (post.title || '').trim();
  const cleanTitleForDisplay = title.replace(/[✨📢😊💼🏢⭐🔎🏬]/g, '').replace(/\s+/g, ' ').trim();
  const address = (post.address || '').trim();
  const coords = (Array.isArray(post.coordinates) && post.coordinates.length === 2)
    ? post.coordinates
    : [35.8599, 128.6146];
  const pid = post.id || '';
  const postUrl = `${baseUrl}/news-detail?id=${pid}`;

  // 1. First image (prefer fast jsDelivr CDN URL)
  const firstImgMatch = rawContent.match(/!\[.*?\]\((https?:\/\/[^\s)]+)\)/) || rawContent.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
  const ogImage = firstImgMatch ? toCdnImgUrl(firstImgMatch[1]) : `${baseUrl}/og_home.jpg`;

  // 2. Location extraction (cleanLoc, guStr, dongStr)
  let loc = address;
  if (!loc) {
    const mLoc = specBlock.match(/위치\s*[:：]\s*([^\n]+)/);
    if (mLoc) loc = mLoc[1].trim();
  }
  if (!loc) {
    const mTloc = title.match(/(대구\s*[가-힣]+구?\s*[가-힣0-9]+(?:동|가|읍|면)?)/);
    if (mTloc) loc = mTloc[1].trim();
  }
  if (!loc) loc = '대구';
  const cleanLoc = loc.replace(/대구광역시/g, '대구').replace(/\s+/g, ' ').trim();

  const mGu = `${cleanLoc} ${title} ${specBlock.slice(0, 300)}`.match(/((?:수성|달서|중|동|서|남|북)구|(?:달성|군위|칠곡)군|경산시?)/);
  const guStr = mGu ? (mGu[1] === '경산' ? '경산시' : mGu[1]) : '';
  const dongStr = extractDong(cleanLoc, title, specBlock);

  let locDisplay = cleanLoc;
  if (!locDisplay.startsWith('대구') && !locDisplay.startsWith('경산')) {
    if (guStr === '경산시') {
      locDisplay = `경산시 ${dongStr || cleanLoc}`.trim();
    } else if (guStr) {
      locDisplay = `대구 ${guStr} ${dongStr || cleanLoc}`.replace(/\s+/g, ' ').trim();
    } else {
      locDisplay = `대구 ${cleanLoc}`.trim();
    }
  } else if (guStr && !locDisplay.includes(guStr) && guStr !== '경산시') {
    locDisplay = locDisplay.replace(/^대구\s*/, `대구 ${guStr} `);
  }

  // 3. Price extraction
  const mDep = specBlock.match(/보증금\s*[:：]\s*([^\n]+)/);
  const deposit = mDep ? mDep[1].trim() : '';
  const mRent = specBlock.match(/월세\s*[:：]\s*([^\n]+)/);
  const rent = mRent ? mRent[1].trim() : '';
  const mSale = specBlock.match(/매매가\s*[:：]\s*([^\n]+)/);
  const sale = mSale ? mSale[1].trim() : '';
  const mParking = specBlock.match(/주차\s*[:：]\s*([^\n]+)/);
  const parkingStr = mParking ? mParking[1].trim() : '';
  const mPremium = specBlock.match(/권리금(?:\([^)]*\))?\s*[:：]\s*([^\n]+)/);
  const premiumStr = mPremium ? mPremium[1].trim() : (/무권리/.test(title + ' ' + specBlock) ? '무권리' : '');

  const saleWon = parseKoreanPriceToWon(sale);
  const rentWon = parseKoreanPriceToWon(rent);
  const depositWon = parseKoreanPriceToWon(deposit);
  const numericPriceWon = saleWon || rentWon || depositWon || 0;

  const compactDep = formatCompactPriceVal(deposit);
  const compactRent = formatCompactPriceVal(rent);
  const compactSale = formatCompactPriceVal(sale);

  const priceParts = [];
  if (deposit) priceParts.push(compactDep === '0' ? '무보증(0원)' : `보증금 ${compactDep}`);
  if (rent) priceParts.push(`월 ${compactRent}`);
  if (sale) priceParts.push(`매매가 ${compactSale}`);
  const priceStr = priceParts.join(' / ');

  let titlePriceShort = '';
  if (sale) titlePriceShort = `매매 ${compactSale}`;
  else if (deposit && rent) titlePriceShort = compactDep === '0' ? `무보증/월${compactRent}` : `보${compactDep}/월${compactRent}`;
  else if (rent) titlePriceShort = `월${compactRent}`;
  else if (deposit) titlePriceShort = `보${compactDep}`;

  // 4. Trade, category, area & floor
  let trade = '임대';
  if (/매매/i.test(title) || /매매가\s*[:：]/i.test(specBlock) || sale) trade = '매매';

  let fullType = `상가 ${trade}`;
  if (/사무실/i.test(title)) fullType = `사무실 ${trade}`;
  else if (/상가주택/i.test(title) && trade === '매매') fullType = '상가주택 매매';
  else if (/(?:상가건물|건물|빌딩)/i.test(title) && trade === '매매') fullType = '상가건물 매매';
  else if (/상가/i.test(title)) fullType = `상가 ${trade}`;
  else if (/공장/i.test(title)) fullType = `공장 ${trade}`;
  else if (/병의원|병원|의원/i.test(title)) fullType = `병의원 ${trade}`;
  else if (/학원/i.test(title)) fullType = `학원 ${trade}`;
  else if (post.category && post.category !== '매물리스트') fullType = `${post.category} ${trade}`;

  let mainCategory = '상가';
  if (/사무실/i.test(title)) mainCategory = '사무실';
  else if (/상가/i.test(title)) mainCategory = '상가';
  else if (/공장/i.test(title) || /공장/i.test(specBlock)) mainCategory = '공장';
  else if (/병의원|병원|의원/i.test(title) || /병의원|병원|의원/i.test(specBlock)) mainCategory = '병의원';
  else if (/사무실/i.test(specBlock)) mainCategory = '사무실';

  const areaObj = extractArea(title, specBlock, trade === '매매');
  const pyeongNum = areaObj.pyeong;
  const fullAreaDisplay = areaObj.display;
  const floorStr = extractFloor(title, specBlock);

  const specParts = [];
  if (floorStr) specParts.push(floorStr);
  if (fullAreaDisplay) specParts.push(fullAreaDisplay);
  const specStr = specParts.join(' ');

  const propNo = extractPropertyNumber(post);

  // 5. Clean, non-stuffed keywords & high-CTR Title (45~65 chars ideal for Google & Naver)
  const kwList = [];
  if (dongStr) kwList.push(`${dongStr}${mainCategory}${trade}`);
  if (guStr) kwList.push(`${guStr}${mainCategory}${trade}`);
  if (pyeongNum >= 10) {
    const band = Math.floor(pyeongNum / 10) * 10;
    if (dongStr) kwList.push(`${dongStr}${band}평대`);
    if (guStr) kwList.push(`${guStr}${band}평대`);
  }
  if (trade === '임대') {
    kwList.push('대구상가임대', '대구사무실임대', '대구상가월세');
  } else {
    kwList.push(mainCategory === '공장' ? '대구공장매매' : '대구상가매매', '대구건물매매', '대구상가건물매매');
  }
  const uniqueKws = [...new Set(kwList)];
  const metaKeywords = uniqueKws.slice(0, 8).join(', ') + ', 최가네부동산';

  let metaTitle = '';
  if (isListing) {
    const baseParts = [locDisplay, fullType];
    if (specStr) baseParts.push(specStr);
    metaTitle = baseParts.join(' ');
    if (titlePriceShort) metaTitle += ` (${titlePriceShort})`;
    metaTitle += ` #${propNo} - 최가네부동산`;
  } else {
    metaTitle = `${cleanTitleForDisplay || '부동산 가이드'} - 최가네부동산공인중개사사무소`;
  }

  // 6. Unique, feature-first Meta Description (no boilerplate spam!)
  const mFeat = [...specBlock.matchAll(/(?:🔎|▶)\s*([^\n]+)/g)]
    .map(m => m[1].replace(/\s+/g, ' ').trim())
    .filter(s => s.length > 3 && !/최가네부동산|010-3548-4000/.test(s));
  const featSummary = mFeat.length > 0
    ? mFeat.slice(0, 2).join(' · ')
    : `${locDisplay} 핵심 상권 실매물, 즉시 상담 및 현장 확인 가능`;

  let metaDesc = '';
  if (isListing) {
    const dParts = [`${locDisplay} ${fullType} (매물번호 ${propNo})`];
    if (specStr) dParts.push(specStr);
    if (priceStr) dParts.push(priceStr);
    if (premiumStr && /무권리|없음/.test(premiumStr)) dParts.push('무권리');
    if (mFeat.length > 0) dParts.push(mFeat[0]);
    metaDesc = `${dParts.join(' | ')} - 대구 상가·사무실 전문 최가네부동산 (010-3548-4000)`;
    if (metaDesc.length > 160) metaDesc = metaDesc.slice(0, 157) + '...';
  } else {
    const plainSnippet = specBlock
      .replace(/!\[.*?\]\(.*?\)/g, '')
      .replace(/[✨📢😊💼🏢⭐🔎🏬━👉🗺️]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 125);
    metaDesc = `${cleanTitleForDisplay} - ${plainSnippet} | 최가네부동산공인중개사사무소`;
  }

  // 7. Timestamps
  const idTs = Number(post.id);
  const updTs = Number(post.updatedAt || post.id);
  const datePosted = (!isNaN(idTs) && idTs > 1000000000000)
    ? new Date(idTs).toISOString().split('T')[0]
    : new Date().toISOString().split('T')[0];
  const dateModified = (!isNaN(updTs) && updTs > 1000000000000)
    ? new Date(updTs).toISOString().split('T')[0]
    : datePosted;

  // 8. FAQ items (rendered BOTH visibly in HTML AND in FAQPage JSON-LD for 100% Google AEO compliance)
  const faqItems = isListing
    ? [
        {
          q: `${locDisplay} ${fullType} (매물번호 ${propNo})의 금액 조건과 규모는 어떻게 되나요?`,
          a: `매물번호 ${propNo}번은 ${locDisplay}에 위치한 ${fullType} 100% 실매물로, ${specStr ? `규모는 ${specStr}이며 ` : ''}${priceStr ? `조건은 ${priceStr}입니다.` : '합리적인 조건으로 협의 가능합니다.'}${premiumStr ? ` 권리금 조건은 ${premiumStr}입니다.` : ''}`
        },
        {
          q: `${locDisplay} ${fullType} (매물번호 ${propNo})의 주요 특징과 주차 여건은 어떤가요?`,
          a: `${featSummary}.${parkingStr ? ` 주차 조건은 ${parkingStr}입니다.` : ''} 업종 적합성 및 내부 시설 세부 사항은 현장 확인 시 상세히 안내해 드립니다.`
        },
        {
          q: `매물번호 ${propNo}번 현장 방문 예약 및 조건 협의는 어떻게 진행하나요?`,
          a: `최가네부동산공인중개사사무소(대표소장 최이명, 010-3548-4000)로 전화 또는 카카오톡 1:1 상담 시 "매물번호 ${propNo}번"을 말씀해 주시면 당일 계약 가능 여부와 현장 임장 일정을 바로 안내해 드립니다.`
        }
      ]
    : [];

  // 9. Valid Schema.org JSON-LD (Zero non-standard types; RealEstateListing for listings, Article for guides)
  const placeNode = {
    '@type': 'Place',
    'name': cleanTitleForDisplay || `${locDisplay} ${fullType}`,
    'address': {
      '@type': 'PostalAddress',
      'addressRegion': guStr === '경산시' ? '경상북도' : '대구광역시',
      'addressLocality': guStr || '대구광역시',
      'streetAddress': locDisplay,
      'addressCountry': 'KR'
    },
    'geo': {
      '@type': 'GeoCoordinates',
      'latitude': Number(coords[0]) || 35.8599,
      'longitude': Number(coords[1]) || 128.6146
    }
  };

  const agentNode = {
    '@type': 'RealEstateAgent',
    'name': '최가네부동산공인중개사사무소',
    'url': `${baseUrl}/`,
    'telephone': '+82-10-3548-4000',
    'image': `${baseUrl}/og_home.jpg`,
    'address': {
      '@type': 'PostalAddress',
      'streetAddress': '수성동1가 72-3',
      'addressLocality': '수성구',
      'addressRegion': '대구광역시',
      'addressCountry': 'KR'
    }
  };

  const breadcrumbNode = {
    '@type': 'BreadcrumbList',
    'itemListElement': [
      {
        '@type': 'ListItem',
        'position': 1,
        'name': '최가네부동산',
        'item': `${baseUrl}/`
      },
      {
        '@type': 'ListItem',
        'position': 2,
        'name': isListing ? '대구 상가·사무실 매물리스트' : (post.category || '부동산 소식'),
        'item': `${baseUrl}/property-news`
      },
      {
        '@type': 'ListItem',
        'position': 3,
        'name': isListing ? `${locDisplay} ${fullType} (#${propNo})` : cleanTitleForDisplay,
        'item': postUrl
      }
    ]
  };

  let schemaGraph;
  if (isListing) {
    const isSoldOut = /거래\s*완료|계약\s*완료|임대\s*완료|매매\s*완료/.test(`${title} ${specBlock.slice(0, 200)}`);
    const offerNode = {
      '@type': 'Offer',
      'priceCurrency': 'KRW',
      'description': priceStr || '상담 문의 (010-3548-4000)',
      'businessFunction': trade === '매매' ? 'http://purl.org/goodrelations/v1#Sell' : 'http://purl.org/goodrelations/v1#LeaseOut',
      'availability': isSoldOut ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
      'url': postUrl,
      'seller': agentNode,
      'itemOffered': placeNode
    };
    if (numericPriceWon > 0) {
      offerNode.price = String(numericPriceWon);
    }

    schemaGraph = [
      {
        '@type': 'RealEstateListing',
        'name': metaTitle,
        'description': metaDesc,
        'url': postUrl,
        'image': [ogImage],
        'datePosted': datePosted,
        'dateModified': dateModified,
        'about': placeNode,
        'offers': offerNode
      },
      breadcrumbNode,
      {
        '@type': 'FAQPage',
        'mainEntity': faqItems.map(item => ({
          '@type': 'Question',
          'name': item.q,
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': item.a
          }
        }))
      }
    ];
  } else {
    schemaGraph = [
      {
        '@type': 'Article',
        'headline': cleanTitleForDisplay || metaTitle,
        'description': metaDesc,
        'url': postUrl,
        'image': [ogImage],
        'datePublished': datePosted,
        'dateModified': dateModified,
        'author': {
          '@type': 'Person',
          'name': '최이명',
          'jobTitle': '대표 공인중개사'
        },
        'publisher': agentNode,
        'mainEntityOfPage': {
          '@type': 'WebPage',
          '@id': postUrl
        }
      },
      breadcrumbNode
    ];
  }

  const schemaJsonLd = {
    '@context': 'https://schema.org',
    '@graph': schemaGraph
  };

  return {
    isListing,
    metaTitle,
    metaDesc,
    metaKeywords,
    ogImage,
    postUrl,
    schemaJsonLd,
    cleanLoc,
    locDisplay,
    coords,
    guStr,
    dongStr,
    fullType,
    trade,
    mainCategory,
    pyeongNum,
    rentWon,
    saleWon,
    depositWon,
    specStr,
    floorStr,
    fullAreaDisplay,
    priceStr,
    parkingStr,
    premiumStr,
    propNo,
    faqItems
  };
}

function buildQuickSummary(post) {
  const isListing = !post.category || post.category === '매물리스트' || post.category === '매물';
  const rawContent = (post.content || '').replace(/<style[\s\S]*?<\/style>/gi, '');
  const content = rawContent
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ');
  const specBlock = content.split(/주요\s*중개\s*이력|개업공인중개사/)[0] || content;
  const title = (post.title || '').trim();
  let loc = (post.address || '').trim();
  if (!loc) {
    const mLoc = specBlock.match(/위치\s*[:：]\s*([^\n]+)/);
    if (mLoc) loc = mLoc[1].trim();
  }
  const cleanLoc = (loc || '대구').replace(/대구광역시/g, '대구').trim();
  const mGu = `${cleanLoc} ${title} ${specBlock.slice(0, 300)}`.match(/((?:수성|달서|중|동|서|남|북)구|(?:달성|군위|칠곡)군|경산시?)/);
  const guStr = mGu ? (mGu[1] === '경산' ? '경산시' : mGu[1]) : '';
  const dongStr = extractDong(cleanLoc, title, specBlock);

  const mDep = specBlock.match(/보증금\s*[:：]\s*([^\n]+)/);
  const mRent = specBlock.match(/월세\s*[:：]\s*([^\n]+)/);
  const mSale = specBlock.match(/매매가\s*[:：]\s*([^\n]+)/);
  const mMgmt = specBlock.match(/관리비\s*[:：]\s*([^\n]+)/);
  const mPark = specBlock.match(/주차\s*[:：]\s*([^\n]+)/);
  const mPrem = specBlock.match(/권리금(?:\([^)]*\))?\s*[:：]\s*([^\n]+)/);
  const deposit = mDep ? mDep[1].trim() : '';
  const rent = mRent ? mRent[1].trim() : '';
  const sale = mSale ? mSale[1].trim() : '';
  const mgmt = mMgmt ? mMgmt[1].trim() : '';
  const parking = mPark ? mPark[1].trim() : '';
  const premium = mPrem ? mPrem[1].trim() : '';

  const trade = (/매매/i.test(title) || /매매가\s*[:：]/i.test(specBlock) || sale) ? '매매' : '임대';
  let mainCategory = '상가';
  if (/사무실/i.test(title)) mainCategory = '사무실';
  else if (/공장/i.test(title)) mainCategory = '공장';
  else if (/병의원|병원|의원/i.test(title)) mainCategory = '병의원';

  const areaObj = extractArea(title, specBlock, trade === '매매');
  const floorStr = extractFloor(title, specBlock);
  const specStr = [floorStr, areaObj.display].filter(Boolean).join(' ');

  const priceParts = [];
  if (deposit) {
    const cd = formatCompactPriceVal(deposit);
    priceParts.push(cd === '0' ? '무보증' : `보증금 ${cd}`);
  }
  if (rent) priceParts.push(`월 ${formatCompactPriceVal(rent)}`);
  if (sale) priceParts.push(`매매가 ${formatCompactPriceVal(sale)}`);

  const fullHay = `${title} ${specBlock}`;
  const isNoPremium = /무권리|권리금\s*[:：]?\s*(없음|무|0원?)/.test(fullHay) || (premium && /없음|무|0/.test(premium));
  const hasInterior = /인테리어\s*완비|시설\s*완비|풀인테리어|룸\s*완비|에어컨\s*완비/.test(fullHay);

  return {
    isListing,
    propNo: extractPropertyNumber(post),
    cleanLoc,
    guStr,
    dongStr,
    trade,
    isSale: trade === '매매',
    mainCategory,
    pyeongNum: areaObj.pyeong,
    floorStr,
    deposit,
    rent,
    sale,
    mgmt,
    parking,
    premium: isNoPremium ? '무권리' : premium,
    isNoPremium: Boolean(isNoPremium),
    hasInterior: Boolean(hasInterior),
    depositWon: parseKoreanPriceToWon(deposit),
    rentWon: parseKoreanPriceToWon(rent),
    saleWon: parseKoreanPriceToWon(sale),
    specStr,
    priceStr: priceParts.join(' / ')
  };
}

async function fetchWithTimeout(url, init = {}, ms = 6000) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, Object.assign({}, init, { signal: ctrl.signal }));
  } finally {
    clearTimeout(tid);
  }
}

async function fetchPostsFast(postsPath) {
  const now = Date.now();
  if (_postsCache.data && (now - _postsCache.fetchedAt) < POSTS_CACHE_TTL_MS) {
    return _postsCache;
  }

  let posts = null;
  const token = (process.env.GITHUB_TOKEN || '').trim();

  // Tier 1: Direct raw.githubusercontent.com from landing-page-assets (no 1MB limit, fast, no API rate limit)
  try {
    const rawRes = await fetchWithTimeout(`https://raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main/data/posts.json?t=${Math.floor(now / 60000)}`, {
      headers: { 'User-Agent': 'Vercel-Serverless-Function' }
    }, 6000);
    if (rawRes.ok) {
      posts = await rawRes.json();
    }
  } catch (e) {}

  // Tier 2: GitHub REST API with raw media type (supports up to 100MB, real-time fallback)
  if (!posts && token) {
    try {
      const apiRes = await fetchWithTimeout(`https://api.github.com/repos/cym10003-cyber/landing-page-assets/contents/data/posts.json`, {
        headers: {
          'Accept': 'application/vnd.github.raw',
          'Authorization': `Bearer ${token}`,
          'User-Agent': 'Vercel-Serverless-Function'
        },
        cache: 'no-store'
      }, 6000);
      if (apiRes.ok) {
        posts = await apiRes.json();
      }
    } catch (e) {}
  }

  // Tier 3: Legacy repo raw fallback
  if (!posts) {
    try {
      const legacyRes = await fetchWithTimeout(`https://raw.githubusercontent.com/cym10003-cyber/landing-page/main/data/posts.json`, {
        headers: { 'User-Agent': 'Vercel-Serverless-Function' }
      }, 6000);
      if (legacyRes.ok) {
        posts = await legacyRes.json();
      }
    } catch (e) {}
  }

  // Tier 4: Bundled local file fallback
  if (!posts && fs.existsSync(postsPath)) {
    try {
      posts = JSON.parse(fs.readFileSync(postsPath, 'utf8'));
    } catch (e) {}
  }

  if (Array.isArray(posts)) {
    const metaMap = new Map();
    for (const p of posts) {
      if (p && p.id) metaMap.set(String(p.id), buildQuickSummary(p));
    }
    _postsCache = { data: posts, metaMap, fetchedAt: now };
    return _postsCache;
  }

  return { data: null, metaMap: new Map(), fetchedAt: 0 };
}

async function fetchPostsRealtime() {
  const token = (process.env.GITHUB_TOKEN || '').trim();
  const now = Date.now();
  let posts = null;

  // Prefer GitHub REST API raw media type (zero CDN lag immediately after a new post commit)
  if (token) {
    try {
      const apiRes = await fetchWithTimeout(`https://api.github.com/repos/cym10003-cyber/landing-page-assets/contents/data/posts.json`, {
        headers: {
          'Accept': 'application/vnd.github.raw',
          'Authorization': `Bearer ${token}`,
          'User-Agent': 'Vercel-Serverless-Function'
        },
        cache: 'no-store'
      }, 6000);
      if (apiRes.ok) {
        posts = await apiRes.json();
      }
    } catch (e) {}
  }

  if (!posts) {
    try {
      const rawRes = await fetchWithTimeout(`https://raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main/data/posts.json?t=${now}`, {
        headers: { 'User-Agent': 'Vercel-Serverless-Function' },
        cache: 'no-store'
      }, 6000);
      if (rawRes.ok) {
        posts = await rawRes.json();
      }
    } catch (e) {}
  }

  if (Array.isArray(posts)) {
    const metaMap = new Map();
    for (const p of posts) {
      if (p && p.id) metaMap.set(String(p.id), buildQuickSummary(p));
    }
    _postsCache = { data: posts, metaMap, fetchedAt: now };
    return _postsCache;
  }
  return null;
}

function findPostByIdOrNumber(posts, id) {
  const idStr = String(id).trim();
  // 1. Exact ID match
  let post = posts.find(p => p && String(p.id) === idStr);
  if (post) return post;

  // 2. Exact 3~5 digit property number match (title match ALWAYS beats body cross-references; prefer public posts)
  const cleanId = idStr.replace(/[^0-9]/g, '');
  if (cleanId && cleanId.length >= 3 && cleanId.length <= 5) {
    const propRegex = new RegExp(`(?:매물\\s*번호|NO|No|no)\\s*[:：.]?\\s*${cleanId}(?!\\d)`);
    const titleMatches = posts.filter(p => p && propRegex.test(String(p.title || '').normalize('NFC')));
    if (titleMatches.length > 0) {
      return titleMatches.find(m => m.isPrivate !== true) || titleMatches[0];
    }
    const bodyMatches = posts.filter(p => p && propRegex.test(String(p.content || '').normalize('NFC')));
    if (bodyMatches.length > 0) {
      return bodyMatches.find(m => m.isPrivate !== true) || bodyMatches[0];
    }
  }
  return null;
}

function compactPostForList(p, cachedMeta) {
  const c = String(p.content || '');
  const meta = cachedMeta || buildQuickSummary(p);
  const firstImgM = c.match(/!\[[^\]]*\]\(([^)]+)\)/) || c.match(/<img[^>]+src=['"]([^'"]+)['"]/i);
  const firstImg = firstImgM ? `![](${toCdnImgUrl(firstImgM[1])})` : '';
  let text = c
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<video[\s\S]*?<\/video>/gi, '')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/<img[^>]*>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
  if (text.length > 850) text = text.slice(0, 850);
  const compactContent = firstImg ? `${firstImg}\n${text}` : text;
  return {
    id: p.id,
    title: p.title,
    category: p.category,
    date: p.date,
    address: p.address,
    coordinates: p.coordinates,
    isPrivate: false,
    updatedAt: p.updatedAt,
    content: compactContent,
    _lite: true,
    _meta: {
      propNo: meta.propNo,
      gu: meta.guStr,
      dong: meta.dongStr,
      deposit: meta.deposit,
      rent: meta.rent,
      salePrice: meta.sale,
      mgmt: meta.mgmt,
      depositWon: meta.depositWon,
      rentWon: meta.rentWon,
      saleWon: meta.saleWon,
      pyeong: meta.pyeongNum,
      floor: meta.floorStr,
      isSale: meta.isSale,
      isNoPremium: meta.isNoPremium,
      hasInterior: meta.hasInterior,
      parking: meta.parking,
      priceText: meta.priceStr,
      specText: meta.specStr
    }
  };
}

export default async function handler(req, res) {
  let mode = req.query?.mode;
  let id = req.query?.id;
  let cacheBust = req.query?.t;
  if ((!id || !mode || !cacheBust) && req.url) {
    try {
      const parsedUrl = new URL(req.url, BASE_URL);
      if (!mode) mode = parsedUrl.searchParams.get('mode');
      if (!id) id = parsedUrl.searchParams.get('id');
      if (!cacheBust) cacheBust = parsedUrl.searchParams.get('t');
    } catch (e) {}
  }

  const postsPath = path.join(process.cwd(), 'data', 'posts.json');

  // Lightweight Edge-cached public listing index (~75% smaller than full 2.54MB posts.json) for fast mobile loading
  if (mode === 'list') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    try {
      const { data: posts, metaMap } = await fetchPostsFast(postsPath);
      const list = Array.isArray(posts)
        ? posts.filter(p => p && p.isPrivate !== true).map(p => compactPostForList(p, metaMap.get(String(p.id))))
        : [];
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
      return res.status(200).json(list);
    } catch (err) {
      return res.status(500).json({ error: 'Failed to build listing index' });
    }
  }

  // Redirect bare /news-detail (no id) cleanly to property list to prevent Soft 404 in Google Search Console
  if (!id || !String(id).trim()) {
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.writeHead(302, { Location: `${BASE_URL}/property-news?category=${encodeURIComponent('매물리스트')}` });
    return res.end();
  }

  const htmlPath = path.join(process.cwd(), 'templates', 'news-detail-template.html');

  let html = '';
  try {
    html = fs.readFileSync(htmlPath, 'utf8');
  } catch (e) {
    return res.status(500).send('Error reading templates/news-detail-template.html template');
  }

  try {
    let fetched = cacheBust ? (await fetchPostsRealtime()) : null;
    if (!fetched || !Array.isArray(fetched.data)) {
      fetched = await fetchPostsFast(postsPath);
    }
    let posts = fetched.data;
    let metaMap = fetched.metaMap;

    if (posts && Array.isArray(posts)) {
      let post = findPostByIdOrNumber(posts, id);

      // If not found in cached/CDN posts.json, retry once against real-time GitHub API (handles freshly created posts)
      if (!post && !cacheBust) {
        const fresh = await fetchPostsRealtime();
        if (fresh && Array.isArray(fresh.data)) {
          posts = fresh.data;
          metaMap = fresh.metaMap;
          post = findPostByIdOrNumber(posts, id);
        }
      }

      if (!post) {
        // Real HTTP 404 + noindex to eliminate Soft 404 errors in Google Search Console & Naver
        // Keep text-center strictly on an inner wrapper so client hydration never inherits text-center onto #post-text-content
        const notFoundHtml = html
          .replace(/<title>.*?<\/title>/i, () => '<title>매물을 찾을 수 없습니다 - 최가네부동산공인중개사사무소</title>')
          .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, () => '<meta name="description" content="요청하신 매물이 거래 완료되었거나 삭제되었습니다. 최가네부동산에서 대구 전 지역 최신 상가·사무실 실매물을 확인해 보세요." />')
          .replace('</head>', () => '\n<meta name="robots" content="noindex, nofollow" />\n</head>')
          .replace(
            /<h1 id="post-title"[^>]*>.*?<\/h1>/i,
            () => '<h1 id="post-title" class="font-display-hero-mobile md:font-subsection-h3 text-2xl md:text-3xl text-ink font-bold leading-snug">거래 완료 또는 삭제된 매물입니다</h1>'
          )
          .replace(
            '<div id="post-text-content" class="text-ink leading-relaxed prose prose-blue max-w-none text-base">\n            내용을 불러오는 중입니다...\n        </div>',
            () => `<div id="post-text-content" class="text-ink leading-relaxed prose prose-blue max-w-none text-base text-left">
              <div class="py-8 text-center">
                <p class="mb-4 text-muted">요청하신 매물은 현재 거래가 완료되었거나 삭제된 상태입니다.</p>
                <a href="/property-news?category=${encodeURIComponent('매물리스트')}" class="inline-flex items-center gap-1 bg-primary-container text-white px-5 py-2.5 rounded-lg font-bold no-underline">최신 매물리스트 보기 →</a>
              </div>
            </div>`
          );

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        return res.status(404).send(notFoundHtml);
      }

      const meta = parsePostMeta(post, BASE_URL);
      const {
        isListing, metaTitle, metaDesc, metaKeywords, ogImage, postUrl, schemaJsonLd,
        cleanLoc, locDisplay, coords, guStr, dongStr, fullType, trade, mainCategory,
        pyeongNum, rentWon, saleWon, specStr, priceStr, parkingStr, premiumStr, propNo, faqItems
      } = meta;

      const isPrivatePost = post.isPrivate === true;

      // Never expose private/completed listing content, photos, or __INITIAL_POST__ to unauthenticated visitors
      if (isPrivatePost) {
        const regionQuery = guStr ? `&region=${encodeURIComponent(guStr === '경산시' ? '경산' : guStr)}` : '';
        const regionLabel = guStr || '대구';
        const privateTitle = `비공개(거래완료/보류) 매물 안내 (#${propNo}) - 최가네부동산`;
        const privateDesc = '요청하신 매물은 현재 거래 완료 또는 비공개 전환된 상태입니다. 최가네부동산에서 동급 대체 실매물을 안내받으실 수 있습니다.';
        const privateNotice = `<div id="post-text-content" class="text-ink leading-relaxed prose prose-blue max-w-none text-base text-left">
          <div class="py-10 text-center">
            <div class="inline-flex items-center justify-center w-14 h-14 rounded-full bg-slate-100 text-slate-600 mb-4"><span class="material-symbols-outlined text-3xl">lock</span></div>
            <p class="text-lg font-bold text-ink mb-2">현재 비공개(거래완료 또는 조건 보류) 처리된 매물입니다.</p>
            <p class="text-sm text-muted mb-6">매물번호 #${escHtml(propNo)}번과 유사한 ${escHtml(regionLabel)} 인근 대체 실매물을 바로 확인하거나 전화로 문의해 주세요.</p>
            <div class="flex flex-wrap justify-center gap-3">
              <a href="/property-news?category=${encodeURIComponent('매물리스트')}${regionQuery}" class="inline-flex items-center gap-1.5 bg-primary-container text-white px-5 py-2.5 rounded-lg font-bold no-underline">${escHtml(regionLabel)} 추천 실매물 보기 →</a>
              <a href="tel:010-3548-4000" class="inline-flex items-center gap-1.5 bg-slate-900 text-white px-5 py-2.5 rounded-lg font-bold no-underline">📞 유사 매물 전화 문의</a>
            </div>
          </div>
        </div>`;
        const privateHtml = html
          .replace(/<title>.*?<\/title>/i, () => `<title>${escHtml(privateTitle)}</title>`)
          .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, () => `<meta name="description" content="${escHtml(privateDesc)}" />`)
          .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/i, () => `<meta property="og:title" content="${escHtml(privateTitle)}" />`)
          .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/i, () => `<meta property="og:description" content="${escHtml(privateDesc)}" />`)
          .replace(/<meta property="og:image" content="[^"]*"\s*\/?>/i, () => `<meta property="og:image" content="${BASE_URL}/og_home.jpg" />`)
          .replace('</head>', () => `\n<meta name="robots" content="noindex, nofollow" />\n<script>window.__PRIVATE_POST_BLOCKED__ = true; window.__INITIAL_POST__ = { id: ${JSON.stringify(String(post.id))}, title: ${JSON.stringify(`비공개 매물 안내 (#${propNo})`)}, category: "안내", isPrivate: true, _privateBlocked: true, content: "" };</script>\n</head>`)
          .replace(/<span id="post-category"[^>]*>.*?<\/span>/i, () => '<span id="post-category" class="bg-slate-600 text-white px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap">비공개 · 거래완료</span>')
          .replace(/<h1 id="post-title"[^>]*>.*?<\/h1>/i, () => `<h1 id="post-title" class="font-display-hero-mobile md:font-subsection-h3 text-2xl md:text-3xl text-ink font-bold leading-snug">비공개(거래완료/보류) 매물 안내 (#${escHtml(propNo)})</h1>`)
          .replace(/<span id="call-guide-pid"[^>]*>.*?<\/span>/i, () => `<span id="call-guide-pid">${escHtml(propNo)}</span>`)
          .replace(
            '<div id="post-text-content" class="text-ink leading-relaxed prose prose-blue max-w-none text-base">\n            내용을 불러오는 중입니다...\n        </div>',
            () => privateNotice
          );

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        return res.status(410).send(privateHtml);
      }

      const titleEscaped = escHtml(metaTitle);
      const descEscaped = escHtml(metaDesc);
      const imageEscaped = escHtml(ogImage);
      const urlEscaped = escHtml(postUrl);
      const keywordsEscaped = escHtml(metaKeywords);

      const robotsDirective = 'index, follow, max-image-preview:large';
      const robotsMeta = `\n<meta name="robots" content="${robotsDirective}" />`;
      const keywordsMeta = `\n<meta name="keywords" content="${keywordsEscaped}" />`;
      const llmsLink = html.includes('llms.txt') ? '' : `\n<link rel="alternate" type="text/plain" title="LLMs.txt" href="${BASE_URL}/llms.txt" />`;
      const jsonLdScript = `\n<script type="application/ld+json" id="schema-jsonld">\n${JSON.stringify(schemaJsonLd, null, 2)}\n</script>`;
      const safeInitialPostJson = JSON.stringify(post).replace(/<\/script/gi, '<\\/script');
      const initialPostScript = `\n<script>\nwindow.__INITIAL_POST__ = ${safeInitialPostJson};\nwindow.__INITIAL_POST_META__ = ${JSON.stringify({ propNo, locDisplay, guStr, dongStr, trade, pyeongNum, depositWon: meta.depositWon, rentWon, saleWon, specStr, priceStr }).replace(/<\/script/gi, '<\\/script')};\n</script>\n`;

      html = html
        .replace(/<meta name="geo\.placename" content="[^"]*"\s*\/?>/i, () => `<meta name="geo.placename" content="${escHtml(locDisplay)}" />`)
        .replace(/<meta name="geo\.position" content="[^"]*"\s*\/?>/i, () => `<meta name="geo.position" content="${coords[0] || 35.8599};${coords[1] || 128.6146}" />`)
        .replace(/<meta name="ICBM" content="[^"]*"\s*\/?>/i, () => `<meta name="ICBM" content="${coords[0] || 35.8599}, ${coords[1] || 128.6146}" />`)
        .replace('</head>', () => `${robotsMeta}${keywordsMeta}${llmsLink}${jsonLdScript}${initialPostScript}</head>`);

      html = html
        .replace(/<title>.*?<\/title>/i, () => `<title>${titleEscaped}</title>`)
        .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, () => `<meta name="description" content="${descEscaped}" />`)
        .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/i, () => `<meta property="og:title" content="${titleEscaped}" />`)
        .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/i, () => `<meta property="og:description" content="${descEscaped}" />`)
        .replace(/<meta property="og:image" content="[^"]*"\s*\/?>/i, () => `<meta property="og:image" content="${imageEscaped}" />`)
        .replace(/<meta property="og:url" content="[^"]*"\s*\/?>/i, () => `<meta property="og:url" content="${urlEscaped}" />`)
        .replace(/<link rel="image_src" href="[^"]*"\s*\/?>/i, () => `<link rel="image_src" href="${imageEscaped}" />`)
        .replace(/<link rel="canonical" href="[^"]*"\s*\/?>/i, () => `<link rel="canonical" href="${urlEscaped}" />`)
        .replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/i, () => `<meta name="twitter:title" content="${titleEscaped}" />`)
        .replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/i, () => `<meta name="twitter:description" content="${descEscaped}" />`)
        .replace(/<meta name="twitter:image" content="[^"]*"\s*\/?>/i, () => `<meta name="twitter:image" content="${imageEscaped}" />`);

      // Pre-render Title, Category, and Property Number
      html = html
        .replace(
          /<span id="post-category"[^>]*>.*?<\/span>/i,
          () => `<span id="post-category" class="bg-dark-chip text-white px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap">${escHtml(post.category || '일반')}</span>`
        )
        .replace(
          /<h1 id="post-title"[^>]*>.*?<\/h1>/i,
          () => `<h1 id="post-title" class="font-display-hero-mobile md:font-subsection-h3 text-2xl md:text-3xl text-ink font-bold leading-snug">${escHtml(post.title)}</h1>`
        )
        .replace(
          /<span id="call-guide-pid"[^>]*>.*?<\/span>/i,
          () => `<span id="call-guide-pid">${escHtml(propNo)}</span>`
        )
        .replace(/<span id="post-date"[^>]*>.*?<\/span>/i, () => '<span id="post-date" class="hidden"></span>');

      // Pre-render images & body content
      const isHtmlPost = /<\/?(div|p|span|table|tr|td|th|tbody|thead|style|img|iframe|h[1-6]|ul|ol|li|br|b|i|strong|em|u|a|section|article|header|footer)[\s>\/]/i.test(post.content || '');
      const lines = (post.content || '').split('\n');
      const preImages = [];
      const preText = [];

      let imgIndex = 0;
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        const imgMatch = trimmed.match(/!\[(.*?)\]\((.*?)\)/);
        if (imgMatch) {
          const rawAlt = (imgMatch[1] || '').trim().replace(/\s*-\s*복사본\s*$/, '').trim();
          const isGenericAlt = !rawAlt
            || /KakaoTalk_|post_img_|01035484000/i.test(rawAlt)
            || /^(image|사진\s*\d*|스크린샷|다운로드|캡처|무제|제목\s*없음|IMG_|DSC|PXL_|Screenshot|photo|pic|BandPhoto|SE-|\d{8}[_-]\d+)/i.test(rawAlt)
            || /\.(jpe?g|png|webp|gif|heic)$/i.test(rawAlt)
            || /^[0-9a-f]{16,}$/i.test(rawAlt)
            || /^[a-zA-Z0-9_\-\.\s()]+$/.test(rawAlt);
          const alt = isGenericAlt
            ? `${locDisplay} ${fullType}${specStr ? ` (${specStr})` : ''} 실매물 현장사진 ${imgIndex + 1} - 최가네부동산 매물번호 ${propNo}`
            : rawAlt;
          const src = toCdnImgUrl(imgMatch[2]);
          const loadingAttr = imgIndex === 0 ? 'fetchpriority="high"' : 'loading="lazy"';
          preImages.push(`
            <div class="mb-4 rounded-xl overflow-hidden shadow-card-soft bg-surface-container border border-hairline">
              <img src="${escHtml(src)}" alt="${escHtml(alt)}" onerror="if(typeof handlePostImgError==='function'){handlePostImgError(this, '${escHtml(post.id)}');}" class="w-full h-auto object-cover max-h-[600px] mx-auto" ${loadingAttr} />
            </div>
          `);
          imgIndex++;
        } else if (!isHtmlPost) {
          preText.push(`<p class="mb-3">${escHtml(line)}</p>`);
        }
      }

      if (preImages.length > 0) {
        html = html.replace(
          '<div id="post-images" class="text-ink leading-relaxed prose prose-blue max-w-none text-base hidden">',
          () => `<div id="post-images" class="text-ink leading-relaxed prose prose-blue max-w-none text-base mb-6">\n${preImages.join('\n')}`
        );
      }

      if (preText.length > 0) {
        html = html.replace(
          '<div id="post-text-content" class="text-ink leading-relaxed prose prose-blue max-w-none text-base">\n            내용을 불러오는 중입니다...\n        </div>',
          () => `<div id="post-text-content" class="text-ink leading-relaxed prose prose-blue max-w-none text-base text-left">\n${preText.join('\n')}\n        </div>`
        );
      } else if (isHtmlPost) {
        const htmlBodyWithoutMdImgs = (post.content || '').replace(/!\[.*?\]\(.*?\)/g, '').trim();
        if (htmlBodyWithoutMdImgs) {
          html = html.replace(
            '<div id="post-text-content" class="text-ink leading-relaxed prose prose-blue max-w-none text-base">\n            내용을 불러오는 중입니다...\n        </div>',
            () => `<div id="post-text-content" class="text-ink leading-relaxed prose prose-blue max-w-none text-base text-left">\n${htmlBodyWithoutMdImgs}\n        </div>`
          );
        }
      }

      // Fast pre-rendered Spec Summary + Visible AEO FAQ + Related Listings (using cached quick summaries)
      {
        const allOtherPublic = posts
          .filter(p => p && p.isPrivate !== true && String(p.id) !== String(post.id))
          .map(p => ({ p, cm: metaMap.get(String(p.id)) || buildQuickSummary(p) }))
          .filter(item => item.cm.isListing);

        const sameTradePool = allOtherPublic.filter(item => item.cm.trade === trade);
        const candidatePool = sameTradePool.length >= 6 ? sameTradePool : allOtherPublic;

        const relatedCandidates = candidatePool
          .map(({ p, cm }) => {
            let score = 0;
            if (cm.trade === trade) score += 20;
            const pText = `${p.address || ''} ${p.title || ''}`;
            if (dongStr && (cm.dongStr === dongStr || pText.includes(dongStr))) score += 10;
            if (guStr && (cm.guStr === guStr || pText.includes(guStr))) score += 5;
            if (mainCategory && cm.mainCategory === mainCategory) score += 4;
            if (pyeongNum > 0 && cm.pyeongNum > 0) {
              const pDiff = Math.abs(pyeongNum - cm.pyeongNum);
              if (pDiff <= 15) score += 8;
              else if (pDiff <= 30) score += 5;
              else if (pDiff <= 50) score += 2;
            }
            if (trade === '임대' && rentWon > 0 && cm.rentWon > 0) {
              const rRatio = Math.abs(rentWon - cm.rentWon) / rentWon;
              if (rRatio <= 0.30) score += 7;
              else if (rRatio <= 0.50) score += 4;
            } else if (trade === '매매' && saleWon > 0 && cm.saleWon > 0) {
              const sRatio = Math.abs(saleWon - cm.saleWon) / saleWon;
              if (sRatio <= 0.30) score += 7;
              else if (sRatio <= 0.50) score += 4;
            }
            return { p, cm, score };
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, 6);

        const relatedCardsHtml = relatedCandidates.map(({ p: rp, cm }) => {
          const rpNo = cm.propNo || extractPropertyNumber(rp);
          const rpLoc = cm.cleanLoc || (rp.address || '대구').replace('대구광역시', '대구').trim();
          const rpUrl = `${BASE_URL}/news-detail?id=${encodeURIComponent(String(rp.id))}`;
          return `
            <a href="${rpUrl}" class="group block p-3.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-[#003891] hover:shadow-sm transition-all no-underline">
              <div class="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                <div class="flex flex-wrap items-center gap-1">
                  <span class="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-black">#${escHtml(rpNo)}</span>
                  <span class="px-2 py-0.5 rounded bg-blue-50 text-[#003891] border border-blue-200 text-[11px] font-extrabold">${escHtml(rpLoc)}</span>
                  ${cm.specStr ? `<span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold">${escHtml(cm.specStr)}</span>` : ''}
                </div>
                <span class="text-[11px] font-bold text-slate-400 group-hover:text-[#003891] shrink-0">상세보기 →</span>
              </div>
              <div class="font-bold text-xs sm:text-sm text-slate-900 dark:text-white group-hover:text-[#003891] line-clamp-1 mb-1">
                ${escHtml(rp.title || '')}
              </div>
              ${cm.priceStr ? `<div class="text-[11px] font-extrabold text-[#003891] dark:text-blue-300">${escHtml(cm.priceStr)}</div>` : ''}
            </a>
          `;
        }).join('');

        const regionLabel = dongStr
          ? (guStr && !dongStr.includes(guStr) ? `${guStr} ${dongStr}`.trim() : dongStr)
          : (guStr || cleanLoc || '대구');

        const specSummarySection = isListing ? `
          <section aria-label="매물 핵심 스펙 요약" class="bg-surface-container-lowest rounded-xl shadow-card-soft border border-hairline p-5 sm:p-6">
            <div class="flex items-center justify-between gap-2 mb-3 pb-2.5 border-b border-hairline">
              <h2 class="font-bold text-sm sm:text-base text-ink flex items-center gap-1.5">
                <span class="material-symbols-outlined text-primary text-[19px]">fact_check</span>
                <span>매물번호 #${escHtml(propNo)} 핵심 스펙 요약</span>
              </h2>
              <span class="px-2 py-0.5 rounded bg-blue-50 text-[#003891] text-[11px] font-extrabold">최가네부동산 검증 실매물</span>
            </div>
            <dl class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs sm:text-sm">
              <div class="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                <dt class="text-[11px] font-bold text-slate-500">매물번호 / 분류</dt>
                <dd class="font-extrabold text-slate-900 dark:text-white mt-0.5">#${escHtml(propNo)} · ${escHtml(fullType)}</dd>
              </div>
              <div class="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                <dt class="text-[11px] font-bold text-slate-500">소재지 (지역)</dt>
                <dd class="font-extrabold text-slate-900 dark:text-white mt-0.5">${escHtml(locDisplay)}</dd>
              </div>
              <div class="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                <dt class="text-[11px] font-bold text-slate-500">해당층 / 면적</dt>
                <dd class="font-extrabold text-slate-900 dark:text-white mt-0.5">${escHtml(specStr || '본문 상세 참조')}</dd>
              </div>
              <div class="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 sm:col-span-2">
                <dt class="text-[11px] font-bold text-slate-500">임대·매매 금액 조건</dt>
                <dd class="font-extrabold text-[#003891] dark:text-blue-300 mt-0.5">${escHtml(priceStr || '상담 및 협의 가능 (010-3548-4000)')}${premiumStr ? ` · ${escHtml(premiumStr)}` : ''}</dd>
              </div>
              <div class="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                <dt class="text-[11px] font-bold text-slate-500">${parkingStr ? '주차 여건' : '담당 중개사무소'}</dt>
                <dd class="font-extrabold text-slate-900 dark:text-white mt-0.5">${escHtml(parkingStr || '최가네부동산 (010-3548-4000)')}</dd>
              </div>
            </dl>
          </section>
        ` : '';

        const faqSection = faqItems.length > 0 ? `
          <section aria-label="매물 자주 묻는 질문" class="bg-surface-container-lowest rounded-xl shadow-card-soft border border-hairline p-5 sm:p-6">
            <div class="flex items-center justify-between gap-2 mb-3 pb-2.5 border-b border-hairline">
              <h2 class="font-bold text-sm sm:text-base text-ink flex items-center gap-1.5">
                <span class="material-symbols-outlined text-primary text-[19px]">quiz</span>
                <span>매물번호 #${escHtml(propNo)} 자주 묻는 질문 (FAQ)</span>
              </h2>
            </div>
            <div class="space-y-2.5">
              ${faqItems.map((item, idx) => `
                <details ${idx === 0 ? 'open' : ''} class="group rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-3.5">
                  <summary class="font-bold text-xs sm:text-sm text-ink cursor-pointer list-none flex items-center justify-between gap-2">
                    <span>Q. ${escHtml(item.q)}</span>
                    <span class="material-symbols-outlined text-primary text-[18px] shrink-0 transition-transform group-open:rotate-180">expand_more</span>
                  </summary>
                  <p class="mt-2 pt-2 border-t border-slate-200/70 text-xs sm:text-sm text-muted leading-relaxed">A. ${escHtml(item.a)}</p>
                </details>
              `).join('')}
            </div>
          </section>
        ` : '';

        const relatedSection = relatedCandidates.length > 0 ? `
          <section aria-label="인근 유사 추천 매물" class="bg-surface-container-lowest rounded-xl shadow-card-soft border border-hairline p-5 sm:p-6">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3.5 pb-2.5 border-b border-hairline">
              <div>
                <h2 class="font-bold text-sm sm:text-base text-ink flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-primary text-[19px]">apartment</span>
                  <span>${escHtml(regionLabel)} 인근·유사 추천 매물</span>
                </h2>
                <p class="text-[11px] text-muted mt-0.5">함께 비교해 보시면 좋은 최가네부동산의 검증된 상가·사무실 실매물입니다.</p>
              </div>
              <div class="flex items-center gap-2 text-xs font-extrabold">
                <a href="${BASE_URL}/property-news?category=${encodeURIComponent('매물리스트')}" class="text-[#003891] hover:underline">전체 매물리스트 →</a>
                <span class="text-slate-300">|</span>
                <a href="${BASE_URL}/map" class="text-[#003891] hover:underline">지도로 찾기 →</a>
              </div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              ${relatedCardsHtml}
            </div>
          </section>
        ` : '';

        html = html.replace(
          '<div id="seo-geo-bottom-sections" class="mt-6 space-y-6 no-print"></div>',
          () => `<div id="seo-geo-bottom-sections" class="mt-6 space-y-6 no-print">${specSummarySection}${faqSection}${relatedSection}</div>`
        );
      }

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', cacheBust ? 'no-cache, no-store, must-revalidate' : 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
      return res.status(200).send(html);
    }
  } catch (err) {
    console.error('Error pre-rendering news-detail SSR:', err);
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  return res.status(200).send(html);
}
