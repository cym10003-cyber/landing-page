// =========================================================================
// 최가네부동산공인중개사사무소 카드뉴스 & PNG 자동 생성 엔진 (cardnews-generator.js)
// - Pretendard 네이티브 렌더링 (한글 단어 끊김 방지, 숫자 tabular-nums)
// - posts.json 원본 18~19종 법정 필수 기재사항 100% 자동 반영 & 과태료 안전 검증
// - 인스타 4:5 (1080x1350) + 네이버 블로그 1:1 (1080x1080) 실시간 미리보기 & PNG/ZIP 자동 추출
// - AI 한도 소모 0 / 브라우저 내 100% 클라이언트 사이드 렌더링
// =========================================================================
(function () {
    'use strict';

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
        { key: '01_cover', label: '1p 표지' },
        { key: '02_specs_summary', label: '2p 핵심 요약' },
        { key: '03_location', label: '3p 입지·노출' },
        { key: '04_facilities', label: '4p 시설·옵션' },
        { key: '05_space_plan', label: '5p 공간·업종' },
        { key: '06_insight', label: '6p 전문가 인사이트' },
        { key: '07_legal_details', label: '7p 상세 정보 (법정)' },
        { key: '08_cta', label: '8p 상담 문의' }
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
        currentPost: null,
        data: null,
        ratio: '4x5', // '4x5' | '1x1'
        includeBuildingPhotos: true,
        editable: false,
        activePhotoSlot: 'cover',
        dataUriCache: new Map(),
        isExporting: false
    };

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatKoreanMoney(raw) {
        return String(raw || '').trim().replace(/(?<!\d)(\d{4,})(만원|원)/g, (_, num, unit) => {
            return Number(num).toLocaleString('ko-KR') + unit;
        });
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

    function verifyLegalSpecs(specMap, isSale) {
        const warnings = [];
        const checks = [
            ['위치', ['위치', '소재지']],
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

        // 1) 매물정보 18~19종 블록 추출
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

        // 2) 특징 & 인사이트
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

        // 3) 이미지 목록 및 슬롯 배정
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

        // 4) 거래유형 & 스펙 정리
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

        const s3Points = [];
        if (content.includes('고산역') && content.includes('수성IC')) {
            s3Points.push({ title: '초역세권 교통 허브', desc: '대구 2호선 고산역 초역세권 & 수성IC 인접, 대구·경산·영남권 광역 이동 최적' });
        } else if (stM || rdM) {
            s3Points.push({ title: '핵심 대로변 · 역세권 입지', desc: `${locationFull} 핵심 상권, 대중교통 및 차량 접근성 우수` });
        } else {
            s3Points.push({ title: '우수한 접근성 · 핵심 입지', desc: `${locationFull} 중심 입지로 고객·임직원 방문 편리` });
        }
        if (content.includes('고속도로')) {
            s3Points.push({ title: '건물 전체 단독 브랜딩', desc: '타 업종 간섭 없이 외벽·옥상 간판 단독 활용, 고속도로에서도 건물 선명 노출' });
        } else {
            s3Points.push({ title: '뛰어난 가시성 · 브랜드 노출', desc: '대로변 유동인구와 차량 통행량에 자연스럽게 노출되는 우수한 홍보 입지' });
        }
        const parkNumM = actualParkNote.match(/(\d+대)/);
        s3Points.push({
            title: '여유로운 주차 환경',
            desc: `대장상 ${parkingReg || '협의'}${parkNumM ? ` / 현황 주차 약 ${parkNumM[1]} 가능` : ''}, 임직원 및 VIP 고객 방문 편리`
        });

        const acM = content.match(/천장형\s*냉난방기\s*(\d+대(?:\([^)]+\))?)/);
        const s4Items = [
            content.includes('인테리어')
                ? { num: '01', title: '최상급 인테리어 완비', desc: '모던 쇼룸·오피스 마감 즉시 활용' }
                : { num: '01', title: '쾌적한 내부 컨디션', desc: '즉시 입점 가능한 깔끔한 공간 구성' },
            acM
                ? {
                    num: '02',
                    title: `천장형 냉난방기 ${acM[1].replace(/\([^)]+\)/, '').trim()}`,
                    desc: content.includes('각층 3대') ? '1·2·3층 각 층 3대씩 완벽 설치' : '전 구역 냉난방 시스템 완비'
                }
                : { num: '02', title: '효율적 설비 인프라', desc: '업무·영업에 최적화된 기본 설비 구비' },
            elevator && elevator !== '없음'
                ? { num: '03', title: `엘리베이터 ${elevator} 운행`, desc: '전 층 쾌적한 수직 이동 동선' }
                : { num: '03', title: '편리한 출입 동선', desc: '고객 및 임직원 접근이 편리한 구조' },
            content.includes('호텔식') && bathCnt
                ? { num: '04', title: `호텔식 화장실 ${(bathCnt.match(/\d+개/) || [bathCnt])[0]}`, desc: '2층 고급 분리형 화장실 구비' }
                : { num: '04', title: bathCnt ? `화장실 ${bathCnt.split('(')[0].trim()}` : '즉시 입주 가능', desc: bathCnt ? `쾌적하게 관리된 ${bathCnt}` : (moveIn || '일정 협의 가능') }
        ];

        const perFloorM = content.match(/각\s*층\s*(?:면적\s*)?(약?\s*[\d.]+평\s*\([\d.]+㎡\))/);
        let s5;
        if (perFloorM) {
            const pPy = (perFloorM[1].match(/[\d.]+평/) || [''])[0];
            const pSq = (perFloorM[1].match(/\([\d.]+㎡\)/) || [''])[0];
            s5 = {
                head1: '층별 약',
                headAccent: pPy,
                head2: `${pSq} 입체 복합 운영`,
                cols: [
                    { floor: '1F', sub: `(약 ${pPy})`, desc: '브랜드 쇼룸 · 플래그십 스토어 · 전시장 · VIP 라운지' },
                    { floor: '2F', sub: `(약 ${pPy})`, desc: '고객 상담존 · 확장 전시 공간 또는 오피스 (호텔식 화장실 2개)' },
                    { floor: '3F', sub: `(약 ${pPy})`, desc: '본사 임직원 업무공간 · 임원실 · 회의실 · 백오피스' }
                ],
                recBiz
            };
        } else {
            s5 = {
                head1: '전용',
                headAccent: pyShort.replace('약 ', ''),
                head2: '효율적인 공간 활용 제안',
                cols: [
                    { floor: 'ZONE 1', sub: '고객 응대존', desc: '브랜드 쇼룸 · 접수 데스크 · 고객 대기 라운지' },
                    { floor: 'ZONE 2', sub: '메인 업무존', desc: '개방감 있는 핵심 업무 · 영업 · 진료 공간' },
                    { floor: 'ZONE 3', sub: '지원 공간', desc: '임원실 · 미팅룸 · 창고 및 스태프 휴게실' }
                ],
                recBiz
            };
        }

        const qM = insightPara.match(/'([^']{15,90})'/);
        const quote = qM ? qM[1] : (insightPara ? insightPara.split('.')[0].slice(0, 88) : `${locationShort} 핵심 입지에서 브랜드 가치와 운영 효율을 동시에 확보하는 추천 매물`);
        const dongToken = locationShort.split(/\s+/).pop() || locationShort;

        const kpis = [
            {
                big: (premium.includes('무권리') || commonFee === '없음') ? '0원' : (commonFee || '실속'),
                desc: (premium.includes('무권리') && commonFee === '없음') ? '바닥 권리금 · 공용관리비 부담 제로' : `권리금 ${premium || '협의'} · 공용관리비 ${commonFee || '확인'}`
            },
            {
                big: pyShort.replace('약 ', ''),
                desc: isWhole ? `${floorShort || targetFloors} 단독 사용으로 브랜드 독립성 극대화` : `${targetFloors} 반듯하고 효율적인 대형 평면`
            },
            {
                big: moveIn.includes('즉시') ? '즉시 입주' : (moveIn || '협의 입주'),
                desc: acM ? '인테리어 · 냉난방기 9대 완비로 빠른 오픈' : '깔끔한 컨디션으로 빠른 입점 · 오픈 가능'
            }
        ];

        const usageShort = usage.replace(/,?\s*\(건축물[^)]*\)/g, '').trim().replace(/,$/, '');

        return {
            id: String(post.id || ''),
            listingNo,
            title,
            date: post.date || '',
            isSale,
            locationFull,
            locationShort,
            areaRaw,
            pyShort,
            deposit,
            rent,
            salePrice,
            commonFee,
            indivFee,
            premium,
            approvalDate,
            direction,
            usage,
            usageShort,
            moveIn,
            parkingReg,
            parkingDisplay,
            elevator,
            targetFloors,
            tradeType,
            specs: enrichedSpecs,
            warnings: verifyLegalSpecs(specMap, isSale),
            relatedUsed: Object.entries(related).map(([k, v]) => `${k}(#${v.fromListing})`),
            gallery,
            images,
            slide1: {
                line1: locationShort,
                line2Accent,
                line2Main,
                subTags: subTags.join(' · '),
                priceText
            },
            slide3: {
                titleTop: content.includes('고속도로') ? '달구벌대로 + 고속도로' : `${locationShort} 핵심 입지`,
                titleBotNavy: content.includes('고속도로') ? '이중 노출' : '유동인구 ·',
                titleBotGold: content.includes('고속도로') ? '압도적 광고효과' : '압도적 가시성',
                points: s3Points
            },
            slide4: {
                titleTop: '초기 세팅비 확 줄이는',
                titleBot: approvalDate >= '2020' ? '풀옵션 준신축 컨디션' : '실속 있는 내부 컨디션',
                items: s4Items
            },
            slide5: s5,
            slide6: {
                title1: `왜 ${dongToken}`,
                title2: `${listingNo}번`,
                title3: isWhole ? '단독 통건물인가?' : '추천 매물인가?',
                quote,
                kpis
            }
        };
    }

    function formatPriceBoxHtml(priceText) {
        // 숫자+억/만/원 강조를 자동 스타일링
        return esc(priceText)
            .replace(/([\d,.]+(?:억원|억|만원|만|원))/g, '<span class="gold">$1</span>')
            .replace(/(\([^)]+\))/g, '<span class="muted">$1</span>');
    }

    function buildSlideElementHtml(d, ratio, slideIndex) {
        const no = esc(d.listingNo);
        const editAttr = state.editable ? ' contenteditable="true" spellcheck="false"' : '';
        const b = BROKER;

        if (slideIndex === 0) {
            return `
            <section class="cn-slide slide-1 ratio-${ratio}" data-slide="01_cover">
                <img class="s1-bg" crossorigin="anonymous" src="${esc(d.images.cover)}" alt="매물 대표 사진" />
                <div class="s1-grad"></div>
                <div class="s1-top-ribbon">
                    <span>${esc(b.shortOffice)} 추천 매물</span>
                    <div class="sep"></div>
                    <span>매물번호 ${no}</span>
                </div>
                <div class="s1-content">
                    <div class="s1-h1-1"${editAttr}>${esc(d.slide1.line1)}</div>
                    <div class="s1-h1-2"${editAttr}><span class="gold">${esc(d.slide1.line2Accent)}</span>${esc(d.slide1.line2Main)}</div>
                    <div class="s1-sub"${editAttr}>${esc(d.slide1.subTags)}</div>
                    <div class="s1-price-box"${editAttr}>${formatPriceBoxHtml(d.slide1.priceText)}</div>
                    <div class="s1-footer">
                        <span class="s1-swipe">밀어서 보기 →</span>
                        <span class="vsep">|</span>
                        <span class="site">${esc(b.website)}</span>
                    </div>
                </div>
            </section>`;
        }

        if (slideIndex === 1) {
            const rentClean = d.rent.replace(/\s*부가세별도.*/, '').trim();
            const priceLabel = d.isSale ? '매매가 · 거래형태' : '임대료 · 거래형태';
            const priceVal = d.isSale
                ? `매매가 ${d.salePrice}\n(${d.tradeType || '매매계약'})`
                : `보증금 ${d.deposit} / 월세 ${rentClean}\n(임대차 월세 · 부가세별도)`;
            const dirClean = d.direction.includes('(') ? d.direction : d.direction;
            const cards = [
                [ICONS.pin, '위치(소재지)', `${d.locationFull}\n(${(d.slide1.subTags.split(' · ')[0] || '핵심 입지')})`],
                [ICONS.layers, '면적', d.areaRaw.replace(/,\s*/, '\n')],
                [ICONS.won, priceLabel, priceVal],
                [ICONS.doc, '관리비 · 권리금', `공용관리비 ${d.commonFee || '없음'} ·\n${d.premium || '협의'}`],
                [ICONS.bldg, '승인일 · 방향', `${d.approvalDate} 사용승인\n${dirClean}`],
                [ICONS.store, '입주 · 용도', `${d.moveIn} ·\n${d.usageShort}`]
            ];
            const cardsHtml = cards.map(([ic, lb, vl]) => `
                <div class="spec-mini-card">
                    <div class="mini-icon">${ic}</div>
                    <div class="mini-accent"></div>
                    <div class="mini-body">
                        <div class="mini-label">${esc(lb)}</div>
                        <div class="mini-val"${editAttr}>${vl.split('\n').map(esc).join('<br>')}</div>
                    </div>
                </div>`).join('');
            return `
            <section class="cn-slide slide-2 ratio-${ratio}" data-slide="02_specs_summary">
                <div class="s2-hero">
                    <img crossorigin="anonymous" src="${esc(d.images.showroom)}" alt="내부 전경" />
                    <div class="s2-tag"><span class="num">01</span><span class="lbl">핵심 조건 요약</span></div>
                </div>
                <div class="s2-body">
                    <div class="s2-subno">매물번호 ${no}</div>
                    <div class="s2-title"><span class="accent">핵심 조건</span> 한눈에 보기</div>
                    <div class="s2-grid">${cardsHtml}</div>
                </div>
                <div class="s2-foot">
                    <span>개별관리비 ${esc(d.indivFee || '실비정산')}</span>
                    <span class="bar">|</span>
                    <span>${esc(d.targetFloors)} ${d.slide6.title3.startsWith('단독') ? '전 층 단독 사용' : '즉시 상담 가능'}</span>
                </div>
            </section>`;
        }

        if (slideIndex === 2) {
            const pIcons = [ICONS.pin, ICONS.bldg, ICONS.car];
            const ptsHtml = d.slide3.points.slice(0, 3).map((pt, i) => `
                <div class="s3-card">
                    <div class="s3-icon-box">${pIcons[i % 3]}</div>
                    <div class="s3-text">
                        <div class="s3-card-title"${editAttr}>${esc(pt.title)}</div>
                        <div class="s3-card-desc"${editAttr}>${esc(pt.desc)}</div>
                    </div>
                </div>`).join('');
            return `
            <section class="cn-slide slide-3 ratio-${ratio}" data-slide="03_location">
                <div class="s3-top">
                    <div class="s3-badge-row">
                        <span class="s3-num">02</span>
                        <span class="s3-tag-txt">입지 · 노출 강점</span>
                    </div>
                    <div class="s3-title"${editAttr}>
                        ${esc(d.slide3.titleTop)}<br>
                        ${esc(d.slide3.titleBotNavy)} <span class="gold">${esc(d.slide3.titleBotGold)}</span>
                    </div>
                </div>
                <div class="s3-photos">
                    <img crossorigin="anonymous" src="${esc(d.images.cover)}" alt="외관 및 전면" />
                    <img crossorigin="anonymous" src="${esc(d.images.parking)}" alt="주차 공간" />
                </div>
                <div class="s3-list">${ptsHtml}</div>
                <div class="brand-footer">
                    <span class="gold">${esc(b.office)}</span>
                    <span class="sep">|</span>
                    <span>대구 상업용 부동산 전문</span>
                </div>
            </section>`;
        }

        if (slideIndex === 3) {
            const itemsHtml = d.slide4.items.slice(0, 4).map(it => `
                <div class="s4-item">
                    <div class="s4-num">${esc(it.num)}</div>
                    <div class="s4-item-body">
                        <div class="s4-item-title"${editAttr}>${esc(it.title)}</div>
                        <div class="s4-item-desc"${editAttr}>${esc(it.desc)}</div>
                    </div>
                </div>`).join('');
            return `
            <section class="cn-slide slide-4 ratio-${ratio}" data-slide="04_facilities">
                <div class="s4-header">
                    <div class="s4-num-block">
                        <div class="s4-num-big">03</div>
                        <div class="s4-num-sub">시설 · 옵션</div>
                    </div>
                    <div class="s4-title-wrap">
                        <div class="s4-t1"${editAttr}>${esc(d.slide4.titleTop)}</div>
                        <div class="s4-t2"${editAttr}>${esc(d.slide4.titleBot)}</div>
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
                    <span class="gold">${esc(b.office)}</span>
                    <span class="sep">|</span>
                    <span>대구 상업용 부동산 전문</span>
                </div>
            </section>`;
        }

        if (slideIndex === 4) {
            const cIcons = [ICONS.store, ICONS.bldg, ICONS.layers];
            const colsHtml = d.slide5.cols.slice(0, 3).map((c, i) => `
                <div class="s5-col">
                    <div class="s5-col-icon">${cIcons[i % 3]}</div>
                    <div class="s5-col-floor"${editAttr}>${esc(c.floor)}</div>
                    <div class="s5-col-sub"${editAttr}>${esc(c.sub)}</div>
                    <div class="s5-col-divider"></div>
                    <div class="s5-col-desc"${editAttr}>${esc(c.desc)}</div>
                </div>`).join('');
            return `
            <section class="cn-slide slide-5 ratio-${ratio}" data-slide="05_space_plan">
                <div class="s5-top">
                    <div class="s5-badge">04  |  공간 활용 · 추천 업종</div>
                    <div class="s5-h1"${editAttr}>${esc(d.slide5.head1)} <span class="gold">${esc(d.slide5.headAccent)}</span></div>
                    <div class="s5-h2"${editAttr}>${esc(d.slide5.head2)}</div>
                </div>
                <div class="s5-sheet">
                    <div class="s5-photos">
                        <img crossorigin="anonymous" src="${esc(d.images.office)}" alt="업무 공간" />
                        <img crossorigin="anonymous" src="${esc(d.images.meeting)}" alt="회의 공간" />
                    </div>
                    <div class="s5-cols">${colsHtml}</div>
                    <div class="s5-rec">
                        <div class="s5-rec-lbl">추천 업종</div>
                        <div class="s5-rec-val"${editAttr}>${esc(d.slide5.recBiz)}</div>
                    </div>
                </div>
            </section>`;
        }

        if (slideIndex === 5) {
            const kIcons = [ICONS.won, ICONS.bldg, ICONS.key];
            const kpisHtml = d.slide6.kpis.slice(0, 3).map((k, i) => `
                <div class="s6-kpi">
                    <div class="s6-kpi-icon">${kIcons[i % 3]}</div>
                    <div class="s6-kpi-big"${editAttr}>${esc(k.big)}</div>
                    <div class="s6-kpi-desc"${editAttr}>${esc(k.desc)}</div>
                </div>`).join('');
            return `
            <section class="cn-slide slide-6 ratio-${ratio}" data-slide="06_insight">
                <img class="s6-bg" crossorigin="anonymous" src="${esc(d.images.showroom)}" alt="" />
                <div class="s6-wrap">
                    <div>
                        <div class="s6-badge"><span class="box">05</span> 전문가 인사이트</div>
                        <div class="s6-title"${editAttr}>
                            ${esc(d.slide6.title1)}<br>
                            <span class="gold">${esc(d.slide6.title2)}</span><br>
                            ${esc(d.slide6.title3)}
                        </div>
                        <div class="s6-quote"${editAttr}>
                            <span class="q">“</span> ${esc(d.slide6.quote)} <span class="q">”</span>
                        </div>
                    </div>
                    <div class="s6-kpis">${kpisHtml}</div>
                </div>
            </section>`;
        }

        if (slideIndex === 6) {
            const specs = d.specs;
            const isOdd = specs.length % 2 === 1;
            const rowCount = Math.ceil(specs.length / 2) || 9;
            const cardsHtml = specs.map((sp, idx) => {
                const isPrice = PRICE_KEYWORDS.some(pk => sp.rawKey.includes(pk));
                const spanCls = isOdd && idx === specs.length - 1 ? ' span-2' : '';
                const priceCls = isPrice ? ' is-price' : '';
                const lines = sp.value.split('\n');
                const multiCls = (lines.length > 1 || sp.value.length > 24) ? ' is-multiline' : '';
                return `
                <div class="s7-card${priceCls}${spanCls}">
                    <div class="s7-bar"></div>
                    <div class="s7-inner">
                        <div class="s7-label"><span class="s7-idx">${String(idx + 1).padStart(2, '0')}</span> ${esc(sp.key)}</div>
                        <div class="s7-val${multiCls}"${editAttr}>${lines.map(esc).join('<br>')}</div>
                    </div>
                </div>`;
            }).join('');
            return `
            <section class="cn-slide slide-7 ratio-${ratio}" data-slide="07_legal_details">
                <div class="s7-header">
                    <div class="s7-tag">06  |  공인중개사법 표시·광고 의무 기재사항</div>
                    <div class="s7-title">매물번호 ${no} 상세 정보</div>
                </div>
                <div class="s7-grid-wrap" style="grid-template-rows: repeat(${rowCount}, minmax(0, 1fr));">${cardsHtml}</div>
                <div class="s7-footer">
                    <div class="s7-f1">${esc(b.office)}  |  대표 ${esc(b.rep)}  |  ${esc(b.phone)}</div>
                    <div class="s7-f2">${esc(b.address)}  |  등록번호 ${esc(b.regNo)}  |  매수신청대리인 ${esc(b.auctionReg)}</div>
                </div>
            </section>`;
        }

        return `
        <section class="cn-slide slide-8 ratio-${ratio}" data-slide="08_cta">
            <div class="s8-diag">
                <img crossorigin="anonymous" src="${esc(d.images.cover)}" alt="" />
            </div>
            <div class="s8-main">
                <div class="s8-top-center">
                    <div class="s8-pill">상가 · 사무실 · 사옥 중개 전문</div>
                    <div class="s8-no">매물번호 ${no}</div>
                    <div class="s8-h1">현장 투어 ·<br>맞춤 상담</div>
                </div>
                <div class="s8-profile-row">
                    <div class="s8-avatar">
                        <img crossorigin="anonymous" src="${esc(d.images.agent)}" alt="대표소장 ${esc(b.rep)}" />
                    </div>
                    <div class="s8-contact-card">
                        <div class="s8-phone-circle">${ICONS.phone}</div>
                        <div class="s8-rep">${esc(b.shortOffice)} 대표소장 <span class="gold">${esc(b.rep)}</span></div>
                        <div class="s8-tel-main">${esc(b.phone)}</div>
                        <div class="s8-tel-sub">(유선 ${esc(b.tel)})</div>
                    </div>
                </div>
                <div class="s8-channels">
                    <span>지도로 보는 실매물 <span class="gold">${esc(b.website)}</span></span>
                    <span class="sep">|</span>
                    <span>인스타 ${esc(b.insta)}</span>
                    <span class="sep">|</span>
                    <span>네이버 블로그 <span class="gold">${esc(b.blogName)}</span></span>
                </div>
                <div class="s8-trust">
                    <div class="s8-shield">${ICONS.shield}</div>
                    <div class="s8-trust-txt">${esc(b.trustLine1)}<br>${esc(b.trustLine2)}</div>
                </div>
            </div>
            <div class="s8-legal">
                <div class="s8-legal-icon">${ICONS.bldg}</div>
                <div class="s8-legal-lines">
                    <div class="strong">${esc(b.office)}  |  대표 ${esc(b.rep)}</div>
                    <div>${esc(b.address)}</div>
                    <div>등록번호 ${esc(b.regNoFull)}  |  매수신청대리인 ${esc(b.auctionReg)}</div>
                </div>
            </div>
        </section>`;
    }

    function buildCaptionText(d) {
        const b = BROKER;
        const no = d.listingNo;
        const specLines = d.specs.map(sp => `✅ ${sp.key}: ${sp.value.replace(/\n/g, ' ')}`);
        return [
            `[매물번호 ${no}] ${d.slide1.line1} ${d.slide1.line2Accent} ${d.slide1.line2Main} 🏢`,
            '',
            `“${d.slide6.quote}”`,
            '',
            ...specLines,
            '',
            `💡 추천 업종: ${d.slide5.recBiz}`,
            '',
            '📞 현장 투어 및 맞춤 상담',
            `${b.office} 대표소장 ${b.rep}`,
            `${b.phone} / ${b.tel}`,
            `🗺️ 실매물 지도 검색 👉 ${b.website} (매물번호 ${no} 검색)`,
            `📝 네이버 블로그: ${b.blogName}`,
            '',
            '[개업공인중개사 정보]',
            `${b.office} | 대표 ${b.rep} | ${b.address}`,
            `등록번호 ${b.regNoFull} | 매수신청대리인 ${b.auctionReg}`,
            '',
            `#대구상가임대 #대구사무실임대 #대구사옥임대 #최가네부동산 #${b.blogName} #choi114 #매물번호${no}`
        ].join('\n');
    }

    function buildBlogTitle(d) {
        return `[매물번호 ${d.listingNo}] ${d.title}`;
    }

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
                await new Promise(res => {
                    img.onload = res;
                    img.onerror = res;
                });
            }
        }));
    }

    async function getCachedFontEmbedCss(sampleEl) {
        if (state.fontEmbedCss !== undefined) return state.fontEmbedCss;
        try {
            const css = await window.htmlToImage.getFontEmbedCSS(sampleEl, {
                preferredFontFormat: 'woff2'
            });
            state.fontEmbedCss = css || '';
        } catch (err) {
            console.warn('[cardnews] fontEmbedCSS fallback:', err);
            state.fontEmbedCss = '';
        }
        return state.fontEmbedCss;
    }

    async function renderSlideToBlob(d, ratio, slideIndex) {
        const stage = document.getElementById('cn-export-stage');
        const w = 1080;
        const h = ratio === '4x5' ? 1350 : 1080;

        // 현재 화면에서 직접 수정(contenteditable)한 내용이 같은 비율이면 DOM 복사, 다른 비율이면 데이터 기반 렌더
        const liveCard = document.querySelector(`#cn-preview-grid .cn-slide[data-slide="${SLIDE_META[slideIndex].key}"]`);
        if (liveCard && ratio === state.ratio) {
            stage.innerHTML = '';
            const clone = liveCard.cloneNode(true);
            clone.querySelectorAll('[contenteditable]').forEach(el => el.removeAttribute('contenteditable'));
            stage.appendChild(clone);
        } else {
            stage.innerHTML = buildSlideElementHtml(d, ratio, slideIndex);
        }

        const slideEl = stage.querySelector('.cn-slide');
        slideEl.style.transform = 'none';
        slideEl.style.boxShadow = 'none';

        await inlineImagesInNode(slideEl);
        if (document.fonts && document.fonts.ready) {
            await document.fonts.ready;
        }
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
        setTimeout(() => {
            URL.revokeObjectURL(url);
            a.remove();
        }, 1200);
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
            setProgress(true, `${meta.label} (${state.ratio}) PNG 렌더링 중...`, 50);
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

    function renderComplianceBanner() {
        const box = document.getElementById('cn-compliance-box');
        if (!box || !state.data) return;
        const d = state.data;
        const warnCount = d.warnings.length;
        const relNote = d.relatedUsed.length
            ? `<span class="cn-chip cn-chip-info">동일 건물 보조사진: ${esc(d.relatedUsed.join(', '))}</span>`
            : `<span class="cn-chip cn-chip-neutral">해당 매물 본문 사진만 사용</span>`;

        if (warnCount === 0) {
            box.className = 'cn-compliance is-ok';
            box.innerHTML = `
                <div class="cn-comp-left">
                    <span class="cn-comp-badge">🛡️ 과태료 안전 검증 통과</span>
                    <span class="cn-comp-text">매물정보 법정 기재사항 <b>${d.specs.length}개 항목</b> · 방향 기준점 · 개업공인중개사 정보 · <b>${esc(BROKER.blogName)}</b> 100% 반영</span>
                </div>
                <div class="cn-comp-right">${relNote}</div>`;
        } else {
            box.className = 'cn-compliance is-warn';
            box.innerHTML = `
                <div class="cn-comp-left">
                    <span class="cn-comp-badge">⚠️ 법정 표기 점검 필요 (${warnCount}건)</span>
                    <span class="cn-comp-text">${d.warnings.map(esc).join(' / ')}</span>
                </div>
                <div class="cn-comp-right">${relNote}</div>`;
        }
    }

    function renderEditPanel() {
        const d = state.data;
        if (!d) return;
        const setVal = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.value = val || '';
        };
        setVal('ed-line1', d.slide1.line1);
        setVal('ed-line2-accent', d.slide1.line2Accent);
        setVal('ed-line2-main', d.slide1.line2Main);
        setVal('ed-sub-tags', d.slide1.subTags);
        setVal('ed-price-text', d.slide1.priceText);
        setVal('ed-s3-top', d.slide3.titleTop);
        setVal('ed-s3-gold', d.slide3.titleBotGold);
        setVal('ed-rec-biz', d.slide5.recBiz);
        setVal('ed-quote', d.slide6.quote);
        setVal('cn-caption-text', buildCaptionText(d));
        setVal('cn-blog-title', buildBlogTitle(d));

        // 사진 슬롯 선택기 + 갤러리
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
        renderPhotoGallery();
    }

    function renderPhotoGallery() {
        const gal = document.getElementById('cn-photo-gallery');
        if (!gal || !state.data) return;
        const curUrl = state.data.images[state.activePhotoSlot];
        gal.innerHTML = state.data.gallery.map((im, idx) => `
            <button type="button" class="cn-thumb-btn${im.url === curUrl ? ' is-active' : ''}" data-url="${esc(im.url)}" title="${esc(im.tag)}">
                <img src="${esc(im.url)}" alt="${esc(im.tag)}" loading="lazy" />
                <span>${esc(im.tag)}</span>
            </button>`).join('');
        gal.querySelectorAll('.cn-thumb-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                state.data.images[state.activePhotoSlot] = btn.dataset.url;
                renderPhotoGallery();
                renderPreviewGrid();
                showToast('사진이 교체되었습니다.');
            });
        });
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
                    <button type="button" class="cn-mini-dl" data-idx="${idx}">PNG 저장</button>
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
            if (wrap) {
                wrap.style.transform = `scale(${scale})`;
            }
        });
    }

    function selectPost(post) {
        if (!post) return;
        state.currentPost = post;
        state.data = parseListingData(state.posts, post, state.includeBuildingPhotos);
        const searchInput = document.getElementById('cn-listing-search');
        if (searchInput) searchInput.value = state.data.listingNo;
        const selectEl = document.getElementById('cn-listing-select');
        if (selectEl) selectEl.value = String(post.id);

        renderComplianceBanner();
        renderEditPanel();
        renderPreviewGrid();

        const titleEl = document.getElementById('cn-active-title');
        if (titleEl) {
            titleEl.textContent = `[매물번호 ${state.data.listingNo}] ${state.data.title}`;
        }
    }

    function populateListingSelect(query) {
        const selectEl = document.getElementById('cn-listing-select');
        if (!selectEl) return;
        const q = String(query || '').trim().toLowerCase();
        const filtered = state.listings.filter(p => {
            if (!q) return true;
            const no = extractListingNo(p).toLowerCase();
            const title = (p.title || '').toLowerCase();
            const addr = (p.address || '').toLowerCase();
            return no.includes(q) || title.includes(q) || addr.includes(q);
        });
        selectEl.innerHTML = filtered.slice(0, 120).map(p => {
            const no = extractListingNo(p);
            const priv = p.isPrivate ? '[비공개] ' : '';
            return `<option value="${esc(p.id)}">#${esc(no)} | ${priv}${esc((p.title || '').slice(0, 56))}</option>`;
        }).join('');
        if (state.currentPost) {
            selectEl.value = String(state.currentPost.id);
        }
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
            if (exact) {
                selectPost(exact);
                showToast(`매물번호 ${extractListingNo(exact)}번을 불러왔습니다.`);
                return;
            }
            const fuzzy = state.listings.find(p =>
                (p.title || '').includes(q) || (p.address || '').includes(q)
            );
            if (fuzzy) {
                selectPost(fuzzy);
                showToast(`매물번호 ${extractListingNo(fuzzy)}번을 불러왔습니다.`);
            } else {
                showToast(`매물번호 "${q}"을(를) 찾을 수 없습니다.`);
            }
        };

        if (loadBtn) loadBtn.addEventListener('click', doSearchLoad);
        if (searchInput) {
            searchInput.addEventListener('keydown', e => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    doSearchLoad();
                }
            });
            searchInput.addEventListener('input', () => populateListingSelect(searchInput.value));
        }
        if (selectEl) {
            selectEl.addEventListener('change', () => {
                const p = state.listings.find(x => String(x.id) === selectEl.value);
                if (p) selectPost(p);
            });
        }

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
                if (state.currentPost) selectPost(state.currentPost);
            });
        }

        // 카드 직접 클릭 편집 토글
        const editToggle = document.getElementById('cn-toggle-inline-edit');
        if (editToggle) {
            editToggle.addEventListener('change', () => {
                state.editable = editToggle.checked;
                renderPreviewGrid();
                showToast(state.editable ? '카드 위 텍스트를 직접 클릭해 수정할 수 있습니다.' : '직접 편집 모드를 종료했습니다.');
            });
        }

        // 좌측 문구 입력 실시간 반영
        const fieldBindings = [
            ['ed-line1', v => { state.data.slide1.line1 = v; }],
            ['ed-line2-accent', v => { state.data.slide1.line2Accent = v; }],
            ['ed-line2-main', v => { state.data.slide1.line2Main = v; }],
            ['ed-sub-tags', v => { state.data.slide1.subTags = v; }],
            ['ed-price-text', v => { state.data.slide1.priceText = v; }],
            ['ed-s3-top', v => { state.data.slide3.titleTop = v; }],
            ['ed-s3-gold', v => { state.data.slide3.titleBotGold = v; }],
            ['ed-rec-biz', v => { state.data.slide5.recBiz = v; }],
            ['ed-quote', v => { state.data.slide6.quote = v; }]
        ];
        fieldBindings.forEach(([id, updater]) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener('input', () => {
                if (!state.data) return;
                updater(el.value);
                renderPreviewGrid();
                const cap = document.getElementById('cn-caption-text');
                if (cap) cap.value = buildCaptionText(state.data);
            });
        });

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

        // 캡션 · 블로그 제목 복사
        const copyCapBtn = document.getElementById('cn-copy-caption');
        if (copyCapBtn) {
            copyCapBtn.addEventListener('click', async () => {
                const txt = document.getElementById('cn-caption-text').value;
                await navigator.clipboard.writeText(txt);
                showToast('✅ 인스타그램 캡션을 복사했습니다.');
            });
        }
        const copyBlogBtn = document.getElementById('cn-copy-blog-title');
        if (copyBlogBtn) {
            copyBlogBtn.addEventListener('click', async () => {
                const txt = document.getElementById('cn-blog-title').value;
                await navigator.clipboard.writeText(txt);
                showToast('✅ 네이버 블로그 추천 제목을 복사했습니다.');
            });
        }
    }

    async function mountCardNewsStudio() {
        await loadPostsData();
        populateListingSelect('');
        bindEvents();

        const params = new URLSearchParams(window.location.search);
        const paramNo = (params.get('no') || '').trim();
        const paramId = (params.get('id') || '').trim();
        let initial = null;
        if (paramId) initial = state.listings.find(p => String(p.id) === paramId);
        if (!initial && paramNo) initial = state.listings.find(p => extractListingNo(p) === paramNo);
        if (!initial) initial = state.listings.find(p => extractListingNo(p) === '1820') || state.listings[0];

        if (initial) selectPost(initial);
    }

    window.mountCardNewsStudio = mountCardNewsStudio;
    window.__cardNewsStudio = {
        getState: () => state,
        renderSlideToBlob,
        exportZip
    };
})();
