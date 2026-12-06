// =========================================================================
// 최가네부동산공인중개사사무소 카드뉴스 & PNG 자동 생성 엔진 (cardnews-generator.js v2)
// - 제작한 카드뉴스 보관함 (목록 · 추가 · 저장 · 복제 · 삭제 / GitHub + localStorage 동기화)
// - 1p~8p 모든 텍스트 100% 자유 수정 (슬라이드별 전체 편집기 + 카드 위 직접 수정 양방향 동기화)
// - Pretendard 네이티브 렌더링 (한글 단어 끊김 방지, tabular-nums)
// - posts.json 18~19종 법정 필수 기재사항 자동 반영 & 실시간 과태료 안전 검증
// - 인스타 4:5 (1080x1350) + 블로그 1:1 (1080x1080) PNG / ZIP 자동 추출 (AI 한도 0)
// =========================================================================
(function () {
    'use strict';

    const LIBRARY_LOCAL_KEY = 'choi_cardnews_library_v1';
    const LIBRARY_GH_PATH = 'data/cardnews.json';

    const BROKER = {
        office: '최가네부동산공인중개사사무소',
        shortOffice: '최가네부동산',
        rep: '최이명',
        phone: '010-3548-4000',
        tel: '053-746-7114',
        address: '대구광역시 수성구 수성동1가 72-3번지',
        regNo: '27260-2024-00085',
        regNoFull: '제27260-2024-00085호',
        auctionReg: '12-25-21',
        website: 'choi114.com',
        insta: '@cym10003',
        blogName: '최가네부동산로그',
        trustLine1: '대구지방고용노동청 · 대형법인 ·',
        trustLine2: '병의원 · 대형학원 다수 중개 실적'
    };

    const PRICE_KEYWORDS = ['보증금', '월세', '매매가', '관리비', '권리금', '분양가', '전세가'];

    const SLIDE_META = [
        { key: '01_cover', short: '1p', label: '1p 표지' },
        { key: '02_specs_summary', short: '2p', label: '2p 핵심 요약' },
        { key: '03_location', short: '3p', label: '3p 입지·노출' },
        { key: '04_facilities', short: '4p', label: '4p 시설·옵션' },
        { key: '05_space_plan', short: '5p', label: '5p 공간·업종' },
        { key: '06_insight', short: '6p', label: '6p 인사이트' },
        { key: '07_legal_details', short: '7p', label: '7p 상세 정보' },
        { key: '08_cta', short: '8p', label: '8p 상담 문의' }
    ];

    const PHOTO_SLOTS = [
        { id: 'cover', label: '표지 / 외관 (1p · 3p)' },
        { id: 'showroom', label: '메인 쇼룸 (2p · 6p)' },
        { id: 'parking', label: '주차 / 주변 (3p)' },
        { id: 'hall', label: '내부 메인홀 (4p 상)' },
        { id: 'elev', label: '엘리베이터 / 동선 (4p 중)' },
        { id: 'bathroom', label: '화장실 / 부대시설 (4p 하)' },
        { id: 'office', label: '업무 / 넓은 홀 (5p 좌)' },
        { id: 'meeting', label: '회의 / 상담공간 (5p 우)' }
    ];

    const ICONS = {
        pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s-7-6.5-7-12a7 7 0 1 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="10" r="2.6"/></svg>',
        layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 2 8.5 12 14 22 8.5 12 3"/><polyline points="2 13.5 12 19 22 13.5"/><polyline points="2 18 12 23 22 18"/></svg>',
        won: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M7.5 8.5L9.5 16l2.5-6 2.5 6 2-7.5"/><path d="M6.8 11.8h10.4"/></svg>',
        doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
        bldg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10 21v-3h4v3"/></svg>',
        store: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v8h14v-8"/><path d="M10 20v-5h4v5"/></svg>',
        car: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l2-5h10l2 5"/><rect x="3" y="13" width="18" height="5" rx="1.5"/><circle cx="7.5" cy="18" r="1.5"/><circle cx="16.5" cy="18" r="1.5"/></svg>',
        key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M11 12l8-8m-3 0h3v3m-5 2l2 2"/></svg>',
        phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
        shield: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3zm-1.2 13.4L7.4 12l1.4-1.4 2 2 4.4-4.4 1.4 1.4-5.8 5.8z"/></svg>'
    };

    const state = {
        posts: [],
        listings: [],
        library: [], // Saved card news projects [{ projectId, projectName, postId, listingNo, updatedAt, coverThumb, data }]
        activeProjectId: null,
        currentPost: null,
        data: null,
        ratio: '4x5',
        activeEditSlide: 0, // 0..7
        includeBuildingPhotos: true,
        editable: true, // 카드 위 직접 클릭 수정 기본 활성화!
        activePhotoSlot: 'cover',
        dataUriCache: new Map(),
        fontEmbedCss: undefined,
        isExporting: false,
        isSaving: false,
        dirty: false
    };

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function utf8ToBase64(str) {
        const bytes = new TextEncoder().encode(str);
        let bin = '';
        bytes.forEach(b => { bin += String.fromCharCode(b); });
        return btoa(bin);
    }

    function base64ToUtf8(b64) {
        const bin = atob(String(b64 || '').replace(/\s+/g, ''));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new TextDecoder().decode(bytes);
    }

    function deepClone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    function formatKoreanMoney(raw) {
        return String(raw || '').trim().replace(/(?<!\d)(\d{4,})(만원|원)/g, (_, num, unit) => {
            return Number(num).toLocaleString('ko-KR') + unit;
        });
    }

    function formatTimeLabel(ts) {
        if (!ts) return '';
        const d = new Date(ts);
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const hh = String(d.getHours()).padStart(2, '0');
        const mi = String(d.getMinutes()).padStart(2, '0');
        return `${mm}.${dd} ${hh}:${mi}`;
    }

    function extractListingNo(post) {
        const text = `${post.title || ''}\n${post.content || ''}`;
        const m = text.match(/매물번호\s*[:：]\s*(\d+)/);
        if (m) return m[1];
        if (typeof window.getPropertyDisplayNumber === 'function') {
            return String(window.getPropertyDisplayNumber(post) || '');
        }
        return String(post.id || '').slice(-4);
    }

    function extractImages(content) {
        const out = [];
        const re = /!\[([^\]]*)\]\((https?:\/\/[^\)]+)\)/g;
        let m;
        while ((m = re.exec(content || '')) !== null) {
            const url = m[2];
            const fname = url.split('/').pop().split('?')[0];
            out.push({ alt: m[1], url, fname });
        }
        return out;
    }

    function findRelatedBuildingPhotos(posts, post) {
        const coords = post.coordinates;
        if (!Array.isArray(coords) || coords.length !== 2) return {};
        const myImgs = extractImages(post.content);
        const stamps = new Set();
        myImgs.forEach(im => {
            const m = im.fname.match(/(20\d{6}_\d{4})/);
            if (m) stamps.add(m[1]);
        });
        if (!stamps.size) return {};

        const related = {};
        for (const other of posts) {
            if (String(other.id) === String(post.id) || other.isPrivate) continue;
            const oc = other.coordinates;
            if (!Array.isArray(oc) || oc.length !== 2) continue;
            if (Math.abs(oc[0] - coords[0]) > 0.0005 || Math.abs(oc[1] - coords[1]) > 0.0005) continue;
            const oImgs = extractImages(other.content);
            const matched = oImgs.some(im => Array.from(stamps).some(st => im.fname.includes(st)));
            if (!matched) continue;
            const fromNo = extractListingNo(other);
            for (const im of oImgs) {
                const fn = im.fname;
                if (fn.endsWith('_01.jpg') && !related.exterior) {
                    related.exterior = { ...im, fromListing: fromNo, tag: `외관 (#${fromNo})` };
                } else if (fn.endsWith('_10.jpg') && !related.parking) {
                    related.parking = { ...im, fromListing: fromNo, tag: `주차장 (#${fromNo})` };
                } else if (fn.endsWith('9531_02.jpg') && !related.bathroom) {
                    related.bathroom = { ...im, fromListing: fromNo, tag: `화장실 (#${fromNo})` };
                } else if (/_\d{6}_02\.jpg$/.test(fn) && !related.bathroom) {
                    related.bathroom = { ...im, fromListing: fromNo, tag: `화장실 (#${fromNo})` };
                }
            }
        }
        return related;
    }

    function verifyLegalSpecsFromList(specs, isSale) {
        const specMap = {};
        (specs || []).forEach(sp => {
            const k = (sp.rawKey || sp.key || '').trim();
            const v = (sp.value || '').trim();
            if (k && v) {
                specMap[k] = v;
                if (k.includes('위치')) specMap['위치'] = v;
                if (k.includes('주차')) specMap['주차'] = v;
            }
        });
        const warnings = [];
        const checks = [
            ['위치', ['위치', '소재지', '위치(소재지)']],
            ['면적', ['면적', '전용면적', '연면적']],
            ['방 수', ['방 수']],
            ['욕실 수', ['욕실 수']],
            ['주차', ['주차', '주차대수']],
            ['총 층수', ['총 층수']],
            ['해당 층수', ['해당 층수']],
            ['방향', ['방향']],
            ['중개대상물 종류', ['중개대상물 종류']],
            ['사용승인일', ['사용승인일']],
            ['거래형태', ['거래형태']],
            ['입주가능일', ['입주가능일']]
        ];
        if (isSale) {
            checks.push(['매매가', ['매매가']]);
        } else {
            checks.push(['보증금', ['보증금']], ['월세', ['월세']], ['공용관리비', ['공용관리비', '관리비']]);
        }
        for (const [label, keys] of checks) {
            if (!keys.some(k => specMap[k])) {
                warnings.push(`필수 항목 누락 의심: ${label}`);
            }
        }
        const dir = specMap['방향'] || '';
        if (dir && !dir.includes('기준')) {
            warnings.push(`방향 기준점 미기재 주의: "${dir}" (예: 건물 1층 주출입구 기준)`);
        }
        return warnings;
    }

    function parseListingData(posts, post, includeBuildingPhotos) {
        const content = post.content || '';
        const title = post.title || '';
        const listingNo = extractListingNo(post);

        let infoSection = content;
        const mStart = content.match(/매물정보/);
        const mEnd = content.match(/⭐\s*매물특징|주요중개\s*이력/);
        if (mStart) {
            const sIdx = mStart.index;
            const eIdx = mEnd && mEnd.index > sIdx ? mEnd.index : content.length;
            infoSection = content.slice(sIdx, eIdx);
        }

        const specs = [];
        const specMap = {};
        const specRe = /✅\s*([^:\n]+?)\s*[:：]\s*([^\n]+)/g;
        let sm;
        while ((sm = specRe.exec(infoSection)) !== null) {
            const key = sm[1].trim();
            const val = formatKoreanMoney(sm[2].trim());
            specs.push({ key, value: val });
            specMap[key] = val;
        }

        const features = [];
        const featRe = /🔎\s*([^\n]+)/g;
        let fm;
        while ((fm = featRe.exec(content)) !== null) {
            if (fm[1].trim()) features.push(fm[1].trim());
        }

        function extractSection(re) {
            const m = content.match(re);
            if (!m) return '';
            const rest = content.slice(m.index + m[0].length).replace(/^[\s\r\n"“']+/, '');
            return rest.split(/\n\n/)[0].trim().replace(/^["“”']+|["“”']+$/g, '').replace(/\s+/g, ' ');
        }
        const insightPara = extractSection(/(?:최가네부동산의|최소장의)\s*전문가\s*인사이트/);

        const ownImgs = extractImages(content).map((im, i) => ({ ...im, tag: `매물 사진 #${i + 1}` }));
        const related = includeBuildingPhotos ? findRelatedBuildingPhotos(posts, post) : {};
        const gallery = [];
        const seenUrl = new Set();
        ['exterior', 'parking', 'bathroom'].forEach(rk => {
            if (related[rk] && !seenUrl.has(related[rk].url)) {
                gallery.push(related[rk]);
                seenUrl.add(related[rk].url);
            }
        });
        ownImgs.forEach(im => {
            if (!seenUrl.has(im.url)) {
                gallery.push(im);
                seenUrl.add(im.url);
            }
        });

        const pickOwn = (idx) => {
            if (!ownImgs.length) return '';
            return ownImgs[Math.min(idx, ownImgs.length - 1)].url;
        };
        const nOwn = ownImgs.length;
        const images = {
            cover: (related.exterior && related.exterior.url) || pickOwn(0),
            showroom: nOwn >= 10 ? pickOwn(9) : pickOwn(0),
            hall: nOwn >= 6 ? pickOwn(5) : pickOwn(1),
            elev: nOwn >= 3 ? pickOwn(2) : pickOwn(1),
            office: nOwn >= 11 ? pickOwn(10) : pickOwn(Math.max(0, nOwn - 2)),
            meeting: nOwn >= 12 ? pickOwn(11) : pickOwn(Math.max(0, nOwn - 1)),
            parking: (related.parking && related.parking.url) || pickOwn(Math.min(7, Math.max(0, nOwn - 1))),
            bathroom: (related.bathroom && related.bathroom.url) || pickOwn(Math.min(3, Math.max(0, nOwn - 1))),
            agent: 'agent.jpg'
        };

        const tradeType = specMap['거래형태'] || '';
        const isSale = tradeType.includes('매매') || Boolean(specMap['매매가']);
        const locationFull = specMap['위치'] || post.address || '';
        const locationShort = locationFull.replace('대구광역시 ', '대구 ').trim();
        const areaRaw = specMap['면적'] || specMap['전용면적'] || specMap['연면적'] || '';
        const pyMatch = areaRaw.match(/약?\s*([\d,.]+평)/);
        const pyShort = pyMatch ? `약 ${pyMatch[1]}` : areaRaw;

        const deposit = specMap['보증금'] || '';
        const rent = specMap['월세'] || '';
        const salePrice = specMap['매매가'] || '';
        const commonFee = specMap['공용관리비'] || '';
        const indivFee = specMap['개별관리비'] || '';
        const premium = specMap['권리금(시설비)'] || '';
        const approvalDate = specMap['사용승인일'] || '';
        const direction = specMap['방향'] || '';
        const usage = specMap['중개대상물 종류'] || '';
        const moveIn = specMap['입주가능일'] || '';
        const parkingReg = specMap['주차'] || '';
        const elevator = specMap['엘리베이터'] || '';
        const targetFloors = specMap['해당 층수'] || '';
        const bathCnt = specMap['욕실 수'] || '';

        const actualParkM = features.join('\n').match(/주차\s*(?:현황상\s*)?(약?\s*\d+대[^,\n]*)/);
        const actualParkNote = actualParkM ? actualParkM[1].trim() : '';
        let parkingDisplay = parkingReg;
        if (actualParkNote && !parkingReg.includes('현황')) {
            const numM = actualParkNote.match(/(\d+대)/);
            if (numM && numM[1] !== parkingReg) {
                parkingDisplay = `${parkingReg} (현황 약 ${numM[1]} 가능)`;
            }
        }

        const enrichedSpecs = specs.map(sp => {
            const k = sp.key;
            let v = sp.value;
            let label = k;
            if (k === '위치') label = '위치(소재지)';
            else if (k === '주차') {
                label = '주차대수';
                v = parkingDisplay;
            } else if (k === '월세' && v.includes('부가세별도') && !v.includes('(')) {
                v = v.replace(' 부가세별도', ' (부가세별도)');
            } else if (k === '방향' && v.includes('(') && !v.includes(' (')) {
                v = v.replace('(', ' (');
            } else if (k === '중개대상물 종류') {
                v = v.replace(/,\s*\(/, '\n(').replace('건축물 대장상', '건축물대장상');
            }
            return { key: label, value: v, rawKey: k };
        });

        let recBiz = '기업 단독 사옥 · 브랜드 플래그십 매장 · 대형 오피스';
        for (const f of features) {
            const rm = f.match(/추천업종\s*[:：]\s*(.+)/);
            if (rm) { recBiz = rm[1].trim(); break; }
        }
        if (content.includes('건설·제조·IT')) {
            recBiz = '기업 단독 사옥(건설·제조·IT·유통·의료기기) · 가구/가전 전시장 · 브랜드 매장';
        }

        let floorShort = '';
        if (areaRaw.includes('1~3층') || (targetFloors.includes('1층') && targetFloors.includes('3층'))) {
            floorShort = '1~3층';
        } else if (targetFloors) {
            floorShort = targetFloors.replace(/지상\s*/g, '');
        }
        const isWhole = title.includes('통건물') || content.includes('통임대') || content.includes('단독');
        const line2Accent = isSale ? (floorShort || '단독 통건물') : (floorShort || '프리미엄');
        const line2Main = isSale
            ? (isWhole ? '상가건물 · 사옥 매매' : '상업용 매매')
            : (isWhole ? '단독 통건물 사옥' : (title.includes('사무실') ? '대형 오피스 · 상가' : '상가 · 사무실 임대'));

        const stM = (title + ' ' + content).match(/([가-힣]+역\s*초역세권|[가-힣]+역\s*인근|[가-힣]+역)/);
        const rdM = (title + ' ' + content).match(/(달구벌대로변|달구벌대로|동대구로|범어로|수성로)/);
        const subTags = [];
        if (stM) subTags.push(stM[1].trim());
        if (rdM) subTags.push(rdM[1] === '달구벌대로' ? '달구벌대로변' : rdM[1]);
        if (pyShort) subTags.push(pyShort);
        if (premium.includes('무권리')) subTags.push('무권리');
        else if (isSale && title.includes('명도가능')) subTags.push('명도 가능');

        let priceText = '';
        if (isSale) {
            priceText = `매매가 ${salePrice} (${pyShort} · 공용관리비 ${commonFee || '없음'})`;
        } else {
            const depShort = deposit.replace('억원', '억').replace('만원', '만');
            const rentShort = rent.replace(/\s*부가세별도.*/, '').replace('만원', '만').trim();
            const feeShort = commonFee === '없음' ? '0원' : (commonFee || '별도');
            priceText = `보증금 ${depShort} / 월세 ${rentShort} (부가세별도 · 공용관리비 ${feeShort})`;
        }

        const rentClean = rent.replace(/\s*부가세별도.*/, '').trim();
        const usageShort = usage.replace(/,?\s*\(건축물[^)]*\)/g, '').trim().replace(/,$/, '');

        const s2Cards = [
            { label: '위치(소재지)', value: `${locationFull}\n(${(subTags[0] || '핵심 입지')})` },
            { label: '면적', value: areaRaw.replace(/,\s*/, '\n') },
            {
                label: isSale ? '매매가 · 거래형태' : '임대료 · 거래형태',
                value: isSale
                    ? `매매가 ${salePrice}\n(${tradeType || '매매계약'})`
                    : `보증금 ${deposit} / 월세 ${rentClean}\n(임대차 월세 · 부가세별도)`
            },
            { label: '관리비 · 권리금', value: `공용관리비 ${commonFee || '없음'} ·\n${premium || '협의'}` },
            { label: '승인일 · 방향', value: `${approvalDate} 사용승인\n${direction}` },
            { label: '입주 · 용도', value: `${moveIn} ·\n${usageShort}` }
        ];

        const s3Points = [];
        if (content.includes('고산역') && content.includes('수성IC')) {
            s3Points.push({ title: '고산역 · 수성IC 바로 인접', desc: '대구 2호선 고산역 도보권·수성IC 인접, 대구·경산 차량 이동 편리' });
        } else if (stM || rdM) {
            s3Points.push({ title: '대로변 · 역세권 위치', desc: `${locationFull} 중심 구간, 대중교통·차량 접근 모두 수월` });
        } else {
            s3Points.push({ title: '접근성 좋은 위치', desc: `${locationFull} 인근으로 고객·직원 방문이 편한 자리` });
        }
        if (content.includes('고속도로')) {
            s3Points.push({ title: '외벽 · 옥상 간판 단독 사용', desc: '타 업종 간섭 없이 건물 전체 간판 활용, 고속도로에서도 건물 노출' });
        } else {
            s3Points.push({ title: '대로변 전면 노출', desc: '차량·보행 통행량이 많아 간판 노출이 좋은 자리' });
        }
        const parkNumM = actualParkNote.match(/(\d+대)/);
        s3Points.push({
            title: '주차 여건 우수',
            desc: `대장상 ${parkingReg || '협의'}${parkNumM ? ` / 현황 약 ${parkNumM[1]} 주차 가능` : ''}, 직원·방문객 주차 부담 적음`
        });

        const acM = content.match(/천장형\s*냉난방기\s*(\d+대(?:\([^)]+\))?)/);
        const s4Items = [
            content.includes('인테리어')
                ? { num: '01', title: '내부 인테리어 완료', desc: '별도 철거 없이 바로 입주 가능' }
                : { num: '01', title: '깔끔한 내부 상태', desc: '바로 입주해 쓰기 좋은 구조' },
            acM
                ? {
                    num: '02',
                    title: `천장형 냉난방기 ${acM[1].replace(/\([^)]+\)/, '').trim()}`,
                    desc: content.includes('각층 3대') ? '1~3층 각 층 3대씩 설치 완료' : '전 구역 냉난방기 설치 완료'
                }
                : { num: '02', title: '기본 설비 완료', desc: '전기·수도·냉난방 기본 설비 갖춤' },
            elevator && elevator !== '없음'
                ? { num: '03', title: `엘리베이터 ${elevator} 운행`, desc: '전 층 이동 편리' }
                : { num: '03', title: '편리한 출입 동선', desc: '방문객·직원 출입이 편한 구조' },
            content.includes('호텔식') && bathCnt
                ? { num: '04', title: `분리형 화장실 ${(bathCnt.match(/\d+개/) || [bathCnt])[0]}`, desc: '2층 남녀 분리 화장실 설치' }
                : { num: '04', title: bathCnt ? `화장실 ${bathCnt.split('(')[0].trim()}` : '즉시 입주 가능', desc: bathCnt ? `관리 상태 양호 (${bathCnt})` : (moveIn || '일정 협의 가능') }
        ];

        const perFloorM = content.match(/각\s*층\s*(?:면적\s*)?(약?\s*[\d.]+평\s*\([\d.]+㎡\))/);
        let s5;
        if (perFloorM) {
            const pPy = (perFloorM[1].match(/[\d.]+평/) || [''])[0];
            const pSq = (perFloorM[1].match(/\([\d.]+㎡\)/) || [''])[0];
            s5 = {
                badge: '04  |  공간 활용 · 추천 업종',
                head1: '층별 약',
                headAccent: pPy,
                head2: `${pSq} 층별 활용 예시`,
                cols: [
                    { floor: '1F', sub: `(약 ${pPy})`, desc: '전시장 · 매장 · 접수 데스크 · 고객 대기 공간' },
                    { floor: '2F', sub: `(약 ${pPy})`, desc: '상담실 · 전시 공간 또는 사무실 (화장실 2개)' },
                    { floor: '3F', sub: `(약 ${pPy})`, desc: '본사 사무실 · 대표실 · 회의실 · 지원 공간' }
                ],
                recLabel: '추천 업종',
                recBiz
            };
        } else {
            s5 = {
                badge: '04  |  공간 활용 · 추천 업종',
                head1: '전용',
                headAccent: pyShort.replace('약 ', ''),
                head2: '공간 배치 예시',
                cols: [
                    { floor: 'ZONE 1', sub: '응대 공간', desc: '접수 데스크 · 고객 대기실 · 전시장' },
                    { floor: 'ZONE 2', sub: '메인 공간', desc: '업무 · 영업 · 진료 메인 홀' },
                    { floor: 'ZONE 3', sub: '지원 공간', desc: '대표실 · 회의실 · 창고 및 휴게실' }
                ],
                recLabel: '추천 업종',
                recBiz
            };
        }

        const qM = insightPara.match(/'([^']{15,90})'/);
        const quote = qM ? qM[1] : (insightPara ? insightPara.split('.')[0].slice(0, 88) : `${locationShort}에서 위치·주차·내부 상태를 함께 갖춘 실매물입니다.`);
        const dongToken = locationShort.split(/\s+/).pop() || locationShort;

        const kpis = [
            {
                big: (premium.includes('무권리') || commonFee === '없음') ? '0원' : (commonFee || '실속'),
                desc: (premium.includes('무권리') && commonFee === '없음') ? '바닥 권리금 · 공용관리비 없음' : `권리금 ${premium || '협의'} · 공용관리비 ${commonFee || '확인'}`
            },
            {
                big: pyShort.replace('약 ', ''),
                desc: isWhole ? `${floorShort || targetFloors} 전 층 단독 사용 가능` : `${targetFloors} 반듯한 사각 구조`
            },
            {
                big: moveIn.includes('즉시') ? '즉시 입주' : (moveIn || '협의 입주'),
                desc: acM ? '인테리어 · 냉난방기 완비, 빠른 입주 가능' : '내부 상태 깔끔해 바로 입주 가능'
            }
        ];

        return {
            id: String(post.id || ''),
            listingNo,
            title,
            date: post.date || '',
            isSale,
            relatedUsed: Object.entries(related).map(([k, v]) => `${k}(#${v.fromListing})`),
            gallery,
            images,
            specs: enrichedSpecs,
            s1: {
                ribbonLeft: `${BROKER.shortOffice} 추천 매물`,
                ribbonRight: `매물번호 ${listingNo}`,
                line1: locationShort,
                line2Accent,
                line2Main,
                subTags: subTags.join(' · '),
                priceText,
                swipeText: '밀어서 보기 →',
                siteText: BROKER.website
            },
            s2: {
                badgeNum: '01',
                badgeLabel: '핵심 조건 요약',
                subNo: `매물번호 ${listingNo}`,
                titleAccent: '핵심 조건',
                titleMain: '한눈에 보기',
                cards: s2Cards,
                footLeft: `개별관리비 ${indivFee || '실비정산'}`,
                footRight: `${targetFloors} ${isWhole ? '전 층 단독 사용' : '즉시 상담 가능'}`
            },
            s3: {
                badgeNum: '02',
                badgeLabel: '입지 · 노출 강점',
                titleTop: content.includes('고속도로') ? '달구벌대로 + 고속도로' : `${locationShort} 입지 요약`,
                titleBotNavy: content.includes('고속도로') ? '이중 노출' : '유동인구 ·',
                titleBotGold: content.includes('고속도로') ? '전면 간판 노출' : '대로변 가시성',
                points: s3Points,
                footerOffice: BROKER.office,
                footerDesc: '대구 상업용 부동산 전문'
            },
            s4: {
                badgeNum: '03',
                badgeLabel: '시설 · 옵션',
                titleTop: '초기 공사비 줄이는',
                titleBot: approvalDate >= '2020' ? '준신축 내부 컨디션' : '깔끔한 내부 컨디션',
                items: s4Items,
                footerOffice: BROKER.office,
                footerDesc: '대구 상업용 부동산 전문'
            },
            s5,
            s6: {
                badgeNum: '05',
                badgeLabel: '현장 핵심 정리',
                title1: `왜 ${dongToken}`,
                title2: `${listingNo}번`,
                title3: isWhole ? '단독 통건물인가?' : '추천 매물인가?',
                quote,
                kpis
            },
            s7: {
                tag: '06  |  공인중개사법 표시·광고 의무 기재사항',
                title: `매물번호 ${listingNo} 상세 정보`,
                footerLine1: `${BROKER.office}  |  대표 ${BROKER.rep}  |  ${BROKER.phone}`,
                footerLine2: `${BROKER.address}  |  등록번호 ${BROKER.regNo}  |  매수신청대리인 ${BROKER.auctionReg}`
            },
            s8: {
                pill: '상가 · 사무실 · 사옥 중개 전문',
                subNo: `매물번호 ${listingNo}`,
                headline: '현장 투어 ·\n맞춤 상담',
                repPrefix: `${BROKER.shortOffice} 대표소장`,
                repName: BROKER.rep,
                phone: BROKER.phone,
                tel: `(유선 ${BROKER.tel})`,
                ch1Label: '지도로 보는 실매물',
                ch1Val: BROKER.website,
                ch2: `인스타 ${BROKER.insta}`,
                ch3Label: '네이버 블로그',
                ch3Val: BROKER.blogName,
                trustLine1: BROKER.trustLine1,
                trustLine2: BROKER.trustLine2,
                legal1: `${BROKER.office}  |  대표 ${BROKER.rep}`,
                legal2: BROKER.address,
                legal3: `등록번호 ${BROKER.regNoFull}  |  매수신청대리인 ${BROKER.auctionReg}`
            }
        };
    }

    // ================= PERSISTENT CARD NEWS LIBRARY (GitHub + localStorage) =================
    async function loadLibrary() {
        let remoteItems = null;
        try {
            if (typeof window.loadConfig === 'function') {
                const cfg = await window.loadConfig();
                if (cfg && cfg.github_token && cfg.github_owner && cfg.github_repo) {
                    const url = `https://api.github.com/repos/${cfg.github_owner}/${cfg.github_repo}/contents/${LIBRARY_GH_PATH}?t=${Date.now()}`;
                    const res = await fetch(url, {
                        headers: {
                            'Accept': 'application/vnd.github.v3+json',
                            'Authorization': `token ${cfg.github_token}`
                        },
                        cache: 'no-store'
                    });
                    if (res.ok) {
                        const json = await res.json();
                        const parsed = JSON.parse(base64ToUtf8(json.content));
                        if (parsed && Array.isArray(parsed.items)) remoteItems = parsed.items;
                    }
                }
            }
        } catch (err) {
            console.warn('[cardnews] remote library load skipped:', err);
        }

        let localItems = [];
        try {
            const raw = localStorage.getItem(LIBRARY_LOCAL_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.items)) localItems = parsed.items;
            }
        } catch (_) {}

        if (remoteItems && remoteItems.length) {
            state.library = remoteItems;
            try { localStorage.setItem(LIBRARY_LOCAL_KEY, JSON.stringify({ updatedAt: Date.now(), items: remoteItems })); } catch (_) {}
        } else {
            state.library = localItems;
        }
    }

    async function persistLibraryToStorage() {
        const payload = { updatedAt: Date.now(), items: state.library };
        try {
            localStorage.setItem(LIBRARY_LOCAL_KEY, JSON.stringify(payload));
        } catch (err) {
            console.warn('[cardnews] localStorage save failed:', err);
        }

        let syncedCloud = false;
        try {
            if (typeof window.loadConfig === 'function') {
                const cfg = await window.loadConfig();
                if (cfg && cfg.github_token && cfg.github_owner && cfg.github_repo) {
                    const apiUrl = `https://api.github.com/repos/${cfg.github_owner}/${cfg.github_repo}/contents/${LIBRARY_GH_PATH}`;
                    let sha = null;
                    const getRes = await fetch(`${apiUrl}?t=${Date.now()}`, {
                        headers: {
                            'Accept': 'application/vnd.github.v3+json',
                            'Authorization': `token ${cfg.github_token}`
                        },
                        cache: 'no-store'
                    });
                    if (getRes.ok) {
                        const existing = await getRes.json();
                        sha = existing.sha || null;
                    }
                    const body = {
                        message: `chore(cardnews): save cardnews library (${state.library.length} items)`,
                        content: utf8ToBase64(JSON.stringify(payload, null, 2))
                    };
                    if (sha) body.sha = sha;
                    const putRes = await fetch(apiUrl, {
                        method: 'PUT',
                        headers: {
                            'Accept': 'application/vnd.github.v3+json',
                            'Authorization': `token ${cfg.github_token}`,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify(body)
                    });
                    if (putRes.ok) syncedCloud = true;
                }
            }
        } catch (err) {
            console.warn('[cardnews] GitHub sync failed (local saved):', err);
        }
        return syncedCloud;
    }

    async function saveCurrentProject(asCopy = false) {
        if (!state.data || state.isSaving) return;
        if (document.activeElement && document.activeElement.hasAttribute('data-edit-path')) {
            document.activeElement.blur();
        }
        state.isSaving = true;
        try {
            const nameInput = document.getElementById('cn-project-name');
            const defaultName = `[#${state.data.listingNo}] ${state.data.s1.line1} ${state.data.s1.line2Accent} ${state.data.s1.line2Main}`.trim();
            const rawName = (nameInput && nameInput.value.trim()) || defaultName;
            const projectName = asCopy ? `${rawName} (사본)` : rawName;

            const snapshot = deepClone(state.data);
            // 용량 최적화: data URI 캐시가 아니라 원본 URL 저장
            const existingIdx = asCopy ? -1 : state.library.findIndex(x => x.projectId === state.activeProjectId);
            const item = {
                projectId: (existingIdx >= 0) ? state.activeProjectId : `cn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                projectName,
                postId: state.data.id,
                listingNo: state.data.listingNo,
                coverThumb: state.data.images.cover || '',
                updatedAt: Date.now(),
                data: snapshot
            };

            if (existingIdx >= 0) {
                state.library.splice(existingIdx, 1);
            }
            state.library.unshift(item);
            state.activeProjectId = item.projectId;
            state.dirty = false;
            if (nameInput) nameInput.value = item.projectName;

            renderLibraryList();
            const synced = await persistLibraryToStorage();
            showToast(synced ? '✅ 보관함에 저장 및 클라우드 동기화 완료!' : '✅ 보관함에 저장되었습니다 (브라우저 로컬 저장)');
        } finally {
            state.isSaving = false;
        }
    }

    function openProjectFromLibrary(projectId) {
        const item = state.library.find(x => x.projectId === projectId);
        if (!item || !item.data) return;
        state.activeProjectId = item.projectId;
        state.data = deepClone(item.data);
        state.currentPost = state.posts.find(p => String(p.id) === String(item.postId)) || null;
        state.dirty = false;

        const nameInput = document.getElementById('cn-project-name');
        if (nameInput) nameInput.value = item.projectName || '';
        const searchInput = document.getElementById('cn-listing-search');
        if (searchInput) searchInput.value = item.listingNo || '';
        populateListingSelect('');
        const selectEl = document.getElementById('cn-listing-select');
        if (selectEl && item.postId) selectEl.value = String(item.postId);

        refreshAllViews();
        showToast(`📂 "${item.projectName}" 불러옴`);
    }

    async function deleteProjectFromLibrary(projectId) {
        const item = state.library.find(x => x.projectId === projectId);
        if (!item) return;
        if (!window.confirm(`"${item.projectName}" 카드뉴스를 보관함에서 삭제할까요?`)) return;
        state.library = state.library.filter(x => x.projectId !== projectId);
        if (state.activeProjectId === projectId) state.activeProjectId = null;
        renderLibraryList();
        await persistLibraryToStorage();
        showToast('🗑️ 보관함에서 삭제했습니다.');
    }

    function startNewProjectFromPost(post) {
        if (!post) return;
        state.activeProjectId = null;
        state.currentPost = post;
        state.data = parseListingData(state.posts, post, state.includeBuildingPhotos);
        state.dirty = false;

        const nameInput = document.getElementById('cn-project-name');
        if (nameInput) {
            nameInput.value = `[#${state.data.listingNo}] ${state.data.s1.line1} ${state.data.s1.line2Accent} ${state.data.s1.line2Main}`.trim();
        }
        const searchInput = document.getElementById('cn-listing-search');
        if (searchInput) searchInput.value = state.data.listingNo;
        const selectEl = document.getElementById('cn-listing-select');
        if (selectEl) selectEl.value = String(post.id);

        refreshAllViews();
    }

    // ================= DEEP PATH GET/SET (for bidirectional live editing) =================
    function setByPath(obj, path, value) {
        const parts = path.split('.');
        let cur = obj;
        for (let i = 0; i < parts.length - 1; i++) {
            const p = /^\d+$/.test(parts[i]) ? Number(parts[i]) : parts[i];
            if (cur[p] == null) return;
            cur = cur[p];
        }
        const last = /^\d+$/.test(parts[parts.length - 1]) ? Number(parts[parts.length - 1]) : parts[parts.length - 1];
        cur[last] = value;
    }

    function formatPriceBoxHtml(priceText) {
        return esc(priceText)
            .replace(/([\d,.]+(?:억원|억|만원|만|원))/g, '<span class="gold">$1</span>')
            .replace(/(\([^)]+\))/g, '<span class="muted">$1</span>');
    }

    function editableAttr(path) {
        return state.editable ? ` contenteditable="true" spellcheck="false" data-edit-path="${esc(path)}"` : '';
    }

    function multilineHtml(text) {
        return String(text == null ? '' : text).split('\n').map(esc).join('<br>');
    }

    // ================= SLIDE RENDERER (1080x1350 & 1080x1080) =================
    function buildSlideElementHtml(d, ratio, slideIndex) {
        if (slideIndex === 0) {
            const s = d.s1;
            return `
            <section class="cn-slide slide-1 ratio-${ratio}" data-slide="01_cover">
                <img class="s1-bg" crossorigin="anonymous" src="${esc(d.images.cover)}" alt="매물 대표 사진" />
                <div class="s1-grad"></div>
                <div class="s1-top-ribbon">
                    <span${editableAttr('s1.ribbonLeft')}>${esc(s.ribbonLeft)}</span>
                    <div class="sep"></div>
                    <span${editableAttr('s1.ribbonRight')}>${esc(s.ribbonRight)}</span>
                </div>
                <div class="s1-content">
                    <div class="s1-h1-1"${editableAttr('s1.line1')}>${esc(s.line1)}</div>
                    <div class="s1-h1-2"><span class="gold"${editableAttr('s1.line2Accent')}>${esc(s.line2Accent)}</span><span${editableAttr('s1.line2Main')}>${esc(s.line2Main)}</span></div>
                    <div class="s1-sub"${editableAttr('s1.subTags')}>${esc(s.subTags)}</div>
                    <div class="s1-price-box"${editableAttr('s1.priceText')}>${formatPriceBoxHtml(s.priceText)}</div>
                    <div class="s1-footer">
                        <span class="s1-swipe"${editableAttr('s1.swipeText')}>${esc(s.swipeText)}</span>
                        <span class="vsep">|</span>
                        <span class="site"${editableAttr('s1.siteText')}>${esc(s.siteText)}</span>
                    </div>
                </div>
            </section>`;
        }

        if (slideIndex === 1) {
            const s = d.s2;
            const icons = [ICONS.pin, ICONS.layers, ICONS.won, ICONS.doc, ICONS.bldg, ICONS.store];
            const cardsHtml = s.cards.map((c, idx) => `
                <div class="spec-mini-card">
                    <div class="mini-icon">${icons[idx % icons.length]}</div>
                    <div class="mini-accent"></div>
                    <div class="mini-body">
                        <div class="mini-label"${editableAttr(`s2.cards.${idx}.label`)}>${esc(c.label)}</div>
                        <div class="mini-val"${editableAttr(`s2.cards.${idx}.value`)}>${multilineHtml(c.value)}</div>
                    </div>
                </div>`).join('');
            return `
            <section class="cn-slide slide-2 ratio-${ratio}" data-slide="02_specs_summary">
                <div class="s2-hero">
                    <img crossorigin="anonymous" src="${esc(d.images.showroom)}" alt="내부 전경" />
                    <div class="s2-tag"><span class="num"${editableAttr('s2.badgeNum')}>${esc(s.badgeNum)}</span><span class="lbl"${editableAttr('s2.badgeLabel')}>${esc(s.badgeLabel)}</span></div>
                </div>
                <div class="s2-body">
                    <div class="s2-subno"${editableAttr('s2.subNo')}>${esc(s.subNo)}</div>
                    <div class="s2-title"><span class="accent"${editableAttr('s2.titleAccent')}>${esc(s.titleAccent)}</span> <span${editableAttr('s2.titleMain')}>${esc(s.titleMain)}</span></div>
                    <div class="s2-grid">${cardsHtml}</div>
                </div>
                <div class="s2-foot">
                    <span${editableAttr('s2.footLeft')}>${esc(s.footLeft)}</span>
                    <span class="bar">|</span>
                    <span${editableAttr('s2.footRight')}>${esc(s.footRight)}</span>
                </div>
            </section>`;
        }

        if (slideIndex === 2) {
            const s = d.s3;
            const pIcons = [ICONS.pin, ICONS.bldg, ICONS.car];
            const ptsHtml = s.points.map((pt, i) => `
                <div class="s3-card">
                    <div class="s3-icon-box">${pIcons[i % 3]}</div>
                    <div class="s3-text">
                        <div class="s3-card-title"${editableAttr(`s3.points.${i}.title`)}>${esc(pt.title)}</div>
                        <div class="s3-card-desc"${editableAttr(`s3.points.${i}.desc`)}>${multilineHtml(pt.desc)}</div>
                    </div>
                </div>`).join('');
            return `
            <section class="cn-slide slide-3 ratio-${ratio}" data-slide="03_location">
                <div class="s3-top">
                    <div class="s3-badge-row">
                        <span class="s3-num"${editableAttr('s3.badgeNum')}>${esc(s.badgeNum)}</span>
                        <span class="s3-tag-txt"${editableAttr('s3.badgeLabel')}>${esc(s.badgeLabel)}</span>
                    </div>
                    <div class="s3-title">
                        <span${editableAttr('s3.titleTop')}>${esc(s.titleTop)}</span><br>
                        <span${editableAttr('s3.titleBotNavy')}>${esc(s.titleBotNavy)}</span> <span class="gold"${editableAttr('s3.titleBotGold')}>${esc(s.titleBotGold)}</span>
                    </div>
                </div>
                <div class="s3-photos">
                    <img crossorigin="anonymous" src="${esc(d.images.cover)}" alt="외관 및 전면" />
                    <img crossorigin="anonymous" src="${esc(d.images.parking)}" alt="주차 공간" />
                </div>
                <div class="s3-list">${ptsHtml}</div>
                <div class="brand-footer">
                    <span class="gold"${editableAttr('s3.footerOffice')}>${esc(s.footerOffice)}</span>
                    <span class="sep">|</span>
                    <span${editableAttr('s3.footerDesc')}>${esc(s.footerDesc)}</span>
                </div>
            </section>`;
        }

        if (slideIndex === 3) {
            const s = d.s4;
            const itemsHtml = s.items.map((it, i) => `
                <div class="s4-item">
                    <div class="s4-num"${editableAttr(`s4.items.${i}.num`)}>${esc(it.num)}</div>
                    <div class="s4-item-body">
                        <div class="s4-item-title"${editableAttr(`s4.items.${i}.title`)}>${esc(it.title)}</div>
                        <div class="s4-item-desc"${editableAttr(`s4.items.${i}.desc`)}>${multilineHtml(it.desc)}</div>
                    </div>
                </div>`).join('');
            return `
            <section class="cn-slide slide-4 ratio-${ratio}" data-slide="04_facilities">
                <div class="s4-header">
                    <div class="s4-num-block">
                        <div class="s4-num-big"${editableAttr('s4.badgeNum')}>${esc(s.badgeNum)}</div>
                        <div class="s4-num-sub"${editableAttr('s4.badgeLabel')}>${esc(s.badgeLabel)}</div>
                    </div>
                    <div class="s4-title-wrap">
                        <div class="s4-t1"${editableAttr('s4.titleTop')}>${esc(s.titleTop)}</div>
                        <div class="s4-t2"${editableAttr('s4.titleBot')}>${esc(s.titleBot)}</div>
                    </div>
                </div>
                <div class="s4-main">
                    <div class="s4-photos">
                        <img crossorigin="anonymous" src="${esc(d.images.hall)}" alt="메인 공간" />
                        <img crossorigin="anonymous" src="${esc(d.images.elev)}" alt="엘리베이터" />
                        <img crossorigin="anonymous" src="${esc(d.images.bathroom)}" alt="화장실 시설" />
                    </div>
                    <div class="s4-panel">${itemsHtml}</div>
                </div>
                <div class="brand-footer">
                    <span class="gold"${editableAttr('s4.footerOffice')}>${esc(s.footerOffice)}</span>
                    <span class="sep">|</span>
                    <span${editableAttr('s4.footerDesc')}>${esc(s.footerDesc)}</span>
                </div>
            </section>`;
        }

        if (slideIndex === 4) {
            const s = d.s5;
            const cIcons = [ICONS.store, ICONS.bldg, ICONS.layers];
            const colsHtml = s.cols.map((c, i) => `
                <div class="s5-col">
                    <div class="s5-col-icon">${cIcons[i % 3]}</div>
                    <div class="s5-col-floor"${editableAttr(`s5.cols.${i}.floor`)}>${esc(c.floor)}</div>
                    <div class="s5-col-sub"${editableAttr(`s5.cols.${i}.sub`)}>${esc(c.sub)}</div>
                    <div class="s5-col-divider"></div>
                    <div class="s5-col-desc"${editableAttr(`s5.cols.${i}.desc`)}>${multilineHtml(c.desc)}</div>
                </div>`).join('');
            return `
            <section class="cn-slide slide-5 ratio-${ratio}" data-slide="05_space_plan">
                <div class="s5-top">
                    <div class="s5-badge"${editableAttr('s5.badge')}>${esc(s.badge)}</div>
                    <div class="s5-h1"><span${editableAttr('s5.head1')}>${esc(s.head1)}</span> <span class="gold"${editableAttr('s5.headAccent')}>${esc(s.headAccent)}</span></div>
                    <div class="s5-h2"${editableAttr('s5.head2')}>${esc(s.head2)}</div>
                </div>
                <div class="s5-sheet">
                    <div class="s5-photos">
                        <img crossorigin="anonymous" src="${esc(d.images.office)}" alt="업무 공간" />
                        <img crossorigin="anonymous" src="${esc(d.images.meeting)}" alt="회의 공간" />
                    </div>
                    <div class="s5-cols">${colsHtml}</div>
                    <div class="s5-rec">
                        <div class="s5-rec-lbl"${editableAttr('s5.recLabel')}>${esc(s.recLabel || '추천 업종')}</div>
                        <div class="s5-rec-val"${editableAttr('s5.recBiz')}>${esc(s.recBiz)}</div>
                    </div>
                </div>
            </section>`;
        }

        if (slideIndex === 5) {
            const s = d.s6;
            const kIcons = [ICONS.won, ICONS.bldg, ICONS.key];
            const kpisHtml = s.kpis.map((k, i) => `
                <div class="s6-kpi">
                    <div class="s6-kpi-icon">${kIcons[i % 3]}</div>
                    <div class="s6-kpi-big"${editableAttr(`s6.kpis.${i}.big`)}>${esc(k.big)}</div>
                    <div class="s6-kpi-desc"${editableAttr(`s6.kpis.${i}.desc`)}>${multilineHtml(k.desc)}</div>
                </div>`).join('');
            return `
            <section class="cn-slide slide-6 ratio-${ratio}" data-slide="06_insight">
                <img class="s6-bg" crossorigin="anonymous" src="${esc(d.images.showroom)}" alt="" />
                <div class="s6-wrap">
                    <div>
                        <div class="s6-badge"><span class="box"${editableAttr('s6.badgeNum')}>${esc(s.badgeNum)}</span> <span${editableAttr('s6.badgeLabel')}>${esc(s.badgeLabel)}</span></div>
                        <div class="s6-title">
                            <span${editableAttr('s6.title1')}>${esc(s.title1)}</span><br>
                            <span class="gold"${editableAttr('s6.title2')}>${esc(s.title2)}</span><br>
                            <span${editableAttr('s6.title3')}>${esc(s.title3)}</span>
                        </div>
                        <div class="s6-quote">
                            <span class="q">“</span> <span${editableAttr('s6.quote')}>${multilineHtml(s.quote)}</span> <span class="q">”</span>
                        </div>
                    </div>
                    <div class="s6-kpis">${kpisHtml}</div>
                </div>
            </section>`;
        }

        if (slideIndex === 6) {
            const s = d.s7;
            const specs = d.specs;
            const isOdd = specs.length % 2 === 1;
            const rowCount = Math.ceil(specs.length / 2) || 9;
            const cardsHtml = specs.map((sp, idx) => {
                const isPrice = PRICE_KEYWORDS.some(pk => (sp.rawKey || sp.key || '').includes(pk));
                const spanCls = isOdd && idx === specs.length - 1 ? ' span-2' : '';
                const priceCls = isPrice ? ' is-price' : '';
                const lines = String(sp.value || '').split('\n');
                const multiCls = (lines.length > 1 || String(sp.value || '').length > 24) ? ' is-multiline' : '';
                return `
                <div class="s7-card${priceCls}${spanCls}">
                    <div class="s7-bar"></div>
                    <div class="s7-inner">
                        <div class="s7-label"><span class="s7-idx">${String(idx + 1).padStart(2, '0')}</span> <span${editableAttr(`specs.${idx}.key`)}>${esc(sp.key)}</span></div>
                        <div class="s7-val${multiCls}"${editableAttr(`specs.${idx}.value`)}>${multilineHtml(sp.value)}</div>
                    </div>
                </div>`;
            }).join('');
            return `
            <section class="cn-slide slide-7 ratio-${ratio}" data-slide="07_legal_details">
                <div class="s7-header">
                    <div class="s7-tag"${editableAttr('s7.tag')}>${esc(s.tag)}</div>
                    <div class="s7-title"${editableAttr('s7.title')}>${esc(s.title)}</div>
                </div>
                <div class="s7-grid-wrap" style="grid-template-rows: repeat(${rowCount}, minmax(0, 1fr));">${cardsHtml}</div>
                <div class="s7-footer">
                    <div class="s7-f1"${editableAttr('s7.footerLine1')}>${esc(s.footerLine1)}</div>
                    <div class="s7-f2"${editableAttr('s7.footerLine2')}>${esc(s.footerLine2)}</div>
                </div>
            </section>`;
        }

        const s = d.s8;
        return `
        <section class="cn-slide slide-8 ratio-${ratio}" data-slide="08_cta">
            <div class="s8-diag">
                <img crossorigin="anonymous" src="${esc(d.images.cover)}" alt="" />
            </div>
            <div class="s8-main">
                <div class="s8-top-center">
                    <div class="s8-pill"${editableAttr('s8.pill')}>${esc(s.pill)}</div>
                    <div class="s8-no"${editableAttr('s8.subNo')}>${esc(s.subNo)}</div>
                    <div class="s8-h1"${editableAttr('s8.headline')}>${multilineHtml(s.headline)}</div>
                </div>
                <div class="s8-profile-row">
                    <div class="s8-avatar">
                        <img crossorigin="anonymous" src="${esc(d.images.agent)}" alt="대표소장 ${esc(s.repName)}" />
                    </div>
                    <div class="s8-contact-card">
                        <div class="s8-phone-circle">${ICONS.phone}</div>
                        <div class="s8-rep"><span${editableAttr('s8.repPrefix')}>${esc(s.repPrefix)}</span> <span class="gold"${editableAttr('s8.repName')}>${esc(s.repName)}</span></div>
                        <div class="s8-tel-main"${editableAttr('s8.phone')}>${esc(s.phone)}</div>
                        <div class="s8-tel-sub"${editableAttr('s8.tel')}>${esc(s.tel)}</div>
                    </div>
                </div>
                <div class="s8-channels">
                    <span><span${editableAttr('s8.ch1Label')}>${esc(s.ch1Label)}</span> <span class="gold"${editableAttr('s8.ch1Val')}>${esc(s.ch1Val)}</span></span>
                    <span class="sep">|</span>
                    <span${editableAttr('s8.ch2')}>${esc(s.ch2)}</span>
                    <span class="sep">|</span>
                    <span><span${editableAttr('s8.ch3Label')}>${esc(s.ch3Label)}</span> <span class="gold"${editableAttr('s8.ch3Val')}>${esc(s.ch3Val)}</span></span>
                </div>
                <div class="s8-trust">
                    <div class="s8-shield">${ICONS.shield}</div>
                    <div class="s8-trust-txt"><span${editableAttr('s8.trustLine1')}>${esc(s.trustLine1)}</span><br><span${editableAttr('s8.trustLine2')}>${esc(s.trustLine2)}</span></div>
                </div>
            </div>
            <div class="s8-legal">
                <div class="s8-legal-icon">${ICONS.bldg}</div>
                <div class="s8-legal-lines">
                    <div class="strong"${editableAttr('s8.legal1')}>${esc(s.legal1)}</div>
                    <div${editableAttr('s8.legal2')}>${esc(s.legal2)}</div>
                    <div${editableAttr('s8.legal3')}>${esc(s.legal3)}</div>
                </div>
            </div>
        </section>`;
    }

    function buildCaptionText(d) {
        const no = d.listingNo;
        const specLines = d.specs.map(sp => `✅ ${sp.key}: ${String(sp.value || '').replace(/\n/g, ' ')}`);
        return [
            `[매물번호 ${no}] ${d.s1.line1} ${d.s1.line2Accent} ${d.s1.line2Main}`,
            '',
            `${d.s6.quote}`,
            '',
            ...specLines,
            '',
            `${d.s5.recLabel || '추천 업종'}: ${d.s5.recBiz}`,
            '',
            '현장 방문 · 조건 문의',
            `${BROKER.office} 대표소장 ${d.s8.repName}`,
            `${d.s8.phone} / ${BROKER.tel}`,
            `실매물 지도 검색: ${d.s8.ch1Val} (매물번호 ${no} 검색)`,
            `네이버 블로그: ${d.s8.ch3Val}`,
            '',
            '[개업공인중개사 정보]',
            `${d.s8.legal1} | ${d.s8.legal2}`,
            `${d.s8.legal3}`,
            '',
            `#대구상가임대 #대구사무실임대 #대구사옥임대 #최가네부동산 #${d.s8.ch3Val} #choi114 #매물번호${no}`
        ].join('\n');
    }

    function buildBlogTitle(d) {
        return `[매물번호 ${d.listingNo}] ${d.title}`;
    }

    // ================= FULL 8-SLIDE TEXT EDITOR RENDERER =================
    function fieldHtml(label, path, value, isTextarea = false, rows = 2) {
        if (isTextarea) {
            return `
            <div class="field-group">
                <label class="field-label">${esc(label)}</label>
                <textarea class="field-textarea cn-bind" data-path="${esc(path)}" rows="${rows}">${esc(value)}</textarea>
            </div>`;
        }
        return `
        <div class="field-group">
            <label class="field-label">${esc(label)}</label>
            <input type="text" class="field-input cn-bind" data-path="${esc(path)}" value="${esc(value)}" />
        </div>`;
    }

    function renderSlideEditorForm() {
        const tabsEl = document.getElementById('cn-edit-slide-tabs');
        const formEl = document.getElementById('cn-slide-editor-body');
        if (!tabsEl || !formEl || !state.data) return;

        tabsEl.innerHTML = SLIDE_META.map((m, idx) => `
            <button type="button" class="ed-tab${idx === state.activeEditSlide ? ' is-active' : ''}" data-ed-idx="${idx}">${esc(m.short)}</button>`).join('');
        tabsEl.querySelectorAll('.ed-tab').forEach(btn => {
            btn.addEventListener('click', () => {
                state.activeEditSlide = Number(btn.dataset.edIdx);
                renderSlideEditorForm();
            });
        });

        const d = state.data;
        const idx = state.activeEditSlide;
        let htmlOut = `<div class="ed-slide-head"><span>${esc(SLIDE_META[idx].label)} 전체 글자 수정</span><button type="button" id="cn-reset-slide-btn" class="ed-reset-btn">이 페이지 원본 복원</button></div>`;

        if (idx === 0) {
            htmlOut += `
                <div class="field-2col">
                    ${fieldHtml('상단 리본 좌측', 's1.ribbonLeft', d.s1.ribbonLeft)}
                    ${fieldHtml('상단 리본 우측', 's1.ribbonRight', d.s1.ribbonRight)}
                </div>
                ${fieldHtml('메인 제목 1행 (지역)', 's1.line1', d.s1.line1)}
                <div class="field-2col">
                    ${fieldHtml('2행 강조 (골드)', 's1.line2Accent', d.s1.line2Accent)}
                    ${fieldHtml('2행 본문', 's1.line2Main', d.s1.line2Main)}
                </div>
                ${fieldHtml('키워드 태그 줄', 's1.subTags', d.s1.subTags)}
                ${fieldHtml('가격 강조 박스', 's1.priceText', d.s1.priceText)}
                <div class="field-2col">
                    ${fieldHtml('하단 스와이프 안내', 's1.swipeText', d.s1.swipeText)}
                    ${fieldHtml('하단 웹사이트', 's1.siteText', d.s1.siteText)}
                </div>`;
        } else if (idx === 1) {
            htmlOut += `
                <div class="field-2col">
                    ${fieldHtml('배지 번호', 's2.badgeNum', d.s2.badgeNum)}
                    ${fieldHtml('배지 이름', 's2.badgeLabel', d.s2.badgeLabel)}
                </div>
                <div class="field-2col">
                    ${fieldHtml('상단 매물번호', 's2.subNo', d.s2.subNo)}
                    ${fieldHtml('제목 강조 부분', 's2.titleAccent', d.s2.titleAccent)}
                </div>
                ${fieldHtml('제목 뒷부분', 's2.titleMain', d.s2.titleMain)}
                ${d.s2.cards.map((c, i) => `
                    <div class="ed-subbox">
                        <div class="ed-subbox-title">요약 카드 ${i + 1}</div>
                        ${fieldHtml('항목명', `s2.cards.${i}.label`, c.label)}
                        ${fieldHtml('내용 (줄바꿈 가능)', `s2.cards.${i}.value`, c.value, true, 2)}
                    </div>`).join('')}
                <div class="field-2col">
                    ${fieldHtml('하단 바 좌측', 's2.footLeft', d.s2.footLeft)}
                    ${fieldHtml('하단 바 우측', 's2.footRight', d.s2.footRight)}
                </div>`;
        } else if (idx === 2) {
            htmlOut += `
                <div class="field-2col">
                    ${fieldHtml('배지 번호', 's3.badgeNum', d.s3.badgeNum)}
                    ${fieldHtml('배지 이름', 's3.badgeLabel', d.s3.badgeLabel)}
                </div>
                ${fieldHtml('제목 1행', 's3.titleTop', d.s3.titleTop)}
                <div class="field-2col">
                    ${fieldHtml('제목 2행 (네이비)', 's3.titleBotNavy', d.s3.titleBotNavy)}
                    ${fieldHtml('제목 2행 (골드)', 's3.titleBotGold', d.s3.titleBotGold)}
                </div>
                ${d.s3.points.map((pt, i) => `
                    <div class="ed-subbox">
                        <div class="ed-subbox-title">입지 포인트 ${i + 1}</div>
                        ${fieldHtml('제목', `s3.points.${i}.title`, pt.title)}
                        ${fieldHtml('설명', `s3.points.${i}.desc`, pt.desc, true, 2)}
                    </div>`).join('')}
                <div class="field-2col">
                    ${fieldHtml('하단 상호명', 's3.footerOffice', d.s3.footerOffice)}
                    ${fieldHtml('하단 문구', 's3.footerDesc', d.s3.footerDesc)}
                </div>`;
        } else if (idx === 3) {
            htmlOut += `
                <div class="field-2col">
                    ${fieldHtml('배지 번호', 's4.badgeNum', d.s4.badgeNum)}
                    ${fieldHtml('배지 이름', 's4.badgeLabel', d.s4.badgeLabel)}
                </div>
                ${fieldHtml('제목 1행', 's4.titleTop', d.s4.titleTop)}
                ${fieldHtml('제목 2행', 's4.titleBot', d.s4.titleBot)}
                ${d.s4.items.map((it, i) => `
                    <div class="ed-subbox">
                        <div class="ed-subbox-title">시설 항목 ${i + 1}</div>
                        <div class="field-2col">
                            ${fieldHtml('번호', `s4.items.${i}.num`, it.num)}
                            ${fieldHtml('항목 제목', `s4.items.${i}.title`, it.title)}
                        </div>
                        ${fieldHtml('설명', `s4.items.${i}.desc`, it.desc, true, 2)}
                    </div>`).join('')}
                <div class="field-2col">
                    ${fieldHtml('하단 상호명', 's4.footerOffice', d.s4.footerOffice)}
                    ${fieldHtml('하단 문구', 's4.footerDesc', d.s4.footerDesc)}
                </div>`;
        } else if (idx === 4) {
            htmlOut += `
                ${fieldHtml('상단 배지', 's5.badge', d.s5.badge)}
                <div class="field-2col">
                    ${fieldHtml('제목 1행 좌측', 's5.head1', d.s5.head1)}
                    ${fieldHtml('제목 1행 강조(골드)', 's5.headAccent', d.s5.headAccent)}
                </div>
                ${fieldHtml('제목 2행', 's5.head2', d.s5.head2)}
                ${d.s5.cols.map((c, i) => `
                    <div class="ed-subbox">
                        <div class="ed-subbox-title">공간 컬럼 ${i + 1}</div>
                        <div class="field-2col">
                            ${fieldHtml('층 / 구역명', `s5.cols.${i}.floor`, c.floor)}
                            ${fieldHtml('면적 / 부제', `s5.cols.${i}.sub`, c.sub)}
                        </div>
                        ${fieldHtml('활용 설명', `s5.cols.${i}.desc`, c.desc, true, 2)}
                    </div>`).join('')}
                <div class="field-2col">
                    ${fieldHtml('하단 라벨', 's5.recLabel', d.s5.recLabel || '추천 업종')}
                    ${fieldHtml('추천 업종 내용', 's5.recBiz', d.s5.recBiz)}
                </div>`;
        } else if (idx === 5) {
            htmlOut += `
                <div class="field-2col">
                    ${fieldHtml('배지 번호', 's6.badgeNum', d.s6.badgeNum)}
                    ${fieldHtml('배지 이름', 's6.badgeLabel', d.s6.badgeLabel)}
                </div>
                ${fieldHtml('제목 1행', 's6.title1', d.s6.title1)}
                <div class="field-2col">
                    ${fieldHtml('제목 2행 (골드)', 's6.title2', d.s6.title2)}
                    ${fieldHtml('제목 3행', 's6.title3', d.s6.title3)}
                </div>
                ${fieldHtml('전문가 인사이트 인용문', 's6.quote', d.s6.quote, true, 3)}
                ${d.s6.kpis.map((k, i) => `
                    <div class="ed-subbox">
                        <div class="ed-subbox-title">핵심 KPI ${i + 1}</div>
                        ${fieldHtml('강조 숫자/키워드', `s6.kpis.${i}.big`, k.big)}
                        ${fieldHtml('설명 문구', `s6.kpis.${i}.desc`, k.desc)}
                    </div>`).join('')}`;
        } else if (idx === 6) {
            htmlOut += `
                ${fieldHtml('상단 배지', 's7.tag', d.s7.tag)}
                ${fieldHtml('상단 제목', 's7.title', d.s7.title)}
                <div class="ed-spec-list">
                    ${d.specs.map((sp, i) => `
                        <div class="ed-spec-row">
                            <div class="ed-spec-head">
                                <span>항목 ${String(i + 1).padStart(2, '0')}</span>
                                <button type="button" class="ed-del-spec" data-del-spec="${i}" title="항목 삭제">삭제</button>
                            </div>
                            <input type="text" class="field-input cn-bind" data-path="specs.${i}.key" value="${esc(sp.key)}" placeholder="항목명" />
                            <textarea class="field-textarea cn-bind" style="margin-top:5px;" data-path="specs.${i}.value" rows="${String(sp.value || '').includes('\n') ? 2 : 1}" placeholder="값">${esc(sp.value)}</textarea>
                        </div>`).join('')}
                </div>
                <button type="button" id="cn-add-spec-btn" class="sub-btn" style="width:100%;margin-top:8px;">+ 법정 항목 추가</button>
                ${fieldHtml('하단 법정 푸터 1행', 's7.footerLine1', d.s7.footerLine1)}
                ${fieldHtml('하단 법정 푸터 2행', 's7.footerLine2', d.s7.footerLine2)}`;
        } else {
            htmlOut += `
                <div class="field-2col">
                    ${fieldHtml('상단 배지', 's8.pill', d.s8.pill)}
                    ${fieldHtml('매물번호', 's8.subNo', d.s8.subNo)}
                </div>
                ${fieldHtml('대제목 (줄바꿈 가능)', 's8.headline', d.s8.headline, true, 2)}
                <div class="field-2col">
                    ${fieldHtml('대표 직함', 's8.repPrefix', d.s8.repPrefix)}
                    ${fieldHtml('대표 성함', 's8.repName', d.s8.repName)}
                </div>
                <div class="field-2col">
                    ${fieldHtml('휴대폰 번호', 's8.phone', d.s8.phone)}
                    ${fieldHtml('유선 번호', 's8.tel', d.s8.tel)}
                </div>
                <div class="field-2col">
                    ${fieldHtml('웹사이트 라벨', 's8.ch1Label', d.s8.ch1Label)}
                    ${fieldHtml('웹사이트 주소', 's8.ch1Val', d.s8.ch1Val)}
                </div>
                ${fieldHtml('인스타그램', 's8.ch2', d.s8.ch2)}
                <div class="field-2col">
                    ${fieldHtml('블로그 라벨', 's8.ch3Label', d.s8.ch3Label)}
                    ${fieldHtml('네이버 블로그명', 's8.ch3Val', d.s8.ch3Val)}
                </div>
                ${fieldHtml('중개실적 1행', 's8.trustLine1', d.s8.trustLine1)}
                ${fieldHtml('중개실적 2행', 's8.trustLine2', d.s8.trustLine2)}
                ${fieldHtml('하단 법정표기 1행', 's8.legal1', d.s8.legal1)}
                ${fieldHtml('하단 법정표기 2행 (소재지)', 's8.legal2', d.s8.legal2)}
                ${fieldHtml('하단 법정표기 3행 (등록번호)', 's8.legal3', d.s8.legal3)}`;
        }

        formEl.innerHTML = htmlOut;

        formEl.querySelectorAll('.cn-bind').forEach(inp => {
            inp.addEventListener('input', () => {
                if (!state.data) return;
                setByPath(state.data, inp.dataset.path, inp.value);
                state.dirty = true;
                renderComplianceBanner();
                renderPreviewGrid();
                syncCaptionBoxes();
            });
        });

        const resetBtn = document.getElementById('cn-reset-slide-btn');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                if (!state.currentPost) return;
                const fresh = parseListingData(state.posts, state.currentPost, state.includeBuildingPhotos);
                const keyMap = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'];
                const sk = keyMap[state.activeEditSlide];
                state.data[sk] = fresh[sk];
                if (state.activeEditSlide === 6) state.data.specs = fresh.specs;
                refreshAllViews();
                showToast(`${SLIDE_META[state.activeEditSlide].label} 내용을 원본으로 복원했습니다.`);
            });
        }

        const addSpecBtn = document.getElementById('cn-add-spec-btn');
        if (addSpecBtn) {
            addSpecBtn.addEventListener('click', () => {
                state.data.specs.push({ key: '추가 항목', value: '내용 입력', rawKey: '추가 항목' });
                state.dirty = true;
                refreshAllViews();
            });
        }
        formEl.querySelectorAll('[data-del-spec]').forEach(btn => {
            btn.addEventListener('click', () => {
                const i = Number(btn.dataset.delSpec);
                state.data.specs.splice(i, 1);
                state.dirty = true;
                refreshAllViews();
            });
        });
    }

    // ================= LIBRARY UI =================
    function renderLibraryList() {
        const listEl = document.getElementById('cn-library-list');
        const cntEl = document.getElementById('cn-library-count');
        if (cntEl) cntEl.textContent = String(state.library.length);
        if (!listEl) return;

        if (!state.library.length) {
            listEl.innerHTML = '<div class="lib-empty">아직 저장된 카드뉴스가 없습니다.<br>아래 매물을 편집한 뒤 <b>[목록에 저장]</b>을 눌러 목록에 추가해 보세요.</div>';
            return;
        }

        listEl.innerHTML = state.library.map(item => {
            const activeCls = item.projectId === state.activeProjectId ? ' is-active' : '';
            const thumb = item.coverThumb
                ? `<img class="lib-thumb" src="${esc(item.coverThumb)}" alt="" loading="lazy" />`
                : '<div class="lib-thumb lib-thumb-empty">#</div>';
            return `
            <div class="lib-item${activeCls}" data-pid="${esc(item.projectId)}">
                ${thumb}
                <div class="lib-info">
                    <div class="lib-name">${esc(item.projectName)}</div>
                    <div class="lib-meta">#${esc(item.listingNo || '-')} · ${esc(formatTimeLabel(item.updatedAt))}</div>
                </div>
                <div class="lib-actions">
                    <button type="button" class="lib-btn open" data-lib-open="${esc(item.projectId)}">열기</button>
                    <button type="button" class="lib-btn del" data-lib-del="${esc(item.projectId)}" title="삭제">삭제</button>
                </div>
            </div>`;
        }).join('');

        listEl.querySelectorAll('[data-lib-open]').forEach(btn => {
            btn.addEventListener('click', () => openProjectFromLibrary(btn.dataset.libOpen));
        });
        listEl.querySelectorAll('[data-lib-del]').forEach(btn => {
            btn.addEventListener('click', () => deleteProjectFromLibrary(btn.dataset.libDel));
        });
    }

    function renderComplianceBanner() {
        const box = document.getElementById('cn-compliance-box');
        if (!box || !state.data) return;
        const d = state.data;
        const warnings = verifyLegalSpecsFromList(d.specs, d.isSale);
        const relNote = (d.relatedUsed && d.relatedUsed.length)
            ? `<span class="cn-chip cn-chip-info">동일 건물 보조사진: ${esc(d.relatedUsed.join(', '))}</span>`
            : `<span class="cn-chip cn-chip-neutral">해당 매물 본문 사진만 사용</span>`;

        if (warnings.length === 0) {
            box.className = 'cn-compliance is-ok';
            box.innerHTML = `
                <div class="cn-comp-left">
                    <span class="cn-comp-badge">🛡️ 과태료 안전 검증 통과</span>
                    <span class="cn-comp-text">법정 기재사항 <b>${d.specs.length}개 항목</b> · 방향 기준점 · 개업공인중개사 정보 · <b>${esc(d.s8.ch3Val)}</b> 정상 반영</span>
                </div>
                <div class="cn-comp-right">${relNote}</div>`;
        } else {
            box.className = 'cn-compliance is-warn';
            box.innerHTML = `
                <div class="cn-comp-left">
                    <span class="cn-comp-badge">⚠️ 법정 표기 점검 필요 (${warnings.length}건)</span>
                    <span class="cn-comp-text">${warnings.map(esc).join(' / ')}</span>
                </div>
                <div class="cn-comp-right">${relNote}</div>`;
        }
    }

    function renderPhotoGallery() {
        const slotSel = document.getElementById('cn-photo-slot-select');
        if (slotSel && !slotSel.options.length) {
            PHOTO_SLOTS.forEach(s => {
                const opt = document.createElement('option');
                opt.value = s.id;
                opt.textContent = s.label;
                slotSel.appendChild(opt);
            });
        }
        if (slotSel) slotSel.value = state.activePhotoSlot;

        const gal = document.getElementById('cn-photo-gallery');
        if (!gal || !state.data) return;
        const curUrl = state.data.images[state.activePhotoSlot];
        gal.innerHTML = (state.data.gallery || []).map(im => `
            <button type="button" class="cn-thumb-btn${im.url === curUrl ? ' is-active' : ''}" data-url="${esc(im.url)}" title="${esc(im.tag)}">
                <img src="${esc(im.url)}" alt="${esc(im.tag)}" loading="lazy" />
                <span>${esc(im.tag)}</span>
            </button>`).join('');
        gal.querySelectorAll('.cn-thumb-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                state.data.images[state.activePhotoSlot] = btn.dataset.url;
                state.dirty = true;
                renderPhotoGallery();
                renderPreviewGrid();
                showToast('사진이 교체되었습니다.');
            });
        });
    }

    function syncCaptionBoxes() {
        if (!state.data) return;
        const cap = document.getElementById('cn-caption-text');
        const bt = document.getElementById('cn-blog-title');
        if (cap) cap.value = buildCaptionText(state.data);
        if (bt) bt.value = buildBlogTitle(state.data);
    }

    function renderPreviewGrid() {
        const grid = document.getElementById('cn-preview-grid');
        if (!grid || !state.data) return;
        const ratio = state.ratio;
        const w = 1080;
        const h = ratio === '4x5' ? 1350 : 1080;

        grid.innerHTML = SLIDE_META.map((meta, idx) => `
            <div class="cn-card-shell" data-ratio="${ratio}">
                <div class="cn-card-bar">
                    <span class="cn-card-name">${esc(meta.label)} <small>${w}×${h}</small></span>
                    <div class="cn-card-btns">
                        <button type="button" class="cn-mini-edit" data-jump-ed="${idx}">글자 수정</button>
                        <button type="button" class="cn-mini-dl" data-idx="${idx}">PNG 저장</button>
                    </div>
                </div>
                <div class="cn-viewport" data-w="${w}" data-h="${h}">
                    <div class="cn-scale-wrap">
                        ${buildSlideElementHtml(state.data, ratio, idx)}
                    </div>
                </div>
            </div>`).join('');

        grid.querySelectorAll('.cn-mini-dl').forEach(btn => {
            btn.addEventListener('click', () => exportSinglePng(Number(btn.dataset.idx)));
        });
        grid.querySelectorAll('[data-jump-ed]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.activeEditSlide = Number(btn.dataset.jumpEd);
                renderSlideEditorForm();
                const panel = document.getElementById('cn-editor-panel');
                if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });

        // 카드 위 직접 수정(contenteditable) -> state.data 실시간 양방향 동기화!
        if (state.editable) {
            grid.querySelectorAll('[data-edit-path]').forEach(el => {
                el.addEventListener('paste', e => {
                    e.preventDefault();
                    const text = (e.clipboardData || window.clipboardData).getData('text/plain');
                    document.execCommand('insertText', false, text);
                });
                el.addEventListener('blur', () => {
                    if (!state.data) return;
                    const path = el.dataset.editPath;
                    const textVal = el.innerText.replace(/\r\n/g, '\n').trim();
                    setByPath(state.data, path, textVal);
                    if (path === 's1.priceText') {
                        el.innerHTML = formatPriceBoxHtml(textVal);
                    } else if (el.classList.contains('s7-val')) {
                        const isMulti = textVal.includes('\n') || textVal.length > 24;
                        el.classList.toggle('is-multiline', isMulti);
                    }
                    state.dirty = true;
                    renderSlideEditorForm();
                    renderComplianceBanner();
                    syncCaptionBoxes();
                });
            });
        }

        fitSlideScales();
    }

    function fitSlideScales() {
        document.querySelectorAll('#cn-preview-grid .cn-viewport').forEach(vp => {
            const w = Number(vp.dataset.w) || 1080;
            const h = Number(vp.dataset.h) || 1350;
            const availW = vp.clientWidth;
            if (!availW) return;
            const scale = availW / w;
            vp.style.height = `${Math.round(h * scale)}px`;
            const wrap = vp.querySelector('.cn-scale-wrap');
            if (wrap) wrap.style.transform = `scale(${scale})`;
        });
    }

    function refreshAllViews() {
        if (!state.data) return;
        const titleEl = document.getElementById('cn-active-title');
        if (titleEl) titleEl.textContent = `[매물번호 ${state.data.listingNo}] ${state.data.title}`;
        renderLibraryList();
        renderComplianceBanner();
        renderSlideEditorForm();
        renderPhotoGallery();
        syncCaptionBoxes();
        renderPreviewGrid();
    }

    // ================= PNG / ZIP EXPORT ENGINE =================
    async function urlToDataUri(url) {
        if (!url || url.startsWith('data:')) return url;
        if (state.dataUriCache.has(url)) return state.dataUriCache.get(url);
        try {
            const resp = await fetch(url, { mode: 'cors', credentials: 'omit' });
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const blob = await resp.blob();
            const dataUrl = await new Promise((resolve, reject) => {
                const fr = new FileReader();
                fr.onload = () => resolve(fr.result);
                fr.onerror = reject;
                fr.readAsDataURL(blob);
            });
            state.dataUriCache.set(url, dataUrl);
            return dataUrl;
        } catch (err) {
            console.warn('[cardnews] image dataURI fallback:', url, err);
            return url;
        }
    }

    async function inlineImagesInNode(rootEl) {
        const imgs = Array.from(rootEl.querySelectorAll('img'));
        await Promise.all(imgs.map(async img => {
            const src = img.getAttribute('src');
            if (!src || src.startsWith('data:')) return;
            const dataUri = await urlToDataUri(src);
            img.setAttribute('src', dataUri);
            if (!img.complete) {
                await new Promise(res => { img.onload = res; img.onerror = res; });
            }
        }));
    }

    async function getCachedFontEmbedCss(sampleEl) {
        if (state.fontEmbedCss !== undefined) return state.fontEmbedCss;
        try {
            const css = await window.htmlToImage.getFontEmbedCSS(sampleEl, { preferredFontFormat: 'woff2' });
            state.fontEmbedCss = css || '';
        } catch (err) {
            console.warn('[cardnews] fontEmbedCSS fallback:', err);
            state.fontEmbedCss = '';
        }
        return state.fontEmbedCss;
    }

    async function renderSlideToBlob(d, ratio, slideIndex) {
        // 진행 중인 인라인 편집 포커스 해제해 최신 글자 반영
        if (document.activeElement && document.activeElement.hasAttribute('data-edit-path')) {
            document.activeElement.blur();
        }
        const stage = document.getElementById('cn-export-stage');
        const w = 1080;
        const h = ratio === '4x5' ? 1350 : 1080;

        // 항상 최신 state.data 기준으로 클린 DOM 생성 (contenteditable 테두리 없이 완벽 출력!)
        const prevEditable = state.editable;
        state.editable = false;
        stage.innerHTML = buildSlideElementHtml(d, ratio, slideIndex);
        state.editable = prevEditable;

        const slideEl = stage.querySelector('.cn-slide');
        slideEl.style.transform = 'none';
        slideEl.style.boxShadow = 'none';

        await inlineImagesInNode(slideEl);
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        const fontEmbedCSS = await getCachedFontEmbedCss(slideEl);

        const dataUrl = await window.htmlToImage.toPng(slideEl, {
            width: w,
            height: h,
            pixelRatio: 1,
            cacheBust: false,
            backgroundColor: '#FFFFFF',
            fontEmbedCSS
        });

        stage.innerHTML = '';
        const resp = await fetch(dataUrl);
        return await resp.blob();
    }

    function triggerDownload(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1200);
    }

    function setProgress(show, text, pct) {
        const barWrap = document.getElementById('cn-progress-bar');
        const txtEl = document.getElementById('cn-progress-text');
        const fillEl = document.getElementById('cn-progress-fill');
        if (!barWrap) return;
        barWrap.classList.toggle('is-hidden', !show);
        if (txtEl && text != null) txtEl.textContent = text;
        if (fillEl && pct != null) fillEl.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    }

    function showToast(msg) {
        const el = document.getElementById('cn-toast');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(el._timer);
        el._timer = setTimeout(() => el.classList.remove('show'), 2800);
    }

    async function exportSinglePng(slideIndex) {
        if (!state.data || state.isExporting) return;
        state.isExporting = true;
        try {
            const meta = SLIDE_META[slideIndex];
            setProgress(true, `${meta.label} (${state.ratio}) PNG 생성 중...`, 50);
            const blob = await renderSlideToBlob(state.data, state.ratio, slideIndex);
            const fname = `매물${state.data.listingNo}_${state.ratio}_${meta.key}.png`;
            triggerDownload(blob, fname);
            showToast(`✅ ${fname} 다운로드 완료`);
        } catch (err) {
            console.error(err);
            showToast(`⚠️ PNG 생성 오류: ${err.message}`);
        } finally {
            state.isExporting = false;
            setProgress(false);
        }
    }

    async function exportZip(ratios) {
        if (!state.data || state.isExporting) return;
        state.isExporting = true;
        try {
            const zip = new window.JSZip();
            const no = state.data.listingNo;
            const total = ratios.length * 8;
            let done = 0;

            for (const ratio of ratios) {
                const folderName = ratio === '4x5' ? `매물${no}_인스타_4x5` : `매물${no}_블로그_1x1`;
                const folder = zip.folder(folderName);
                for (let i = 0; i < 8; i++) {
                    done += 1;
                    const label = ratio === '4x5' ? '인스타 4:5' : '블로그 1:1';
                    setProgress(true, `[${done}/${total}] ${label} ${SLIDE_META[i].label} PNG 생성 중...`, Math.round((done / total) * 92));
                    const blob = await renderSlideToBlob(state.data, ratio, i);
                    folder.file(`${SLIDE_META[i].key}.png`, blob);
                }
            }

            zip.file(`매물${no}_SNS캡션_블로그제목.txt`, `=== 네이버 블로그 추천 제목 ===\n${buildBlogTitle(state.data)}\n\n=== 인스타그램 캡션 ===\n${buildCaptionText(state.data)}\n`);
            setProgress(true, 'ZIP 파일 압축 중...', 96);
            const zipBlob = await zip.generateAsync({ type: 'blob' });
            const suffix = ratios.length === 2 ? '전체16장_4x5_1x1' : (ratios[0] === '4x5' ? '인스타_4x5_8장' : '블로그_1x1_8장');
            const fname = `최가네부동산_매물${no}_카드뉴스_${suffix}.zip`;
            triggerDownload(zipBlob, fname);
            showToast(`✅ ${fname} 다운로드 완료!`);
            return { ok: true, filename: fname, size: zipBlob.size };
        } catch (err) {
            console.error(err);
            showToast(`⚠️ ZIP 생성 오류: ${err.message}`);
            return { ok: false, error: err.message };
        } finally {
            state.isExporting = false;
            setProgress(false);
        }
    }

    // ================= DATA LOAD & EVENT BINDING =================
    function populateListingSelect(query) {
        const selectEl = document.getElementById('cn-listing-select');
        if (!selectEl) return;
        const q = String(query || '').trim().toLowerCase();
        const filtered = state.listings.filter(p => {
            if (!q) return true;
            const no = extractListingNo(p).toLowerCase();
            return no.includes(q) || (p.title || '').toLowerCase().includes(q) || (p.address || '').toLowerCase().includes(q);
        });
        selectEl.innerHTML = filtered.slice(0, 120).map(p => {
            const no = extractListingNo(p);
            const priv = p.isPrivate ? '[비공개] ' : '';
            return `<option value="${esc(p.id)}">#${esc(no)} | ${priv}${esc((p.title || '').slice(0, 56))}</option>`;
        }).join('');
        if (state.currentPost) selectEl.value = String(state.currentPost.id);
    }

    async function loadPostsData() {
        let posts = [];
        try {
            if (typeof window.getPosts === 'function') {
                posts = await window.getPosts({ includePrivate: true });
            }
        } catch (err) {
            console.warn('[cardnews] getPosts fallback:', err);
        }
        if (!Array.isArray(posts) || !posts.length) {
            const urls = [
                'data/posts.json',
                'https://raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main/data/posts.json'
            ];
            for (const u of urls) {
                try {
                    const r = await fetch(u);
                    if (r.ok) {
                        const txt = (await r.text()).replace(/^\uFEFF/, '');
                        const parsed = JSON.parse(txt);
                        posts = Array.isArray(parsed) ? parsed : (parsed.posts || []);
                        if (posts.length) break;
                    }
                } catch (_) {}
            }
        }
        state.posts = posts;
        state.listings = posts.filter(p => p.category === '매물리스트' || /매물번호\s*[:：]\s*\d+/.test((p.title || '') + (p.content || '')));
        if (!state.listings.length) state.listings = posts;
    }

    function bindEvents() {
        window.addEventListener('resize', fitSlideScales);

        const searchInput = document.getElementById('cn-listing-search');
        const loadBtn = document.getElementById('cn-load-btn');
        const selectEl = document.getElementById('cn-listing-select');

        const doSearchLoad = () => {
            const q = (searchInput.value || '').trim();
            if (!q) return;
            const exact = state.listings.find(p => extractListingNo(p) === q || String(p.id) === q);
            const found = exact || state.listings.find(p => (p.title || '').includes(q) || (p.address || '').includes(q));
            if (found) {
                startNewProjectFromPost(found);
                showToast(`매물번호 ${extractListingNo(found)}번 새 카드뉴스를 준비했습니다.`);
            } else {
                showToast(`매물번호 "${q}"을(를) 찾을 수 없습니다.`);
            }
        };

        if (loadBtn) loadBtn.addEventListener('click', doSearchLoad);
        if (searchInput) {
            searchInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doSearchLoad(); } });
            searchInput.addEventListener('input', () => populateListingSelect(searchInput.value));
        }
        if (selectEl) {
            selectEl.addEventListener('change', () => {
                const p = state.listings.find(x => String(x.id) === selectEl.value);
                if (p) startNewProjectFromPost(p);
            });
        }

        // 보관함 버튼: 새 카드뉴스 추가 / 현재 저장 / 사본으로 추가
        const newBtn = document.getElementById('cn-new-project-btn');
        if (newBtn) {
            newBtn.addEventListener('click', () => {
                if (searchInput) {
                    searchInput.value = '';
                    searchInput.focus();
                    searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                populateListingSelect('');
                showToast('새로 만들 매물번호를 입력하거나 목록에서 선택하세요.');
            });
        }
        const saveBtn = document.getElementById('cn-save-project-btn');
        if (saveBtn) saveBtn.addEventListener('click', () => saveCurrentProject(false));
        const quickSaveBtn = document.getElementById('cn-quick-save-btn');
        if (quickSaveBtn) quickSaveBtn.addEventListener('click', () => saveCurrentProject(false));
        const saveCopyBtn = document.getElementById('cn-save-copy-btn');
        if (saveCopyBtn) saveCopyBtn.addEventListener('click', () => saveCurrentProject(true));

        // 비율 전환
        document.querySelectorAll('[data-ratio-btn]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.ratio = btn.dataset.ratioBtn;
                document.querySelectorAll('[data-ratio-btn]').forEach(b => b.classList.toggle('is-active', b === btn));
                renderPreviewGrid();
            });
        });

        // 동일 건물 보조사진 토글
        const bldgToggle = document.getElementById('cn-toggle-building-photos');
        if (bldgToggle) {
            bldgToggle.addEventListener('change', () => {
                state.includeBuildingPhotos = bldgToggle.checked;
                if (state.currentPost) {
                    const fresh = parseListingData(state.posts, state.currentPost, state.includeBuildingPhotos);
                    state.data.images = fresh.images;
                    state.data.gallery = fresh.gallery;
                    state.data.relatedUsed = fresh.relatedUsed;
                    refreshAllViews();
                }
            });
        }

        // 카드 직접 클릭 수정 토글
        const editToggle = document.getElementById('cn-toggle-inline-edit');
        if (editToggle) {
            editToggle.checked = state.editable;
            editToggle.addEventListener('change', () => {
                state.editable = editToggle.checked;
                renderPreviewGrid();
                showToast(state.editable ? '카드 위 글자를 직접 클릭해 수정할 수 있습니다.' : '직접 클릭 편집 표시를 껐습니다.');
            });
        }

        // 사진 슬롯 전환
        const slotSel = document.getElementById('cn-photo-slot-select');
        if (slotSel) {
            slotSel.addEventListener('change', () => {
                state.activePhotoSlot = slotSel.value;
                renderPhotoGallery();
            });
        }

        // PNG / ZIP 다운로드 버튼
        const btn45 = document.getElementById('cn-export-4x5');
        const btn11 = document.getElementById('cn-export-1x1');
        const btnAll = document.getElementById('cn-export-all');
        if (btn45) btn45.addEventListener('click', () => exportZip(['4x5']));
        if (btn11) btn11.addEventListener('click', () => exportZip(['1x1']));
        if (btnAll) btnAll.addEventListener('click', () => exportZip(['4x5', '1x1']));

        // 캡션 · 블로그 제목 복사 + AI 말투 빼기
        const humanizeCapBtn = document.getElementById('cn-humanize-caption');
        if (humanizeCapBtn) {
            humanizeCapBtn.addEventListener('click', () => {
                const capEl = document.getElementById('cn-caption-text');
                if (!capEl || !capEl.value.trim()) return;
                capEl.value = typeof window.humanizeBrokerText === 'function'
                    ? window.humanizeBrokerText(capEl.value)
                    : capEl.value
                        .replace(/압도적\s*(광고효과|가시성)/g, '전면 $1')
                        .replace(/브랜드\s*독립성\s*극대화/g, '전 층 단독 사용 가능')
                        .replace(/효율적\s*설비\s*인프라/g, '기본 설비 완료')
                        .replace(/업무·영업에\s*최적화된\s*기본\s*설비\s*구비/g, '전기·수도·냉난방 기본 설비 갖춤')
                        .replace(/완벽\s*설치/g, '설치 완료')
                        .replace(/엄선한\s*/g, '추려본 ')
                        .replace(/최적화된\s*/g, '잘 맞는 ')
                        .replace(/살펴보실\s*수\s*있습니다/g, '확인하실 수 있습니다');
                showToast('🧹 캡션에서 AI 말투와 과장 표현을 정리했습니다.');
            });
        }
        const copyCapBtn = document.getElementById('cn-copy-caption');
        if (copyCapBtn) {
            copyCapBtn.addEventListener('click', async () => {
                await navigator.clipboard.writeText(document.getElementById('cn-caption-text').value);
                showToast('✅ 인스타그램 캡션을 복사했습니다.');
            });
        }
        const copyBlogBtn = document.getElementById('cn-copy-blog-title');
        if (copyBlogBtn) {
            copyBlogBtn.addEventListener('click', async () => {
                await navigator.clipboard.writeText(document.getElementById('cn-blog-title').value);
                showToast('✅ 네이버 블로그 추천 제목을 복사했습니다.');
            });
        }
    }

    async function mountCardNewsStudio() {
        // 혹시 캐시된 이전 db.js가 하단 위젯을 삽입했다면 즉시 제거
        ['floating-quick-bar', 'quickbar-modal', 'mobile-bottom-bar'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.remove();
        });

        await Promise.all([loadPostsData(), loadLibrary()]);
        populateListingSelect('');
        bindEvents();

        const params = new URLSearchParams(window.location.search);
        const paramNo = (params.get('no') || '').trim();
        const paramId = (params.get('id') || '').trim();

        // URL로 지정된 매물이 보관함에 이미 저장돼 있으면 저장본을, 없으면 매물 원본을 자동 로드
        if (paramId || paramNo) {
            const savedMatch = state.library.find(item =>
                (paramId && String(item.postId) === paramId) || (paramNo && String(item.listingNo) === paramNo)
            );
            if (savedMatch) {
                openProjectFromLibrary(savedMatch.projectId);
                return;
            }
            const postMatch = state.listings.find(p =>
                (paramId && String(p.id) === paramId) || (paramNo && extractListingNo(p) === paramNo)
            );
            if (postMatch) {
                startNewProjectFromPost(postMatch);
                return;
            }
        }

        if (state.library.length > 0) {
            openProjectFromLibrary(state.library[0].projectId);
            return;
        }

        const initial = state.listings.find(p => extractListingNo(p) === '1820') || state.listings[0];
        if (initial) startNewProjectFromPost(initial);
    }

    window.mountCardNewsStudio = mountCardNewsStudio;
    window.__cardNewsStudio = {
        getState: () => state,
        renderSlideToBlob,
        exportZip,
        saveCurrentProject,
        openProjectFromLibrary
    };
})();
