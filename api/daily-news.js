export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const mode = (req.query?.mode || '').trim().toLowerCase();
  const niche = (req.query?.niche || 'realestate').trim().toLowerCase();
  const category = (req.query?.category || 'all').trim();
  const customQuery = (req.query?.q || '').trim();

  if (mode === 'trends') {
    const NICHE_CONFIGS = {
      realestate: {
        label: '대구 부동산·상권·임대차',
        angle: '대구 상가·사무실·빌딩 실무 관점 (공실·임대료·세무·입지)',
        query: '("대구 상권" OR "상가 공실" OR "꼬마빌딩" OR "상가임대차" OR "수성구" 부동산 OR "기준금리" 부동산) when:7d'
      },
      grant: {
        label: '소상공인 지원금·정책자금',
        angle: '신청 자격·마감일·금액·신청방법 정리 (고단가 애드센스·블로그 유입)',
        query: '("소상공인 지원금" OR "소상공인 정책자금" OR "자영업자 지원" OR "정부 지원금 신청" OR "창업 지원금" OR "배달비 지원") when:7d'
      },
      startup: {
        label: '자영업·창업·매장 운영',
        angle: '초기 창업비 절감·폐업률·업종 트렌드·프랜차이즈 실전 팁',
        query: '("자영업" 창업 OR "소상공인" 매출 OR "프랜차이즈" 창업 OR "무인매장" OR "카페 창업" OR "배달앱 수수료") when:7d'
      },
      tax: {
        label: '사업자 세금·절세·금융',
        angle: '부가세·종소세·경비처리·임대사업자 절세 체크리스트',
        query: '("개인사업자 세금" OR "부가가치세" 신고 OR "종합소득세" 절세 OR "상가 세금" OR "취득세" OR "법인 절세") when:10d'
      },
      ai: {
        label: 'AI 부업·1인 기업·자동화',
        angle: '실전 수익화 사례·무료 AI 도구·스레드/블로그 자동화 팁',
        query: '("AI 부업" OR "AI 자동화" OR "1인 기업" AI OR "블로그 수익화" OR "스레드" 마케팅 OR "챗GPT" 활용) when:10d'
      }
    };

    const cfg = NICHE_CONFIGS[niche] || NICHE_CONFIGS.realestate;
    const rawQ = (niche === 'custom' && customQuery)
      ? `${customQuery} when:14d`
      : (customQuery ? `${customQuery} when:10d` : cfg.query);

    const decodeEnt = (str) => String(str || '')
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
      .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

    try {
      const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(rawQ)}&hl=ko&gl=KR&ceid=KR:ko`;
      const r = await fetch(rssUrl, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ChoiRealEstateBot/1.0)' } });
      if (!r.ok) return res.status(200).json({ ok: true, mode: 'trends', niche, label: cfg.label, items: [] });
      const xml = await r.text();
      const itemRegex = /<item>([\s\S]*?)<\/item>/g;
      const seen = new Set();
      const items = [];
      let m;
      while ((m = itemRegex.exec(xml)) !== null) {
        const block = m[1];
        const rawTitle = decodeEnt((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');
        const rawLink = ((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '').trim();
        const rawPub = ((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '').trim();
        const rawSrc = decodeEnt((block.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1] || '');
        if (!rawTitle) continue;
        let cleanTitle = rawTitle;
        let sourceName = rawSrc || '언론보도';
        const dashIdx = rawTitle.lastIndexOf(' - ');
        if (dashIdx > 8) {
          cleanTitle = rawTitle.slice(0, dashIdx).trim();
          if (!rawSrc) sourceName = rawTitle.slice(dashIdx + 3).trim();
        }
        if (/프로야구|연예|드라마|예능|부고|인사발령|화보|포토뉴스/i.test(cleanTitle)) continue;
        const dedupeKey = cleanTitle.replace(/[^가-힣a-zA-Z0-9]/g, '').slice(0, 18);
        if (!dedupeKey || seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);
        const ts = rawPub ? Date.parse(rawPub) : Date.now();
        const safeTs = Number.isNaN(ts) ? Date.now() : ts;
        const dateStr = new Date(safeTs).toLocaleString('ko-KR', {
          timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
        });
        items.push({
          id: 'tr_' + items.length + '_' + safeTs,
          niche: niche === 'custom' ? 'custom' : (NICHE_CONFIGS[niche] ? niche : 'realestate'),
          nicheLabel: niche === 'custom' && customQuery ? `직접 검색: ${customQuery}` : cfg.label,
          title: cleanTitle,
          publisher: sourceName,
          link: rawLink,
          dateStr,
          pubTimestamp: safeTs,
          suggestedAngle: cfg.angle
        });
        if (items.length >= 14) break;
      }
      items.sort((a, b) => b.pubTimestamp - a.pubTimestamp);
      return res.status(200).json({
        ok: true,
        mode: 'trends',
        niche,
        label: niche === 'custom' && customQuery ? `직접 검색: ${customQuery}` : cfg.label,
        updatedAt: new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }),
        items
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message, items: [] });
    }
  }

  const CATEGORY_CONFIGS = {
    daegu: {
      label: '대구·경북 지역소식',
      badgeColor: 'emerald',
      query: '("대구 부동산" OR "대구 상권" OR "수성구" 부동산 OR "동대구역" 개발 OR "대구 도시철도" OR "대구 상가" OR "대구 오피스") when:10d'
    },
    commercial: {
      label: '상가·오피스·수익형',
      badgeColor: 'indigo',
      query: '("상업용 부동산" OR "오피스 임대" OR "꼬마빌딩" OR "상가 공실" OR "수익형 부동산" OR "상가임대차") when:10d'
    },
    finance: {
      label: '금리·대출·세무',
      badgeColor: 'amber',
      query: '("기준금리" 부동산 OR "상업용 부동산" 금리 OR "취득세" 부동산 OR "양도세" 부동산 OR "종합부동산세" OR "상가 대출") when:10d'
    },
    policy: {
      label: '부동산 정책·제도',
      badgeColor: 'blue',
      query: '("국토교통부" 부동산 OR "상가건물 임대차보호법" OR "건축물 용도변경" OR "부동산 정책" OR "부동산 규제 완화") when:10d'
    }
  };

  // Noise filter: exclude residential-only / personal credit loan / PR-fluff / award spam in curated feeds
  const NOISE_TITLE_REGEX = /디딤돌대출|보금자리론|신생아\s*특례|중저신용|신용대출|카드론|현금서비스|청년\s*월세|전세사기|빌라왕|공공데이터\s*개방|청약\s*경쟁률|로또\s*청약|다자녀\s*특공|주담대\s*갈아타기|주식\s*추천|비트코인|가상자산|코인\s*시세|프로야구|연예|드라마|예능|^\[(?:패트롤|동정|인사|부고|포토|사진|영상|알림|단신|게시판|모집)\]|장관상\s*수상|표창\s*수상|도장\s*로봇|봉사활동|기부금|나눔\s*행사|MOU\s*체결/i;
  const OTHER_LOCAL_CITY_REGEX = /^(?:\[[^\]]+\]\s*)?(?:부산|광주|대전|인천|제주|울산|강원|충북|충남|전북|전남|세종|창원|청주|전주|수원|용인|화성)/;
  const SEOUL_APT_ONLY_REGEX = /(서울\s*아파트|강남\s*아파트|강남3구|마용성|노도강|경기\s*아파트|수도권\s*청약|분양가\s*상한제)/i;
  const COMMERCIAL_OR_DAEGU_REGEX = /(대구|수성구|범어|동대구|달구벌|경북|경산|상가|오피스|사무실|빌딩|꼬마빌딩|공실|임대차|권리금|렌트프리|상업용|수익형|상권|용도변경|임대료|소상공인|기준금리|국채금리|취득세|양도세|종부세|부가세|국토부|도시철도|재건축|재개발)/i;

  function decodeXmlEntities(str) {
    if (!str) return '';
    return String(str)
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function cleanHeadlineForSummary(title) {
    return String(title || '')
      .replace(/^\[[^\]]{1,16}\]\s*/g, '')
      .replace(/^[“"'‘]|[”"'’]$/g, '')
      .replace(/\s*\.\.\.\s*/g, ' · ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function computeRelevanceScore(title, catKey, pubTime) {
    const t = String(title || '');
    let score = 40;
    if (/대구|수성구|범어|만촌|동대구|달구벌|반월당|경북|경산/.test(t)) score += 36;
    if (/상가|오피스|사무실|빌딩|꼬마빌딩|공실|상업용|수익형|상권|임대차|권리금|렌트프리|임대료|용도변경/.test(t)) score += 32;
    if (/기준금리|국채금리|시중금리|한국은행|취득세|양도세|종부세|부가세|세제|국토부|국토교통부|도시철도|트램|철도|규제\s*완화/.test(t)) score += 20;
    if (catKey === 'daegu' && /대구|경북|수성구/.test(t)) score += 10;
    if (catKey === 'commercial' && /상가|오피스|빌딩|공실|임대/.test(t)) score += 10;
    if (OTHER_LOCAL_CITY_REGEX.test(t) && !/대구|경북|전국|지방/.test(t)) score -= 24;
    if (SEOUL_APT_ONLY_REGEX.test(t) && !/상가|오피스|빌딩|대구/.test(t)) score -= 28;
    const ageHours = Math.max(0, (Date.now() - (pubTime || Date.now())) / 3600000);
    if (ageHours <= 24) score += 10;
    else if (ageHours <= 72) score += 5;
    return Math.max(0, Math.min(100, score));
  }

  // Extract concrete article-specific topic key & genuinely distinct 1-line summary + practical commercial broker tip
  function buildArticleSpecificInsight(title, sourceName, catKey) {
    const t = String(title || '');
    const core = cleanHeadlineForSummary(t);
    const shortCore = core.length > 36 ? core.slice(0, 36).trim() + '…' : core;

    const rules = [
      {
        topic: 'daegu_transit',
        test: /(대구|경북|경산|수성).*(철도|지하철|트램|엑스코선|역세권|교통|신공항|도로|개통|착공)/,
        summary: `대구권 교통망 관련 기사(${sourceName})입니다. 노선 인근 역세권 상가·사무실 문의 흐름과 연결되는 내용입니다.`,
        brokerTip: `교통망 착공·개통 구간은 실제 개통 전부터 인근 임대 문의가 먼저 움직이는 편입니다.`
      },
      {
        topic: 'daegu_commercial',
        test: /(대구|수성구|범어|동대구|동성로|반월당|중구|달서).*(상권|상가|오피스|사무실|임대|공실|창업|빌딩|매매)/,
        summary: `대구 상권·상업용 부동산 기사(${sourceName})입니다. 지역 임차 수요와 임대료·공실 분위기를 확인하기 좋습니다.`,
        brokerTip: `수성구·달구벌대로·동대구역 일대 실제 거래 흐름과 공실 기준으로 조건을 맞춰드립니다.`
      },
      {
        topic: 'daegu_market',
        test: /(대구|수성구|경북|경산|달성)/,
        summary: `대구·경북 지역 개발·부동산 소식(${sourceName})입니다. 인근 상권 유동과 지역 경기 분위기를 참고할 수 있습니다.`,
        brokerTip: `지역 개발 일정과 주변 상권 변화는 상가·사무실 위치 선정 시 함께 보셔야 합니다.`
      },
      {
        topic: 'vacancy_office',
        test: /(공실|오피스|사무실|지식산업센터|공유오피스)/,
        summary: `오피스·상가 공실과 임차 동향 기사(${sourceName})입니다. 요즘은 무권리·인테리어 완료·렌트프리 조건을 먼저 찾는 분위기입니다.`,
        brokerTip: `임대인은 렌트프리나 업종 폭 조정으로 공실을 줄이고, 임차인은 초기 시설비가 덜 드는 호실을 고르는 게 유리합니다.`
      },
      {
        topic: 'building_yield',
        test: /(꼬마빌딩|수익형|상업용\s*부동산|빌딩\s*(?:매매|투자)|상가\s*(?:매매|투자)|오피스\s*투자|임대수익률|캡레이트)/,
        summary: `수익형 빌딩·상업용 매매 기사(${sourceName})입니다. 대출 금리 대비 순수익률과 임차인 구성이 가격을 좌우하고 있습니다.`,
        brokerTip: `매수·매도 검토 시 표면 수익률 외에 공실 여부, 수선비, 임대차 승계 조건을 함께 보셔야 합니다.`
      },
      {
        topic: 'lease_law',
        test: /(상가\s*임대차|임대차\s*보호법|환산보증금|권리금|계약갱신|임대료\s*인상|월세\s*상한)/,
        summary: `상가 임대차 제도·계약 조건 기사(${sourceName})입니다. 갱신요구권, 환산보증금, 권리금 기준은 계약 전 미리 확인해 두시는 게 안전합니다.`,
        brokerTip: `신규 계약이나 재계약 전 원상복구·관리비·중도해지 특약을 구체적으로 적어두면 분쟁을 막을 수 있습니다.`
      },
      {
        topic: 'usage_change',
        test: /(용도변경|건축법|주차장법|소방|근린생활|업무시설|규제\s*완화|특례)/,
        summary: `건축물 용도변경·인허가 기준 기사(${sourceName})입니다. 상가·사무실·병의원 업종 변경이나 건물 활용 시 참고할 내용입니다.`,
        brokerTip: `계약 전 건축물대장 용도, 주차대수, 정화조 용량과 용도변경 가능 여부를 먼저 확인해 드립니다.`
      },
      {
        topic: 'base_rate',
        test: /(기준금리|국채금리|시중금리|한국은행|한은|금통위|금리\s*동결|금리\s*인하|금리\s*인상|금리\s*올)/,
        summary: `금리 동향 기사(${sourceName})입니다. 상업용 담보대출 이자 부담과 매수 심리에 직접 영향을 주는 변수입니다.`,
        brokerTip: `금리 변동 시기에는 기존 대출 조건 점검과 보증금·월세 비율 조정을 함께 검토하시는 편이 좋습니다.`
      },
      {
        topic: 'tax_policy',
        test: /(취득세|양도세|종부세|종합부동산세|재산세|부가세|부가가치세|세제|절세|증여|상속|중과)/,
        summary: `부동산 세제 관련 기사(${sourceName})입니다. 매매·임대 계약 전 개인·법인 명의와 세금 구조를 미리 체크할 필요가 있습니다.`,
        brokerTip: `상가·빌딩 계약 전 포괄양수도, 부가세 환급, 취득세 기준을 세무와 함께 확인해 드립니다.`
      },
      {
        topic: 'commercial_loan',
        test: /(대출|금융|담보|DSR|LTV|이자|소상공인\s*금융|자금\s*지원)/,
        summary: `금융권 대출·자금 조달 기사(${sourceName})입니다. 매입 자금 계획이나 기존 대출 만기 점검 시 참고하실 내용입니다.`,
        brokerTip: `신규 매입이나 만기 연장 시 은행별 금리와 보증금 조건을 함께 비교해 두시면 부담을 줄일 수 있습니다.`
      },
      {
        topic: 'redev_policy',
        test: /(정비사업|재건축|재개발|도시정비|국토부|국토교통부|공급대책|부동산\s*정책)/,
        summary: `정부·지자체 부동산 정책 기사(${sourceName})입니다. 개발 구역과 주변 거래 분위기 변화를 파악하는 데 참고됩니다.`,
        brokerTip: `정책 발표 직후에는 관망과 급매가 같이 나오는 경우가 많아 현장 호가 기준으로 판단하시는 게 좋습니다.`
      },
      {
        topic: 'retail_trend',
        test: /(상가|상권|자영업|소상공인|프랜차이즈|카페|식당|매출|임대료)/,
        summary: `상권·매장 운영 관련 기사(${sourceName})입니다. 요즘은 임대료 대비 실제 입지와 업종 적합성을 따지는 분위기입니다.`,
        brokerTip: `매장 이전이나 확장 시 유동인구, 주차, 배후 세대를 현장에서 직접 보고 비교하는 게 가장 정확합니다.`
      }
    ];

    for (const r of rules) {
      if (r.test.test(t)) {
        return { topic: r.topic, summary: r.summary, brokerTip: r.brokerTip };
      }
    }

    if (catKey === 'daegu') {
      return {
        topic: 'daegu_general',
        summary: `대구·경북 지역 기사("${shortCore}")입니다. 지역 상권과 부동산 분위기를 파악하는 데 참고할 만합니다.`,
        brokerTip: `대구 주요 상권별 실제 거래 분위기와 현장 매물 현황을 수시로 안내해 드립니다.`
      };
    }
    if (catKey === 'commercial') {
      return {
        topic: 'commercial_general',
        summary: `상업용 부동산 기사("${shortCore}")입니다. 상가·사무실 임대나 수익형 관리 시 참고하실 내용입니다.`,
        brokerTip: `업종별 입지 비교부터 임대차 조건 조율까지 현장 기준으로 안내해 드립니다.`
      };
    }
    if (catKey === 'finance') {
      return {
        topic: 'finance_general',
        summary: `부동산 금융·세무 기사("${shortCore}")입니다. 자금 계획과 수익률 점검 시 확인해 두실 만합니다.`,
        brokerTip: `금리·세무 조건에 맞는 보증금/월세 비율이나 계약 조건은 편하게 문의해 주세요.`
      };
    }
    return {
      topic: 'policy_general',
      summary: `부동산 시장 기사("${shortCore}")입니다. 거래 분위기와 계약 시기 판단에 참고할 내용입니다.`,
      brokerTip: `계약 전 현장 조건과 서류 사항을 빠짐없이 확인해 드립니다.`
    };
  }

  async function fetchCategoryItems(catKey, queryStr, maxItems = 12, isCustom = false) {
    try {
      const encoded = encodeURIComponent(queryStr);
      const rssUrl = `https://news.google.com/rss/search?q=${encoded}&hl=ko&gl=KR&ceid=KR:ko`;
      const response = await fetch(rssUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
      if (!response.ok) return [];
      const xmlText = await response.text();
      const itemRegex = /<item>([\s\S]*?)<\/item>/g;
      const items = [];
      let match;

      while ((match = itemRegex.exec(xmlText)) !== null && items.length < maxItems * 2) {
        const block = match[1];
        const rawTitle = (block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
        const rawLink = (block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '';
        const rawPubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '';
        const rawSource = (block.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1] || '';

        let cleanTitle = decodeXmlEntities(rawTitle);
        const sourceName = decodeXmlEntities(rawSource) || '경제언론';
        if (cleanTitle.endsWith(` - ${sourceName}`)) {
          cleanTitle = cleanTitle.slice(0, cleanTitle.length - (` - ${sourceName}`).length).trim();
        } else {
          cleanTitle = cleanTitle.replace(/\s+-\s+[^-]+$/, '').trim();
        }

        if (!cleanTitle || cleanTitle.length < 6) continue;

        // Filter out off-topic personal credit loans / residential lottery spam in curated feeds
        if (!isCustom) {
          if (NOISE_TITLE_REGEX.test(cleanTitle)) continue;
          if (SEOUL_APT_ONLY_REGEX.test(cleanTitle) && !COMMERCIAL_OR_DAEGU_REGEX.test(cleanTitle)) continue;
        }

        const pubTime = rawPubDate ? new Date(rawPubDate).getTime() : Date.now();
        const safePubTime = isNaN(pubTime) ? Date.now() : pubTime;
        const kstDate = new Date(safePubTime).toLocaleDateString('ko-KR', {
          timeZone: 'Asia/Seoul',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit'
        });

        const catInfo = CATEGORY_CONFIGS[catKey] || { label: '맞춤 검색', badgeColor: 'blue' };
        const insight = buildArticleSpecificInsight(cleanTitle, sourceName, catKey);
        const relevanceScore = computeRelevanceScore(cleanTitle, catKey, safePubTime);

        items.push({
          id: 'news_' + Buffer.from(cleanTitle.slice(0, 24)).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) + '_' + items.length,
          category: catKey,
          categoryKey: catKey,
          categoryLabel: catInfo.label,
          title: cleanTitle,
          source: sourceName,
          publisher: sourceName,
          link: rawLink.trim(),
          pubTimestamp: safePubTime,
          dateStr: kstDate,
          topicKey: insight.topic,
          relevanceScore,
          summary: insight.summary,
          brokerTip: insight.brokerTip
        });
      }

      // Sort within each category by relevance score first, then recency
      items.sort((a, b) => (b.relevanceScore - a.relevanceScore) || (b.pubTimestamp - a.pubTimestamp));
      return items.slice(0, maxItems);
    } catch (e) {
      return [];
    }
  }

  try {
    let rawPool = [];
    if (customQuery) {
      rawPool = await fetchCategoryItems('custom', `${customQuery} 부동산 when:14d`, 15, true);
    } else if (category !== 'all' && CATEGORY_CONFIGS[category]) {
      rawPool = await fetchCategoryItems(category, CATEGORY_CONFIGS[category].query, 15, false);
    } else {
      const [dItems, cItems, fItems, pItems] = await Promise.all([
        fetchCategoryItems('daegu', CATEGORY_CONFIGS.daegu.query, 6, false),
        fetchCategoryItems('commercial', CATEGORY_CONFIGS.commercial.query, 6, false),
        fetchCategoryItems('finance', CATEGORY_CONFIGS.finance.query, 6, false),
        fetchCategoryItems('policy', CATEGORY_CONFIGS.policy.query, 6, false)
      ]);
      // Round-robin interleave so '종합 핵심 픽' ALWAYS presents balanced Daegu + Commercial + Finance + Policy!
      const buckets = [dItems, cItems, fItems, pItems];
      const maxLen = Math.max(...buckets.map(b => b.length), 0);
      for (let i = 0; i < maxLen; i++) {
        for (const b of buckets) {
          if (b[i]) rawPool.push(b[i]);
        }
      }
    }

    // Deduplicate by title similarity AND prevent duplicate boilerplate tips in consecutive cards
    const seenTitles = new Set();
    const topicTipCounts = {};
    const uniqueItems = [];

    for (const it of rawPool) {
      const key = it.title.replace(/[^가-힣a-zA-Z0-9]/g, '').slice(0, 16);
      if (seenTitles.has(key)) continue;
      seenTitles.add(key);

      // If same topicKey appears a 2nd/3rd time in one feed, personalize summary with the headline's unique focus so cards never look copy-pasted!
      const tCount = topicTipCounts[it.topicKey] || 0;
      topicTipCounts[it.topicKey] = tCount + 1;
      if (tCount >= 1) {
        const shortT = cleanHeadlineForSummary(it.title);
        const clipped = shortT.length > 34 ? shortT.slice(0, 34).trim() + '…' : shortT;
        it.summary = `[${it.publisher}] '${clipped}' 관련 기사입니다. 임대·매매 조건 보실 때 같이 참고하실 만합니다.`;
      }

      uniqueItems.push(it);
    }

    return res.status(200).json({
      ok: true,
      updatedAt: new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }),
      items: uniqueItems.slice(0, 20)
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message, items: [] });
  }
}
