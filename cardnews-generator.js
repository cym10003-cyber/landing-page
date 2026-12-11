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
    const THEME_LOCAL_KEY = 'choi_cardnews_theme_v1';

    const CN_THEMES = [
        // 릴스·카드뉴스·보관함 15종 100% 통일 (RS_THEMES · ML_THEMES 동일 순서 · 동일 ID)
        { id: 'editorial', label: '✨ 매거진 에디토리얼', desc: '시네마 그라데이션 · 샴페인 골드 (15종 통일)', swatches: ['#0B1628', '#E8C574', '#FAF8F4'] },
        { id: 'doac_noir', label: '🖤 DOAC 시네마 누아르', desc: 'The Diary Of A CEO · 매트 옵시디언 · 크림·골드', swatches: ['#0A0B0E', '#E8C574', '#F5F0E6'] },
        { id: 'ali_paper', label: '📄 Ali 웜 페이퍼', desc: 'Ali Abdaal · 도트 페이퍼 · 파스텔 형광펜 스윕', swatches: ['#FBF9F4', '#FDE68A', '#1C1917'] },
        { id: 'arthur_editorial', label: '🏛️ Arthur 에디토리얼', desc: 'Dr. Arthur Brooks · 딥슬레이트 · 스카이 코발트', swatches: ['#0A1324', '#60A5FA', '#F8FAFC'] },
        { id: 'glass_card', label: '💎 프로스트 글래스', desc: '모던 네이비 반투명 글래스 카드', swatches: ['#0B2545', '#38BDF8', '#F0F7FF'] },
        { id: 'minimal_white', label: '🏛️ 갤러리 화이트', desc: '건축 매거진 화이트 프레임', swatches: ['#FFFFFF', '#003891', '#C89B3C'] },
        { id: 'bold_shorts', label: '🔥 임팩트 숏폼', desc: '고대비 블랙 · 시그널 하이라이트', swatches: ['#111318', '#FACC15', '#F4F4F6'] },
        { id: 'warm_ivory', label: '🤍 웜 아이보리', desc: '킨포크 감성 아이보리 · 골드 테두리', swatches: ['#F6F2EA', '#B89146', '#3B2F1E'] },
        { id: 'clean_frame', label: '🖼️ 클린 미니멀', desc: '순백 와이드 사진 · 군더더기 제로', swatches: ['#FFFFFF', '#0F172A', '#003891'] },
        { id: 'midnight_gold', label: '👑 미드나잇 골드', desc: 'VIP 빌딩 · 샴페인 골드 인셋 프레임', swatches: ['#081122', '#D4AF37', '#FAF8F2'] },
        { id: 'cinema_lower', label: '🎬 시네마 로어서드', desc: '사진 85% 노출 · 다큐멘터리 자막', swatches: ['#07152B', '#60A5FA', '#E8C574'] },
        { id: 'classic', label: '🏢 최가네 클래식', desc: '딥 네이비 · 앰버 골드 · 신뢰감 기본형', swatches: ['#002661', '#F59E0B', '#F3F6FB'] },
        { id: 'warm_sand', label: '🌿 웜 샌드 베이지', desc: '에스프레소 브라운 · 린넨 베이지 · 감성 인테리어', swatches: ['#2D231E', '#C28550', '#FAF6F1'] },
        { id: 'sage_forest', label: '🌲 세이지 포레스트', desc: '딥 포레스트 그린 · 샴페인 골드 · 사옥/병의원', swatches: ['#0F352C', '#E5C17B', '#F3F7F5'] },
        { id: 'monochrome_slate', label: '▫️ 모노 블랙 & 실버', desc: '무채색 건축 포트폴리오 · 군더더기 제로', swatches: ['#111827', '#64748B', '#F8FAFC'] }
    ];

    const LIGHT_GALLERY_THEMES = new Set(['minimal_white', 'warm_ivory', 'clean_frame', 'ali_paper']);

    function isLightGalleryTheme(themeId) {
        return LIGHT_GALLERY_THEMES.has(normalizeThemeId(themeId));
    }

    function normalizeThemeId(id) {
        return CN_THEMES.some(t => t.id === id) ? id : 'classic';
    }

    function loadSavedTheme() {
        try {
            return normalizeThemeId(localStorage.getItem(THEME_LOCAL_KEY) || 'classic');
        } catch (_) {
            return 'classic';
        }
    }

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
        { id: 'cover', label: '1p 표지 메인 사진', short: '표지 사진', slideIndex: 0, aspect45: 1080 / 1350, aspect11: 1080 / 1080 },
        { id: 'showroom', label: '2p 핵심요약 상단 사진', short: '2p 상단 사진', slideIndex: 1, aspect45: 1080 / 455, aspect11: 1080 / 325 },
        { id: 's3_left', label: '3p 입지·노출 좌측 사진', short: '3p 좌측 사진', slideIndex: 2, aspect45: 479 / 365, aspect11: 487 / 270 },
        { id: 'parking', label: '3p 입지·노출 우측 사진', short: '3p 우측 사진', slideIndex: 2, aspect45: 479 / 365, aspect11: 487 / 270 },
        { id: 'hall', label: '4p 시설·옵션 상단 사진', short: '4p 상단 사진', slideIndex: 3, aspect45: 588 / 327, aspect11: 598 / 266 },
        { id: 'elev', label: '4p 시설·옵션 중단 사진', short: '4p 중단 사진', slideIndex: 3, aspect45: 588 / 327, aspect11: 598 / 266 },
        { id: 'bathroom', label: '4p 시설·옵션 하단 사진', short: '4p 하단 사진', slideIndex: 3, aspect45: 588 / 327, aspect11: 598 / 266 },
        { id: 'office', label: '5p 공간·업종 좌측 사진', short: '5p 좌측 사진', slideIndex: 4, aspect45: 493 / 346, aspect11: 499 / 258 },
        { id: 'meeting', label: '5p 공간·업종 우측 사진', short: '5p 우측 사진', slideIndex: 4, aspect45: 493 / 346, aspect11: 499 / 258 },
        { id: 's6_bg', label: '6p 인사이트 배경 사진', short: '6p 배경 사진', slideIndex: 5, aspect45: 702 / 742, aspect11: 702 / 594 },
        { id: 'agent', label: '8p 대표소장 프로필 사진', short: '8p 프로필', slideIndex: 7, aspect45: 1, aspect11: 1, isCircle: true }
    ];

    const SLIDE_PHOTO_SLOTS = {
        0: ['cover'],
        1: ['showroom'],
        2: ['s3_left', 'parking'],
        3: ['hall', 'elev', 'bathroom'],
        4: ['office', 'meeting'],
        5: ['s6_bg'],
        7: ['agent']
    };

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
        theme: loadSavedTheme(),
        activeEditSlide: 0, // 0..7
        includeBuildingPhotos: true,
        editable: true, // 카드 위 직접 클릭 수정 기본 활성화!
        activePhotoSlot: 'cover',
        photoModalOpen: false,
        photoModalSlideIndex: null,
        dataUriCache: new Map(),
        fontEmbedCss: undefined,
        isExporting: false,
        isSaving: false,
        isPolishing: false,
        writerStyle: (typeof window !== 'undefined' && window.ChoiCopyWriter && typeof window.ChoiCopyWriter.getSavedStyle === 'function')
            ? window.ChoiCopyWriter.getSavedStyle()
            : 'column',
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

    // ================= SMART LISTING RECOGNITION HELPERS (v3) =================
    const DAEGU_STATIONS = [
        '대구한의대학교병원역', '칠곡경대병원역', '수성구민운동장역', '성서산업단지역', '서부정류장역',
        '어린이세상역', '설화명곡역', '칠곡운암역', '팔달시장역', '칠성시장역', '매천시장역', '서문시장역',
        '달성공원역', '건들바위역', '청라언덕역', '경대병원역', '영대병원역', '수성구청역', '수성시장역',
        '대구은행역', '동대구역', '서대구역', '반월당역', '중앙로역', '반고개역', '계명대역', '영남대역',
        '수성못역', '대봉교역', '북구청역', '동구청역', '아양교역', '반야월역', '현충로역', '안지랑역',
        '대구역', '경산역', '범어역', '만촌역', '담티역', '연호역', '대공원역', '고산역', '신매역',
        '사월역', '정평역', '임당역', '내당역', '두류역', '감삼역', '죽전역', '용산역', '이곡역',
        '강창역', '대실역', '다사역', '문양역', '황금역', '지산역', '범물역', '용지역', '명덕역',
        '남산역', '원대역', '만평역', '공단역', '팔달역', '매천역', '태전역', '구암역', '동천역',
        '팔거역', '학정역', '신천역', '동촌역', '해안역', '방촌역', '용계역', '율하역', '신기역',
        '각산역', '안심역', '부호역', '하양역', '교대역', '대명역', '송현역', '월촌역', '상인역',
        '월배역', '진천역', '대곡역', '화원역'
    ];

    const DAEGU_LANDMARKS = [
        '대구지방법원 앞', '대구지방법원', '수성네거리', '범어네거리', '황금네거리', '만촌네거리',
        '죽전네거리', '두류네거리', '반월당네거리', '공평네거리', '봉산육거리', '삼덕네거리',
        '성당못네거리', '본리네거리', '신남네거리', '수성IC', '동대구IC', '북대구IC', '남대구IC',
        '법조타운', '수성구청', '동성로', '들안길', '반월당', '목련시장', '새길시장', '서문시장',
        '칠성시장', '북성로', '동성초네거리', '동성학교네거리', '신세계백화점'
    ];

    const DAEGU_ROADS = [
        '달구벌대로변', '달구벌대로', '동대구로', '범어로', '수성로', '들안로', '청수로',
        '국채보상로', '중앙대로', '태평로', '신천대로', '화랑로', '동촌로', '월배로',
        '와룡로', '구마로', '성서로', '달서대로', '서대구로', '신암로', '비슬로',
        '앞산순환로', '명덕로', '대명로', '공평로', '경산로',
        '대학로', '팔달로', '칠곡중앙대로', '호국로', '유니버시아드로'
    ];

    function stripPostBoilerplate(rawContent) {
        let s = String(rawContent || '').normalize('NFC');
        s = s.replace(/!\[[^\]]*\]\([^)]+\)/g, '').replace(/<video[\s\S]*?<\/video>/gi, '');
        // 상단 고정 홍보 배너("📢달구벌대로변 50~300평대 중대형 매물 모두 확보 중📢" 등) 제거 -> 엉뚱한 달구벌대로 오인식 차단
        s = s.replace(/📢[^\n]*(?:모두\s*확보\s*중|매물\s*다수\s*확보|상가\s*전문)[^\n]*/g, '');
        s = s.replace(/✨[^\n]*최가네부동산[^\n]*/g, '');
        s = s.replace(/😊[^\n]*010-3548-4000[^\n]*/g, '');
        s = s.replace(/━+[\s\S]*?choi114\.com[\s\S]*?━+/g, '');
        // 하단 고정 이력·중개사무소 정보 컷 -> 타 매물 역명·단독·인테리어 누수 원천 차단
        const cutIdx = s.search(/🏬\s*주요중개\s*이력|주요중개\s*이력|🏬\s*개업공인중개사\s*정보|개업공인중개사\s*정보/);
        if (cutIdx >= 0) s = s.slice(0, cutIdx);

        // "💼본 건물 내 다른 매물💼" 구간만 분리 추출(본문 서술은 보존!)
        let otherUnitsBlock = '';
        const otherRe = /💼\s*본\s*건물\s*내\s*다른\s*매물\s*💼?([\s\S]*?)(?=\n\s*(?:📢|⭐|Q\.|🏢|$))/;
        const om = s.match(otherRe);
        if (om) {
            otherUnitsBlock = om[1].trim();
            s = s.replace(otherRe, '\n');
        }
        return { mainBody: s.trim(), otherUnitsBlock };
    }

    function normalizeSpecKey(k) {
        return String(k || '').replace(/\s+/g, '').trim();
    }

    function getSpecVal(specMapNorm, ...keys) {
        for (const k of keys) {
            const nk = normalizeSpecKey(k);
            if (specMapNorm[nk]) return specMapNorm[nk];
        }
        return '';
    }

    function shortenMoneyToken(raw) {
        const s = formatKoreanMoney(raw || '');
        return s
            .replace(/\s*부가세\s*별도.*/i, '')
            .replace(/\s*VAT\s*별도.*/i, '')
            .replace(/억원/g, '억')
            .replace(/만원/g, '만')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function extractLocationAnchors(title, cleanMainBody, locationFull) {
        const searchText = `${title}\n${cleanMainBody}`;
        // 아파트·주상복합 브랜드명(예: e편한세상동대구역센텀스퀘어) 안의 역명 오매칭 방지용 텍스트
        const stationSearch = searchText.replace(/e편한세상\s*동대구역[^\s,]*/gi, '');

        let stationName = '';
        let stationTag = '';
        for (const st of DAEGU_STATIONS) {
            if (stationSearch.includes(st)) {
                stationName = st;
                const escSt = st.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                if (new RegExp(`${escSt}\\s*초역세권`).test(stationSearch)) {
                    stationTag = `${st} 초역세권`;
                } else if (new RegExp(`${escSt}\\s*역세권`).test(stationSearch)) {
                    stationTag = `${st} 역세권`;
                } else {
                    const walkM = stationSearch.match(new RegExp(`${escSt}[^\\n,.]{0,12}도보\\s*(\\d+\\s*분)`));
                    if (walkM) stationTag = `${st} 도보 ${walkM[1].replace(/\s+/g, '')}`;
                    else if (new RegExp(`${escSt}\\s*인근`).test(stationSearch)) stationTag = `${st} 인근`;
                    else stationTag = st;
                }
                break;
            }
        }

        let landmarkName = '';
        for (const lm of DAEGU_LANDMARKS) {
            if (searchText.includes(lm)) {
                landmarkName = lm;
                break;
            }
        }

        let roadName = '';
        for (const rd of DAEGU_ROADS) {
            if (searchText.includes(rd)) {
                roadName = rd === '달구벌대로' ? '달구벌대로변' : rd;
                break;
            }
        }

        const isCorner = /코너\s*건물|사거리\s*코너|대로변\s*코너|양면\s*코너|삼거리\s*코너|코너에\s*(?:위치|자리|접해)/.test(searchText);
        const isMainRoad = Boolean(roadName) || /대로변|왕복\s*[4-9]\d*차선|가시성\s*(?:좋|우수|뛰어)|전면\s*노출|노출\s*(?:잘|우수|좋)/.test(searchText);
        const isHighway = /고속도로/.test(searchText);
        const dongToken = String(locationFull || '').replace('대구광역시 ', '대구 ').trim().split(/\s+/).pop() || '';

        return { stationName, stationTag, landmarkName, roadName, isCorner, isMainRoad, isHighway, dongToken };
    }

    function classifyInteriorState(title, featuresText, narrativeText, isSale) {
        const primaryText = `${title}\n${featuresText}`;
        const allText = `${primaryText}\n${narrativeText}`;

        // 1. 매매 신축부지 / 리모델링 추천
        if (/신축\s*부지|매입\s*후\s*(?:신축|리모델링)|매수\s*후\s*(?:외부\s*및\s*내부\s*)?(?:신축|리모델링)|리모델링\s*추천|재건축\s*추천/.test(allText)) {
            return {
                state: 'remodel',
                titleTop: '입지 · 개발 가치 높은',
                titleBot: '리모델링 · 신축 추천',
                itemTitle: '신축 · 리모델링 추천',
                itemDesc: '입지 가치가 높아 매수 후 리모델링·사옥 신축 활용 적합',
                kpiDesc: '매수 후 리모델링·사옥 활용 추천'
            };
        }

        // 2. 이미 철거 완료 / 원상복구 완료된 상태 (단, "철거 후 원상복구 임대도 가능" 같은 조건부 선택 문구는 제외)
        const isAlreadyDemolished = /철거\s*완료|철거된|올\s*철거|전면\s*철거|완전\s*철거|내부\s*철거(?:가)?\s*(?:깔끔하게\s*)?완료|원상복구\s*(?:완료|된\s*상태)|원상\s*복구\s*완료/.test(allText);
        if (isAlreadyDemolished) {
            return {
                state: 'demolished',
                titleTop: '맞춤 시공 바로 가능한',
                titleBot: '철거 완료 공실 컨디션',
                itemTitle: '철거 완료 · 자유 시공',
                itemDesc: '내부 철거 완료 상태, 원하는 업종 맞춤 시공 바로 가능',
                kpiDesc: '철거 완료 공실, 바로 인테리어 착공 가능'
            };
        }

        // 3. 기존 시설이 있으나 철거/원상복구도 선택 협의 가능 (예: #1844, #1774)
        const hasPositiveInterior = /(?:최신|기본|풀|최상급(?:의)?|멋진|고급)?\s*인테리어\s*(?:가\s*)?(?:완비|완료|새로\s*완비|되어|돼\s*있|깔끔|깨끗)|(?:기본|최신|최상급(?:의)?|멋진|고급|풀)\s*인테리어|시설\s*(?:및\s*인테리어\s*)?완비|리모델링\s*완료/.test(allText);
        const hasConditionalDemo = /철거(?:를)?\s*원할\s*시|철거\s*(?:해드립니다|가능합니다|협의)|원상복구\s*후(?:에)?\s*임대도\s*가능|현\s*인테리어\s*철거\s*후/.test(allText);
        if (hasConditionalDemo) {
            return {
                state: 'interior_or_demo',
                titleTop: '인수 · 철거 선택 가능한',
                titleBot: '유연한 내부 컨디션',
                itemTitle: hasPositiveInterior ? '인테리어 완비 · 철거 협의' : '현 상태 · 철거 협의 가능',
                itemDesc: '현 시설 그대로 인수하거나 업종 맞춤 철거·원상복구 협의 가능',
                kpiDesc: '현 상태 활용 또는 철거 협의 후 입주 가능'
            };
        }

        // 4. 무시설 / 무권리 공실 · 처음부터 맞춤 인테리어 (예: #1848 "무권리 공실이라 진료 동선에 맞춰 처음부터 인테리어를 잡기 좋습니다")
        const isEmptyForCustomInterior = /무시설|처음부터\s*인테리어|동선에\s*맞춰\s*(?:처음부터\s*)?인테리어|원하는\s*(?:동선|컨셉|구조|대로)[^.\n]{0,18}인테리어|인테리어(?:를|을)\s*(?:잡기|꾸미기|새로\s*하기|직접\s*하기)|인테리어\s*(?:없음|미비|필요|전\s*상태|X\b)|골조\s*상태|신축\s*첫\s*입주/.test(allText);
        if (isEmptyForCustomInterior && !hasPositiveInterior) {
            return {
                state: 'empty_shell',
                titleTop: '업종 동선에 딱 맞추는',
                titleBot: '자유로운 맞춤 공간',
                itemTitle: '무권리 공실 · 자유 시공',
                itemDesc: '기존 시설 부담 없이 원하는 동선으로 처음부터 시공 가능',
                kpiDesc: '무권리 공실, 업종 맞춤 인테리어 바로 착공 가능'
            };
        }

        // 5. 인테리어 완비 / 최신 인테리어 완비
        if (hasPositiveInterior) {
            const isBrandNew = /최신\s*인테리어|새로\s*완비/.test(allText);
            return {
                state: 'interior_done',
                titleTop: '초기 공사비 줄이는',
                titleBot: isBrandNew ? '최신 인테리어 완비' : '인테리어 완비 컨디션',
                itemTitle: isBrandNew ? '최신 인테리어 완비' : '내부 인테리어 완비',
                itemDesc: '기존 인테리어 활용 가능해 초기 시설 공사비 절감',
                kpiDesc: '인테리어 완비, 초기 공사비·준비기간 절감'
            };
        }

        // 6. 인테리어 언급 없음 -> 과장 없이 사실 기반 중립 표현
        return {
            state: 'neutral',
            titleTop: isSale ? '실사용 · 수익 가치 갖춘' : '실사용 효율을 높이는',
            titleBot: '핵심 시설 · 편의 구성',
            itemTitle: '',
            itemDesc: '',
            kpiDesc: '현장 확인 후 입주 일정 협의 가능'
        };
    }

    function detectListingCategory(title, usage, recBizRaw, cleanMainBody, isWhole, isSale, floorShort) {
        const titleClean = String(title || '').replace(
            /(?:효성|경북대학교|경북대|영대|계명대동산|동산|파티마|칠곡경대|칠곡경북대|대구한의대학교|대구한의대|삼덕|가톨릭|대구가톨릭|보훈|근로복지|곽|드림)병원(?:역|네거리|사거리|인근|앞)?/g,
            ''
        );
        const recFirst = String(recBizRaw || '').split(/[,·/]/)[0].trim();
        const usageStr = String(usage || '');
        const usageIsAcademy = /교육연구시설|교육연구|\(학원\)|학원|교습소|독서실/.test(usageStr);
        const usageIsMedical = /(?:^|[^가-힣])(?:의원|의료시설|한의원|치과의원|치과|한방병원|병원)/.test(usageStr);
        const usageIsOffice = /업무시설|\(사무소\)|\(사무실\)|\(영업소\)/.test(usageStr);
        const usageIsFoodRetail = /일반음식점|휴게음식점|대중음식점|소매점|판매시설|제과점/.test(usageStr);

        const titleHasMedical = /병의원|메디컬|한의원|치과|내과|피부과|성형외과|정형외과|클리닉|(?:^|[^가-힣])의원(?![가-힣])|병원\s*(?:임대|매매|자리|추천|우대|의원)/.test(titleClean);
        const titleHasAcademy = /학원|교습소|강의실|독서실|스터디/.test(titleClean);
        const recFirstMedical = /병의원|의원|한의원|치과|클리닉|병원/.test(recFirst);
        const recFirstAcademy = /학원|교습소|강의실|독서실|스터디/.test(recFirst);
        const hasBeautyFit = /뷰티|미용|피부|네일|필라테스|PT|헬스|피트니스|요가|스튜디오/.test(`${titleClean} ${recFirst}`);
        const hasFnbRetail = /카페|음식점|식당|베이커리|판매점|소매점|약국|매장|점포/.test(`${titleClean} ${recBizRaw}`) && !titleHasMedical && !recFirstMedical;
        const hasOfficeIntent = /사무실|업무시설|사무소|오피스|법인|변호사|법무|세무|보험/.test(`${titleClean} ${recBizRaw}`);
        const isFirstFloor = /(?:^|[^\d])1층(?:\b|$|\s)/.test(floorShort) && !/~/.test(floorShort);

        if (isWhole) return 'whole';
        // 건축물대장 확정 용도 1순위 준수 (교육연구시설(학원)·업무시설(사무실)을 병의원으로 오분류 원천 차단!)
        if (usageIsAcademy) return 'academy';
        if (usageIsMedical) return 'medical';
        if (usageIsOffice) return 'office';
        if (usageIsFoodRetail) return hasBeautyFit ? 'beauty' : 'retail';

        if ((titleHasMedical || recFirstMedical) && !(titleHasAcademy && !titleHasMedical)) return 'medical';
        if (titleHasAcademy || recFirstAcademy) return 'academy';
        if (hasBeautyFit) return 'beauty';
        if (isFirstFloor && (hasFnbRetail || !hasOfficeIntent)) return 'retail';
        if (hasFnbRetail && !hasOfficeIntent) return 'retail';
        if (hasOfficeIntent) return 'office';
        if (/근린생활/.test(usageStr) && isFirstFloor) return 'retail';
        return 'general';
    }

    function formatCleanBathroomCard(bathCnt, cleanMainBody) {
        const raw = String(bathCnt || '').trim();
        if (!raw || raw === '없음' || raw.toLowerCase() === 'x') return null;
        const totalM = raw.match(/(\d+)\s*개/);
        const totalTxt = totalM ? `${totalM[1]}개` : raw.split('(')[0].trim();
        const parenM = raw.match(/\(([^)]+)\)/);
        const innerNote = parenM ? parenM[1].trim() : '';

        const hasDisabled = /장애인\s*화장실/.test(`${raw} ${cleanMainBody}`);
        const hasInside = /내부\s*화장실/.test(`${raw} ${cleanMainBody}`);
        const hasSeparate = /남녀\s*분리|분리형|호텔식/.test(`${raw} ${cleanMainBody}`);

        const cleanNote = innerNote
            .replace(/내부화장실\s*(\d+개)?/g, (_, n) => `내부 화장실${n ? ' ' + n : ''}`)
            .replace(/외부남자장애인화장실\s*(\d+개)?/g, (_, n) => `외부 남자 장애인 화장실${n ? ' ' + n : ''}`)
            .replace(/외부여자장애인화장실\s*(\d+개)?/g, (_, n) => `외부 여자 장애인 화장실${n ? ' ' + n : ''}`)
            .replace(/외부장애인화장실\s*(\d+개)?/g, (_, n) => `외부 장애인 화장실${n ? ' ' + n : ''}`)
            .replace(/외부화장실/g, '외부 화장실')
            .replace(/,\s*/g, ' · ')
            .trim();

        if (hasDisabled) {
            return {
                title: `화장실 ${totalTxt} (장애인 포함)`,
                desc: cleanNote || '내부 화장실 및 장애인 화장실 구비, 환자·방문객 이용 편리'
            };
        }
        if (hasSeparate) {
            return {
                title: `남녀 분리형 화장실 ${totalTxt}`,
                desc: cleanNote || '쾌적한 분리형 화장실 구성'
            };
        }
        if (hasInside) {
            return {
                title: `내부 화장실 ${totalTxt}`,
                desc: cleanNote && cleanNote !== '내부 화장실' ? cleanNote : '호실 내부 전용 화장실로 동선 편리'
            };
        }
        return {
            title: `화장실 ${totalTxt}`,
            desc: cleanNote || '관리 상태 양호한 화장실 구성'
        };
    }

    function verifyLegalSpecsFromList(specs, isSale) {
        const specMap = {};
        const specMapNorm = {};
        (specs || []).forEach(sp => {
            const k = (sp.rawKey || sp.key || '').trim();
            const nk = normalizeSpecKey(k);
            const v = (sp.value || '').trim();
            if (k && v) {
                specMap[k] = v;
                specMapNorm[nk] = v;
                if (nk.includes('위치') || nk.includes('소재지')) specMapNorm['위치'] = v;
                if (nk.includes('주차')) specMapNorm['주차'] = v;
                if (nk.includes('건축물용도') || nk.includes('중개대상물종류')) specMapNorm['중개대상물종류'] = v;
            }
        });
        const warnings = [];
        const checks = [
            ['위치', ['위치', '소재지', '위치(소재지)']],
            ['면적', ['면적', '전용면적', '공급면적', '연면적', '대지면적']],
            ['방 수', ['방수', '방 수']],
            ['욕실 수', ['욕실수', '욕실 수']],
            ['주차', ['주차', '주차대수']],
            ['총 층수', ['총층수', '총 층수']],
            ['해당 층수', ['해당층수', '해당 층수']],
            ['방향', ['방향']],
            ['중개대상물 종류', ['중개대상물종류', '중개대상물 종류', '건축물용도']],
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
            if (!keys.some(k => specMapNorm[normalizeSpecKey(k)])) {
                warnings.push(`필수 항목 누락 의심: ${label}`);
            }
        }
        const dir = specMapNorm['방향'] || '';
        if (dir && !dir.includes('기준')) {
            warnings.push(`방향 기준점 미기재 주의: "${dir}" (예: 건물 1층 주출입구 기준)`);
        }
        return warnings;
    }

    function parseListingData(posts, post, includeBuildingPhotos) {
        const rawContent = String(post.content || '').normalize('NFC');
        const title = String(post.title || '').normalize('NFC');
        const listingNo = extractListingNo(post);

        const { mainBody, otherUnitsBlock } = stripPostBoilerplate(rawContent);

        let infoSection = mainBody;
        const mStart = mainBody.match(/매물정보/);
        const mEnd = mainBody.match(/⭐\s*매물특징|💼\s*본\s*건물|📢/);
        if (mStart) {
            const sIdx = mStart.index;
            const eIdx = mEnd && mEnd.index > sIdx ? mEnd.index : mainBody.length;
            infoSection = mainBody.slice(sIdx, eIdx);
        }

        const specs = [];
        const specMap = {};
        const specMapNorm = {};
        const specRe = /✅\s*([^:\n]+?)\s*[:：]\s*([^\n]+)/g;
        let sm;
        while ((sm = specRe.exec(infoSection)) !== null) {
            const key = sm[1].trim();
            const val = formatKoreanMoney(sm[2].trim());
            specs.push({ key, value: val });
            specMap[key] = val;
            specMapNorm[normalizeSpecKey(key)] = val;
        }

        const features = [];
        const featRe = /🔎\s*([^\n]+)/g;
        let fm;
        while ((fm = featRe.exec(mainBody)) !== null) {
            if (fm[1].trim()) features.push(fm[1].trim());
        }
        const featuresText = features.join('\n');

        function extractSection(re) {
            const m = mainBody.match(re);
            if (!m) return '';
            const rest = mainBody.slice(m.index + m[0].length).replace(/^[\s\r\n"“']+/, '');
            return rest.split(/\n\n/)[0].trim().replace(/^["“”']+|["“”']+$/g, '').replace(/\s+/g, ' ');
        }
        const insightPara = extractSection(/(?:최가네부동산의|최소장의)\s*전문가\s*인사이트/);

        // 본문 서술부(📢 요약문 + 상세 본문) 추출
        const narrativeStart = mainBody.search(/📢\s*/);
        const narrativeText = narrativeStart >= 0 ? mainBody.slice(narrativeStart).trim() : '';
        const firstLeadPara = (() => {
            const m = narrativeText.match(/^📢\s*([^\n]{20,})/);
            return m ? m[1].trim().replace(/^["“”']+|["“”']+$/g, '') : '';
        })();

        const ownImgs = extractImages(rawContent).map((im, i) => ({ ...im, tag: `매물 사진 #${i + 1}` }));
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
        const coverUrl = (related.exterior && related.exterior.url) || pickOwn(0);
        const showroomUrl = nOwn >= 10 ? pickOwn(9) : pickOwn(0);
        const images = {
            cover: coverUrl,
            showroom: showroomUrl,
            s3_left: coverUrl,
            hall: nOwn >= 6 ? pickOwn(5) : pickOwn(1),
            elev: nOwn >= 3 ? pickOwn(2) : pickOwn(1),
            office: nOwn >= 11 ? pickOwn(10) : pickOwn(Math.max(0, nOwn - 2)),
            meeting: nOwn >= 12 ? pickOwn(11) : pickOwn(Math.max(0, nOwn - 1)),
            parking: (related.parking && related.parking.url) || pickOwn(Math.min(7, Math.max(0, nOwn - 1))),
            bathroom: (related.bathroom && related.bathroom.url) || pickOwn(Math.min(3, Math.max(0, nOwn - 1))),
            s6_bg: showroomUrl,
            agent: 'agent.jpg'
        };

        const tradeType = getSpecVal(specMapNorm, '거래형태');
        const salePrice = getSpecVal(specMapNorm, '매매가', '매매금액');
        const isSale = tradeType.includes('매매') || Boolean(salePrice);
        const locationFull = getSpecVal(specMapNorm, '위치', '소재지', '위치(소재지)') || post.address || '';
        const locationShort = locationFull.replace('대구광역시 ', '대구 ').trim();

        const exclusiveAreaRaw = getSpecVal(specMapNorm, '전용면적');
        const supplyAreaRaw = getSpecVal(specMapNorm, '공급면적', '계약면적');
        const landAreaRaw = getSpecVal(specMapNorm, '대지면적');
        const grossAreaRaw = getSpecVal(specMapNorm, '연면적');
        const generalAreaRaw = getSpecVal(specMapNorm, '면적');
        const areaRaw = exclusiveAreaRaw || generalAreaRaw || grossAreaRaw || landAreaRaw || supplyAreaRaw || '';
        const pyMatch = areaRaw.match(/약?\s*([\d,.]+)\s*평/);
        const pyNum = pyMatch ? parseFloat(pyMatch[1].replace(/,/g, '')) : 0;
        const pyShort = pyMatch ? `약 ${pyMatch[1]}평` : areaRaw;
        const areaHeadLabel = exclusiveAreaRaw ? '전용' : (grossAreaRaw && !generalAreaRaw ? '연면적' : (generalAreaRaw ? '전용' : '약'));

        const deposit = getSpecVal(specMapNorm, '보증금');
        const rent = getSpecVal(specMapNorm, '월세', '임대료');
        const commonFee = getSpecVal(specMapNorm, '공용관리비', '관리비');
        const indivFee = getSpecVal(specMapNorm, '개별관리비');
        const premium = getSpecVal(specMapNorm, '권리금(시설비)', '권리금', '시설비');
        const approvalDate = getSpecVal(specMapNorm, '사용승인일');
        const approvalYear = Number((approvalDate.match(/(19|20)\d{2}/) || [])[0]) || 0;
        const direction = getSpecVal(specMapNorm, '방향');
        const usage = getSpecVal(specMapNorm, '중개대상물종류', '건축물용도');
        const moveIn = getSpecVal(specMapNorm, '입주가능일');
        const parkingReg = getSpecVal(specMapNorm, '주차', '주차대수');
        const elevator = getSpecVal(specMapNorm, '엘리베이터');
        const targetFloors = getSpecVal(specMapNorm, '해당층수', '해당층');
        const totalFloors = getSpecVal(specMapNorm, '총층수', '총층');
        const bathCnt = getSpecVal(specMapNorm, '욕실수', '화장실');

        // 주차 현황 중복 방지 + 특화 혜택 파싱
        const actualParkM = `${featuresText}\n${narrativeText}`.match(/(?:현황(?:상)?\s*(?:주차\s*)?(?:약\s*)?(\d+\s*대)(?:\s*정도)?\s*주차\s*가능|현황(?:상)?\s*주차\s*(약?\s*\d+\s*대[^,\n.]*)|주차\s*현황(?:상)?\s*(약?\s*\d+\s*대[^,\n.]*))/);
        const actualParkNote = actualParkM ? (actualParkM[1] || actualParkM[2] || actualParkM[3] || '').trim() : '';
        let parkingDisplay = parkingReg;
        if (actualParkNote && parkingReg && !/현황/.test(parkingReg)) {
            const numM = actualParkNote.match(/(\d+)\s*대/);
            if (numM && !parkingReg.includes(`${numM[1]}대`)) {
                parkingDisplay = `${parkingReg} (현황 약 ${numM[1]}대 가능)`;
            }
        }
        const parkPerks = [];
        const fixedParkM = `${featuresText}\n${narrativeText}`.match(/(?:무료\s*)?고정\s*주차\s*(\d+대(?:\([^)]+\))?)/);
        if (fixedParkM) parkPerks.push(`고정주차 ${fixedParkM[1]}`);
        if (/주차\s*관리인/.test(`${featuresText}\n${narrativeText}`)) parkPerks.push('주차관리인 상주');
        if (/고객\s*주차\s*무료|방문\s*고객\s*주차(?:는)?\s*무료|무료\s*고객\s*주차/.test(`${featuresText}\n${narrativeText}`)) parkPerks.push('고객 무료주차');
        if (/임차인\s*주차\s*무료/.test(`${featuresText}\n${narrativeText}`)) parkPerks.push('임차인 무료주차');
        if (/공영주차장|유료주차장/.test(`${featuresText}\n${narrativeText}`)) parkPerks.push('인근 공영·유료주차장');

        const enrichedSpecs = specs.map(sp => {
            const k = sp.key;
            const nk = normalizeSpecKey(k);
            let v = sp.value;
            let label = k;
            if (nk === '위치') label = '위치(소재지)';
            else if (nk === '주차') {
                label = '주차대수';
                v = parkingDisplay;
            } else if (nk === '월세' && v.includes('부가세별도') && !v.includes('(')) {
                v = v.replace(/\s*부가세별도/, ' (부가세별도)');
            } else if (nk === '방향' && v.includes('(') && !v.includes(' (')) {
                v = v.replace('(', ' (');
            } else if (nk === '중개대상물종류' || nk === '건축물용도') {
                label = '중개대상물 종류';
                v = v.replace(/,\s*\(/, '\n(').replace('건축물 대장상', '건축물대장상');
            }
            return { key: label, value: v, rawKey: k };
        });

        // 층수 & 통건물 판별 (단독 화장실 / 타 매물 이력 오인식 차단!)
        let floorShort = '';
        if (areaRaw.includes('1~3층') || (targetFloors.includes('1층') && targetFloors.includes('3층'))) {
            floorShort = '1~3층';
        } else if (targetFloors) {
            floorShort = targetFloors.replace(/지상\s*/g, '').trim();
        }
        const isSingleFloorTarget = Boolean(targetFloors) && !/[~～-]/.test(targetFloors) && !/전\s*층|통건물/.test(targetFloors) && /\d+\s*층/.test(targetFloors);
        const isWhole = !isSingleFloorTarget && (
            /통건물|통임대|상가건물\s*매매|빌딩\s*매매|꼬마빌딩|단독\s*(?:건물|사옥|빌딩|주택)|전\s*층\s*(?:단독|임대|매매)/.test(`${title}\n${featuresText}`) ||
            (isSale && Boolean(landAreaRaw) && Boolean(grossAreaRaw) && !exclusiveAreaRaw)
        );

        // 추천업종 추출 + 본문 구체 진료과/업종 보강
        let recBizRaw = '';
        for (const f of features) {
            const rm = f.match(/추천\s*업종\s*[:：]\s*(.+)/);
            if (rm) { recBizRaw = rm[1].trim(); break; }
        }

        const category = detectListingCategory(title, usage, recBizRaw, mainBody, isWhole, isSale, floorShort);
        let recBiz = recBizRaw;
        if (!recBiz) {
            if (category === 'whole') recBiz = '기업 단독 사옥 · 브랜드 플래그십 매장 · 대형 오피스';
            else if (category === 'medical') recBiz = '병의원 · 한의원 · 치과 · 메디컬 클리닉';
            else if (category === 'academy') recBiz = '전문 학원 · 어학원 · 교습소 · 스터디 공간';
            else if (category === 'beauty') recBiz = '뷰티샵 · 피부관리 · 필라테스 · 프라이빗 스튜디오';
            else if (category === 'retail') recBiz = '브랜드 매장 · 카페 · 전시장 · 근린생활 업종';
            else recBiz = '법인 사무실 · 지사 · 전문직 사무소 · 상담센터';
        } else if (/^병의원\s*등?$/.test(recBiz)) {
            const medDepts = ['정형외과', '통증의학과', '내과', '한의원', '치과', '피부과', '안과', '소아과', '이비인후과', '재활의학과', '정신건강의학과']
                .filter(d => narrativeText.includes(d));
            if (medDepts.length >= 2) {
                recBiz = `병의원 (${medDepts.slice(0, 4).join(' · ')}) · 클리닉`;
            }
        }
        if (mainBody.includes('건설·제조·IT')) {
            recBiz = '기업 단독 사옥(건설·제조·IT·유통·의료기기) · 가구/가전 전시장 · 브랜드 매장';
        }

        // 위치 앵커 (실제 대구/경산 역명 화이트리스트 + 네거리/랜드마크 + 도로명)
        const anchors = extractLocationAnchors(title, mainBody, locationFull);

        // 내부 상태 / 철거 / 인테리어 정확 분류
        const interior = classifyInteriorState(title, featuresText, narrativeText, isSale);

        // 1p 표지 제목 & 키워드 태그
        const line2Accent = isSale ? (isWhole ? (floorShort || '단독 통건물') : (floorShort || '상업용')) : (floorShort || '프리미엄');
        let line2Main = '상가 · 사무실 임대';
        if (isSale) {
            line2Main = isWhole ? '상가건물 · 사옥 매매' : '상업용 매매';
        } else if (isWhole) {
            line2Main = '단독 통건물 사옥';
        } else if (category === 'medical') {
            line2Main = title.includes('사무실') ? '병의원 · 사무실 임대' : '병의원 · 클리닉 임대';
        } else if (category === 'academy') {
            line2Main = '학원 · 오피스 임대';
        } else if (category === 'beauty') {
            line2Main = '뷰티 · 스튜디오 임대';
        } else if (category === 'retail') {
            line2Main = '상가 · 매장 임대';
        } else if (category === 'office') {
            line2Main = pyNum >= 50 ? '대형 오피스 · 상가' : '사무실 · 오피스 임대';
        }

        const subTags = [];
        if (anchors.stationTag) subTags.push(anchors.stationTag);
        else if (anchors.landmarkName) subTags.push(anchors.landmarkName);
        if (anchors.roadName) subTags.push(anchors.isCorner ? `${anchors.roadName} 코너` : anchors.roadName);
        else if (anchors.isCorner) subTags.push('사거리 코너');
        if (pyShort) subTags.push(pyShort);
        if (premium.includes('무권리')) subTags.push('무권리');
        else if (isSale && /명도\s*가능/.test(`${title} ${featuresText}`)) subTags.push('명도 가능');
        if (interior.state === 'demolished' && subTags.length < 4) subTags.push('철거 완료');

        // 1p 가격 강조 박스 (깔끔한 단축 표기 + VAT/관리비 정확 반영)
        const rentHasVat = !/부가세\s*포함|VAT\s*포함|부가세\s*없음/i.test(rent) && (/부가세|VAT/i.test(rent) || !isSale);
        const feeCompact = (() => {
            if (!commonFee) return '별도';
            if (commonFee === '없음' || commonFee === '0원') return '0원';
            if (/미고지/.test(commonFee)) return '미고지';
            if (/비공개/.test(commonFee)) return '별도문의';
            if (/포함/.test(commonFee)) return '월세포함';
            const cleaned = commonFee.replace(/\([^)]*\)/g, '').replace(/\s*부가세\s*별도.*/i, '').replace(/정도\s*발생/, '').trim();
            return shortenMoneyToken(cleaned);
        })();
        let priceText = '';
        if (isSale) {
            const saleShort = shortenMoneyToken(salePrice) || '별도 문의';
            const subMeta = [pyShort, (commonFee && !/미고지|비공개/.test(commonFee) ? `관리비 ${feeCompact}` : '')].filter(Boolean).join(' · ');
            priceText = `매매가 ${saleShort}${subMeta ? ` (${subMeta})` : ''}`;
        } else {
            const depShort = shortenMoneyToken(deposit) || '문의';
            const rentShort = shortenMoneyToken(rent) || '협의';
            const vatTag = rentHasVat ? '부가세별도 · ' : '';
            priceText = `보증금 ${depShort} / 월세 ${rentShort} (${vatTag}공용관리비 ${feeCompact})`;
        }

        const rentClean = rent.replace(/\s*\(?부가세\s*별도\)?.*/i, '').trim();
        const usageShort = usage.replace(/,?\s*\((?:건축물|중개대상물)[^)]*\)/g, '').trim().replace(/,$/, '');

        // 2p 위치 괄호 라벨: 오직 지리적 앵커만 사용! (절대 평수/대구광역 안 들어감)
        const locGeoBits = [];
        if (anchors.stationTag) locGeoBits.push(anchors.stationTag);
        if (anchors.landmarkName && !locGeoBits.some(b => b.includes(anchors.landmarkName))) locGeoBits.push(anchors.landmarkName);
        if (anchors.roadName && locGeoBits.length < 2) locGeoBits.push(anchors.isCorner ? `${anchors.roadName} 코너` : anchors.roadName);
        const locParenText = locGeoBits.slice(0, 2).join(' · ') || '핵심 상권 입지';

        // 2p 면적 카드: 전용+공급 또는 대지+연면적 있으면 함께 깔끔 표기
        let s2AreaValue = areaRaw.replace(/,\s*/, '\n');
        if (exclusiveAreaRaw && supplyAreaRaw) {
            s2AreaValue = `전용 ${exclusiveAreaRaw}\n공급 ${supplyAreaRaw.replace(/\([^)]+\)/g, '').trim()}`;
        } else if (isWhole && landAreaRaw && grossAreaRaw) {
            s2AreaValue = `대지 ${landAreaRaw.replace(/\([^)]+\)/g, '').trim()}\n연면적 ${grossAreaRaw.replace(/\([^)]+\)/g, '').trim()}`;
        }
        const feeCardStr = commonFee ? commonFee.replace(/\([^)]+\)/g, '').trim() : '없음';
        const premCardStr = premium ? (premium.length > 22 ? premium.replace(/\([^)]+\)/g, '').trim() : premium) : '협의';

        const s2Cards = [
            { label: '위치(소재지)', value: `${locationFull}\n(${locParenText})` },
            { label: (exclusiveAreaRaw && supplyAreaRaw) ? '전용 · 공급면적' : (isWhole && landAreaRaw && grossAreaRaw ? '대지 · 연면적' : '면적'), value: s2AreaValue },
            {
                label: isSale ? '매매가 · 거래형태' : '임대료 · 거래형태',
                value: isSale
                    ? `매매가 ${salePrice || '별도 문의'}\n(${tradeType || '매매계약'})`
                    : `보증금 ${deposit || '문의'} / 월세 ${rentClean || '협의'}\n(${tradeType ? tradeType.replace(/계약\s*/, '') : '임대차 월세'}${rentHasVat ? ' · 부가세별도' : ''})`
            },
            { label: '관리비 · 권리금', value: `공용관리비 ${feeCardStr} ·\n${premCardStr}` },
            { label: '승인일 · 방향', value: `${approvalDate ? `${approvalDate} 사용승인` : '사용승인일 확인'}\n${direction || '현장 확인'}` },
            { label: '입주 · 용도', value: `${moveIn || '일정 협의 가능'} ·\n${usageShort || '근린생활시설'}` }
        ];

        // 3p 입지 · 노출 강점 (실제 역/네거리/도로/코너/주차 팩트 기반, 중복 제거!)
        const s3Points = [];
        if (mainBody.includes('고산역') && mainBody.includes('수성IC')) {
            s3Points.push({ title: '고산역 · 수성IC 바로 인접', desc: '대구 2호선 고산역 도보권·수성IC 인접, 대구·경산 차량 이동 편리' });
        } else if (anchors.stationTag && anchors.roadName) {
            s3Points.push({
                title: `${anchors.stationTag} · ${anchors.roadName}`,
                desc: `${locationFull} 중심 구간, 대중교통과 차량 접근 모두 수월`
            });
        } else if (anchors.landmarkName && anchors.roadName) {
            s3Points.push({
                title: `${anchors.landmarkName} · ${anchors.roadName}${anchors.isCorner ? ' 코너' : ''}`,
                desc: `${locationFull} 핵심 구간, 차량·보행 고객 모두 찾기 쉬운 자리`
            });
        } else if (anchors.stationTag) {
            s3Points.push({
                title: `${anchors.stationTag} 위치`,
                desc: `${locationFull} 역세권 입지, 직원 출퇴근·고객 방문 수월`
            });
        } else if (anchors.landmarkName) {
            s3Points.push({
                title: `${anchors.landmarkName} 인근 입지`,
                desc: `${locationFull} 주요 거점 인접, 고객·직원 방문이 편한 자리`
            });
        } else {
            s3Points.push({
                title: `${locationShort} 중심 접근성`,
                desc: `${locationFull} 인근으로 고객·직원 방문이 편한 자리`
            });
        }

        if (anchors.isHighway) {
            s3Points.push({ title: '외벽 · 옥상 간판 단독 사용', desc: '타 업종 간섭 없이 건물 전체 간판 활용, 고속도로에서도 건물 노출' });
        } else if (anchors.isCorner) {
            s3Points.push({
                title: `${floorShort ? floorShort + ' ' : ''}사거리 코너 전면 노출`,
                desc: `${anchors.roadName || '대로변'} 코너 건물이라 차량·보행자 시선에 간판 가시성 우수`
            });
        } else if (anchors.isMainRoad) {
            s3Points.push({
                title: `${anchors.roadName || '대로변'} 전면 가시성`,
                desc: '차량·보행 통행량이 많아 외벽 간판 노출이 좋은 자리'
            });
        } else {
            s3Points.push({
                title: '쾌적한 업무 · 상권 환경',
                desc: `${locationShort} 생활·업무 배후 수요가 탄탄한 실속 입지`
            });
        }

        const actualParkCountM = `${parkingReg} ${actualParkNote}`.match(/현황(?:상)?\s*(?:주차\s*)?(?:약\s*)?(\d+)\s*대/)
            || (actualParkNote ? actualParkNote.match(/(\d+)\s*대/) : null);
        const regParkNum = Number((String(parkingReg || '').match(/(\d+)\s*대/) || [])[1]) || 0;
        const parkPrefix = String(parkingReg || '').split('(')[0].trim();
        const parkParenNote = (String(parkingReg || '').match(/\(([^)]+)\)/) || [])[1] || '';
        const parkNone = !parkPrefix || /^(?:없음|x|0대?|-)$/i.test(parkPrefix);
        const parkTitle = parkPerks.includes('주차관리인 상주') && actualParkCountM
            ? `현황 ${actualParkCountM[1]}대 · 주차관리인 상주`
            : (parkPerks.includes('고객 무료주차') && actualParkCountM
                ? `현황 ${actualParkCountM[1]}대 · 고객 무료주차`
                : (parkPerks.length > 0
                    ? `주차 편리 (${parkPerks.slice(0, 2).join(' · ')})`
                    : (actualParkCountM
                        ? `현황 약 ${actualParkCountM[1]}대 주차 가능`
                        : (regParkNum >= 30
                            ? `대형 주차장 ${regParkNum}대 완비`
                            : (regParkNum >= 10
                                ? `주차 ${regParkNum}대 여유`
                                : (parkNone ? (parkParenNote ? '주차 여건 안내' : '인근 주차 · 대중교통 이용') : `주차 여건 (${parkPrefix})`))))));
        const parkDescParts = [];
        if (parkNone) {
            if (parkParenNote) parkDescParts.push(parkParenNote.trim());
            else if (actualParkCountM) parkDescParts.push(`현황 약 ${actualParkCountM[1]}대 주차 가능`);
            else parkDescParts.push('건물 내 전용 주차 없음 (인근 공영·유료주차장 이용 권장)');
        } else {
            parkDescParts.push(/현황/.test(parkingReg) ? `대장 ${parkingReg}` : `대장상 ${parkingReg}${actualParkCountM ? ` (현황 약 ${actualParkCountM[1]}대 가능)` : ''}`);
        }
        if (parkPerks.length > 0) parkDescParts.push(parkPerks.join(' · '));
        s3Points.push({
            title: parkTitle,
            desc: parkDescParts.length > 0 ? parkDescParts.join(', ') : '현장 주차 여건 상담 시 상세 안내'
        });

        // 4p 시설 · 옵션 (실제 확인된 팩트만 조합 — 없는 냉난방기/인테리어 절대 지어내지 않음!)
        const s4Raw = [];

        // (1) 내부 상태 / 인테리어 / 철거 현황
        const roomPartitionM = `${featuresText}\n${narrativeText}`.match(/(?:중앙홀[^,\n]*,\s*)?칸막이\s*(?:공간|룸)?\s*(\d+\s*개)/);
        if (interior.itemTitle) {
            let desc = interior.itemDesc;
            if (interior.state === 'interior_done' && roomPartitionM) {
                desc = `${roomPartitionM[0].trim()} 구성, 초기 시설 공사비 절감`;
            }
            s4Raw.push({ title: interior.itemTitle, desc });
        }

        // (2) 천장형 냉난방기 / 중앙집중식 냉난방 (실제 언급된 경우에만!)
        const acCountM = `${featuresText}\n${narrativeText}`.match(/천장형\s*냉난방기\s*(\d+\s*대(?:\([^)]+\))?)/);
        const acGeneralM = `${featuresText}\n${narrativeText}`.match(/냉난방기\s*(\d+\s*대)/);
        const hasCentralHvac = /중앙\s*집중식.*냉난방|냉난방.*중앙\s*집중/.test(`${featuresText}\n${narrativeText}`);
        const hasAcMention = /천장형\s*냉난방기|시스템\s*에어컨|냉난방기\s*설치/.test(`${featuresText}\n${narrativeText}`);
        if (hasCentralHvac) {
            s4Raw.push({ title: '중앙집중식 냉난방 지원', desc: '건물 중앙 냉난방 시스템으로 쾌적한 실내 환경 유지' });
        } else if (acCountM || acGeneralM) {
            const cntTxt = (acCountM ? acCountM[1] : acGeneralM[1]).replace(/\([^)]+\)/, '').trim();
            const isSmallFee = /냉난방기\s*비용|시설비\s*(?:초)?소액/.test(`${featuresText}\n${premium}`);
            s4Raw.push({
                title: `천장형 냉난방기 ${cntTxt}`,
                desc: mainBody.includes('각층 3대')
                    ? '1~3층 각 층 3대씩 설치 완료'
                    : (isSmallFee ? '기존 냉난방기 설치 완료 (소액 인수 협의 가능)' : '전 구역 냉난방기 설치 완료')
            });
        } else if (hasAcMention) {
            s4Raw.push({ title: '천장형 냉난방기 설치', desc: '실내 천장형 냉난방기 구비 완료' });
        }

        // (3) 칸막이/룸/테라스/복층 등 구조 특화 (interior_done에 이미 넣지 않은 경우)
        if (roomPartitionM && interior.state !== 'interior_done') {
            s4Raw.push({ title: `룸 · 칸막이 구성`, desc: `${roomPartitionM[0].trim()} 완비, 공간 분리 효율 우수` });
        }
        if (/옥상\s*테라스|테라스\s*공간/.test(`${featuresText}\n${narrativeText}`)) {
            s4Raw.push({ title: '전용 테라스 공간', desc: '휴게·야외 공간으로 활용 가능한 테라스 구비' });
        }

        // (4) 화장실 구성 (중복 괄호 제거 + 장애인/내부 화장실 강조)
        const bathCard = formatCleanBathroomCard(bathCnt, mainBody);
        if (bathCard) s4Raw.push(bathCard);

        // (5) 엘리베이터 (실제 운행 확인 시에만! "x (현황상 있음)"도 정확 인식!)
        const elevHasActual = /현황(?:상)?\s*엘리베이터(?:가)?\s*있/.test(`${elevator} ${featuresText}`);
        const elevNone = !elevator || /^(?:없음|x|0대?|-)$/i.test(elevator.trim());
        if (elevHasActual) {
            s4Raw.push({ title: '현황 엘리베이터 운행', desc: '건축물대장 미기재이나 현황상 승강기 정상 운행 중' });
        } else if (!elevNone) {
            const evClean = elevator.replace(/\([^)]*\)/g, '').trim();
            s4Raw.push({ title: `엘리베이터 ${evClean} 운행`, desc: '방문객·직원 전 층 이동 동선 편리' });
        }

        // (6) 건축물대장 확정 용도(의원/학원) / 주차관리인 무료주차 / 인접 층 확장 등 실제 강점으로 빈 슬롯(4개) 채우기
        if (s4Raw.length < 4 && /의원|의료시설|한의원/.test(usage)) {
            s4Raw.push({
                title: '의원 용도 등록 완료',
                desc: `${usageShort} 등록으로 병의원 개원 시 별도 용도변경 불필요`
            });
        } else if (s4Raw.length < 4 && /교육연구|학원/.test(usage)) {
            s4Raw.push({
                title: '학원 용도 등록 완료',
                desc: `${usageShort} 등록으로 학원·독서실 개원 시 별도 용도변경 불필요`
            });
        }
        if (s4Raw.length < 4 && (parkPerks.includes('주차관리인 상주') || parkPerks.includes('고객 무료주차') || parkPerks.includes('고정주차 1대') || parkPerks.length >= 2)) {
            s4Raw.push({
                title: parkPerks.includes('주차관리인 상주') ? '주차관리인 · 무료주차' : '편리한 주차 혜택',
                desc: `${actualParkCountM ? `현황 ${actualParkCountM[1]}대 · ` : ''}${parkPerks.join(' · ')}`
            });
        }
        // 본 건물 내 인접 층 합계약 확장 옵션 (예: #1848의 "3~4층 약 143.49평" — 반드시 현재 매물 평수보다 1.2배 이상 클 때만!)
        const expandCandidate = `${otherUnitsBlock}\n${narrativeText}`.match(/(\d+\s*[~·-]\s*\d+층)[^\n]{0,10}?(?:약\s*)?([\d,.]+)\s*평/);
        const expandPyNum = expandCandidate ? parseFloat(expandCandidate[2].replace(/,/g, '')) : 0;
        const expandM = (expandCandidate && expandPyNum > Math.max(pyNum * 1.2, 10))
            ? [expandCandidate[0], expandCandidate[1], `${expandCandidate[2]}평`]
            : null;
        if (s4Raw.length < 4 && expandM) {
            s4Raw.push({
                title: `${expandM[1].replace(/\s+/g, '')} 확장 계약 가능`,
                desc: `인접 층 함께 묶어 총 약 ${expandM[2]} 대형 공간으로 확장 가능`
            });
        }
        if (s4Raw.length < 4 && premium.includes('무권리')) {
            s4Raw.push({
                title: '권리금 · 시설비 0원',
                desc: '바닥 권리금 없는 무권리 조건으로 초기 자금 부담 절감'
            });
        }
        if (s4Raw.length < 4) {
            s4Raw.push({
                title: moveIn && moveIn.includes('즉시') ? '즉시 입주 협의 가능' : '입주 일정 유연 협의',
                desc: moveIn || '계약 후 입주·시공 일정 조율 가능'
            });
        }
        const s4Items = s4Raw.slice(0, 4).map((it, i) => ({
            num: String(i + 1).padStart(2, '0'),
            title: it.title,
            desc: it.desc
        }));

        // 5p 공간 활용 · 추천 업종 (업종·층수·룸 구성에 맞춰 정확 생성!)
        const perFloorM = mainBody.match(/각\s*층\s*(?:면적\s*)?(약?\s*[\d.]+평\s*\([\d.]+㎡\))/);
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
                    { floor: '2F', sub: `(약 ${pPy})`, desc: '상담실 · 전시 공간 또는 사무실' },
                    { floor: '3F', sub: `(약 ${pPy})`, desc: '본사 사무실 · 대표실 · 회의실 · 지원 공간' }
                ],
                recLabel: '추천 업종',
                recBiz
            };
        } else {
            let zoneCols;
            if (category === 'medical') {
                zoneCols = [
                    { floor: 'ZONE 1', sub: '접수 · 대기실', desc: '접수 데스크 · 환자 대기 라운지 · 상담실' },
                    { floor: 'ZONE 2', sub: '진료 · 치료존', desc: '원장 진료실 · 처치실 · 검사/물리치료실' },
                    { floor: 'ZONE 3', sub: '지원 · 편의존', desc: bathCard && bathCard.title.includes('장애인') ? '원무/직원실 · 탕비실 · 내부/장애인 화장실' : '원무/직원실 · 탕비실 · 내부 화장실' }
                ];
            } else if (category === 'academy') {
                zoneCols = [
                    { floor: 'ZONE 1', sub: '안내 · 상담존', desc: '안내 데스크 · 학부모 상담실 · 대기 공간' },
                    { floor: 'ZONE 2', sub: '강의 · 학습존', desc: '대/중/소 강의실 · 자습실 · 스터디룸' },
                    { floor: 'ZONE 3', sub: '관리 · 지원존', desc: '원장실 · 교무실 · 교재 보관 및 휴게실' }
                ];
            } else if (category === 'beauty') {
                zoneCols = [
                    { floor: 'ZONE 1', sub: '프론트 · 라운지', desc: '예약 접수 · 고객 대기 라운지 · 상담존' },
                    { floor: 'ZONE 2', sub: '시술 · 레슨존', desc: '프라이빗 룸 · 메인 시술/운동 공간' },
                    { floor: 'ZONE 3', sub: '편의 · 지원존', desc: '파우더룸 · 탈의/준비 공간 · 창고' }
                ];
            } else if (category === 'retail') {
                zoneCols = [
                    { floor: 'ZONE 1', sub: '전면 · 카운터', desc: '도로변 전면 쇼윈도 · 카운터 · 픽업존' },
                    { floor: 'ZONE 2', sub: '메인 고객 홀', desc: '고객 테이블 · 상품 진열 메인 홀' },
                    { floor: 'ZONE 3', sub: '주방 · 지원존', desc: '주방/작업실 · 창고 · 스태프 공간' }
                ];
            } else if (roomPartitionM) {
                zoneCols = [
                    { floor: 'ZONE 1', sub: '중앙 메인 홀', desc: '접수 데스크 · 오픈 업무 및 응대 메인 홀' },
                    { floor: 'ZONE 2', sub: `칸막이 ${roomPartitionM[1]}`, desc: '팀별 사무실 · 상담실 · 임원실 분리 활용' },
                    { floor: 'ZONE 3', sub: '지원 · 편의존', desc: '회의실 · 탕비실 · 창고 및 휴게 공간' }
                ];
            } else {
                zoneCols = [
                    { floor: 'ZONE 1', sub: '리셉션 · 응대', desc: '안내 데스크 · 방문객 대기 · 미팅 라운지' },
                    { floor: 'ZONE 2', sub: '메인 업무홀', desc: '임직원 오픈 오피스 · 팀별 워크존' },
                    { floor: 'ZONE 3', sub: '임원 · 지원존', desc: '대표실 · 회의실 · 탕비실 및 창고' }
                ];
            }
            s5 = {
                badge: '04  |  공간 활용 · 추천 업종',
                head1: areaHeadLabel,
                headAccent: pyShort.replace(/^약\s*/, ''),
                head2: category === 'medical' ? '병의원 공간 배치 예시' : (category === 'academy' ? '학원 공간 배치 예시' : '공간 배치 예시'),
                cols: zoneCols,
                recLabel: '추천 업종',
                recBiz
            };
        }

        // 6p 현장 핵심 정리 인용문 + KPI 3개 (오해·거짓 문구 Zero!)
        const qM = insightPara.match(/['"“]([^'"”]{15,95})['"”]/);
        let quote = '';
        if (qM) {
            quote = qM[1].trim();
        } else if (insightPara) {
            quote = insightPara.split(/[.!?](?:\s|$)/)[0].trim().slice(0, 92);
        } else if (firstLeadPara) {
            const firstSent = firstLeadPara.split(/[.!?](?:\s|$)/)[0].trim();
            quote = firstSent.length <= 96 ? firstSent : `${firstSent.slice(0, 92).replace(/[,·\s]+$/, '')}…`;
        } else {
            quote = `${locationShort} ${locParenText} 입지와 주차 여건을 함께 갖춘 실매물입니다.`;
        }
        const dongToken = anchors.dongToken || locationShort;

        const isBothZero = premium.includes('무권리') && (commonFee === '없음' || commonFee === '0원');
        const kpis = [
            {
                big: isBothZero ? '0원' : (premium.includes('무권리') ? '무권리' : (commonFee === '없음' ? '관리비 0원' : '실속 조건')),
                desc: isBothZero
                    ? '바닥 권리금 · 공용관리비 없음'
                    : (premium.includes('무권리')
                        ? `권리금·시설비 0원 (공용관리비 ${feeCompact})`
                        : `권리금 ${premCardStr} · 공용관리비 ${feeCompact}`)
            },
            {
                big: pyShort.replace(/^약\s*/, ''),
                desc: isWhole
                    ? `${floorShort || targetFloors || '전 층'} 단독 사용 가능`
                    : (expandM
                        ? `${targetFloors || floorShort} (인접 층 포함 ${expandM[2]} 확장 가능)`
                        : `${targetFloors || floorShort}${usageShort ? ` · ${usageShort}` : ''}`)
            },
            {
                big: moveIn.includes('즉시') ? '즉시 입주' : (moveIn ? moveIn.split('(')[0].trim() : '입주 협의'),
                desc: interior.kpiDesc
            }
        ];

        // 3p 상단 제목도 실제 입지 앵커에 맞춰 동적 생성
        const s3TitleTop = anchors.isHighway
            ? (anchors.roadName ? `${anchors.roadName} + 고속도로` : `${locationShort} + 고속도로 인접`)
            : (anchors.stationTag && anchors.roadName
                ? `${anchors.stationTag} · ${anchors.roadName}`
                : (anchors.landmarkName && anchors.roadName
                    ? `${anchors.landmarkName} · ${anchors.roadName}`
                    : `${locationShort} 입지 요약`));
        const s3TitleBotNavy = anchors.isHighway
            ? '이중 노출'
            : (anchors.isCorner ? '사거리 코너 ·' : (anchors.stationTag ? '초역세권 ·' : '접근성 ·'));
        const s3TitleBotGold = anchors.isHighway
            ? '전면 간판 노출'
            : (anchors.isMainRoad ? '전면 간판 가시성' : '실속 입지 경쟁력');

        // 4p 상단 제목: 연식 보정은 인테리어 완비일 때만 준신축 반영 (철거완료/공실/리모델링은 상태 제목 유지!)
        const s4TitleBot = (interior.state === 'interior_done' && approvalYear >= 2020 && !interior.titleBot.includes('최신'))
            ? '준신축 인테리어 컨디션'
            : interior.titleBot;

        const parsedResult = {
            id: String(post.id || ''),
            listingNo,
            title,
            date: post.date || '',
            isSale,
            relatedUsed: Object.entries(related).map(([k, v]) => `${k}(#${v.fromListing})`),
            gallery,
            images,
            photoTransforms: {},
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
                footRight: `${targetFloors || floorShort || '현장'} ${isWhole ? '전 층 단독 사용' : '즉시 상담 가능'}`
            },
            s3: {
                badgeNum: '02',
                badgeLabel: '입지 · 노출 강점',
                titleTop: s3TitleTop,
                titleBotNavy: s3TitleBotNavy,
                titleBotGold: s3TitleBotGold,
                points: s3Points,
                footerOffice: BROKER.office,
                footerDesc: '대구 상업용 부동산 전문'
            },
            s4: {
                badgeNum: '03',
                badgeLabel: '시설 · 옵션',
                titleTop: interior.titleTop,
                titleBot: s4TitleBot,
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
                title3: isWhole ? '단독 통건물인가?' : (category === 'medical' ? '병의원 자리인가?' : (category === 'academy' ? '학원 자리인가?' : '추천 매물인가?')),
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
                pill: category === 'medical' ? '병의원 · 상가 · 사무실 중개 전문' : (category === 'academy' ? '학원 · 상가 · 사무실 중개 전문' : '상가 · 사무실 · 사옥 중개 전문'),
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

        if (typeof window !== 'undefined' && window.ChoiCopyWriter && typeof window.ChoiCopyWriter.composeCardNewsCopy === 'function') {
            try {
                return window.ChoiCopyWriter.composeCardNewsCopy(post, parsedResult, state.writerStyle);
            } catch (err) {
                console.warn('[cardnews] ChoiCopyWriter fallback:', err);
            }
        }
        return parsedResult;
    }

    // ================= PERSISTENT CARD NEWS LIBRARY (GitHub + localStorage) =================
    function sanitizeLegacySavedProjectData(item) {
        if (!item || !item.data) return;
        const d = item.data;
        const badRe = /대구광역(?!시)/;
        const hasBad = (v) => typeof v === 'string' && badRe.test(v);
        const needsFix = hasBad(d.s1 && d.s1.subTags)
            || (Array.isArray(d.s2 && d.s2.cards) && d.s2.cards.some(c => hasBad(c && c.value)))
            || hasBad(d.s3 && d.s3.titleTop)
            || (Array.isArray(d.s3 && d.s3.points) && d.s3.points.some(p => hasBad(p && p.title) || hasBad(p && p.desc)));
        if (!needsFix) return;

        let anchor = '';
        try {
            const matchedPost = (state.posts || []).find(p =>
                (item.postId && String(p.id) === String(item.postId))
                || (item.listingNo && extractListingNo(p) === String(item.listingNo))
            );
            if (matchedPost) {
                const { mainBody } = stripPostBoilerplate(matchedPost.content || '');
                const loc = (d.specs || []).find(s => s && /위치|소재지/.test(s.key || ''));
                const anc = extractLocationAnchors(matchedPost.title || '', mainBody, (loc && loc.value) || matchedPost.address || '');
                anchor = anc.stationTag || anc.landmarkName || '';
            }
        } catch (_) {}

        const repairSubTags = (str) => {
            if (!str || !/대구광역(?!시)/.test(str)) return str;
            const parts = String(str).split(/\s*·\s*/).map(p => {
                if (!/대구광역(?!시)/.test(p)) return p;
                return anchor || p.replace(/대구광역(?!시)/g, '').trim();
            }).filter(Boolean);
            return [...new Set(parts)].join(' · ');
        };
        const repairText = (str) => {
            if (!str || !/대구광역(?!시)/.test(str)) return str;
            return String(str)
                .replace(/\(\s*대구광역(?!시)\s*\)/g, anchor ? `(${anchor})` : '(핵심 상권 입지)')
                .replace(/대구광역(?!시)/g, anchor || '대구');
        };

        if (d.s1 && typeof d.s1.subTags === 'string') {
            d.s1.subTags = repairSubTags(d.s1.subTags);
        }
        if (d.s2 && Array.isArray(d.s2.cards)) {
            d.s2.cards.forEach(c => {
                if (c && typeof c.value === 'string') c.value = repairText(c.value);
            });
        }
        if (d.s3) {
            if (typeof d.s3.titleTop === 'string') d.s3.titleTop = repairText(d.s3.titleTop);
            if (Array.isArray(d.s3.points)) {
                d.s3.points.forEach(p => {
                    if (!p) return;
                    if (typeof p.title === 'string') p.title = repairText(p.title);
                    if (typeof p.desc === 'string') p.desc = repairText(p.desc);
                });
            }
        }
    }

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

    function buildMediaLibraryBundleFromCardNews(d, projectId, projectName) {
        const s1 = d.s1 || {};
        const s2 = d.s2 || {};
        const s3 = d.s3 || {};
        const s4 = d.s4 || {};
        const s5 = d.s5 || {};
        const s6 = d.s6 || {};
        const s7 = d.s7 || {};
        const s8 = d.s8 || {};
        const specs = Array.isArray(d.specs) ? d.specs : [];

        const photoUrls = [];
        const seenPhotos = new Set();
        const pushPhoto = (u) => {
            const url = String(u || '').trim();
            if (!url || seenPhotos.has(url) || !/^https?:\/\//i.test(url)) return;
            seenPhotos.add(url);
            photoUrls.push(url);
        };
        if (d.images && typeof d.images === 'object') {
            Object.values(d.images).forEach(pushPhoto);
        }
        if (Array.isArray(d.gallery)) {
            d.gallery.forEach(g => pushPhoto(g && g.url));
        }

        const cards = [
            {
                kind: 'cover',
                kicker: s1.ribbonRight || (d.listingNo ? `매물번호 ${d.listingNo}` : '추천 실매물'),
                title: [s1.line1, s1.line2Accent, s1.line2Main].filter(Boolean).join(' ') || projectName,
                highlight: s1.priceText || '',
                points: [
                    s1.subTags ? `핵심 태그 | ${s1.subTags}` : '',
                    ...(Array.isArray(s2.cards) ? s2.cards.slice(0, 3).map(c => `${c.label || '조건'} | ${c.value || ''}`) : [])
                ].filter(Boolean),
                tip: `${s1.ribbonLeft || BROKER.shortOffice} · ${s1.siteText || BROKER.website}`
            },
            {
                badgeNo: s2.badgeNum || '01',
                kicker: s2.badgeLabel || '핵심 조건 요약',
                title: `${s2.titleAccent || '핵심 조건'} ${s2.titleMain || '한눈에 보기'}`.trim(),
                highlight: s1.priceText || s2.subNo || '',
                points: (Array.isArray(s2.cards) ? s2.cards : []).map(c => `${c.label || '항목'} | ${c.value || ''}`),
                tip: [s2.footLeft, s2.footRight].filter(Boolean).join(' · ')
            },
            {
                badgeNo: s3.badgeNum || '02',
                kicker: s3.badgeLabel || '입지 · 노출 강점',
                title: [s3.titleTop, `${s3.titleBotNavy || ''} ${s3.titleBotGold || ''}`.trim()].filter(Boolean).join(' · '),
                highlight: s1.subTags || s1.line1 || '',
                points: (Array.isArray(s3.points) ? s3.points : []).map(p => `${p.title || '입지 포인트'} | ${p.desc || ''}`),
                tip: `${s3.footerOffice || BROKER.office} · ${s3.footerDesc || '대구 상업용 부동산 전문'}`
            },
            {
                badgeNo: s4.badgeNum || '03',
                kicker: s4.badgeLabel || '시설 · 옵션',
                title: `${s4.titleTop || ''} ${s4.titleBot || ''}`.trim() || '현장 시설 · 옵션 요약',
                highlight: d.listingNo ? `매물번호 ${d.listingNo} 내부·설비 체크` : '내부·설비 체크',
                points: (Array.isArray(s4.items) ? s4.items : []).map(it => `${it.title || '옵션'} | ${it.desc || ''}`),
                tip: `${s4.footerOffice || BROKER.office} · ${s4.footerDesc || '대구 상업용 부동산 전문'}`
            },
            {
                badgeNo: '04',
                kicker: '공간 활용 · 추천 업종',
                title: [s5.head1, s5.headAccent, s5.head2].filter(Boolean).join(' ') || '공간 활용 예시',
                highlight: `${s5.recLabel || '추천 업종'}: ${s5.recBiz || '상가·사무실 다용도'}`,
                points: (Array.isArray(s5.cols) ? s5.cols : []).map(c => `${[c.floor, c.sub].filter(Boolean).join(' ')} | ${c.desc || ''}`),
                tip: s5.recBiz || ''
            },
            {
                badgeNo: s6.badgeNum || '05',
                kicker: s6.badgeLabel || '현장 핵심 정리',
                title: [s6.title1, s6.title2, s6.title3].filter(Boolean).join(' '),
                highlight: s6.quote || '',
                points: (Array.isArray(s6.kpis) ? s6.kpis : []).map(k => `${k.big || '포인트'} | ${k.desc || ''}`),
                tip: `${BROKER.office} (${BROKER.phone})`
            },
            {
                badgeNo: '06',
                kicker: '공인중개사법 표시·광고 의무 기재사항',
                title: s7.title || (d.listingNo ? `매물번호 ${d.listingNo} 상세 정보` : '상세 정보'),
                highlight: s7.footerLine1 || `${BROKER.office} | 대표 ${BROKER.rep} | ${BROKER.phone}`,
                points: specs.slice(0, 10).map(sp => `${sp.key || '항목'} | ${String(sp.value || '').replace(/\n/g, ' ')}`),
                tip: s7.footerLine2 || `${BROKER.address} | 등록번호 ${BROKER.regNo}`
            },
            {
                kind: 'closing',
                kicker: s8.pill || '상가 · 사무실 · 사옥 중개 전문',
                title: String(s8.headline || '현장 투어 · 맞춤 상담').replace(/\n/g, ' '),
                highlight: `${s8.repPrefix || `${BROKER.shortOffice} 대표소장`} ${s8.repName || BROKER.rep} · ${s8.phone || BROKER.phone}`,
                points: [
                    `전화 상담 | ${s8.phone || BROKER.phone} ${s8.tel || ''}`.trim(),
                    `실매물 지도 | ${s8.ch1Val || BROKER.website} (매물번호 ${d.listingNo || ''})`,
                    `개업공인중개사 | ${s8.legal1 || `${BROKER.office} | 대표 ${BROKER.rep}`}`,
                    `소재지·등록 | ${s8.legal2 || BROKER.address} · ${s8.legal3 || `등록번호 ${BROKER.regNoFull}`}`
                ],
                tip: [s8.trustLine1, s8.trustLine2].filter(Boolean).join(' · ')
            }
        ];

        const igCaption = buildCaptionText(d);
        const blogTitle = buildBlogTitle(d);
        const threadsCopy = [
            `[매물번호 ${d.listingNo || ''}] ${[s1.line1, s1.line2Accent, s1.line2Main].filter(Boolean).join(' ')}`,
            s1.priceText ? `• 거래조건: ${s1.priceText}` : '',
            s6.quote ? `• 현장요약: ${s6.quote}` : '',
            `• 실매물 지도: https://www.choi114.com/news-detail?id=${d.id || ''}`,
            `• 문의: ${BROKER.office} 대표 ${BROKER.rep} (${BROKER.phone})`
        ].filter(Boolean).join('\n');

        return {
            id: `ml_${projectId}`,
            sourceProjectId: String(projectId || ''),
            kind: 'cardnews',
            category: d.isSale ? '매매 매물 카드뉴스' : '임대 매물 카드뉴스',
            title: projectName,
            subtitle: [s1.priceText, s1.subTags].filter(Boolean).join(' · '),
            tags: [
                d.listingNo ? `매물#${d.listingNo}` : '',
                d.isSale ? '매매' : '임대',
                '카드뉴스8장',
                '표시광고법준수'
            ].filter(Boolean),
            status: 'draft',
            propNo: String(d.listingNo || ''),
            postId: String(d.id || ''),
            coverThumb: (d.images && d.images.cover) || photoUrls[0] || '',
            mode: 'property',
            theme: normalizeThemeId(d.theme || state.theme || 'classic'),
            photoUrls: photoUrls.slice(0, 8),
            cards,
            copies: {
                instagram: igCaption,
                threads: threadsCopy,
                blog: `${blogTitle}\n\n${igCaption}`
            },
            facts: specs.map(sp => ({
                label: sp.key || '',
                value: String(sp.value || '').replace(/\n/g, ' '),
                source: `최가네부동산 매물번호 #${d.listingNo || ''}`
            }))
        };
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

            state.data.theme = normalizeThemeId(state.theme);
            const snapshot = deepClone(state.data);
            // 용량 최적화: data URI 캐시가 아니라 원본 URL 저장
            const existingIdx = asCopy ? -1 : state.library.findIndex(x => x.projectId === state.activeProjectId);
            const item = {
                projectId: (existingIdx >= 0) ? state.activeProjectId : `cn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                projectName,
                postId: state.data.id,
                listingNo: state.data.listingNo,
                theme: state.data.theme,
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

            // 통합 [카드·릴스 보관함](media-library.json) 자동 동기화
            let mlSynced = false;
            if (typeof window.saveToMediaLibrary === 'function') {
                try {
                    const mlBundle = buildMediaLibraryBundleFromCardNews(snapshot, item.projectId, item.projectName);
                    const mlRes = await window.saveToMediaLibrary(mlBundle, { silent: true });
                    mlSynced = Boolean(mlRes && mlRes.synced);
                } catch (mlErr) {
                    console.warn('[cardnews] unified media-library sync skipped:', mlErr);
                }
            }

            if (synced && mlSynced) {
                showToast('✅ 카드뉴스 목록 + 관리자 [카드·릴스 보관함] 동시 클라우드 저장 완료!');
            } else if (synced) {
                showToast('✅ 보관함에 저장 및 클라우드 동기화 완료!');
            } else {
                showToast('✅ 보관함에 저장되었습니다 (브라우저 로컬 저장)');
            }
        } finally {
            state.isSaving = false;
        }
    }

    function openProjectFromLibrary(projectId) {
        const item = state.library.find(x => x.projectId === projectId);
        if (!item || !item.data) return;
        sanitizeLegacySavedProjectData(item);
        state.activeProjectId = item.projectId;
        state.data = deepClone(item.data);
        state.theme = normalizeThemeId(state.data.theme || item.theme || 'classic');
        state.data.theme = state.theme;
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
        state.data.theme = normalizeThemeId(state.theme);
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

    // ================= PHOTO TRANSFORM & SLOT HELPERS =================
    function getSlotMeta(slotId) {
        return PHOTO_SLOTS.find(s => s.id === slotId) || PHOTO_SLOTS[0];
    }

    function getSlotImageUrl(d, slotId) {
        if (!d || !d.images) return '';
        if (d.images[slotId]) return d.images[slotId];
        if (slotId === 's3_left') return d.images.cover || '';
        if (slotId === 's6_bg') return d.images.showroom || d.images.cover || '';
        if (slotId === 'agent') return 'agent.jpg';
        return '';
    }

    const AI_BADGE_DEFAULT_TEXT = 'AI 가상 연출 (실제 공실)';

    function getDefaultPhotoTransform(slotId) {
        if (slotId === 'cover') return { fit: 'cover', zoom: 1, posX: 50, posY: 35, bg: '#001B47', aiBadge: false, aiBadgeText: AI_BADGE_DEFAULT_TEXT };
        if (slotId === 'agent') return { fit: 'cover', zoom: 1, posX: 50, posY: 0, bg: '#E2E8F0', aiBadge: false, aiBadgeText: AI_BADGE_DEFAULT_TEXT };
        if (slotId === 's6_bg') return { fit: 'cover', zoom: 1, posX: 50, posY: 50, bg: 'transparent', aiBadge: false, aiBadgeText: AI_BADGE_DEFAULT_TEXT };
        return { fit: 'cover', zoom: 1, posX: 50, posY: 50, bg: '#0B1B36', aiBadge: false, aiBadgeText: AI_BADGE_DEFAULT_TEXT };
    }

    function getPhotoTransform(d, slotId) {
        const def = getDefaultPhotoTransform(slotId);
        const raw = (d && d.photoTransforms && d.photoTransforms[slotId]) || {};
        const fit = raw.fit === 'contain' ? 'contain' : 'cover';
        const minZ = fit === 'contain' ? 0.5 : 1.0;
        const zoomNum = Number(raw.zoom);
        const zoom = Number.isFinite(zoomNum) ? Math.max(minZ, Math.min(2.5, zoomNum)) : def.zoom;
        const pxNum = Number(raw.posX);
        const pyNum = Number(raw.posY);
        return {
            fit,
            zoom: Math.round(zoom * 100) / 100,
            posX: Number.isFinite(pxNum) ? Math.max(0, Math.min(100, Math.round(pxNum * 10) / 10)) : def.posX,
            posY: Number.isFinite(pyNum) ? Math.max(0, Math.min(100, Math.round(pyNum * 10) / 10)) : def.posY,
            bg: raw.bg || def.bg,
            aiBadge: Boolean(raw.aiBadge),
            aiBadgeText: String(raw.aiBadgeText || def.aiBadgeText).trim() || AI_BADGE_DEFAULT_TEXT
        };
    }

    function updatePhotoTransform(slotId, patch) {
        if (!state.data) return getDefaultPhotoTransform(slotId);
        if (!state.data.photoTransforms) state.data.photoTransforms = {};
        const cur = getPhotoTransform(state.data, slotId);
        const nextFit = (patch.fit === 'contain' || patch.fit === 'cover') ? patch.fit : cur.fit;
        const minZ = nextFit === 'contain' ? 0.5 : 1.0;
        const rawZ = patch.zoom !== undefined ? Number(patch.zoom) : cur.zoom;
        const next = {
            fit: nextFit,
            zoom: Math.round(Math.max(minZ, Math.min(2.5, Number.isFinite(rawZ) ? rawZ : cur.zoom)) * 100) / 100,
            posX: Math.round(Math.max(0, Math.min(100, patch.posX !== undefined ? Number(patch.posX) : cur.posX)) * 10) / 10,
            posY: Math.round(Math.max(0, Math.min(100, patch.posY !== undefined ? Number(patch.posY) : cur.posY)) * 10) / 10,
            bg: patch.bg !== undefined ? patch.bg : cur.bg,
            aiBadge: patch.aiBadge !== undefined ? Boolean(patch.aiBadge) : cur.aiBadge,
            aiBadgeText: patch.aiBadgeText !== undefined ? (String(patch.aiBadgeText || '').trim() || AI_BADGE_DEFAULT_TEXT) : cur.aiBadgeText
        };
        state.data.photoTransforms[slotId] = next;
        state.dirty = true;
        return next;
    }

    function buildPhotoImgStyle(ps, extraCss = '') {
        const z = ps.fit === 'contain' ? ps.zoom : Math.max(1, ps.zoom);
        const scaleCss = Math.abs(z - 1) > 0.001 ? `transform:scale(${z});transform-origin:${ps.posX}% ${ps.posY}%;` : '';
        return `object-fit:${ps.fit};object-position:${ps.posX}% ${ps.posY}%;${scaleCss}${extraCss}`;
    }

    function cnToMirrorUrl(url) {
        const s = String(url || '').trim();
        if (!s) return '';
        if (s.includes('cdn.jsdelivr.net/gh/')) {
            return s.replace(/^https?:\/\/(?:cdn|fastly|gcore)\.jsdelivr\.net\/gh\/([^/]+)\/([^/@]+)@([^/]+)\//i, 'https://raw.githubusercontent.com/$1/$2/$3/');
        }
        if (s.includes('raw.githubusercontent.com/')) {
            return s.replace(/^https?:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\//i, 'https://cdn.jsdelivr.net/gh/$1/$2@$3/');
        }
        return '';
    }

    window.cnHandleImgError = function (imgEl) {
        if (!imgEl) return;
        const step = Number(imgEl.dataset.fbStep || '0');
        const orig = imgEl.dataset.origSrc || imgEl.getAttribute('src') || '';
        if (!imgEl.dataset.origSrc) imgEl.dataset.origSrc = orig;
        if (!/^https?:\/\//i.test(orig)) { imgEl.onerror = null; return; }
        const cands = [];
        const mir = cnToMirrorUrl(orig);
        if (mir && mir !== orig) cands.push(mir);
        cands.push(`/api/briefing?action=img_proxy&url=${encodeURIComponent(orig)}`);
        if (step < cands.length) {
            imgEl.dataset.fbStep = String(step + 1);
            imgEl.src = cands[step];
            return;
        }
        imgEl.onerror = null;
    };

    function buildPhotoFrameHtml(d, slotId, frameClass, altText, extraImgCss = '') {
        const url = getSlotImageUrl(d, slotId);
        const ps = getPhotoTransform(d, slotId);
        const bgCss = slotId === 's6_bg' ? 'background:transparent;' : `background:${esc(ps.bg)};`;
        const showAiBadge = Boolean(ps.aiBadge) && slotId !== 'agent' && slotId !== 's6_bg';
        const aiBadgeHtml = showAiBadge ? `<div class="cn-ai-staging-badge">※ ${esc(ps.aiBadgeText)}</div>` : '';
        return `<div class="cn-photo-frame ${frameClass}" data-photo-slot="${esc(slotId)}" style="${bgCss}"><img class="cn-photo-img" crossorigin="anonymous" src="${esc(url)}" data-orig-src="${esc(url)}" onerror="window.cnHandleImgError && window.cnHandleImgError(this)" alt="${esc(altText)}" style="${buildPhotoImgStyle(ps, extraImgCss)}" />${aiBadgeHtml}</div>`;
    }

    // ================= SLIDE RENDERER (1080x1350 & 1080x1080) =================
    function buildSlideElementHtml(d, ratio, slideIndex) {
        const theme = normalizeThemeId((d && d.theme) || state.theme);
        const themeCls = ` theme-${theme}`;

        if (slideIndex === 0) {
            const s = d.s1;
            return `
            <section class="cn-slide slide-1 ratio-${ratio}${themeCls}" data-slide="01_cover" data-theme="${esc(theme)}">
                ${buildPhotoFrameHtml(d, 'cover', 's1-bg-frame', '매물 대표 사진')}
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
            <section class="cn-slide slide-2 ratio-${ratio}${themeCls}" data-slide="02_specs_summary" data-theme="${esc(theme)}">
                <div class="s2-hero">
                    ${buildPhotoFrameHtml(d, 'showroom', 's2-hero-frame', '내부 전경')}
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
            <section class="cn-slide slide-3 ratio-${ratio}${themeCls}" data-slide="03_location" data-theme="${esc(theme)}">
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
                    ${buildPhotoFrameHtml(d, 's3_left', 's3-photo-slot', '외관 및 전면')}
                    ${buildPhotoFrameHtml(d, 'parking', 's3-photo-slot', '주차 공간')}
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
            <section class="cn-slide slide-4 ratio-${ratio}${themeCls}" data-slide="04_facilities" data-theme="${esc(theme)}">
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
                        ${buildPhotoFrameHtml(d, 'hall', 's4-photo-slot', '메인 공간')}
                        ${buildPhotoFrameHtml(d, 'elev', 's4-photo-slot', '엘리베이터')}
                        ${buildPhotoFrameHtml(d, 'bathroom', 's4-photo-slot', '화장실 시설')}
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
            <section class="cn-slide slide-5 ratio-${ratio}${themeCls}" data-slide="05_space_plan" data-theme="${esc(theme)}">
                <div class="s5-top">
                    <div class="s5-badge"${editableAttr('s5.badge')}>${esc(s.badge)}</div>
                    <div class="s5-h1"><span${editableAttr('s5.head1')}>${esc(s.head1)}</span> <span class="gold"${editableAttr('s5.headAccent')}>${esc(s.headAccent)}</span></div>
                    <div class="s5-h2"${editableAttr('s5.head2')}>${esc(s.head2)}</div>
                </div>
                <div class="s5-sheet">
                    <div class="s5-photos">
                        ${buildPhotoFrameHtml(d, 'office', 's5-photo-slot', '업무 공간')}
                        ${buildPhotoFrameHtml(d, 'meeting', 's5-photo-slot', '회의 공간')}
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
            const bgOpCss = isLightGalleryTheme(theme) ? 'opacity:0.09;' : 'opacity:0.22;';
            return `
            <section class="cn-slide slide-6 ratio-${ratio}${themeCls}" data-slide="06_insight" data-theme="${esc(theme)}">
                ${buildPhotoFrameHtml(d, 's6_bg', 's6-bg-frame', '', bgOpCss)}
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
            <section class="cn-slide slide-7 ratio-${ratio}${themeCls}" data-slide="07_legal_details" data-theme="${esc(theme)}">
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
        <section class="cn-slide slide-8 ratio-${ratio}${themeCls}" data-slide="08_cta" data-theme="${esc(theme)}">
            <div class="s8-diag">
                <img crossorigin="anonymous" src="${esc(getSlotImageUrl(d, 'cover'))}" alt="" />
            </div>
            <div class="s8-main">
                <div class="s8-top-center">
                    <div class="s8-pill"${editableAttr('s8.pill')}>${esc(s.pill)}</div>
                    <div class="s8-no"${editableAttr('s8.subNo')}>${esc(s.subNo)}</div>
                    <div class="s8-h1"${editableAttr('s8.headline')}>${multilineHtml(s.headline)}</div>
                </div>
                <div class="s8-profile-row">
                    ${buildPhotoFrameHtml(d, 'agent', 's8-avatar', `대표소장 ${s.repName}`)}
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
        if (typeof window !== 'undefined' && window.ChoiCopyWriter && typeof window.ChoiCopyWriter.composeInstagramCaption === 'function') {
            try {
                const postObj = state.currentPost || (state.posts || []).find(p => String(p.id) === String(d.id) || extractListingNo(p) === String(d.listingNo));
                return window.ChoiCopyWriter.composeInstagramCaption(postObj, d, state.writerStyle);
            } catch (_) {}
        }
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
            `${d.isSale ? '#대구건물매매 #대구상가매매 #대구꼬마빌딩매매' : '#대구상가임대 #대구사무실임대 #대구사옥임대'} #최가네부동산 #${d.s8.ch3Val} #choi114 #매물번호${no}`
        ].join('\n');
    }

    function buildBlogTitle(d) {
        if (typeof window !== 'undefined' && window.ChoiCopyWriter && typeof window.ChoiCopyWriter.composeBlogTitle === 'function') {
            try {
                const postObj = state.currentPost || (state.posts || []).find(p => String(p.id) === String(d.id) || extractListingNo(p) === String(d.listingNo));
                return window.ChoiCopyWriter.composeBlogTitle(postObj, d);
            } catch (_) {}
        }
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
                applyPreviewViewMode();
            });
        });

        const d = state.data;
        const idx = state.activeEditSlide;
        let htmlOut = `<div class="ed-slide-head"><span>${esc(SLIDE_META[idx].label)} 전체 글자 수정</span><div style="display:flex;gap:4px;"><button type="button" id="cn-reset-all-slides-btn" class="ed-reset-btn" title="현재 매물 원문을 다시 분석해 1p~8p 문구를 일괄 갱신합니다 (교체한 사진은 유지)">전체 재인식</button><button type="button" id="cn-reset-slide-btn" class="ed-reset-btn">이 페이지 복원</button></div></div>`;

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

        const resolveCurrentPost = () => {
            if (state.currentPost) return state.currentPost;
            if (!state.data) return null;
            return state.posts.find(p => String(p.id) === String(state.data.id) || extractListingNo(p) === String(state.data.listingNo)) || null;
        };

        const resetBtn = document.getElementById('cn-reset-slide-btn');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                const postObj = resolveCurrentPost();
                if (!postObj) return;
                state.currentPost = postObj;
                const fresh = parseListingData(state.posts, postObj, state.includeBuildingPhotos);
                const keyMap = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'];
                const sk = keyMap[state.activeEditSlide];
                state.data[sk] = fresh[sk];
                if (state.activeEditSlide === 6) state.data.specs = fresh.specs;
                state.dirty = true;
                refreshAllViews();
                showToast(`${SLIDE_META[state.activeEditSlide].label} 내용을 매물 원문 기준으로 다시 인식했습니다.`);
            });
        }

        const resetAllBtn = document.getElementById('cn-reset-all-slides-btn');
        if (resetAllBtn) {
            resetAllBtn.addEventListener('click', () => {
                const postObj = resolveCurrentPost();
                if (!postObj) return;
                state.currentPost = postObj;
                const fresh = parseListingData(state.posts, postObj, state.includeBuildingPhotos);
                ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'].forEach(sk => {
                    state.data[sk] = fresh[sk];
                });
                state.data.specs = fresh.specs;
                state.dirty = true;
                refreshAllViews();
                showToast('🔄 1p~8p 전체 문구를 매물 원문 기준으로 다시 인식했습니다! (선택한 사진 유지)');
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

    function getCardNewsComplianceAudit(d) {
        if (!d) return { ok: true, warnings: [], items: [], brokerItems: [], passedCount: 0, totalCount: 0, brokerOk: true };
        const s8 = d.s8 || {};
        const s7 = d.s7 || {};
        const allText = [
            d.s1 && Object.values(d.s1).join(' '),
            d.s2 && d.s2.titleMain,
            d.s3 && [d.s3.titleTop, d.s3.titleBotNavy, d.s3.titleBotGold, ...(d.s3.points || []).map(p => `${p.title} ${p.desc}`)].join(' '),
            d.s4 && [d.s4.titleTop, d.s4.titleBot, ...(d.s4.items || []).map(i => `${i.title} ${i.desc}`)].join(' '),
            d.s5 && [d.s5.head1, d.s5.headAccent, d.s5.head2, d.s5.recBiz].join(' '),
            d.s6 && [d.s6.title1, d.s6.title2, d.s6.title3, d.s6.quote].join(' '),
            s7.title, s7.footerLine1, s7.footerLine2,
            s8.legal1, s8.legal2, s8.legal3
        ].filter(Boolean).join('\n');

        const legalBlob = `${s7.footerLine1 || ''} ${s7.footerLine2 || ''} ${s8.legal1 || ''} ${s8.legal2 || ''} ${s8.legal3 || ''} ${s8.phone || ''} ${s8.repName || ''}`;
        const broker = {
            office: /최가네부동산/.test(legalBlob) ? BROKER.office : (s8.legal1 || ''),
            rep: (s8.repName || '').trim() || (/최이명/.test(legalBlob) ? BROKER.rep : ''),
            addr: (s8.legal2 || '').trim() || (/수성동1가/.test(legalBlob) ? BROKER.address : ''),
            reg: (/제27260-2024-00085호|등록번호/.test(legalBlob)) ? BROKER.regNoFull : '',
            phone: (s8.phone || '').trim() || (/010-3548-4000/.test(legalBlob) ? BROKER.phone : '')
        };

        if (typeof window !== 'undefined' && window.ChoiCopyWriter && typeof window.ChoiCopyWriter.auditStatutory18 === 'function') {
            return window.ChoiCopyWriter.auditStatutory18({
                specs: d.specs || [],
                allText,
                isSale: Boolean(d.isSale),
                hasLegalScene: true,
                broker
            });
        }
        const warnings = verifyLegalSpecsFromList(d.specs, d.isSale);
        return { ok: warnings.length === 0, warnings, items: [], brokerItems: [], passedCount: (d.specs || []).length, totalCount: (d.specs || []).length, brokerOk: true };
    }

    function repairCardNewsStatutory18() {
        if (!state.data) return;
        const d = state.data;
        const cw = window.ChoiCopyWriter;

        // 1) 원문 스펙 재인식 복구 (누락된 항목이 원문에 있으면 복원)
        const postObj = resolveCurrentListingPost();
        if (postObj) {
            const fresh = parseListingData(state.posts, postObj, state.includeBuildingPhotos);
            const curKeys = new Set((d.specs || []).map(sp => normalizeSpecKey(sp.rawKey || sp.key)));
            (fresh.specs || []).forEach(fsp => {
                const nk = normalizeSpecKey(fsp.rawKey || fsp.key);
                if (!curKeys.has(nk)) {
                    d.specs.push({ ...fsp });
                    curKeys.add(nk);
                }
            });
        }

        // 2) 면적 ㎡ 누락 자동 환산 + 방향 기준점 누락 자동 보정
        if (cw) {
            (d.specs || []).forEach(sp => {
                const nk = normalizeSpecKey(sp.rawKey || sp.key);
                if (/^(전용면적|공급면적|계약면적|연면적|대지면적|건축면적|면적)/.test(nk) && !/㎡|m2|m²/i.test(sp.value || '')) {
                    sp.value = cw.autoAppendSqmIfMissing(sp.value);
                }
                if (/^방향/.test(nk) && !/기준|출입구|거실|창|정문|도로|베란다/.test(sp.value || '')) {
                    sp.value = cw.ensureDirectionReference(sp.value);
                }
            });
        }

        // 3) 여전히 누락된 18종 필수 항목은 확인용 스텁 추가
        if (cw && typeof cw.getMissingStatutoryFixes === 'function') {
            const recheck = getCardNewsComplianceAudit(d);
            const fixes = cw.getMissingStatutoryFixes(recheck);
            fixes.forEach(fx => {
                if (fx.id === 'area' && (d.specs || []).some(sp => /면적/.test(sp.key || ''))) return;
                if (fx.id === 'direction' && (d.specs || []).some(sp => /방향/.test(sp.key || ''))) return;
                d.specs.push({ key: fx.key, rawKey: fx.key, value: fx.value });
            });
        }

        // 4) 7p·8p 개업공인중개사 5요소 & 금지 표현 자동 보정
        d.s7.title = `매물번호 ${d.listingNo} 상세 정보`;
        d.s7.footerLine1 = `${BROKER.office}  |  대표 ${BROKER.rep}  |  ${BROKER.phone}`;
        d.s7.footerLine2 = `${BROKER.address}  |  등록번호 ${BROKER.regNo}  |  매수신청대리인 ${BROKER.auctionReg}`;
        d.s8.repName = d.s8.repName || BROKER.rep;
        d.s8.phone = d.s8.phone || BROKER.phone;
        d.s8.legal1 = `${BROKER.office}  |  대표 ${BROKER.rep}`;
        d.s8.legal2 = BROKER.address;
        d.s8.legal3 = `등록번호 ${BROKER.regNoFull}  |  매수신청대리인 ${BROKER.auctionReg}`;
        if (d.s1 && /\bswipe\b/i.test(d.s1.swipeText || '')) d.s1.swipeText = '밀어서 보기 →';
        if (cw && typeof cw.stripAiTone === 'function' && d.s6 && d.s6.quote) {
            d.s6.quote = cw.stripAiTone(d.s6.quote);
        }

        state.activeEditSlide = 6; // 7p 상세정보표 탭으로 바로 안내
        state.dirty = true;
        refreshAllViews();
        showToast('🔧 18종 필수 항목(㎡·방향 기준점 포함)과 개업공인중개사 5요소를 자동 보완했습니다! 7p 표를 확인해 주세요.');
    }

    function renderComplianceBanner() {
        const box = document.getElementById('cn-compliance-box');
        if (!box || !state.data) return;
        const d = state.data;
        const audit = getCardNewsComplianceAudit(d);
        const relNote = (d.relatedUsed && d.relatedUsed.length)
            ? `<span class="cn-chip cn-chip-info">동일 건물 보조사진: ${esc(d.relatedUsed.join(', '))}</span>`
            : `<span class="cn-chip cn-chip-neutral">해당 매물 본문 사진만 사용</span>`;

        const totalCnt = audit.totalCount || (d.isSale ? 16 : 18);
        const passedCnt = audit.passedCount || 0;
        const pillsHtml = Array.isArray(audit.items) && audit.items.length
            ? `<div class="cn-comp-pills">${audit.items.map(it =>
                `<span class="cn-comp-pill${it.ok ? '' : ' is-miss'}" title="${esc(it.reason || it.value || it.label)}">${it.ok ? '✓' : '✕'} ${esc(it.label)}</span>`
            ).join('')}</div>`
            : '';
        const brokerHtml = Array.isArray(audit.brokerItems) && audit.brokerItems.length
            ? `<div class="cn-comp-broker-row"><span style="font-size:11px;font-weight:900;opacity:.8;">중개사 5요소:</span>${audit.brokerItems.map(b =>
                `<span class="cn-comp-pill${b.ok ? '' : ' is-miss'}">${b.ok ? '✓' : '✕'} ${esc(b.label)}</span>`
            ).join('')}</div>`
            : '';

        if (audit.ok) {
            box.className = 'cn-compliance is-ok';
            box.innerHTML = `
                <div class="cn-comp-top">
                    <div class="cn-comp-left">
                        <span class="cn-comp-badge">🛡️ 과태료 안전 검증 통과 (${passedCnt}/${totalCnt}종 + 5요소)</span>
                        <span class="cn-comp-text">면적(㎡) · 방향 기준점 · 개업공인중개사 5요소 · <b>${esc(d.s8.ch3Val)}</b> 정상 반영</span>
                    </div>
                    <div class="cn-comp-right">${relNote}</div>
                </div>
                <details class="cn-comp-details">
                    <summary>📋 법정 ${totalCnt}종 · 개업공인중개사 5요소 상세 점검표 보기</summary>
                    ${pillsHtml}${brokerHtml}
                </details>`;
        } else {
            box.className = 'cn-compliance is-warn';
            box.innerHTML = `
                <div class="cn-comp-top">
                    <div class="cn-comp-left">
                        <span class="cn-comp-badge">⚠️ 법정 ${passedCnt}/${totalCnt}종 점검 필요 (${audit.warnings.length}건)</span>
                        <span class="cn-comp-text">${audit.warnings.map(esc).join(' / ')}</span>
                    </div>
                    <div class="cn-comp-right">
                        <button type="button" id="cn-repair-legal-btn" class="cn-comp-repair-btn">🔧 원문 18종 · 5요소 자동 보완</button>
                        ${relNote}
                    </div>
                </div>
                ${pillsHtml}${brokerHtml}`;
            const repBtn = document.getElementById('cn-repair-legal-btn');
            if (repBtn) repBtn.addEventListener('click', repairCardNewsStatutory18);
        }
    }

    function syncSidebarPhotoControls() {
        if (!state.data) return;
        const slotId = state.activePhotoSlot;
        const ps = getPhotoTransform(state.data, slotId);
        const slotSel = document.getElementById('cn-photo-slot-select');
        if (slotSel) slotSel.value = slotId;

        const coverBtn = document.getElementById('cn-side-fit-cover');
        const containBtn = document.getElementById('cn-side-fit-contain');
        if (coverBtn) coverBtn.classList.toggle('is-active', ps.fit === 'cover');
        if (containBtn) containBtn.classList.toggle('is-active', ps.fit === 'contain');

        const zoomEl = document.getElementById('cn-side-zoom');
        const zoomVal = document.getElementById('cn-side-zoom-val');
        const pct = Math.round(ps.zoom * 100);
        if (zoomEl) zoomEl.value = String(pct);
        if (zoomVal) zoomVal.textContent = `${pct}%`;

        const posyEl = document.getElementById('cn-side-posy');
        const posyVal = document.getElementById('cn-side-posy-val');
        if (posyEl) posyEl.value = String(Math.round(ps.posY));
        if (posyVal) posyVal.textContent = `${Math.round(ps.posY)}%`;

        const posxEl = document.getElementById('cn-side-posx');
        const posxVal = document.getElementById('cn-side-posx-val');
        if (posxEl) posxEl.value = String(Math.round(ps.posX));
        if (posxVal) posxVal.textContent = `${Math.round(ps.posX)}%`;

        document.querySelectorAll('#cn-side-bg-swatches .photo-bg-swatch').forEach(sw => {
            sw.classList.toggle('is-active', sw.dataset.bg === ps.bg);
        });

        const sideAiBox = document.getElementById('cn-side-ai-badge-box');
        const sideAiChk = document.getElementById('cn-side-ai-badge');
        const sideAiSel = document.getElementById('cn-side-ai-badge-text');
        const allowAi = slotId !== 'agent' && slotId !== 's6_bg';
        if (sideAiBox) sideAiBox.style.display = allowAi ? '' : 'none';
        if (sideAiChk) sideAiChk.checked = Boolean(ps.aiBadge);
        if (sideAiSel) {
            sideAiSel.value = ps.aiBadgeText || AI_BADGE_DEFAULT_TEXT;
            sideAiSel.disabled = !ps.aiBadge;
        }
    }

    function applyPhotoSlotToPreviewDom(slotId) {
        if (!state.data) return;
        const url = getSlotImageUrl(state.data, slotId);
        const ps = getPhotoTransform(state.data, slotId);
        const isLightGallery = isLightGalleryTheme((state.data && state.data.theme) || state.theme);
        const extraCss = slotId === 's6_bg' ? (isLightGallery ? 'opacity:0.09;' : 'opacity:0.22;') : '';
        const styleStr = buildPhotoImgStyle(ps, extraCss);
        const showAiBadge = Boolean(ps.aiBadge) && slotId !== 'agent' && slotId !== 's6_bg';

        document.querySelectorAll(`#cn-preview-grid .cn-photo-frame[data-photo-slot="${slotId}"]`).forEach(frame => {
            if (slotId !== 's6_bg') frame.style.background = ps.bg;
            const img = frame.querySelector('img.cn-photo-img');
            if (img) {
                if (img.getAttribute('src') !== url) img.setAttribute('src', url);
                img.setAttribute('style', styleStr);
            }
            let aiEl = frame.querySelector('.cn-ai-staging-badge');
            if (showAiBadge) {
                if (!aiEl) {
                    aiEl = document.createElement('div');
                    aiEl.className = 'cn-ai-staging-badge';
                    frame.appendChild(aiEl);
                }
                aiEl.textContent = `※ ${ps.aiBadgeText || AI_BADGE_DEFAULT_TEXT}`;
            } else if (aiEl) {
                aiEl.remove();
            }
        });

        // 8p 좌측 사선 배경도 cover 교체 시 동기화
        if (slotId === 'cover') {
            document.querySelectorAll('#cn-preview-grid .s8-diag img').forEach(img => {
                if (img.getAttribute('src') !== url) img.setAttribute('src', url);
            });
        }

        if (state.photoModalOpen && state.activePhotoSlot === slotId) {
            syncPhotoModalVisuals();
        }
        if (state.activePhotoSlot === slotId) {
            syncSidebarPhotoControls();
        }
    }

    function replaceSlotPhotoUrl(slotId, newUrl, resetTransform = true) {
        if (!state.data || !newUrl) return;
        state.data.images[slotId] = newUrl;
        if (resetTransform) {
            const cur = getPhotoTransform(state.data, slotId);
            const def = getDefaultPhotoTransform(slotId);
            updatePhotoTransform(slotId, { fit: cur.fit, zoom: 1, posX: def.posX, posY: def.posY, bg: cur.bg });
        } else {
            state.dirty = true;
        }
        applyPhotoSlotToPreviewDom(slotId);
        renderPhotoGallery();
        if (state.photoModalOpen) renderPhotoModalGallery();
    }

    function handleZoomSliderChange(slotId, rawPct) {
        const cur = getPhotoTransform(state.data, slotId);
        let pct = Math.max(50, Math.min(250, Number(rawPct) || 100));
        let nextFit = cur.fit;
        if (cur.fit === 'cover' && pct < 100) {
            nextFit = 'contain';
            showToast('🖼️ 전체 사진이 보이도록 축소(전체 보기) 모드로 전환했습니다.');
        }
        updatePhotoTransform(slotId, { fit: nextFit, zoom: pct / 100 });
        applyPhotoSlotToPreviewDom(slotId);
    }

    function handleZoomStep(slotId, deltaPct) {
        const cur = getPhotoTransform(state.data, slotId);
        const curPct = Math.round(cur.zoom * 100);
        if (cur.fit === 'cover' && deltaPct < 0 && curPct <= 100) {
            updatePhotoTransform(slotId, { fit: 'contain', zoom: 1, posX: 50, posY: 50 });
            applyPhotoSlotToPreviewDom(slotId);
            showToast('🖼️ 전체 사진이 다 나오도록 축소 모드로 전환했습니다.');
            return;
        }
        handleZoomSliderChange(slotId, curPct + deltaPct);
    }

    function applyPhotoPreset(slotId, preset) {
        const def = getDefaultPhotoTransform(slotId);
        if (preset === 'top') {
            updatePhotoTransform(slotId, { posY: 0 });
        } else if (preset === 'center') {
            updatePhotoTransform(slotId, { posX: 50, posY: 50 });
        } else if (preset === 'bottom') {
            updatePhotoTransform(slotId, { posY: 100 });
        } else if (preset === 'reset') {
            updatePhotoTransform(slotId, { fit: def.fit, zoom: def.zoom, posX: def.posX, posY: def.posY, bg: def.bg });
        }
        applyPhotoSlotToPreviewDom(slotId);
    }

    function compressImageFileToDataUrl(file, maxSide = 1600, quality = 0.88) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('파일을 읽지 못했습니다.'));
            reader.onload = () => {
                const rawUrl = reader.result;
                const img = new Image();
                img.onerror = () => resolve(rawUrl);
                img.onload = () => {
                    try {
                        let w = img.naturalWidth || img.width;
                        let h = img.naturalHeight || img.height;
                        if (w > maxSide || h > maxSide) {
                            const ratio = Math.min(maxSide / w, maxSide / h);
                            w = Math.max(1, Math.round(w * ratio));
                            h = Math.max(1, Math.round(h * ratio));
                        }
                        const canvas = document.createElement('canvas');
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext('2d');
                        ctx.fillStyle = '#FFFFFF';
                        ctx.fillRect(0, 0, w, h);
                        ctx.drawImage(img, 0, 0, w, h);
                        resolve(canvas.toDataURL('image/jpeg', quality));
                    } catch (_) {
                        resolve(rawUrl);
                    }
                };
                img.src = rawUrl;
            };
            reader.readAsDataURL(file);
        });
    }

    async function handlePhotoFileUpload(fileList) {
        if (!state.data || !fileList || !fileList.length) return;
        const files = Array.from(fileList).filter(f => f && f.type && f.type.startsWith('image/'));
        if (!files.length) {
            showToast('이미지 파일(JPG · PNG · WEBP 등)만 올릴 수 있습니다.');
            return;
        }
        if (!Array.isArray(state.data.gallery)) state.data.gallery = [];
        let firstUrl = '';
        let addedCount = 0;
        for (const file of files) {
            try {
                const dataUrl = await compressImageFileToDataUrl(file);
                const shortName = String(file.name || '업로드').replace(/\.[^.]+$/, '').slice(0, 14);
                const customNum = state.data.gallery.filter(g => g.isCustom).length + 1;
                state.data.gallery.unshift({
                    url: dataUrl,
                    tag: `내 사진 #${customNum} (${shortName})`,
                    fname: file.name || `custom_${Date.now()}.jpg`,
                    isCustom: true
                });
                if (!firstUrl) firstUrl = dataUrl;
                addedCount++;
            } catch (err) {
                console.warn('[cardnews] photo upload failed:', err);
            }
        }
        if (firstUrl) {
            replaceSlotPhotoUrl(state.activePhotoSlot, firstUrl, true);
            showToast(addedCount > 1
                ? `📷 사진 ${addedCount}장을 올리고 현재 위치에 바로 적용했습니다!`
                : '📷 새 사진을 올리고 바로 교체했습니다!');
        }
    }

    function attachPhotoDragBehavior(frameEl, getSlotIdFn, options = {}) {
        if (!frameEl) return;
        let dragging = false;
        let moved = false;
        let startX = 0;
        let startY = 0;
        let startPosX = 50;
        let startPosY = 50;
        let slackX = 0;
        let slackY = 0;
        let activeSlot = '';

        frameEl.addEventListener('pointerdown', e => {
            if (!state.data) return;
            if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
            if (e.target && e.target.closest && e.target.closest('[contenteditable="true"], .s2-tag')) return;
            activeSlot = getSlotIdFn();
            if (!activeSlot) return;

            const rect = frameEl.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            const ps = getPhotoTransform(state.data, activeSlot);
            const img = frameEl.querySelector('img.cn-photo-img');
            const natW = img ? img.naturalWidth : 0;
            const natH = img ? img.naturalHeight : 0;

            if (natW > 0 && natH > 0) {
                const natRatio = natW / natH;
                const boxRatio = rect.width / rect.height;
                let baseW, baseH;
                if (ps.fit === 'contain') {
                    if (natRatio > boxRatio) { baseW = rect.width; baseH = rect.width / natRatio; }
                    else { baseH = rect.height; baseW = rect.height * natRatio; }
                } else {
                    if (natRatio > boxRatio) { baseH = rect.height; baseW = rect.height * natRatio; }
                    else { baseW = rect.width; baseH = rect.width / natRatio; }
                }
                const z = ps.fit === 'contain' ? ps.zoom : Math.max(1, ps.zoom);
                slackX = (baseW * z) - rect.width;
                slackY = (baseH * z) - rect.height;
            } else {
                slackX = rect.width * 0.85;
                slackY = rect.height * 0.85;
            }

            dragging = true;
            moved = false;
            startX = e.clientX;
            startY = e.clientY;
            startPosX = ps.posX;
            startPosY = ps.posY;
            try { frameEl.setPointerCapture(e.pointerId); } catch (_) {}
            e.preventDefault();
        });

        frameEl.addEventListener('pointermove', e => {
            if (!dragging || !state.data) return;
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;
            if (!moved && Math.hypot(dx, dy) < 3) return;
            moved = true;
            frameEl.classList.add('is-dragging');

            let nextX = startPosX;
            let nextY = startPosY;
            if (Math.abs(slackX) >= 3) {
                nextX = Math.max(0, Math.min(100, startPosX + (-dx / slackX) * 100));
            }
            if (Math.abs(slackY) >= 3) {
                nextY = Math.max(0, Math.min(100, startPosY + (-dy / slackY) * 100));
            }
            const updated = updatePhotoTransform(activeSlot, { posX: nextX, posY: nextY });
            frameEl.dataset.dragHud = `가로 ${Math.round(updated.posX)}% · 세로 ${Math.round(updated.posY)}%`;
            state.activePhotoSlot = activeSlot;
            applyPhotoSlotToPreviewDom(activeSlot);
        });

        const finishDrag = (e) => {
            if (!dragging) return;
            dragging = false;
            frameEl.classList.remove('is-dragging');
            try { frameEl.releasePointerCapture(e.pointerId); } catch (_) {}
            if (!moved && options.onClickSlot) {
                options.onClickSlot(activeSlot);
            } else if (moved) {
                state.activePhotoSlot = activeSlot;
                renderPhotoGallery();
            }
        };

        frameEl.addEventListener('pointerup', finishDrag);
        frameEl.addEventListener('pointercancel', finishDrag);

        if (options.onDoubleClickSlot) {
            frameEl.addEventListener('dblclick', e => {
                if (e.target && e.target.closest && e.target.closest('[contenteditable="true"], .s2-tag')) return;
                const sId = getSlotIdFn();
                if (sId) options.onDoubleClickSlot(sId);
            });
        }
    }

    function syncPhotoModalVisuals() {
        if (!state.data || !state.photoModalOpen) return;
        const slotId = state.activePhotoSlot;
        const meta = getSlotMeta(slotId);
        const ps = getPhotoTransform(state.data, slotId);
        const url = getSlotImageUrl(state.data, slotId);

        const titleEl = document.getElementById('cn-modal-title-text');
        if (titleEl) titleEl.textContent = `${meta.label} — 교체 · 크기 · 위치 조절`;

        const frameEl = document.getElementById('cn-modal-frame');
        const imgEl = document.getElementById('cn-modal-img');
        const badgeEl = document.getElementById('cn-modal-stage-badge');
        if (frameEl) {
            const aspect = state.ratio === '1x1' ? meta.aspect11 : meta.aspect45;
            frameEl.style.aspectRatio = String(aspect);
            frameEl.style.maxWidth = meta.isCircle ? '300px' : (aspect < 1 ? '300px' : '100%');
            frameEl.classList.toggle('is-circle', Boolean(meta.isCircle));
            frameEl.style.background = slotId === 's6_bg' ? '#001B47' : ps.bg;
            const showAiBadge = Boolean(ps.aiBadge) && slotId !== 'agent' && slotId !== 's6_bg';
            let mAiEl = frameEl.querySelector('.cn-ai-staging-badge');
            if (showAiBadge) {
                if (!mAiEl) {
                    mAiEl = document.createElement('div');
                    mAiEl.className = 'cn-ai-staging-badge';
                    frameEl.appendChild(mAiEl);
                }
                mAiEl.textContent = `※ ${ps.aiBadgeText || AI_BADGE_DEFAULT_TEXT}`;
            } else if (mAiEl) {
                mAiEl.remove();
            }
        }
        if (imgEl) {
            if (imgEl.getAttribute('src') !== url) imgEl.setAttribute('src', url);
            imgEl.setAttribute('style', buildPhotoImgStyle(ps));
        }
        if (badgeEl) {
            const fitLabel = ps.fit === 'contain' ? '전체보기' : '꽉채우기';
            badgeEl.textContent = `${fitLabel} · 크기 ${Math.round(ps.zoom * 100)}% · 가로 ${Math.round(ps.posX)}% · 세로 ${Math.round(ps.posY)}%`;
        }

        const coverBtn = document.getElementById('cn-modal-fit-cover');
        const containBtn = document.getElementById('cn-modal-fit-contain');
        if (coverBtn) coverBtn.classList.toggle('is-active', ps.fit === 'cover');
        if (containBtn) containBtn.classList.toggle('is-active', ps.fit === 'contain');

        const zoomEl = document.getElementById('cn-modal-zoom');
        const zoomVal = document.getElementById('cn-modal-zoom-val');
        const pct = Math.round(ps.zoom * 100);
        if (zoomEl) zoomEl.value = String(pct);
        if (zoomVal) zoomVal.textContent = `${pct}%`;

        const posyEl = document.getElementById('cn-modal-posy');
        const posyVal = document.getElementById('cn-modal-posy-val');
        if (posyEl) posyEl.value = String(Math.round(ps.posY));
        if (posyVal) posyVal.textContent = `${Math.round(ps.posY)}%`;

        const posxEl = document.getElementById('cn-modal-posx');
        const posxVal = document.getElementById('cn-modal-posx-val');
        if (posxEl) posxEl.value = String(Math.round(ps.posX));
        if (posxVal) posxVal.textContent = `${Math.round(ps.posX)}%`;

        document.querySelectorAll('#cn-modal-bg-swatches .photo-bg-swatch').forEach(sw => {
            sw.classList.toggle('is-active', sw.dataset.bg === ps.bg);
        });

        const modalAiBox = document.getElementById('cn-modal-ai-badge-box');
        const modalAiChk = document.getElementById('cn-modal-ai-badge');
        const modalAiSel = document.getElementById('cn-modal-ai-badge-text');
        const allowAi = slotId !== 'agent' && slotId !== 's6_bg';
        if (modalAiBox) modalAiBox.style.display = allowAi ? '' : 'none';
        if (modalAiChk) modalAiChk.checked = Boolean(ps.aiBadge);
        if (modalAiSel) {
            modalAiSel.value = ps.aiBadgeText || AI_BADGE_DEFAULT_TEXT;
            modalAiSel.disabled = !ps.aiBadge;
        }
    }

    function renderPhotoModalGallery() {
        const gal = document.getElementById('cn-modal-gallery');
        if (!gal || !state.data) return;
        const curUrl = getSlotImageUrl(state.data, state.activePhotoSlot);
        gal.innerHTML = (state.data.gallery || []).map(im => `
            <button type="button" class="cn-thumb-btn${im.url === curUrl ? ' is-active' : ''}" data-url="${esc(im.url)}" title="${esc(im.tag)}">
                <img src="${esc(im.url)}" alt="${esc(im.tag)}" loading="lazy" />
                <span>${esc(im.tag)}</span>
            </button>`).join('');
        gal.querySelectorAll('.cn-thumb-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                replaceSlotPhotoUrl(state.activePhotoSlot, btn.dataset.url, true);
                showToast('📷 사진이 교체되었습니다. 끌어서 위치를 맞춰보세요!');
            });
        });
    }

    function openPhotoModal(slotId, slideIndex = null) {
        if (!state.data) return;
        const targetMeta = getSlotMeta(slotId || state.activePhotoSlot);
        state.activePhotoSlot = targetMeta.id;
        state.photoModalSlideIndex = slideIndex != null ? slideIndex : targetMeta.slideIndex;
        state.photoModalOpen = true;

        const tabsEl = document.getElementById('cn-modal-slot-tabs');
        if (tabsEl) {
            const slideSlots = SLIDE_PHOTO_SLOTS[state.photoModalSlideIndex] || PHOTO_SLOTS.map(s => s.id);
            const showSlots = slideSlots.length > 1 ? slideSlots : PHOTO_SLOTS.map(s => s.id);
            tabsEl.innerHTML = showSlots.map(id => {
                const m = getSlotMeta(id);
                return `<button type="button" class="cn-modal-slot-btn${id === state.activePhotoSlot ? ' is-active' : ''}" data-modal-slot="${esc(id)}">${esc(slideSlots.length > 1 ? m.short : m.label)}</button>`;
            }).join('');
            tabsEl.querySelectorAll('[data-modal-slot]').forEach(btn => {
                btn.addEventListener('click', () => {
                    state.activePhotoSlot = btn.dataset.modalSlot;
                    tabsEl.querySelectorAll('[data-modal-slot]').forEach(b => b.classList.toggle('is-active', b === btn));
                    syncPhotoModalVisuals();
                    renderPhotoModalGallery();
                    renderPhotoGallery();
                });
            });
        }

        const modal = document.getElementById('cn-photo-modal');
        if (modal) modal.classList.remove('is-hidden');
        syncPhotoModalVisuals();
        renderPhotoModalGallery();
        renderPhotoGallery();
    }

    function closePhotoModal() {
        state.photoModalOpen = false;
        const modal = document.getElementById('cn-photo-modal');
        if (modal) modal.classList.add('is-hidden');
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
        syncSidebarPhotoControls();

        const gal = document.getElementById('cn-photo-gallery');
        if (!gal || !state.data) return;
        const curUrl = getSlotImageUrl(state.data, state.activePhotoSlot);
        gal.innerHTML = (state.data.gallery || []).map(im => `
            <button type="button" class="cn-thumb-btn${im.url === curUrl ? ' is-active' : ''}" data-url="${esc(im.url)}" title="${esc(im.tag)}">
                <img src="${esc(im.url)}" alt="${esc(im.tag)}" loading="lazy" />
                <span>${esc(im.tag)}</span>
            </button>`).join('');
        gal.querySelectorAll('.cn-thumb-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                replaceSlotPhotoUrl(state.activePhotoSlot, btn.dataset.url, true);
                showToast('📷 사진이 교체되었습니다.');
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

        grid.innerHTML = SLIDE_META.map((meta, idx) => {
            const slideSlots = SLIDE_PHOTO_SLOTS[idx] || [];
            const photoBtnHtml = slideSlots.length
                ? `<button type="button" class="cn-mini-photo" data-open-photo-slide="${idx}" title="이 카드의 사진 교체 · 크기 축소 · 끌어서 위치 변경">사진 교체·위치</button>`
                : '';
            return `
            <div class="cn-card-shell${idx === state.activeEditSlide ? ' is-focus' : ''}" data-ratio="${ratio}" data-slide-idx="${idx}">
                <div class="cn-card-bar">
                    <div class="cn-card-top">
                        <span class="cn-card-name">${esc(meta.label)} <small>${w}×${h}</small></span>
                        <button type="button" class="cn-mini-zoom" data-zoom-idx="${idx}" title="이 페이지만 크게 보면서 수정">🔍 크게 보기</button>
                    </div>
                    <div class="cn-card-btns">
                        ${photoBtnHtml}
                        <button type="button" class="cn-mini-edit" data-jump-ed="${idx}">글자 수정</button>
                        <button type="button" class="cn-mini-dl" data-idx="${idx}">PNG 저장</button>
                    </div>
                </div>
                <div class="cn-viewport" data-w="${w}" data-h="${h}">
                    <div class="cn-scale-wrap">
                        ${buildSlideElementHtml(state.data, ratio, idx)}
                    </div>
                </div>
            </div>`;
        }).join('');

        grid.querySelectorAll('.cn-mini-dl').forEach(btn => {
            btn.addEventListener('click', () => exportSinglePng(Number(btn.dataset.idx)));
        });
        grid.querySelectorAll('[data-zoom-idx]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.activeEditSlide = Number(btn.dataset.zoomIdx);
                state.previewMode = 'single';
                try { localStorage.setItem('cn_preview_mode_v1', 'single'); } catch (_) {}
                renderSlideEditorForm();
                applyPreviewViewMode();
                const bar = document.getElementById('cn-view-bar');
                if (bar) bar.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });
        grid.querySelectorAll('[data-open-photo-slide]').forEach(btn => {
            btn.addEventListener('click', () => {
                const sIdx = Number(btn.dataset.openPhotoSlide);
                const firstSlot = (SLIDE_PHOTO_SLOTS[sIdx] || ['cover'])[0];
                openPhotoModal(firstSlot, sIdx);
            });
        });
        grid.querySelectorAll('[data-jump-ed]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.activeEditSlide = Number(btn.dataset.jumpEd);
                renderSlideEditorForm();
                applyPreviewViewMode();
                const panel = document.getElementById('cn-editor-panel');
                if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });

        // 카드 위 모든 사진 프레임에 직접 끌어서 위치 이동 + 더블클릭 편집 연결!
        grid.querySelectorAll('.cn-photo-frame[data-photo-slot]').forEach(frame => {
            const slotId = frame.dataset.photoSlot;
            attachPhotoDragBehavior(frame, () => slotId, {
                onClickSlot: (sId) => {
                    state.activePhotoSlot = sId;
                    renderPhotoGallery();
                },
                onDoubleClickSlot: (sId) => {
                    const meta = getSlotMeta(sId);
                    openPhotoModal(sId, meta.slideIndex);
                }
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

        applyPreviewViewMode();
    }

    // ================= 미리보기 보기 방식: 8장 한눈에 / 한 장씩 크게 =================
    function getPreviewMode() {
        if (!state.previewMode) {
            let saved = '';
            try { saved = localStorage.getItem('cn_preview_mode_v1') || ''; } catch (_) {}
            state.previewMode = saved === 'single' ? 'single' : 'grid';
        }
        return state.previewMode;
    }

    function setPreviewMode(mode) {
        state.previewMode = mode === 'single' ? 'single' : 'grid';
        try { localStorage.setItem('cn_preview_mode_v1', state.previewMode); } catch (_) {}
        applyPreviewViewMode();
    }

    function gotoPreviewSlide(idx) {
        const total = SLIDE_META.length;
        state.activeEditSlide = ((Number(idx) % total) + total) % total;
        renderSlideEditorForm();
        applyPreviewViewMode();
    }

    function initPreviewViewBar() {
        const bar = document.getElementById('cn-view-bar');
        if (!bar || bar.dataset.bound === '1') return;
        bar.dataset.bound = '1';
        bar.addEventListener('click', (e) => {
            const modeBtn = e.target.closest('[data-view-mode]');
            if (modeBtn) { setPreviewMode(modeBtn.dataset.viewMode); return; }
            const pageBtn = e.target.closest('[data-view-page]');
            if (pageBtn) { gotoPreviewSlide(Number(pageBtn.dataset.viewPage)); return; }
            const navBtn = e.target.closest('[data-view-nav]');
            if (navBtn) gotoPreviewSlide(state.activeEditSlide + Number(navBtn.dataset.viewNav));
        });
        document.addEventListener('keydown', (e) => {
            if (getPreviewMode() !== 'single' || state.photoModalOpen) return;
            const t = e.target;
            if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
            if (e.key === 'ArrowLeft') { e.preventDefault(); gotoPreviewSlide(state.activeEditSlide - 1); }
            else if (e.key === 'ArrowRight') { e.preventDefault(); gotoPreviewSlide(state.activeEditSlide + 1); }
        });
    }

    function applyPreviewViewMode() {
        const grid = document.getElementById('cn-preview-grid');
        const bar = document.getElementById('cn-view-bar');
        if (!grid) return;
        initPreviewViewBar();
        const mode = getPreviewMode();
        const single = mode === 'single';
        const cur = state.activeEditSlide || 0;
        grid.classList.toggle('is-single', single);
        grid.querySelectorAll('.cn-card-shell').forEach(card => {
            card.classList.toggle('is-focus', Number(card.dataset.slideIdx) === cur);
        });
        if (bar) {
            bar.querySelectorAll('[data-view-mode]').forEach(b => {
                const on = b.dataset.viewMode === mode;
                b.classList.toggle('is-active', on);
                b.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
            bar.classList.toggle('is-single', single);
            const pages = bar.querySelector('#cn-view-pages');
            if (pages) {
                pages.innerHTML = SLIDE_META.map((m, i) =>
                    `<button type="button" class="cn-view-page${i === cur ? ' is-active' : ''}" data-view-page="${i}" title="${esc(m.label)}">${i + 1}p</button>`
                ).join('');
                const act = pages.querySelector('.cn-view-page.is-active');
                if (act && pages.scrollWidth > pages.clientWidth) {
                    const rel = act.getBoundingClientRect().left - pages.getBoundingClientRect().left + pages.scrollLeft;
                    pages.scrollLeft = Math.max(0, rel - (pages.clientWidth - act.offsetWidth) / 2);
                }
            }
            const label = bar.querySelector('#cn-view-current');
            if (label && SLIDE_META[cur]) label.textContent = `${SLIDE_META[cur].label} (${cur + 1} / ${SLIDE_META.length})`;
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

    // ================= DESIGN THEME SWITCHER (8종 테마) =================
    function renderThemeSwitcher() {
        const gridEl = document.getElementById('cn-theme-grid');
        const descEl = document.getElementById('cn-theme-desc');
        const activeId = normalizeThemeId(state.theme);
        const activeMeta = CN_THEMES.find(t => t.id === activeId) || CN_THEMES[0];
        if (descEl) descEl.textContent = activeMeta.desc;
        if (!gridEl) return;

        if (gridEl.dataset.rendered !== '1') {
            gridEl.innerHTML = CN_THEMES.map(th => {
                const dots = (th.swatches || []).map(c => `<span class="cn-theme-dot" style="background:${esc(c)};"></span>`).join('');
                return `
                <button type="button" class="cn-theme-btn${th.id === activeId ? ' is-active' : ''}" data-theme-id="${esc(th.id)}" role="radio" aria-checked="${th.id === activeId ? 'true' : 'false'}" title="${esc(th.desc)}">
                    <span class="cn-theme-swatches" aria-hidden="true">${dots}</span>
                    <span class="cn-theme-label">${esc(th.label)}</span>
                </button>`;
            }).join('');
            gridEl.dataset.rendered = '1';
            gridEl.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-theme-id]');
                if (!btn) return;
                setDesignTheme(btn.dataset.themeId);
            });
            return;
        }

        gridEl.querySelectorAll('[data-theme-id]').forEach(btn => {
            const on = btn.dataset.themeId === activeId;
            btn.classList.toggle('is-active', on);
            btn.setAttribute('aria-checked', on ? 'true' : 'false');
        });
    }

    function setDesignTheme(themeId, silent = false) {
        const nextId = normalizeThemeId(themeId);
        state.theme = nextId;
        if (state.data) {
            state.data.theme = nextId;
            state.dirty = true;
        }
        try { localStorage.setItem(THEME_LOCAL_KEY, nextId); } catch (_) {}
        renderThemeSwitcher();
        renderPreviewGrid();
        if (!silent) {
            const meta = CN_THEMES.find(t => t.id === nextId);
            if (meta) showToast(`🎨 ${meta.label} 테마가 1p~8p 전체에 적용되었습니다.`);
        }
    }

    function refreshAllViews() {
        if (!state.data) return;
        const titleEl = document.getElementById('cn-active-title');
        if (titleEl) titleEl.textContent = `[매물번호 ${state.data.listingNo}] ${state.data.title}`;
        renderThemeSwitcher();
        renderLibraryList();
        renderComplianceBanner();
        renderSlideEditorForm();
        renderPhotoGallery();
        syncCaptionBoxes();
        renderPreviewGrid();
        if (state.photoModalOpen) {
            syncPhotoModalVisuals();
            renderPhotoModalGallery();
        }
    }

    // ================= PNG / ZIP EXPORT ENGINE =================
    async function urlToDataUri(url) {
        if (!url || url.startsWith('data:')) return { dataUrl: url, inlined: true };
        if (state.dataUriCache.has(url)) return { dataUrl: state.dataUriCache.get(url), inlined: true };
        const fetchAsDataUrl = async (targetUrl) => {
            const resp = await fetch(targetUrl, { mode: 'cors', credentials: 'omit' });
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const blob = await resp.blob();
            return await new Promise((resolve, reject) => {
                const fr = new FileReader();
                fr.onload = () => resolve(fr.result);
                fr.onerror = reject;
                fr.readAsDataURL(blob);
            });
        };
        const candidates = [url];
        const mirror = cnToMirrorUrl(url);
        if (mirror && mirror !== url) candidates.push(mirror);
        if (/^https?:\/\//i.test(url)) {
            candidates.push(`/api/briefing?action=img_proxy&url=${encodeURIComponent(url)}`);
        }
        let lastErr = null;
        for (const cand of candidates) {
            try {
                const dataUrl = await fetchAsDataUrl(cand);
                state.dataUriCache.set(url, dataUrl);
                return { dataUrl, inlined: true };
            } catch (err) {
                lastErr = err;
            }
        }
        console.warn('[cardnews] image dataURI fallback (CORS/network):', url, lastErr);
        return { dataUrl: url, inlined: false };
    }

    async function inlineImagesInNode(rootEl) {
        const imgs = Array.from(rootEl.querySelectorAll('img'));
        let corsFailed = 0;
        await Promise.all(imgs.map(async img => {
            const src = img.getAttribute('src');
            if (!src || src.startsWith('data:')) return;
            const res = await urlToDataUri(src);
            if (!res.inlined) corsFailed += 1;
            img.setAttribute('src', res.dataUrl);
            if (!img.complete) {
                await new Promise(resWait => { img.onload = resWait; img.onerror = resWait; });
            }
        }));
        return { corsFailed };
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

        const { corsFailed } = await inlineImagesInNode(slideEl);
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        const fontEmbedCSS = await getCachedFontEmbedCss(slideEl);

        const computedBg = (window.getComputedStyle(slideEl).backgroundColor || '').trim();
        const exportBg = (computedBg && computedBg !== 'rgba(0, 0, 0, 0)' && computedBg !== 'transparent') ? computedBg : '#FFFFFF';

        let dataUrl = '';
        try {
            dataUrl = await window.htmlToImage.toPng(slideEl, {
                width: w,
                height: h,
                pixelRatio: 1,
                cacheBust: false,
                backgroundColor: exportBg,
                fontEmbedCSS
            });
        } catch (renderErr) {
            stage.innerHTML = '';
            const hint = corsFailed > 0
                ? '외부 링크 사진의 보안(CORS) 정책으로 PNG 변환이 차단되었습니다. [사진 교체·위치]에서 내 PC 사진 파일로 직접 업로드해 주세요.'
                : ((renderErr && renderErr.message) || '이미지 렌더링 중 오류가 발생했습니다.');
            throw new Error(hint);
        }

        stage.innerHTML = '';
        const resp = await fetch(dataUrl);
        const blob = await resp.blob();
        if (corsFailed > 0) {
            blob._corsWarning = true;
        }
        return blob;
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
            showToast(blob._corsWarning
                ? `⚠️ ${fname} 저장됨 (일부 외부 사진 CORS 제한 가능성 — 결과 이미지를 확인해 주세요)`
                : `✅ ${fname} 다운로드 완료`);
        } catch (err) {
            console.error(err);
            showToast(`⚠️ PNG 생성 오류: ${err && err.message ? err.message : '알 수 없는 오류'}`);
        } finally {
            state.isExporting = false;
            setProgress(false);
        }
    }

    async function exportZip(ratios) {
        if (!state.data || state.isExporting) return;
        const audit = getCardNewsComplianceAudit(state.data);
        if (!audit.ok) {
            const msg = `⚠️ 공인중개사법 표시·광고 18종 점검 경고 (${audit.passedCount}/${audit.totalCount}종):\n- ${audit.warnings.join('\n- ')}\n\n상단 [🔧 원문 18종 · 5요소 자동 보완] 버튼으로 먼저 보완하시는 것을 권장합니다.\n그래도 지금 ZIP으로 저장할까요?`;
            if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm(msg)) {
                return { ok: false, cancelled: true };
            }
        }
        state.isExporting = true;
        try {
            const zip = new window.JSZip();
            const no = state.data.listingNo;
            const total = ratios.length * 8;
            let done = 0;
            let hadCorsWarning = false;

            for (const ratio of ratios) {
                const folderName = ratio === '4x5' ? `매물${no}_인스타_4x5` : `매물${no}_블로그_1x1`;
                const folder = zip.folder(folderName);
                for (let i = 0; i < 8; i++) {
                    done += 1;
                    const label = ratio === '4x5' ? '인스타 4:5' : '블로그 1:1';
                    setProgress(true, `[${done}/${total}] ${label} ${SLIDE_META[i].label} PNG 생성 중...`, Math.round((done / total) * 92));
                    const blob = await renderSlideToBlob(state.data, ratio, i);
                    if (blob._corsWarning) hadCorsWarning = true;
                    folder.file(`${SLIDE_META[i].key}.png`, blob);
                }
            }

            zip.file(`매물${no}_SNS캡션_블로그제목.txt`, `=== 네이버 블로그 추천 제목 ===\n${buildBlogTitle(state.data)}\n\n=== 인스타그램 캡션 ===\n${buildCaptionText(state.data)}\n`);
            setProgress(true, 'ZIP 파일 압축 중...', 96);
            const zipBlob = await zip.generateAsync({ type: 'blob' });
            const suffix = ratios.length === 2 ? '전체16장_4x5_1x1' : (ratios[0] === '4x5' ? '인스타_4x5_8장' : '블로그_1x1_8장');
            const fname = `최가네부동산_매물${no}_카드뉴스_${suffix}.zip`;
            triggerDownload(zipBlob, fname);
            showToast(hadCorsWarning
                ? `⚠️ ${fname} 저장 완료 (외부 링크 사진 일부가 CORS 제한될 수 있으니 확인해 주세요)`
                : `✅ ${fname} 다운로드 완료!`);
            return { ok: true, filename: fname, size: zipBlob.size };
        } catch (err) {
            console.error(err);
            showToast(`⚠️ ZIP 생성 오류: ${err && err.message ? err.message : '알 수 없는 오류'}`);
            return { ok: false, error: err && err.message ? err.message : String(err) };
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
                if (state.photoModalOpen) syncPhotoModalVisuals();
            });
        });

        // 동일 건물 보조사진 토글 (직접 업로드한 내 사진은 유지!)
        const bldgToggle = document.getElementById('cn-toggle-building-photos');
        if (bldgToggle) {
            bldgToggle.addEventListener('change', () => {
                state.includeBuildingPhotos = bldgToggle.checked;
                if (state.currentPost) {
                    const customUploads = (state.data.gallery || []).filter(g => g.isCustom);
                    const fresh = parseListingData(state.posts, state.currentPost, state.includeBuildingPhotos);
                    state.data.images = fresh.images;
                    state.data.gallery = [...customUploads, ...fresh.gallery];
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

        // 사진 슬롯 전환 + 사이드바 사진 크기·위치·배경·업로드 컨트롤
        const slotSel = document.getElementById('cn-photo-slot-select');
        if (slotSel) {
            slotSel.addEventListener('change', () => {
                state.activePhotoSlot = slotSel.value;
                renderPhotoGallery();
            });
        }

        const fileInput = document.getElementById('cn-photo-file-input');
        const triggerUpload = () => {
            if (!fileInput) return;
            fileInput.value = '';
            fileInput.click();
        };
        const sideUploadBtn = document.getElementById('cn-upload-photo-btn');
        const modalUploadBtn = document.getElementById('cn-modal-upload-btn');
        if (sideUploadBtn) sideUploadBtn.addEventListener('click', triggerUpload);
        if (modalUploadBtn) modalUploadBtn.addEventListener('click', triggerUpload);
        if (fileInput) {
            fileInput.addEventListener('change', () => {
                if (fileInput.files && fileInput.files.length) {
                    handlePhotoFileUpload(fileInput.files);
                }
            });
        }

        const openModalBtn = document.getElementById('cn-open-photo-modal-btn');
        if (openModalBtn) {
            openModalBtn.addEventListener('click', () => openPhotoModal(state.activePhotoSlot));
        }

        // 사이드바 맞춤 모드 / 크기 / 위치 / 프리셋 / 배경색
        const sideCover = document.getElementById('cn-side-fit-cover');
        const sideContain = document.getElementById('cn-side-fit-contain');
        if (sideCover) sideCover.addEventListener('click', () => {
            updatePhotoTransform(state.activePhotoSlot, { fit: 'cover', zoom: 1 });
            applyPhotoSlotToPreviewDom(state.activePhotoSlot);
            showToast('📐 프레임 꽉 채우기 모드로 변경했습니다.');
        });
        if (sideContain) sideContain.addEventListener('click', () => {
            updatePhotoTransform(state.activePhotoSlot, { fit: 'contain', zoom: 1, posX: 50, posY: 50 });
            applyPhotoSlotToPreviewDom(state.activePhotoSlot);
            showToast('🖼️ 사진 전체가 안 잘리고 다 나오게 맞췄습니다.');
        });
        const sideZoom = document.getElementById('cn-side-zoom');
        if (sideZoom) sideZoom.addEventListener('input', () => handleZoomSliderChange(state.activePhotoSlot, sideZoom.value));
        const sideZoomOut = document.getElementById('cn-side-zoom-out');
        const sideZoomIn = document.getElementById('cn-side-zoom-in');
        if (sideZoomOut) sideZoomOut.addEventListener('click', () => handleZoomStep(state.activePhotoSlot, -10));
        if (sideZoomIn) sideZoomIn.addEventListener('click', () => handleZoomStep(state.activePhotoSlot, 10));

        const sidePosY = document.getElementById('cn-side-posy');
        const sidePosX = document.getElementById('cn-side-posx');
        if (sidePosY) sidePosY.addEventListener('input', () => {
            updatePhotoTransform(state.activePhotoSlot, { posY: Number(sidePosY.value) });
            applyPhotoSlotToPreviewDom(state.activePhotoSlot);
        });
        if (sidePosX) sidePosX.addEventListener('input', () => {
            updatePhotoTransform(state.activePhotoSlot, { posX: Number(sidePosX.value) });
            applyPhotoSlotToPreviewDom(state.activePhotoSlot);
        });
        document.querySelectorAll('[data-side-preset]').forEach(btn => {
            btn.addEventListener('click', () => applyPhotoPreset(state.activePhotoSlot, btn.dataset.sidePreset));
        });
        document.querySelectorAll('#cn-side-bg-swatches .photo-bg-swatch').forEach(sw => {
            sw.addEventListener('click', () => {
                updatePhotoTransform(state.activePhotoSlot, { bg: sw.dataset.bg });
                applyPhotoSlotToPreviewDom(state.activePhotoSlot);
            });
        });

        // 인터랙티브 사진 편집 모달 컨트롤 & 드래그/휠 바인딩
        const modalBackdrop = document.getElementById('cn-photo-modal');
        const modalCloseBtn = document.getElementById('cn-modal-close-btn');
        const modalDoneBtn = document.getElementById('cn-modal-done-btn');
        if (modalCloseBtn) modalCloseBtn.addEventListener('click', closePhotoModal);
        if (modalDoneBtn) modalDoneBtn.addEventListener('click', closePhotoModal);
        if (modalBackdrop) {
            modalBackdrop.addEventListener('click', e => {
                if (e.target === modalBackdrop) closePhotoModal();
            });
        }
        window.addEventListener('keydown', e => {
            if (e.key === 'Escape' && state.photoModalOpen) closePhotoModal();
        });

        const modalFrame = document.getElementById('cn-modal-frame');
        if (modalFrame) {
            attachPhotoDragBehavior(modalFrame, () => state.activePhotoSlot);
            modalFrame.addEventListener('wheel', e => {
                if (!state.data || !state.photoModalOpen) return;
                e.preventDefault();
                handleZoomStep(state.activePhotoSlot, e.deltaY < 0 ? 8 : -8);
            }, { passive: false });
        }

        const modalCover = document.getElementById('cn-modal-fit-cover');
        const modalContain = document.getElementById('cn-modal-fit-contain');
        if (modalCover) modalCover.addEventListener('click', () => {
            updatePhotoTransform(state.activePhotoSlot, { fit: 'cover', zoom: 1 });
            applyPhotoSlotToPreviewDom(state.activePhotoSlot);
        });
        if (modalContain) modalContain.addEventListener('click', () => {
            updatePhotoTransform(state.activePhotoSlot, { fit: 'contain', zoom: 1, posX: 50, posY: 50 });
            applyPhotoSlotToPreviewDom(state.activePhotoSlot);
        });
        const modalZoom = document.getElementById('cn-modal-zoom');
        if (modalZoom) modalZoom.addEventListener('input', () => handleZoomSliderChange(state.activePhotoSlot, modalZoom.value));
        const modalZoomOut = document.getElementById('cn-modal-zoom-out');
        const modalZoomIn = document.getElementById('cn-modal-zoom-in');
        if (modalZoomOut) modalZoomOut.addEventListener('click', () => handleZoomStep(state.activePhotoSlot, -10));
        if (modalZoomIn) modalZoomIn.addEventListener('click', () => handleZoomStep(state.activePhotoSlot, 10));

        const modalPosY = document.getElementById('cn-modal-posy');
        const modalPosX = document.getElementById('cn-modal-posx');
        if (modalPosY) modalPosY.addEventListener('input', () => {
            updatePhotoTransform(state.activePhotoSlot, { posY: Number(modalPosY.value) });
            applyPhotoSlotToPreviewDom(state.activePhotoSlot);
        });
        if (modalPosX) modalPosX.addEventListener('input', () => {
            updatePhotoTransform(state.activePhotoSlot, { posX: Number(modalPosX.value) });
            applyPhotoSlotToPreviewDom(state.activePhotoSlot);
        });
        document.querySelectorAll('[data-modal-preset]').forEach(btn => {
            btn.addEventListener('click', () => applyPhotoPreset(state.activePhotoSlot, btn.dataset.modalPreset));
        });
        document.querySelectorAll('#cn-modal-bg-swatches .photo-bg-swatch').forEach(sw => {
            sw.addEventListener('click', () => {
                updatePhotoTransform(state.activePhotoSlot, { bg: sw.dataset.bg });
                applyPhotoSlotToPreviewDom(state.activePhotoSlot);
            });
        });

        // AI 가상 연출 안전 배지 토글 (사이드바 & 모달 양방향 동기화) + 나노바나나3 도우미 연결
        const bindAiBadgePair = (chkId, selId) => {
            const chk = document.getElementById(chkId);
            const sel = document.getElementById(selId);
            if (chk) {
                chk.addEventListener('change', () => {
                    updatePhotoTransform(state.activePhotoSlot, {
                        aiBadge: chk.checked,
                        aiBadgeText: (sel && sel.value) || AI_BADGE_DEFAULT_TEXT
                    });
                    applyPhotoSlotToPreviewDom(state.activePhotoSlot);
                    showToast(chk.checked ? '🛡️ AI 가상 연출 안전 배지를 켰습니다. (PNG 저장본 자동 반영)' : 'AI 가상 연출 배지를 껐습니다.');
                });
            }
            if (sel) {
                sel.addEventListener('change', () => {
                    updatePhotoTransform(state.activePhotoSlot, { aiBadgeText: sel.value });
                    applyPhotoSlotToPreviewDom(state.activePhotoSlot);
                });
            }
        };
        bindAiBadgePair('cn-side-ai-badge', 'cn-side-ai-badge-text');
        bindAiBadgePair('cn-modal-ai-badge', 'cn-modal-ai-badge-text');

        const openNbFromCardNews = () => {
            if (typeof window.openNanoBananaHelper !== 'function') {
                showToast('나노바나나3 도우미 모듈을 불러오는 중입니다.');
                return;
            }
            const d = state.data || {};
            const meta = d.meta || {};
            const activeUrl = getSlotImageUrl(d, state.activePhotoSlot);
            const galleryUrls = (Array.isArray(d.gallery) ? d.gallery : []).map(g => g && g.url).filter(Boolean);
            const merged = activeUrl ? [activeUrl, ...galleryUrls.filter(u => u !== activeUrl)] : galleryUrls;
            window.openNanoBananaHelper({
                source: 'cardnews',
                propNo: meta.propNo || '',
                title: [d.s1 && d.s1.line1, d.s1 && d.s1.line2Accent, d.s1 && d.s1.line2Main].filter(Boolean).join(' ') || meta.title || '',
                location: meta.location || meta.shortLoc || '대구광역시',
                area: meta.areaSummary || '',
                thumbTitle: [d.s1 && d.s1.line1, d.s1 && d.s1.line2Main].filter(Boolean).join(' '),
                photos: merged,
                selectedPhotoIdx: 0
            });
        };
        const sideNbBtn = document.getElementById('cn-open-nano-banana-btn');
        const modalNbBtn = document.getElementById('cn-modal-nano-banana-btn');
        if (sideNbBtn) sideNbBtn.addEventListener('click', openNbFromCardNews);
        if (modalNbBtn) modalNbBtn.addEventListener('click', openNbFromCardNews);

        const openPeFromCardNews = () => {
            if (typeof window.openPhotoEnhancer !== 'function') {
                showToast('0원 사진 보정기 모듈을 불러오는 중입니다.');
                return;
            }
            const d = state.data || {};
            const meta = d.meta || {};
            const targetSlot = state.activePhotoSlot;
            const activeUrl = getSlotImageUrl(d, targetSlot);
            const galleryUrls = (Array.isArray(d.gallery) ? d.gallery : []).map(g => g && g.url).filter(Boolean);
            const merged = activeUrl ? [activeUrl, ...galleryUrls.filter(u => u !== activeUrl)] : galleryUrls;
            window.openPhotoEnhancer({
                source: 'cardnews',
                propNo: d.listingNo || meta.propNo || '',
                title: [d.s1 && d.s1.line1, d.s1 && d.s1.line2Accent, d.s1 && d.s1.line2Main].filter(Boolean).join(' ') || d.title || '',
                photos: merged,
                selectedPhotoIdx: 0,
                applyLabel: '이 카드에 바로 적용',
                onApply: async (out) => {
                    let finalUrl = out.dataUrl;
                    if (out.file && typeof window.uploadImageFile === 'function') {
                        try {
                            const uploaded = await window.uploadImageFile(out.file);
                            if (uploaded && /^https?:\/\//i.test(uploaded)) finalUrl = uploaded;
                        } catch (_) {}
                    }
                    if (state.data && Array.isArray(state.data.gallery)) {
                        state.data.gallery.unshift({ url: finalUrl, tag: '✨ 0원 자동보정' });
                    }
                    replaceSlotPhotoUrl(targetSlot, finalUrl, false);
                    showToast('✨ 0원 자동 보정 사진을 현재 카드에 적용했습니다!');
                }
            });
        };
        const sidePeBtn = document.getElementById('cn-open-photo-enhancer-btn');
        const modalPeBtn = document.getElementById('cn-modal-photo-enhancer-btn');
        if (sidePeBtn) sidePeBtn.addEventListener('click', openPeFromCardNews);
        if (modalPeBtn) modalPeBtn.addEventListener('click', openPeFromCardNews);

        const urlInput = document.getElementById('cn-modal-url-input');
        const urlApplyBtn = document.getElementById('cn-modal-url-apply');
        const applyExternalUrl = () => {
            if (!state.data || !urlInput) return;
            const raw = (urlInput.value || '').trim();
            if (!raw || !/^https?:\/\/|^data:image\//i.test(raw)) {
                showToast('올바른 이미지 주소(https://...)를 입력해 주세요.');
                return;
            }
            if (!Array.isArray(state.data.gallery)) state.data.gallery = [];
            if (!state.data.gallery.some(g => g.url === raw)) {
                state.data.gallery.unshift({ url: raw, tag: '직접 입력 사진', fname: 'external.jpg', isCustom: true });
            }
            replaceSlotPhotoUrl(state.activePhotoSlot, raw, true);
            urlInput.value = '';
            showToast('📷 입력한 주소의 사진으로 교체했습니다!');
        };
        if (urlApplyBtn) urlApplyBtn.addEventListener('click', applyExternalUrl);
        if (urlInput) {
            urlInput.addEventListener('keydown', e => {
                if (e.key === 'Enter') { e.preventDefault(); applyExternalUrl(); }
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
                if (window.ChoiCopyWriter && typeof window.ChoiCopyWriter.stripAiTone === 'function') {
                    capEl.value = window.ChoiCopyWriter.stripAiTone(capEl.value);
                } else if (typeof window.humanizeBrokerText === 'function') {
                    capEl.value = window.humanizeBrokerText(capEl.value);
                }
                showToast('🧹 캡션에서 AI 말투와 과장 표현을 정리했습니다.');
            });
        }

        // 작가급 글쓰기 톤 전환 · 0원 다시 쓰기 · AI 정교 다듬기
        const writerTonesBox = document.getElementById('cn-writer-tones');
        if (writerTonesBox) {
            writerTonesBox.querySelectorAll('[data-writer-tone]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const nextStyle = btn.dataset.writerTone || 'column';
                    applyEditorialRewrite(nextStyle, true);
                });
            });
        }
        const rewriteBtn = document.getElementById('cn-rewrite-editorial-btn');
        if (rewriteBtn) {
            rewriteBtn.addEventListener('click', () => applyEditorialRewrite(state.writerStyle, true));
        }
        const aiPolishBtn = document.getElementById('cn-ai-polish-btn');
        if (aiPolishBtn) {
            aiPolishBtn.addEventListener('click', () => runAiEditorialPolish());
        }

        const safeCopyCardText = async (text, okMsg) => {
            const str = String(text || '');
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    await navigator.clipboard.writeText(str);
                } else {
                    throw new Error('no clipboard api');
                }
                showToast(okMsg);
            } catch (_) {
                try {
                    const ta = document.createElement('textarea');
                    ta.value = str;
                    ta.style.position = 'fixed';
                    ta.style.opacity = '0';
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand('copy');
                    document.body.removeChild(ta);
                    showToast(okMsg);
                } catch (e2) {
                    showToast('복사에 실패했습니다. 텍스트를 직접 선택해 복사해 주세요.');
                }
            }
        };
        const copyCapBtn = document.getElementById('cn-copy-caption');
        if (copyCapBtn) {
            copyCapBtn.addEventListener('click', () => {
                safeCopyCardText(document.getElementById('cn-caption-text').value, '✅ 인스타그램 캡션을 복사했습니다.');
            });
        }
        const copyBlogBtn = document.getElementById('cn-copy-blog-title');
        if (copyBlogBtn) {
            copyBlogBtn.addEventListener('click', () => {
                safeCopyCardText(document.getElementById('cn-blog-title').value, '✅ 네이버 블로그 추천 제목을 복사했습니다.');
            });
        }
        const openReelsBtn = document.getElementById('cn-open-reels-btn');
        if (openReelsBtn) {
            openReelsBtn.addEventListener('click', () => {
                const propNo = (state.data && state.data.listingNo) || (document.getElementById('cn-listing-search')?.value || '').replace(/[^0-9]/g, '');
                const url = propNo
                    ? `admin.html?tab=suite&sub=reels&no=${encodeURIComponent(propNo)}`
                    : 'admin.html?tab=suite&sub=reels';
                window.open(url, '_blank', 'noopener,noreferrer');
            });
        }
    }

    function syncWriterBarUi() {
        const cw = window.ChoiCopyWriter;
        const activeStyle = state.writerStyle || 'column';
        document.querySelectorAll('#cn-writer-tones [data-writer-tone]').forEach(btn => {
            btn.classList.toggle('is-active', btn.dataset.writerTone === activeStyle);
        });
        const descEl = document.getElementById('cn-writer-desc');
        if (descEl && cw && Array.isArray(cw.WRITER_STYLES)) {
            const found = cw.WRITER_STYLES.find(s => s.id === activeStyle);
            if (found) descEl.textContent = found.desc;
        }
    }

    function resolveCurrentListingPost() {
        if (state.currentPost) return state.currentPost;
        if (!state.data) return null;
        return (state.posts || []).find(p => String(p.id) === String(state.data.id) || extractListingNo(p) === String(state.data.listingNo)) || null;
    }

    function applyEditorialRewrite(styleId, notify) {
        const cw = window.ChoiCopyWriter;
        const nextStyle = cw && typeof cw.setSavedStyle === 'function' ? cw.setSavedStyle(styleId) : (styleId || 'column');
        state.writerStyle = nextStyle;
        syncWriterBarUi();
        if (!state.data) return;

        const postObj = resolveCurrentListingPost();
        if (!postObj || !cw || typeof cw.composeCardNewsCopy !== 'function') {
            if (notify) showToast('매물 원문을 찾을 수 없어 현재 문구를 유지합니다.');
            return;
        }
        state.currentPost = postObj;
        const fresh = parseListingData(state.posts, postObj, state.includeBuildingPhotos);
        // 사진 · 사진 위치 · 테마 · 7p/8p 법정 표기는 100% 보존하고 에디토리얼 문구(1p~6p)만 정교하게 교체
        state.data.s1 = { ...state.data.s1, ribbonLeft: fresh.s1.ribbonLeft, subTags: fresh.s1.subTags };
        state.data.s3 = fresh.s3;
        state.data.s4 = fresh.s4;
        state.data.s5 = fresh.s5;
        state.data.s6 = fresh.s6;
        state.data._writerStyle = nextStyle;
        state.dirty = true;
        refreshAllViews();
        if (notify) {
            const label = (cw.WRITER_STYLES.find(s => s.id === nextStyle) || {}).short || '작가 톤';
            showToast(`✍️ [${label}]으로 AI 말투 없이 1p~6p 문구와 캡션을 정교하게 다시 썼습니다! (사진·7p 법정표기 유지)`);
        }
    }

    async function runAiEditorialPolish() {
        const cw = window.ChoiCopyWriter;
        if (!state.data || state.isPolishing || !cw || typeof cw.polishWithAi !== 'function') return;
        const postObj = resolveCurrentListingPost();
        if (!postObj) {
            showToast('먼저 매물을 불러온 뒤 실행해 주세요.');
            return;
        }
        const btn = document.getElementById('cn-ai-polish-btn');
        const origLabel = btn ? btn.textContent : '';
        state.isPolishing = true;
        if (btn) {
            btn.disabled = true;
            btn.textContent = '✍️ 정교하게 다듬는 중...';
        }
        try {
            const res = await cw.polishWithAi({
                mode: 'cardnews',
                style: state.writerStyle,
                rawPost: postObj,
                currentDraft: {
                    s1: state.data.s1,
                    s3: state.data.s3,
                    s4: state.data.s4,
                    s6: state.data.s6
                }
            });
            if (res && res.ok && res.data) {
                const ai = res.data;
                if (ai.s1) {
                    if (ai.s1.ribbonLeft) state.data.s1.ribbonLeft = ai.s1.ribbonLeft;
                    if (ai.s1.subTags) state.data.s1.subTags = ai.s1.subTags;
                }
                if (ai.s3) {
                    if (ai.s3.titleTop) state.data.s3.titleTop = ai.s3.titleTop;
                    if (ai.s3.titleBotNavy) state.data.s3.titleBotNavy = ai.s3.titleBotNavy;
                    if (ai.s3.titleBotGold) state.data.s3.titleBotGold = ai.s3.titleBotGold;
                    if (Array.isArray(ai.s3.points) && ai.s3.points.length === 3) state.data.s3.points = ai.s3.points;
                }
                if (ai.s4) {
                    if (ai.s4.titleTop) state.data.s4.titleTop = ai.s4.titleTop;
                    if (ai.s4.titleBot) state.data.s4.titleBot = ai.s4.titleBot;
                    if (Array.isArray(ai.s4.items) && ai.s4.items.length === 4) state.data.s4.items = ai.s4.items;
                }
                if (ai.s6) {
                    if (ai.s6.title1) state.data.s6.title1 = ai.s6.title1;
                    if (ai.s6.title2) state.data.s6.title2 = ai.s6.title2;
                    if (ai.s6.title3) state.data.s6.title3 = ai.s6.title3;
                    if (ai.s6.quote) state.data.s6.quote = ai.s6.quote;
                }
                state.dirty = true;
                refreshAllViews();
                showToast(`✨ ${res.modelLabel || 'Gemini'} 에디터로 AI 말투 없이 문장을 정교하게 다듬었습니다! (7p 법정표기 유지)`);
            } else {
                applyEditorialRewrite(state.writerStyle, false);
                showToast(`✍️ 로컬 작가 엔진(0원)으로 정교하게 다듬었습니다. (${(res && res.reason) || '로컬 전환'})`);
            }
        } catch (_) {
            applyEditorialRewrite(state.writerStyle, false);
            showToast('✍️ 로컬 작가 엔진(0원)으로 정교하게 다듬었습니다.');
        } finally {
            state.isPolishing = false;
            if (btn) {
                btn.disabled = false;
                btn.textContent = origLabel || '✨ AI 정교 다듬기';
            }
        }
    }

    async function mountCardNewsStudio() {
        // 혹시 캐시된 이전 db.js가 하단 위젯을 삽입했다면 즉시 제거
        ['floating-quick-bar', 'quickbar-modal', 'mobile-bottom-bar'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.remove();
        });

        await Promise.all([loadPostsData(), loadLibrary()]);
        renderThemeSwitcher();
        syncWriterBarUi();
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
        getThemes: () => CN_THEMES,
        setDesignTheme,
        applyEditorialRewrite,
        runAiEditorialPolish,
        getCardNewsComplianceAudit,
        repairCardNewsStatutory18,
        setPreviewMode,
        gotoPreviewSlide,
        renderSlideToBlob,
        exportZip,
        saveCurrentProject,
        openProjectFromLibrary,
        openPhotoModal,
        closePhotoModal,
        updatePhotoTransform,
        applyPhotoSlotToPreviewDom,
        replaceSlotPhotoUrl
    };
})();
