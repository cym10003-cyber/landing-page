/* ============================================================================
 * 최가네부동산 카드뉴스 · 9:16 릴스 통합 제작 보관함 (media-library.js)
 * - GitHub(landing-page-assets/data/media-library.json) 클라우드 저장 + localStorage 캐시
 * - 기존 cardnews.html 매물 카드뉴스(data/cardnews.json) 자동 통합 조회
 * - 보관함 내에서 바로:
 *   1) 카드뉴스(1080x1350 4:5 Pretendard PNG) 실시간 편집·저장·개별/전체 다운로드
 *   2) 9:16 릴스 영상 미리보기·렌더링(.mp4/.webm)·VoiceStudio 나레이션/SRT/음성 합성
 *   3) 인스타 캡션 · 스레드 4타래 · 네이버 블로그 원고 · 팩트체크 출처 1클릭 복사
 *   4) reels-studio.js(11종 테마·BGM 믹서)로 원클릭 보내기 & 자동 보관함 저장
 * ============================================================================ */
(function () {
    'use strict';

    const ML_LOCAL_KEY = 'choi_media_library_v1';
    const ML_GH_PATH = 'data/media-library.json';
    const CN_GH_PATH = 'data/cardnews.json';
    const FONT_STACK = '"Pretendard", "Pretendard Variable", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

    let _mlMounted = false;
    let _mlFontsReady = false;
    let _mlPendingOpen = null;
    let _mlContainerId = 'bs-medialib-mount';
    let _mlItems = [];       // items from media-library.json (editable/deletable)
    let _cnItems = [];       // read-only merged items from cardnews.json
    let _mlFilter = 'all';   // 'all' | 'bundle' | 'reels' | 'cardnews' | 'draft' | 'published'
    let _mlSearch = '';
    let _mlLoading = false;

    // Active studio modal viewer state
    let _mlActiveId = null;
    let _mlViewTab = 'card'; // 'card' | 'reels' | 'media' | 'copy' | 'facts'
    let _mlCardIdx = 0;
    let _mlReelIdx = 0;
    let _mlReelQuality = 'hd';
    let _mlReelPlaying = false;
    let _mlReelRecording = false;
    let _mlReelRaf = null;
    let _mlReelStartTs = 0;
    let _mlAudioFile = null;
    let _mlAudioUrl = '';
    let _mlAudioDur = 0;
    let _mlAudioName = '';
    let _mlPostsCache = null;
    let _mlQuickPost = null;
    const _mlPhotoCache = new Map();

    // =========================================================================
    // UNIFIED 15-THEME DESIGN SYSTEM (Synced 1:1 with reels-studio.js & cardnews.html)
    // =========================================================================
    const ML_THEMES = [
        {
            id: 'editorial', label: '✨ 매거진 에디토리얼', desc: '시네마 네이비 · 샴페인 골드 (15종 통일)', dot: '#E8C574', light: false,
            bg0: '#0B1628', bg1: '#14274A', bg2: '#060C18', glowRgb: '232, 197, 116',
            accent: '#E8C574', accentBright: '#F3DC9B', accentInk: '#0B1628',
            pageBg: '#FAF8F4', hdr0: '#0B1628', hdr1: '#152C52', kickerText: '#E8C574',
            hlBg: '#F6EED9', hlBorder: '#C8A24A', hlInk: '#3B2F1E',
            cardBg: '#FFFFFF', cardBorder: '#E5DEC9', bar0: '#0B1628', bar1: '#C8A24A',
            lblColor: '#8C6825', valColor: '#111827',
            tipBg: '#F3EFE7', tipBorder: '#D6C4A1', tipTitle: '#0B1628', tipText: '#334155',
            footBg: '#0B1628', footText: '#FAF8F4', footAccent: '#E8C574', insetBorder: 'rgba(232, 197, 116, 0.32)'
        },
        {
            id: 'doac_noir', label: '🖤 DOAC 시네마 누아르', desc: '매트 옵시디언 · 크림·샴페인 골드 (15종 통일)', dot: '#E8C574', light: false,
            bg0: '#14151B', bg1: '#0A0B0E', bg2: '#050608', glowRgb: '232, 197, 116',
            accent: '#E8C574', accentBright: '#F5E1A4', accentInk: '#0A0B0E',
            pageBg: '#111217', hdr0: '#090A0D', hdr1: '#171922', kickerText: '#E8C574',
            hlBg: '#1D1E26', hlBorder: '#E8C574', hlInk: '#F5F0E6',
            cardBg: '#181A22', cardBorder: '#2C2F3D', bar0: '#E8C574', bar1: '#9CA3AF',
            lblColor: '#E8C574', valColor: '#F5F0E6',
            tipBg: '#181920', tipBorder: '#3A3424', tipTitle: '#E8C574', tipText: '#D6D3CD',
            footBg: '#050608', footText: '#F5F0E6', footAccent: '#E8C574', insetBorder: 'rgba(232, 197, 116, 0.42)', darkBody: true
        },
        {
            id: 'ali_paper', label: '📄 Ali 웜 페이퍼', desc: '도트 페이퍼 · 파스텔 형광펜 스윕 (15종 통일)', dot: '#FDE68A', light: true, dotGrid: true,
            bg0: '#FBF9F4', bg1: '#FBF9F4', bg2: '#F5F0E4', glowRgb: '253, 230, 138',
            accent: '#FDE68A', accentBright: '#D97706', accentInk: '#1C1917',
            pageBg: '#FBF9F4', hdr0: '#FBF9F4', hdr1: '#F5F0E4', kickerText: '#B45309',
            hlBg: '#FEF08A', hlBorder: '#EAB308', hlInk: '#1C1917',
            cardBg: '#FFFFFF', cardBorder: '#E7E2D5', bar0: '#F59E0B', bar1: '#D97706',
            lblColor: '#B45309', valColor: '#1C1917',
            tipBg: '#FEF9C3', tipBorder: '#FDE047', tipTitle: '#854D0E', tipText: '#292524',
            footBg: '#1C1917', footText: '#FBF9F4', footAccent: '#FDE68A'
        },
        {
            id: 'arthur_editorial', label: '🏛️ Arthur 에디토리얼', desc: '딥 슬레이트 · 스카이 코발트 (15종 통일)', dot: '#60A5FA', light: false,
            bg0: '#111E36', bg1: '#0A1324', bg2: '#060B16', glowRgb: '96, 165, 250',
            accent: '#60A5FA', accentBright: '#93C5FD', accentInk: '#060B16',
            pageBg: '#F8FAFC', hdr0: '#0A1324', hdr1: '#162745', kickerText: '#93C5FD',
            hlBg: '#E0F2FE', hlBorder: '#3B82F6', hlInk: '#0C4A6E',
            cardBg: '#FFFFFF', cardBorder: '#CBD5E1', bar0: '#1D4ED8', bar1: '#60A5FA',
            lblColor: '#1D4ED8', valColor: '#0F172A',
            tipBg: '#F0F9FF', tipBorder: '#7DD3FC', tipTitle: '#0369A1', tipText: '#1E293B',
            footBg: '#0A1324', footText: '#F8FAFC', footAccent: '#60A5FA'
        },
        {
            id: 'glass_card', label: '💎 프로스트 글래스', desc: '모던 네이비 · 스카이 블루 글래스', dot: '#38BDF8', light: false,
            bg0: '#0B2545', bg1: '#0F3D7A', bg2: '#061529', glowRgb: '56, 189, 248',
            accent: '#38BDF8', accentBright: '#7DD3FC', accentInk: '#061529',
            pageBg: '#F0F7FF', hdr0: '#0B2545', hdr1: '#0C4A6E', kickerText: '#BAE6FD',
            hlBg: '#E0F2FE', hlBorder: '#38BDF8', hlInk: '#0C4A6E',
            cardBg: '#FFFFFF', cardBorder: '#BAE6FD', bar0: '#0284C7', bar1: '#38BDF8',
            lblColor: '#0369A1', valColor: '#0F172A',
            tipBg: '#E0F2FE', tipBorder: '#7DD3FC', tipTitle: '#0369A1', tipText: '#0F172A',
            footBg: '#0B2545', footText: '#F0F9FF', footAccent: '#38BDF8'
        },
        {
            id: 'minimal_white', label: '🏛️ 갤러리 화이트', desc: '건축 매거진 화이트 프레임', dot: '#CBD5E1', light: true,
            bg0: '#F8FAFC', bg1: '#FFFFFF', bg2: '#F1F5F9', glowRgb: '0, 56, 145',
            accent: '#003891', accentBright: '#C89B3C', accentInk: '#FFFFFF',
            pageBg: '#F8FAFC', hdr0: '#FFFFFF', hdr1: '#F8FAFC', kickerText: '#003891',
            hlBg: '#EFF6FF', hlBorder: '#003891', hlInk: '#0B2545',
            cardBg: '#FFFFFF', cardBorder: '#CBD5E1', bar0: '#003891', bar1: '#C89B3C',
            lblColor: '#003891', valColor: '#0F172A',
            tipBg: '#FFFFFF', tipBorder: '#C89B3C', tipTitle: '#0B2545', tipText: '#334155',
            footBg: '#0B2545', footText: '#FFFFFF', footAccent: '#E8C574'
        },
        {
            id: 'bold_shorts', label: '🔥 임팩트 숏폼', desc: '고대비 블랙 · 시그널 옐로', dot: '#FACC15', light: false,
            bg0: '#111318', bg1: '#181C26', bg2: '#090A0D', glowRgb: '250, 204, 21',
            accent: '#FACC15', accentBright: '#FEF08A', accentInk: '#111318',
            pageBg: '#F4F4F6', hdr0: '#111318', hdr1: '#1E2433', kickerText: '#FACC15',
            hlBg: '#FACC15', hlBorder: '#111318', hlInk: '#111318',
            cardBg: '#FFFFFF', cardBorder: '#D4D4D8', bar0: '#111318', bar1: '#004DC1',
            lblColor: '#004DC1', valColor: '#111318',
            tipBg: '#FEF9C3', tipBorder: '#EAB308', tipTitle: '#111318', tipText: '#18181B',
            footBg: '#111318', footText: '#FFFFFF', footAccent: '#FACC15'
        },
        {
            id: 'warm_ivory', label: '🤍 웜 아이보리', desc: '킨포크 감성 아이보리 · 골드 테두리', dot: '#D6C4A1', light: true,
            bg0: '#F6F2EA', bg1: '#FAF7F0', bg2: '#EFE8DA', glowRgb: '184, 145, 70',
            accent: '#B89146', accentBright: '#8C6825', accentInk: '#FFFDF9',
            pageBg: '#F6F2EA', hdr0: '#FAF7F0', hdr1: '#F6F2EA', kickerText: '#8C6825',
            hlBg: '#ECE3D2', hlBorder: '#B89146', hlInk: '#3B2F1E',
            cardBg: '#FFFDF9', cardBorder: '#DED3BE', bar0: '#B89146', bar1: '#8C6825',
            lblColor: '#7A5B1F', valColor: '#1C1917',
            tipBg: '#FFFDF9', tipBorder: '#B89146', tipTitle: '#7A5B1F', tipText: '#44403C',
            footBg: '#3B2F1E', footText: '#FAF7F0', footAccent: '#E8C574', insetBorder: 'rgba(184, 145, 70, 0.45)'
        },
        {
            id: 'clean_frame', label: '🖼️ 클린 미니멀', desc: '순백 프레임 · 군더더기 제로', dot: '#0F172A', light: true,
            bg0: '#FFFFFF', bg1: '#FFFFFF', bg2: '#F8FAFC', glowRgb: '15, 23, 42',
            accent: '#0F172A', accentBright: '#003891', accentInk: '#FFFFFF',
            pageBg: '#FFFFFF', hdr0: '#FFFFFF', hdr1: '#FFFFFF', kickerText: '#003891',
            hlBg: '#F8FAFC', hlBorder: '#0F172A', hlInk: '#0F172A',
            cardBg: '#F8FAFC', cardBorder: '#E2E8F0', bar0: '#0F172A', bar1: '#003891',
            lblColor: '#003891', valColor: '#0F172A',
            tipBg: '#F8FAFC', tipBorder: '#CBD5E1', tipTitle: '#0F172A', tipText: '#334155',
            footBg: '#0F172A', footText: '#FFFFFF', footAccent: '#93C5FD'
        },
        {
            id: 'midnight_gold', label: '👑 미드나잇 골드', desc: 'VIP 미드나잇 · 샴페인 골드 인셋 프레임', dot: '#D4AF37', light: false,
            bg0: '#081122', bg1: '#0D1B36', bg2: '#040914', glowRgb: '212, 175, 55',
            accent: '#D4AF37', accentBright: '#F1D783', accentInk: '#081122',
            pageBg: '#FAF8F2', hdr0: '#081122', hdr1: '#102142', kickerText: '#F1D783',
            hlBg: '#F7EFE0', hlBorder: '#D4AF37', hlInk: '#3B2F1E',
            cardBg: '#FFFFFF', cardBorder: '#E5D9BC', bar0: '#081122', bar1: '#D4AF37',
            lblColor: '#8C6825', valColor: '#0F172A',
            tipBg: '#F7F3E8', tipBorder: '#D4AF37', tipTitle: '#081122', tipText: '#334155',
            footBg: '#081122', footText: '#FAF8F2', footAccent: '#D4AF37', insetBorder: 'rgba(212, 175, 55, 0.55)'
        },
        {
            id: 'cinema_lower', label: '🎬 시네마 로어서드', desc: '다큐멘터리 네이비 · 스카이 포인트', dot: '#60A5FA', light: false,
            bg0: '#07152B', bg1: '#0E294D', bg2: '#040C1A', glowRgb: '96, 165, 250',
            accent: '#60A5FA', accentBright: '#E8C574', accentInk: '#07152B',
            pageBg: '#F4F8FC', hdr0: '#07152B', hdr1: '#0E2B52', kickerText: '#93C5FD',
            hlBg: '#EFF6FF', hlBorder: '#60A5FA', hlInk: '#0B2545',
            cardBg: '#FFFFFF', cardBorder: '#CBD5E1', bar0: '#07152B', bar1: '#60A5FA',
            lblColor: '#1D4ED8', valColor: '#0F172A',
            tipBg: '#EFF6FF', tipBorder: '#93C5FD', tipTitle: '#07152B', tipText: '#1E293B',
            footBg: '#07152B', footText: '#FFFFFF', footAccent: '#60A5FA'
        },
        {
            id: 'classic', label: '🏢 최가네 클래식', desc: '딥 네이비 · 앰버 골드 · 신뢰감 기본형', dot: '#F59E0B', light: false,
            bg0: '#0B2545', bg1: '#003891', bg2: '#071B36', glowRgb: '245, 158, 11',
            accent: '#F59E0B', accentBright: '#FCD34D', accentInk: '#0B2545',
            pageBg: '#F4F7FB', hdr0: '#0B2545', hdr1: '#003891', kickerText: '#DBEAFE',
            hlBg: '#FEF3C7', hlBorder: '#F59E0B', hlInk: '#78350F',
            cardBg: '#FFFFFF', cardBorder: '#CBD5E1', bar0: '#003891', bar1: '#3B82F6',
            lblColor: '#003891', valColor: '#0F172A',
            tipBg: '#EFF6FF', tipBorder: '#93C5FD', tipTitle: '#003891', tipText: '#1E293B',
            footBg: '#0B2545', footText: '#FFFFFF', footAccent: '#FCD34D'
        },
        {
            id: 'warm_sand', label: '🌿 웜 샌드 베이지', desc: '에스프레소 브라운 · 린넨 베이지', dot: '#C28550', light: false,
            bg0: '#2D231E', bg1: '#43332B', bg2: '#1D1612', glowRgb: '194, 133, 80',
            accent: '#C28550', accentBright: '#E7B98A', accentInk: '#1D1612',
            pageBg: '#FAF6F1', hdr0: '#2D231E', hdr1: '#4A372D', kickerText: '#E7B98A',
            hlBg: '#F3E8DC', hlBorder: '#C28550', hlInk: '#2D231E',
            cardBg: '#FFFFFF', cardBorder: '#E2D4C5', bar0: '#2D231E', bar1: '#C28550',
            lblColor: '#9A6333', valColor: '#1F1916',
            tipBg: '#F6EDE4', tipBorder: '#D4B596', tipTitle: '#2D231E', tipText: '#443730',
            footBg: '#2D231E', footText: '#FAF6F1', footAccent: '#E7B98A'
        },
        {
            id: 'sage_forest', label: '🌲 세이지 포레스트', desc: '딥 포레스트 그린 · 샴페인 골드', dot: '#E5C17B', light: false,
            bg0: '#0F352C', bg1: '#174D40', bg2: '#09221C', glowRgb: '229, 193, 123',
            accent: '#E5C17B', accentBright: '#F4DCA6', accentInk: '#09221C',
            pageBg: '#F3F7F5', hdr0: '#0F352C', hdr1: '#195446', kickerText: '#E5C17B',
            hlBg: '#ECF4F0', hlBorder: '#0F352C', hlInk: '#0F352C',
            cardBg: '#FFFFFF', cardBorder: '#C9DDD5', bar0: '#0F352C', bar1: '#C8A24A',
            lblColor: '#0F352C', valColor: '#10241F',
            tipBg: '#E9F2EE', tipBorder: '#9DC4B5', tipTitle: '#0F352C', tipText: '#1F3A32',
            footBg: '#0F352C', footText: '#F3F7F5', footAccent: '#E5C17B'
        },
        {
            id: 'monochrome_slate', label: '▫️ 모노 블랙 & 실버', desc: '무채색 건축 포트폴리오', dot: '#64748B', light: false,
            bg0: '#111827', bg1: '#1F2937', bg2: '#090D16', glowRgb: '148, 163, 184',
            accent: '#E2E8F0', accentBright: '#CBD5E1', accentInk: '#111827',
            pageBg: '#F8FAFC', hdr0: '#111827', hdr1: '#1F2937', kickerText: '#CBD5E1',
            hlBg: '#F1F5F9', hlBorder: '#475569', hlInk: '#0F172A',
            cardBg: '#FFFFFF', cardBorder: '#CBD5E1', bar0: '#111827', bar1: '#64748B',
            lblColor: '#334155', valColor: '#0F172A',
            tipBg: '#F1F5F9', tipBorder: '#94A3B8', tipTitle: '#111827', tipText: '#334155',
            footBg: '#111827', footText: '#F8FAFC', footAccent: '#CBD5E1'
        }
    ];

    function getMlThemePalette(themeId) {
        const clean = String(themeId || '').trim();
        return ML_THEMES.find(t => t.id === clean) || ML_THEMES.find(t => t.id === 'classic') || ML_THEMES[0];
    }

    function isNonRealEstateMlItem(item) {
        if (!item || typeof item !== 'object') return false;
        const id = String(item.id || '');
        const cat = String(item.category || '');
        if (item.mode === 'property' || item.mode === 'realestate' || item.propNo || item.postId) return false;
        if (id.startsWith('ml_os_gen_') || id.endsWith('_sh')) return true;
        return /투잡|비부동산|에세이|리뷰|부업|지원금|절세|공구|AI·부업|일반/.test(cat);
    }

    function getDefaultMlBrandTexts(item) {
        if (isNonRealEstateMlItem(item)) {
            const ck = (typeof window.getChoiCompanyKnowledge === 'function') ? window.getChoiCompanyKnowledge() : null;
            const ch = (ck && ck.sideChannelName) ? String(ck.sideChannelName).trim() : '현장사장 실무·AI 노트';
            return {
                brandTop: ch,
                tipTitle: '💡 실전 한 줄 체크포인트',
                cardFooterLeft: ch,
                cardFooterRight: '밀어서 보기 →',
                reelsFooter: ch
            };
        }
        return {
            brandTop: '최가네부동산공인중개사사무소',
            tipTitle: '💡 최가네부동산 실무 체크포인트',
            cardFooterLeft: '최가네부동산공인중개사사무소  |  choi114.com',
            cardFooterRight: '밀어서 보기 →',
            reelsFooter: 'choi114.com  |  010-3548-4000  |  최가네부동산로그'
        };
    }

    function getItemBrandTexts(item) {
        const defs = getDefaultMlBrandTexts(item);
        const custom = (item && item.brandTexts && typeof item.brandTexts === 'object') ? item.brandTexts : {};
        return {
            brandTop: custom.brandTop !== undefined ? String(custom.brandTop) : defs.brandTop,
            tipTitle: custom.tipTitle !== undefined ? String(custom.tipTitle) : defs.tipTitle,
            cardFooterLeft: custom.cardFooterLeft !== undefined ? String(custom.cardFooterLeft) : defs.cardFooterLeft,
            cardFooterRight: custom.cardFooterRight !== undefined ? String(custom.cardFooterRight) : defs.cardFooterRight,
            reelsFooter: custom.reelsFooter !== undefined ? String(custom.reelsFooter) : defs.reelsFooter
        };
    }

    async function ensureMlPretendardFonts(extraText) {
        if (typeof document === 'undefined' || !document.fonts || typeof document.fonts.load !== 'function') return false;
        const item = getActiveItem();
        const itemTxt = item
            ? [
                item.title || '',
                ...(item.cards || []).map(c => `${c.kicker || ''} ${c.title || ''} ${c.highlight || ''} ${(c.points || []).join(' ')} ${c.tip || ''}`),
                ...(item.reelsScenes || []).map(s => `${s.badge || ''} ${s.bigStat || ''} ${s.headline || ''} ${s.subtext || ''} ${s.script || ''}`),
                ...Object.values(getItemBrandTexts(item))
            ].join(' ')
            : '';
        const sample = (
            '최가네부동산공인중개사사무소 대표 최이명 대구광역시 수성구 2027년 새해 달라지는 것 밀어서 보기 0123456789평㎡억원만원·/|' +
            itemTxt + ' ' + (extraText || '')
        ).slice(0, 900);
        const weights = [400, 600, 700, 800, 900];
        try {
            await Promise.all(weights.map(w =>
                Promise.race([
                    document.fonts.load(`${w} 44px "Pretendard"`, sample),
                    new Promise(r => setTimeout(r, 2500))
                ]).catch(() => {})
            ));
            await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2000))]);
            _mlFontsReady = document.fonts.check('800 32px "Pretendard"', '최가네부동산');
            const badge = document.getElementById('ml-font-status');
            if (badge) {
                badge.textContent = _mlFontsReady ? '✓ Pretendard 적용됨' : 'Pretendard 로딩';
                badge.className = _mlFontsReady
                    ? 'px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-extrabold'
                    : 'px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-extrabold';
            }
        } catch (_) {}
        return _mlFontsReady;
    }

    function getUserSavedStudioTheme() {
        try {
            const rsRaw = localStorage.getItem('choi_reels_style_system_v1');
            if (rsRaw) {
                const parsed = JSON.parse(rsRaw);
                if (parsed && parsed.theme && ML_THEMES.some(t => t.id === parsed.theme)) {
                    return parsed.theme;
                }
            }
        } catch (_) {}
        try {
            const cnTheme = localStorage.getItem('choi_cardnews_theme_v1');
            if (cnTheme && ML_THEMES.some(t => t.id === cnTheme)) return cnTheme;
        } catch (_) {}
        return 'editorial';
    }

    function ensureMlPhotoLoaded(url, onReady) {
        const s = String(url || '').trim();
        if (!s || !/^(?:https?:\/\/|data:image\/|blob:)/i.test(s)) return null;
        const cached = _mlPhotoCache.get(s);
        if (cached) {
            if (cached.loaded) return cached.img;
            if (typeof onReady === 'function' && !cached.failed) cached.callbacks.push(onReady);
            return null;
        }
        const entry = { img: null, loaded: false, failed: false, callbacks: typeof onReady === 'function' ? [onReady] : [] };
        _mlPhotoCache.set(s, entry);
        try {
            const img = new Image();
            if (/^https?:\/\//i.test(s)) img.crossOrigin = 'anonymous';
            img.onload = () => {
                entry.img = img;
                entry.loaded = true;
                const cbs = entry.callbacks.splice(0);
                cbs.forEach(fn => { try { fn(img); } catch (_) {} });
            };
            img.onerror = () => {
                entry.loaded = false;
                entry.failed = true;
                const cbs = entry.callbacks.splice(0);
                cbs.forEach(fn => { try { fn(null); } catch (_) {} });
            };
            img.src = s;
        } catch (_) {
            entry.failed = true;
        }
        return null;
    }

    async function ensureMlPhotosReady(urls, timeoutMs = 4500) {
        const list = [...new Set((urls || []).map(u => String(u || '').trim()).filter(u => /^(?:https?:\/\/|data:image\/|blob:)/i.test(u)))];
        if (list.length === 0) return;
        await Promise.all(list.map(u => new Promise(resolve => {
            const existing = ensureMlPhotoLoaded(u, () => resolve());
            if (existing) return resolve();
            const c = _mlPhotoCache.get(u);
            if (!c || c.failed) return resolve();
            setTimeout(resolve, timeoutMs);
        })));
    }

    function classifyMlVideo(url) {
        const s = String(url || '').trim();
        const ytMatch = s.match(/(?:youtube\.com\/(?:embed\/|watch\?(?:[^"'<>()\s]*&)?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,15})/i);
        if (ytMatch) {
            return {
                type: 'youtube',
                url: s,
                videoId: ytMatch[1],
                embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}`,
                watchUrl: `https://www.youtube.com/watch?v=${ytMatch[1]}`
            };
        }
        return { type: 'mp4', url: s, embedUrl: '', watchUrl: s };
    }

    function extractMlPostMedia(post) {
        if (!post || typeof post !== 'object') return { photos: [], videos: [] };
        const photos = [];
        const videos = [];
        const seenP = new Set();
        const seenV = new Set();
        const addPhoto = (u) => {
            const s = String(u || '').trim();
            if (!s || seenP.has(s) || !/^https?:\/\//i.test(s)) return;
            if (/\.(?:mp4|mov|webm|m4v)(?:\?|$)/i.test(s)) return;
            if (/kakao|naver\.me|youtube|youtu\.be|map\.|blog\.naver/i.test(s) && !/\.(?:jpg|jpeg|png|webp|gif)(?:\?|$)/i.test(s)) return;
            seenP.add(s);
            photos.push(s);
        };
        const addVideo = (u) => {
            const s = String(u || '').trim().replace(/[)"'>]+$/, '');
            if (!s || !/^https?:\/\//i.test(s)) return;
            const isDirect = /\.(?:mp4|mov|webm|m4v)(?:\?|$)/i.test(s) || /\/videos\/post_vid_/i.test(s);
            const ytMatch = s.match(/(?:youtube\.com\/(?:embed\/|watch\?[^"'<>()\s]*v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,15})/i);
            if (!isDirect && !ytMatch) return;
            const key = ytMatch ? `yt:${ytMatch[1]}` : s;
            if (seenV.has(key)) return;
            seenV.add(key);
            videos.push(s);
        };
        if (post.image) addPhoto(post.image);
        if (Array.isArray(post.images)) post.images.forEach(addPhoto);
        if (post.video) addVideo(post.video);
        if (post.videoUrl) addVideo(post.videoUrl);
        if (post.youtubeUrl) addVideo(post.youtubeUrl);
        if (Array.isArray(post.videos)) post.videos.forEach(addVideo);

        const content = String(post.content || '');
        let m;
        const mdRe = /!\[[^\]]*\]\(([^)\s]+)\)/g;
        while ((m = mdRe.exec(content)) !== null) addPhoto(m[1]);
        const imgRe = /<img[^>]+src=["']([^"']+)["']/gi;
        while ((m = imgRe.exec(content)) !== null) addPhoto(m[1]);
        const tagRe = /<(?:video|source|iframe)[^>]+src=["']([^"']+)["']/gi;
        while ((m = tagRe.exec(content)) !== null) addVideo(m[1]);
        const mp4Re = /https?:\/\/[^\s"'<>()]+\.(?:mp4|mov|webm|m4v)(?:\?[^\s"'<>()]*)?/gi;
        while ((m = mp4Re.exec(content)) !== null) addVideo(m[0]);
        const ytRe = /https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:embed\/[^\s"'<>()]+|watch\?[^\s"'<>()]+|shorts\/[^\s"'<>()]+)|youtu\.be\/[^\s"'<>()]+)/gi;
        while ((m = ytRe.exec(content)) !== null) addVideo(m[0]);

        return { photos: photos.slice(0, 24), videos: videos.slice(0, 10) };
    }

    function getMlPostPropNo(post) {
        if (!post) return '';
        if (typeof window.getPropertyDisplayNumber === 'function') {
            try { return String(window.getPropertyDisplayNumber(post) || ''); } catch (_) {}
        }
        const m = `${post.title || ''} ${post.content || ''}`.match(/매물\s*번호\s*[:：]?\s*([0-9]{3,5})/);
        return (m && m[1]) || String(post.id || '').slice(-4);
    }

    async function loadMlPostsCache(force = false) {
        if (!force && Array.isArray(_mlPostsCache) && _mlPostsCache.length > 0) return _mlPostsCache;
        try {
            if (typeof window.getPosts === 'function') {
                const raw = await window.getPosts();
                if (Array.isArray(raw) && raw.length > 0) {
                    _mlPostsCache = raw;
                    return _mlPostsCache;
                }
            }
        } catch (_) {}
        try {
            const r = await fetch(`https://raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main/data/posts.json?t=${Date.now()}`, { cache: 'no-store' });
            if (r.ok) {
                const raw = await r.json();
                if (Array.isArray(raw)) {
                    _mlPostsCache = raw;
                    return _mlPostsCache;
                }
            }
        } catch (_) {}
        return _mlPostsCache || [];
    }

    function findMlPostByItem(item, posts) {
        if (!item || !Array.isArray(posts) || posts.length === 0) return null;
        const pid = String(item.postId || '').trim();
        if (pid) {
            const byId = posts.find(p => p && String(p.id) === pid);
            if (byId) return byId;
        }
        const pno = String(item.propNo || item.listingNo || '').replace(/[^\d]/g, '');
        if (pno) {
            const byNo = posts.find(p => p && getMlPostPropNo(p) === pno);
            if (byNo) return byNo;
        }
        const mTitle = String(item.title || '').match(/#(\d{3,5})|매물번호\s*[:：]?\s*(\d{3,5})/);
        const inferredNo = mTitle ? (mTitle[1] || mTitle[2]) : '';
        if (inferredNo) {
            const byInf = posts.find(p => p && getMlPostPropNo(p) === inferredNo);
            if (byInf) return byInf;
        }
        return null;
    }

    async function hydrateMlItemsMedia() {
        const posts = await loadMlPostsCache(false);
        if (!posts.length) return;
        const mergeTarget = (it) => {
            if (!it || typeof it !== 'object') return;
            const post = findMlPostByItem(it, posts);
            if (!post) return;
            const media = extractMlPostMedia(post);
            const curP = Array.isArray(it.photoUrls) ? it.photoUrls.filter(Boolean) : [];
            const curV = Array.isArray(it.videoUrls) ? it.videoUrls.filter(Boolean) : [];
            const mergedP = [...new Set([...curP, ...media.photos])].slice(0, 24);
            const mergedV = [...new Set([...curV, ...media.videos])].slice(0, 10);
            if (mergedP.length > curP.length) it.photoUrls = mergedP;
            if (mergedV.length > curV.length) it.videoUrls = mergedV;
            if (!it.coverThumb && mergedP[0]) it.coverThumb = mergedP[0];
            if (!it.postId && post.id) it.postId = String(post.id);
            if (!it.propNo && !it.listingNo) {
                const pno = getMlPostPropNo(post);
                if (pno) it.propNo = pno;
            }
        };
        _mlItems.forEach(mergeTarget);
        _cnItems.forEach(mergeTarget);
    }

    function mlEsc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function mlToast(msg) {
        if (typeof window.showToast === 'function') window.showToast(msg);
        else alert(msg);
    }

    function mlCopy(text, okMsg) {
        const s = String(text || '').trim();
        if (!s) return mlToast('복사할 내용이 없습니다.');
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(s).then(() => mlToast(okMsg || '복사되었습니다!'));
        } else {
            const ta = document.createElement('textarea');
            ta.value = s;
            ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
            document.body.appendChild(ta);
            ta.select();
            try { document.execCommand('copy'); } catch (_) {}
            document.body.removeChild(ta);
            mlToast(okMsg || '복사되었습니다!');
        }
    }

    function utf8ToBase64(str) {
        const bytes = new TextEncoder().encode(str);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin);
    }

    function base64ToUtf8(b64) {
        const clean = String(b64 || '').replace(/\s+/g, '');
        const bin = atob(clean);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new TextDecoder().decode(bytes);
    }

    function fmtDateShort(tsOrIso) {
        if (!tsOrIso) return '-';
        const d = new Date(tsOrIso);
        if (Number.isNaN(d.getTime())) return String(tsOrIso).slice(0, 10);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        return `${y}.${m}.${day} ${hh}:${mm}`;
    }

    // =========================================================================
    // GITHUB CLOUD SYNC (data/media-library.json + read-only data/cardnews.json)
    // =========================================================================
    async function fetchGhJsonFile(ghPath, cfg) {
        // Tier 1: Authenticated GitHub API (real-time, zero CDN lag)
        if (cfg && cfg.github_token && cfg.github_owner && cfg.github_repo) {
            try {
                const url = `https://api.github.com/repos/${cfg.github_owner}/${cfg.github_repo}/contents/${ghPath}?t=${Date.now()}`;
                const res = await fetch(url, {
                    headers: {
                        'Accept': 'application/vnd.github.v3+json',
                        'Authorization': `token ${cfg.github_token}`
                    },
                    cache: 'no-store'
                });
                if (res.ok) {
                    const json = await res.json();
                    if (json && json.content) {
                        return JSON.parse(base64ToUtf8(json.content));
                    }
                    if (json && json.download_url) {
                        const rawRes = await fetch(`${json.download_url}?t=${Date.now()}`, { cache: 'no-store' });
                        if (rawRes.ok) return await rawRes.json();
                    }
                }
            } catch (e) {
                console.warn(`[media-library] GH API load skipped (${ghPath}):`, e);
            }
        }
        // Tier 2: Public raw fallback
        try {
            const owner = (cfg && cfg.github_owner) || 'cym10003-cyber';
            const repo = (cfg && cfg.github_repo) || 'landing-page-assets';
            const rawRes = await fetch(`https://raw.githubusercontent.com/${owner}/${repo}/main/${ghPath}?t=${Date.now()}`, { cache: 'no-store' });
            if (rawRes.ok) return await rawRes.json();
        } catch (_) {}
        return null;
    }

    async function loadMediaLibrary(forceRemote = false) {
        _mlLoading = true;
        let cfg = null;
        try {
            if (typeof window.loadConfig === 'function') cfg = await window.loadConfig();
        } catch (_) {}

        // 1. Load local cache immediately
        let localItems = [];
        try {
            const raw = localStorage.getItem(ML_LOCAL_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.items)) localItems = parsed.items;
            }
        } catch (_) {}

        // 2. Fetch remote media-library.json, cardnews.json, and daily 7AM auto-delivered bundles in parallel
        const fetchDailyFactoryBundles = async () => {
            const urls = [
                `/data/daily-content-draft.json?t=${Date.now()}`,
                `https://raw.githubusercontent.com/cym10003-cyber/landing-page/main/data/daily-content-draft.json?t=${Date.now()}`
            ];
            for (const u of urls) {
                try {
                    const r = await fetch(u, { cache: 'no-store' });
                    if (!r.ok) continue;
                    const j = await r.json();
                    if (j && Array.isArray(j.mediaBundles) && j.mediaBundles.length > 0) {
                        return j.mediaBundles;
                    }
                } catch (_) {}
            }
            return [];
        };

        const [mlRemote, cnRemote, dailyBundles] = await Promise.all([
            fetchGhJsonFile(ML_GH_PATH, cfg),
            fetchGhJsonFile(CN_GH_PATH, cfg),
            fetchDailyFactoryBundles()
        ]);

        let dismissedDailyIds = new Set();
        try {
            const rawDis = JSON.parse(localStorage.getItem('choi_ml_dismissed_daily_v1') || '[]');
            if (Array.isArray(rawDis)) dismissedDailyIds = new Set(rawDis.map(String));
        } catch (_) {}

        const map = new Map();
        const hasRemoteItems = Boolean(mlRemote && Array.isArray(mlRemote.items));
        if (hasRemoteItems) {
            mlRemote.items.forEach(it => { if (it && it.id) map.set(String(it.id), it); });
        }
        if (!forceRemote || !hasRemoteItems) {
            localItems.forEach(it => {
                if (!it || !it.id) return;
                const idStr = String(it.id);
                if (dismissedDailyIds.has(idStr)) return;
                const existing = map.get(idStr);
                if (!existing || (Number(it.updatedAt) || 0) > (Number(existing.updatedAt) || 0)) {
                    map.set(idStr, it);
                }
            });
        }
        (dailyBundles || []).forEach(db => {
            if (!db || !db.id) return;
            const idStr = String(db.id);
            if (dismissedDailyIds.has(idStr) || map.has(idStr)) return;
            map.set(idStr, Object.assign({ fromDailyFactory: true }, db));
        });
        _mlItems = [...map.values()].sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));
        try { localStorage.setItem(ML_LOCAL_KEY, JSON.stringify({ updatedAt: Date.now(), items: _mlItems })); } catch (_) {}

        if (cnRemote && Array.isArray(cnRemote.items)) {
            _cnItems = cnRemote.items.map(cn => ({
                id: String(cn.projectId || `cn_${cn.listingNo || cn.updatedAt}`),
                source: 'cardnews_json',
                kind: 'cardnews',
                category: '매물 카드뉴스 (cardnews.html)',
                title: cn.projectName || `[#${cn.listingNo || '-'}] 매물 카드뉴스`,
                subtitle: (cn.data && cn.data.title) || 'cardnews.html에서 저장된 매물 카드뉴스',
                listingNo: cn.listingNo || '',
                postId: cn.postId || '',
                coverThumb: cn.coverThumb || '',
                theme: cn.theme || (cn.data && cn.data.theme) || 'classic',
                status: 'draft',
                updatedAt: cn.updatedAt || 0,
                tags: [cn.listingNo ? `#${cn.listingNo}` : '매물카드뉴스', getMlThemePalette(cn.theme || (cn.data && cn.data.theme) || 'classic').label].filter(Boolean)
            })).sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));
        } else {
            _cnItems = [];
        }

        await hydrateMlItemsMedia().catch(() => {});

        _mlLoading = false;
        return { mediaItems: _mlItems, cardnewsItems: _cnItems };
    }

    async function persistMediaLibrary(commitMsg) {
        const payload = { updatedAt: Date.now(), items: _mlItems };
        try {
            localStorage.setItem(ML_LOCAL_KEY, JSON.stringify(payload));
        } catch (err) {
            console.warn('[media-library] localStorage save failed:', err);
        }

        let synced = false;
        try {
            const cfg = typeof window.loadConfig === 'function' ? await window.loadConfig() : null;
            if (cfg && cfg.github_token && cfg.github_owner && cfg.github_repo) {
                const apiUrl = `https://api.github.com/repos/${cfg.github_owner}/${cfg.github_repo}/contents/${ML_GH_PATH}`;
                for (let attempt = 0; attempt < 2; attempt++) {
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
                        message: commitMsg || `chore(media-library): update saved cardnews/reels (${_mlItems.length} items) [skip ci] [skip vercel]`,
                        content: utf8ToBase64(JSON.stringify(payload, null, 2) + '\n')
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
                    if (putRes.ok) {
                        synced = true;
                        break;
                    }
                    if (putRes.status !== 409) break;
                }
            }
        } catch (err) {
            console.warn('[media-library] GitHub sync failed (saved locally):', err);
        }
        return synced;
    }

    // Public global API: called by reels-studio.js / osmu-studio.js / future tools!
    async function saveToMediaLibrary(rawItem, options = {}) {
        if (!rawItem || typeof rawItem !== 'object') return { ok: false, synced: false };
        if (_mlItems.length === 0) {
            try { await loadMediaLibrary(false); } catch (_) {}
        }
        const now = Date.now();
        const itemId = String(rawItem.id || `ml_${now}_${Math.random().toString(36).slice(2, 6)}`);
        const existingIdx = _mlItems.findIndex(x => String(x.id) === itemId);

        const prev = existingIdx >= 0 ? _mlItems[existingIdx] : null;
        const nextCards = Array.isArray(rawItem.cards) ? rawItem.cards : (prev && Array.isArray(prev.cards) ? prev.cards : []);
        const nextReels = Array.isArray(rawItem.reelsScenes) ? rawItem.reelsScenes : (prev && Array.isArray(prev.reelsScenes) ? prev.reelsScenes : []);
        const nextCopies = (rawItem.copies && typeof rawItem.copies === 'object')
            ? Object.assign({ instagram: '', threads: '', blog: '' }, (prev && prev.copies) || {}, rawItem.copies)
            : ((prev && prev.copies) || { instagram: '', threads: '', blog: '' });
        const nextFacts = Array.isArray(rawItem.facts) ? rawItem.facts : (prev && Array.isArray(prev.facts) ? prev.facts : []);
        const inferredKind = (nextCards.length > 0 && nextReels.length > 0) ? 'bundle' : (nextReels.length > 0 ? 'reels' : 'cardnews');
        const nextPhotos = Array.isArray(rawItem.photoUrls) ? rawItem.photoUrls.filter(Boolean).slice(0, 24) : ((prev && Array.isArray(prev.photoUrls)) ? prev.photoUrls.slice(0, 24) : []);
        const nextVideos = Array.isArray(rawItem.videoUrls) ? rawItem.videoUrls.filter(Boolean).slice(0, 10) : ((prev && Array.isArray(prev.videoUrls)) ? prev.videoUrls.slice(0, 10) : []);

        const normalized = {
            id: itemId,
            kind: rawItem.kind || (prev && prev.kind === 'bundle' && nextCards.length > 0 ? 'bundle' : inferredKind),
            category: String(rawItem.category || (prev && prev.category) || '제작 보관함').trim(),
            title: String(rawItem.title || (prev && prev.title) || '제목 없는 제작물').trim(),
            subtitle: String(rawItem.subtitle !== undefined ? rawItem.subtitle : ((prev && prev.subtitle) || '')).trim(),
            tags: Array.isArray(rawItem.tags) && rawItem.tags.length > 0 ? rawItem.tags.slice(0, 8) : ((prev && Array.isArray(prev.tags)) ? prev.tags : []),
            status: rawItem.status ? (rawItem.status === 'published' ? 'published' : 'draft') : ((prev && prev.status) || 'draft'),
            dmKeyword: String(rawItem.dmKeyword !== undefined ? rawItem.dmKeyword : ((prev && prev.dmKeyword) || '')).trim(),
            propNo: String(rawItem.propNo !== undefined ? rawItem.propNo : ((prev && prev.propNo) || '')).trim(),
            postId: String(rawItem.postId !== undefined ? rawItem.postId : ((prev && prev.postId) || '')).trim(),
            sourceProjectId: String(rawItem.sourceProjectId !== undefined ? rawItem.sourceProjectId : ((prev && prev.sourceProjectId) || '')).trim(),
            coverThumb: String(rawItem.coverThumb !== undefined ? rawItem.coverThumb : ((prev && prev.coverThumb) || nextPhotos[0] || '')).trim(),
            mode: String(rawItem.mode !== undefined ? rawItem.mode : ((prev && prev.mode) || '')).trim(),
            theme: String(rawItem.theme !== undefined ? rawItem.theme : ((prev && prev.theme) || '')).trim(),
            useCardPhotos: rawItem.useCardPhotos !== undefined ? Boolean(rawItem.useCardPhotos) : (prev && prev.useCardPhotos !== undefined ? Boolean(prev.useCardPhotos) : nextPhotos.length > 0),
            photoUrls: nextPhotos,
            videoUrls: nextVideos,
            brandTexts: (rawItem.brandTexts && typeof rawItem.brandTexts === 'object')
                ? Object.assign({}, (prev && prev.brandTexts) || {}, rawItem.brandTexts)
                : ((prev && prev.brandTexts) || undefined),
            cards: nextCards,
            reelsScenes: nextReels,
            copies: nextCopies,
            facts: nextFacts,
            createdAt: rawItem.createdAt || (prev && prev.createdAt) || new Date(now).toISOString(),
            updatedAt: now
        };

        if (existingIdx >= 0) {
            _mlItems[existingIdx] = normalized;
        } else {
            _mlItems.unshift(normalized);
        }
        _mlItems.sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));

        const synced = await persistMediaLibrary(`feat(media-library): save ${normalized.title.slice(0, 40)} [skip ci] [skip vercel]`);
        if (_mlMounted) renderMediaLibraryList();
        if (!options.silent) {
            mlToast(synced
                ? `💾 "${normalized.title.slice(0, 26)}" 보관함에 클라우드 저장 완료! (PC·모바일 동기화)`
                : `💾 "${normalized.title.slice(0, 26)}" 로컬 보관함에 저장되었습니다.`
            );
        }
        return { ok: true, id: itemId, synced, item: normalized };
    }
    window.saveToMediaLibrary = saveToMediaLibrary;

    // =========================================================================
    // CANVAS DRAWING HELPERS (1080x1350 CardNews + 9:16 Reels Motion)
    // =========================================================================
    function drawRoundRect(ctx, x, y, w, h, r) {
        const rad = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rad, y);
        ctx.arcTo(x + w, y, x + w, y + h, rad);
        ctx.arcTo(x + w, y + h, x, y + h, rad);
        ctx.arcTo(x, y + h, x, y, rad);
        ctx.arcTo(x, y, x + w, y, rad);
        ctx.closePath();
    }

    function wrapCanvasLines(ctx, text, maxW, maxLines) {
        const paras = String(text || '').split('\n');
        const out = [];
        for (const p of paras) {
            const words = p.split(/\s+/).filter(Boolean);
            if (words.length === 0) continue;
            let cur = '';
            for (const w of words) {
                const next = cur ? cur + ' ' + w : w;
                if (ctx.measureText(next).width <= maxW) {
                    cur = next;
                } else {
                    if (cur) out.push(cur);
                    if (ctx.measureText(w).width > maxW) {
                        let chunk = '';
                        for (const ch of w) {
                            if (ctx.measureText(chunk + ch).width > maxW) {
                                out.push(chunk);
                                chunk = ch;
                            } else chunk += ch;
                        }
                        cur = chunk;
                    } else cur = w;
                }
            }
            if (cur) out.push(cur);
        }
        return maxLines ? out.slice(0, maxLines) : out;
    }

    function getActiveItem() {
        return _mlItems.find(x => String(x.id) === String(_mlActiveId))
            || _cnItems.find(x => String(x.id) === String(_mlActiveId))
            || null;
    }

    function drawMlDotGrid(ctx, W, H, step) {
        ctx.save();
        ctx.fillStyle = 'rgba(28, 25, 23, 0.08)';
        for (let gx = step; gx < W; gx += step) {
            for (let gy = step; gy < H; gy += step) {
                ctx.beginPath();
                ctx.arc(gx, gy, Math.max(1.2, step * 0.04), 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    function drawMlCoverPhoto(ctx, img, x, y, w, h, zoom = 1.04) {
        const iw = img.naturalWidth || img.width || 1;
        const ih = img.naturalHeight || img.height || 1;
        const baseScale = Math.max(w / iw, h / ih) * zoom;
        const dw = iw * baseScale;
        const dh = ih * baseScale;
        ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    }

    function getMlSlidePhotoUrl(item, slide, cardIdx) {
        if (!item || !slide || item.useCardPhotos === false) return '';
        if (slide.kind === 'closing' || slide.photoIdx === -1) return '';
        const list = Array.isArray(item.photoUrls) ? item.photoUrls.filter(Boolean) : [];
        if (list.length === 0) return '';
        const idx = (typeof slide.photoIdx === 'number' && slide.photoIdx >= 0) ? slide.photoIdx : cardIdx;
        return list[idx % list.length] || '';
    }

    function renderMlCardCanvas() {
        const item = getActiveItem();
        const canvas = document.getElementById('ml-card-canvas');
        if (!item || !canvas || !Array.isArray(item.cards) || item.cards.length === 0) return;
        const slide = item.cards[_mlCardIdx] || item.cards[0];
        const pal = getMlThemePalette(item.theme);
        const bt = getItemBrandTexts(item);
        const ctx = canvas.getContext('2d');
        const W = 1080, H = 1350;
        ctx.clearRect(0, 0, W, H);
        ctx.textBaseline = 'alphabetic';

        const slidePhotoUrl = getMlSlidePhotoUrl(item, slide, _mlCardIdx);
        const slidePhotoImg = slidePhotoUrl ? ensureMlPhotoLoaded(slidePhotoUrl, () => {
            if (_mlViewTab === 'card') renderMlCardCanvas();
        }) : null;

        if (slide.kind === 'cover' && slidePhotoImg) {
            // Luxury Real-Estate Photo Cover (Full-bleed Hero Property Photo + Spec Card)
            const grad = ctx.createLinearGradient(0, 0, W, H);
            grad.addColorStop(0, pal.bg0);
            grad.addColorStop(1, pal.bg2);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, W, H);

            // Top hero property photo (y: 0..690)
            const heroH = 690;
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, W, heroH);
            ctx.clip();
            drawMlCoverPhoto(ctx, slidePhotoImg, 0, 0, W, heroH, 1.03);
            const topScrim = ctx.createLinearGradient(0, 0, 0, 190);
            topScrim.addColorStop(0, 'rgba(6, 12, 24, 0.72)');
            topScrim.addColorStop(1, 'rgba(6, 12, 24, 0.0)');
            ctx.fillStyle = topScrim;
            ctx.fillRect(0, 0, W, 190);
            const botScrim = ctx.createLinearGradient(0, 340, 0, heroH);
            botScrim.addColorStop(0, 'rgba(6, 12, 24, 0.0)');
            botScrim.addColorStop(0.6, 'rgba(6, 12, 24, 0.70)');
            botScrim.addColorStop(1, 'rgba(6, 12, 24, 0.94)');
            ctx.fillStyle = botScrim;
            ctx.fillRect(0, 340, W, heroH - 340);
            ctx.restore();

            ctx.fillStyle = pal.accent;
            ctx.fillRect(0, 0, W, 14);

            ctx.textAlign = 'left';
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `800 26px ${FONT_STACK}`;
            if (bt.brandTop.trim()) ctx.fillText(bt.brandTop, 64, 78);

            ctx.textAlign = 'right';
            ctx.fillStyle = 'rgba(255,255,255,0.92)';
            ctx.font = `800 25px ${FONT_STACK}`;
            ctx.fillText(`${_mlCardIdx + 1} / ${item.cards.length}`, W - 64, 78);

            // Kicker pill on photo
            ctx.textAlign = 'left';
            ctx.font = `800 24px ${FONT_STACK}`;
            const kTxt = slide.kicker || '현장 실매물';
            const kW = Math.min(W - 128, ctx.measureText(kTxt).width + 48);
            ctx.fillStyle = 'rgba(11, 22, 40, 0.76)';
            drawRoundRect(ctx, 64, 108, kW, 48, 24);
            ctx.fill();
            ctx.strokeStyle = pal.accent;
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = pal.accentBright || '#FCD34D';
            ctx.fillText(kTxt, 88, 141);

            // Bold cover title over lower hero vignette
            ctx.font = `900 58px ${FONT_STACK}`;
            const titleLines = wrapCanvasLines(ctx, slide.title || '', W - 128, 3);
            let ty = heroH - 46 - (Math.max(1, titleLines.length) - 1) * 72;
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.6)';
            ctx.shadowBlur = 12;
            titleLines.forEach((line, idx) => {
                ctx.fillStyle = idx === titleLines.length - 1 ? (pal.light ? '#FDE68A' : pal.accentBright) : '#FFFFFF';
                ctx.fillText(line, 64, ty);
                ty += 72;
            });
            ctx.restore();

            // Highlight strip
            const hlY = heroH + 20;
            ctx.fillStyle = pal.accent;
            drawRoundRect(ctx, 64, hlY, W - 128, 66, 16);
            ctx.fill();
            ctx.fillStyle = pal.accentInk;
            ctx.font = `900 27px ${FONT_STACK}`;
            const hlL = wrapCanvasLines(ctx, slide.highlight || '', W - 180, 1);
            ctx.fillText(hlL[0] || '', 92, hlY + 43);

            // Compact spec summary card
            const boxY = hlY + 86;
            const boxH = H - boxY - 134;
            ctx.fillStyle = pal.darkBody ? 'rgba(24, 26, 34, 0.96)' : 'rgba(255, 255, 255, 0.97)';
            drawRoundRect(ctx, 64, boxY, W - 128, boxH, 22);
            ctx.fill();
            ctx.strokeStyle = pal.cardBorder;
            ctx.lineWidth = 2;
            ctx.stroke();

            const pts = (slide.points || []).slice(0, 4);
            const rowStep = Math.min(84, Math.floor((boxH - 36) / Math.max(1, pts.length)));
            let py = boxY + 52;
            pts.forEach((pt, pi) => {
                const parts = String(pt).split('|');
                const lbl = parts.length > 1 ? parts[0].trim() : `POINT ${pi + 1}`;
                const val = parts.length > 1 ? parts.slice(1).join('|').trim() : pt;

                ctx.fillStyle = pal.bar0;
                drawRoundRect(ctx, 92, py - 24, 10, 32, 5);
                ctx.fill();

                ctx.fillStyle = pal.lblColor;
                ctx.font = `800 22px ${FONT_STACK}`;
                ctx.fillText(lbl, 116, py - 2);

                ctx.fillStyle = pal.valColor;
                ctx.font = `800 24px ${FONT_STACK}`;
                const vL = wrapCanvasLines(ctx, val, W - 220, 1);
                ctx.fillText(vL[0] || '', 116, py + 30);

                if (pi < pts.length - 1) {
                    ctx.fillStyle = pal.darkBody ? '#2C2F3D' : '#E2E8F0';
                    ctx.fillRect(92, py + rowStep - 32, W - 184, 2);
                }
                py += rowStep;
            });

            ctx.fillStyle = pal.footBg;
            ctx.fillRect(0, H - 108, W, 108);
            ctx.fillStyle = pal.footText;
            ctx.font = `800 23px ${FONT_STACK}`;
            const tipL = wrapCanvasLines(ctx, slide.tip || bt.cardFooterLeft, W - 128, 1);
            ctx.fillText(tipL[0] || '', 64, H - 46);
            return;
        }

        if (slide.kind === 'cover' || slide.kind === 'closing') {
            if (pal.light) {
                // Light Gallery / Stationery Cover & Closing (ali_paper / warm_ivory / minimal_white / clean_frame)
                const grad = ctx.createLinearGradient(0, 0, W, H);
                grad.addColorStop(0, pal.bg0);
                grad.addColorStop(0.55, pal.bg1);
                grad.addColorStop(1, pal.bg2);
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, W, H);

                if (pal.dotGrid) drawMlDotGrid(ctx, W, H, 36);

                if (pal.insetBorder) {
                    ctx.save();
                    ctx.strokeStyle = pal.insetBorder;
                    ctx.lineWidth = 3;
                    drawRoundRect(ctx, 28, 28, W - 56, H - 56, 26);
                    ctx.stroke();
                    ctx.restore();
                }

                ctx.fillStyle = pal.accent;
                ctx.fillRect(0, 0, W, 14);

                ctx.textAlign = 'left';
                ctx.fillStyle = pal.lblColor;
                ctx.font = `800 28px ${FONT_STACK}`;
                if (bt.brandTop.trim()) ctx.fillText(bt.brandTop, 72, 92);

                ctx.textAlign = 'right';
                ctx.fillStyle = '#64748B';
                ctx.font = `700 26px ${FONT_STACK}`;
                ctx.fillText(`${_mlCardIdx + 1} / ${item.cards.length}`, W - 72, 92);

                ctx.textAlign = 'left';
                ctx.font = `800 26px ${FONT_STACK}`;
                const kW = Math.min(W - 144, ctx.measureText(slide.kicker || '').width + 54);
                ctx.fillStyle = pal.hlBg;
                drawRoundRect(ctx, 72, 138, kW, 56, 28);
                ctx.fill();
                ctx.strokeStyle = pal.hlBorder;
                ctx.lineWidth = 2;
                ctx.stroke();
                ctx.fillStyle = pal.hlInk;
                ctx.fillText(slide.kicker || '', 98, 175);

                ctx.font = `900 ${slide.kind === 'cover' ? 74 : 64}px ${FONT_STACK}`;
                const titleLines = wrapCanvasLines(ctx, slide.title || '', W - 144, 4);
                let ty = 285;
                titleLines.forEach((line, idx) => {
                    const isLastCover = slide.kind === 'cover' && idx === titleLines.length - 1;
                    if (pal.dotGrid && isLastCover) {
                        const lw = Math.min(W - 144, ctx.measureText(line).width + 24);
                        ctx.fillStyle = 'rgba(253, 224, 71, 0.72)';
                        drawRoundRect(ctx, 64, ty - 62, lw, 76, 12);
                        ctx.fill();
                    }
                    ctx.fillStyle = isLastCover ? (pal.dotGrid ? '#1C1917' : pal.accentBright) : pal.valColor;
                    ctx.fillText(line, 72, ty);
                    ty += (slide.kind === 'cover' ? 96 : 84);
                });

                const hlY = ty + 14;
                ctx.fillStyle = pal.hlBg;
                drawRoundRect(ctx, 72, hlY, W - 144, 72, 16);
                ctx.fill();
                ctx.strokeStyle = pal.hlBorder;
                ctx.lineWidth = 2.5;
                ctx.stroke();
                ctx.fillStyle = pal.hlInk;
                ctx.font = `900 29px ${FONT_STACK}`;
                ctx.fillText(slide.highlight || '', 100, hlY + 46);

                const boxY = hlY + 104;
                const boxH = H - boxY - 170;
                ctx.fillStyle = pal.cardBg;
                drawRoundRect(ctx, 72, boxY, W - 144, boxH, 24);
                ctx.fill();
                ctx.strokeStyle = pal.cardBorder;
                ctx.lineWidth = 2;
                ctx.stroke();

                const pts = slide.points || [];
                const rowStep = Math.min(88, Math.floor((boxH - 56) / Math.max(1, pts.length)));
                let py = boxY + 62;
                pts.forEach((pt, pi) => {
                    const parts = String(pt).split('|');
                    const lbl = parts.length > 1 ? parts[0].trim() : `POINT ${pi + 1}`;
                    const val = parts.length > 1 ? parts.slice(1).join('|').trim() : pt;

                    ctx.fillStyle = pal.bar0;
                    drawRoundRect(ctx, 104, py - 28, 12, 36, 6);
                    ctx.fill();

                    ctx.fillStyle = pal.lblColor;
                    ctx.font = `800 24px ${FONT_STACK}`;
                    ctx.fillText(lbl, 132, py - 2);

                    ctx.fillStyle = pal.valColor;
                    ctx.font = `700 25px ${FONT_STACK}`;
                    const valLines = wrapCanvasLines(ctx, val, W - 240, 2);
                    ctx.fillText(valLines[0] || '', 132, py + 32);
                    if (valLines[1]) ctx.fillText(valLines[1], 132, py + 60);

                    if (pi < pts.length - 1) {
                        ctx.fillStyle = pal.cardBorder;
                        ctx.fillRect(104, py + rowStep - 38, W - 208, 2);
                    }
                    py += rowStep;
                });

                ctx.fillStyle = pal.footBg;
                ctx.fillRect(0, H - 134, W, 134);
                ctx.fillStyle = pal.footText;
                ctx.font = `700 24px ${FONT_STACK}`;
                const tipLines = wrapCanvasLines(ctx, slide.tip || '', W - 144, 2);
                tipLines.forEach((tl, ti) => {
                    ctx.fillText(tl, 72, H - 82 + ti * 36);
                });
            } else {
                // Dark Editorial Cover & Closing
                const grad = ctx.createLinearGradient(0, 0, W, H);
                grad.addColorStop(0, pal.bg0);
                grad.addColorStop(0.6, pal.bg1);
                grad.addColorStop(1, pal.bg2);
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, W, H);

                const rg = ctx.createRadialGradient(W * 0.85, H * 0.14, 30, W * 0.85, H * 0.14, 520);
                rg.addColorStop(0, `rgba(${pal.glowRgb}, 0.24)`);
                rg.addColorStop(1, `rgba(${pal.glowRgb}, 0)`);
                ctx.fillStyle = rg;
                ctx.fillRect(0, 0, W, H);

                if (pal.insetBorder) {
                    ctx.save();
                    ctx.strokeStyle = pal.insetBorder;
                    ctx.lineWidth = 2.5;
                    drawRoundRect(ctx, 28, 30, W - 56, H - 180, 22);
                    ctx.stroke();
                    ctx.restore();
                }

                ctx.fillStyle = pal.accent;
                ctx.fillRect(0, 0, W, 16);

                ctx.textAlign = 'left';
                ctx.fillStyle = pal.accentBright;
                ctx.font = `800 28px ${FONT_STACK}`;
                if (bt.brandTop.trim()) ctx.fillText(bt.brandTop, 72, 92);

                ctx.textAlign = 'right';
                ctx.fillStyle = 'rgba(255,255,255,0.75)';
                ctx.font = `700 26px ${FONT_STACK}`;
                ctx.fillText(`${_mlCardIdx + 1} / ${item.cards.length}`, W - 72, 92);

                ctx.textAlign = 'left';
                ctx.font = `800 26px ${FONT_STACK}`;
                const kW = Math.min(W - 144, ctx.measureText(slide.kicker || '').width + 54);
                ctx.fillStyle = `rgba(${pal.glowRgb}, 0.18)`;
                drawRoundRect(ctx, 72, 138, kW, 56, 28);
                ctx.fill();
                ctx.strokeStyle = pal.accentBright;
                ctx.lineWidth = 2;
                ctx.stroke();
                ctx.fillStyle = pal.accentBright;
                ctx.fillText(slide.kicker || '', 98, 175);

                ctx.font = `900 ${slide.kind === 'cover' ? 74 : 64}px ${FONT_STACK}`;
                const titleLines = wrapCanvasLines(ctx, slide.title || '', W - 144, 4);
                let ty = 285;
                titleLines.forEach((line, idx) => {
                    ctx.fillStyle = (slide.kind === 'cover' && idx === titleLines.length - 1) ? pal.accentBright : '#FFFFFF';
                    ctx.fillText(line, 72, ty);
                    ty += (slide.kind === 'cover' ? 96 : 84);
                });

                const hlY = ty + 14;
                ctx.fillStyle = pal.accent;
                drawRoundRect(ctx, 72, hlY, W - 144, 72, 16);
                ctx.fill();
                ctx.fillStyle = pal.accentInk;
                ctx.font = `900 29px ${FONT_STACK}`;
                ctx.fillText(slide.highlight || '', 100, hlY + 46);

                const boxY = hlY + 104;
                const boxH = H - boxY - 170;
                ctx.fillStyle = pal.darkBody ? 'rgba(24, 26, 34, 0.96)' : 'rgba(255, 255, 255, 0.96)';
                drawRoundRect(ctx, 72, boxY, W - 144, boxH, 24);
                ctx.fill();
                if (pal.darkBody) {
                    ctx.strokeStyle = pal.cardBorder;
                    ctx.lineWidth = 2;
                    ctx.stroke();
                }

                const pts = slide.points || [];
                const rowStep = Math.min(88, Math.floor((boxH - 56) / Math.max(1, pts.length)));
                let py = boxY + 62;
                pts.forEach((pt, pi) => {
                    const parts = String(pt).split('|');
                    const lbl = parts.length > 1 ? parts[0].trim() : `POINT ${pi + 1}`;
                    const val = parts.length > 1 ? parts.slice(1).join('|').trim() : pt;

                    ctx.fillStyle = pal.bar0;
                    drawRoundRect(ctx, 104, py - 28, 12, 36, 6);
                    ctx.fill();

                    ctx.fillStyle = pal.lblColor;
                    ctx.font = `800 24px ${FONT_STACK}`;
                    ctx.fillText(lbl, 132, py - 2);

                    ctx.fillStyle = pal.valColor;
                    ctx.font = `700 25px ${FONT_STACK}`;
                    const valLines = wrapCanvasLines(ctx, val, W - 240, 2);
                    ctx.fillText(valLines[0] || '', 132, py + 32);
                    if (valLines[1]) ctx.fillText(valLines[1], 132, py + 60);

                    if (pi < pts.length - 1) {
                        ctx.fillStyle = pal.darkBody ? '#2C2F3D' : '#E2E8F0';
                        ctx.fillRect(104, py + rowStep - 38, W - 208, 2);
                    }
                    py += rowStep;
                });

                ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
                ctx.fillRect(0, H - 134, W, 134);
                ctx.fillStyle = '#F8FAFC';
                ctx.font = `700 24px ${FONT_STACK}`;
                const tipLines = wrapCanvasLines(ctx, slide.tip || '', W - 144, 2);
                tipLines.forEach((tl, ti) => {
                    ctx.fillText(tl, 72, H - 82 + ti * 36);
                });
            }
        } else {
            // Content Slide (01 ~ 06) — supports framed real property photo banner!
            const hasContentPhoto = Boolean(slidePhotoImg);
            ctx.fillStyle = pal.pageBg;
            ctx.fillRect(0, 0, W, H);
            if (pal.dotGrid) drawMlDotGrid(ctx, W, H, 36);

            const hdrH = hasContentPhoto ? 256 : 390;
            const hGrad = ctx.createLinearGradient(0, 0, W, hdrH);
            hGrad.addColorStop(0, pal.hdr0);
            hGrad.addColorStop(1, pal.hdr1);
            ctx.fillStyle = hGrad;
            ctx.fillRect(0, 0, W, hdrH);
            if (pal.light) {
                if (pal.dotGrid) drawMlDotGrid(ctx, W, hdrH, 36);
                ctx.fillStyle = pal.cardBorder;
                ctx.fillRect(0, hdrH - 2, W, 2);
            }

            ctx.fillStyle = pal.accent;
            ctx.fillRect(0, 0, W, 14);

            ctx.fillStyle = pal.accent;
            drawRoundRect(ctx, 72, hasContentPhoto ? 44 : 62, 76, 52, 14);
            ctx.fill();
            ctx.textAlign = 'center';
            ctx.fillStyle = pal.accentInk;
            ctx.font = `900 30px ${FONT_STACK}`;
            ctx.fillText(slide.badgeNo || String(_mlCardIdx).padStart(2, '0'), 110, hasContentPhoto ? 81 : 101);

            ctx.textAlign = 'left';
            ctx.fillStyle = pal.kickerText;
            ctx.font = `800 25px ${FONT_STACK}`;
            ctx.fillText(slide.kicker || '', 168, hasContentPhoto ? 80 : 99);

            ctx.textAlign = 'right';
            ctx.fillStyle = pal.light ? '#64748B' : 'rgba(255,255,255,0.75)';
            ctx.font = `700 25px ${FONT_STACK}`;
            ctx.fillText(`${_mlCardIdx + 1} / ${item.cards.length}`, W - 72, hasContentPhoto ? 80 : 99);

            ctx.textAlign = 'left';
            ctx.fillStyle = pal.light ? pal.valColor : '#FFFFFF';
            ctx.font = `900 ${hasContentPhoto ? 48 : 60}px ${FONT_STACK}`;
            const titleLines = wrapCanvasLines(ctx, slide.title || '', W - 144, 2);
            let ty = hasContentPhoto ? 158 : 205;
            titleLines.forEach(line => {
                ctx.fillText(line, 72, ty);
                ty += hasContentPhoto ? 62 : 78;
            });

            if (hasContentPhoto) {
                // Crisp full-color property photo banner (x=72, y=274, w=936, h=296)
                const pX = 72, pY = 274, pW = W - 144, pH = 296;
                ctx.save();
                drawRoundRect(ctx, pX, pY, pW, pH, 22);
                ctx.clip();
                drawMlCoverPhoto(ctx, slidePhotoImg, pX, pY, pW, pH, 1.03);
                ctx.restore();
                ctx.strokeStyle = pal.cardBorder;
                ctx.lineWidth = 3;
                drawRoundRect(ctx, pX, pY, pW, pH, 22);
                ctx.stroke();

                // Small corner badge
                ctx.save();
                ctx.fillStyle = 'rgba(11, 22, 40, 0.72)';
                drawRoundRect(ctx, pX + pW - 186, pY + 16, 170, 38, 19);
                ctx.fill();
                ctx.fillStyle = '#FFFFFF';
                ctx.font = `800 20px ${FONT_STACK}`;
                ctx.textAlign = 'center';
                ctx.fillText('📸 현장 실사진', pX + pW - 101, pY + 42);
                ctx.restore();
            }

            const hlY = hasContentPhoto ? 588 : 344;
            const hlH = hasContentPhoto ? 68 : 84;
            ctx.fillStyle = pal.hlBg;
            drawRoundRect(ctx, 72, hlY, W - 144, hlH, 18);
            ctx.fill();
            ctx.strokeStyle = pal.hlBorder;
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.fillStyle = pal.hlInk;
            ctx.font = `900 ${hasContentPhoto ? 26 : 29}px ${FONT_STACK}`;
            const hlLines = wrapCanvasLines(ctx, slide.highlight || '', W - 196, 1);
            ctx.fillText(hlLines[0] || '', 102, hlY + (hasContentPhoto ? 44 : 52));

            const pts = (slide.points || []).slice(0, hasContentPhoto ? 4 : 6);
            let cardY = hasContentPhoto ? 672 : 460;
            const availH = hasContentPhoto ? 386 : 575;
            const gap = hasContentPhoto ? 14 : 20;
            const itemH = Math.floor((availH - gap * Math.max(0, pts.length - 1)) / Math.max(1, pts.length));

            pts.forEach((pt, idx) => {
                const parts = String(pt).split('|');
                const lbl = parts.length > 1 ? parts[0].trim() : `핵심 ${idx + 1}`;
                const val = parts.length > 1 ? parts.slice(1).join('|').trim() : pt;

                ctx.fillStyle = pal.cardBg;
                drawRoundRect(ctx, 72, cardY, W - 144, itemH, 18);
                ctx.fill();
                ctx.strokeStyle = pal.cardBorder;
                ctx.lineWidth = 2;
                ctx.stroke();

                ctx.fillStyle = idx === 0 ? pal.bar0 : pal.bar1;
                drawRoundRect(ctx, 72, cardY, 14, itemH, 7);
                ctx.fill();

                if (hasContentPhoto && itemH < 105) {
                    ctx.fillStyle = pal.lblColor;
                    ctx.font = `800 22px ${FONT_STACK}`;
                    ctx.fillText(lbl, 108, cardY + 33);
                    ctx.fillStyle = pal.valColor;
                    ctx.font = `800 25px ${FONT_STACK}`;
                    const vLines = wrapCanvasLines(ctx, val, W - 210, 1);
                    ctx.fillText(vLines[0] || '', 108, cardY + 67);
                } else {
                    ctx.fillStyle = pal.lblColor;
                    ctx.font = `800 24px ${FONT_STACK}`;
                    ctx.fillText(lbl, 114, cardY + 44);
                    ctx.fillStyle = pal.valColor;
                    ctx.font = `800 28px ${FONT_STACK}`;
                    const vLines = wrapCanvasLines(ctx, val, W - 216, 2);
                    vLines.forEach((vl, vi) => {
                        ctx.fillText(vl, 114, cardY + 84 + vi * 35);
                    });
                }

                cardY += itemH + gap;
            });

            const tipY = hasContentPhoto ? 1076 : 1062;
            const tipH = hasContentPhoto ? 142 : 146;
            ctx.fillStyle = pal.tipBg;
            drawRoundRect(ctx, 72, tipY, W - 144, tipH, 20);
            ctx.fill();
            ctx.strokeStyle = pal.tipBorder;
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.fillStyle = pal.tipTitle;
            ctx.font = `900 24px ${FONT_STACK}`;
            if (bt.tipTitle.trim()) ctx.fillText(bt.tipTitle, 104, tipY + 42);

            ctx.fillStyle = pal.tipText;
            ctx.font = `700 23px ${FONT_STACK}`;
            const tipLines = wrapCanvasLines(ctx, slide.tip || '', W - 210, 2);
            const tipStartY = bt.tipTitle.trim() ? (tipY + 80) : (tipY + 58);
            tipLines.forEach((tl, ti) => {
                ctx.fillText(tl, 104, tipStartY + ti * 33);
            });

            ctx.fillStyle = pal.footBg;
            ctx.fillRect(0, H - 96, W, 96);
            ctx.fillStyle = pal.footText;
            ctx.font = `800 24px ${FONT_STACK}`;
            ctx.textAlign = 'left';
            if (bt.cardFooterLeft.trim()) ctx.fillText(bt.cardFooterLeft, 72, H - 40);
            ctx.textAlign = 'right';
            ctx.fillStyle = pal.footAccent;
            if (bt.cardFooterRight.trim()) ctx.fillText(bt.cardFooterRight, W - 72, H - 40);
            ctx.textAlign = 'left';
        }
    }

    // 9:16 Reels Motion Renderer inside Library Viewer (Full 15-Theme Sync + Photo Support)
    function getMlReelsTotalDur(scenes) {
        return Math.max(1, (scenes || []).reduce((s, sc) => s + (Number(sc.duration) || 4), 0));
    }

    function getMlReelSceneStart(scenes, idx) {
        let t = 0;
        for (let i = 0; i < idx && i < scenes.length; i++) t += Number(scenes[i].duration) || 4;
        return t;
    }

    function getMlReelSceneAt(scenes, t) {
        let acc = 0;
        for (let i = 0; i < scenes.length; i++) {
            const d = Number(scenes[i].duration) || 4;
            if (t < acc + d || i === scenes.length - 1) {
                return { scene: scenes[i], idx: i, localT: Math.max(0, t - acc), dur: d };
            }
            acc += d;
        }
        return null;
    }

    function renderMlReelFrame(timeSec) {
        const item = getActiveItem();
        const canvas = document.getElementById('ml-reels-canvas');
        if (!item || !canvas || !Array.isArray(item.reelsScenes) || item.reelsScenes.length === 0) return;

        const W = _mlReelQuality === 'fhd' ? 1080 : 720;
        const H = _mlReelQuality === 'fhd' ? 1920 : 1280;
        if (canvas.width !== W || canvas.height !== H) {
            canvas.width = W;
            canvas.height = H;
        }
        const scale = W / 720;
        const ctx = canvas.getContext('2d');
        const pal = getMlThemePalette(item.theme);
        const bt = getItemBrandTexts(item);
        const scenes = item.reelsScenes;
        const totalDur = getMlReelsTotalDur(scenes);
        const clampedT = Math.max(0, Math.min(totalDur, timeSec));
        const hit = getMlReelSceneAt(scenes, clampedT);
        if (!hit) return;

        const { scene, idx, localT, dur } = hit;
        const prog = Math.min(1, localT / Math.max(0.1, dur));
        const ease = 1 - Math.pow(1 - Math.min(1, localT / 0.42), 3);

        ctx.textBaseline = 'alphabetic';

        // Background: theme gradient (+ optional listing photo backdrop if saved with photoUrls)
        const bg = ctx.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, pal.bg0);
        bg.addColorStop(0.55, pal.bg1);
        bg.addColorStop(1, pal.bg2);
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        if (pal.dotGrid) drawMlDotGrid(ctx, W, H, 30 * scale);

        const photoUrls = Array.isArray(item.photoUrls) ? item.photoUrls.filter(Boolean) : [];
        const photoUrl = (scene.type !== 'legal' && scene.photoIdx !== -1 && photoUrls.length > 0)
            ? photoUrls[(typeof scene.photoIdx === 'number' && scene.photoIdx >= 0 ? scene.photoIdx : idx) % photoUrls.length]
            : '';
        const photoImg = photoUrl ? ensureMlPhotoLoaded(photoUrl, () => {
            if (_mlViewTab === 'reels' && !_mlReelPlaying) renderMlReelFrame(clampedT);
        }) : null;

        if (photoImg && !pal.light) {
            ctx.save();
            ctx.globalAlpha = 0.22;
            drawMlCoverPhoto(ctx, photoImg, 0, 0, W, H, 1.08 + prog * 0.04);
            ctx.restore();
            const scrim = ctx.createLinearGradient(0, 0, 0, H);
            scrim.addColorStop(0, 'rgba(6, 12, 24, 0.72)');
            scrim.addColorStop(0.5, 'rgba(6, 12, 24, 0.56)');
            scrim.addColorStop(1, 'rgba(6, 12, 24, 0.90)');
            ctx.fillStyle = scrim;
            ctx.fillRect(0, 0, W, H);
        } else if (!pal.light) {
            const gx = W * (0.2 + 0.6 * ((idx % 2 === 0) ? prog : (1 - prog)));
            const gy = H * (0.24 + 0.08 * Math.sin(prog * Math.PI));
            const glow = ctx.createRadialGradient(gx, gy, 20 * scale, gx, gy, 420 * scale);
            glow.addColorStop(0, `rgba(${pal.glowRgb}, 0.25)`);
            glow.addColorStop(1, `rgba(${pal.glowRgb}, 0)`);
            ctx.fillStyle = glow;
            ctx.fillRect(0, 0, W, H);
        }

        if (pal.insetBorder) {
            ctx.save();
            ctx.strokeStyle = pal.insetBorder;
            ctx.lineWidth = 1.6 * scale;
            drawRoundRect(ctx, 22 * scale, 34 * scale, W - 44 * scale, H - 68 * scale, 18 * scale);
            ctx.stroke();
            ctx.restore();
        }

        // Progress Bar
        ctx.fillStyle = pal.light ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255,255,255,0.18)';
        ctx.fillRect(36 * scale, 54 * scale, W - 72 * scale, 6 * scale);
        ctx.fillStyle = pal.light ? pal.bar0 : pal.accent;
        ctx.fillRect(36 * scale, 54 * scale, (W - 72 * scale) * (clampedT / totalDur), 6 * scale);

        ctx.textAlign = 'left';
        ctx.fillStyle = pal.light ? pal.lblColor : pal.accentBright;
        ctx.font = `800 ${Math.round(20 * scale)}px ${FONT_STACK}`;
        if (bt.brandTop.trim()) ctx.fillText(bt.brandTop, 42 * scale, 102 * scale);

        ctx.textAlign = 'right';
        ctx.fillStyle = pal.light ? '#64748B' : 'rgba(255,255,255,0.75)';
        ctx.font = `700 ${Math.round(18 * scale)}px ${FONT_STACK}`;
        ctx.fillText(`컷 ${idx + 1}/${scenes.length}`, W - 42 * scale, 102 * scale);

        const offsetY = (1 - ease) * 30 * scale;
        ctx.save();
        ctx.globalAlpha = ease;

        // Show crisp full-color property photo showcase frame in BOTH dark & light themes!
        const showPhotoFrame = Boolean(photoImg);
        if (showPhotoFrame) {
            const pX = 42 * scale, pY = 128 * scale, pW = W - 84 * scale, pH = 344 * scale;
            ctx.save();
            drawRoundRect(ctx, pX, pY, pW, pH, 22 * scale);
            ctx.clip();
            drawMlCoverPhoto(ctx, photoImg, pX, pY, pW, pH, 1.03 + prog * 0.06);
            ctx.restore();
            ctx.strokeStyle = pal.light ? pal.cardBorder : pal.accent;
            ctx.lineWidth = (pal.light ? 2 : 2.5) * scale;
            drawRoundRect(ctx, pX, pY, pW, pH, 22 * scale);
            ctx.stroke();
        }

        const badgeY = (showPhotoFrame ? 492 : 230) * scale + offsetY;
        ctx.textAlign = 'center';
        ctx.font = `800 ${Math.round(23 * scale)}px ${FONT_STACK}`;
        const badgeTxt = scene.badge || `컷 #${idx + 1}`;
        const bw = Math.min(W - 88 * scale, ctx.measureText(badgeTxt).width + 52 * scale);
        ctx.fillStyle = pal.light ? pal.hlBg : pal.accent;
        drawRoundRect(ctx, (W - bw) / 2, badgeY, bw, 52 * scale, 26 * scale);
        ctx.fill();
        if (pal.light) {
            ctx.strokeStyle = pal.hlBorder;
            ctx.lineWidth = 1.6 * scale;
            ctx.stroke();
        }
        ctx.fillStyle = pal.light ? pal.hlInk : pal.accentInk;
        ctx.fillText(badgeTxt, W / 2, badgeY + 34 * scale);

        const statLabel = scene.bigStat || scene.eyebrow || '';
        if (statLabel && !showPhotoFrame) {
            const zoomStat = 0.94 + 0.06 * ease;
            ctx.save();
            ctx.translate(W / 2, 392 * scale + offsetY);
            ctx.scale(zoomStat, zoomStat);
            ctx.font = `900 ${Math.round(50 * scale)}px ${FONT_STACK}`;
            if (pal.dotGrid) {
                const sw = Math.min(W - 96 * scale, ctx.measureText(statLabel).width + 32 * scale);
                ctx.fillStyle = 'rgba(253, 224, 71, 0.78)';
                drawRoundRect(ctx, -sw / 2, -46 * scale, sw, 58 * scale, 10 * scale);
                ctx.fill();
                ctx.fillStyle = '#1C1917';
            } else {
                ctx.fillStyle = pal.accentBright;
            }
            ctx.fillText(statLabel, 0, 0);
            ctx.restore();
        }

        const cardTop = showPhotoFrame ? 560 * scale : (statLabel ? 470 * scale : 350 * scale);
        const cardH = showPhotoFrame ? 352 * scale : (statLabel ? 390 * scale : 490 * scale);
        ctx.fillStyle = pal.darkBody ? 'rgba(24, 26, 34, 0.94)' : (pal.light ? pal.cardBg : 'rgba(255, 255, 255, 0.96)');
        drawRoundRect(ctx, 42 * scale, cardTop + offsetY, W - 84 * scale, cardH, 28 * scale);
        ctx.fill();
        if (pal.light || pal.darkBody) {
            ctx.strokeStyle = pal.cardBorder;
            ctx.lineWidth = 2 * scale;
            ctx.stroke();
        }

        ctx.fillStyle = pal.valColor;
        ctx.font = `900 ${Math.round(35 * scale)}px ${FONT_STACK}`;
        const hLines = wrapCanvasLines(ctx, scene.headline || '', W - 144 * scale, 3);
        let hy = cardTop + 82 * scale + offsetY;
        hLines.forEach(line => {
            ctx.fillText(line, W / 2, hy);
            hy += 50 * scale;
        });

        ctx.fillStyle = pal.light ? pal.bar0 : pal.accent;
        ctx.fillRect((W - 120 * scale) / 2, hy + 6 * scale, 120 * scale, 5 * scale);

        ctx.fillStyle = pal.darkBody ? '#D6D3CD' : (pal.light ? pal.tipText : '#334155');
        ctx.font = `700 ${Math.round(22 * scale)}px ${FONT_STACK}`;
        const sLines = wrapCanvasLines(ctx, scene.subtext || '', W - 150 * scale, 6);
        let sy = hy + 48 * scale;
        sLines.forEach(line => {
            ctx.fillText(line, W / 2, sy);
            sy += 33 * scale;
        });
        ctx.restore();

        // Bottom caption bar
        const capTxt = scene.script || scene.headline || '';
        ctx.fillStyle = pal.light ? pal.footBg : 'rgba(0, 0, 0, 0.56)';
        drawRoundRect(ctx, 36 * scale, 938 * scale, W - 72 * scale, 152 * scale, 22 * scale);
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = pal.light ? pal.footText : '#FFFFFF';
        ctx.font = `700 ${Math.round(21 * scale)}px ${FONT_STACK}`;
        const capLines = wrapCanvasLines(ctx, capTxt, W - 124 * scale, 3);
        let cy = 984 * scale;
        capLines.forEach(line => {
            ctx.fillText(line, W / 2, cy);
            cy += 33 * scale;
        });

        ctx.fillStyle = pal.light ? pal.lblColor : 'rgba(255,255,255,0.78)';
        ctx.font = `700 ${Math.round(17 * scale)}px ${FONT_STACK}`;
        if (bt.reelsFooter.trim()) ctx.fillText(bt.reelsFooter, W / 2, 1146 * scale);

        const readout = document.getElementById('ml-reels-time');
        if (readout) readout.textContent = `${clampedT.toFixed(1)}초 / ${totalDur.toFixed(1)}초 · ${pal.label}`;
    }

    // =========================================================================
    // UI RENDERING: LIST + STUDIO DETAIL VIEWER
    // =========================================================================
    async function mountMediaLibraryTool(containerId) {
        _mlContainerId = containerId || 'bs-medialib-mount';
        const root = document.getElementById(_mlContainerId);
        if (!root) return;

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-5 overflow-x-hidden">
                <!-- Header -->
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-1.5 mb-1">
                            <span class="px-2.5 py-0.5 rounded-full bg-[#0B2545] text-amber-300 text-[11px] font-black">☁️ GitHub 클라우드 자동 동기화</span>
                            <span class="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#003891] border border-blue-200 text-[11px] font-extrabold">PC · 스마트폰 어디서나 열람 &amp; 다운로드</span>
                            <span id="ml-font-status" class="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-extrabold">Pretendard 확인 중...</span>
                        </div>
                        <h3 class="font-black text-base sm:text-xl text-[#0B2545] dark:text-white">
                            🗂️ 카드뉴스 · 9:16 릴스 · 매물 사진·영상 통합 보관함
                        </h3>
                        <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
                            보관된 카드뉴스·9:16 릴스·매물 원본 사진·동영상을 한 곳에서 바로 열람·수정·다운로드할 수 있습니다.
                        </p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 shrink-0">
                        <button type="button" onclick="window.mlRefreshLibrary()" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold cursor-pointer">🔄 최신 불러오기</button>
                        <button type="button" onclick="window.mlCreateBlankBundle()" class="px-3.5 py-2 rounded-xl bg-[#003891] hover:bg-blue-800 text-white text-xs font-black cursor-pointer shadow-xs">+ 새 카드·릴스 세트 추가</button>
                        <a href="cardnews.html" target="_blank" rel="noopener noreferrer" class="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black">🎨 매물 카드뉴스 열기 ↗</a>
                    </div>
                </div>

                <!-- Quick Listing Photo & Video Lookup Bar -->
                <div class="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/80 via-white to-amber-50/50 p-3.5 sm:p-4 space-y-3 min-w-0">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
                        <div class="min-w-0">
                            <div class="text-xs sm:text-sm font-black text-[#0B2545]">📸 매물 사진 · 동영상 바로 꺼내기</div>
                            <p class="text-[11px] sm:text-xs text-slate-600 mt-0.5">매물번호(예: 1860, 1859, 1572, 5537)나 제목을 입력하면 등록된 원본 사진·MP4·유튜브 영상을 즉시 확인·저장하거나 보관함에 담을 수 있습니다.</p>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0 w-full sm:w-auto">
                            <input id="ml-quick-prop-input" type="text" onkeydown="if(event.key==='Enter'){event.preventDefault();window.mlLookupListingMedia();}" placeholder="매물번호·제목 (예: 1860)" class="flex-1 sm:w-48 min-w-0 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs sm:text-sm font-bold px-3 py-2" />
                            <button type="button" onclick="window.mlLookupListingMedia()" class="px-3.5 py-2 rounded-xl bg-[#0B2545] hover:bg-[#003891] text-white text-xs font-black cursor-pointer shrink-0">🔍 조회</button>
                        </div>
                    </div>
                    <div id="ml-quick-media-shortcuts" class="flex flex-wrap items-center gap-1.5 empty:hidden"></div>
                    <div id="ml-quick-media-box" class="hidden"></div>
                </div>

                <!-- Filters & Search -->
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0">
                    <div id="ml-filter-pills" class="flex flex-wrap gap-1.5"></div>
                    <input id="ml-search-input" type="text" oninput="window.mlSetSearch(this.value)" placeholder="제목·태그·매물번호 검색..." class="w-full sm:w-64 rounded-xl border-slate-300 bg-slate-50 focus:bg-white text-slate-900 text-xs sm:text-sm font-bold px-3 py-2" />
                </div>

                <!-- Saved Items List -->
                <div id="ml-list-container" class="space-y-3">
                    <div class="py-10 text-center text-sm font-bold text-slate-400">보관함 목록을 불러오는 중입니다...</div>
                </div>

                <!-- Interactive Detail Viewer Panel (shown when an item is opened) -->
                <div id="ml-detail-viewer" class="hidden border-t-2 border-[#003891]/20 pt-5 space-y-4"></div>
            </div>
        `;

        await loadMediaLibrary(false);
        renderQuickMediaShortcuts();
        renderMediaLibraryList();
        _mlMounted = true;
        ensureMlPretendardFonts();
        if (_mlPendingOpen) {
            const req = _mlPendingOpen;
            _mlPendingOpen = null;
            window.mlOpenItem(req.itemId, req.viewTab || 'card');
        }
    }
    window.mountMediaLibraryTool = mountMediaLibraryTool;

    function renderQuickMediaShortcuts() {
        const el = document.getElementById('ml-quick-media-shortcuts');
        if (!el || !Array.isArray(_mlPostsCache) || _mlPostsCache.length === 0) return;
        const withVid = [];
        const recentPhotos = [];
        for (let i = 0; i < _mlPostsCache.length; i++) {
            const p = _mlPostsCache[i];
            if (!p) continue;
            const media = extractMlPostMedia(p);
            const no = getMlPostPropNo(p);
            if (!no) continue;
            if (media.videos.length > 0 && withVid.length < 3) {
                withVid.push({ no, photos: media.photos.length, videos: media.videos.length });
            } else if (media.photos.length > 0 && recentPhotos.length < 3) {
                recentPhotos.push({ no, photos: media.photos.length, videos: 0 });
            }
            if (withVid.length >= 3 && recentPhotos.length >= 3) break;
        }
        const chips = [...recentPhotos, ...withVid];
        if (chips.length === 0) return;
        el.innerHTML = `<span class="text-[11px] font-extrabold text-slate-500">빠른 불러오기:</span>` + chips.map(c => `
            <button type="button" onclick="window.mlLookupListingMedia('${mlEsc(c.no)}')" class="px-2.5 py-1 rounded-lg bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-[11px] font-extrabold text-slate-700 cursor-pointer">
                #${mlEsc(c.no)} (${c.videos > 0 ? `🎥${c.videos}·` : ''}📸${c.photos})
            </button>
        `).join('');
    }

    function getAllMergedItems() {
        const syncedCnIds = new Set();
        _mlItems.forEach(x => {
            if (x && x.sourceProjectId) syncedCnIds.add(String(x.sourceProjectId));
            if (x && typeof x.id === 'string' && x.id.startsWith('ml_cn_')) {
                syncedCnIds.add(x.id.slice(3));
            }
        });
        const uniqueCnItems = _cnItems.filter(cn => !syncedCnIds.has(String(cn.id)));
        return [..._mlItems.map(x => Object.assign({ source: 'media_library' }, x)), ...uniqueCnItems]
            .sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));
    }

    function renderMediaLibraryList() {
        const pillsEl = document.getElementById('ml-filter-pills');
        const listEl = document.getElementById('ml-list-container');
        if (!pillsEl || !listEl) return;

        const all = getAllMergedItems();
        const cntBundle = all.filter(x => x.kind === 'bundle').length;
        const cntReels = all.filter(x => x.kind === 'reels').length;
        const cntCn = all.filter(x => x.kind === 'cardnews').length;
        const cntDraft = all.filter(x => x.source === 'media_library' && x.status !== 'published').length;
        const cntPub = all.filter(x => x.source === 'media_library' && x.status === 'published').length;

        const filters = [
            { id: 'all', label: `전체 (${all.length})` },
            { id: 'bundle', label: `🎨+🎬 올인원 (${cntBundle})` },
            { id: 'reels', label: `🎬 릴스 (${cntReels})` },
            { id: 'cardnews', label: `🎨 매물 카드뉴스 (${cntCn})` },
            { id: 'draft', label: `📝 미발행 (${cntDraft})` },
            { id: 'published', label: `✅ 업로드 완료 (${cntPub})` }
        ];
        pillsEl.innerHTML = filters.map(f => `
            <button type="button" onclick="window.mlSetFilter('${f.id}')" class="px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition border ${_mlFilter === f.id ? 'bg-[#0B2545] text-white border-[#0B2545]' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}">
                ${mlEsc(f.label)}
            </button>
        `).join('');

        const q = _mlSearch.trim().toLowerCase();
        const filtered = all.filter(it => {
            if (_mlFilter === 'bundle' && it.kind !== 'bundle') return false;
            if (_mlFilter === 'reels' && it.kind !== 'reels') return false;
            if (_mlFilter === 'cardnews' && it.kind !== 'cardnews') return false;
            if (_mlFilter === 'draft' && !(it.source === 'media_library' && it.status !== 'published')) return false;
            if (_mlFilter === 'published' && !(it.source === 'media_library' && it.status === 'published')) return false;
            if (q) {
                const hay = `${it.title || ''} ${it.subtitle || ''} ${it.category || ''} ${(it.tags || []).join(' ')} ${it.propNo || ''} ${it.listingNo || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        if (filtered.length === 0) {
            listEl.innerHTML = `
                <div class="p-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-center space-y-2">
                    <div class="text-sm font-black text-slate-700">조건에 맞는 보관 항목이 없습니다.</div>
                    <p class="text-xs text-slate-500">9:16 릴스 스튜디오에서 영상을 만들거나 [+ 새 카드·릴스 세트 추가]를 누르면 여기에 자동으로 쌓입니다.</p>
                </div>
            `;
            return;
        }

        listEl.innerHTML = `<div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">${filtered.map(it => {
            const isActive = String(_mlActiveId) === String(it.id);
            const isCnOnly = it.source === 'cardnews_json';
            const hasCards = Array.isArray(it.cards) && it.cards.length > 0;
            const hasReels = Array.isArray(it.reelsScenes) && it.reelsScenes.length > 0;
            const hasCopies = it.copies && (it.copies.instagram || it.copies.threads || it.copies.blog);
            const photos = Array.isArray(it.photoUrls) ? it.photoUrls.filter(Boolean) : (it.coverThumb ? [it.coverThumb] : []);
            const videos = Array.isArray(it.videoUrls) ? it.videoUrls.filter(Boolean) : [];
            const mediaTotal = photos.length + videos.length;
            const isPub = it.status === 'published';

            const kindBadge = it.kind === 'bundle'
                ? '<span class="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[11px] font-black">🎨+🎬 카드뉴스·릴스 올인원</span>'
                : it.kind === 'reels'
                    ? '<span class="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[11px] font-black">🎬 9:16 릴스</span>'
                    : '<span class="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-black">🎨 매물 카드뉴스</span>';

            const miniStripHtml = photos.length > 0 ? `
                <div class="grid grid-cols-4 gap-1.5 pt-1">
                    ${photos.slice(0, 4).map((u, pi) => `
                        <button type="button" onclick="window.mlOpenItem('${mlEsc(it.id)}', 'media')" class="relative aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer group p-0" title="매물 사진·영상 전체 보기">
                            <img src="${mlEsc(u)}" alt="" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition" />
                            ${pi === 3 && photos.length > 4 ? `<span class="absolute inset-0 bg-slate-950/60 text-white text-xs font-black flex items-center justify-center">+${photos.length - 4}</span>` : ''}
                        </button>
                    `).join('')}
                </div>
            ` : '';

            return `
                <div class="rounded-2xl border-2 ${isActive ? 'border-[#003891] bg-blue-50/40 shadow-md' : 'border-slate-200 bg-white hover:border-slate-300'} p-4 flex flex-col justify-between gap-3 transition min-w-0">
                    <div class="space-y-2 min-w-0">
                        <div class="flex flex-wrap items-center justify-between gap-1.5">
                            <div class="flex flex-wrap items-center gap-1.5">
                                ${kindBadge}
                                <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold">${mlEsc(it.category || '')}</span>
                            </div>
                            ${!isCnOnly ? `
                                <button type="button" onclick="window.mlToggleStatus('${mlEsc(it.id)}')" class="px-2 py-0.5 rounded-full text-[11px] font-black cursor-pointer border ${isPub ? 'bg-emerald-50 text-emerald-700 border-emerald-300' : 'bg-amber-50 text-amber-800 border-amber-300'}" title="클릭해서 발행 상태를 전환합니다">
                                    ${isPub ? '✅ 업로드 완료' : '📝 미발행'}
                                </button>
                            ` : `<span class="text-[11px] font-bold text-slate-400">cardnews.html 저장됨</span>`}
                        </div>

                        <div class="flex items-start gap-3 min-w-0">
                            ${it.coverThumb ? `<img src="${mlEsc(it.coverThumb)}" alt="" class="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0" />` : ''}
                            <div class="min-w-0 flex-1">
                                <h4 class="font-black text-sm sm:text-base text-[#0B2545] leading-snug break-keep">${mlEsc(it.title)}</h4>
                                ${it.subtitle ? `<p class="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">${mlEsc(it.subtitle)}</p>` : ''}
                            </div>
                        </div>

                        ${miniStripHtml}

                        <div class="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                            <span>🕒 ${mlEsc(fmtDateShort(it.updatedAt || it.createdAt))}</span>
                            ${(() => {
                                const th = getMlThemePalette(it.theme);
                                return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold border border-slate-200"><span class="w-2 h-2 rounded-full shrink-0" style="background:${mlEsc(th.dot)}"></span>${mlEsc(th.label)}</span>`;
                            })()}
                            ${photos.length > 0 ? `<span class="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-extrabold">📸 사진 ${photos.length}장</span>` : ''}
                            ${videos.length > 0 ? `<span class="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 font-extrabold">🎥 영상 ${videos.length}개</span>` : ''}
                            ${hasCards ? `<span class="px-1.5 py-0.5 rounded bg-blue-50 text-[#003891] font-bold">카드 ${it.cards.length}장</span>` : ''}
                            ${hasReels ? `<span class="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-bold">릴스 ${it.reelsScenes.length}컷</span>` : ''}
                            ${it.dmKeyword ? `<span class="px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 font-bold">댓글 "${mlEsc(it.dmKeyword)}"</span>` : ''}
                        </div>
                    </div>

                    <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                        ${isCnOnly ? `
                            <button type="button" onclick="window.mlOpenItem('${mlEsc(it.id)}', 'media')" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer">📸 사진·영상${mediaTotal > 0 ? ` (${mediaTotal})` : ''}</button>
                            <a href="cardnews.html?id=${encodeURIComponent(it.postId || '')}&no=${encodeURIComponent(it.listingNo || '')}" target="_blank" rel="noopener noreferrer" class="flex-1 text-center px-3 py-2 rounded-xl bg-[#003891] hover:bg-blue-800 text-white text-xs font-black">🎨 cardnews.html 열기 →</a>
                            <button type="button" onclick="window.mlOpenNanoBananaById('${mlEsc(it.id)}')" class="px-2.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-xs font-extrabold cursor-pointer" title="이 매물 사진을 나노바나나3 도우미로 바로 열기">🍌 나노바나나3</button>
                        ` : `
                            ${hasCards ? `<button type="button" onclick="window.mlOpenItem('${mlEsc(it.id)}', 'card')" class="px-3 py-2 rounded-xl bg-[#003891] hover:bg-blue-800 text-white text-xs font-black cursor-pointer">🎨 카드뉴스 (${it.cards.length}장)</button>` : ''}
                            ${hasReels ? `<button type="button" onclick="window.mlOpenItem('${mlEsc(it.id)}', 'reels')" class="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer">🎬 9:16 릴스</button>` : ''}
                            <button type="button" onclick="window.mlOpenItem('${mlEsc(it.id)}', 'media')" class="px-3 py-2 rounded-xl ${mediaTotal > 0 ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'} text-xs font-black cursor-pointer">📸 사진·영상${mediaTotal > 0 ? ` (${mediaTotal})` : ''}</button>
                            ${hasCopies ? `<button type="button" onclick="window.mlOpenItem('${mlEsc(it.id)}', 'copy')" class="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold cursor-pointer">📋 캡션·블로그</button>` : ''}
                            ${hasReels ? `<button type="button" onclick="window.mlSendToReelsStudio('${mlEsc(it.id)}')" class="px-2.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-extrabold cursor-pointer" title="15종 통일 테마·BGM 믹서가 있는 9:16 릴스 스튜디오로 불러오기">✨ 릴스스튜디오</button>` : ''}
                            ${(it.sourceProjectId || (it.kind === 'cardnews' && it.postId)) ? `<a href="cardnews.html?id=${encodeURIComponent(it.postId || '')}&no=${encodeURIComponent(it.propNo || it.listingNo || '')}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#003891] border border-blue-200 text-xs font-extrabold no-underline" title="cardnews.html 상세 편집기에서 열기">↗ 편집기</a>` : ''}
                            <button type="button" onclick="window.mlOpenNanoBananaById('${mlEsc(it.id)}')" class="px-2.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-xs font-extrabold cursor-pointer" title="0원 나노바나나3 사진 보정·가상 시안 도우미로 바로 열기">🍌 나노바나나3</button>
                            <button type="button" onclick="window.mlDeleteItem('${mlEsc(it.id)}')" class="ml-auto px-2.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold cursor-pointer">삭제</button>
                        `}
                    </div>
                </div>
            `;
        }).join('')}</div>`;
    }

    function renderDetailViewer() {
        const viewer = document.getElementById('ml-detail-viewer');
        const item = getActiveItem();
        if (!viewer) return;
        if (!item) {
            viewer.classList.add('hidden');
            viewer.innerHTML = '';
            return;
        }
        viewer.classList.remove('hidden');

        const isCnOnly = item.source === 'cardnews_json';
        const hasCards = Array.isArray(item.cards) && item.cards.length > 0;
        const hasReels = Array.isArray(item.reelsScenes) && item.reelsScenes.length > 0;
        const hasFacts = Array.isArray(item.facts) && item.facts.length > 0;
        const hasCopies = Boolean(item.copies && (item.copies.instagram || item.copies.threads || item.copies.blog));
        const photos = Array.isArray(item.photoUrls) ? item.photoUrls.filter(Boolean) : (item.coverThumb ? [item.coverThumb] : []);
        const videos = Array.isArray(item.videoUrls) ? item.videoUrls.filter(Boolean) : [];
        const mediaBadgeLabel = videos.length > 0 ? `${photos.length}·영상${videos.length}` : `${photos.length}`;

        if (_mlViewTab === 'card' && !hasCards) _mlViewTab = hasReels ? 'reels' : 'media';
        if (_mlViewTab === 'reels' && !hasReels) _mlViewTab = hasCards ? 'card' : 'media';
        if (_mlViewTab === 'copy' && !hasCopies && isCnOnly) _mlViewTab = 'media';

        let bodyHtml = '';

        if (_mlViewTab === 'card' && hasCards) {
            _mlCardIdx = Math.max(0, Math.min(item.cards.length - 1, _mlCardIdx));
            const sc = item.cards[_mlCardIdx];
            const usePhotos = item.useCardPhotos !== false;
            const curPhotoIdx = (typeof sc.photoIdx === 'number') ? sc.photoIdx : null;
            const cardPhotoPickerHtml = sc.kind !== 'closing' ? `
                <div class="rounded-xl border border-blue-200 bg-blue-50/60 p-2.5 space-y-2">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <label class="inline-flex items-center gap-1.5 text-xs font-black text-[#0B2545] cursor-pointer">
                            <input type="checkbox" ${usePhotos ? 'checked' : ''} onchange="window.mlToggleUseCardPhotos(this.checked)" class="rounded border-slate-300 text-[#003891]" />
                            <span>🖼️ 카드에 매물 실사진 넣기 (${photos.length}장 연동)</span>
                        </label>
                        <button type="button" onclick="window.mlSwitchViewTab('media')" class="text-[11px] font-extrabold text-[#003891] hover:underline cursor-pointer">📸 사진 추가/관리 →</button>
                    </div>
                    ${photos.length > 0 && usePhotos ? `
                        <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
                            <button type="button" onclick="window.mlSetCardPhotoIdx(-1)" class="shrink-0 px-2.5 py-1.5 rounded-lg border text-[11px] font-black cursor-pointer ${curPhotoIdx === -1 ? 'bg-[#0B2545] text-white border-[#0B2545]' : 'bg-white text-slate-700 border-slate-300'}">텍스트만</button>
                            <button type="button" onclick="window.mlSetCardPhotoIdx(null)" class="shrink-0 px-2.5 py-1.5 rounded-lg border text-[11px] font-black cursor-pointer ${curPhotoIdx === null ? 'bg-[#003891] text-white border-[#003891]' : 'bg-white text-slate-700 border-slate-300'}">자동</button>
                            ${photos.slice(0, 16).map((u, pi) => `
                                <button type="button" onclick="window.mlSetCardPhotoIdx(${pi})" class="shrink-0 relative w-12 h-10 rounded-lg overflow-hidden border-2 cursor-pointer p-0 ${curPhotoIdx === pi ? 'border-[#003891] ring-2 ring-blue-400' : 'border-slate-300'}">
                                    <img src="${mlEsc(u)}" alt="" class="w-full h-full object-cover" />
                                    <span class="absolute bottom-0 right-0 bg-black/70 text-white text-[9px] font-black px-1">${pi + 1}</span>
                                </button>
                            `).join('')}
                        </div>
                    ` : photos.length === 0 ? `
                        <div class="text-[11px] text-slate-600">아직 연결된 매물 사진이 없습니다. <strong>[📸 사진·영상]</strong> 탭에서 매물번호로 불러오거나 내 사진을 추가해 보세요.</div>
                    ` : ''}
                </div>
            ` : '';

            bodyHtml = `
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    <div class="lg:col-span-6 bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3 min-w-0">
                        <div class="flex items-center justify-between gap-2">
                            <span class="text-sm font-black text-[#0B2545]">${_mlCardIdx + 1} / ${item.cards.length} 페이지</span>
                            <div class="flex gap-1.5">
                                <button type="button" onclick="window.mlStepCard(-1)" class="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold cursor-pointer">← 이전</button>
                                <button type="button" onclick="window.mlStepCard(1)" class="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold cursor-pointer">다음 →</button>
                            </div>
                        </div>
                        <div class="w-full max-w-[400px] mx-auto rounded-xl overflow-hidden border border-slate-300 shadow-sm">
                            <canvas id="ml-card-canvas" width="1080" height="1350" class="w-full h-auto block"></canvas>
                        </div>
                        <div class="grid grid-cols-2 gap-2">
                            <button type="button" onclick="window.mlDownloadCurrentCardPng()" class="py-2.5 px-3 rounded-xl bg-[#003891] hover:bg-blue-800 text-white text-xs sm:text-sm font-black cursor-pointer">⬇️ 현재 장 PNG 저장</button>
                            <button type="button" id="ml-btn-dl-all" onclick="window.mlDownloadAllCardsPng()" class="py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs sm:text-sm font-black cursor-pointer">📦 ${item.cards.length}장 전체 PNG 저장</button>
                        </div>
                        <div class="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                            ${item.cards.map((_, idx) => `
                                <button type="button" onclick="window.mlSelectCard(${idx})" class="py-1.5 rounded-lg border text-xs font-extrabold cursor-pointer ${idx === _mlCardIdx ? 'bg-[#0B2545] text-white border-[#0B2545]' : 'bg-white text-slate-700 border-slate-300'}">${idx + 1}P</button>
                            `).join('')}
                        </div>
                    </div>

                    <div class="lg:col-span-6 bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2.5 min-w-0">
                        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                            <span class="text-sm font-black text-[#0B2545]">✏️ ${_mlCardIdx + 1}P 문구 실시간 수정</span>
                            <button type="button" onclick="window.mlSaveActiveChanges()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer">💾 수정내용 클라우드 저장</button>
                        </div>
                        ${cardPhotoPickerHtml}
                        <div>
                            <label class="block text-xs font-bold text-slate-600 mb-1">상단 태그</label>
                            <input type="text" value="${mlEsc(sc.kicker || '')}" oninput="window.mlEditCardField('kicker', this.value)" class="w-full rounded-xl border-slate-300 bg-white text-xs sm:text-sm font-bold p-2" />
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-slate-600 mb-1">메인 제목 (줄바꿈 가능)</label>
                            <textarea rows="2" oninput="window.mlEditCardField('title', this.value)" class="w-full rounded-xl border-slate-300 bg-white text-xs sm:text-sm font-extrabold p-2">${mlEsc(sc.title || '')}</textarea>
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-slate-600 mb-1">강조 한 줄 결론</label>
                            <input type="text" value="${mlEsc(sc.highlight || '')}" oninput="window.mlEditCardField('highlight', this.value)" class="w-full rounded-xl border-slate-300 bg-white text-xs sm:text-sm font-extrabold p-2" />
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-slate-600 mb-1">핵심 항목 (줄바꿈 구분 · 항목명 | 내용)</label>
                            <textarea rows="5" oninput="window.mlEditCardPoints(this.value)" class="w-full rounded-xl border-slate-300 bg-white text-xs sm:text-sm p-2 leading-relaxed">${mlEsc((sc.points || []).join('\n'))}</textarea>
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-slate-600 mb-1">하단 팁 / 안내</label>
                            <textarea rows="2" oninput="window.mlEditCardField('tip', this.value)" class="w-full rounded-xl border-slate-300 bg-white text-xs sm:text-sm p-2">${mlEsc(sc.tip || '')}</textarea>
                        </div>
                    </div>
                </div>
            `;
        } else if (_mlViewTab === 'reels' && hasReels) {
            _mlReelIdx = Math.max(0, Math.min(item.reelsScenes.length - 1, _mlReelIdx));
            const totalDur = getMlReelsTotalDur(item.reelsScenes);
            bodyHtml = `
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    <div class="lg:col-span-7 space-y-3 min-w-0">
                        <div class="bg-slate-900 text-white p-4 rounded-2xl space-y-2.5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div class="text-xs sm:text-sm font-black text-amber-300">🎙️ VoiceStudio 나레이션 · 자막 · 음성 합성</div>
                                <select onchange="window.mlSetReelQuality(this.value)" class="rounded-lg bg-slate-800 border border-slate-600 text-white text-xs font-bold px-2 py-1">
                                    <option value="hd" ${_mlReelQuality === 'hd' ? 'selected' : ''}>720×1280 (빠른 HD)</option>
                                    <option value="fhd" ${_mlReelQuality === 'fhd' ? 'selected' : ''}>1080×1920 (고화질 FHD)</option>
                                </select>
                            </div>
                            <div class="flex flex-wrap gap-1.5">
                                <button type="button" onclick="window.mlCopyReelVoiceScript()" class="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer">📋 VoiceStudio 대본 복사</button>
                                <button type="button" onclick="window.mlDownloadReelSrt()" class="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold cursor-pointer">📝 .SRT 자막 저장</button>
                                <button type="button" onclick="window.mlPreviewReelTts()" class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold cursor-pointer">🔊 무료 TTS</button>
                                <button type="button" onclick="window.mlStopReelTts()" class="px-2.5 py-1.5 rounded-xl bg-white/10 text-slate-200 text-xs font-bold cursor-pointer">⏹</button>
                                <button type="button" onclick="window.mlSendToReelsStudio('${mlEsc(item.id)}')" class="px-3 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-black cursor-pointer">✨ 릴스 스튜디오(15테마·BGM)로 열기 →</button>
                            </div>
                            <div class="bg-white/10 p-2.5 rounded-xl space-y-1.5">
                                <div class="flex flex-wrap items-center justify-between gap-1.5">
                                    <span class="text-xs font-bold text-blue-100">🎧 VoiceStudio 음성 파일(.mp3/.wav/.m4a) 합성</span>
                                    <button type="button" onclick="window.mlSyncReelToAudio()" class="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-black cursor-pointer">⏱️ 오디오 길이 자동맞춤</button>
                                </div>
                                <input type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg" onchange="window.mlUploadReelAudio(this)" class="block w-full text-xs text-slate-200" />
                                <div id="ml-audio-status" class="text-xs font-bold text-amber-200 empty:hidden">${_mlAudioName ? `✅ ${_mlAudioName} (${_mlAudioDur.toFixed(1)}초)` : ''}</div>
                                <audio id="ml-audio-preview" controls class="${_mlAudioUrl ? '' : 'hidden'} w-full h-8" src="${mlEsc(_mlAudioUrl)}"></audio>
                            </div>
                        </div>

                        <div class="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <span class="text-xs sm:text-sm font-black text-[#0B2545]">🎞️ 씬 타임라인 편집 (총 ${totalDur.toFixed(1)}초 · 사진 ${photos.length}장)</span>
                                <div class="flex items-center gap-1.5">
                                    <button type="button" onclick="window.mlSwitchViewTab('media')" class="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold cursor-pointer">📸 사진 관리</button>
                                    <button type="button" onclick="window.mlSaveActiveChanges()" class="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer">💾 저장</button>
                                </div>
                            </div>
                            <div class="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                                ${item.reelsScenes.map((sc, idx) => {
                                    const sPhotoIdx = (typeof sc.photoIdx === 'number') ? sc.photoIdx : null;
                                    const scenePhotoRow = (photos.length > 0 && sc.type !== 'legal') ? `
                                        <div class="flex items-center gap-1 overflow-x-auto pt-1" onclick="event.stopPropagation()">
                                            <span class="text-[10px] font-extrabold text-slate-500 shrink-0">사진:</span>
                                            <button type="button" onclick="window.mlSetReelPhotoIdx(${idx}, -1)" class="shrink-0 px-1.5 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${sPhotoIdx === -1 ? 'bg-[#0B2545] text-white border-[#0B2545]' : 'bg-white text-slate-600 border-slate-300'}">없음</button>
                                            <button type="button" onclick="window.mlSetReelPhotoIdx(${idx}, null)" class="shrink-0 px-1.5 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${sPhotoIdx === null ? 'bg-[#003891] text-white border-[#003891]' : 'bg-white text-slate-600 border-slate-300'}">자동</button>
                                            ${photos.slice(0, 12).map((u, pi) => `
                                                <button type="button" onclick="window.mlSetReelPhotoIdx(${idx}, ${pi})" class="shrink-0 relative w-8 h-7 rounded overflow-hidden border p-0 cursor-pointer ${sPhotoIdx === pi ? 'border-[#003891] ring-2 ring-blue-400' : 'border-slate-300'}">
                                                    <img src="${mlEsc(u)}" alt="" class="w-full h-full object-cover" />
                                                </button>
                                            `).join('')}
                                        </div>
                                    ` : '';
                                    return `
                                        <div onclick="window.mlSelectReelScene(${idx})" class="p-2.5 rounded-xl border-2 cursor-pointer space-y-1.5 ${idx === _mlReelIdx ? 'border-[#003891] bg-white' : 'border-slate-200 bg-white/70'}">
                                            <div class="flex items-center justify-between gap-2">
                                                <span class="text-xs font-black text-[#0B2545]">컷 #${idx + 1} · ${mlEsc(sc.badge || '')}</span>
                                                <label class="text-[11px] font-bold text-slate-500" onclick="event.stopPropagation()">초 <input type="number" step="0.5" min="1.5" max="15" value="${sc.duration || 4}" oninput="window.mlEditReelScene(${idx}, 'duration', parseFloat(this.value)||4)" class="w-14 rounded border-slate-300 text-xs font-bold p-0.5 text-center" /></label>
                                            </div>
                                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5" onclick="event.stopPropagation()">
                                                <input type="text" value="${mlEsc(sc.bigStat || '')}" oninput="window.mlEditReelScene(${idx}, 'bigStat', this.value)" placeholder="핵심 큰 숫자" class="rounded-lg border-slate-200 bg-slate-50 text-xs font-extrabold p-1.5" />
                                                <input type="text" value="${mlEsc(String(sc.headline || '').replace(/\n/g, ' '))}" oninput="window.mlEditReelScene(${idx}, 'headline', this.value)" placeholder="메인 자막" class="rounded-lg border-slate-200 bg-slate-50 text-xs font-bold p-1.5" />
                                            </div>
                                            <input type="text" value="${mlEsc(sc.script || '')}" onclick="event.stopPropagation()" oninput="window.mlEditReelScene(${idx}, 'script', this.value)" placeholder="🎙️ 나레이션 대사" class="w-full rounded-lg border-indigo-200 bg-indigo-50/40 text-xs p-1.5" />
                                            ${scenePhotoRow}
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    </div>

                    <div class="lg:col-span-5 flex flex-col items-center space-y-3">
                        <div class="w-full max-w-[300px] bg-slate-950 rounded-[26px] p-2 border-4 border-slate-800 shadow-xl">
                            <canvas id="ml-reels-canvas" width="720" height="1280" class="w-full aspect-[9/16] rounded-[18px] bg-[#0B2545] block"></canvas>
                        </div>
                        <div id="ml-reels-time" class="text-xs font-black text-slate-600">0.0초 / ${totalDur.toFixed(1)}초</div>
                        <div class="w-full max-w-[320px] grid grid-cols-2 gap-2">
                            <button type="button" id="ml-reels-play-btn" onclick="window.mlToggleReelPlay()" class="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-black cursor-pointer">▶ 미리보기 재생</button>
                            <button type="button" id="ml-reels-rec-btn" onclick="window.mlRecordReelVideo()" class="py-2.5 px-3 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white text-xs sm:text-sm font-black cursor-pointer">🔴 9:16 영상 생성</button>
                        </div>
                    </div>
                </div>
            `;
        } else if (_mlViewTab === 'media') {
            const propNoHint = String(item.propNo || item.listingNo || '');
            const videosHtml = videos.length > 0 ? `
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    ${videos.map((vUrl, vi) => {
                        const info = classifyMlVideo(vUrl);
                        if (info.type === 'youtube') {
                            return `
                                <div class="rounded-2xl border border-slate-200 bg-white p-3 space-y-2 min-w-0">
                                    <div class="aspect-video w-full rounded-xl overflow-hidden bg-slate-950">
                                        <iframe src="${mlEsc(info.embedUrl)}" title="유튜브 매물 영상 ${vi + 1}" class="w-full h-full border-0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe>
                                    </div>
                                    <div class="flex flex-wrap items-center justify-between gap-1.5">
                                        <span class="text-xs font-black text-rose-700">▶ 유튜브 영상 #${vi + 1}</span>
                                        <div class="flex flex-wrap items-center gap-1.5">
                                            <a href="${mlEsc(info.watchUrl)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black no-underline">유튜브 ↗</a>
                                            <button type="button" onclick="window.mlCopyVideoByIdx(${vi})" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold cursor-pointer">📋 링크 복사</button>
                                            ${!isCnOnly ? `<button type="button" onclick="window.mlRemoveVideoUrl(${vi})" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-bold cursor-pointer">✕</button>` : ''}
                                        </div>
                                    </div>
                                </div>
                            `;
                        }
                        return `
                            <div class="rounded-2xl border border-slate-200 bg-white p-3 space-y-2 min-w-0">
                                <video controls playsinline preload="metadata" class="w-full max-h-72 rounded-xl bg-black" src="${mlEsc(info.url)}"></video>
                                <div class="flex flex-wrap items-center justify-between gap-1.5">
                                    <span class="text-xs font-black text-[#0B2545]">🎥 현장 동영상 #${vi + 1}</span>
                                    <div class="flex flex-wrap items-center gap-1.5">
                                        <button type="button" onclick="window.mlDownloadVideoByIdx(${vi})" class="px-2.5 py-1 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-[11px] font-black cursor-pointer">⬇️ 영상 저장</button>
                                        <button type="button" onclick="window.mlCopyVideoByIdx(${vi})" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold cursor-pointer">📋 주소 복사</button>
                                        ${!isCnOnly ? `<button type="button" onclick="window.mlRemoveVideoUrl(${vi})" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-bold cursor-pointer">✕</button>` : ''}
                                    </div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            ` : `
                <div class="p-4 rounded-xl border border-dashed border-slate-300 bg-white text-center space-y-2">
                    <div class="text-xs sm:text-sm font-bold text-slate-600">등록된 원본 매물 동영상(MP4/유튜브)이 아직 없습니다.</div>
                    <p class="text-[11px] text-slate-500">아래에 MP4·유튜브 주소를 붙여넣거나, 보관된 사진으로 9:16 릴스 영상을 바로 생성할 수 있습니다.</p>
                    ${hasReels ? `
                        <div class="flex flex-wrap justify-center gap-2 pt-1">
                            <button type="button" onclick="window.mlSwitchViewTab('reels')" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer">🎬 이 사진으로 9:16 릴스 바로 생성</button>
                            <button type="button" onclick="window.mlSendToReelsStudio('${mlEsc(item.id)}')" class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer">✨ 릴스 스튜디오 열기</button>
                        </div>
                    ` : ''}
                </div>
            `;

            const photosHtml = photos.length > 0 ? `
                <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    ${photos.map((u, pi) => `
                        <div class="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs flex flex-col justify-between min-w-0">
                            <a href="${mlEsc(u)}" target="_blank" rel="noopener noreferrer" class="relative block aspect-[4/3] bg-slate-100 overflow-hidden group">
                                <img src="${mlEsc(u)}" alt="매물 사진 ${pi + 1}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition" />
                                <span class="absolute top-2 left-2 px-2 py-0.5 rounded-md ${pi === 0 ? 'bg-amber-400 text-slate-950' : 'bg-slate-950/75 text-white'} text-[10px] font-black">${pi === 0 ? '⭐ #1 대표' : `#${pi + 1}`}</span>
                            </a>
                            <div class="p-2 flex flex-wrap items-center gap-1">
                                <button type="button" onclick="window.mlDownloadPhotoByIdx(${pi})" class="flex-1 px-2 py-1.5 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-[11px] font-black cursor-pointer">⬇️ 저장</button>
                                ${!isCnOnly && pi > 0 ? `<button type="button" onclick="window.mlSetCoverPhoto(${pi})" class="px-2 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-extrabold cursor-pointer" title="대표 사진(1번)으로 지정">⭐</button>` : ''}
                                ${!isCnOnly && hasCards ? `<button type="button" onclick="window.mlApplyPhotoToCurrentCard(${pi})" class="px-2 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#003891] border border-blue-200 text-[11px] font-extrabold cursor-pointer" title="현재 카드 페이지에 이 사진 적용">🎨 카드</button>` : ''}
                                ${!isCnOnly ? `<button type="button" onclick="window.mlRemovePhoto(${pi})" class="px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-bold cursor-pointer" title="이 사진 제거">✕</button>` : ''}
                            </div>
                        </div>
                    `).join('')}
                </div>
            ` : `
                <div class="p-8 rounded-2xl border border-dashed border-slate-300 bg-white text-center space-y-2">
                    <div class="text-sm font-black text-slate-700">연결된 매물 사진이 없습니다.</div>
                    <p class="text-xs text-slate-500">위 입력칸에 매물번호(예: 1860, 1859)를 넣어 <strong>[🔗 매물 사진·영상 불러오기]</strong>를 누르거나 <strong>[📁 내 사진 추가]</strong>로 직접 올릴 수 있습니다.</p>
                </div>
            `;

            bodyHtml = `
                <div class="space-y-4">
                    <!-- Top Action Bar -->
                    <div class="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 min-w-0">
                        <div class="flex flex-wrap items-center gap-2 min-w-0">
                            ${!isCnOnly ? `
                                <div class="flex items-center gap-1.5 w-full sm:w-auto">
                                    <input id="ml-import-prop-input" type="text" value="${mlEsc(propNoHint)}" onkeydown="if(event.key==='Enter'){event.preventDefault();window.mlImportPhotosFromPropNo();}" placeholder="매물번호 (예: 1860)" class="flex-1 sm:w-36 min-w-0 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-bold px-2.5 py-2" />
                                    <button type="button" onclick="window.mlImportPhotosFromPropNo()" class="px-3 py-2 rounded-xl bg-[#0B2545] hover:bg-[#003891] text-white text-xs font-black cursor-pointer shrink-0">🔗 매물 사진·영상 불러오기</button>
                                </div>
                                <label class="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-black cursor-pointer inline-flex items-center gap-1">
                                    <span>📁 내 사진 추가</span>
                                    <input type="file" accept="image/*" multiple class="hidden" onchange="window.mlAddLocalPhotos(this)" />
                                </label>
                            ` : `
                                <a href="cardnews.html?id=${encodeURIComponent(item.postId || '')}&no=${encodeURIComponent(item.listingNo || '')}" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl bg-[#003891] hover:bg-blue-800 text-white text-xs font-black no-underline">🎨 cardnews.html에서 편집 ↗</a>
                            `}
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                            ${photos.length > 0 ? `<button type="button" id="ml-btn-dl-all-photos" onclick="window.mlDownloadAllPhotos()" class="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black cursor-pointer">📦 사진 전체 저장 (${photos.length}장)</button>` : ''}
                            ${!isCnOnly ? `<button type="button" onclick="window.mlSaveActiveChanges()" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer">💾 클라우드 저장</button>` : ''}
                        </div>
                    </div>

                    <!-- Videos Section -->
                    <div class="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3 min-w-0">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div class="text-xs sm:text-sm font-black text-[#0B2545]">🎥 매물 동영상 (${videos.length}개)</div>
                            ${!isCnOnly ? `
                                <div class="flex items-center gap-1.5 w-full sm:w-auto">
                                    <input id="ml-add-video-url" type="text" onkeydown="if(event.key==='Enter'){event.preventDefault();window.mlAddVideoUrl();}" placeholder="MP4 또는 유튜브 URL 추가..." class="flex-1 sm:w-64 min-w-0 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-bold px-2.5 py-1.5" />
                                    <button type="button" onclick="window.mlAddVideoUrl()" class="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black cursor-pointer shrink-0">+ 추가</button>
                                </div>
                            ` : ''}
                        </div>
                        ${videosHtml}
                    </div>

                    <!-- Photos Section -->
                    <div class="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3 min-w-0">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div class="text-xs sm:text-sm font-black text-[#0B2545]">📸 매물 실사진 갤러리 (${photos.length}장 · 클릭 시 원본 확대)</div>
                            <span class="text-[11px] font-bold text-slate-500">대표(⭐) 사진이 카드뉴스 표지·목록 썸네일에 자동 사용됩니다.</span>
                        </div>
                        ${photosHtml}
                    </div>
                </div>
            `;
        } else if (_mlViewTab === 'copy') {
            const cp = item.copies || {};
            const isNonRe = isNonRealEstateMlItem(item);
            bodyHtml = `
                <div class="space-y-3">
                    <div class="flex justify-end">
                        <button type="button" onclick="window.mlSaveActiveChanges()" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer">💾 캡션·원고 수정 저장</button>
                    </div>
                    <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                        <div class="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2">
                            <div class="flex items-center justify-between">
                                <span class="text-xs sm:text-sm font-black text-[#0B2545]">📸 인스타그램 캡션 (카드뉴스·릴스용)</span>
                                <button type="button" onclick="window.mlCopyField('instagram', '인스타 캡션이 복사되었습니다!')" class="px-3 py-1 rounded-lg bg-[#003891] text-white text-xs font-black cursor-pointer">복사</button>
                            </div>
                            <textarea rows="12" oninput="window.mlEditCopyField('instagram', this.value)" class="w-full rounded-xl border-slate-300 bg-white text-slate-900 text-xs sm:text-sm p-2.5 leading-relaxed">${mlEsc(cp.instagram || '')}</textarea>
                        </div>
                        <div class="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2">
                            <div class="flex items-center justify-between">
                                <span class="text-xs sm:text-sm font-black text-[#0B2545]">🧵 스레드 4연속 타래 원고</span>
                                <button type="button" onclick="window.mlCopyField('threads', '스레드 타래 원고가 복사되었습니다!')" class="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-black cursor-pointer">복사</button>
                            </div>
                            <textarea rows="12" oninput="window.mlEditCopyField('threads', this.value)" class="w-full rounded-xl border-slate-300 bg-white text-slate-900 text-xs sm:text-sm p-2.5 leading-relaxed">${mlEsc(cp.threads || '')}</textarea>
                        </div>
                    </div>
                    <div class="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2">
                        <div class="flex items-center justify-between">
                            <span class="text-xs sm:text-sm font-black text-[#0B2545]">${isNonRe ? '🟢 네이버 블로그 · 브런치 장문 원고' : '🟢 네이버 블로그 (최가네부동산로그) SEO 원고'}</span>
                            <button type="button" onclick="window.mlCopyField('blog', '네이버 블로그 원고가 복사되었습니다!')" class="px-3 py-1 rounded-lg bg-[#03c75a] text-white text-xs font-black cursor-pointer">복사</button>
                        </div>
                        <textarea rows="12" oninput="window.mlEditCopyField('blog', this.value)" class="w-full rounded-xl border-slate-300 bg-white text-slate-900 text-xs sm:text-sm p-2.5 leading-relaxed">${mlEsc(cp.blog || '')}</textarea>
                    </div>
                </div>
            `;
        } else if (_mlViewTab === 'facts' && hasFacts) {
            bodyHtml = `
                <div class="bg-slate-50 p-4 rounded-2xl border border-slate-200 overflow-x-auto">
                    <table class="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                            <tr class="border-b border-slate-300 text-slate-600">
                                <th class="py-2 pr-3 font-black whitespace-nowrap">분야</th>
                                <th class="py-2 pr-3 font-black">핵심 내용</th>
                                <th class="py-2 pr-3 font-black whitespace-nowrap">상태/근거</th>
                                <th class="py-2 font-black">출처/포인트</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-200">
                            ${item.facts.map(f => `
                                <tr>
                                    <td class="py-2.5 pr-3 font-bold text-[#0B2545] whitespace-nowrap">${mlEsc(f.category || '')}</td>
                                    <td class="py-2.5 pr-3 text-slate-800">${mlEsc(f.summary || '')}</td>
                                    <td class="py-2.5 pr-3 font-bold text-[#003891] whitespace-nowrap">${mlEsc(f.status || '')}</td>
                                    <td class="py-2.5 text-slate-600">${mlEsc(f.source || '')}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        }

        const activePal = getMlThemePalette(item.theme);
        const bt = getItemBrandTexts(item);
        const showThemeBar = !isCnOnly && ((_mlViewTab === 'card' && hasCards) || (_mlViewTab === 'reels' && hasReels));
        const themeBarHtml = showThemeBar ? `
            <div class="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="min-w-0">
                        <span class="text-xs sm:text-sm font-black text-[#0B2545]">🎨 디자인 테마 통일 (15종 · 카드뉴스·릴스·보관함 100% 동일)</span>
                        <span class="block sm:inline sm:ml-2 text-[11px] font-bold text-slate-500">현재: ${mlEsc(activePal.label)} — ${mlEsc(activePal.desc)}</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button type="button" onclick="window.mlApplySavedStudioTheme()" class="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black cursor-pointer" title="9:16 릴스 스튜디오 또는 cardnews.html에 저장해 둔 내 기본 테마를 바로 적용합니다">✨ 내 스튜디오 기본 테마 적용</button>
                        <button type="button" onclick="window.mlSaveActiveChanges()" class="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black cursor-pointer">💾 테마·문구 저장</button>
                    </div>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
                    ${ML_THEMES.map(th => {
                        const sel = th.id === activePal.id;
                        return `<button type="button" onclick="window.mlSetItemTheme('${mlEsc(th.id)}')" title="${mlEsc(th.desc)}" class="px-2.5 py-1.5 rounded-xl border text-left transition cursor-pointer min-w-0 flex items-center gap-1.5 ${sel ? 'border-[#003891] bg-[#0B2545] text-white shadow-xs' : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'}">
                            <span class="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10" style="background:${mlEsc(th.dot)}"></span>
                            <span class="text-[11px] font-black truncate">${mlEsc(th.label)}</span>
                        </button>`;
                    }).join('')}
                </div>
                <details class="pt-2 border-t border-slate-200">
                    <summary class="cursor-pointer text-[11px] sm:text-xs font-black text-[#003891] select-none">✏️ 상단 상호 · 하단 서명 · 팁 제목 등 고정 문구 전체 수정 (비우면 숨김) ▾</summary>
                    <div class="mt-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        <label class="block space-y-1">
                            <span class="text-[10.5px] font-extrabold text-slate-600">상단 상호 (카드 표지·마무리 &amp; 릴스 상단)</span>
                            <input type="text" value="${mlEsc(bt.brandTop)}" oninput="window.mlEditBrandText('brandTop', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-slate-900 text-xs font-bold p-1.5" />
                        </label>
                        <label class="block space-y-1">
                            <span class="text-[10.5px] font-extrabold text-slate-600">카드 본문 팁 박스 제목</span>
                            <input type="text" value="${mlEsc(bt.tipTitle)}" oninput="window.mlEditBrandText('tipTitle', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-slate-900 text-xs font-bold p-1.5" />
                        </label>
                        <label class="block space-y-1">
                            <span class="text-[10.5px] font-extrabold text-slate-600">카드 하단 왼쪽 서명</span>
                            <input type="text" value="${mlEsc(bt.cardFooterLeft)}" oninput="window.mlEditBrandText('cardFooterLeft', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-slate-900 text-xs font-bold p-1.5" />
                        </label>
                        <label class="block space-y-1">
                            <span class="text-[10.5px] font-extrabold text-slate-600">카드 하단 오른쪽 안내</span>
                            <input type="text" value="${mlEsc(bt.cardFooterRight)}" oninput="window.mlEditBrandText('cardFooterRight', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-slate-900 text-xs font-bold p-1.5" />
                        </label>
                        <label class="block space-y-1 sm:col-span-2">
                            <span class="text-[10.5px] font-extrabold text-slate-600">9:16 릴스 하단 바 (웹사이트·전화·블로그명)</span>
                            <div class="flex gap-1.5">
                                <input type="text" value="${mlEsc(bt.reelsFooter)}" oninput="window.mlEditBrandText('reelsFooter', this.value)" class="flex-1 min-w-0 rounded-lg border-slate-300 bg-white text-slate-900 text-xs font-bold p-1.5" />
                                <button type="button" onclick="window.mlResetBrandTexts()" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-extrabold text-slate-700 cursor-pointer shrink-0">↺ 복원</button>
                            </div>
                        </label>
                    </div>
                </details>
            </div>
        ` : '';

        viewer.innerHTML = `
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#0B2545] text-white p-4 rounded-2xl">
                <div class="min-w-0">
                    <div class="text-[11px] font-bold text-amber-300">${mlEsc(item.category || '보관함 항목')} · ${mlEsc(activePal.label)}${photos.length > 0 ? ` · 📸 ${photos.length}장` : ''}${videos.length > 0 ? ` · 🎥 ${videos.length}개` : ''}</div>
                    <h4 class="font-black text-sm sm:text-lg truncate">${mlEsc(item.title)}</h4>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                    ${hasCards ? `<button type="button" onclick="window.mlSwitchViewTab('card')" class="px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${_mlViewTab === 'card' ? 'bg-amber-400 text-slate-950' : 'bg-white/15 text-white'}">🎨 카드뉴스 (${item.cards.length}장)</button>` : ''}
                    ${hasReels ? `<button type="button" onclick="window.mlSwitchViewTab('reels')" class="px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${_mlViewTab === 'reels' ? 'bg-amber-400 text-slate-950' : 'bg-white/15 text-white'}">🎬 9:16 릴스 (${item.reelsScenes.length}컷)</button>` : ''}
                    <button type="button" onclick="window.mlSwitchViewTab('media')" class="px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${_mlViewTab === 'media' ? 'bg-emerald-400 text-slate-950' : 'bg-white/15 text-white'}">📸 사진·영상 (${mediaBadgeLabel})</button>
                    ${(!isCnOnly || hasCopies) ? `<button type="button" onclick="window.mlSwitchViewTab('copy')" class="px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${_mlViewTab === 'copy' ? 'bg-amber-400 text-slate-950' : 'bg-white/15 text-white'}">📋 캡션·블로그</button>` : ''}
                    ${hasFacts ? `<button type="button" onclick="window.mlSwitchViewTab('facts')" class="px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${_mlViewTab === 'facts' ? 'bg-amber-400 text-slate-950' : 'bg-white/15 text-white'}">✅ 팩트 출처</button>` : ''}
                    <button type="button" onclick="window.mlOpenNanoBanana()" class="px-3 py-1.5 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 text-xs font-black cursor-pointer" title="현재 항목의 매물·사진으로 0원 나노바나나3 사진 보정·가상 시안 도우미를 바로 엽니다">🍌 나노바나나3</button>
                    <button type="button" onclick="window.mlCloseDetail()" class="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-rose-500/60 text-white text-xs font-bold cursor-pointer">✕ 닫기</button>
                </div>
            </div>
            ${themeBarHtml}
            ${bodyHtml}
        `;

        if (_mlViewTab === 'card' && hasCards) {
            renderMlCardCanvas();
            ensureMlPretendardFonts().then(() => {
                if (_mlViewTab === 'card') renderMlCardCanvas();
            });
        }
        if (_mlViewTab === 'reels' && hasReels) {
            renderMlReelFrame(getMlReelSceneStart(item.reelsScenes, _mlReelIdx) + 1.0);
            ensureMlPretendardFonts().then(() => {
                if (_mlViewTab === 'reels' && !_mlReelPlaying) {
                    renderMlReelFrame(getMlReelSceneStart(item.reelsScenes, _mlReelIdx) + 1.0);
                }
            });
        }
    }

    // =========================================================================
    // WINDOW INTERACTION HANDLERS
    // =========================================================================
    window.mlOpenNanoBanana = function () {
        if (typeof window.openNanoBananaHelper !== 'function') {
            mlToast('⚠️ 나노바나나3 도우미 모듈을 불러오는 중입니다. 잠시 후 다시 시도해 주세요.');
            return;
        }
        const item = getActiveItem();
        if (!item) {
            window.openNanoBananaHelper({ source: 'media-library' });
            return;
        }
        window.openNanoBananaHelper({
            source: 'media-library',
            propNo: item.propNo || item.listingNo || '',
            title: item.title || '',
            thumbTitle: item.title || '',
            mode: item.mode || '',
            photos: Array.isArray(item.photoUrls) && item.photoUrls.length > 0
                ? item.photoUrls
                : (item.coverThumb ? [item.coverThumb] : [])
        });
    };

    window.mlOpenNanoBananaById = function (id) {
        if (typeof window.openNanoBananaHelper !== 'function') {
            mlToast('⚠️ 나노바나나3 도우미 모듈을 불러오는 중입니다. 잠시 후 다시 시도해 주세요.');
            return;
        }
        const item = getAllMergedItems().find(x => String(x.id) === String(id));
        if (!item) {
            window.openNanoBananaHelper({ source: 'media-library' });
            return;
        }
        window.openNanoBananaHelper({
            source: 'media-library',
            propNo: item.propNo || item.listingNo || '',
            title: item.title || '',
            thumbTitle: item.title || '',
            mode: item.mode || '',
            photos: Array.isArray(item.photoUrls) && item.photoUrls.length > 0
                ? item.photoUrls
                : (item.coverThumb ? [item.coverThumb] : [])
        });
    };

    window.mlEditBrandText = function (key, val) {
        const item = getActiveItem();
        if (!item) return;
        if (!item.brandTexts || typeof item.brandTexts !== 'object') {
            item.brandTexts = getDefaultMlBrandTexts(item);
        }
        item.brandTexts[key] = String(val == null ? '' : val);
        if (_mlViewTab === 'card') renderMlCardCanvas();
        if (_mlViewTab === 'reels') renderMlReelFrame(getMlReelSceneStart(item.reelsScenes, _mlReelIdx) + 1.0);
    };

    window.mlResetBrandTexts = function () {
        const item = getActiveItem();
        if (!item) return;
        item.brandTexts = getDefaultMlBrandTexts(item);
        renderDetailViewer();
        mlToast('↺ 상단·하단 고정 문구를 기본값으로 복원했습니다.');
    };

    window.mlSetItemTheme = function (themeId) {
        const item = getActiveItem();
        if (!item) return;
        const pal = getMlThemePalette(themeId);
        item.theme = pal.id;
        renderMediaLibraryList();
        renderDetailViewer();
        mlToast(`🎨 테마를 "${pal.label}"(으)로 변경했습니다! (저장하려면 [💾 테마·문구 저장] 클릭)`);
    };

    window.mlApplySavedStudioTheme = function () {
        const savedId = getUserSavedStudioTheme();
        window.mlSetItemTheme(savedId);
    };

    window.mlRefreshLibrary = async function () {
        mlToast('🔄 클라우드 보관함 최신 목록을 불러오는 중입니다...');
        await loadMediaLibrary(true);
        renderQuickMediaShortcuts();
        renderMediaLibraryList();
        renderDetailViewer();
        mlToast(`✅ 보관함 불러오기 완료 (총 ${getAllMergedItems().length}건)`);
    };

    window.mlSetFilter = function (f) {
        _mlFilter = f;
        renderMediaLibraryList();
    };

    window.mlSetSearch = function (val) {
        _mlSearch = String(val || '');
        renderMediaLibraryList();
    };

    window.mlOpenItem = function (id, tab) {
        if (_mlReelPlaying) window.mlToggleReelPlay();
        _mlActiveId = id;
        _mlViewTab = tab || 'card';
        _mlCardIdx = 0;
        _mlReelIdx = 0;
        renderMediaLibraryList();
        renderDetailViewer();
        if (_mlPostsCache === null) {
            hydrateMlItemsMedia().then(() => {
                renderQuickMediaShortcuts();
                renderMediaLibraryList();
                if (String(_mlActiveId) === String(id)) renderDetailViewer();
            }).catch(() => {});
        }
        const viewer = document.getElementById('ml-detail-viewer');
        if (viewer && viewer.scrollIntoView) viewer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    window.mlCloseDetail = function () {
        if (_mlReelPlaying) window.mlToggleReelPlay();
        _mlActiveId = null;
        renderMediaLibraryList();
        renderDetailViewer();
    };

    window.mlSwitchViewTab = function (tab) {
        if (_mlReelPlaying) window.mlToggleReelPlay();
        _mlViewTab = tab;
        renderDetailViewer();
    };

    window.mlSelectCard = function (idx) {
        _mlCardIdx = idx;
        renderDetailViewer();
    };

    window.mlStepCard = function (delta) {
        const item = getActiveItem();
        if (!item || !item.cards || !item.cards.length) return;
        _mlCardIdx = (_mlCardIdx + delta + item.cards.length) % item.cards.length;
        renderDetailViewer();
    };

    window.mlEditCardField = function (field, val) {
        const item = getActiveItem();
        if (!item || !item.cards || !item.cards[_mlCardIdx]) return;
        item.cards[_mlCardIdx][field] = val;
        renderMlCardCanvas();
    };

    window.mlEditCardPoints = function (val) {
        const item = getActiveItem();
        if (!item || !item.cards || !item.cards[_mlCardIdx]) return;
        item.cards[_mlCardIdx].points = String(val || '').split('\n').map(x => x.trim()).filter(Boolean);
        renderMlCardCanvas();
    };

    window.mlDownloadCurrentCardPng = async function () {
        const item = getActiveItem();
        const canvas = document.getElementById('ml-card-canvas');
        if (!item || !canvas) return;
        await ensureMlPretendardFonts();
        const slide = item.cards && item.cards[_mlCardIdx];
        const slidePhoto = slide ? getMlSlidePhotoUrl(item, slide, _mlCardIdx) : '';
        if (slidePhoto) await ensureMlPhotosReady([slidePhoto]);
        renderMlCardCanvas();
        const safeName = String(item.title || '카드뉴스').replace(/[^\w가-힣-]+/g, '_').slice(0, 32);
        try {
            const a = document.createElement('a');
            a.href = canvas.toDataURL('image/png');
            a.download = `최가네_${safeName}_${String(_mlCardIdx + 1).padStart(2, '0')}P.png`;
            a.click();
            mlToast(`🎨 ${_mlCardIdx + 1}P 고화질 Pretendard PNG(1080×1350) 저장 완료!`);
        } catch (_) {
            mlToast('⚠️ 외부 도메인 사진 보안 제한으로 PNG 저장에 실패했습니다. [사진·영상] 탭에서 내 사진으로 추가하거나 텍스트만 모드를 사용해 주세요.');
        }
    };

    window.mlDownloadAllCardsPng = async function () {
        const item = getActiveItem();
        if (!item || !Array.isArray(item.cards) || item.cards.length === 0) return;
        const btn = document.getElementById('ml-btn-dl-all');
        const saved = _mlCardIdx;
        if (btn) btn.disabled = true;
        await ensureMlPretendardFonts();
        if (item.useCardPhotos !== false && Array.isArray(item.photoUrls) && item.photoUrls.length > 0) {
            await ensureMlPhotosReady(item.photoUrls);
        }
        const safeName = String(item.title || '카드뉴스').replace(/[^\w가-힣-]+/g, '_').slice(0, 32);
        let okCnt = 0;
        for (let i = 0; i < item.cards.length; i++) {
            _mlCardIdx = i;
            renderMlCardCanvas();
            const canvas = document.getElementById('ml-card-canvas');
            if (canvas) {
                try {
                    const a = document.createElement('a');
                    a.href = canvas.toDataURL('image/png');
                    a.download = `최가네_${safeName}_${String(i + 1).padStart(2, '0')}P.png`;
                    a.click();
                    okCnt++;
                } catch (_) {}
            }
            await new Promise(r => setTimeout(r, 320));
        }
        _mlCardIdx = saved;
        renderMlCardCanvas();
        if (btn) btn.disabled = false;
        mlToast(`📦 ${okCnt}/${item.cards.length}장 전체 PNG 다운로드가 완료되었습니다!`);
    };

    window.mlSelectReelScene = function (idx) {
        const item = getActiveItem();
        if (!item || !item.reelsScenes) return;
        _mlReelIdx = idx;
        renderDetailViewer();
    };

    window.mlEditReelScene = function (idx, field, val) {
        const item = getActiveItem();
        if (!item || !item.reelsScenes || !item.reelsScenes[idx]) return;
        item.reelsScenes[idx][field] = val;
        _mlReelIdx = idx;
        renderMlReelFrame(getMlReelSceneStart(item.reelsScenes, idx) + 1.0);
    };

    window.mlSetReelQuality = function (q) {
        _mlReelQuality = q === 'fhd' ? 'fhd' : 'hd';
        const item = getActiveItem();
        if (item && item.reelsScenes) renderMlReelFrame(getMlReelSceneStart(item.reelsScenes, _mlReelIdx) + 1.0);
    };

    window.mlToggleReelPlay = function () {
        const item = getActiveItem();
        const btn = document.getElementById('ml-reels-play-btn');
        if (_mlReelPlaying) {
            _mlReelPlaying = false;
            cancelAnimationFrame(_mlReelRaf);
            if (btn) btn.textContent = '▶ 미리보기 재생';
            return;
        }
        if (!item || !item.reelsScenes || !item.reelsScenes.length) return;
        _mlReelPlaying = true;
        if (btn) btn.textContent = '⏸ 일시정지';
        const totalDur = getMlReelsTotalDur(item.reelsScenes);
        _mlReelStartTs = performance.now();
        const tick = (now) => {
            if (!_mlReelPlaying) return;
            const elapsed = (now - _mlReelStartTs) / 1000;
            if (elapsed >= totalDur) {
                renderMlReelFrame(totalDur);
                _mlReelPlaying = false;
                if (btn) btn.textContent = '▶ 미리보기 재생';
                return;
            }
            renderMlReelFrame(elapsed);
            _mlReelRaf = requestAnimationFrame(tick);
        };
        _mlReelRaf = requestAnimationFrame(tick);
    };

    function getActiveReelScript() {
        const item = getActiveItem();
        if (!item || !Array.isArray(item.reelsScenes)) return '';
        return item.reelsScenes.map(s => String(s.script || '').trim()).filter(Boolean).join('\n\n');
    }

    window.mlCopyReelVoiceScript = function () {
        mlCopy(getActiveReelScript(), '🎙️ VoiceStudio 나레이션 대본이 복사되었습니다!');
    };

    window.mlDownloadReelSrt = function () {
        const item = getActiveItem();
        if (!item || !Array.isArray(item.reelsScenes)) return;
        const fmt = (sec) => {
            const ms = Math.round(sec * 1000);
            const h = Math.floor(ms / 3600000);
            const m = Math.floor((ms % 3600000) / 60000);
            const s = Math.floor((ms % 60000) / 1000);
            const r = ms % 1000;
            return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(r).padStart(3, '0')}`;
        };
        let t = 0;
        const blocks = item.reelsScenes.map((sc, i) => {
            const d = Number(sc.duration) || 4;
            const out = `${i + 1}\n${fmt(t)} --> ${fmt(t + d)}\n${sc.script || sc.headline || ''}`;
            t += d;
            return out;
        });
        const blob = new Blob([blocks.join('\n\n')], { type: 'text/plain;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `최가네_${String(item.title || 'reels').replace(/[^\w가-힣-]+/g, '_').slice(0, 28)}.srt`;
        a.click();
        mlToast('📝 .SRT 타임코드 자막 파일이 저장되었습니다!');
    };

    window.mlPreviewReelTts = function () {
        if (!('speechSynthesis' in window)) return mlToast('이 브라우저는 무료 TTS를 지원하지 않습니다.');
        window.speechSynthesis.cancel();
        const txt = getActiveReelScript();
        if (!txt) return mlToast('읽어줄 대본이 없습니다.');
        const u = new SpeechSynthesisUtterance(txt);
        u.lang = 'ko-KR';
        u.rate = 1.05;
        window.speechSynthesis.speak(u);
        mlToast('🔊 한국어 무료 TTS 미리듣기 중...');
    };

    window.mlStopReelTts = function () {
        try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_) {}
    };

    window.mlUploadReelAudio = function (inputEl) {
        const f = inputEl && inputEl.files && inputEl.files[0];
        if (!f) return;
        if (_mlAudioUrl) URL.revokeObjectURL(_mlAudioUrl);
        _mlAudioFile = f; _mlAudioName = f.name; _mlAudioUrl = URL.createObjectURL(f);
        const aEl = document.getElementById('ml-audio-preview');
        const stEl = document.getElementById('ml-audio-status');
        if (aEl) {
            aEl.src = _mlAudioUrl;
            aEl.classList.remove('hidden');
            aEl.onloadedmetadata = () => {
                _mlAudioDur = aEl.duration || 0;
                if (stEl) stEl.textContent = `✅ ${_mlAudioName} (${_mlAudioDur.toFixed(1)}초) — 영상 생성 시 자동 합성!`;
            };
        }
    };

    window.mlSyncReelToAudio = function () {
        const item = getActiveItem();
        if (!item || !item.reelsScenes || !_mlAudioDur || _mlAudioDur < 2) {
            return mlToast('먼저 VoiceStudio 오디오 파일(.mp3/.wav/.m4a)을 올려주세요.');
        }
        const weights = item.reelsScenes.map(sc => Math.max(12, String(sc.script || sc.headline || '').length));
        const sumW = weights.reduce((a, b) => a + b, 0);
        item.reelsScenes.forEach((sc, i) => {
            sc.duration = Math.max(2.0, Math.round(((_mlAudioDur * weights[i]) / sumW) * 10) / 10);
        });
        renderDetailViewer();
        mlToast(`⏱️ 오디오 길이(${_mlAudioDur.toFixed(1)}초)에 맞춰 씬 시간을 자동 배분했습니다!`);
    };

    window.mlRecordReelVideo = async function () {
        const item = getActiveItem();
        if (!item || !item.reelsScenes || !item.reelsScenes.length || _mlReelRecording) return;
        if (typeof MediaRecorder === 'undefined') return mlToast('⚠️ 크롬/엣지 브라우저에서 영상 생성을 지원합니다.');
        if (_mlReelPlaying) window.mlToggleReelPlay();

        _mlReelRecording = true;
        const btn = document.getElementById('ml-reels-rec-btn');
        const origTxt = btn ? btn.textContent : '';
        if (btn) btn.disabled = true;

        let audioCtx = null, audioSrc = null;
        try {
            await ensureMlPretendardFonts();
            if (Array.isArray(item.photoUrls) && item.photoUrls.length > 0) {
                if (btn) btn.textContent = '📸 사진 로딩 중...';
                await ensureMlPhotosReady(item.photoUrls);
            }
            const canvas = document.getElementById('ml-reels-canvas');
            renderMlReelFrame(0);
            const tracks = [...canvas.captureStream(30).getVideoTracks()];

            if (_mlAudioFile) {
                try {
                    const AC = window.AudioContext || window.webkitAudioContext;
                    audioCtx = new AC();
                    const buf = await _mlAudioFile.arrayBuffer();
                    const decoded = await audioCtx.decodeAudioData(buf.slice(0));
                    const dest = audioCtx.createMediaStreamDestination();
                    audioSrc = audioCtx.createBufferSource();
                    audioSrc.buffer = decoded;
                    audioSrc.connect(dest);
                    audioSrc.connect(audioCtx.destination);
                    dest.stream.getAudioTracks().forEach(tr => tracks.push(tr));
                } catch (_) {
                    mlToast('💡 오디오 디코딩 실패로 무음 영상으로 생성합니다.');
                }
            }

            const stream = new MediaStream(tracks);
            const mimes = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
            const chosen = mimes.find(m => MediaRecorder.isTypeSupported(m)) || '';
            const rec = new MediaRecorder(stream, chosen ? { mimeType: chosen, videoBitsPerSecond: 4500000 } : undefined);
            const chunks = [];
            rec.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
            const done = new Promise(res => { rec.onstop = () => res(); });

            const totalDur = getMlReelsTotalDur(item.reelsScenes);
            rec.start(200);
            if (audioSrc) audioSrc.start(0);

            const t0 = performance.now();
            await new Promise(resolve => {
                const step = (now) => {
                    const el = (now - t0) / 1000;
                    const pct = Math.min(100, Math.round((el / totalDur) * 100));
                    if (btn) btn.textContent = `🔴 렌더링 ${pct}%`;
                    if (el >= totalDur) {
                        renderMlReelFrame(totalDur);
                        return resolve();
                    }
                    renderMlReelFrame(el);
                    requestAnimationFrame(step);
                };
                requestAnimationFrame(step);
            });

            try { if (audioSrc) audioSrc.stop(); } catch (_) {}
            rec.stop();
            await done;

            const ext = chosen.includes('mp4') ? 'mp4' : 'webm';
            const blob = new Blob(chunks, { type: chosen || 'video/webm' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `최가네_${String(item.title || 'reels').replace(/[^\w가-힣-]+/g, '_').slice(0, 28)}_9x16.${ext}`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 15000);
            mlToast(`🎬 9:16 영상(.${ext}) 다운로드 완료!`);
        } catch (err) {
            mlToast('⚠️ 영상 렌더링 오류: ' + (err && err.message ? err.message : '알 수 없는 오류'));
        } finally {
            try { if (audioCtx) await audioCtx.close(); } catch (_) {}
            _mlReelRecording = false;
            if (btn) { btn.disabled = false; btn.textContent = origTxt; }
        }
    };

    // =========================================================================
    // MEDIA GALLERY & QUICK LISTING PHOTO/VIDEO HANDLERS
    // =========================================================================
    async function downloadMlMediaUrl(url, filename) {
        const s = String(url || '').trim();
        if (!s) return false;
        const cleanName = String(filename || '최가네_매물미디어').replace(/[^\w가-힣.-]+/g, '_');
        if (s.startsWith('data:') || s.startsWith('blob:')) {
            const a = document.createElement('a');
            a.href = s;
            a.download = cleanName;
            a.click();
            return true;
        }
        try {
            const r = await fetch(s, { mode: 'cors' });
            if (!r.ok) throw new Error('HTTP ' + r.status);
            const blob = await r.blob();
            const objUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = objUrl;
            a.download = cleanName;
            a.click();
            setTimeout(() => URL.revokeObjectURL(objUrl), 15000);
            return true;
        } catch (_) {
            window.open(s, '_blank', 'noopener,noreferrer');
            return false;
        }
    }
    window.mlDownloadMediaFile = downloadMlMediaUrl;

    function guessMediaExt(url, fallback) {
        const m = String(url || '').match(/\.(jpg|jpeg|png|webp|gif|mp4|mov|webm|m4v)(?:\?|$)/i);
        if (m) return m[1].toLowerCase();
        if (String(url || '').startsWith('data:image/png')) return 'png';
        if (String(url || '').startsWith('data:image/webp')) return 'webp';
        return fallback || 'jpg';
    }

    function compressLocalImageFile(file, maxDim = 1080, quality = 0.80) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('파일 읽기 실패'));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('이미지 디코딩 실패'));
                img.onload = () => {
                    const iw = img.naturalWidth || img.width || 1;
                    const ih = img.naturalHeight || img.height || 1;
                    const ratio = Math.min(1, maxDim / Math.max(iw, ih));
                    const cw = Math.max(1, Math.round(iw * ratio));
                    const ch = Math.max(1, Math.round(ih * ratio));
                    const c = document.createElement('canvas');
                    c.width = cw;
                    c.height = ch;
                    const ctx = c.getContext('2d');
                    ctx.drawImage(img, 0, 0, cw, ch);
                    resolve(c.toDataURL('image/jpeg', quality));
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    function findMlPostByQuery(rawQuery, posts) {
        const q = String(rawQuery || '').trim();
        if (!q || !Array.isArray(posts) || posts.length === 0) return null;
        const digits = q.replace(/[^\d]/g, '');
        if (digits.length >= 3) {
            const exactNo = posts.find(p => p && getMlPostPropNo(p) === digits);
            if (exactNo) return exactNo;
            const exactId = posts.find(p => p && String(p.id) === digits);
            if (exactId) return exactId;
        }
        const low = q.toLowerCase();
        return posts.find(p => p && (`${p.title || ''} ${getMlPostPropNo(p)} ${p.category || ''}`).toLowerCase().includes(low)) || null;
    }

    function renderQuickMediaBox() {
        const box = document.getElementById('ml-quick-media-box');
        if (!box) return;
        if (!_mlQuickPost) {
            box.classList.add('hidden');
            box.innerHTML = '';
            return;
        }
        box.classList.remove('hidden');
        const post = _mlQuickPost;
        const propNo = getMlPostPropNo(post);
        const media = extractMlPostMedia(post);
        const existingItem = _mlItems.find(x => (post.id && String(x.postId) === String(post.id)) || (propNo && String(x.propNo || x.listingNo) === propNo));

        const videosHtml = media.videos.length > 0 ? `
            <div class="space-y-2">
                <div class="text-xs font-black text-purple-800">🎥 등록된 매물 동영상 (${media.videos.length}개)</div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    ${media.videos.map((vUrl, vi) => {
                        const info = classifyMlVideo(vUrl);
                        if (info.type === 'youtube') {
                            return `
                                <div class="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2 min-w-0">
                                    <div class="aspect-video w-full rounded-lg overflow-hidden bg-slate-950">
                                        <iframe src="${mlEsc(info.embedUrl)}" title="유튜브 영상" class="w-full h-full border-0" allowfullscreen loading="lazy"></iframe>
                                    </div>
                                    <div class="flex flex-wrap items-center justify-between gap-1.5">
                                        <span class="text-[11px] font-black text-rose-700">▶ 유튜브 #${vi + 1}</span>
                                        <div class="flex gap-1.5">
                                            <a href="${mlEsc(info.watchUrl)}" target="_blank" rel="noopener noreferrer" class="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-black no-underline">유튜브 ↗</a>
                                            <button type="button" onclick="window.mlCopyQuickVideo(${vi})" class="px-2 py-1 rounded-lg bg-slate-100 text-slate-800 text-[11px] font-bold cursor-pointer">📋 복사</button>
                                        </div>
                                    </div>
                                </div>
                            `;
                        }
                        return `
                            <div class="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2 min-w-0">
                                <video controls playsinline preload="metadata" class="w-full max-h-60 rounded-lg bg-black" src="${mlEsc(info.url)}"></video>
                                <div class="flex flex-wrap items-center justify-between gap-1.5">
                                    <span class="text-[11px] font-black text-[#0B2545]">🎥 MP4 동영상 #${vi + 1}</span>
                                    <div class="flex gap-1.5">
                                        <button type="button" onclick="window.mlDownloadQuickVideo(${vi})" class="px-2.5 py-1 rounded-lg bg-[#003891] text-white text-[11px] font-black cursor-pointer">⬇️ 영상 저장</button>
                                        <button type="button" onclick="window.mlCopyQuickVideo(${vi})" class="px-2 py-1 rounded-lg bg-slate-100 text-slate-800 text-[11px] font-bold cursor-pointer">📋 복사</button>
                                    </div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        ` : `<div class="text-[11px] font-bold text-slate-500">🎥 이 매물에는 업로드된 원본 MP4·유튜브 동영상이 없습니다. (아래 사진으로 9:16 릴스 영상을 바로 생성할 수 있습니다)</div>`;

        const photosHtml = media.photos.length > 0 ? `
            <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2">
                ${media.photos.map((u, pi) => `
                    <div class="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between min-w-0">
                        <a href="${mlEsc(u)}" target="_blank" rel="noopener noreferrer" class="relative block aspect-[4/3] bg-slate-100 overflow-hidden">
                            <img src="${mlEsc(u)}" alt="매물 사진 ${pi + 1}" loading="lazy" class="w-full h-full object-cover" />
                            <span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-950/75 text-white text-[10px] font-black">#${pi + 1}</span>
                        </a>
                        <button type="button" onclick="window.mlDownloadQuickPhoto(${pi})" class="w-full py-1.5 bg-slate-50 hover:bg-[#003891] hover:text-white text-[#003891] text-[11px] font-black cursor-pointer transition">⬇️ 저장</button>
                    </div>
                `).join('')}
            </div>
        ` : `<div class="text-xs font-bold text-slate-500">등록된 사진이 없습니다.</div>`;

        box.innerHTML = `
            <div class="rounded-xl border border-blue-200 bg-white p-3.5 space-y-3 min-w-0">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <span class="px-2 py-0.5 rounded-md bg-[#0B2545] text-amber-300 text-[11px] font-black">#${mlEsc(propNo)}</span>
                            <span class="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-black">📸 사진 ${media.photos.length}장</span>
                            <span class="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-[11px] font-black">🎥 동영상 ${media.videos.length}개</span>
                        </div>
                        <div class="font-black text-xs sm:text-sm text-[#0B2545] mt-1 break-keep">${mlEsc(post.title || '')}</div>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                        ${media.photos.length > 0 ? `<button type="button" id="ml-btn-quick-dl-all" onclick="window.mlDownloadAllQuickPhotos()" class="px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black cursor-pointer">📦 사진 전체 저장</button>` : ''}
                        ${existingItem ? `
                            <button type="button" onclick="window.mlOpenItem('${mlEsc(existingItem.id)}', 'media')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer">📂 보관함 항목 열기</button>
                        ` : `
                            <button type="button" onclick="window.mlSaveQuickListingToLibrary()" class="px-3 py-1.5 rounded-xl bg-[#003891] hover:bg-blue-800 text-white text-xs font-black cursor-pointer">+ 보관함에 매물 세트 저장</button>
                        `}
                        <button type="button" onclick="window.mlClearQuickMedia()" class="px-2 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold cursor-pointer">✕</button>
                    </div>
                </div>
                ${videosHtml}
                ${photosHtml}
            </div>
        `;
    }

    window.mlLookupListingMedia = async function (queryOpt) {
        const inp = document.getElementById('ml-quick-prop-input');
        const q = String(queryOpt != null ? queryOpt : (inp ? inp.value : '')).trim();
        if (inp && queryOpt != null) inp.value = q;
        if (!q) return mlToast('매물번호(예: 1860) 또는 매물 제목을 입력해 주세요.');
        const posts = await loadMlPostsCache(false);
        const found = findMlPostByQuery(q, posts);
        if (!found) return mlToast(`⚠️ "${q}"에 해당하는 등록 매물을 찾지 못했습니다.`);
        _mlQuickPost = found;
        renderQuickMediaBox();
        const media = extractMlPostMedia(found);
        mlToast(`📸 #${getMlPostPropNo(found)} 매물 사진 ${media.photos.length}장 · 동영상 ${media.videos.length}개를 불러왔습니다!`);
    };

    window.mlClearQuickMedia = function () {
        _mlQuickPost = null;
        renderQuickMediaBox();
    };

    window.mlDownloadQuickPhoto = async function (idx) {
        if (!_mlQuickPost) return;
        const media = extractMlPostMedia(_mlQuickPost);
        const u = media.photos[idx];
        if (!u) return;
        const no = getMlPostPropNo(_mlQuickPost) || '매물';
        const ext = guessMediaExt(u, 'jpg');
        await downloadMlMediaUrl(u, `최가네_${no}_사진_${String(idx + 1).padStart(2, '0')}.${ext}`);
        mlToast(`⬇️ #${no} 사진 ${idx + 1}번 저장을 시작했습니다.`);
    };

    window.mlDownloadAllQuickPhotos = async function () {
        if (!_mlQuickPost) return;
        const media = extractMlPostMedia(_mlQuickPost);
        if (!media.photos.length) return;
        const btn = document.getElementById('ml-btn-quick-dl-all');
        if (btn) btn.disabled = true;
        const no = getMlPostPropNo(_mlQuickPost) || '매물';
        for (let i = 0; i < media.photos.length; i++) {
            const u = media.photos[i];
            const ext = guessMediaExt(u, 'jpg');
            await downloadMlMediaUrl(u, `최가네_${no}_사진_${String(i + 1).padStart(2, '0')}.${ext}`);
            await new Promise(r => setTimeout(r, 260));
        }
        if (btn) btn.disabled = false;
        mlToast(`📦 #${no} 사진 ${media.photos.length}장 저장 요청을 완료했습니다!`);
    };

    window.mlDownloadQuickVideo = async function (idx) {
        if (!_mlQuickPost) return;
        const media = extractMlPostMedia(_mlQuickPost);
        const u = media.videos[idx];
        if (!u) return;
        const no = getMlPostPropNo(_mlQuickPost) || '매물';
        const ext = guessMediaExt(u, 'mp4');
        await downloadMlMediaUrl(u, `최가네_${no}_동영상_${idx + 1}.${ext}`);
        mlToast(`🎥 #${no} 동영상 저장을 시작했습니다.`);
    };

    window.mlCopyQuickVideo = function (idx) {
        if (!_mlQuickPost) return;
        const media = extractMlPostMedia(_mlQuickPost);
        const u = media.videos[idx];
        if (u) mlCopy(u, '📋 동영상 주소가 복사되었습니다!');
    };

    function extractMlListingMeta(post) {
        const raw = String(post.content || '').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\r/g, '');
        const pick = (re) => {
            const m = raw.match(re);
            return m ? String(m[1] || m[0]).replace(/\s+/g, ' ').trim() : '';
        };
        const addr = pick(/(?:소재지|위치|주소)\s*[:：]\s*([^\n]+)/) || '대구광역시 수성구 일대 (상세 지번 상담 시 안내)';
        const price = pick(/(?:보증금\s*\/\s*월세|임대가|매매가|가격|금액)\s*[:：]\s*([^\n]+)/) || String(post.price || '상담 문의');
        const area = pick(/(?:전용면적|계약면적|공급면적|면적)\s*[:：]\s*([^\n]+)/) || '전용면적 ㎡(평) 현장·대장 확인';
        const floor = pick(/(?:해당층\s*\/\s*총층|층수|층)\s*[:：]\s*([^\n]+)/) || '현장·건축물대장 확인';
        const dirRaw = pick(/(?:방향)\s*[:：]\s*([^\n]+)/) || '남향 (주출입구 기준)';
        const direction = /기준/.test(dirRaw) ? dirRaw : `${dirRaw} (주출입구 기준)`;
        const moveIn = pick(/(?:입주가능일|입주시기|입주)\s*[:：]\s*([^\n]+)/) || '즉시입주 협의';
        const parking = pick(/(?:주차대수|주차)\s*[:：]\s*([^\n]+)/) || '주차 가능 (대장 기준 확인)';
        const usage = pick(/(?:건축물\s*용도|주용도|용도)\s*[:：]\s*([^\n]+)/) || '근린생활시설 / 업무시설';
        const areaWithSqm = /㎡|m2|m²/i.test(area) ? area : `${area} (㎡ 병기 확인)`;
        return { addr, price, area: areaWithSqm, floor, direction, moveIn, parking, usage };
    }

    window.mlSaveQuickListingToLibrary = async function () {
        if (!_mlQuickPost) return;
        const post = _mlQuickPost;
        const propNo = getMlPostPropNo(post);
        const media = extractMlPostMedia(post);
        const meta = extractMlListingMeta(post);
        const cleanTitle = String(post.title || `매물 #${propNo}`).replace(/\s+/g, ' ').trim();
        const res = await saveToMediaLibrary({
            id: `ml_prop_${propNo || post.id}`,
            kind: 'bundle',
            mode: 'property',
            category: '매물 사진·영상 세트',
            title: `[#${propNo}] ${cleanTitle}`,
            subtitle: `${meta.price} · ${meta.area} · 사진 ${media.photos.length}장${media.videos.length ? ` · 영상 ${media.videos.length}개` : ''}`,
            theme: getUserSavedStudioTheme(),
            postId: String(post.id || ''),
            propNo: propNo,
            listingNo: propNo,
            coverThumb: media.photos[0] || '',
            photoUrls: media.photos,
            videoUrls: media.videos,
            useCardPhotos: media.photos.length > 0,
            tags: ['최가네부동산', '대구매물', `매물${propNo}`],
            dmKeyword: propNo || '매물',
            cards: [
                {
                    kind: 'cover',
                    photoIdx: 0,
                    kicker: `최가네부동산 실매물 #${propNo}`,
                    title: cleanTitle.slice(0, 36),
                    highlight: `${meta.price} · ${meta.area}`,
                    points: [
                        `소재지 | ${meta.addr}`,
                        `해당층·방향 | ${meta.floor} · ${meta.direction}`
                    ],
                    tip: '밀어서 현장 실사진 & 상세 스펙 보기 →'
                },
                {
                    kind: 'content',
                    badgeNo: '01',
                    photoIdx: media.photos.length > 1 ? 1 : 0,
                    kicker: '핵심 매물 조건',
                    title: '면적 · 가격 · 입주 조건',
                    highlight: meta.price,
                    points: [
                        `면적 | ${meta.area}`,
                        `층수 / 용도 | ${meta.floor} / ${meta.usage}`,
                        `방향 / 주차 | ${meta.direction} / ${meta.parking}`,
                        `입주가능일 | ${meta.moveIn}`
                    ],
                    tip: '정확한 건축물대장·등기부등본 확인 후 안전하게 중개합니다.'
                },
                {
                    kind: 'closing',
                    kicker: '현장 투어 & 상담 문의',
                    title: `매물번호 #${propNo}\n지금 바로 문의하세요 📌`,
                    highlight: `댓글에 "${propNo}" 남겨주시면 상세 브리핑을 보내드립니다`,
                    points: [
                        '상호 | 최가네부동산공인중개사사무소',
                        '대표 개업공인중개사 | 최이명',
                        '소재지 | 대구광역시 수성구 수성동1가 72-3번지',
                        '개설등록번호 | 제27260-2024-00085호',
                        '상담문의 | 010-3548-4000 · choi114.com · 최가네부동산로그'
                    ],
                    tip: '※ 중개대상물 표시·광고 규정 준수 (면적 ㎡ 병기 · 방향 기준점 명시)'
                }
            ],
            reelsScenes: [
                { id: 's1', duration: 3.5, photoIdx: 0, badge: `실매물 #${propNo}`, bigStat: meta.price.slice(0, 18), headline: cleanTitle.slice(0, 30), subtext: meta.area, script: `매물번호 ${propNo}번 현장 실매물입니다. ${meta.price}, ${meta.area} 조건입니다.` },
                { id: 's2', duration: 4.0, photoIdx: media.photos.length > 1 ? 1 : 0, badge: '현장 체크포인트', bigStat: meta.floor.slice(0, 16), headline: `${meta.direction} · ${meta.moveIn}`, subtext: `${meta.addr} · ${meta.parking}`, script: `소재지는 ${meta.addr}, ${meta.floor}, ${meta.direction}이며 ${meta.moveIn} 가능합니다.` },
                { id: 's3', duration: 4.5, type: 'legal', badge: '상담 문의', bigStat: `댓글 "${propNo}"`, headline: '현장 투어는 최가네부동산', subtext: '최가네부동산공인중개사사무소 | 대표 최이명 | 대구광역시 수성구 수성동1가 72-3번지 | 제27260-2024-00085호 | 010-3548-4000', script: `자세한 투어 문의는 댓글에 ${propNo} 남겨주시거나 010-3548-4000으로 연락 주세요.` }
            ],
            copies: {
                instagram: `🏢 [매물번호 #${propNo}] ${cleanTitle}\n\n✅ 가격: ${meta.price}\n✅ 면적: ${meta.area}\n✅ 위치: ${meta.addr}\n✅ 층수/용도: ${meta.floor} / ${meta.usage}\n✅ 방향: ${meta.direction}\n✅ 입주/주차: ${meta.moveIn} / ${meta.parking}\n\n💬 댓글에 "${propNo}" 남겨주시면 상세 자료 보내드립니다!\n\n🏢 최가네부동산공인중개사사무소 | 대표 최이명\n📍 대구광역시 수성구 수성동1가 72-3번지 (제27260-2024-00085호)\n📞 010-3548-4000 | choi114.com | 최가네부동산로그`,
                threads: `[1/2]\n대구 현장 실매물 #${propNo} — ${cleanTitle}\n가격 ${meta.price} / ${meta.area}\n\n[2/2]\n현장 사진·상세 스펙 확인: choi114.com (상담 010-3548-4000)`,
                blog: `[매물번호 #${propNo}] ${cleanTitle}\n\n• 소재지: ${meta.addr}\n• 가격: ${meta.price}\n• 면적: ${meta.area}\n• 층수/용도: ${meta.floor} / ${meta.usage}\n• 방향: ${meta.direction}\n• 주차/입주: ${meta.parking} / ${meta.moveIn}\n\n[중개사무소 정보]\n상호: 최가네부동산공인중개사사무소 | 대표: 최이명\n소재지: 대구광역시 수성구 수성동1가 72-3번지\n개설등록번호: 제27260-2024-00085호 | 전화: 010-3548-4000`
            },
            facts: []
        });
        renderQuickMediaBox();
        if (res && res.id) window.mlOpenItem(res.id, 'media');
    };

    window.mlDownloadPhotoByIdx = async function (idx) {
        const item = getActiveItem();
        if (!item) return;
        const photos = Array.isArray(item.photoUrls) ? item.photoUrls.filter(Boolean) : (item.coverThumb ? [item.coverThumb] : []);
        const u = photos[idx];
        if (!u) return;
        const safeName = String(item.propNo || item.listingNo || item.title || '매물').replace(/[^\w가-힣-]+/g, '_').slice(0, 24);
        const ext = guessMediaExt(u, 'jpg');
        await downloadMlMediaUrl(u, `최가네_${safeName}_사진_${String(idx + 1).padStart(2, '0')}.${ext}`);
        mlToast(`⬇️ 사진 ${idx + 1}번 저장을 시작했습니다.`);
    };

    window.mlDownloadAllPhotos = async function () {
        const item = getActiveItem();
        if (!item) return;
        const photos = Array.isArray(item.photoUrls) ? item.photoUrls.filter(Boolean) : (item.coverThumb ? [item.coverThumb] : []);
        if (!photos.length) return mlToast('저장할 사진이 없습니다.');
        const btn = document.getElementById('ml-btn-dl-all-photos');
        if (btn) btn.disabled = true;
        const safeName = String(item.propNo || item.listingNo || item.title || '매물').replace(/[^\w가-힣-]+/g, '_').slice(0, 24);
        for (let i = 0; i < photos.length; i++) {
            const u = photos[i];
            const ext = guessMediaExt(u, 'jpg');
            await downloadMlMediaUrl(u, `최가네_${safeName}_사진_${String(i + 1).padStart(2, '0')}.${ext}`);
            await new Promise(r => setTimeout(r, 260));
        }
        if (btn) btn.disabled = false;
        mlToast(`📦 매물 사진 ${photos.length}장 전체 저장 요청이 완료되었습니다!`);
    };

    window.mlDownloadVideoByIdx = async function (idx) {
        const item = getActiveItem();
        if (!item || !Array.isArray(item.videoUrls) || !item.videoUrls[idx]) return;
        const u = item.videoUrls[idx];
        const safeName = String(item.propNo || item.listingNo || item.title || '매물').replace(/[^\w가-힣-]+/g, '_').slice(0, 24);
        const ext = guessMediaExt(u, 'mp4');
        await downloadMlMediaUrl(u, `최가네_${safeName}_동영상_${idx + 1}.${ext}`);
        mlToast(`🎥 동영상 ${idx + 1}번 저장을 시작했습니다.`);
    };

    window.mlCopyVideoByIdx = function (idx) {
        const item = getActiveItem();
        if (!item || !Array.isArray(item.videoUrls) || !item.videoUrls[idx]) return;
        mlCopy(item.videoUrls[idx], '📋 동영상 주소가 복사되었습니다!');
    };

    window.mlSetCoverPhoto = function (idx) {
        const item = getActiveItem();
        if (!item || item.source === 'cardnews_json') return;
        const photos = Array.isArray(item.photoUrls) ? item.photoUrls.filter(Boolean) : [];
        if (idx <= 0 || idx >= photos.length) return;
        const [picked] = photos.splice(idx, 1);
        photos.unshift(picked);
        item.photoUrls = photos;
        item.coverThumb = picked;
        renderMediaLibraryList();
        renderDetailViewer();
        mlToast('⭐ 대표 사진(#1)을 변경했습니다! (저장하려면 [💾 클라우드 저장] 클릭)');
    };

    window.mlRemovePhoto = function (idx) {
        const item = getActiveItem();
        if (!item || item.source === 'cardnews_json') return;
        const photos = Array.isArray(item.photoUrls) ? item.photoUrls.filter(Boolean) : [];
        if (idx < 0 || idx >= photos.length) return;
        photos.splice(idx, 1);
        item.photoUrls = photos;
        item.coverThumb = photos[0] || '';
        renderMediaLibraryList();
        renderDetailViewer();
        mlToast('🗑️ 사진을 목록에서 제거했습니다.');
    };

    window.mlApplyPhotoToCurrentCard = function (idx) {
        const item = getActiveItem();
        if (!item || item.source === 'cardnews_json' || !Array.isArray(item.cards) || !item.cards.length) return;
        _mlCardIdx = Math.max(0, Math.min(item.cards.length - 1, _mlCardIdx));
        item.useCardPhotos = true;
        item.cards[_mlCardIdx].photoIdx = idx;
        _mlViewTab = 'card';
        renderDetailViewer();
        mlToast(`🎨 ${_mlCardIdx + 1}P 카드에 #${idx + 1} 사진을 적용했습니다!`);
    };

    window.mlToggleUseCardPhotos = function (checked) {
        const item = getActiveItem();
        if (!item) return;
        item.useCardPhotos = Boolean(checked);
        renderDetailViewer();
    };

    window.mlSetCardPhotoIdx = function (photoIdx) {
        const item = getActiveItem();
        if (!item || !Array.isArray(item.cards) || !item.cards[_mlCardIdx]) return;
        if (photoIdx === null || photoIdx === undefined) {
            delete item.cards[_mlCardIdx].photoIdx;
        } else {
            item.cards[_mlCardIdx].photoIdx = Number(photoIdx);
        }
        renderDetailViewer();
    };

    window.mlSetReelPhotoIdx = function (sceneIdx, photoIdx) {
        const item = getActiveItem();
        if (!item || !Array.isArray(item.reelsScenes) || !item.reelsScenes[sceneIdx]) return;
        if (photoIdx === null || photoIdx === undefined) {
            delete item.reelsScenes[sceneIdx].photoIdx;
        } else {
            item.reelsScenes[sceneIdx].photoIdx = Number(photoIdx);
        }
        _mlReelIdx = sceneIdx;
        renderDetailViewer();
    };

    window.mlImportPhotosFromPropNo = async function () {
        const item = getActiveItem();
        if (!item || item.source === 'cardnews_json') return;
        const inp = document.getElementById('ml-import-prop-input');
        const q = String(inp ? inp.value : (item.propNo || item.listingNo || '')).trim();
        if (!q) return mlToast('불러올 매물번호(예: 1860)를 입력해 주세요.');
        const posts = await loadMlPostsCache(false);
        const post = findMlPostByQuery(q, posts);
        if (!post) return mlToast(`⚠️ "${q}" 매물을 찾지 못했습니다.`);
        const media = extractMlPostMedia(post);
        const curP = Array.isArray(item.photoUrls) ? item.photoUrls.filter(Boolean) : [];
        const curV = Array.isArray(item.videoUrls) ? item.videoUrls.filter(Boolean) : [];
        item.photoUrls = [...new Set([...media.photos, ...curP])].slice(0, 24);
        item.videoUrls = [...new Set([...media.videos, ...curV])].slice(0, 10);
        if (item.photoUrls[0]) item.coverThumb = item.photoUrls[0];
        item.postId = String(post.id || item.postId || '');
        item.propNo = getMlPostPropNo(post) || item.propNo || '';
        item.useCardPhotos = item.photoUrls.length > 0;
        renderMediaLibraryList();
        renderDetailViewer();
        mlToast(`🔗 #${item.propNo} 매물 사진 ${media.photos.length}장 · 동영상 ${media.videos.length}개를 연결했습니다! ([💾 클라우드 저장] 클릭 시 영구 보관)`);
    };

    window.mlAddLocalPhotos = async function (inputEl) {
        const item = getActiveItem();
        const files = inputEl && inputEl.files ? Array.from(inputEl.files) : [];
        if (!item || item.source === 'cardnews_json' || !files.length) return;
        const curP = Array.isArray(item.photoUrls) ? item.photoUrls.filter(Boolean) : [];
        const room = Math.max(0, 24 - curP.length);
        if (room <= 0) {
            inputEl.value = '';
            return mlToast('⚠️ 사진은 항목당 최대 24장까지 보관할 수 있습니다.');
        }
        const picked = files.slice(0, Math.min(room, 8));
        mlToast(`📸 사진 ${picked.length}장을 최적화해 추가하는 중...`);
        const added = [];
        for (const f of picked) {
            try {
                const dataUrl = await compressLocalImageFile(f, 1080, 0.80);
                added.push(dataUrl);
            } catch (_) {}
        }
        inputEl.value = '';
        if (!added.length) return mlToast('⚠️ 이미지 변환에 실패했습니다.');
        item.photoUrls = [...curP, ...added].slice(0, 24);
        if (!item.coverThumb && item.photoUrls[0]) item.coverThumb = item.photoUrls[0];
        item.useCardPhotos = true;
        renderMediaLibraryList();
        renderDetailViewer();
        mlToast(`✅ 내 사진 ${added.length}장을 추가했습니다! ([💾 클라우드 저장] 클릭 시 영구 보관)`);
    };

    window.mlAddVideoUrl = function () {
        const item = getActiveItem();
        if (!item || item.source === 'cardnews_json') return;
        const inp = document.getElementById('ml-add-video-url');
        const raw = String(inp ? inp.value : '').trim();
        if (!raw || !/^https?:\/\//i.test(raw)) {
            return mlToast('올바른 동영상 주소(https://...mp4 또는 유튜브 링크)를 입력해 주세요.');
        }
        const curV = Array.isArray(item.videoUrls) ? item.videoUrls.filter(Boolean) : [];
        if (curV.includes(raw)) return mlToast('이미 등록된 동영상 주소입니다.');
        item.videoUrls = [...curV, raw].slice(0, 10);
        if (inp) inp.value = '';
        renderMediaLibraryList();
        renderDetailViewer();
        mlToast('🎥 동영상을 보관함에 추가했습니다! ([💾 클라우드 저장] 클릭 시 영구 보관)');
    };

    window.mlRemoveVideoUrl = function (idx) {
        const item = getActiveItem();
        if (!item || item.source === 'cardnews_json') return;
        const curV = Array.isArray(item.videoUrls) ? item.videoUrls.filter(Boolean) : [];
        if (idx < 0 || idx >= curV.length) return;
        curV.splice(idx, 1);
        item.videoUrls = curV;
        renderMediaLibraryList();
        renderDetailViewer();
        mlToast('🗑️ 동영상을 목록에서 제거했습니다.');
    };

    window.mlEditCopyField = function (field, val) {
        const item = getActiveItem();
        if (!item) return;
        if (!item.copies) item.copies = {};
        item.copies[field] = val;
    };

    window.mlCopyField = function (field, okMsg) {
        const item = getActiveItem();
        if (!item || !item.copies) return;
        mlCopy(item.copies[field] || '', okMsg);
    };

    window.mlSaveActiveChanges = async function () {
        const item = getActiveItem();
        if (!item || item.source === 'cardnews_json') return;
        item.updatedAt = Date.now();
        const synced = await persistMediaLibrary(`chore(media-library): edit ${item.title.slice(0, 36)} [skip ci] [skip vercel]`);
        renderMediaLibraryList();
        mlToast(synced ? '☁️ 수정 내용이 홈페이지 클라우드 보관함에 저장되었습니다!' : '💾 수정 내용이 로컬 보관함에 저장되었습니다.');
    };

    window.mlToggleStatus = async function (id) {
        const item = _mlItems.find(x => String(x.id) === String(id));
        if (!item) return;
        item.status = item.status === 'published' ? 'draft' : 'published';
        item.updatedAt = Date.now();
        renderMediaLibraryList();
        const synced = await persistMediaLibrary(`chore(media-library): mark ${item.id} as ${item.status} [skip ci] [skip vercel]`);
        mlToast(item.status === 'published'
            ? `✅ "${item.title.slice(0, 22)}" 업로드 완료로 표시했습니다${synced ? ' (클라우드 동기화)' : ''}.`
            : `📝 "${item.title.slice(0, 22)}" 미발행 상태로 되돌렸습니다.`
        );
    };

    window.mlDeleteItem = async function (id) {
        const item = _mlItems.find(x => String(x.id) === String(id));
        if (!item) return;
        if (!confirm(`"${item.title}" 항목을 보관함에서 삭제할까요?`)) return;
        if (item.fromDailyFactory || String(id).startsWith('ml_daily_')) {
            try {
                const rawDis = JSON.parse(localStorage.getItem('choi_ml_dismissed_daily_v1') || '[]');
                const set = new Set(Array.isArray(rawDis) ? rawDis.map(String) : []);
                set.add(String(id));
                localStorage.setItem('choi_ml_dismissed_daily_v1', JSON.stringify([...set].slice(-40)));
            } catch (_) {}
        }
        _mlItems = _mlItems.filter(x => String(x.id) !== String(id));
        if (String(_mlActiveId) === String(id)) _mlActiveId = null;
        renderMediaLibraryList();
        renderDetailViewer();
        await persistMediaLibrary(`chore(media-library): delete ${id} [skip ci] [skip vercel]`);
        mlToast('🗑️ 보관함에서 삭제되었습니다.');
    };

    window.mlCreateBlankBundle = async function () {
        const title = prompt('새로 만들 카드뉴스·릴스 주제를 입력해 주세요.\n예: 대구 수성구 상가 계약 전 필수 체크 5가지');
        if (!title || !title.trim()) return;
        const cleanTitle = title.trim();
        const res = await saveToMediaLibrary({
            kind: 'bundle',
            category: '직접 기획',
            title: cleanTitle,
            subtitle: '카드뉴스 + 9:16 릴스 올인원 초안',
            theme: getUserSavedStudioTheme(),
            tags: ['최가네부동산', '기획콘텐츠'],
            dmKeyword: '정보',
            cards: [
                {
                    kind: 'cover',
                    kicker: '최가네부동산 실무 정리',
                    title: cleanTitle,
                    highlight: '저장해 두고 필요할 때 바로 꺼내보세요',
                    points: ['핵심 1 | 첫 번째 핵심 포인트를 입력하세요', '핵심 2 | 두 번째 핵심 포인트를 입력하세요'],
                    tip: '밀어서 보기 →'
                },
                {
                    kind: 'content',
                    badgeNo: '01',
                    kicker: '체크포인트 ①',
                    title: '첫 번째 핵심 내용',
                    highlight: '한 줄 결론을 입력하세요',
                    points: ['항목 1 | 상세 내용을 입력하세요', '항목 2 | 상세 내용을 입력하세요'],
                    tip: '최가네부동산 실무 팁을 입력해 주세요.'
                },
                {
                    kind: 'closing',
                    kicker: '저장 & 공유 필수',
                    title: '도움이 되셨다면\n저장해 두세요 📌',
                    highlight: '댓글에 "정보" 남겨주시면 요약본을 보내드립니다',
                    points: [
                        '상호 | 최가네부동산공인중개사사무소',
                        '대표 개업공인중개사 | 최이명',
                        '소재지 | 대구광역시 수성구 수성동1가 72-3번지',
                        '개설등록번호 | 제27260-2024-00085호',
                        '상담문의 | 010-3548-4000 · choi114.com · 최가네부동산로그'
                    ],
                    tip: '※ 최신 기준 확인 후 상담해 드립니다.'
                }
            ],
            reelsScenes: [
                { id: 's1', duration: 3.5, badge: '핵심 요약', bigStat: '필수 체크', headline: cleanTitle, subtext: '최가네부동산 실무 정리', script: `${cleanTitle}, 핵심만 빠르게 정리해 드립니다.` },
                { id: 's2', duration: 4.5, badge: '핵심 포인트', bigStat: 'POINT 01', headline: '첫 번째 핵심을 입력하세요', subtext: '보조 설명 문구', script: '첫 번째 핵심 내용을 입력해 주세요.' },
                { id: 's3', duration: 4.5, badge: '저장 필수', bigStat: '댓글에 "정보"', headline: '대구 상가·사무실 상담은 최가네부동산', subtext: '최가네부동산공인중개사사무소 | 제27260-2024-00085호 | 010-3548-4000', script: '자세한 내용이 궁금하시면 댓글에 정보 남겨주세요. 최가네부동산 최이명 소장이었습니다.' }
            ],
            copies: {
                instagram: `📌 ${cleanTitle}\n\n댓글에 "정보" 남겨주시면 정리본을 DM으로 보내드립니다!\n\n🏢 최가네부동산공인중개사사무소 | 대표 최이명\n📍 대구광역시 수성구 수성동1가 72-3번지 (제27260-2024-00085호)\n📞 010-3548-4000 | choi114.com | 최가네부동산로그`,
                threads: `[1/2]\n${cleanTitle}\n\n[2/2]\n자세한 상담과 대구 상가·사무실 실매물은 choi114.com`,
                blog: `[추천 제목] ${cleanTitle}\n\n안녕하세요, 최가네부동산공인중개사사무소 대표소장 최이명입니다.`
            },
            facts: []
        });
        if (res && res.id) window.mlOpenItem(res.id, 'card');
    };

    window.mlSendToReelsStudio = function (id) {
        const item = _mlItems.find(x => String(x.id) === String(id));
        if (!item || !Array.isArray(item.reelsScenes) || item.reelsScenes.length === 0) {
            return mlToast('릴스 스튜디오로 보낼 씬 데이터가 없습니다.');
        }
        if (typeof window.openReelsStudioFromLibrary === 'function') {
            window.openReelsStudioFromLibrary(item);
        } else if (typeof window.openReelsStudioFromOsmu === 'function') {
            const isReMode = item.mode === 'realestate' || item.mode === 'property' || Boolean(item.propNo || item.postId);
            window.openReelsStudioFromOsmu({
                mode: isReMode ? 'realestate' : 'commerce',
                title: item.title,
                postId: item.postId || '',
                propNo: item.propNo || '',
                hook: item.reelsScenes[0] ? item.reelsScenes[0].headline : item.title,
                scenes: item.reelsScenes.map((sc, i) => ({
                    time: sc.badge || `씬 #${i + 1}`,
                    visual: sc.subtext || '',
                    caption: sc.bigStat ? `${sc.bigStat} · ${sc.headline || ''}` : (sc.headline || ''),
                    script: sc.script || ''
                }))
            });
        } else {
            mlToast('릴스 스튜디오 모듈을 불러오는 중입니다.');
        }
    };

    window.openMediaLibraryTab = function (itemId, viewTab) {
        if (itemId) _mlPendingOpen = { itemId, viewTab: viewTab || 'card' };
        if (typeof window.showAdminTab === 'function') window.showAdminTab('suite');
        if (typeof window.switchBrokerSuiteSubTab === 'function') window.switchBrokerSuiteSubTab('medialib');
        if (_mlMounted && _mlPendingOpen) {
            const req = _mlPendingOpen;
            _mlPendingOpen = null;
            window.mlOpenItem(req.itemId, req.viewTab);
        }
    };
})();
