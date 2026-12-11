/* ============================================================================
 * 최가네부동산 공식 양식 매물 브리핑 PPTX(.pptx) 원클릭 생성기 (briefing-pptx.js)
 * - 100% 브라우저 클라이언트 생성 (PptxGenJS 지연 로딩 · AI/서버 비용 0원)
 * - 최가네부동산 공식 디자인 토큰(DESIGN.md): 딥네이비 #0B2545 · 코발트 #003891 · 골드 #D97706 · Pretendard
 * - 표시광고법 무결점 준수: branded 모드 시 개업공인중개사 5요소 + 중개대상물 필수 제원(㎡·방향기준점·부가세) 자동 반영
 * - 기업 임원 보고용 internal 모드 지원 (상호·연락처 숨김)
 * ============================================================================ */
(function () {
    'use strict';

    const PPTX_CDN_URLS = [
        'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js',
        'https://unpkg.com/pptxgenjs@3.12.0/dist/pptxgen.bundle.js'
    ];

    const COLORS = {
        navy: '0B2545',
        primary: '003891',
        blueMid: '0575E6',
        gold: 'D97706',
        amberLight: 'FEF3C7',
        surface: 'F4F7FB',
        white: 'FFFFFF',
        ink: '1E293B',
        muted: '495057',
        border: 'CBD5E1',
        emerald: '047857',
        emeraldBg: 'ECFDF5'
    };

    const OFFICE_LEGAL_LINE = '최가네부동산공인중개사사무소 | 대표 최이명 | 대구광역시 수성구 수성동1가 72-3번지 | 등록번호 제27260-2024-00085호 | 010-3548-4000 | choi114.com';
    const FONT_FACE = 'Pretendard';

    let _pptxLibPromise = null;

    function bpToast(msg) {
        if (typeof window.showToast === 'function') {
            window.showToast(msg);
        } else {
            alert(msg);
        }
    }

    function loadPptxGenJs() {
        if (typeof window.PptxGenJS === 'function') {
            return Promise.resolve(window.PptxGenJS);
        }
        if (_pptxLibPromise) return _pptxLibPromise;

        _pptxLibPromise = new Promise(async (resolve, reject) => {
            for (const url of PPTX_CDN_URLS) {
                try {
                    await new Promise((res, rej) => {
                        const s = document.createElement('script');
                        s.src = url;
                        s.async = true;
                        s.onload = () => res();
                        s.onerror = () => rej(new Error('CDN 로드 실패: ' + url));
                        document.head.appendChild(s);
                    });
                    if (typeof window.PptxGenJS === 'function') {
                        return resolve(window.PptxGenJS);
                    }
                } catch (_) {
                    // try next CDN
                }
            }
            _pptxLibPromise = null;
            reject(new Error('PPTX 생성 라이브러리(PptxGenJS)를 불러오지 못했습니다. 네트워크 상태를 확인해 주세요.'));
        });
        return _pptxLibPromise;
    }

    function fmtManwon(val) {
        const n = Number(val) || 0;
        if (n <= 0) return '-';
        const eok = Math.floor(n / 10000);
        const rem = Math.round((n % 10000) * 10) / 10;
        if (eok > 0 && rem > 0) return `${eok}억 ${rem.toLocaleString()}만원`;
        if (eok > 0) return `${eok}억원`;
        return `${rem.toLocaleString()}만원`;
    }

    function maskAddressIfBlind(addr, blind) {
        const s = String(addr || '').trim();
        if (!s) return '대구·경산 핵심 상권';
        if (!blind) return s;
        // Keep up to 시/구/동(읍/면), mask exact street/bunji numbers
        const m = s.match(/^((?:대구광역시|대구|경상북도|경북)?\s*[가-힣]+(?:시|구|군)\s*[가-힣0-9]+(?:동|읍|면|가))/);
        return m ? `${m[1]} 일대 (상세 번지 비공개)` : s.replace(/\d+(?:-\d+)?\s*(?:번지|호)?/g, '').trim() + ' 일대';
    }

    function cleanPlain(str) {
        return String(str || '')
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
            .replace(/<[^>]+>/g, ' ')
            .replace(/!\[.*?\]\(.*?\)/g, '')
            .replace(/\r/g, '')
            .replace(/[ \t]+/g, ' ')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
    }

    function ensureSqmInArea(areaStr) {
        const s = String(areaStr || '').trim();
        if (!s) return '-';
        if (/㎡|m2|m²/i.test(s)) return s;
        const pm = s.match(/([0-9]+(?:\.[0-9]+)?)\s*평/);
        if (pm) {
            const sqm = (parseFloat(pm[1]) * 3.3058).toFixed(2);
            return `${s} (${sqm}㎡)`;
        }
        return s;
    }

    function extractStatutoryMapFromPost(post) {
        if (!post || !post.content) return {};
        const raw = cleanPlain(post.content);
        const map = {};
        const lines = raw.split('\n').map(l => l.trim()).filter(l => /^✅/.test(l));
        lines.forEach(l => {
            const m = l.replace(/^✅\s*/, '').match(/^([^:：]+)\s*[:：]\s*(.+)$/);
            if (m) map[m[1].replace(/\s+/g, '')] = m[2].trim();
        });
        return map;
    }

    async function loadImageAsJpegDataUrl(url, maxW = 960, maxH = 720) {
        const src = String(url || '').trim();
        if (!src) return null;
        if (src.startsWith('data:image/')) return src;

        if (typeof window.fetchCorsSafeImageDataUrl === 'function') {
            try {
                const safeDataUrl = await window.fetchCorsSafeImageDataUrl(src, Math.max(maxW, maxH));
                if (safeDataUrl) return safeDataUrl;
            } catch (_) {}
        }

        const tryLoad = (targetUrl) => new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            const timer = setTimeout(() => resolve(null), 6500);
            img.onload = () => {
                clearTimeout(timer);
                try {
                    let w = img.naturalWidth || img.width;
                    let h = img.naturalHeight || img.height;
                    if (!w || !h) return resolve(null);
                    const ratio = Math.min(maxW / w, maxH / h, 1);
                    w = Math.max(1, Math.round(w * ratio));
                    h = Math.max(1, Math.round(h * ratio));
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillRect(0, 0, w, h);
                    ctx.drawImage(img, 0, 0, w, h);
                    resolve(canvas.toDataURL('image/jpeg', 0.85));
                } catch (_) {
                    resolve(null);
                }
            };
            img.onerror = () => {
                clearTimeout(timer);
                resolve(null);
            };
            img.src = targetUrl;
        });

        const direct = await tryLoad(src);
        if (direct) return direct;
        if (/^https?:\/\//i.test(src)) {
            return await tryLoad(`/api/briefing?action=img_proxy&url=${encodeURIComponent(src)}`);
        }
        return null;
    }

    function getItemFirstPhoto(item, matchedPost) {
        if (item) {
            if (Array.isArray(item.photos) && item.photos.length > 0 && item.photos[0]) {
                return typeof item.photos[0] === 'string' ? item.photos[0] : (item.photos[0].url || '');
            }
            if (item.image) return item.image;
            if (item.thumbnail) return item.thumbnail;
        }
        if (matchedPost && matchedPost.content) {
            const m = String(matchedPost.content).match(/!\[.*?\]\((https?:\/\/[^\s)]+)\)/);
            if (m) return m[1];
        }
        return '';
    }

    function addSlideChrome(slide, titleText, subLabel, pageNum, totalPages, isInternal) {
        // Top thin accent bar
        slide.addShape('rect', { x: 0, y: 0, w: 13.33, h: 0.1, fill: { color: COLORS.navy } });
        slide.addShape('rect', { x: 0, y: 0.1, w: 2.2, h: 0.05, fill: { color: COLORS.gold } });

        // Header title
        slide.addText(titleText, {
            x: 0.5, y: 0.25, w: 10.6, h: 0.48,
            fontFace: FONT_FACE, fontSize: 19, bold: true, color: COLORS.navy, valign: 'middle'
        });

        if (subLabel) {
            slide.addText(subLabel, {
                x: 11.1, y: 0.28, w: 1.75, h: 0.38,
                fontFace: FONT_FACE, fontSize: 10, bold: true, color: COLORS.primary,
                align: 'right', valign: 'middle'
            });
        }

        // Divider
        slide.addShape('rect', { x: 0.5, y: 0.8, w: 12.33, h: 0.015, fill: { color: COLORS.border } });

        // Footer bar
        slide.addShape('rect', { x: 0, y: 7.12, w: 13.33, h: 0.38, fill: { color: COLORS.surface } });
        const footerLeft = isInternal
            ? 'CONFIDENTIAL · 내부 검토용 매물 브리핑 리포트 (실제 계약 시 건축물대장·등기부등본 최종 확인 기준)'
            : OFFICE_LEGAL_LINE;
        slide.addText(footerLeft, {
            x: 0.45, y: 7.15, w: 11.4, h: 0.3,
            fontFace: FONT_FACE, fontSize: 8.5, color: COLORS.muted, valign: 'middle'
        });
        slide.addText(`${pageNum} / ${totalPages}`, {
            x: 11.9, y: 7.15, w: 0.95, h: 0.3,
            fontFace: FONT_FACE, fontSize: 9, bold: true, color: COLORS.navy, align: 'right', valign: 'middle'
        });
    }

    async function exportBriefingObjectToPptx(briefingObj, options = {}) {
        if (!briefingObj || !Array.isArray(briefingObj.items) || briefingObj.items.length === 0) {
            bpToast('PPTX로 내보낼 매물이 없습니다. 브리핑 보드에 매물을 1건 이상 담아 주세요.');
            return false;
        }

        const mode = options.mode === 'internal' ? 'internal' : 'branded';
        const isInternal = mode === 'internal';
        const triggerBtn = options.triggerBtn || null;
        const origHtml = triggerBtn ? triggerBtn.innerHTML : '';

        if (triggerBtn) {
            triggerBtn.disabled = true;
            triggerBtn.innerHTML = '<span>⏳ PPTX 생성 중...</span>';
        }
        bpToast(`📊 최가네 ${isInternal ? '내부보고용' : '공식 양식'} PPTX 파일을 생성하고 있습니다...`);

        try {
            const PptxGenJS = await loadPptxGenJs();
            const pptx = new PptxGenJS();
            pptx.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5 inches
            pptx.author = isInternal ? 'Real Estate Briefing' : '최가네부동산공인중개사사무소';
            pptx.company = isInternal ? '' : '최가네부동산공인중개사사무소';
            pptx.subject = briefingObj.title || '맞춤 매물 비교 브리핑';
            pptx.title = briefingObj.title || '맞춤 매물 비교 브리핑';

            // Load posts.json cache if available to enrich any missing statutory fields (㎡, direction reference, etc.)
            let allPosts = [];
            try {
                if (typeof window.getPosts === 'function') {
                    allPosts = await window.getPosts();
                }
            } catch (_) {}

            const items = briefingObj.items || [];
            const memos = Array.isArray(options.memos) ? options.memos : [];
            const customerName = String(briefingObj.customerName || 'VIP 고객님').trim();
            const title = String(briefingObj.title || `${customerName} 맞춤 매물 비교 브리핑`).trim();
            const dateStr = String(briefingObj.createdAt || new Date().toISOString().slice(0, 10)).trim();
            const blind = Boolean(briefingObj.blindAddress);

            // Pre-compute enriched data & load photos in parallel
            const enrichedItems = await Promise.all(items.map(async (item, idx) => {
                const matchedPost = allPosts.find(p =>
                    (item.postId && String(p.id) === String(item.postId)) ||
                    (item.propNo && String(p.title || '').includes(String(item.propNo)))
                ) || null;
                const statMap = extractStatutoryMapFromPost(matchedPost);
                const photoUrl = getItemFirstPhoto(item, matchedPost);
                const photoData = photoUrl ? await loadImageAsJpegDataUrl(photoUrl) : null;
                const bs = (item.buildingSpec && typeof item.buildingSpec === 'object') ? item.buildingSpec : {};

                const isSale = item.tradeType === 'sale' || (Number(item.salePrice) > 0 && !(Number(item.rent) > 0));
                const vatNote = (briefingObj.includeVat || item.rentVat) ? ' (부가세별도)' : '';
                const priceSummary = isSale
                    ? `매매 ${fmtManwon(item.salePrice)}`
                    : `보증금 ${fmtManwon(item.deposit)} / 월세 ${fmtManwon(item.rent)}${vatNote}`;

                const exclStr = ensureSqmInArea(bs.exclusiveArea || statMap['전용면적'] || item.area || '');
                const suppStr = ensureSqmInArea(bs.supplyArea || statMap['공급면적'] || statMap['계약면적'] || '');
                const areaDisplay = suppStr && suppStr !== '-' && suppStr !== exclStr
                    ? `전용 ${exclStr} / 공급 ${suppStr}`
                    : exclStr;

                const maintStr = Number(item.managementFee) > 0
                    ? `약 ${Number(item.managementFee).toLocaleString()}만원${(briefingObj.includeMaintVat || item.maintVat) ? ' (부가세별도)' : ''}`
                    : (statMap['공용관리비'] || statMap['관리비'] || '현장 확인');

                const premStr = item.premiumText
                    ? item.premiumText
                    : (Number(item.premium) > 0 ? `${fmtManwon(item.premium)}` : (statMap['권리금(시설비)'] || statMap['권리금'] || '무권리 / 협의'));

                const floorStr = item.floor || (item.currentFloor && item.totalFloor ? `${item.currentFloor} / 총 ${item.totalFloor}` : (statMap['해당층수'] ? `${statMap['해당층수']} (총 ${statMap['총층수'] || '-'})` : '-'));
                const rawDirVal = String(bs.direction || statMap['방향'] || '').trim();
                const directionRaw = !rawDirVal
                    ? '현장 확인 (주출입구 기준)'
                    : (/기준/.test(rawDirVal) ? rawDirVal : `${rawDirVal} (주출입구 기준)`);
                const usageRaw = bs.mainUseStructure || statMap['중개대상물종류'] || statMap['건축물용도'] || '근린생활시설 (건축물대장 기준)';
                const approvalRaw = bs.approvalDate || statMap['사용승인일'] || '건축물대장 확인';
                const parkingRaw = bs.parkingInfo || statMap['주차'] || '현장 확인';
                const elevRaw = bs.elevatorInfo || statMap['엘리베이터'] || '현장 확인';
                const moveInRaw = statMap['입주가능일'] || '즉시 입주 (협의 가능)';
                const roomsBathRaw = (statMap['방수'] || statMap['욕실수'])
                    ? `방 ${statMap['방수'] || '해당사항없음'} / 욕실 ${statMap['욕실수'] || '확인'}`
                    : '방 해당사항없음 / 화장실 확인';

                const hasFloorRows = Array.isArray(item.floorRows) && item.floorRows.length > 0;
                const activeBlockCount =
                    ((briefingObj.showRealTradeBrief !== false && item.realTradeBrief && item.realTradeBrief.enabled && item.realTradeBrief.body) ? 1 : 0) +
                    ((briefingObj.showCommercialBrief !== false && item.commercialBrief && item.commercialBrief.enabled && item.commercialBrief.body) ? 1 : 0) +
                    ((briefingObj.showFireSafetyBrief !== false && item.fireSafetyBrief && item.fireSafetyBrief.enabled && item.fireSafetyBrief.body) ? 1 : 0) +
                    ((briefingObj.showDistrictReport !== false && item.districtReport && item.districtReport.enabled && (item.districtReport.axis1 || item.districtReport.zone)) ? 1 : 0);
                // 1~2 blocks share 1 slide (with optional floor table); 3~4 blocks cleanly spill onto a 2nd slide (2 per slide, zero drops!)
                const extraSlideCount = (hasFloorRows || activeBlockCount > 0)
                    ? Math.max(1, Math.ceil(activeBlockCount / 2))
                    : 0;
                const hasExtraSlide = extraSlideCount > 0;

                return {
                    idx,
                    item,
                    photoData,
                    isSale,
                    priceSummary,
                    addrDisplay: maskAddressIfBlind(item.address, blind),
                    areaDisplay,
                    exclStr,
                    maintStr,
                    premStr,
                    floorStr,
                    directionRaw,
                    usageRaw,
                    approvalRaw,
                    parkingRaw,
                    elevRaw,
                    moveInRaw,
                    roomsBathRaw,
                    hasExtraSlide,
                    extraSlideCount
                };
            }));

            // Estimate total pages cleanly
            const compPages = Math.max(1, Math.ceil(enrichedItems.length / 6));
            const detailPages = enrichedItems.reduce((sum, e) => sum + 1 + e.extraSlideCount, 0);
            const memoPages = memos.length > 0 ? 1 : 0;
            const totalPages = 1 + compPages + detailPages + memoPages + 1;
            let pageCursor = 1;

            // ================================================================
            // SLIDE 1: COVER SLIDE (최가네 공식 네이비 & 골드 표지)
            // ================================================================
            const sCover = pptx.addSlide();
            sCover.background = { color: COLORS.navy };
            // Subtle geometric right accent panel
            sCover.addShape('rect', { x: 9.6, y: 0, w: 3.73, h: 7.5, fill: { color: COLORS.primary } });
            sCover.addShape('rect', { x: 0.7, y: 0.9, w: 1.4, h: 0.08, fill: { color: COLORS.gold } });

            sCover.addText(isInternal ? 'EXECUTIVE REAL ESTATE BRIEFING' : 'CHOI REAL ESTATE · VIP BRIEFING REPORT', {
                x: 0.7, y: 1.15, w: 8.5, h: 0.35,
                fontFace: FONT_FACE, fontSize: 11, bold: true, color: 'FCD34D', charSpacing: 1.5
            });

            // Customer badge pill
            sCover.addShape('roundRect', { x: 0.7, y: 1.7, w: 4.5, h: 0.5, fill: { color: '1E3A5F' }, line: { color: '60A5FA', pt: 1 } });
            sCover.addText(`대상 고객 : ${customerName}`, {
                x: 0.85, y: 1.72, w: 4.2, h: 0.45,
                fontFace: FONT_FACE, fontSize: 13, bold: true, color: COLORS.white, valign: 'middle'
            });

            // Main Title
            sCover.addText(title, {
                x: 0.7, y: 2.45, w: 8.5, h: 1.8,
                fontFace: FONT_FACE, fontSize: 30, bold: true, color: COLORS.white, valign: 'top', breakLine: true
            });

            // Metadata summary strip
            sCover.addText(`작성일자 : ${dateStr}   |   추천 후보 매물 : 총 ${enrichedItems.length}건${briefingObj.expiresAt ? '   |   유효기간 : ' + briefingObj.expiresAt : ''}`, {
                x: 0.7, y: 4.65, w: 8.5, h: 0.4,
                fontFace: FONT_FACE, fontSize: 12, color: 'CBD5E1'
            });

            // Right side highlights card
            sCover.addShape('roundRect', { x: 10.0, y: 1.6, w: 2.9, h: 4.3, fill: { color: '0A2864' }, line: { color: '3B82F6', pt: 1 } });
            sCover.addText('REPORT SUMMARY', {
                x: 10.2, y: 1.85, w: 2.5, h: 0.35,
                fontFace: FONT_FACE, fontSize: 10, bold: true, color: 'FCD34D'
            });
            const rightBullets = [
                `• 후보 매물 ${enrichedItems.length}건 핵심 비교표`,
                `• 매물별 실사진 및 상세 제원`,
                `• 건축물대장·표시광고 의무항목`,
                enrichedItems.some(e => e.hasExtraSlide) ? '• 실거래·상권/층별 상세 분석' : '• 현장 체크포인트 & 특이사항'
            ].join('\n\n');
            sCover.addText(rightBullets, {
                x: 10.2, y: 2.35, w: 2.5, h: 3.2,
                fontFace: FONT_FACE, fontSize: 11.5, color: COLORS.white, valign: 'top'
            });

            // Cover Bottom Legal Info (Branded vs Internal)
            if (!isInternal) {
                sCover.addShape('rect', { x: 0, y: 6.45, w: 13.33, h: 1.05, fill: { color: '081B33' } });
                sCover.addText('최가네부동산공인중개사사무소  |  대표소장 최이명  |  📞 010-3548-4000 / 053-746-7114', {
                    x: 0.7, y: 6.58, w: 11.9, h: 0.35,
                    fontFace: FONT_FACE, fontSize: 12.5, bold: true, color: COLORS.white
                });
                sCover.addText('대구광역시 수성구 수성동1가 72-3번지  |  개설등록번호 제27260-2024-00085호  |  매수신청대리인 12-25-21  |  www.choi114.com', {
                    x: 0.7, y: 6.95, w: 11.9, h: 0.32,
                    fontFace: FONT_FACE, fontSize: 9.5, color: '94A3B8'
                });
            } else {
                sCover.addText('내부 임원 보고 및 의사결정 참고용 자료', {
                    x: 0.7, y: 6.75, w: 8.5, h: 0.35,
                    fontFace: FONT_FACE, fontSize: 11, color: '94A3B8'
                });
            }

            // ================================================================
            // SLIDE 2+: EXECUTIVE SUMMARY & COMPARISON TABLE (6 rows per slide)
            // ================================================================
            for (let chunkStart = 0; chunkStart < enrichedItems.length; chunkStart += 6) {
                pageCursor++;
                const slice = enrichedItems.slice(chunkStart, chunkStart + 6);
                const sComp = pptx.addSlide();
                sComp.background = { color: COLORS.white };
                addSlideChrome(
                    sComp,
                    chunkStart === 0 ? '01. 종합 브리핑 총평 및 후보 매물 한눈에 비교' : '01. 후보 매물 한눈에 비교 (계속)',
                    `${customerName}`,
                    pageCursor, totalPages, isInternal
                );

                let tableY = 1.0;
                if (chunkStart === 0 && briefingObj.generalNote) {
                    sComp.addShape('roundRect', { x: 0.5, y: 0.96, w: 12.33, h: 1.15, fill: { color: COLORS.surface }, line: { color: COLORS.primary, pt: 1 } });
                    sComp.addText('📌 종합 브리핑 총평', {
                        x: 0.7, y: 1.03, w: 4, h: 0.25,
                        fontFace: FONT_FACE, fontSize: 10.5, bold: true, color: COLORS.primary
                    });
                    sComp.addText(cleanPlain(briefingObj.generalNote).slice(0, 320), {
                        x: 0.7, y: 1.29, w: 11.9, h: 0.75,
                        fontFace: FONT_FACE, fontSize: 10, color: COLORS.ink, valign: 'top'
                    });
                    tableY = 2.28;
                }

                const headerRow = [
                    { text: 'No', options: { fill: { color: COLORS.navy }, color: COLORS.white, bold: true, align: 'center' } },
                    { text: '매물번호 / 매물명', options: { fill: { color: COLORS.navy }, color: COLORS.white, bold: true } },
                    { text: '위치(소재지)', options: { fill: { color: COLORS.navy }, color: COLORS.white, bold: true } },
                    { text: '전용/공급면적(㎡)', options: { fill: { color: COLORS.navy }, color: COLORS.white, bold: true, align: 'center' } },
                    { text: '가격 조건', options: { fill: { color: COLORS.navy }, color: COLORS.white, bold: true, align: 'center' } },
                    { text: '관리비 / 권리금', options: { fill: { color: COLORS.navy }, color: COLORS.white, bold: true, align: 'center' } },
                    { text: '층수 / 주차', options: { fill: { color: COLORS.navy }, color: COLORS.white, bold: true, align: 'center' } }
                ];

                const bodyRows = slice.map((e, i) => {
                    const bg = i % 2 === 0 ? COLORS.white : COLORS.surface;
                    const cellOpt = { fill: { color: bg }, color: COLORS.ink, valign: 'middle' };
                    return [
                        { text: String(e.idx + 1), options: Object.assign({}, cellOpt, { bold: true, align: 'center', color: COLORS.primary }) },
                        { text: `[#${e.item.propNo || '-'}]\n${String(e.item.title || '').slice(0, 36)}`, options: Object.assign({}, cellOpt, { bold: true }) },
                        { text: e.addrDisplay.slice(0, 34), options: cellOpt },
                        { text: e.exclStr.slice(0, 28), options: Object.assign({}, cellOpt, { align: 'center' }) },
                        { text: e.priceSummary, options: Object.assign({}, cellOpt, { bold: true, align: 'center', color: COLORS.navy }) },
                        { text: `${e.maintStr}\n(${e.premStr.slice(0, 16)})`, options: Object.assign({}, cellOpt, { align: 'center' }) },
                        { text: `${e.floorStr.slice(0, 18)}\n주차: ${e.parkingRaw.slice(0, 16)}`, options: Object.assign({}, cellOpt, { align: 'center' }) }
                    ];
                });

                const safeRowH = (tableY > 2.0 && slice.length >= 5) ? 0.56 : 0.62;
                sComp.addTable([headerRow, ...bodyRows], {
                    x: 0.5, y: tableY, w: 12.33,
                    colW: [0.55, 2.75, 2.05, 1.75, 2.05, 1.65, 1.53],
                    border: { type: 'solid', pt: 0.5, color: COLORS.border },
                    fontFace: FONT_FACE,
                    fontSize: 9.0,
                    rowH: safeRowH
                });
            }

            // ================================================================
            // SLIDE 3+: INDIVIDUAL PROPERTY DETAIL SLIDES
            // ================================================================
            for (const e of enrichedItems) {
                pageCursor++;
                const sDet = pptx.addSlide();
                sDet.background = { color: COLORS.white };
                addSlideChrome(
                    sDet,
                    `후보 ${e.idx + 1}. [매물번호 ${e.item.propNo || '-'}] ${String(e.item.title || '').slice(0, 42)}`,
                    e.isSale ? '매매 제안' : '임대 제안',
                    pageCursor, totalPages, isInternal
                );

                // Left Column: Photo + Highlight KPI Box
                if (e.photoData) {
                    sDet.addImage({
                        data: e.photoData,
                        x: 0.5, y: 1.0, w: 5.1, h: 3.65,
                        sizing: { type: 'cover', w: 5.1, h: 3.65 }
                    });
                } else {
                    sDet.addShape('roundRect', { x: 0.5, y: 1.0, w: 5.1, h: 3.65, fill: { color: COLORS.navy } });
                    sDet.addText(`매물번호 ${e.item.propNo || '-'}\n현장 실사진 (브리핑 웹페이지 확인)`, {
                        x: 0.7, y: 2.3, w: 4.7, h: 1.0,
                        fontFace: FONT_FACE, fontSize: 13, bold: true, color: COLORS.white, align: 'center'
                    });
                }

                // Price KPI Banner under Photo
                sDet.addShape('roundRect', { x: 0.5, y: 4.8, w: 5.1, h: 1.15, fill: { color: COLORS.navy } });
                sDet.addText(e.isSale ? '매매 조건' : '핵심 임대 조건', {
                    x: 0.7, y: 4.9, w: 4.7, h: 0.25,
                    fontFace: FONT_FACE, fontSize: 9.5, bold: true, color: 'FCD34D'
                });
                sDet.addText(e.priceSummary, {
                    x: 0.7, y: 5.16, w: 4.7, h: 0.4,
                    fontFace: FONT_FACE, fontSize: 15, bold: true, color: COLORS.white
                });
                sDet.addText(`면적: ${e.areaDisplay.slice(0, 42)}`, {
                    x: 0.7, y: 5.58, w: 4.7, h: 0.28,
                    fontFace: FONT_FACE, fontSize: 9.5, color: 'CBD5E1'
                });

                // Field comment box
                const commentTxt = cleanPlain(e.item.agentComment || '') || '현장 입지·주차·건축물대장 컨디션 직접 확인 완료한 추천 매물입니다.';
                sDet.addShape('roundRect', { x: 0.5, y: 6.08, w: 5.1, h: 0.9, fill: { color: COLORS.amberLight }, line: { color: COLORS.gold, pt: 0.75 } });
                sDet.addText(`💬 현장 코멘트: ${commentTxt.slice(0, 125)}`, {
                    x: 0.65, y: 6.14, w: 4.8, h: 0.78,
                    fontFace: FONT_FACE, fontSize: 9.2, bold: true, color: '78350F', valign: 'middle'
                });

                // Right Column: Statutory Spec Table (공인중개사법 표시광고 의무 제원 포함)
                sDet.addText(`매물번호 ${e.item.propNo || '-'} 상세 정보 (표시·광고 의무 제원)`, {
                    x: 5.85, y: 0.96, w: 6.95, h: 0.32,
                    fontFace: FONT_FACE, fontSize: 12, bold: true, color: COLORS.primary
                });

                const specPairs = [
                    ['소재지', e.addrDisplay],
                    ['거래형태', e.isSale ? '매매' : '임대차 (월세)'],
                    ['면적 (㎡ 병기)', e.areaDisplay],
                    ['가격 조건', e.priceSummary],
                    ['공용관리비', e.maintStr],
                    ['권리금(시설비)', e.premStr],
                    ['해당층 / 총층', e.floorStr],
                    ['중개대상물 종류', e.usageRaw],
                    ['주차 / 승강기', `주차 ${e.parkingRaw}  |  승강기 ${e.elevRaw}`],
                    ['방향 (기준점)', e.directionRaw],
                    ['사용승인일', e.approvalRaw],
                    ['방·욕실 / 입주일', `${e.roomsBathRaw}  |  ${e.moveInRaw}`]
                ];

                const specRows = specPairs.map((pair, idx) => [
                    { text: pair[0], options: { fill: { color: idx % 2 === 0 ? 'EFF6FF' : COLORS.surface }, color: COLORS.navy, bold: true, valign: 'middle' } },
                    { text: String(pair[1] || '-').slice(0, 68), options: { fill: { color: COLORS.white }, color: COLORS.ink, valign: 'middle' } }
                ]);

                sDet.addTable(specRows, {
                    x: 5.85, y: 1.32, w: 6.98,
                    colW: [1.95, 5.03],
                    border: { type: 'solid', pt: 0.5, color: COLORS.border },
                    fontFace: FONT_FACE,
                    fontSize: 9.5,
                    rowH: 0.46
                });

                // Optional Extra Analysis Slide(s) (실거래가 / 상권 분석 / 소방 확인서 / 4축 입지 / 층별 임대현황)
                if (e.hasExtraSlide) {
                    const renderBlockRow = (slideObj, rowBlocks, startY) => {
                        if (!rowBlocks || !rowBlocks.length) return;
                        const availH = Math.max(1.8, 6.95 - startY);
                        const cols = rowBlocks.length;
                        const gap = 0.24;
                        const colW = (12.33 - gap * (cols - 1)) / cols;
                        const maxTitleChars = cols === 1 ? 72 : 48;
                        const maxBodyChars = cols === 1 ? 1150 : 660;
                        rowBlocks.forEach((blk, bi) => {
                            const bx = 0.5 + bi * (colW + gap);
                            slideObj.addShape('roundRect', { x: bx, y: startY, w: colW, h: availH, fill: { color: COLORS.surface }, line: { color: COLORS.border, pt: 0.75 } });
                            slideObj.addText(blk.title.slice(0, maxTitleChars), {
                                x: bx + 0.16, y: startY + 0.14, w: colW - 0.32, h: 0.34,
                                fontFace: FONT_FACE, fontSize: 11.5, bold: true, color: COLORS.primary
                            });
                            slideObj.addText(blk.body.slice(0, maxBodyChars), {
                                x: bx + 0.16, y: startY + 0.52, w: colW - 0.32, h: availH - 0.66,
                                fontFace: FONT_FACE, fontSize: 9.5, color: COLORS.ink, valign: 'top'
                            });
                        });
                    };

                    pageCursor++;
                    const sExt = pptx.addSlide();
                    sExt.background = { color: COLORS.white };
                    addSlideChrome(
                        sExt,
                        `후보 ${e.idx + 1}. [#${e.item.propNo || '-'}] 심층 분석 (실거래 · 상권 · 소방 · 층별 현황)`,
                        '데이터 분석',
                        pageCursor, totalPages, isInternal
                    );

                    let cursorY = 1.0;

                    if (Array.isArray(e.item.floorRows) && e.item.floorRows.length > 0) {
                        sExt.addText('🏢 층별 임대 현황표', {
                            x: 0.5, y: cursorY, w: 12.3, h: 0.3,
                            fontFace: FONT_FACE, fontSize: 12, bold: true, color: COLORS.navy
                        });
                        const flHead = ['층', '업종/용도', '면적', '보증금(만원)', '월세(만원)', '관리비', '비고'].map(t => ({
                            text: t, options: { fill: { color: COLORS.navy }, color: COLORS.white, bold: true, align: 'center' }
                        }));
                        const flBody = e.item.floorRows.slice(0, 8).map((fr, fi) => {
                            const bg = fi % 2 === 0 ? COLORS.white : COLORS.surface;
                            return [fr.floor || '-', fr.use || '-', fr.area || '-', String(fr.deposit || 0), String(fr.rent || 0), String(fr.maint || 0), fr.note || '-'].map(v => ({
                                text: String(v).slice(0, 22), options: { fill: { color: bg }, color: COLORS.ink, align: 'center' }
                            }));
                        });
                        sExt.addTable([flHead, ...flBody], {
                            x: 0.5, y: cursorY + 0.34, w: 12.33,
                            colW: [1.1, 2.3, 1.5, 1.6, 1.6, 1.4, 2.83],
                            border: { type: 'solid', pt: 0.5, color: COLORS.border },
                            fontFace: FONT_FACE, fontSize: 9, rowH: 0.36
                        });
                        cursorY += 0.55 + (flBody.length + 1) * 0.36;
                    }

                    const blocks = [];
                    if (briefingObj.showRealTradeBrief !== false && e.item.realTradeBrief && e.item.realTradeBrief.enabled && e.item.realTradeBrief.body) {
                        blocks.push({ title: `📊 ${e.item.realTradeBrief.title || '국토부 실거래가 시세 비교'}`, body: cleanPlain(e.item.realTradeBrief.body) });
                    }
                    if (briefingObj.showCommercialBrief !== false && e.item.commercialBrief && e.item.commercialBrief.enabled && e.item.commercialBrief.body) {
                        blocks.push({ title: `🗺️ ${e.item.commercialBrief.title || '주변 상권 및 공백 업종 분석'}`, body: cleanPlain(e.item.commercialBrief.body) });
                    }
                    if (briefingObj.showFireSafetyBrief !== false && e.item.fireSafetyBrief && e.item.fireSafetyBrief.enabled && e.item.fireSafetyBrief.body) {
                        blocks.push({ title: `🔥 ${e.item.fireSafetyBrief.title || '소방 · 다중이용업 사전 확인서'}`, body: cleanPlain(e.item.fireSafetyBrief.body) });
                    }
                    if (briefingObj.showDistrictReport !== false && e.item.districtReport && e.item.districtReport.enabled && (e.item.districtReport.axis1 || e.item.districtReport.zone)) {
                        const savedDr = e.item.districtReport;
                        const dr = (!savedDr.manualEdited && typeof window.buildFactBasedBriefingReport === 'function')
                            ? (window.buildFactBasedBriefingReport(e.item, {
                                blindAddress: briefingObj.blindAddress !== false,
                                includeVat: briefingObj.includeVat !== false,
                                includeMaintVat: Boolean(briefingObj.includeMaintVat)
                            }) || savedDr)
                            : savedDr;
                        const drTxt = [dr.zone ? `권역: ${dr.zone}` : '', dr.axis1, dr.axis2, dr.axis3, dr.axis4].filter(Boolean).join('\n• ');
                        blocks.push({ title: '📍 입지 · 상권 핵심 브리핑', body: drTxt });
                    }

                    if (blocks.length > 0) {
                        renderBlockRow(sExt, blocks.slice(0, 2), cursorY);
                        for (let offset = 2; offset < blocks.length; offset += 2) {
                            pageCursor++;
                            const sCont = pptx.addSlide();
                            sCont.background = { color: COLORS.white };
                            addSlideChrome(
                                sCont,
                                `후보 ${e.idx + 1}. [#${e.item.propNo || '-'}] 심층 분석 계속 (소방 · 입지 브리핑)`,
                                '데이터 분석 (계속)',
                                pageCursor, totalPages, isInternal
                            );
                            renderBlockRow(sCont, blocks.slice(offset, offset + 2), 1.0);
                        }
                    }
                }
            }

            // ================================================================
            // OPTIONAL ATTACHED MEMOS SLIDE
            // ================================================================
            if (memos.length > 0) {
                pageCursor++;
                const sMemo = pptx.addSlide();
                sMemo.background = { color: COLORS.white };
                addSlideChrome(sMemo, '첨부 실무 안내 · 계약 체크포인트', '필수 안내', pageCursor, totalPages, isInternal);

                const showMemos = memos.slice(0, 3);
                const cardH = Math.min(1.85, (5.8 / showMemos.length) - 0.15);
                showMemos.forEach((m, mi) => {
                    const my = 1.0 + mi * (cardH + 0.18);
                    sMemo.addShape('roundRect', { x: 0.5, y: my, w: 12.33, h: cardH, fill: { color: COLORS.surface }, line: { color: COLORS.border, pt: 0.75 } });
                    sMemo.addText(`[${m.category || '안내'}] ${m.title || ''}`, {
                        x: 0.7, y: my + 0.1, w: 11.9, h: 0.32,
                        fontFace: FONT_FACE, fontSize: 11.5, bold: true, color: COLORS.navy
                    });
                    sMemo.addText(cleanPlain(m.plainText || m.content || '').slice(0, 360), {
                        x: 0.7, y: my + 0.45, w: 11.9, h: cardH - 0.55,
                        fontFace: FONT_FACE, fontSize: 9.5, color: COLORS.ink, valign: 'top'
                    });
                });
            }

            // ================================================================
            // FINAL CLOSING & STATUTORY CONTACT SLIDE
            // ================================================================
            pageCursor++;
            const sEnd = pptx.addSlide();
            sEnd.background = { color: COLORS.navy };
            sEnd.addShape('rect', { x: 0.7, y: 1.4, w: 1.6, h: 0.08, fill: { color: COLORS.gold } });

            if (!isInternal) {
                sEnd.addText('현장 임장 및 조건 협의 안내', {
                    x: 0.7, y: 1.7, w: 11.9, h: 0.7,
                    fontFace: FONT_FACE, fontSize: 28, bold: true, color: COLORS.white
                });
                sEnd.addText('마음에 드시는 후보 매물번호를 알려주시면 당일 계약 가능 여부 확인, 임대료·권리금 조건 협의 및 현장 투어 일정을 바로 잡아드리겠습니다.', {
                    x: 0.7, y: 2.55, w: 10.5, h: 0.85,
                    fontFace: FONT_FACE, fontSize: 13.5, color: 'CBD5E1'
                });

                sEnd.addShape('roundRect', { x: 0.7, y: 3.7, w: 11.93, h: 2.75, fill: { color: '0A2864' }, line: { color: '3B82F6', pt: 1 } });
                sEnd.addText('개업공인중개사 법정 표기 및 공식 채널', {
                    x: 1.0, y: 3.9, w: 11.3, h: 0.35,
                    fontFace: FONT_FACE, fontSize: 11.5, bold: true, color: 'FCD34D'
                });
                const officeLines = [
                    '• 중개사무소 명칭 : 최가네부동산공인중개사사무소   |   대표소장 : 최이명',
                    '• 사무소 소재지 : 대구광역시 수성구 수성동1가 72-3번지 (대구은행역 2번 출구)',
                    '• 개설등록번호 : 제27260-2024-00085호   |   매수신청대리인 등록번호 : 12-25-21',
                    '• 대표 상담전화 : 010-3548-4000 / 053-746-7114',
                    '• 공식 웹사이트 : https://www.choi114.com/   |   공식 블로그 : 최가네부동산로그'
                ].join('\n');
                sEnd.addText(officeLines, {
                    x: 1.0, y: 4.35, w: 11.3, h: 1.9,
                    fontFace: FONT_FACE, fontSize: 12, color: COLORS.white, lineSpacingMultiple: 1.35
                });
            } else {
                sEnd.addText('내부 검토 및 후속 진행 체크리스트', {
                    x: 0.7, y: 1.8, w: 11.9, h: 0.7,
                    fontFace: FONT_FACE, fontSize: 28, bold: true, color: COLORS.white
                });
                const checks = [
                    '1. 1순위 후보 매물 선정 및 현장 실사 일정 확정',
                    '2. 건축물대장 용도·위반건축물 여부 및 건물 관리규약(업종 제한) 최종 검증',
                    '3. 등기부등본 권리관계(근저당·신탁·압류) 및 원상복구·렌트프리 특약 조건 협의'
                ].join('\n\n');
                sEnd.addText(checks, {
                    x: 0.7, y: 2.9, w: 11.5, h: 2.6,
                    fontFace: FONT_FACE, fontSize: 14, color: 'E2E8F0'
                });
            }

            const safeCustomer = customerName.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 24) || 'VIP';
            const suffix = isInternal ? '내부보고용' : '최가네공식';
            const fileName = `매물브리핑_${safeCustomer}_${suffix}_${dateStr.replace(/[^0-9]/g, '').slice(0, 8) || 'today'}.pptx`;

            await pptx.writeFile({ fileName });
            bpToast(`✅ "${fileName}" PPTX 파일 다운로드가 완료되었습니다! (총 ${totalPages}슬라이드)`);
            return true;
        } catch (err) {
            console.error('[briefing-pptx]', err);
            bpToast(`⚠️ PPTX 생성 오류: ${err && err.message ? err.message : '알 수 없는 오류'}`);
            return false;
        } finally {
            if (triggerBtn) {
                triggerBtn.disabled = false;
                triggerBtn.innerHTML = origHtml;
            }
        }
    }
    window.exportBriefingObjectToPptx = exportBriefingObjectToPptx;

    // Entry point 1: Admin Briefing Editor (current unsaved/saved briefing)
    window.exportCurrentBriefingToPptx = async function (mode = 'branded', triggerBtn = null) {
        if (typeof window.getCurrentBriefingForPptx === 'function') {
            const pack = window.getCurrentBriefingForPptx();
            if (pack && pack.briefing) {
                return await exportBriefingObjectToPptx(pack.briefing, { mode, memos: pack.memos || [], triggerBtn });
            }
        }
        bpToast('현재 편집 중인 브리핑 정보를 불러오지 못했습니다.');
        return false;
    };

    // Entry point 2: Admin Saved Briefing List card
    window.exportSavedBriefingToPptx = async function (briefingId, mode = 'branded', triggerBtn = null) {
        if (typeof window.getSavedBriefingForPptx === 'function') {
            const pack = window.getSavedBriefingForPptx(briefingId);
            if (pack && pack.briefing) {
                return await exportBriefingObjectToPptx(pack.briefing, { mode, memos: pack.memos || [], triggerBtn });
            }
        }
        bpToast('해당 브리핑 보드를 찾지 못했습니다.');
        return false;
    };
})();
