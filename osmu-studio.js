/* ============================================================================
 * 최가네부동산 · 1인 AI 콘텐츠 팀 OSMU 스튜디오 & 상권/1점리뷰 리서치 (osmu-studio.js)
 * 1) 원소스 멀티채널(OSMU) 콘텐츠 자동 각색기
 *    - 모드 A: 최가네부동산 매물 DB(posts.json) 1클릭 로드 + 표시광고법 18종 자동 검증
 *    - 모드 B: 이커머스 · SNS 공동구매 (상품 + 1점 리뷰 불만 → 5채널 전환 카피)
 *    - 모드 C: 네이버 블로그 · 상권 칼럼 자유 원문 각색
 *    - 5채널 동시 출력: 네이버 블로그 / 스레드(Threads 타래) / 인스타 릴스·쇼츠 / 카드뉴스 8장(cardnews.html 연동) / 당근·X 단문
 *    - 0원 즉시 로컬 엔진 + 선택형 Gemini AI 고품질 각색 (/api/config?action=osmu-generate)
 * 2) 상권·임차인 수요 트렌드 & 별점 1점 리뷰 페인포인트 리서치
 *    - 대구·경산 실매물 DB 실시간 교차 통계 + 외부 트렌드 런처 + AI 주제 5선 → OSMU 원클릭 전달
 *    - 네이버쇼핑·쿠팡·아마존·플레이스 1점 리뷰 불만 클러스터 분석 → 공구/소싱/릴스 훅 도출
 * ============================================================================ */
(function () {
    'use strict';

    const OSMU_HISTORY_KEY = 'choi_osmu_history_v1';
    const OFFICE_INFO_FOOTER = [
        '━━━━━━━━━━━━━━━━━━',
        '🏢 최가네부동산공인중개사사무소 | 대표소장 최이명',
        '📍 대구광역시 수성구 수성동1가 72-3번지 (대구은행역 2번 출구)',
        '📋 개설등록번호 : 제27260-2024-00085호 | 매수신청대리인 : 12-25-21',
        '📞 상담문의 : 010-3548-4000 / 053-746-7114',
        '🌐 실시간 매물지도 : https://www.choi114.com/',
        '📝 공식 블로그 : 최가네부동산로그 (https://blog.naver.com/freemo_co_kr)',
        '━━━━━━━━━━━━━━━━━━'
    ].join('\n');

    let _osmuMode = 'realestate'; // 'realestate' | 'commerce' | 'free'
    let _osmuTone = 'trust';      // 'trust' | 'friendly' | 'viral'
    let _osmuActiveChannel = 'blog'; // 'blog' | 'threads' | 'reels' | 'cardnews' | 'short'
    let _osmuAllPosts = [];
    let _osmuSelectedPost = null;
    let _osmuLastResult = null;
    let _osmuSelectedBlogTitleIdx = 0;
    let _osmuMounted = false;
    let _osmuPendingPostId = null;
    let _osmuPendingMode = null;
    let _osmuPendingTopic = null;

    let _researchMode = 'market'; // 'market' | 'reviews'
    let _researchLastData = null;
    let _researchMounted = false;
    let _researchPendingMode = null;

    function osmuEsc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function osmuToast(msg) {
        if (typeof window.showToast === 'function') {
            window.showToast(msg);
        } else {
            alert(msg);
        }
    }

    function osmuCopy(text, okMsg) {
        const str = String(text || '').trim();
        if (!str) {
            osmuToast('복사할 내용이 없습니다.');
            return;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(str)
                .then(() => osmuToast(okMsg || '클립보드에 복사되었습니다!'))
                .catch(() => osmuFallbackCopy(str, okMsg));
        } else {
            osmuFallbackCopy(str, okMsg);
        }
    }

    function osmuFallbackCopy(text, okMsg) {
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            osmuToast(okMsg || '복사되었습니다!');
        } catch (_) {
            alert('복사에 실패했습니다. 텍스트를 직접 선택해 복사해 주세요.');
        }
    }

    function osmuCleanText(htmlOrMd) {
        return String(htmlOrMd || '')
            .replace(/<style[\s\S]*?<\/style>/gi, '')
            .replace(/!\[.*?\]\(.*?\)/g, '')
            .replace(/<img[^>]*>/gi, '')
            .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\r/g, '')
            .replace(/[ \t]+/g, ' ')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
    }

    function osmuFormatManwon(val) {
        const n = Number(val) || 0;
        if (n <= 0) return '-';
        const eok = Math.floor(n / 10000);
        const rem = Math.round((n % 10000) * 10) / 10;
        if (eok > 0 && rem > 0) return `${eok}억 ${rem.toLocaleString()}만원`;
        if (eok > 0) return `${eok}억원`;
        return `${rem.toLocaleString()}만원`;
    }

    async function ensureOsmuPostsLoaded() {
        if (_osmuAllPosts.length > 0) return _osmuAllPosts;
        try {
            if (typeof window.ensureBrokerSuitePostsLoaded === 'function') {
                const loaded = await window.ensureBrokerSuitePostsLoaded(false);
                if (Array.isArray(loaded) && loaded.length > 0) {
                    _osmuAllPosts = loaded;
                    return _osmuAllPosts;
                }
            }
            if (typeof window.getPosts === 'function') {
                const raw = await window.getPosts();
                _osmuAllPosts = (Array.isArray(raw) ? raw : []).map(p => ({
                    post: p,
                    id: String(p.id),
                    propNo: (typeof window.getPropertyDisplayNumber === 'function' ? window.getPropertyDisplayNumber(p) : '') || String(p.id || '').slice(-4),
                    title: String(p.title || '').trim(),
                    address: String(p.address || '').trim(),
                    category: String(p.category || ''),
                    isPrivate: Boolean(p.isPrivate),
                    deposit: 0,
                    rent: 0,
                    salePrice: 0,
                    primaryPyeong: 0,
                    isSale: /매매/.test(String(p.title || '')),
                    isNoPremium: /무권리/.test(`${p.title || ''} ${p.content || ''}`),
                    combined: `${p.title || ''} ${p.address || ''} ${osmuCleanText(p.content || '')}`
                }));
            }
        } catch (e) {
            _osmuAllPosts = [];
        }
        return _osmuAllPosts;
    }

    function extractStatutoryInfoFromPost(meta) {
        const post = meta && meta.post ? meta.post : meta;
        const raw = osmuCleanText((post && post.content) || '');
        const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
        const statutoryLines = lines.filter(l => /^✅/.test(l));
        const featureLines = lines.filter(l => /^🔎/.test(l)).map(l => l.replace(/^🔎\s*/, '').trim());
        const briefingParas = lines
            .filter(l => /^📢/.test(l) && !/달구벌대로변 50~300평대/.test(l))
            .map(l => l.replace(/^📢\s*/, '').trim());

        const photoMatches = [
            ...String((post && post.content) || '').matchAll(/!\[.*?\]\((https?:\/\/[^\s)]+)\)/g)
        ].map(m => m[1]);

        const joinedStat = statutoryLines.join('\n');
        const checks = [
            { label: '소재지', ok: /위치|소재지|주소/.test(joinedStat) || Boolean(meta && meta.address) },
            { label: '면적(전용/공급)', ok: /면적/.test(joinedStat) },
            { label: '가격(보증금·월세/매매가)', ok: /보증금|월세|매매가/.test(joinedStat) },
            { label: '관리비', ok: /관리비/.test(joinedStat) },
            { label: '층수(해당/총층)', ok: /층수|층/.test(joinedStat) },
            { label: '방향(기준점 포함)', ok: /방향\s*[:：].*(기준|출입구|창|베란다|거실)/.test(joinedStat) },
            { label: '중개대상물 종류', ok: /중개대상물\s*종류|건축물\s*용도/.test(joinedStat) },
            { label: '사용승인일', ok: /사용승인일|준공일/.test(joinedStat) },
            { label: '거래형태·입주일', ok: /거래형태/.test(joinedStat) && /입주/.test(joinedStat) }
        ];
        const missing = checks.filter(c => !c.ok).map(c => c.label);

        return {
            statutoryLines,
            featureLines,
            briefingParas,
            photoUrls: [...new Set(photoMatches)],
            checks,
            missing,
            propNo: (meta && meta.propNo) || String((post && post.id) || '').slice(-4),
            postId: String((post && post.id) || ''),
            listingUrl: post && post.id ? `https://www.choi114.com/news-detail?id=${encodeURIComponent(String(post.id))}` : 'https://www.choi114.com/'
        };
    }

    // =========================================================================
    // PART 1: OSMU LOCAL RULE ENGINE (0원 즉시 5채널 각색)
    // =========================================================================
    function buildLocalOsmuResult(params) {
        const {
            mode,
            tone,
            title,
            sourceText,
            highlight,
            painPoints,
            dmKeyword,
            postMeta,
            statutory
        } = params;

        const cleanTitle = String(title || '').trim() || (mode === 'realestate' ? '대구 상가·사무실 추천 매물' : mode === 'commerce' ? '실사용 추천 공구 아이템' : '핵심 인사이트 정리');
        const cleanSrc = osmuCleanText(sourceText || '');
        const hi = String(highlight || '').trim();
        const pain = String(painPoints || '').trim();
        const kw = String(dmKeyword || (mode === 'realestate' ? ((statutory && statutory.propNo) || '매물번호') : '링크')).trim();

        if (mode === 'realestate') {
            return buildLocalRealEstateOsmu({ tone, cleanTitle, cleanSrc, hi, pain, kw, postMeta, statutory });
        }
        if (mode === 'commerce') {
            return buildLocalCommerceOsmu({ tone, cleanTitle, cleanSrc, hi, pain, kw });
        }
        return buildLocalFreeOsmu({ tone, cleanTitle, cleanSrc, hi, pain, kw });
    }

    function osmuTrimWords(text, maxLen, ellipsis) {
        const clean = String(text || '').replace(/\s+/g, ' ').trim();
        if (!clean || clean.length <= maxLen) return clean;
        const words = clean.split(' ');
        let acc = '';
        for (const w of words) {
            const cand = acc ? `${acc} ${w}` : w;
            if (cand.length > maxLen) break;
            acc = cand;
        }
        if (acc) {
            let tidy = acc.replace(/[\s·,/\-:(~]+$/, '').trim();
            tidy = tidy.replace(/\s*(?:·\s*)?(?:지상|지하)?\s*\d*층?\s*~\s*(?:지상|지하)$/i, '').trim();
            const lastComma = tidy.lastIndexOf(',');
            if (lastComma >= 8 && (tidy.length - lastComma - 1) <= 10) {
                tidy = tidy.slice(0, lastComma).trim();
            }
            tidy = tidy.replace(/(?:\s+(?:및|등|또는|그리고|있는|되어|있어|하고|이며|가능한|있으며))$/, '').trim();
            tidy = tidy.replace(/[\s·,/\-:(~]+$/, '').trim();
            if (tidy) return ellipsis ? `${tidy}…` : tidy;
        }
        const hard = clean.slice(0, maxLen).trim();
        return ellipsis ? `${hard}…` : hard;
    }

    function osmuExtractShortDistrict(addrRaw, fallbackTitle) {
        const cleanAddr = String(addrRaw || '')
            .replace(/^(대구광역시|경상북도|경상남도|부산광역시|서울특별시|대구시|대구)\s*/, '')
            .trim();
        const m = cleanAddr.match(/([가-힣]+(?:구|군|시))\s*([가-힣0-9]+(?:동|읍|면|가|로))?/);
        if (m) return [m[1], m[2]].filter(Boolean).join(' ');
        const cleanT = String(fallbackTitle || '')
            .replace(/대구광역시|대구상가임대|대구사무실임대|대구상가매매|대구상가건물매매/g, ' ')
            .trim();
        const tm = cleanT.match(/([가-힣]+(?:구|군|시))\s+([가-힣0-9]+(?:동|읍|면|가|로))/)
            || cleanT.match(/(?:^|\s)([가-힣0-9]+(?:동|읍|면))(?:\s|$)/);
        if (tm) return tm[2] ? `${tm[1]} ${tm[2]}` : tm[1];
        const tok = cleanAddr.split(/\s+/).slice(0, 2).join(' ');
        return tok || '대구·경산 핵심 상권';
    }

    function buildLocalRealEstateOsmu({ tone, cleanTitle, cleanSrc, hi, pain, kw, postMeta, statutory }) {
        const propNo = (statutory && statutory.propNo) || (postMeta && postMeta.propNo) || '확인필요';
        const addr = (postMeta && postMeta.address) || '대구·경산 핵심 상권';
        const shortLoc = osmuExtractShortDistrict(addr, cleanTitle);
        const isSale = Boolean(postMeta && postMeta.isSale);
        const pyVal = Number((postMeta && postMeta.primaryPyeong) || 0);
        const sqmTxt = pyVal > 0 ? ` (${(pyVal * 3.3058).toFixed(1)}㎡)` : '';
        const pyeongTxt = pyVal > 0 ? `전용 약 ${pyVal}평${sqmTxt}` : '실속 면적';
        const priceTxt = isSale
            ? (postMeta && postMeta.salePrice > 0 ? `매매가 ${osmuFormatManwon(postMeta.salePrice)}` : '매매 조건 협의')
            : (postMeta && (postMeta.deposit > 0 || postMeta.rent > 0)
                ? `보증금 ${osmuFormatManwon(postMeta.deposit)} / 월세 ${osmuFormatManwon(postMeta.rent)}`
                : '합리적 임대 조건');

        const features = (statutory && statutory.featureLines && statutory.featureLines.length > 0)
            ? statutory.featureLines.slice(0, 5)
            : (hi ? [hi] : ['실제 현장 확인 완료', '즉시 입주 및 조건 협의 가능', '상권·접근성 우수']);
        if (hi && !features.some(f => f.includes(hi))) features.unshift(hi);

        const statBlock = (statutory && statutory.statutoryLines && statutory.statutoryLines.length > 0)
            ? statutory.statutoryLines.join('\n')
            : `✅ 위치 : ${addr}\n✅ 조건 : ${priceTxt}\n✅ 상세 정보 : 최가네부동산 확인 매물 (매물번호 ${propNo})`;

        const detailUrl = (statutory && statutory.listingUrl) || 'https://www.choi114.com/';
        const briefingSummary = (statutory && statutory.briefingParas && statutory.briefingParas.length > 0)
            ? statutory.briefingParas.slice(0, 2).join('\n\n')
            : osmuTrimWords(cleanSrc, 650);

        const hookMap = {
            trust: `${shortLoc}에서 조건 맞는 ${isSale ? '상가건물·매매' : '상가·사무실'} 찾으실 때, 서류·주차·관리비까지 현장 확인된 실매물(매물번호 ${propNo})입니다.`,
            friendly: `"${shortLoc}에 딱 이런 자리 없나요?" 최근 상담 오시는 대표님들이 제일 많이 찾으시던 조건, 오늘 직접 다녀온 매물번호 ${propNo}번 정리해 드립니다.`,
            viral: `${shortLoc} ${pyeongTxt} 자리 구할 때 10명 중 8명이 놓치는 체크포인트, 이 매물(${propNo}번) 하나로 비교해 보세요.`
        };
        const opening = hookMap[tone] || hookMap.trust;

        const painBlock = pain
            ? `💡 실제 상담에서 가장 많았던 고민:\n"${pain}"\n→ 매물번호 ${propNo}번은 이 부분을 현장에서 직접 검증해 대안으로 제안드리는 자리입니다.`
            : `💡 ${shortLoc} 임차·매수 상담 시 가장 많이 나오는 고민 3가지:\n1) 초기 인테리어·시설비 부담\n2) 임차인·방문 고객 주차 불편\n3) 건축물 용도·관리규약 미확인으로 인한 계약 후 리스크`;

        const blogTitles = [
            `${shortLoc} ${pyeongTxt} ${isSale ? '건물·상가 매매' : '상가·사무실 임대'} | ${features[0] ? osmuTrimWords(features[0], 22) : priceTxt} (매물번호 ${propNo})`,
            `[최가네부동산로그] ${shortLoc} ${priceTxt} 실매물 현장 브리핑 — 매물번호 ${propNo}`,
            `${shortLoc} ${isSale ? '수익형 매매' : '사무실·상가'} 찾으신다면? 주차·용도·조건 한눈에 정리 (#${propNo})`
        ];

        const blogBody = [
            `안녕하세요, 대구·경산 상업용 부동산 전문 최가네부동산공인중개사사무소 대표소장 최이명입니다.`,
            '',
            opening,
            '',
            `[사진 1 추천: 건물 외관 및 도로변 진입 시야 컷]`,
            '',
            `━━ 1. 한눈에 보는 핵심 요약 (매물번호 ${propNo}) ━━`,
            `• 소재지: ${addr}`,
            `• 면적/조건: ${pyeongTxt} | ${priceTxt}`,
            ...features.slice(0, 4).map((f, i) => `• 핵심 포인트 ${i + 1}: ${f}`),
            '',
            painBlock,
            '',
            `[사진 2 추천: 내부 전체 개방감·채광·인테리어 컨디션 컷]`,
            '',
            `━━ 2. 현장 상세 브리핑 ━━`,
            briefingSummary || '현장 컨디션과 주변 상권 동선을 직접 확인 완료한 실매물입니다. 업종 인허가 및 입주 조건은 상담 시 건축물대장·관리규약 기준으로 정확히 안내해 드립니다.',
            '',
            `[사진 3 추천: 화장실·주차장·엘리베이터·출입구 동선 컷]`,
            '',
            `━━ 3. 매물번호 ${propNo} 상세 정보 (표시·광고 법정 의무사항) ━━`,
            statBlock,
            '',
            `📌 실시간 실사진·지도 위치 확인하기:`,
            detailUrl,
            '',
            `방문 투어나 유사 조건 비교 브리핑이 필요하시면 언제든 편하게 연락 주세요.`,
            `상담 시 "매물번호 ${propNo}번 보고 연락드렸다"고 말씀해 주시면 가장 빠르게 안내해 드리겠습니다.`,
            '',
            OFFICE_INFO_FOOTER
        ].join('\n');

        const blogHashtags = [
            `#${shortLoc.replace(/\s+/g, '')}상가`,
            `#${shortLoc.replace(/\s+/g, '')}사무실`,
            isSale ? '#대구건물매매' : '#대구사무실임대',
            isSale ? '#대구상가매매' : '#대구상가임대',
            '#최가네부동산',
            '#최가네부동산로그',
            `#매물번호${propNo}`
        ];

        const threads = [
            `1/4 🏢 ${shortLoc}에서 ${pyeongTxt} ${isSale ? '매매 물건' : '상가·사무실'} 찾으시는 대표님들, 조건 비교용으로 저장해 두세요.\n\n${opening}\n\n(매물번호 ${propNo} · 아래 타래에 핵심 조건 정리 👇)`,
            `2/4 🔍 현장 확인 핵심 포인트 3가지\n\n${features.slice(0, 3).map((f, i) => `${i + 1}. ${f}`).join('\n')}\n\n조건: ${priceTxt}\n${pain ? `\n특히 "${osmuTrimWords(pain, 60)}" 고민이셨던 분들께 대안이 되는 자리입니다.` : '초기 부담과 주차·용도 체크를 먼저 끝낸 실매물입니다.'}`,
            `3/4 📋 계약 전 꼭 확인해야 할 팩트\n\n• 위치: ${addr}\n• 면적: ${pyeongTxt}\n• 용도/층수: ${(postMeta && postMeta.usage) || '건축물대장 확인'} / ${(postMeta && postMeta.currentFloor) || '현장 확인'}\n• 주차: ${(postMeta && postMeta.parking) || '현장 확인'}\n\n서류에 없는 관리규약·주차 동선까지 직접 발로 확인했습니다.`,
            `4/4 💬 상세 사진과 정확한 위치 지도가 궁금하시면\n댓글에 "${kw}" 남겨주시거나 프로필 링크(choi114.com)에서 매물번호 ${propNo}번을 검색해 보세요!\n\n📞 직통 상담: 010-3548-4000 (최가네부동산공인중개사사무소 | 제27260-2024-00085호)`
        ];

        const reels = {
            hook: `${shortLoc} ${pyeongTxt}, ${priceTxt}! 이 조건 실화인가요? (매물번호 ${propNo})`,
            scenes: [
                {
                    time: '0~3초',
                    visual: '출입구 문 열며 내부 전경이 시원하게 펼쳐지는 1컷 (빠른 줌인)',
                    caption: `${shortLoc} ${pyeongTxt}\n${priceTxt}`,
                    script: `${shortLoc}에서 이 조건 찾으셨던 대표님, 3초만 멈추세요.`
                },
                {
                    time: '3~12초',
                    visual: '내부 인테리어·채광·창밖 뷰 3컷 빠른 교차 (컷당 2.5초)',
                    caption: `핵심 포인트\n${features[0] ? osmuTrimWords(features[0], 28) : '즉시 입주 컨디션'}`,
                    script: `${features[0] || '현장 컨디션이 깔끔하게 정리된 공간으로'}, ${pain ? osmuTrimWords(pain, 40) + ' 고민을 줄여줍니다.' : '초기 세팅 부담을 확 줄일 수 있는 자리입니다.'}`
                },
                {
                    time: '12~22초',
                    visual: '주차장·엘리베이터·건물 외관 컷 + 화면 좌측 스펙 자막 팝업',
                    caption: `주차 ${(postMeta && postMeta.parking) || '확인'} · ${(postMeta && postMeta.currentFloor) || '해당층'}\n매물번호 ${propNo}`,
                    script: `${pyeongTxt}, ${priceTxt}. ${features[1] ? features[1] : '주차와 접근성까지'} 현장에서 직접 확인 마쳤습니다.`
                },
                {
                    time: '22~30초',
                    visual: '최가네부동산 로고 + 대표소장 현장 컷 / 하단 댓글 CTA 강조',
                    caption: `댓글에 "${kw}" 남기면\n상세 링크 바로 발송 📩`,
                    script: `정확한 사진과 위치 링크가 필요하시면 댓글에 ${kw} 남겨주세요. 최가네부동산이 바로 보내드립니다.`
                }
            ],
            caption: [
                `🏢 ${shortLoc} ${pyeongTxt} | ${priceTxt} (매물번호 ${propNo})`,
                '',
                `✅ ${features.slice(0, 3).join('\n✅ ')}`,
                '',
                `📩 댓글에 "${kw}" 남겨주시면 상세 실사진·지도 링크를 DM으로 바로 보내드립니다!`,
                `🌐 choi114.com 에서 매물번호 [${propNo}] 검색`,
                '',
                `[개업공인중개사 법정 표기]`,
                `최가네부동산공인중개사사무소 | 대표 최이명 | 대구 수성구 수성동1가 72-3`,
                `등록번호 제27260-2024-00085호 | 📞 010-3548-4000`
            ].join('\n'),
            hashtags: ['#대구상가임대', '#대구사무실임대', `#${shortLoc.replace(/\s+/g, '')}`, '#최가네부동산', '#대구상업용부동산', `#매물번호${propNo}`]
        };

        const cardnews = [
            { page: 1, role: '표지 훅', headline: `${shortLoc} ${pyeongTxt}`, body: `${priceTxt}\n매물번호 ${propNo} · 밀어서 보기 →` },
            { page: 2, role: '핵심 요약', headline: '현장 확인 3줄 핵심', body: features.slice(0, 3).map(f => `• ${f}`).join('\n') },
            { page: 3, role: '강점 1 (입지)', headline: `${shortLoc} 핵심 입지`, body: `${addr}\n접근성과 가시성, 주변 유동·업무 배후 수요 점검 완료` },
            { page: 4, role: '강점 2 (내부)', headline: '내부 컨디션·공간 활용', body: features[1] || '반듯한 구조로 집기 배치 및 공간 효율 우수' },
            { page: 5, role: '강점 3 (편의)', headline: '주차·승강기·고정비', body: `주차: ${(postMeta && postMeta.parking) || '현장확인'} / 승강기: ${(postMeta && postMeta.elevator) || '현장확인'}\n관리비: ${(postMeta && postMeta.maintRaw) || '확인'}` },
            { page: 6, role: '추천 업종', headline: '이런 대표님께 추천', body: pain ? `고민 해결: ${pain}` : (/교육연구|학원/.test(String((postMeta && postMeta.usage) || '')) ? '전문 학원 · 어학원 · 관리형 독서실 · 교육센터 (교육연구시설 용도 기준)' : (/의원|의료|한의원/.test(String((postMeta && postMeta.usage) || '')) ? '병의원 · 한의원 · 치과 · 메디컬 클리닉 (의원 용도 기준)' : (/업무시설|사무소|사무실/.test(String((postMeta && postMeta.usage) || '')) ? '법인 오피스 · 지사 · 전문직 사무소 · 상담센터 (업무·사무소 용도 기준)' : '법인 오피스 · 전문직 사무소 · 상담센터 · 근린생활시설'))) },
            { page: 7, role: '법정 상세표', headline: `매물번호 ${propNo} 상세 정보`, body: statutoryLinesCompact(statutory && statutory.statutoryLines) },
            { page: 8, role: 'CTA · 브랜드', headline: '최가네부동산로그 · 010-3548-4000', body: `최가네부동산공인중개사사무소 (대표 최이명)\n대구 수성구 수성동1가 72-3 | 제27260-2024-00085호\nchoi114.com 매물번호 ${propNo}` }
        ];

        const shortPost = [
            `[매물번호 ${propNo}] ${shortLoc} ${pyeongTxt} | ${priceTxt}`,
            '',
            ...features.slice(0, 4).map(f => `✔ ${f}`),
            '',
            `📍 위치: ${addr}`,
            `📐 면적: ${(postMeta && postMeta.exclusiveRaw) || pyeongTxt} / 층수: ${(postMeta && postMeta.currentFloor) || '확인'}`,
            `🚗 주차: ${(postMeta && postMeta.parking) || '확인'} / 용도: ${(postMeta && postMeta.usage) || '확인'}`,
            `🔗 실사진·지도: ${detailUrl}`,
            '',
            `최가네부동산공인중개사사무소 (대표 최이명 | 제27260-2024-00085호 | 대구 수성구 수성동1가 72-3)`,
            `📞 010-3548-4000`
        ].join('\n');

        return {
            engine: 'local-instant',
            mode: 'realestate',
            blog: { titles: blogTitles, body: blogBody, hashtags: blogHashtags },
            threads,
            reels,
            cardnews,
            shortPost
        };
    }

    function statutoryLinesCompact(lines) {
        if (!Array.isArray(lines) || lines.length === 0) {
            return '매물 DB의 법정 필수 18종 원문이 자동 반영됩니다. (카드뉴스 스튜디오에서 100% 원문 확인 가능)';
        }
        return lines.join('\n');
    }

    function buildLocalCommerceOsmu({ tone, cleanTitle, cleanSrc, hi, pain, kw }) {
        const bullets = extractKeySentences(cleanSrc, 4);
        const painLine = pain || '기존 인기 제품 1점 리뷰에서 가장 많이 지적된 내구성·불편함·가성비 문제';
        const hiLine = hi || (bullets[0] || '실사용 만족도를 끌어올린 핵심 개선 포인트');

        const hookByTone = {
            trust: `"별점 1점 리뷰 100개 읽고 직접 골랐습니다." ${cleanTitle}, 살지 말지 1분 만에 정리해 드립니다.`,
            friendly: `진작 살 걸 그랬어요... ${cleanTitle} 일주일 써보고 느낀 진짜 장단점 솔직하게 다 풉니다!`,
            viral: `${cleanTitle} 아무거나 사면 100% 후회합니다. 1점 리뷰 공통 불만 3가지 먼저 보고 고르세요.`
        };
        const opening = hookByTone[tone] || hookByTone.viral;

        const blogTitles = [
            `${cleanTitle} 솔직 비교 리뷰 | 1점 리뷰 불만 해결한 선택 기준 3가지`,
            `직접 써본 ${cleanTitle} 장단점 총정리 — 공구·최저가 구매 전 필독`,
            `왜 다들 이걸로 갈아탈까? ${cleanTitle} 핵심 스펙·가성비 완벽 분석`
        ];

        const blogBody = [
            opening,
            '',
            `[사진 1 추천: 제품 실사용 전/후(Before & After) 비교 컷]`,
            '',
            `━━ 1. 기존 제품 1점 리뷰에서 가장 많았던 불만 ━━`,
            `구매 전에 실패하지 않으려면 5점 칭찬보다 1점 리뷰를 먼저 봐야 합니다.`,
            `• 핵심 불만 포인트: ${painLine}`,
            '',
            `━━ 2. ${cleanTitle}, 이 3가지가 달랐습니다 ━━`,
            `• 핵심 차별점: ${hiLine}`,
            ...bullets.map((b, i) => `• 실사용 체크 ${i + 1}: ${b}`),
            '',
            `[사진 2 추천: 디테일 클로즈업 + 실제 사용하는 손/장면 컷]`,
            '',
            `━━ 3. 이런 분들께 추천 / 비추천 ━━`,
            `✔ 추천: 기존 제품에서 불편함을 겪고 확실한 대안을 찾는 분, 가성비와 실용성을 동시에 챙기고 싶은 분`,
            `✖ 비추천: 무조건 초저가 일회용 제품만 찾는 분`,
            '',
            `[사진 3 추천: 구성품 전체 샷 + 사이즈 비교 컷]`,
            '',
            `📌 오늘 정리한 ${cleanTitle} 상세 스펙 및 진행 혜택은 댓글 또는 본문 하단 링크에서 확인하실 수 있습니다.`,
            `궁금한 점이나 직접 비교해보고 싶은 모델이 있으면 댓글 남겨주세요!`
        ].join('\n');

        const threads = [
            `1/4 🛒 ${opening}\n\n요즘 제일 많이 팔리는 제품들 1점 리뷰만 싹 뒤져봤는데, 실패하는 이유가 딱 정해져 있더라고요. (타래 정리 👇)`,
            `2/4 ❌ 구매자들이 제일 화난 포인트\n\n"${painLine}"\n\n상세페이지 예쁜 사진만 보고 샀다가 막상 받아보면 여기서 바로 실망합니다.`,
            `3/4 ✅ 그래서 ${cleanTitle} 고를 때 딱 3가지만 봤습니다\n\n1. ${hiLine}\n2. ${bullets[0] || '실제 사용 편의성과 마감 퀄리티'}\n3. ${bullets[1] || '유지비·가격 대비 체감 만족도'}\n\n이 3개 통과하는 제품이 진짜 오래 씁니다.`,
            `4/4 📩 ${cleanTitle} 상세 정보 / 공구 혜택 링크 궁금하신 분!\n\n댓글에 "${kw}" 남겨주시면 DM으로 바로 보내드릴게요. (나중에 비교하시려면 저장해 두세요! 🔖)`
        ];

        const reels = {
            hook: `${cleanTitle} 아무거나 사지 마세요! 1점 리뷰 공통 불만부터 보세요`,
            scenes: [
                { time: '0~3초', visual: '기존 제품 불편한 상황 클로즈업 + 빨간 X 자막', caption: `이거 아직도\n그냥 사세요? ❌`, script: `${cleanTitle} 살 때 이 1가지만 안 보면 돈 버립니다.` },
                { time: '3~12초', visual: '문제 해결되는 본 제품 실사용 시연 컷 (손+제품 중심)', caption: `1점 리뷰 불만 해결!\n${osmuTrimWords(hiLine, 24)}`, script: `기존 제품 1점 리뷰 보면 ${osmuTrimWords(painLine, 40)} 불만이 제일 많은데, 이건 바로 이 부분을 해결했습니다.` },
                { time: '12~22초', visual: '핵심 스펙·디테일·비포애프터 3컷 빠르게 전환', caption: `체크포인트 3가지\n실사용 퀄리티 비교`, script: `${bullets[0] ? osmuTrimWords(bullets[0], 48) : '직접 써보니 체감 차이가 확 나고'} 가성비까지 확실합니다.` },
                { time: '22~30초', visual: '제품 풀샷 + 하단 댓글 자동 DM 키워드 강조', caption: `댓글에 "${kw}"\n링크 바로 DM 발송 📩`, script: `최저가 공구 정보 궁금하시면 댓글에 ${kw} 남겨주세요. 링크 바로 보내드립니다!` }
            ],
            caption: [
                `🔥 ${cleanTitle} — 1점 리뷰 분석 후 찾은 정착템`,
                '',
                `❌ 기존 불만: ${painLine}`,
                `✅ 해결 포인트: ${hiLine}`,
                '',
                `📩 댓글에 "${kw}" 남겨주시면 구매/공구 링크를 DM으로 자동 발송해 드립니다!`,
                `🔖 나중에 필요할 때 꺼내 보시려면 [저장] 눌러두세요.`
            ].join('\n'),
            hashtags: ['#꿀템추천', '#살림템', '#공동구매', '#내돈내산리뷰', '#가성비템', '#생활꿀팁']
        };

        const cardnews = [
            { page: 1, role: '표지 훅', headline: `${cleanTitle}`, body: `1점 리뷰 분석 후 찾은 진짜 선택 기준\n밀어서 보기 →` },
            { page: 2, role: '1점 리뷰 불만', headline: '왜 다들 사고 후회할까?', body: painLine },
            { page: 3, role: '해결 포인트 1', headline: '핵심 차별점', body: hiLine },
            { page: 4, role: '해결 포인트 2', headline: '실사용 체감 변화', body: bullets[0] || '매일 쓰는 과정에서 체감되는 확실한 편의성' },
            { page: 5, role: '해결 포인트 3', headline: '디테일 & 내구성', body: bullets[1] || '오래 써도 스트레스 없는 마감과 실속 구성' },
            { page: 6, role: '비교 체크리스트', headline: '구매 전 3초 체크', body: '1) 기존 1점 불만 해결 여부\n2) 실제 유지·관리 편의성\n3) 공구/혜택가 대비 가성비' },
            { page: 7, role: '핵심 스펙 요약', headline: `${cleanTitle} 한눈에 정리`, body: bullets.slice(0, 3).join('\n') || osmuTrimWords(cleanSrc, 180) },
            { page: 8, role: 'CTA (DM 유도)', headline: `댓글에 "${kw}" 남기기`, body: `저장해 두고 필요할 때 꺼내 보세요!\n댓글 남기면 링크 바로 보내드립니다 📩` }
        ];

        const shortPost = [
            `[🇰🇷 X / 한국어]`,
            `${cleanTitle} 고르기 전 1점 리뷰만 모아서 분석해 봤습니다.\n핵심 불만: ${osmuTrimWords(painLine, 55)}\n해결 포인트: ${osmuTrimWords(hiLine, 55)}\n댓글에 "${kw}" 남기면 정리 링크 공유합니다 👇`,
            '',
            `[🇺🇸 X / English (Localizer 초안)]`,
            `Analyzed 1-star reviews before picking ${cleanTitle}. Biggest pain point solved: ${osmuTrimWords(hiLine, 60)}. Comment "${kw}" if you want the full breakdown & link!`,
            '',
            `[🇯🇵 X / 日本語 (Localizer 초안)]`,
            `低評価レビューを徹底分析して見つけた「${cleanTitle}」。従来の不満を解消するポイントまとめ。「${kw}」とコメントで詳細リンクをお送りします！`
        ].join('\n');

        return {
            engine: 'local-instant',
            mode: 'commerce',
            blog: { titles: blogTitles, body: blogBody, hashtags: ['#꿀템추천', '#비교리뷰', '#공동구매', '#스마트스토어', '#가성비'] },
            threads,
            reels,
            cardnews,
            shortPost
        };
    }

    function buildLocalFreeOsmu({ tone, cleanTitle, cleanSrc, hi, pain, kw }) {
        const bullets = extractKeySentences(cleanSrc, 4);
        const hiLine = hi || bullets[0] || '핵심 인사이트 1가지';
        const painLine = pain || '많은 사람들이 가장 헷갈려하는 핵심 문제';

        const blogTitles = [
            `${cleanTitle} — 핵심만 3분 만에 정리해 드립니다`,
            `모르면 손해 보는 ${cleanTitle} 실전 체크리스트`,
            `[심층 정리] ${cleanTitle} : 현장에서 바로 쓰는 핵심 포인트`
        ];

        const blogBody = [
            `오늘은 많은 분들이 궁금해하시는 "${cleanTitle}" 내용을 핵심만 추려 정리해 드립니다.`,
            '',
            `[사진 1 추천: 핵심 요약 표 또는 현장 대표 이미지]`,
            '',
            `━━ 1. 왜 지금 이 주제가 중요할까? ━━`,
            painLine,
            '',
            `━━ 2. 핵심 포인트 정리 ━━`,
            `• 가장 중요한 핵심: ${hiLine}`,
            ...bullets.map((b, i) => `• 포인트 ${i + 1}: ${b}`),
            '',
            `[사진 2 추천: 비교 차트 또는 실전 적용 화면]`,
            '',
            `━━ 3. 원문 상세 정리 ━━`,
            osmuTrimWords(cleanSrc, 900),
            '',
            `오늘 내용이 도움이 되셨다면 공감·저장해 두시고, 궁금한 점은 댓글로 편하게 남겨주세요!`
        ].join('\n');

        const threads = [
            `1/4 💡 ${cleanTitle}, 길게 읽을 시간 없는 분들을 위해 핵심만 4줄로 압축했습니다. (저장 추천 👇)`,
            `2/4 ❓ 가장 많이 막히는 지점\n\n${painLine}\n\n결국 핵심은 "${hiLine}"에 있습니다.`,
            `3/4 📌 바로 써먹는 실전 포인트\n\n${bullets.slice(0, 3).map((b, i) => `${i + 1}. ${b}`).join('\n') || osmuTrimWords(cleanSrc, 220)}`,
            `4/4 🔖 원문 전체 정리본이나 체크리스트가 필요하시면 댓글에 "${kw}" 남겨주세요!`
        ];

        const reels = {
            hook: `${cleanTitle}, 딱 30초 만에 핵심만 정리해 드립니다`,
            scenes: [
                { time: '0~3초', visual: '핵심 질문 텍스트 중앙 크게 배치', caption: `${cleanTitle}\n아직도 헷갈리시죠?`, script: `${cleanTitle}, 핵심 3가지만 기억하시면 됩니다.` },
                { time: '3~12초', visual: '문제 상황 강조 화면 + 키워드 팝업', caption: `가장 흔한 실수\n${osmuTrimWords(painLine, 26)}`, script: `대부분 ${osmuTrimWords(painLine, 45)} 부분에서 시간과 비용을 놓칩니다.` },
                { time: '12~22초', visual: '해결 포인트 1-2-3 순차 자막', caption: `핵심 해결책\n${osmuTrimWords(hiLine, 26)}`, script: `첫째, ${osmuTrimWords(hiLine, 40)}. 둘째, ${bullets[1] ? osmuTrimWords(bullets[1], 36) : '수치와 기준을 먼저 확인하세요'}.` },
                { time: '22~30초', visual: '저장·댓글 CTA 엔딩 카드', caption: `댓글 "${kw}" → 요약본 발송`, script: `더 자세한 정리본이 필요하시면 댓글에 ${kw} 남겨주세요!` }
            ],
            caption: `💡 ${cleanTitle} 30초 핵심 요약\n\n✅ ${hiLine}\n\n📩 댓글에 "${kw}" 남겨주시면 전체 정리본을 보내드립니다!`,
            hashtags: ['#핵심정리', '#실전꿀팁', '#정보공유', '#트렌드']
        };

        const cardnews = [
            { page: 1, role: '표지 훅', headline: osmuTrimWords(cleanTitle, 26), body: '핵심만 1분 요약 · 밀어서 보기 →' },
            { page: 2, role: '문제 제기', headline: '왜 헷갈릴까?', body: painLine },
            { page: 3, role: '핵심 1', headline: '가장 중요한 1가지', body: hiLine },
            { page: 4, role: '핵심 2', headline: '실전 포인트 2', body: bullets[0] || osmuTrimWords(cleanSrc, 100) },
            { page: 5, role: '핵심 3', headline: '실전 포인트 3', body: bullets[1] || osmuTrimWords(cleanSrc.slice(100), 100) },
            { page: 6, role: '적용 체크', headline: '바로 적용할 체크리스트', body: bullets[2] || '핵심 기준 확인 → 비교 → 실행' },
            { page: 7, role: '한눈에 요약', headline: '3줄 요약', body: bullets.slice(0, 3).map(b => `• ${osmuTrimWords(b, 50)}`).join('\n') || hiLine },
            { page: 8, role: 'CTA', headline: '저장 & 공유하기', body: `댓글에 "${kw}" 남기면 정리본을 보내드립니다!` }
        ];

        const shortPost = `💡 [${cleanTitle}]\n\n• 핵심: ${hiLine}\n• 포인트: ${bullets[0] || painLine}\n\n자세한 정리본 필요하시면 댓글에 "${kw}" 남겨주세요!`;

        return {
            engine: 'local-instant',
            mode: 'free',
            blog: { titles: blogTitles, body: blogBody, hashtags: ['#인사이트', '#핵심요약', '#꿀팁', '#정보공유'] },
            threads,
            reels,
            cardnews,
            shortPost
        };
    }

    function extractKeySentences(text, limit) {
        const lines = String(text || '')
            .split(/[\n.!?]+/)
            .map(s => s.replace(/^[-•*✅🔎📢0-9.)\s]+/, '').trim())
            .filter(s => s.length >= 10 && s.length <= 140);
        return [...new Set(lines)].slice(0, limit || 4);
    }

    // =========================================================================
    // PART 2: OSMU UI MOUNTING & INTERACTIONS
    // =========================================================================
    async function mountOsmuStudioTool(containerId) {
        const root = document.getElementById(containerId);
        if (!root) return;
        await ensureOsmuPostsLoaded();

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-5">
                <!-- Header -->
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div>
                        <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-black mb-1">
                            <span>✨ 1인 AI 콘텐츠 팀 (OSMU)</span>
                            <span>·</span>
                            <span>블로그 → 스레드 → 릴스 → 카드뉴스 → 당근/X</span>
                        </div>
                        <h3 class="font-black text-base sm:text-lg text-[#0B2545] dark:text-white">
                            원소스 멀티채널(OSMU) 콘텐츠 자동 각색기
                        </h3>
                        <p class="text-xs text-slate-500 mt-0.5">
                            최가네 매물 1건 또는 블로그·이커머스·공구 원문 1개를 넣으면 5개 채널 문법으로 한 번에 각색합니다. (부동산 모드 표시광고법 자동 검증 + 카드뉴스·PNG 16장 연동)
                        </p>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                        <a href="skills-admin.html" target="_blank" rel="noopener noreferrer" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1 transition">
                            <span>🔁 스킬·루틴 허브</span>
                        </a>
                        <button type="button" onclick="window.osmuToggleHistoryDrawer()" class="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#003891] border border-blue-200 font-extrabold text-xs flex items-center gap-1 cursor-pointer transition">
                            <span>🗂️ 최근 이력 (<span id="osmu-history-count">0</span>)</span>
                        </button>
                    </div>
                </div>

                <!-- History Drawer (Hidden by default) -->
                <div id="osmu-history-drawer" class="hidden bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                    <div class="flex items-center justify-between">
                        <span class="text-xs font-black text-[#0B2545]">🗂️ 최근 생성한 OSMU 이력 (브라우저 자동 저장 · 최대 15건)</span>
                        <button type="button" onclick="window.osmuClearHistory()" class="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer">전체 비우기</button>
                    </div>
                    <div id="osmu-history-list" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"></div>
                </div>

                <!-- Mode Selector -->
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button type="button" id="osmu-mode-btn-realestate" onclick="window.osmuSetMode('realestate')" class="p-3 rounded-xl border-2 border-[#0B2545] bg-[#0B2545] text-white text-left cursor-pointer transition">
                        <div class="font-black text-xs sm:text-sm">🏢 최가네 매물 1클릭 각색</div>
                        <div class="text-[11px] opacity-85 mt-0.5">290+ 매물 DB 연동 · 법정 18종 자동 부착 · 카드뉴스 연결</div>
                    </button>
                    <button type="button" id="osmu-mode-btn-commerce" onclick="window.osmuSetMode('commerce')" class="p-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left cursor-pointer transition">
                        <div class="font-black text-xs sm:text-sm">🛒 이커머스 · SNS 공구 모드</div>
                        <div class="text-[11px] text-slate-500 mt-0.5">1점 리뷰 불만 해결 → 블로그·스레드·릴스 자동DM·X 다국어</div>
                    </button>
                    <button type="button" id="osmu-mode-btn-free" onclick="window.osmuSetMode('free')" class="p-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left cursor-pointer transition">
                        <div class="font-black text-xs sm:text-sm">✍️ 블로그 · 칼럼 자유 원문</div>
                        <div class="text-[11px] text-slate-500 mt-0.5">기존 네이버 블로그 글·상권 기사 붙여넣기 → 5채널 재가공</div>
                    </button>
                </div>

                <!-- Input Grid -->
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <!-- Left: Source Input Panel -->
                    <div class="lg:col-span-5 space-y-3.5 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                        <!-- Real Estate DB Picker -->
                        <div id="osmu-re-picker-box" class="space-y-2">
                            <label class="block text-xs font-black text-[#003891]">1. 최가네 매물 검색·선택 (매물번호 / 동네 / 제목)</label>
                            <div class="flex gap-1.5 min-w-0">
                                <input type="text" id="osmu-post-search" oninput="window.osmuFilterPostDropdown()" placeholder="예: 1847, 범어동, 두산동, 병의원..." class="flex-1 min-w-0 rounded-lg border-slate-300 text-xs font-bold p-2 bg-white" />
                                <button type="button" onclick="window.osmuReloadPosts()" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold cursor-pointer shrink-0" title="매물 목록 새로고침">↻</button>
                            </div>
                            <select id="osmu-post-select" onchange="window.osmuSelectPostById(this.value)" class="w-full rounded-lg border-slate-300 text-xs font-bold p-2.5 bg-white"></select>
                            <div id="osmu-compliance-banner" class="hidden text-[11px] p-2.5 rounded-lg border"></div>
                        </div>

                        <!-- Commerce / Free Quick Sample Presets -->
                        <div id="osmu-sample-presets-box" class="hidden space-y-1.5">
                            <span class="block text-[11px] font-black text-indigo-700">⚡ 빠른 예시 불러오기 (테스트용)</span>
                            <div class="flex flex-wrap gap-1.5">
                                <button type="button" onclick="window.osmuApplyPreset('commerce_winter')" class="px-2.5 py-1 rounded-full bg-white border border-indigo-200 hover:bg-indigo-50 text-indigo-700 text-[11px] font-bold cursor-pointer">🧤 겨울 발열/방한 공구템</button>
                                <button type="button" onclick="window.osmuApplyPreset('commerce_kitchen')" class="px-2.5 py-1 rounded-full bg-white border border-indigo-200 hover:bg-indigo-50 text-indigo-700 text-[11px] font-bold cursor-pointer">🍳 살림·주방 정리 꿀템</button>
                                <button type="button" onclick="window.osmuApplyPreset('free_column')" class="px-2.5 py-1 rounded-full bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer">🏢 대구 상가 계약 전 체크 칼럼</button>
                            </div>
                        </div>

                        <div>
                            <label class="block text-xs font-extrabold text-slate-700 mb-1">원소스 제목 / 상품명</label>
                            <input type="text" id="osmu-title-input" placeholder="예: 수성구 두산동 황금역 초역세권 30평 풀인테리어 사무실" class="w-full rounded-lg border-slate-300 text-xs font-bold p-2.5 bg-white" />
                        </div>

                        <div>
                            <div class="flex items-center justify-between mb-1">
                                <label class="text-xs font-extrabold text-slate-700">원소스 본문 (매물 설명 · 블로그 글 · 상품 스펙)</label>
                                <button type="button" onclick="if(typeof toggleKoreanVoiceInput==='function'){toggleKoreanVoiceInput('osmu-source-input', this);}else{alert('음성 입력 모듈을 불러오는 중입니다.');}" class="px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-black cursor-pointer">🎤 말로 입력</button>
                            </div>
                            <textarea id="osmu-source-input" rows="6" placeholder="매물을 선택하면 자동 채워지며, 기존 네이버 블로그 원문이나 상품 설명을 그대로 붙여넣으셔도 됩니다." class="w-full rounded-lg border-slate-300 text-xs p-2.5 bg-white leading-relaxed"></textarea>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                                <label class="block text-[11px] font-extrabold text-slate-700 mb-1">⭐ 특별 강조 포인트 / 현장 메모</label>
                                <input type="text" id="osmu-highlight-input" placeholder="예: 주차 61대 무료, 시설비 초소액" class="w-full rounded-lg border-slate-300 text-xs p-2 bg-white" />
                            </div>
                            <div>
                                <label class="block text-[11px] font-extrabold text-slate-700 mb-1">📩 릴스·스레드 댓글 DM 키워드</label>
                                <input type="text" id="osmu-dm-keyword" value="매물번호" placeholder="예: 1847 또는 링크" class="w-full rounded-lg border-slate-300 text-xs font-bold p-2 bg-white" />
                            </div>
                        </div>

                        <div>
                            <label class="block text-[11px] font-extrabold text-slate-700 mb-1">🔥 고객 불만 · 1점 리뷰 페인포인트 (선택)</label>
                            <textarea id="osmu-pain-input" rows="2" placeholder="예: 초역세권 사무실은 주차가 너무 비싸고 인테리어 비용이 수천만 원 든다는 불만" class="w-full rounded-lg border-slate-300 text-xs p-2 bg-white"></textarea>
                        </div>

                        <!-- Tone Selector -->
                        <div class="space-y-1">
                            <span class="block text-[11px] font-extrabold text-slate-700">톤앤매너 선택</span>
                            <div class="grid grid-cols-3 gap-1.5">
                                <button type="button" id="osmu-tone-trust" onclick="window.osmuSetTone('trust')" class="py-2 px-2 rounded-lg bg-[#003891] text-white text-[11px] font-black cursor-pointer">🛡️ 전문가 신뢰</button>
                                <button type="button" id="osmu-tone-friendly" onclick="window.osmuSetTone('friendly')" class="py-2 px-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold cursor-pointer">😊 친근한 소통</button>
                                <button type="button" id="osmu-tone-viral" onclick="window.osmuSetTone('viral')" class="py-2 px-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold cursor-pointer">🔥 직설·바이럴</button>
                            </div>
                        </div>

                        <!-- Generate Buttons -->
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                            <button type="button" id="osmu-btn-local" onclick="window.osmuGenerate(false)" class="py-3 px-3 rounded-xl bg-[#0B2545] hover:bg-[#003891] text-white font-black text-xs sm:text-sm cursor-pointer shadow-xs transition flex items-center justify-center gap-1">
                                <span>⚡ 0원 즉시 5채널 생성</span>
                            </button>
                            <button type="button" id="osmu-btn-ai" onclick="window.osmuGenerate(true)" class="py-3 px-3 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-black text-xs sm:text-sm cursor-pointer shadow-xs transition flex items-center justify-center gap-1">
                                <span>🤖 Gemini AI 고품질 각색</span>
                            </button>
                        </div>
                        <div id="osmu-status-bar" class="text-[11px] font-bold text-slate-500 empty:hidden"></div>
                    </div>

                    <!-- Right: 5-Channel Output Panel -->
                    <div class="lg:col-span-7 space-y-3">
                        <!-- Output Channel Tabs + Bulk Actions -->
                        <div class="bg-slate-100 dark:bg-slate-800 p-1.5 rounded-xl grid grid-cols-3 sm:grid-cols-5 gap-1">
                            <button type="button" id="osmu-ch-btn-blog" onclick="window.osmuSwitchChannel('blog')" class="py-2 px-1.5 rounded-lg bg-white text-[#028a3d] font-black text-xs shadow-xs cursor-pointer transition">🟢 네이버 블로그</button>
                            <button type="button" id="osmu-ch-btn-threads" onclick="window.osmuSwitchChannel('threads')" class="py-2 px-1.5 rounded-lg text-slate-600 hover:text-slate-900 font-bold text-xs cursor-pointer transition">🧵 스레드 타래</button>
                            <button type="button" id="osmu-ch-btn-reels" onclick="window.osmuSwitchChannel('reels')" class="py-2 px-1.5 rounded-lg text-slate-600 hover:text-slate-900 font-bold text-xs cursor-pointer transition">🎬 릴스·쇼츠</button>
                            <button type="button" id="osmu-ch-btn-cardnews" onclick="window.osmuSwitchChannel('cardnews')" class="py-2 px-1.5 rounded-lg text-slate-600 hover:text-slate-900 font-bold text-xs cursor-pointer transition">🎨 카드뉴스 8장</button>
                            <button type="button" id="osmu-ch-btn-short" onclick="window.osmuSwitchChannel('short')" class="py-2 px-1.5 rounded-lg text-slate-600 hover:text-slate-900 font-bold text-xs cursor-pointer transition">🥕 당근 · 𝕏</button>
                        </div>

                        <!-- Action Toolbar -->
                        <div id="osmu-output-toolbar" class="hidden flex flex-wrap items-center justify-between gap-2 bg-blue-50/70 border border-blue-200 px-3 py-2 rounded-xl">
                            <div id="osmu-engine-badge" class="text-[11px] font-black text-[#003891]"></div>
                            <div class="flex flex-wrap gap-1.5">
                                <button type="button" onclick="window.osmuCopyAllChannels()" class="px-2.5 py-1.5 rounded-lg bg-[#0B2545] hover:bg-[#003891] text-white text-[11px] font-extrabold cursor-pointer">📋 5채널 전체 복사</button>
                                <button type="button" onclick="window.osmuSaveToMemoWarehouse()" class="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-black cursor-pointer">🗂️ 메모창고 저장</button>
                                <a id="osmu-cardnews-launch-btn" href="cardnews.html" target="_blank" rel="noopener noreferrer" class="hidden px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black">🎨 PNG 16장 바로제작 ↗</a>
                            </div>
                        </div>

                        <!-- Dynamic Channel Content Area -->
                        <div id="osmu-output-panel" class="bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 p-4 min-h-[460px]">
                            <div class="h-full flex flex-col items-center justify-center text-center py-16 space-y-2.5 text-slate-400">
                                <span class="material-symbols-outlined text-5xl text-indigo-400">auto_awesome</span>
                                <div class="text-sm font-black text-slate-700">좌측에서 매물을 선택하거나 원문을 넣고 [5채널 생성]을 눌러보세요</div>
                                <p class="text-xs text-slate-500 max-w-md leading-relaxed">
                                    네이버 블로그 장문(제목 3안+해시태그) · 스레드 4연속 타래(500자 체크) · 인스타 릴스 30초 대본+댓글 자동DM · 카드뉴스 8장 기획안 · 당근/X 단문을 한 번에 완성합니다.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        _osmuMounted = true;
        populateOsmuPostDropdown();
        refreshOsmuHistoryBadge();

        if (_osmuPendingTopic) {
            const tp = _osmuPendingTopic;
            _osmuPendingTopic = null;
            applyResearchTopicIntoOsmuForm(tp);
            return;
        }
        if (_osmuPendingPostId) {
            const targetPid = _osmuPendingPostId;
            _osmuPendingPostId = null;
            _osmuPendingMode = null;
            window.osmuSetMode('realestate', true);
            const found = _osmuAllPosts.find(m => String(m.id) === String(targetPid));
            if (found) {
                selectPostIntoOsmuForm(found);
                window.osmuGenerate(false);
                return;
            }
        }
        const initialMode = _osmuPendingMode || _osmuMode;
        _osmuPendingMode = null;
        window.osmuSetMode(initialMode, true);
        if (initialMode === 'realestate') {
            if (_osmuSelectedPost) {
                selectPostIntoOsmuForm(_osmuSelectedPost);
            } else if (_osmuAllPosts.length > 0) {
                selectPostIntoOsmuForm(_osmuAllPosts[0]);
            }
        }
    }
    window.mountOsmuStudioTool = mountOsmuStudioTool;

    function populateOsmuPostDropdown() {
        const sel = document.getElementById('osmu-post-select');
        if (!sel) return;
        const q = String((document.getElementById('osmu-post-search') || {}).value || '').trim().toLowerCase();
        const sorted = [..._osmuAllPosts].sort((a, b) => Number(b.propNo || 0) - Number(a.propNo || 0));
        const filtered = q
            ? sorted.filter(m =>
                String(m.propNo || '').toLowerCase().includes(q) ||
                String(m.title || '').toLowerCase().includes(q) ||
                String(m.address || '').toLowerCase().includes(q)
            )
            : sorted;

        if (filtered.length === 0) {
            sel.innerHTML = `<option value="">검색 조건에 맞는 매물이 없습니다</option>`;
            return;
        }
        sel.innerHTML = filtered.slice(0, 200).map(m => {
            const priv = m.isPrivate ? '[비공개] ' : '';
            const price = m.isSale
                ? (m.salePrice > 0 ? osmuFormatManwon(m.salePrice) : '매매')
                : (m.rent > 0 ? `${osmuFormatManwon(m.deposit)}/${osmuFormatManwon(m.rent)}` : '');
            const label = `${priv}#${m.propNo} | ${(m.address || '').replace(/^대구광역시\s*/, '')} | ${osmuTrimWords(m.title, 32, true)}${price ? ' (' + price + ')' : ''}`;
            const isSel = _osmuSelectedPost && String(_osmuSelectedPost.id) === String(m.id);
            return `<option value="${osmuEsc(m.id)}" ${isSel ? 'selected' : ''}>${osmuEsc(label)}</option>`;
        }).join('');
    }
    window.osmuFilterPostDropdown = populateOsmuPostDropdown;

    window.osmuReloadPosts = async function () {
        _osmuAllPosts = [];
        await ensureOsmuPostsLoaded();
        populateOsmuPostDropdown();
        osmuToast(`매물 ${_osmuAllPosts.length}건을 새로 불러왔습니다.`);
    };

    function selectPostIntoOsmuForm(meta) {
        if (!meta) return;
        _osmuSelectedPost = meta;
        const stat = extractStatutoryInfoFromPost(meta);
        const titleEl = document.getElementById('osmu-title-input');
        const srcEl = document.getElementById('osmu-source-input');
        const hiEl = document.getElementById('osmu-highlight-input');
        const dmEl = document.getElementById('osmu-dm-keyword');
        const selEl = document.getElementById('osmu-post-select');
        const bannerEl = document.getElementById('osmu-compliance-banner');

        if (selEl) selEl.value = String(meta.id);
        if (titleEl) titleEl.value = meta.title || '';
        if (srcEl) {
            const cleanBody = osmuCleanText((meta.post && meta.post.content) || '');
            srcEl.value = cleanBody.slice(0, 5000);
        }
        if (hiEl && stat.featureLines.length > 0) {
            hiEl.value = stat.featureLines.slice(0, 2).join(', ');
        }
        if (dmEl) dmEl.value = stat.propNo || '매물번호';

        if (bannerEl) {
            bannerEl.classList.remove('hidden');
            if (stat.missing.length === 0) {
                bannerEl.className = 'text-[11px] p-2.5 rounded-lg border bg-emerald-50 border-emerald-200 text-emerald-800 font-bold';
                bannerEl.innerHTML = `✅ <strong>표시광고법 필수 9대 영역 검증 완료</strong> (원문 법정항목 ${stat.statutoryLines.length}종 · 사진 ${stat.photoUrls.length}장 확보)`;
            } else {
                bannerEl.className = 'text-[11px] p-2.5 rounded-lg border bg-amber-50 border-amber-200 text-amber-900 font-bold';
                bannerEl.innerHTML = `⚠️ <strong>발행 전 확인 권장</strong> (원문 누락 의심: ${osmuEsc(stat.missing.join(', '))}) · 법정표기 ${stat.statutoryLines.length}종 추출됨`;
            }
        }
    }

    window.osmuSelectPostById = function (postId) {
        const found = _osmuAllPosts.find(m => String(m.id) === String(postId));
        if (found) selectPostIntoOsmuForm(found);
    };

    window.osmuSetMode = function (mode, silent) {
        _osmuMode = mode;
        if (!_osmuMounted) {
            _osmuPendingMode = mode;
            return;
        }
        ['realestate', 'commerce', 'free'].forEach(m => {
            const btn = document.getElementById(`osmu-mode-btn-${m}`);
            if (!btn) return;
            if (m === mode) {
                btn.className = 'p-3 rounded-xl border-2 border-[#0B2545] bg-[#0B2545] text-white text-left cursor-pointer transition shadow-xs';
                const sub = btn.querySelector('div:last-child');
                if (sub) sub.className = 'text-[11px] opacity-85 mt-0.5';
            } else {
                btn.className = 'p-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left cursor-pointer transition';
                const sub = btn.querySelector('div:last-child');
                if (sub) sub.className = 'text-[11px] text-slate-500 mt-0.5';
            }
        });

        const reBox = document.getElementById('osmu-re-picker-box');
        const presetBox = document.getElementById('osmu-sample-presets-box');
        const dmEl = document.getElementById('osmu-dm-keyword');
        const shortTabBtn = document.getElementById('osmu-ch-btn-short');

        if (reBox) reBox.classList.toggle('hidden', mode !== 'realestate');
        if (presetBox) presetBox.classList.toggle('hidden', mode === 'realestate');
        if (shortTabBtn) {
            shortTabBtn.textContent = mode === 'realestate' ? '🥕 당근 · 카톡' : '𝕏 다국어 · 단문';
        }
        if (!silent) {
            if (mode === 'realestate' && _osmuAllPosts.length > 0) {
                selectPostIntoOsmuForm(_osmuSelectedPost || _osmuAllPosts[0]);
            } else if (mode === 'commerce') {
                if (dmEl) dmEl.value = '링크';
            } else if (mode === 'free') {
                if (dmEl) dmEl.value = '자료';
            }
        }
    };

    window.osmuSetTone = function (tone) {
        _osmuTone = tone;
        ['trust', 'friendly', 'viral'].forEach(t => {
            const btn = document.getElementById(`osmu-tone-${t}`);
            if (!btn) return;
            btn.className = (t === tone)
                ? 'py-2 px-2 rounded-lg bg-[#003891] text-white text-[11px] font-black cursor-pointer shadow-2xs'
                : 'py-2 px-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-[11px] font-bold cursor-pointer';
        });
    };

    window.osmuApplyPreset = function (presetKey) {
        const titleEl = document.getElementById('osmu-title-input');
        const srcEl = document.getElementById('osmu-source-input');
        const hiEl = document.getElementById('osmu-highlight-input');
        const painEl = document.getElementById('osmu-pain-input');
        const dmEl = document.getElementById('osmu-dm-keyword');

        if (presetKey === 'commerce_winter') {
            window.osmuSetMode('commerce', true);
            if (titleEl) titleEl.value = '보풀·정전기 없는 3중 기모 히트 목폴라 & 방한 레깅스';
            if (srcEl) srcEl.value = '초극세사 3중 안감으로 영하 10도에서도 얇게 한 장으로 보온 유지. 세탁 20회 테스트에서도 보풀 최소화, 정전기 방지 가공 원단 적용. 허리 말림 없는 와이드 밴드 설계로 장시간 앉아 일하는 직장인·운전자에게 최적. 3일 한정 공구가 1+1 29,900원 무료배송.';
            if (hiEl) hiEl.value = '세탁 20회 보풀 최소화 + 정전기 방지 + 1+1 공구가 29,900원';
            if (painEl) painEl.value = '네이버쇼핑 겨울 기모 의류 1점 리뷰: "한 번 빨았더니 보풀이 가득", "정전기 때문에 머리가 다 붙음", "허리 밴드가 계속 말려 내려감"';
            if (dmEl) dmEl.value = '방한';
        } else if (presetKey === 'commerce_kitchen') {
            window.osmuSetMode('commerce', true);
            if (titleEl) titleEl.value = '물때 안 끼는 스텐304 원터치 싱크대 배수구 거름망 세트';
            if (srcEl) srcEl.value = '플라스틱 거름망의 끈적한 물때와 악취를 잡은 올스테인리스 304 소재. 1mm 미세 타공으로 음식물 찌꺼기 막힘 방지, 원터치 손잡이로 손에 물 안 묻히고 1초 분리 세척. 국산 싱크대 99% 호환 규격. 공구 특가 2개입 14,900원.';
            if (hiEl) hiEl.value = '올스텐 304 무독성 + 손에 물 안 묻는 1초 분리 + 국산 싱크대 99% 호환';
            if (painEl) painEl.value = '쿠팡 배수구 거름망 1점 리뷰: "사이즈가 안 맞아 들뜸", "일주일 만에 녹이 슬고 냄새남", "손잡이가 없어 맨손으로 만져야 함"';
            if (dmEl) dmEl.value = '싱크대';
        } else {
            window.osmuSetMode('free', true);
            if (titleEl) titleEl.value = '대구 상가·사무실 계약 전 절대 놓치면 안 되는 3가지 (관리규약·용도·주차)';
            if (srcEl) srcEl.value = '건축물대장상 근린생활시설이라 계약했는데 입주 직전 건물 관리규약상 동일 업종 제한 때문에 개업을 못 하는 사례가 현장에서 반복됩니다. 또한 주차대수가 대장상 30대라도 기계식 주차장 규격 제한으로 SUV나 방문객 주차가 불가능한 경우가 많습니다. 계약금 입금 전 ① 건축물대장 용도 및 위반건축물 여부 ② 관리사무소 업종제한 규약 ③ 실제 주차 동선과 관리비 부과 내역을 반드시 직접 확인해야 합니다.';
            if (hiEl) hiEl.value = '서류에 안 나오는 관리규약 업종 제한 + 실제 주차 동선 검증';
            if (painEl) painEl.value = '계약하고 인테리어 시작했는데 업종 불가·주차 민원으로 분쟁 생기는 임차인 피해 사례';
            if (dmEl) dmEl.value = '체크리스트';
        }
        osmuToast('예시가 입력되었습니다! [5채널 생성] 버튼을 눌러 결과를 확인해 보세요.');
    };

    window.osmuGenerate = async function (useGemini) {
        const title = String((document.getElementById('osmu-title-input') || {}).value || '').trim();
        const sourceText = String((document.getElementById('osmu-source-input') || {}).value || '').trim();
        const highlight = String((document.getElementById('osmu-highlight-input') || {}).value || '').trim();
        const painPoints = String((document.getElementById('osmu-pain-input') || {}).value || '').trim();
        const dmKeyword = String((document.getElementById('osmu-dm-keyword') || {}).value || '').trim() || (_osmuMode === 'realestate' ? '매물번호' : '링크');
        const statusEl = document.getElementById('osmu-status-bar');
        const btnAi = document.getElementById('osmu-btn-ai');

        if (!title && !sourceText) {
            osmuToast('각색할 매물을 선택하거나 원문/상품 정보를 입력해 주세요.');
            return;
        }

        const postMeta = _osmuMode === 'realestate' ? _osmuSelectedPost : null;
        const statutory = postMeta ? extractStatutoryInfoFromPost(postMeta) : null;

        let result = null;
        if (useGemini) {
            if (btnAi) {
                btnAi.disabled = true;
                btnAi.innerHTML = '<span>⏳ Gemini AI 5채널 각색 중... (5~18초)</span>';
            }
            if (statusEl) {
                statusEl.className = 'text-[11px] font-extrabold text-indigo-700';
                statusEl.textContent = '🤖 Gemini AI가 네이버 블로그·스레드·릴스·카드뉴스·단문 5개 채널을 동시 작성 중입니다...';
            }
            try {
                const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};
                const resp = await fetch('/api/config?action=osmu-generate', {
                    method: 'POST',
                    headers: Object.assign({ 'Content-Type': 'application/json' }, authHeaders),
                    body: JSON.stringify({
                        action: 'osmu-generate',
                        mode: _osmuMode,
                        tone: _osmuTone,
                        title,
                        sourceText,
                        highlight,
                        painPoints,
                        dmKeyword,
                        propNo: statutory ? statutory.propNo : '',
                        listingUrl: statutory ? statutory.listingUrl : ''
                    })
                });
                const payload = await resp.json().catch(() => ({}));
                if (payload && payload.ok && payload.data) {
                    const d = payload.data;
                    // For real estate mode, guarantee statutory block & office footer are intact in blog body
                    let blogBody = String((d.blog && d.blog.body) || '');
                    if (_osmuMode === 'realestate' && statutory && statutory.statutoryLines.length > 0 && !blogBody.includes('제27260-2024-00085호')) {
                        blogBody += `\n\n━━ 매물번호 ${statutory.propNo} 상세 정보 (표시·광고 법정 의무사항) ━━\n${statutory.statutoryLines.join('\n')}\n\n${OFFICE_INFO_FOOTER}`;
                    }
                    const baseLabel = payload.modelLabel || payload.model || 'Gemini AI';
                    const displayLabel = payload.fallbackFrom
                        ? `${baseLabel} (${payload.fallbackFrom} ${payload.primaryAttempts || 3}회 시도 후 자동 전환)`
                        : baseLabel;
                    result = {
                        engine: 'gemini-ai',
                        modelLabel: displayLabel,
                        ms: payload.ms || 0,
                        mode: _osmuMode,
                        blog: {
                            titles: Array.isArray(d.blog && d.blog.titles) && d.blog.titles.length > 0 ? d.blog.titles : [title],
                            body: blogBody,
                            hashtags: Array.isArray(d.blog && d.blog.hashtags) ? d.blog.hashtags : []
                        },
                        threads: Array.isArray(d.threads) ? d.threads : [],
                        reels: d.reels || { hook: '', scenes: [], caption: '', hashtags: [] },
                        cardnews: Array.isArray(d.cardnews) ? d.cardnews : [],
                        shortPost: String(d.shortPost || '')
                    };
                    if (statusEl) {
                        statusEl.className = 'text-[11px] font-extrabold text-emerald-700';
                        statusEl.textContent = `✅ ${result.modelLabel} 5채널 AI 각색 완료 (${((result.ms || 0) / 1000).toFixed(1)}초)`;
                    }
                } else {
                    if (statusEl) {
                        statusEl.className = 'text-[11px] font-bold text-amber-700';
                        statusEl.textContent = `💡 ${payload.error || 'AI 연결 지연'} → 0원 즉시 로컬 엔진으로 안전하게 생성했습니다.`;
                    }
                }
            } catch (err) {
                if (statusEl) {
                    statusEl.className = 'text-[11px] font-bold text-amber-700';
                    statusEl.textContent = `💡 네트워크/서버 지연으로 0원 즉시 로컬 엔진으로 생성했습니다.`;
                }
            } finally {
                if (btnAi) {
                    btnAi.disabled = false;
                    btnAi.innerHTML = '<span>🤖 Gemini AI 고품질 각색</span>';
                }
            }
        }

        if (!result) {
            result = buildLocalOsmuResult({
                mode: _osmuMode,
                tone: _osmuTone,
                title,
                sourceText,
                highlight,
                painPoints,
                dmKeyword,
                postMeta,
                statutory
            });
            if (!useGemini && statusEl) {
                statusEl.className = 'text-[11px] font-extrabold text-emerald-700';
                statusEl.textContent = '⚡ 0원 즉시 로컬 엔진으로 5개 채널 생성 완료! (더 자연스러운 문체 변형은 [Gemini AI 고품질 각색]을 눌러보세요)';
            }
        }

        result.meta = {
            title,
            mode: _osmuMode,
            tone: _osmuTone,
            propNo: statutory ? statutory.propNo : '',
            postId: statutory ? statutory.postId : '',
            createdAt: Date.now()
        };

        _osmuLastResult = result;
        _osmuSelectedBlogTitleIdx = 0;
        saveOsmuHistoryItem(result);
        renderOsmuOutput();
        osmuToast('✨ 5개 채널(블로그·스레드·릴스·카드뉴스·단문) 각색이 완료되었습니다!');
    };

    window.osmuSwitchChannel = function (ch) {
        _osmuActiveChannel = ch;
        const map = {
            blog: 'text-[#028a3d]',
            threads: 'text-slate-900',
            reels: 'text-rose-600',
            cardnews: 'text-amber-700',
            short: 'text-orange-600'
        };
        Object.keys(map).forEach(k => {
            const btn = document.getElementById(`osmu-ch-btn-${k}`);
            if (!btn) return;
            btn.className = (k === ch)
                ? `py-2 px-1.5 rounded-lg bg-white ${map[k]} font-black text-xs shadow-xs cursor-pointer transition`
                : 'py-2 px-1.5 rounded-lg text-slate-600 hover:text-slate-900 font-bold text-xs cursor-pointer transition';
        });
        if (_osmuLastResult) renderOsmuOutput();
    };

    function renderOsmuOutput() {
        const panel = document.getElementById('osmu-output-panel');
        const toolbar = document.getElementById('osmu-output-toolbar');
        const badge = document.getElementById('osmu-engine-badge');
        const cnBtn = document.getElementById('osmu-cardnews-launch-btn');
        if (!panel || !_osmuLastResult) return;

        const r = _osmuLastResult;
        if (toolbar) toolbar.classList.remove('hidden');
        if (badge) {
            badge.innerHTML = r.engine === 'gemini-ai'
                ? `🤖 ${osmuEsc(r.modelLabel || 'Gemini AI')} 생성 완료`
                : `⚡ 0원 즉시 로컬 엔진 생성 완료`;
        }
        if (cnBtn) {
            if (r.meta && r.meta.postId) {
                cnBtn.href = `cardnews.html?id=${encodeURIComponent(r.meta.postId)}&no=${encodeURIComponent(r.meta.propNo || '')}`;
                cnBtn.classList.remove('hidden');
            } else {
                cnBtn.classList.add('hidden');
            }
        }

        if (_osmuActiveChannel === 'blog') {
            const titles = (r.blog && Array.isArray(r.blog.titles) && r.blog.titles.length > 0) ? r.blog.titles : ['제목 없음'];
            const activeTitle = titles[_osmuSelectedBlogTitleIdx] || titles[0];
            const tagsStr = ((r.blog && r.blog.hashtags) || []).join(' ');
            const fullBody = (r.blog && r.blog.body) || '';
            panel.innerHTML = `
                <div class="space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-xs font-black text-[#028a3d]">🟢 네이버 블로그 SEO 완성 원고</span>
                        <div class="flex flex-wrap gap-1.5">
                            <button type="button" onclick="window.osmuCopyBlogTitle()" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-bold cursor-pointer">제목 복사</button>
                            <button type="button" onclick="window.osmuCopyBlogFull()" class="px-3 py-1 rounded-lg bg-[#03c75a] hover:bg-[#02b350] text-white text-[11px] font-black cursor-pointer">📋 블로그 본문+태그 복사</button>
                            <a href="https://blog.naver.com/freemo_co_kr?Redirect=Write" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 text-[11px] font-extrabold">글쓰기 열기 ↗</a>
                        </div>
                    </div>
                    <div class="space-y-1.5">
                        <div class="text-[11px] font-extrabold text-slate-600">클릭률 추천 제목 3안 (선택하면 적용)</div>
                        <div class="space-y-1">
                            ${titles.map((t, idx) => `
                                <button type="button" onclick="window.osmuPickBlogTitle(${idx})" class="w-full text-left px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer transition ${idx === _osmuSelectedBlogTitleIdx ? 'bg-emerald-50 border-[#03c75a] text-emerald-950' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'}">
                                    <span class="font-black mr-1">${idx + 1}안.</span>${osmuEsc(t)}
                                </button>
                            `).join('')}
                        </div>
                    </div>
                    <div>
                        <div class="flex items-center justify-between mb-1">
                            <label class="text-[11px] font-extrabold text-slate-600">본문 (직접 수정 가능)</label>
                            <span id="osmu-blog-char-cnt" class="text-[11px] font-bold text-slate-500">${fullBody.length.toLocaleString()}자</span>
                        </div>
                        <textarea id="osmu-out-blog-body" rows="13" oninput="window.osmuSyncBlogEdit(this.value)" class="w-full rounded-xl border-slate-300 bg-white text-xs p-3 leading-relaxed font-medium">${osmuEsc(fullBody)}</textarea>
                    </div>
                    <div>
                        <label class="block text-[11px] font-extrabold text-slate-600 mb-1">추천 검색 해시태그</label>
                        <input type="text" id="osmu-out-blog-tags" value="${osmuEsc(tagsStr)}" oninput="window.osmuSyncBlogTags(this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2 text-[#003891]" />
                    </div>
                </div>
            `;
            return;
        }

        if (_osmuActiveChannel === 'threads') {
            const list = Array.isArray(r.threads) ? r.threads : [];
            panel.innerHTML = `
                <div class="space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-xs font-black text-slate-900">🧵 스레드(Threads) 연재 타래 (${list.length}포스트 · 포스트당 500자 제한)</span>
                        <div class="flex flex-wrap gap-1.5">
                            <button type="button" onclick="window.osmuCopyAllThreads()" class="px-3 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-900 text-[11px] font-black cursor-pointer">📋 타래 전체 복사</button>
                            <button type="button" id="osmu-threads-api-btn" onclick="window.osmuPublishThreadsChain()" class="px-3 py-1 rounded-lg bg-black hover:bg-slate-800 text-white text-[11px] font-black cursor-pointer">🚀 스레드 공식 API 연타 발행</button>
                            <a href="https://www.threads.net/" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-extrabold">스레드 열기 ↗</a>
                        </div>
                    </div>
                    <div class="space-y-2.5">
                        ${list.map((txt, i) => {
                            const len = String(txt || '').length;
                            const over = len > 500;
                            return `
                                <div class="bg-white rounded-xl border ${over ? 'border-rose-300' : 'border-slate-200'} p-3 space-y-1.5">
                                    <div class="flex items-center justify-between">
                                        <span class="text-xs font-black text-[#0B2545]">스레드 포스트 #${i + 1}</span>
                                        <div class="flex items-center gap-2">
                                            <span id="osmu-th-cnt-${i}" class="text-[11px] font-black ${over ? 'text-rose-600' : 'text-emerald-700'}">${len} / 500자</span>
                                            <button type="button" onclick="window.osmuCopySingleThread(${i})" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-extrabold cursor-pointer">복사</button>
                                        </div>
                                    </div>
                                    <textarea rows="4" oninput="window.osmuSyncThreadEdit(${i}, this.value)" class="w-full rounded-lg border-slate-200 bg-slate-50 focus:bg-white text-xs p-2.5 leading-relaxed">${osmuEsc(txt)}</textarea>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            `;
            return;
        }

        if (_osmuActiveChannel === 'reels') {
            const reels = r.reels || {};
            const scenes = Array.isArray(reels.scenes) ? reels.scenes : [];
            const cap = String(reels.caption || '');
            const tags = (Array.isArray(reels.hashtags) ? reels.hashtags : []).join(' ');
            panel.innerHTML = `
                <div class="space-y-3.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-xs font-black text-rose-700">🎬 인스타 릴스 · 유튜브 쇼츠 30초 대본 & 자동 DM 캡션</span>
                        <div class="flex flex-wrap gap-1.5">
                            <button type="button" onclick="window.osmuSendToReelsVideo()" class="px-3 py-1 rounded-lg bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white text-[11px] font-black cursor-pointer">🎬 9:16 영상·VoiceStudio 제작 →</button>
                            <button type="button" onclick="window.osmuCopyReelsScript()" class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black cursor-pointer">📋 촬영 대본 복사</button>
                            <button type="button" onclick="window.osmuCopyReelsCaption()" class="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-black cursor-pointer">📋 인스타 캡션 복사</button>
                        </div>
                    </div>
                    <div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-black text-rose-900">
                        ⚡ 0~3초 오프닝 훅: ${osmuEsc(reels.hook || '')}
                    </div>
                    <div class="space-y-2">
                        ${scenes.map(sc => `
                            <div class="bg-white rounded-xl border border-slate-200 p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                                <div class="sm:col-span-2">
                                    <span class="inline-block px-2 py-0.5 rounded bg-[#0B2545] text-white font-black text-[11px]">${osmuEsc(sc.time || '')}</span>
                                </div>
                                <div class="sm:col-span-10 space-y-1">
                                    <div class="text-slate-600"><strong class="text-slate-800">🎥 화면:</strong> ${osmuEsc(sc.visual || '')}</div>
                                    <div class="text-[#003891] font-extrabold"><strong>🔤 자막:</strong> ${osmuEsc(sc.caption || '')}</div>
                                    <div class="text-slate-800"><strong>🗣️ 대사:</strong> ${osmuEsc(sc.script || '')}</div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                    <div>
                        <label class="block text-[11px] font-extrabold text-slate-600 mb-1">인스타그램 릴스 캡션 (댓글 자동 DM 유도 포함 · 직접 수정 가능)</label>
                        <textarea id="osmu-out-reels-cap" rows="6" oninput="window.osmuSyncReelsCaption(this.value)" class="w-full rounded-xl border-slate-300 bg-white text-xs p-3 leading-relaxed">${osmuEsc(cap + (tags ? '\n\n' + tags : ''))}</textarea>
                    </div>
                </div>
            `;
            return;
        }

        if (_osmuActiveChannel === 'cardnews') {
            const slides = Array.isArray(r.cardnews) ? r.cardnews : [];
            const hasListing = Boolean(r.meta && r.meta.postId);
            panel.innerHTML = `
                <div class="space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-xs font-black text-amber-800">🎨 인스타 4:5 · 블로그 1:1 카드뉴스 8장 기획안</span>
                        <div class="flex flex-wrap gap-1.5">
                            <button type="button" onclick="window.osmuCopyCardnewsPlan()" class="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-black cursor-pointer">📋 8장 기획안 복사</button>
                            ${hasListing ? `<a href="cardnews.html?id=${encodeURIComponent(r.meta.postId)}&no=${encodeURIComponent(r.meta.propNo || '')}" target="_blank" rel="noopener noreferrer" class="px-3 py-1 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-[11px] font-black">🚀 Pretendard PNG 16장 바로 생성 ↗</a>` : ''}
                        </div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        ${slides.map((sl, idx) => `
                            <div class="bg-white rounded-xl border border-slate-200 p-3 space-y-1.5">
                                <div class="flex items-center justify-between">
                                    <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-black text-[10px]">${sl.page || idx + 1}P · ${osmuEsc(sl.role || '')}</span>
                                    <button type="button" onclick="window.osmuCopySlide(${idx})" class="text-[10px] font-bold text-[#003891] hover:underline cursor-pointer">복사</button>
                                </div>
                                <div class="text-xs font-black text-[#0B2545]">${osmuEsc(sl.headline || '')}</div>
                                <div class="text-[11px] text-slate-600 whitespace-pre-line leading-relaxed max-h-32 overflow-y-auto">${osmuEsc(sl.body || '')}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
            return;
        }

        // shortPost (Danggeun / Kakao / X multilingual)
        const shortTxt = String(r.shortPost || '');
        panel.innerHTML = `
            <div class="space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-black text-orange-700">${r.mode === 'realestate' ? '🥕 당근부동산 · 카톡 단톡방 즉시 홍보문' : '𝕏 (트위터) 다국어(한/영/일) · 단문 홍보'}</span>
                    <button type="button" onclick="window.osmuCopyShortPost()" class="px-3 py-1 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-black cursor-pointer">📋 단문 전체 복사</button>
                </div>
                <textarea id="osmu-out-short" rows="12" oninput="window.osmuSyncShortPost(this.value)" class="w-full rounded-xl border-slate-300 bg-white text-xs p-3 leading-relaxed">${osmuEsc(shortTxt)}</textarea>
                ${r.mode === 'realestate' ? `<div class="text-[11px] text-slate-500 bg-orange-50 border border-orange-200 rounded-lg p-2.5 font-bold">💡 당근부동산 비즈프로필·지역 카페·카카오톡 오픈채팅방에 그대로 붙여넣기 좋은 길이와 법정 표기로 구성했습니다.</div>` : `<div class="text-[11px] text-slate-500 bg-indigo-50 border border-indigo-200 rounded-lg p-2.5 font-bold">💡 영상 Part 3(다나카상·제시카 현지화) 방식처럼 한국어·영어·일본어 X(트위터) 교차 홍보 초안으로 바로 활용할 수 있습니다.</div>`}
            </div>
        `;
    }

    // Channel edit sync & copy helpers
    window.osmuPickBlogTitle = function (idx) {
        _osmuSelectedBlogTitleIdx = idx;
        renderOsmuOutput();
    };
    window.osmuSyncBlogEdit = function (val) {
        if (_osmuLastResult && _osmuLastResult.blog) _osmuLastResult.blog.body = val;
        const cnt = document.getElementById('osmu-blog-char-cnt');
        if (cnt) cnt.textContent = `${String(val || '').length.toLocaleString()}자`;
    };
    window.osmuSyncBlogTags = function (val) {
        if (_osmuLastResult && _osmuLastResult.blog) {
            _osmuLastResult.blog.hashtags = String(val || '').split(/\s+/).filter(Boolean);
        }
    };
    window.osmuCopyBlogTitle = function () {
        if (!_osmuLastResult || !_osmuLastResult.blog) return;
        const t = (_osmuLastResult.blog.titles || [])[_osmuSelectedBlogTitleIdx] || '';
        osmuCopy(t, '🟢 네이버 블로그 제목이 복사되었습니다!');
    };
    window.osmuCopyBlogFull = function () {
        if (!_osmuLastResult || !_osmuLastResult.blog) return;
        const t = (_osmuLastResult.blog.titles || [])[_osmuSelectedBlogTitleIdx] || '';
        const tags = (_osmuLastResult.blog.hashtags || []).join(' ');
        const full = `${t}\n\n${_osmuLastResult.blog.body || ''}${tags ? '\n\n' + tags : ''}`;
        osmuCopy(full, '🟢 네이버 블로그 제목+본문+해시태그 전체가 복사되었습니다!');
    };

    window.osmuSyncThreadEdit = function (idx, val) {
        if (_osmuLastResult && Array.isArray(_osmuLastResult.threads)) {
            _osmuLastResult.threads[idx] = val;
        }
        const cnt = document.getElementById(`osmu-th-cnt-${idx}`);
        if (cnt) {
            const len = String(val || '').length;
            cnt.textContent = `${len} / 500자`;
            cnt.className = `text-[11px] font-black ${len > 500 ? 'text-rose-600' : 'text-emerald-700'}`;
        }
    };
    window.osmuCopySingleThread = function (idx) {
        const txt = _osmuLastResult && _osmuLastResult.threads && _osmuLastResult.threads[idx];
        osmuCopy(txt, `🧵 스레드 포스트 #${idx + 1}이 복사되었습니다!`);
    };
    window.osmuCopyAllThreads = function () {
        const list = (_osmuLastResult && _osmuLastResult.threads) || [];
        osmuCopy(list.join('\n\n---\n\n'), '🧵 스레드 전체 타래가 복사되었습니다!');
    };
    window.osmuPublishThreadsChain = async function () {
        const posts = ((_osmuLastResult && _osmuLastResult.threads) || []).map(t => String(t || '').trim()).filter(Boolean);
        if (posts.length === 0) return osmuToast('발행할 스레드 타래가 없습니다.');
        const overIdx = posts.findIndex(p => p.length > 500);
        if (overIdx >= 0) {
            return osmuToast(`스레드 포스트 #${overIdx + 1}이 500자를 초과했습니다(${posts[overIdx].length}자). 500자 이내로 줄인 뒤 발행해 주세요.`);
        }
        if (!confirm(`스레드 ${posts.length}연속 타래를 Meta 공식 API로 지금 바로 발행할까요?`)) return;

        const btn = document.getElementById('osmu-threads-api-btn');
        const orig = btn ? btn.innerHTML : '';
        if (btn) { btn.disabled = true; btn.innerHTML = '⏳ 스레드 발행 중...'; }
        try {
            let manual = {};
            try { manual = JSON.parse(localStorage.getItem('choi_cs_threads_creds_v1') || '{}') || {}; } catch (_) {}
            const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};
            const res = await fetch('/api/config?action=threads-publish', {
                method: 'POST',
                headers: Object.assign({ 'Content-Type': 'application/json' }, authHeaders),
                body: JSON.stringify({
                    action: 'threads-publish',
                    subAction: 'publish-chain',
                    posts,
                    userId: manual.userId || undefined,
                    accessToken: manual.accessToken || undefined
                })
            });
            const data = await res.json().catch(() => ({}));
            if (data.ok) {
                osmuToast(`🎉 ${data.message || '스레드 타래 공식 API 발행 완료!'}`);
            } else {
                osmuToast(data.error || '스레드 API 발행에 실패했습니다.');
                if (data.needsThreadsConfig && typeof window.showAdminTab === 'function') {
                    if (confirm('스레드 공식 API 토큰이 아직 연결되지 않았습니다.\n[콘텐츠·투잡 → 🧵 스레드·아침7시] 설정 화면으로 이동할까요?')) {
                        window.showAdminTab('content');
                        setTimeout(() => { if (typeof window.csSwitchSubTab === 'function') window.csSwitchSubTab('automation'); }, 120);
                    }
                }
            }
        } catch (_) {
            osmuToast('스레드 발행 요청 중 네트워크 오류가 발생했습니다.');
        } finally {
            if (btn) { btn.disabled = false; btn.innerHTML = orig; }
        }
    };

    window.osmuSyncReelsCaption = function (val) {
        if (_osmuLastResult && _osmuLastResult.reels) {
            _osmuLastResult.reels.caption = val;
            _osmuLastResult.reels.hashtags = [];
        }
    };
    window.osmuCopyReelsScript = function () {
        const reels = (_osmuLastResult && _osmuLastResult.reels) || {};
        const lines = [`[릴스/쇼츠 30초 대본]`, `훅: ${reels.hook || ''}`, ''];
        (reels.scenes || []).forEach(sc => {
            lines.push(`[${sc.time}]`);
            lines.push(`- 화면: ${sc.visual}`);
            lines.push(`- 자막: ${sc.caption}`);
            lines.push(`- 대사: ${sc.script}`);
            lines.push('');
        });
        osmuCopy(lines.join('\n'), '🎬 릴스·쇼츠 30초 촬영 대본이 복사되었습니다!');
    };
    window.osmuCopyReelsCaption = function () {
        const el = document.getElementById('osmu-out-reels-cap');
        const txt = el ? el.value : ((_osmuLastResult && _osmuLastResult.reels && _osmuLastResult.reels.caption) || '');
        osmuCopy(txt, '🎬 인스타그램 릴스 캡션(자동 DM 유도 포함)이 복사되었습니다!');
    };
    window.osmuSendToReelsVideo = function () {
        if (!_osmuLastResult || !_osmuLastResult.reels) {
            return osmuToast('먼저 5채널 생성을 실행해 주세요.');
        }
        if (typeof window.openReelsStudioFromOsmu !== 'function') {
            return osmuToast('릴스 영상 스튜디오 모듈을 불러오는 중입니다.');
        }
        window.openReelsStudioFromOsmu({
            mode: _osmuLastResult.mode || _osmuMode,
            title: (_osmuLastResult.meta && _osmuLastResult.meta.title) || '',
            postId: (_osmuLastResult.meta && _osmuLastResult.meta.postId) || '',
            propNo: (_osmuLastResult.meta && _osmuLastResult.meta.propNo) || '',
            hook: _osmuLastResult.reels.hook || '',
            scenes: _osmuLastResult.reels.scenes || []
        });
    };

    window.osmuCopySlide = function (idx) {
        const sl = _osmuLastResult && _osmuLastResult.cardnews && _osmuLastResult.cardnews[idx];
        if (!sl) return;
        osmuCopy(`[${sl.page || idx + 1}P - ${sl.role}]\n${sl.headline}\n${sl.body}`, `🎨 카드뉴스 ${idx + 1}페이지 카피가 복사되었습니다!`);
    };
    window.osmuCopyCardnewsPlan = function () {
        const slides = (_osmuLastResult && _osmuLastResult.cardnews) || [];
        const txt = slides.map((sl, i) => `[${sl.page || i + 1}P · ${sl.role}]\n제목: ${sl.headline}\n내용:\n${sl.body}`).join('\n\n');
        osmuCopy(txt, '🎨 카드뉴스 8장 기획안 전체가 복사되었습니다!');
    };

    window.osmuSyncShortPost = function (val) {
        if (_osmuLastResult) _osmuLastResult.shortPost = val;
    };
    window.osmuCopyShortPost = function () {
        osmuCopy((_osmuLastResult && _osmuLastResult.shortPost) || '', '📋 단문 홍보 원고가 복사되었습니다!');
    };

    window.osmuCopyAllChannels = function () {
        if (!_osmuLastResult) return;
        const r = _osmuLastResult;
        const blogTitle = ((r.blog && r.blog.titles) || [])[_osmuSelectedBlogTitleIdx] || '';
        const reelsScenes = ((r.reels && r.reels.scenes) || [])
            .map(s => `[${s.time}] 화면: ${s.visual} / 자막: ${s.caption} / 대사: ${s.script}`)
            .join('\n');
        const cnText = (r.cardnews || [])
            .map((sl, i) => `${sl.page || i + 1}P(${sl.role}): ${sl.headline} — ${String(sl.body || '').replace(/\n/g, ' / ')}`)
            .join('\n');

        const bundle = [
            `================ [1. 네이버 블로그] ================`,
            `제목: ${blogTitle}`,
            '',
            (r.blog && r.blog.body) || '',
            '',
            ((r.blog && r.blog.hashtags) || []).join(' '),
            '',
            `================ [2. 스레드 타래] ================`,
            (r.threads || []).join('\n\n---\n\n'),
            '',
            `================ [3. 인스타 릴스·쇼츠] ================`,
            `오프닝 훅: ${(r.reels && r.reels.hook) || ''}`,
            reelsScenes,
            '',
            `[릴스 캡션]`,
            (r.reels && r.reels.caption) || '',
            '',
            `================ [4. 카드뉴스 8장 기획안] ================`,
            cnText,
            '',
            `================ [5. 당근 · 카톡 · X 단문] ================`,
            r.shortPost || ''
        ].join('\n');

        osmuCopy(bundle, '🚀 5개 채널(블로그·스레드·릴스·카드뉴스·단문) 전체 패키지가 복사되었습니다!');
    };

    window.osmuSaveToMemoWarehouse = async function () {
        if (!_osmuLastResult) return;
        const r = _osmuLastResult;
        const title = `✨ [OSMU 5채널] ${(r.meta && r.meta.propNo ? '#' + r.meta.propNo + ' ' : '')}${osmuTrimWords((r.meta && r.meta.title) || '콘텐츠', 32)}`;
        const blogTitle = ((r.blog && r.blog.titles) || [])[_osmuSelectedBlogTitleIdx] || '';
        const plain = [
            `[네이버 블로그 제목] ${blogTitle}`,
            '',
            `[스레드 1번 훅]`,
            (r.threads && r.threads[0]) || '',
            '',
            `[릴스 캡션]`,
            (r.reels && r.reels.caption) || '',
            '',
            `[당근·단문]`,
            r.shortPost || ''
        ].join('\n');

        if (typeof window.saveCustomMemoToWarehouse === 'function') {
            await window.saveCustomMemoToWarehouse(title, plain, '마케팅/홍보');
            osmuToast('🗂️ OSMU 5채널 요약본이 [메모창고]에 저장되었습니다!');
        } else {
            osmuCopy(plain, '메모창고 연결 대신 핵심 요약본을 클립보드에 복사했습니다!');
        }
    };

    // History persistence
    function loadOsmuHistory() {
        try {
            const raw = localStorage.getItem(OSMU_HISTORY_KEY);
            const arr = raw ? JSON.parse(raw) : [];
            return Array.isArray(arr) ? arr : [];
        } catch (_) {
            return [];
        }
    }

    function saveOsmuHistoryItem(resObj) {
        const list = loadOsmuHistory();
        const entry = {
            id: 'osmu_' + Date.now(),
            title: (resObj.meta && resObj.meta.title) || '제목 없음',
            mode: resObj.mode || 'realestate',
            propNo: (resObj.meta && resObj.meta.propNo) || '',
            engine: resObj.engine || 'local-instant',
            createdAt: Date.now(),
            result: resObj
        };
        list.unshift(entry);
        try {
            localStorage.setItem(OSMU_HISTORY_KEY, JSON.stringify(list.slice(0, 15)));
        } catch (_) {}
        refreshOsmuHistoryBadge();
    }

    function refreshOsmuHistoryBadge() {
        const list = loadOsmuHistory();
        const cntEl = document.getElementById('osmu-history-count');
        if (cntEl) cntEl.textContent = String(list.length);
        const box = document.getElementById('osmu-history-list');
        if (!box) return;
        if (list.length === 0) {
            box.innerHTML = `<div class="col-span-full text-xs text-slate-400 py-2">저장된 OSMU 생성 이력이 아직 없습니다.</div>`;
            return;
        }
        box.innerHTML = list.map((it, idx) => {
            const dt = new Date(it.createdAt);
            const timeLabel = `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
            const modeTag = it.mode === 'realestate' ? '🏢 매물' : it.mode === 'commerce' ? '🛒 공구' : '✍️ 원문';
            return `
                <button type="button" onclick="window.osmuRestoreHistory(${idx})" class="text-left bg-white hover:bg-blue-50 border border-slate-200 rounded-lg p-2.5 cursor-pointer transition space-y-1">
                    <div class="flex items-center justify-between text-[10px] font-bold text-slate-500">
                        <span>${modeTag}${it.propNo ? ' #' + osmuEsc(it.propNo) : ''}</span>
                        <span>${timeLabel}</span>
                    </div>
                    <div class="text-xs font-extrabold text-slate-800 truncate">${osmuEsc(it.title)}</div>
                </button>
            `;
        }).join('');
    }

    window.osmuToggleHistoryDrawer = function () {
        const dr = document.getElementById('osmu-history-drawer');
        if (!dr) return;
        dr.classList.toggle('hidden');
        refreshOsmuHistoryBadge();
    };

    window.osmuRestoreHistory = function (idx) {
        const list = loadOsmuHistory();
        const item = list[idx];
        if (!item || !item.result) return;
        _osmuLastResult = item.result;
        _osmuSelectedBlogTitleIdx = 0;
        renderOsmuOutput();
        const dr = document.getElementById('osmu-history-drawer');
        if (dr) dr.classList.add('hidden');
        osmuToast(`🗂️ "${osmuTrimWords(item.title, 24, true)}" 이력을 불러왔습니다.`);
    };

    window.osmuClearHistory = function () {
        if (!confirm('저장된 OSMU 최근 이력을 모두 비울까요?')) return;
        localStorage.removeItem(OSMU_HISTORY_KEY);
        refreshOsmuHistoryBadge();
    };

    function applyResearchTopicIntoOsmuForm(topicPayload) {
        const targetMode = topicPayload.mode || 'free';
        window.osmuSetMode(targetMode, true);
        const titleEl = document.getElementById('osmu-title-input');
        const srcEl = document.getElementById('osmu-source-input');
        const hiEl = document.getElementById('osmu-highlight-input');
        const painEl = document.getElementById('osmu-pain-input');
        const dmEl = document.getElementById('osmu-dm-keyword');
        if (titleEl) titleEl.value = topicPayload.title || '';
        if (srcEl) srcEl.value = topicPayload.brief || '';
        if (hiEl) hiEl.value = topicPayload.hook || '';
        if (painEl) painEl.value = topicPayload.painPoints || '';
        if (dmEl) dmEl.value = targetMode === 'commerce' ? '링크' : '상담';
        window.osmuGenerate(false);
        osmuToast('🚀 리서치 주제를 OSMU 5채널 각색기로 바로 전달해 초안을 생성했습니다!');
    }

    // Direct 1-click entry from Admin Post Table / Mobile Cards
    window.openPropertyInOsmuStudio = async function (postId) {
        _osmuPendingPostId = String(postId);
        _osmuPendingMode = 'realestate';
        _osmuPendingTopic = null;

        if (typeof window.showAdminTab === 'function') {
            window.showAdminTab('suite');
        }
        if (typeof window.switchBrokerSuiteSubTab === 'function') {
            window.switchBrokerSuiteSubTab('osmu');
        }
        if (_osmuMounted) {
            await ensureOsmuPostsLoaded();
            const targetPid = _osmuPendingPostId;
            _osmuPendingPostId = null;
            _osmuPendingMode = null;
            window.osmuSetMode('realestate', true);
            const found = _osmuAllPosts.find(m => String(m.id) === String(targetPid));
            if (found) {
                selectPostIntoOsmuForm(found);
                window.osmuGenerate(false);
            }
        }
    };

    // Handoff from Trend / 1-Star Review Research -> OSMU Studio
    window.sendResearchTopicToOsmu = function (topicPayload) {
        if (!topicPayload) return;
        _osmuPendingTopic = topicPayload;
        _osmuPendingPostId = null;
        if (typeof window.switchBrokerSuiteSubTab === 'function') {
            window.switchBrokerSuiteSubTab('osmu');
        }
        if (_osmuMounted) {
            const tp = _osmuPendingTopic;
            _osmuPendingTopic = null;
            applyResearchTopicIntoOsmuForm(tp);
        }
    };

    // =========================================================================
    // PART 3: TREND & 1-STAR REVIEW PAIN-POINT RESEARCH TOOL
    // =========================================================================
    async function mountTrendResearchTool(containerId) {
        const root = document.getElementById(containerId);
        if (!root) return;
        await ensureOsmuPostsLoaded();

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-5">
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div>
                        <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-black mb-1">
                            <span>📈 리서치 → OSMU 파이프라인</span>
                            <span>·</span>
                            <span>상권 DB 교차 분석 & 1점 리뷰 발굴</span>
                        </div>
                        <h3 class="font-black text-base sm:text-lg text-[#0B2545] dark:text-white">
                            상권·임차인 수요 트렌드 & 별점 1점 리뷰 페인포인트 분석기
                        </h3>
                        <p class="text-xs text-slate-500 mt-0.5">
                            최가네 보유 매물 DB의 실시간 시세·무권리 통계를 교차 분석하거나, 네이버쇼핑·쿠팡·플레이스의 1점 불만 리뷰를 분석해 바로 팔리는 OSMU 주제를 뽑아냅니다.
                        </p>
                    </div>
                </div>

                <!-- Research Sub-mode Tabs -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button type="button" id="tr-mode-btn-market" onclick="window.trSetMode('market')" class="p-3 rounded-xl border-2 border-[#0B2545] bg-[#0B2545] text-white text-left cursor-pointer transition">
                        <div class="font-black text-xs sm:text-sm">🏢 대구·경산 상권/임차인 수요 리서치</div>
                        <div class="text-[11px] opacity-85 mt-0.5">보유 매물 DB 실시간 시세 통계 + 외부 트렌드 런처 + AI 주제 5선</div>
                    </button>
                    <button type="button" id="tr-mode-btn-reviews" onclick="window.trSetMode('reviews')" class="p-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left cursor-pointer transition">
                        <div class="font-black text-xs sm:text-sm">🛒 별점 1점 리뷰 페인포인트 발굴기 (공구·소싱·상권)</div>
                        <div class="text-[11px] text-slate-500 mt-0.5">네이버쇼핑·쿠팡·아마존·플레이스 1점 리뷰 붙여넣기 → 돈 되는 결핍 추출</div>
                    </button>
                </div>

                <!-- Mode A: Real Estate Market Research Controls -->
                <div id="tr-pane-market" class="space-y-4">
                    <div class="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                        <div class="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                            <div>
                                <label class="block text-[11px] font-extrabold text-slate-700 mb-1">지역 (구·군)</label>
                                <select id="tr-region-select" onchange="window.trRunLocalMarketStats()" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2.5">
                                    <option value="전체">대구·경산 전체</option>
                                    <option value="수성구" selected>수성구 (범어·두산·만촌·황금)</option>
                                    <option value="동구">동구 (동대구역·신천·율하)</option>
                                    <option value="중구">중구 (동성로·반월당·대봉)</option>
                                    <option value="달서구">달서구 (죽전·성서·월배·상인)</option>
                                    <option value="북구">북구 (칠곡·침산·복현)</option>
                                    <option value="남구">남구 (대명·봉덕)</option>
                                    <option value="서구">서구 (내당·평리·비산)</option>
                                    <option value="달성군">달성군 (다사·테크노폴리스)</option>
                                    <option value="경산시">경산시 (영남대·정평·옥산)</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-[11px] font-extrabold text-slate-700 mb-1">업종 / 매물 유형</label>
                                <select id="tr-biz-select" onchange="window.trRunLocalMarketStats()" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2.5">
                                    <option value="사무실">사무실·법인 오피스</option>
                                    <option value="상가">1층·근린 상가 (식당·카페·판매)</option>
                                    <option value="병의원">병의원·클리닉·약국</option>
                                    <option value="학원">학원·교습소·스터디카페</option>
                                    <option value="매매">상가건물·상가주택·꼬마빌딩 매매</option>
                                    <option value="무권리">무권리 실속 매물</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-[11px] font-extrabold text-slate-700 mb-1">세부 동네·키워드 (선택)</label>
                                <input type="text" id="tr-keyword-input" oninput="window.trRunLocalMarketStats()" placeholder="예: 범어동, 황금역, 50평..." class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2.5" />
                            </div>
                            <div class="flex items-end gap-1.5">
                                <button type="button" onclick="window.trRunAnalysis(false)" class="flex-1 py-2.5 px-2.5 rounded-lg bg-[#0B2545] hover:bg-[#003891] text-white font-black text-xs cursor-pointer">⚡ 즉시 분석</button>
                                <button type="button" id="tr-btn-ai-market" onclick="window.trRunAnalysis(true)" class="flex-1 py-2.5 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs cursor-pointer">🤖 AI 심층</button>
                            </div>
                        </div>

                        <!-- External 1-click Trend Launchers -->
                        <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/80 text-[11px]">
                            <span class="font-black text-slate-600">🌐 원클릭 외부 트렌드 바로 열기:</span>
                            <button type="button" onclick="window.trOpenExternal('datalab')" class="px-2.5 py-1 rounded-full bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-50 font-extrabold cursor-pointer">네이버 데이터랩 ↗</button>
                            <button type="button" onclick="window.trOpenExternal('gtrends')" class="px-2.5 py-1 rounded-full bg-white border border-blue-300 text-blue-800 hover:bg-blue-50 font-extrabold cursor-pointer">구글 트렌드 ↗</button>
                            <button type="button" onclick="window.trOpenExternal('youtube')" class="px-2.5 py-1 rounded-full bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 font-extrabold cursor-pointer">유튜브 인기검색 ↗</button>
                            <button type="button" onclick="window.trOpenExternal('nblog')" class="px-2.5 py-1 rounded-full bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-extrabold cursor-pointer">네이버 블로그 상위글 ↗</button>
                        </div>
                    </div>

                    <!-- Live DB KPI Summary -->
                    <div id="tr-db-stats-box" class="space-y-3"></div>
                </div>

                <!-- Mode B: 1-Star Reviews Pain-Point Miner -->
                <div id="tr-pane-reviews" class="hidden space-y-3.5">
                    <div class="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div class="text-xs font-black text-[#0B2545]">🛒 네이버쇼핑 · 쿠팡 · 아마존 · 네이버플레이스 별점 1~2점 리뷰 붙여넣기</div>
                            <div class="flex flex-wrap gap-1.5">
                                <button type="button" onclick="window.trLoadReviewSample('commerce')" class="px-2.5 py-1 rounded-full bg-white border border-indigo-200 hover:bg-indigo-50 text-indigo-700 text-[11px] font-bold cursor-pointer">📦 겨울 방한템 1점 리뷰 예시</button>
                                <button type="button" onclick="window.trLoadReviewSample('realestate')" class="px-2.5 py-1 rounded-full bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-700 text-[11px] font-bold cursor-pointer">🏢 상가 임차인 상담 불만 예시</button>
                            </div>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input type="text" id="tr-review-topic" placeholder="분석 상품/업종명 (예: 여성 겨울 기모 레깅스, 수성구 공유오피스)" class="rounded-lg border-slate-300 bg-white text-xs font-bold p-2.5" />
                            <input type="text" id="tr-review-source" placeholder="수집 출처 (예: 네이버쇼핑 TOP5 1점 리뷰, 쿠팡, 아마존)" class="rounded-lg border-slate-300 bg-white text-xs p-2.5" />
                        </div>
                        <textarea id="tr-review-raw" rows="6" placeholder="별점 1점·2점 리뷰들을 줄바꿈해서 그대로 복사·붙여넣기 하세요. (10~30개 정도 넣으면 패턴이 가장 선명합니다)" class="w-full rounded-xl border-slate-300 bg-white text-xs p-3 leading-relaxed"></textarea>
                        <div class="flex flex-wrap gap-2">
                            <button type="button" onclick="window.trRunAnalysis(false)" class="px-4 py-2.5 rounded-xl bg-[#0B2545] hover:bg-[#003891] text-white font-black text-xs cursor-pointer">⚡ 0원 즉시 불만 클러스터 분석</button>
                            <button type="button" id="tr-btn-ai-reviews" onclick="window.trRunAnalysis(true)" class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-black text-xs cursor-pointer">🤖 Gemini AI 1점 리뷰 심층 발굴</button>
                        </div>
                    </div>
                </div>

                <!-- Research Result Output -->
                <div id="tr-status-bar" class="text-xs font-bold text-slate-500 empty:hidden"></div>
                <div id="tr-results-area" class="space-y-4"></div>
            </div>
        `;

        _researchMounted = true;
        const initResearchMode = _researchPendingMode || _researchMode;
        _researchPendingMode = null;
        window.trSetMode(initResearchMode);
        window.trRunLocalMarketStats();
    }
    window.mountTrendResearchTool = mountTrendResearchTool;

    window.trSetMode = function (mode) {
        _researchMode = mode;
        if (!_researchMounted) {
            _researchPendingMode = mode;
            return;
        }
        ['market', 'reviews'].forEach(m => {
            const btn = document.getElementById(`tr-mode-btn-${m}`);
            const pane = document.getElementById(`tr-pane-${m}`);
            if (btn) {
                if (m === mode) {
                    btn.className = 'p-3 rounded-xl border-2 border-[#0B2545] bg-[#0B2545] text-white text-left cursor-pointer transition shadow-xs';
                    const sub = btn.querySelector('div:last-child');
                    if (sub) sub.className = 'text-[11px] opacity-85 mt-0.5';
                } else {
                    btn.className = 'p-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left cursor-pointer transition';
                    const sub = btn.querySelector('div:last-child');
                    if (sub) sub.className = 'text-[11px] text-slate-500 mt-0.5';
                }
            }
            if (pane) pane.classList.toggle('hidden', m !== mode);
        });
    };

    function getFilteredMarketStats() {
        const region = (document.getElementById('tr-region-select') || {}).value || '수성구';
        const biz = (document.getElementById('tr-biz-select') || {}).value || '사무실';
        const kw = String((document.getElementById('tr-keyword-input') || {}).value || '').trim().toLowerCase();

        const matched = _osmuAllPosts.filter(m => {
            const text = `${m.title || ''} ${m.address || ''} ${m.usage || ''} ${m.combined || ''}`.toLowerCase();
            if (region !== '전체' && !text.includes(region.toLowerCase())) return false;
            if (kw && !text.includes(kw)) return false;
            if (biz === '매매') return Boolean(m.isSale);
            if (biz === '무권리') return Boolean(m.isNoPremium);
            if (biz === '병의원') return /병의원|의원|병원|치과|한의원|약국|클리닉/.test(text);
            if (biz === '학원') return /학원|교습소|스터디|교육/.test(text);
            if (biz === '상가') return !m.isSale && (/1층|상가|식당|카페|근린/.test(text));
            if (biz === '사무실') return !m.isSale && (/사무실|오피스|사옥|업무/.test(text));
            return true;
        });

        const rentItems = matched.filter(m => !m.isSale && m.rent > 0);
        const saleItems = matched.filter(m => m.isSale && m.salePrice > 0);
        const areaItems = matched.filter(m => m.primaryPyeong > 0);
        const rentPerPyeongItems = matched.filter(m => !m.isSale && m.rent > 0 && m.primaryPyeong > 0);

        const avg = (arr, fn) => arr.length ? Math.round((arr.reduce((s, x) => s + fn(x), 0) / arr.length) * 10) / 10 : 0;

        const avgDeposit = avg(rentItems, m => m.deposit || 0);
        const avgRent = avg(rentItems, m => m.rent || 0);
        const avgSale = avg(saleItems, m => m.salePrice || 0);
        const avgPyeong = avg(areaItems, m => m.primaryPyeong || 0);
        const avgRentPerPyeong = avg(rentPerPyeongItems, m => m.rent / m.primaryPyeong);
        const noPremCnt = matched.filter(m => m.isNoPremium).length;
        const noPremPct = matched.length ? Math.round((noPremCnt / matched.length) * 100) : 0;

        return {
            region,
            biz,
            kw,
            matched,
            avgDeposit,
            avgRent,
            avgSale,
            avgPyeong,
            avgRentPerPyeong,
            noPremCnt,
            noPremPct
        };
    }

    window.trRunLocalMarketStats = function () {
        const box = document.getElementById('tr-db-stats-box');
        if (!box) return;
        const st = getFilteredMarketStats();
        const isSale = st.biz === '매매';

        const topPosts = st.matched
            .filter(m => !m.isPrivate)
            .sort((a, b) => Number(b.propNo || 0) - Number(a.propNo || 0))
            .slice(0, 4);

        box.innerHTML = `
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div class="bg-blue-50/70 border border-blue-200 rounded-xl p-3">
                    <div class="text-[11px] font-bold text-slate-500">보유 매물 수</div>
                    <div class="text-lg font-black text-[#0B2545] mt-0.5">${st.matched.length}건</div>
                </div>
                <div class="bg-white border border-slate-200 rounded-xl p-3">
                    <div class="text-[11px] font-bold text-slate-500">${isSale ? '평균 매매가' : '평균 보증금'}</div>
                    <div class="text-base font-black text-[#003891] mt-0.5">${isSale ? osmuFormatManwon(st.avgSale) : osmuFormatManwon(st.avgDeposit)}</div>
                </div>
                <div class="bg-white border border-slate-200 rounded-xl p-3">
                    <div class="text-[11px] font-bold text-slate-500">${isSale ? '평균 연/전용면적' : '평균 월세'}</div>
                    <div class="text-base font-black text-emerald-700 mt-0.5">${isSale ? (st.avgPyeong ? st.avgPyeong + '평' : '-') : osmuFormatManwon(st.avgRent)}</div>
                </div>
                <div class="bg-white border border-slate-200 rounded-xl p-3">
                    <div class="text-[11px] font-bold text-slate-500">평당 평균 월세</div>
                    <div class="text-base font-black text-indigo-700 mt-0.5">${st.avgRentPerPyeong ? st.avgRentPerPyeong + '만원/평' : (st.avgPyeong ? '평균 ' + st.avgPyeong + '평' : '-')}</div>
                </div>
                <div class="bg-white border border-slate-200 rounded-xl p-3 col-span-2 sm:col-span-1">
                    <div class="text-[11px] font-bold text-slate-500">무권리 비율</div>
                    <div class="text-base font-black text-amber-700 mt-0.5">${st.noPremPct}% <span class="text-[11px] font-bold text-slate-400">(${st.noPremCnt}건)</span></div>
                </div>
            </div>
            ${topPosts.length > 0 ? `
                <div class="bg-slate-50 rounded-xl border border-slate-200 p-3 space-y-2">
                    <div class="text-xs font-black text-slate-700">📌 해당 상권 대표 공개 매물 (클릭 시 바로 OSMU 5채널 각색)</div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        ${topPosts.map(m => `
                            <div class="bg-white rounded-lg border border-slate-200 p-2.5 flex items-center justify-between gap-2">
                                <div class="min-w-0">
                                    <div class="text-xs font-extrabold text-slate-900 truncate">#${osmuEsc(m.propNo)} ${osmuEsc(m.title)}</div>
                                    <div class="text-[11px] text-slate-500 truncate">${osmuEsc(m.address || '')} · ${m.primaryPyeong ? m.primaryPyeong + '평' : ''} · ${m.isSale ? osmuFormatManwon(m.salePrice) : osmuFormatManwon(m.deposit) + '/' + osmuFormatManwon(m.rent)}</div>
                                </div>
                                <button type="button" onclick="window.openPropertyInOsmuStudio('${osmuEsc(m.id)}')" class="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-black shrink-0 cursor-pointer">✨ OSMU</button>
                            </div>
                        `).join('')}
                    </div>
                </div>
            ` : ''}
        `;
    };

    window.trOpenExternal = function (site) {
        const region = (document.getElementById('tr-region-select') || {}).value || '대구 수성구';
        const biz = (document.getElementById('tr-biz-select') || {}).value || '사무실';
        const kw = String((document.getElementById('tr-keyword-input') || {}).value || '').trim();
        const q = `${region === '전체' ? '대구' : '대구 ' + region} ${kw} ${biz} ${biz === '매매' ? '' : '임대'}`.replace(/\s+/g, ' ').trim();
        const enc = encodeURIComponent(q);
        const urls = {
            datalab: 'https://datalab.naver.com/keyword/trendSearch.naver',
            gtrends: `https://trends.google.co.kr/trends/explore?geo=KR&q=${enc}`,
            youtube: `https://www.youtube.com/results?search_query=${enc}&sp=CAM%253D`,
            nblog: `https://search.naver.com/search.naver?where=blog&query=${enc}`
        };
        if (site === 'datalab') {
            osmuCopy(q, `검색어 "${q}" 복사 완료! 네이버 데이터랩에 바로 붙여넣기 하세요.`);
        }
        window.open(urls[site] || urls.nblog, '_blank', 'noopener,noreferrer');
    };

    window.trLoadReviewSample = function (type) {
        const topicEl = document.getElementById('tr-review-topic');
        const srcEl = document.getElementById('tr-review-source');
        const rawEl = document.getElementById('tr-review-raw');
        if (type === 'commerce') {
            if (topicEl) topicEl.value = '여성 겨울 기모 레깅스·방한 목폴라';
            if (srcEl) srcEl.value = '네이버쇼핑 베스트 TOP 5 별점 1점 리뷰 모음';
            if (rawEl) rawEl.value = [
                '한 번 빨았는데 보풀이 엄청 일어나서 밖에서 못 입겠어요. 돈 아깝습니다.',
                '기모라고 해서 샀는데 정전기가 너무 심해서 코트 벗을 때마다 따갑고 머리가 다 달라붙어요.',
                '허리 밴드가 자꾸 말려 내려가서 사무실 앉아있을 때 배가 너무 불편합니다.',
                '사진보다 기장이 너무 짧아서 발목이 다 드러나고 춥습니다. 키 165 이상 비추.',
                '배송이 일주일이나 걸렸는데 실밥 마감도 엉망이고 냄새가 심해서 반품하려니 배송비 6천원 달래요.',
                '두껍기만 하고 신축성이 없어서 무릎이 하루 만에 다 튀어나왔습니다.'
            ].join('\n');
        } else {
            if (topicEl) topicEl.value = '대구 수성구 상가·사무실 임차 상담 불만';
            if (srcEl) srcEl.value = '실제 임차인 상담·네이버 플레이스·커뮤니티 불만 사례';
            if (rawEl) rawEl.value = [
                '역세권이라고 해서 가봤는데 기계식 주차장이라 SUV 차량이 아예 안 들어가고 손님 주차가 유료라 포기했습니다.',
                '광고에는 월세만 싸게 적어놓고 막상 현장 가니 공용관리비가 50만원 넘게 나와서 예산이 완전히 어긋났어요.',
                '근린생활시설이라 계약하려다 관리실 확인해보니 관리규약상 동종 업종 제한이 있어서 하마터면 계약금 날릴 뻔했습니다.',
                '기존 인테리어가 낡아서 철거비랑 원상복구 비용이 보증금만큼 든다고 해서 부담이 너무 큽니다.',
                '사진이랑 실제 채광·냄새가 너무 다르고 층고가 낮아서 답답했습니다.'
            ].join('\n');
        }
        osmuToast('샘플 1점 리뷰가 입력되었습니다! [즉시 분석] 또는 [Gemini AI 심층 발굴]을 눌러보세요.');
    };

    function buildLocalMarketResearch(st) {
        const loc = st.region === '전체' ? '대구·경산 전역' : `대구 ${st.region}`;
        const priceNote = st.biz === '매매'
            ? `평균 매매가 ${osmuFormatManwon(st.avgSale)}, 평균 면적 ${st.avgPyeong || '-'}평`
            : `평균 보증금 ${osmuFormatManwon(st.avgDeposit)} / 월세 ${osmuFormatManwon(st.avgRent)} (평당 약 ${st.avgRentPerPyeong || '-'}만원, 무권리 비율 ${st.noPremPct}%)`;

        return {
            engine: 'local-instant',
            mode: 'realestate',
            headline: `${loc} ${st.biz} 보유 실매물 ${st.matched.length}건 교차 분석 결과 — ${priceNote}. 실수요자들은 '숨은 관리비·주차 가능 여부·관리규약 업종 제한' 해결 매물에 가장 빠르게 반응합니다.`,
            painPoints: [
                { rank: 1, category: '초기 투자비 부담', summary: '신규 인테리어·철거비와 권리금 부담으로 계약 결정이 지연됨', quote: '"인테리어 되어 있고 무권리나 소액 시설비로 바로 들어갈 자리 없나요?"', severity: '높음' },
                { rank: 2, category: '주차·접근성 불일치', summary: '기계식 주차 제한이나 방문 고객 유료 주차로 계약 직전 이탈 빈번', quote: '"임차인 고정주차랑 손님 무료주차가 실제로 가능한지 꼭 알고 싶어요."', severity: '높음' },
                { rank: 3, category: '고정비(관리비·부가세)', summary: '월세 외 공용관리비·개별관리비 합산 체감 비용에 대한 불신', quote: '"월세보다 관리비가 더 나오는 건물 때문에 고생했습니다."', severity: '중간' },
                { rank: 4, category: '인허가·관리규약 리스크', summary: '건축물대장 용도 및 건물 내 동종업종 제한 미확인 리스크', quote: '"계약하고 나서 구청 인허가나 관리규약 때문에 막히면 어떡하죠?"', severity: '높음' }
            ],
            opportunities: [
                { title: `${loc} ${st.biz} 실거래 시세·평당 월세 투명 공개`, target: `${loc} 예비 임차인·법인 담당자`, angle: `최가네 보유 ${st.matched.length}건 DB 실데이터(${priceNote}) 기반 비교 브리핑`, estimatedMarginTip: '네이버 블로그 상위노출 + 상담 전환율 2배 상승' },
                { title: `무권리·풀인테리어 매물 TOP 3 큐레이션`, target: '초기 자본 절감 창업자·이전 대표', angle: `보유 매물 중 무권리(${st.noPremPct}%)·시설완비 매물만 묶어 비교`, estimatedMarginTip: '스레드·릴스 저장 수 폭발 + 댓글 DM 문의 유도' }
            ],
            contentIdeas: [
                {
                    title: `${loc} ${st.biz} 구할 때 호구 안 되는 3가지 기준 (실매물 ${st.matched.length}건 시세 공개)`,
                    hook: `${loc} ${st.biz} 평균 월세 얼마인지 알고 보러 가시나요?`,
                    channel: '블로그 + 스레드 + 릴스',
                    brief: `${loc} ${st.biz} 실매물 ${st.matched.length}건을 직접 집계해 보니 ${priceNote} 수준입니다. 현장 상담에서 가장 많이 발생하는 ① 주차 동선 착각 ② 관리비 과다 ③ 관리규약 업종제한 3가지를 계약 전 반드시 체크해야 손실을 막을 수 있습니다.`
                },
                {
                    title: `초기 공사비 수천만 원 아끼는 ${loc} 무권리·풀인테리어 ${st.biz} 고르는 법`,
                    hook: `요즘 ${loc}에서 새로 인테리어하면 보증금보다 공사비가 더 듭니다`,
                    channel: '릴스 + 카드뉴스 + 스레드',
                    brief: `${loc} ${st.biz} 시장에서 무권리·시설완비 매물(현재 보유 비율 ${st.noPremPct}%)을 잡으면 초기 창업비와 공사 기간 1~2개월을 통째로 아낄 수 있습니다. 단, 기존 시설 인수 시 냉난방기·전기용량·원상복구 특약을 꼭 확인해야 합니다.`
                },
                {
                    title: `${loc} ${st.biz} 주차 스트레스 끝! 임차인·고객 주차 편한 빌딩 체크리스트`,
                    hook: `역세권 건물인데 주차장 때문에 손님이 안 온다면?`,
                    channel: '스레드 + 블로그',
                    brief: `대구 ${st.region} 지역은 자차 방문 비중이 높아 건축물대장 주차대수 숫자만 보고 계약하면 낭패를 봅니다. 자주식 vs 기계식 제원(SUV 가능 여부), 임차인 무료 대수, 방문객 무료시간을 현장 확인해야 실패가 없습니다.`
                }
            ]
        };
    }

    function buildLocalReviewResearch(topic, rawText) {
        const lines = String(rawText || '').split('\n').map(s => s.trim()).filter(s => s.length >= 4);
        const clusters = [
            { key: '품질·내구성·마감', re: /보풀|녹|고장|찢어|실밥|마감|냄새|불량|약해|늘어|튀어나/, count: 0, quotes: [] },
            { key: '사용 편의·불편함', re: /정전기|말려|불편|미끄|무겁|손잡이|세척|들뜸|짧|작아|사이즈|규격/, count: 0, quotes: [] },
            { key: '주차·관리비·규약(현장)', re: /주차|기계식|관리비|규약|업종|인테리어|철거|원상복구|채광|층고/, count: 0, quotes: [] },
            { key: '가격·가성비·배송·CS', re: /비싸|돈 아깝|배송|반품|환불|교환|예산|비용|수수료/, count: 0, quotes: [] }
        ];

        lines.forEach(line => {
            let matchedAny = false;
            clusters.forEach(c => {
                if (c.re.test(line)) {
                    c.count++;
                    if (c.quotes.length < 2) c.quotes.push(line);
                    matchedAny = true;
                }
            });
            if (!matchedAny) {
                clusters[1].count++;
                if (clusters[1].quotes.length < 2) clusters[1].quotes.push(line);
            }
        });

        const ranked = clusters.filter(c => c.count > 0).sort((a, b) => b.count - a.count);
        const isRealEstateReview = ranked[0] && ranked[0].key.includes('주차·관리비');
        const mainTopic = topic || (isRealEstateReview ? '상가·사무실 임차 불만 분석' : '1점 리뷰 기반 공구·소싱 아이템');

        const painPoints = ranked.map((c, i) => ({
            rank: i + 1,
            category: `${c.key} (${c.count}건 언급)`,
            summary: `수집된 ${lines.length}개 불만 중 ${c.count}건에서 반복 지적된 핵심 결핍 포인트`,
            quote: c.quotes[0] || lines[0] || '',
            severity: i === 0 ? '최상' : '높음'
        }));

        const topQuote = (ranked[0] && ranked[0].quotes[0]) || lines[0] || '';
        const secondQuote = (ranked[1] && ranked[1].quotes[0]) || lines[1] || '';

        return {
            engine: 'local-instant',
            mode: isRealEstateReview ? 'realestate' : 'commerce',
            headline: `"${mainTopic}" 별점 1점 리뷰 ${lines.length}건 분석 결과, 최다 불만은 [${ranked[0] ? ranked[0].key : '사용 불편'}]입니다. 이 결핍을 정면으로 해결하는 소구점이 전환율이 가장 높습니다.`,
            painPoints,
            opportunities: [
                {
                    title: `[${ranked[0] ? ranked[0].key : '핵심 불만'}] 완벽 보완형 ${isRealEstateReview ? '검증 매물 큐레이션' : '공구/사입 위닝템'}`,
                    target: '기존 상위 제품/매물에 실망해 대안을 찾는 구매자',
                    angle: `첫 3초에 "${osmuTrimWords(topQuote, 34)}" 불만을 그대로 찌르고 개선 증거 제시`,
                    estimatedMarginTip: isRealEstateReview ? '상담 전 신뢰 확보로 타 부동산 이탈 차단' : '공구 수수료 15~30% 고마진 + 댓글 자동 DM 링크 전환'
                }
            ],
            contentIdeas: [
                {
                    title: `${mainTopic} 아무거나 고르면 후회하는 이유 — 1점 리뷰 ${lines.length}건 패턴 정리`,
                    hook: `별점 1점 리뷰 ${lines.length}개 다 읽어보니 실패 이유가 똑같았습니다`,
                    channel: '릴스 + 스레드 + 블로그',
                    brief: `${mainTopic} 관련 별점 1점 리뷰 ${lines.length}건을 분석한 결과, 소비자가 가장 크게 후회한 부분은 "${topQuote}"와 "${secondQuote}"였습니다. 구매·계약 전 반드시 이 체크리스트를 통과하는 대안을 선택해야 실패하지 않습니다.`
                },
                {
                    title: `기존 제품 불만 싹 잡은 ${mainTopic} 선택 기준 TOP 3`,
                    hook: `"${osmuTrimWords(topQuote, 28)}" 저도 여기서 당했습니다`,
                    channel: '카드뉴스 + 스레드',
                    brief: `상세페이지 예쁜 말보다 1점 리뷰에서 반복되는 [${ranked.map(r => r.key).slice(0, 2).join(', ')}] 문제를 해결했는지가 진짜 기준입니다. 검증 기준 3가지를 한눈에 정리했습니다.`
                }
            ]
        };
    }

    window.trRunAnalysis = async function (useGemini) {
        const statusEl = document.getElementById('tr-status-bar');
        const btnAi = document.getElementById(_researchMode === 'market' ? 'tr-btn-ai-market' : 'tr-btn-ai-reviews');
        let result = null;

        if (_researchMode === 'reviews') {
            const rawReviews = String((document.getElementById('tr-review-raw') || {}).value || '').trim();
            const topic = String((document.getElementById('tr-review-topic') || {}).value || '').trim();
            const source = String((document.getElementById('tr-review-source') || {}).value || '').trim();
            if (!rawReviews) {
                osmuToast('분석할 별점 1점 리뷰 텍스트를 붙여넣거나 예시 버튼을 눌러주세요.');
                return;
            }
            if (useGemini) {
                result = await callTrendResearchApi({
                    researchMode: 'reviews',
                    region: source || '국내·해외 쇼핑몰',
                    businessType: topic || '이커머스·공구 상품',
                    rawReviews
                }, btnAi, statusEl);
            }
            if (!result) {
                result = buildLocalReviewResearch(topic, rawReviews);
                if (!useGemini && statusEl) {
                    statusEl.className = 'text-xs font-extrabold text-emerald-700';
                    statusEl.textContent = '⚡ 0원 즉시 불만 클러스터 분석 완료! 원하는 주제의 [✨ OSMU로 바로 각색] 버튼을 눌러보세요.';
                }
            }
        } else {
            const st = getFilteredMarketStats();
            const dbSummary = [
                `지역: ${st.region}, 업종: ${st.biz}, 검색키워드: ${st.kw || '없음'}`,
                `매칭 실매물 수: ${st.matched.length}건`,
                `평균 보증금: ${osmuFormatManwon(st.avgDeposit)}, 평균 월세: ${osmuFormatManwon(st.avgRent)}, 평균 매매가: ${osmuFormatManwon(st.avgSale)}`,
                `평균 면적: ${st.avgPyeong}평, 평당 월세: ${st.avgRentPerPyeong}만원, 무권리 비율: ${st.noPremPct}% (${st.noPremCnt}건)`
            ].join('\n');

            if (useGemini) {
                result = await callTrendResearchApi({
                    researchMode: 'market',
                    region: st.region === '전체' ? '대구·경산 전체' : `대구 ${st.region}`,
                    businessType: `${st.biz} ${st.kw}`.trim(),
                    customerType: `${st.biz} 임차인·매수자·창업자`,
                    dbSummary
                }, btnAi, statusEl);
            }
            if (!result) {
                result = buildLocalMarketResearch(st);
                if (!useGemini && statusEl) {
                    statusEl.className = 'text-xs font-extrabold text-emerald-700';
                    statusEl.textContent = '⚡ 자체 매물 DB 교차 분석 완료! 마음에 드는 주제를 클릭해 바로 OSMU 5채널로 넘겨보세요.';
                }
            }
        }

        _researchLastData = result;
        renderTrendResearchResults(result);
    };

    async function callTrendResearchApi(bodyPayload, btnEl, statusEl) {
        const origHtml = btnEl ? btnEl.innerHTML : '';
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.innerHTML = '⏳ AI 분석 중...';
        }
        if (statusEl) {
            statusEl.className = 'text-xs font-extrabold text-indigo-700';
            statusEl.textContent = '🤖 Gemini AI가 페인포인트·수익 기회·OSMU 콘텐츠 주제를 심층 도출 중입니다...';
        }
        try {
            const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};
            const resp = await fetch('/api/config?action=trend-research', {
                method: 'POST',
                headers: Object.assign({ 'Content-Type': 'application/json' }, authHeaders),
                body: JSON.stringify(Object.assign({ action: 'trend-research' }, bodyPayload))
            });
            const payload = await resp.json().catch(() => ({}));
            if (payload && payload.ok && payload.data) {
                const baseLabel = payload.modelLabel || payload.model || 'Gemini AI';
                const displayLabel = payload.fallbackFrom
                    ? `${baseLabel} (${payload.fallbackFrom} ${payload.primaryAttempts || 3}회 시도 후 자동 전환)`
                    : baseLabel;
                if (statusEl) {
                    statusEl.className = 'text-xs font-extrabold text-emerald-700';
                    statusEl.textContent = `✅ ${displayLabel} 심층 리서치 완료 (${((payload.ms || 0) / 1000).toFixed(1)}초)`;
                }
                return Object.assign({
                    engine: 'gemini-ai',
                    modelLabel: displayLabel,
                    mode: bodyPayload.researchMode === 'market' ? 'realestate' : 'commerce'
                }, payload.data);
            }
            if (statusEl) {
                statusEl.className = 'text-xs font-bold text-amber-700';
                statusEl.textContent = `💡 ${payload.error || 'AI 응답 지연'} → 자체 정밀 분석 엔진으로 결과를 표시합니다.`;
            }
            return null;
        } catch (_) {
            if (statusEl) {
                statusEl.className = 'text-xs font-bold text-amber-700';
                statusEl.textContent = '💡 네트워크 지연으로 자체 정밀 분석 엔진 결과를 표시합니다.';
            }
            return null;
        } finally {
            if (btnEl) {
                btnEl.disabled = false;
                btnEl.innerHTML = origHtml;
            }
        }
    }

    function renderTrendResearchResults(data) {
        const area = document.getElementById('tr-results-area');
        if (!area || !data) return;

        const pains = Array.isArray(data.painPoints) ? data.painPoints : [];
        const opps = Array.isArray(data.opportunities) ? data.opportunities : [];
        const ideas = Array.isArray(data.contentIdeas) ? data.contentIdeas : [];

        area.innerHTML = `
            <div class="p-4 rounded-xl bg-gradient-to-r from-[#0B2545] to-[#003891] text-white space-y-1">
                <div class="text-[11px] font-bold text-amber-300">${data.engine === 'gemini-ai' ? '🤖 ' + osmuEsc(data.modelLabel || 'Gemini AI') + ' 리서치 요약' : '⚡ 자체 데이터 리서치 요약'}</div>
                <div class="text-sm font-black leading-relaxed">${osmuEsc(data.headline || '')}</div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <!-- Pain Points -->
                <div class="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-2.5">
                    <h4 class="text-xs sm:text-sm font-black text-rose-700">🔥 발견된 고객 불만 · 페인포인트 TOP ${pains.length}</h4>
                    <div class="space-y-2">
                        ${pains.map((p, i) => `
                            <div class="bg-white rounded-lg border border-slate-200 p-3 space-y-1">
                                <div class="flex items-center justify-between gap-2">
                                    <span class="text-xs font-black text-slate-900">${p.rank || i + 1}. ${osmuEsc(p.category || '')}</span>
                                    <span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black">${osmuEsc(p.severity || '높음')}</span>
                                </div>
                                <div class="text-xs text-slate-700">${osmuEsc(p.summary || '')}</div>
                                ${p.quote ? `<div class="text-[11px] text-slate-500 italic bg-slate-50 px-2.5 py-1.5 rounded border border-slate-100">${osmuEsc(p.quote)}</div>` : ''}
                            </div>
                        `).join('')}
                    </div>
                </div>

                <!-- Opportunities -->
                <div class="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-2.5">
                    <h4 class="text-xs sm:text-sm font-black text-emerald-800">💰 수익화 · 차별화 제안 기회</h4>
                    <div class="space-y-2">
                        ${opps.map(o => `
                            <div class="bg-white rounded-lg border border-emerald-200 p-3 space-y-1">
                                <div class="text-xs font-black text-[#0B2545]">${osmuEsc(o.title || '')}</div>
                                <div class="text-[11px] text-slate-600"><strong>타깃:</strong> ${osmuEsc(o.target || '')}</div>
                                <div class="text-xs text-slate-800"><strong>소구점:</strong> ${osmuEsc(o.angle || '')}</div>
                                ${o.estimatedMarginTip ? `<div class="text-[11px] font-bold text-emerald-700">💡 ${osmuEsc(o.estimatedMarginTip)}</div>` : ''}
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>

            <!-- Actionable OSMU Content Ideas -->
            <div class="bg-indigo-50/60 rounded-xl border border-indigo-200 p-4 space-y-3">
                <div class="flex items-center justify-between">
                    <h4 class="text-xs sm:text-sm font-black text-indigo-950">✨ 바로 발행할 OSMU 콘텐츠 기획안 (클릭 시 5채널 자동 각색기 연결)</h4>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    ${ideas.map((idea, idx) => `
                        <div class="bg-white rounded-xl border border-indigo-200 p-3.5 flex flex-col justify-between gap-2.5 shadow-2xs">
                            <div class="space-y-1.5">
                                <span class="inline-block px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-black">${osmuEsc(idea.channel || 'OSMU 5채널')}</span>
                                <div class="text-xs font-black text-[#0B2545] leading-snug">${osmuEsc(idea.title || '')}</div>
                                <div class="text-[11px] font-bold text-rose-700">⚡ 훅: ${osmuEsc(idea.hook || '')}</div>
                                <div class="text-[11px] text-slate-600 leading-relaxed">${osmuEsc(idea.brief || '')}</div>
                            </div>
                            <button type="button" onclick="window.trSendIdeaToOsmu(${idx})" class="w-full py-2 rounded-lg bg-[#0B2545] hover:bg-[#003891] text-white text-xs font-black cursor-pointer transition">
                                ✨ 이 주제로 OSMU 5채널 각색 →
                            </button>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    window.trSendIdeaToOsmu = function (idx) {
        if (!_researchLastData || !Array.isArray(_researchLastData.contentIdeas)) return;
        const idea = _researchLastData.contentIdeas[idx];
        if (!idea) return;
        const painSummary = (_researchLastData.painPoints || []).slice(0, 2).map(p => p.summary || p.quote).join(' / ');
        window.sendResearchTopicToOsmu({
            mode: _researchLastData.mode === 'commerce' ? 'commerce' : 'free',
            title: idea.title || '',
            hook: idea.hook || '',
            brief: idea.brief || '',
            painPoints: painSummary
        });
    };
})();
