/* ============================================================================
 * 최가네부동산 · 1인 AI 콘텐츠 팀 9:16 릴스·쇼츠 자동 영상 생성기 & VoiceStudio 연동 (reels-studio.js)
 * - 영상 1 보너스 HyperFrames 아이디어 이식: HTML5 Canvas 9:16 모션 영상 100% 브라우저 0원 렌더링 (.mp4/.webm)
 * - 영상 1 보너스 VoiceStudio 연동: 씬 대본/SRT 내보내기 + 로컬 음성 클로닝 오디오(.mp3/.wav/.m4a) 업로드 & 실시간 영상 합성
 * - DESIGN.md 준수: Pretendard · 네이비(#0B2545) · 코발트(#003891) · 골드(#F59E0B)
 * - 공인중개사법 표시·광고 무결점 가드레일: 부동산 모드 시 마지막 씬 법정 의무 표기 자동 삽입 + 금지어/㎡/방향기준점 검증
 * ============================================================================ */
(function () {
    'use strict';

    const FORBIDDEN_AD_RE = /(무조건\s*대박|100%\s*(수익|보장|확정)|확정\s*수익|최저가\s*보장|원금\s*보장|권리금\s*무조건)/i;

    let _rsMounted = false;
    let _rsPendingOsmuPayload = null;
    let _rsPendingLibraryItem = null;
    let _rsCurrentLibraryId = '';
    let _rsAllPosts = [];
    let _rsMode = 'realestate'; // 'realestate' | 'commerce'
    let _rsSelectedPost = null;
    let _rsScenes = [];
    let _rsActiveSceneIdx = 0;
    let _rsPhotos = []; // array of { url, img, loaded }
    let _rsStatutoryLines = [];
    let _rsPropNo = '';
    let _rsQuality = 'fhd'; // 'fhd' (1080x1920 default) | 'qhd' (1440x2560) | 'hd' (720x1280)
    let _rsPhotoFit = 'smart'; // 'smart' (horizontal sharp bokeh frame + vertical full-bleed) | 'wide_pan' (horizontal smooth cinema panorama scan) | 'cover' (always crop full-bleed)
    let _rsPanSpeed = 0.6; // 0.2~2.0x wide panorama glide speed (0.6x = natural cinema default, 2.0x = full edge-to-edge)
    try {
        const savedPs = parseFloat(localStorage.getItem('choi_reels_pan_speed_v1'));
        if (isFinite(savedPs) && savedPs >= 0.2 && savedPs <= 2.0) _rsPanSpeed = savedPs;
    } catch (_) {}
    let _rsPhotoOrder = 'original'; // 'original' | 'portrait_first' | 'landscape_first'
    let _rsSafeZone = false; // preview-only 9:16 Reels/Shorts Safe Zone overlay (auto-hidden during recording)
    let _rsTtsVoiceUri = '';
    try { _rsTtsVoiceUri = localStorage.getItem('choi_reels_tts_voice_v1') || ''; } catch (_) {}
    const RS_DUB_LANGUAGES = [
        { code: 'ko', flag: '🇰🇷', name: '한국어 (원본)', native: '한국어', bcp47: 'ko-KR' },
        { code: 'en', flag: '🇺🇸', name: '영어', native: 'English', bcp47: 'en-US' },
        { code: 'ja', flag: '🇯🇵', name: '일본어', native: '日本語', bcp47: 'ja-JP' },
        { code: 'zh-CN', flag: '🇨🇳', name: '중국어(간체)', native: '中文', bcp47: 'zh-CN' },
        { code: 'es', flag: '🇪🇸', name: '스페인어', native: 'Español', bcp47: 'es-ES' },
        { code: 'pt', flag: '🇧🇷', name: '포르투갈어', native: 'Português', bcp47: 'pt-BR' },
        { code: 'hi', flag: '🇮🇳', name: '힌디어', native: 'हिन्दी', bcp47: 'hi-IN' },
        { code: 'fr', flag: '🇫🇷', name: '프랑스어', native: 'Français', bcp47: 'fr-FR' },
        { code: 'de', flag: '🇩🇪', name: '독일어', native: 'Deutsch', bcp47: 'de-DE' },
        { code: 'vi', flag: '🇻🇳', name: '베트남어', native: 'Tiếng Việt', bcp47: 'vi-VN' },
        { code: 'th', flag: '🇹🇭', name: '태국어', native: 'ไทย', bcp47: 'th-TH' },
        { code: 'id', flag: '🇮🇩', name: '인도네시아어', native: 'Bahasa Indonesia', bcp47: 'id-ID' },
        { code: 'ru', flag: '🇷🇺', name: '러시아어', native: 'Русский', bcp47: 'ru-RU' },
        { code: 'ar', flag: '🇸🇦', name: '아랍어', native: 'العربية', bcp47: 'ar-SA' },
        { code: 'it', flag: '🇮🇹', name: '이탈리아어', native: 'Italiano', bcp47: 'it-IT' },
        { code: 'tr', flag: '🇹🇷', name: '튀르키예어', native: 'Türkçe', bcp47: 'tr-TR' }
    ];
    let _rsDubLang = 'ko';
    let _rsDubAppliedLang = 'ko';
    let _rsDubTranslateScreen = true;
    let _rsDubOriginalSnapshot = null; // Backup of original Korean scenes/texts before dubbing
    let _rsDubBusy = false;
    let _rsDubLastAudioBlob = null;
    let _rsDubLastLang = 'ko';
    let _rsTheme = 'editorial';
    let _rsMotionStyle = 'editorial_reveal'; // 'editorial_reveal' | 'kinetic_word' | 'marker_sweep' | 'coral_pill' | 'bang_whip'
    let _rsMascot = 'none'; // 'none' | 'mochi' | 'broker' | 'robot'
    let _rsFontsReady = false;
    let _rsPlaying = false;
    let _rsRecording = false;
    let _rsRafId = null;
    let _rsPlayStartTs = 0;
    let _rsWriterStyle = (typeof window !== 'undefined' && window.ChoiCopyWriter && typeof window.ChoiCopyWriter.getSavedStyle === 'function')
        ? window.ChoiCopyWriter.getSavedStyle()
        : 'column';
    let _rsPolishing = false;

    const RS_STYLE_STORAGE_KEY = 'choi_reels_style_system_v1';
    const RS_FONT_STACK = '"Pretendard", "Pretendard Variable", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    const RS_QUALITIES = {
        fhd: { w: 1080, h: 1920, bps: 12000000, label: '1080×1920 (Full HD 고화질 · 권장)', short: '1080×1920 FHD · 12Mbps' },
        qhd: { w: 1440, h: 2560, bps: 18000000, label: '1440×2560 (2K QHD 초고화질)', short: '1440×2560 2K · 18Mbps' },
        hd: { w: 720, h: 1280, bps: 6500000, label: '720×1280 (가벼운 HD)', short: '720×1280 HD · 6.5Mbps' }
    };

    const RS_MOTION_STYLES = [
        { id: 'editorial_reveal', label: '✨ 에디토리얼 리빌 (기본)' },
        { id: 'coral_pill', label: '🧡 릴스 코랄 강조 박스 (단어 팝 · 추천)' },
        { id: 'bang_whip', label: '⚡ 뱅 모션 키네틱 휩 (안티-PPT)' },
        { id: 'kinetic_word', label: '🔥 DOAC 단어별 포커스' },
        { id: 'marker_sweep', label: '🖍️ Ali 형광펜 스윕' }
    ];

    const RS_MASCOTS = [
        { id: 'none', label: '🚫 캐릭터 없음' },
        { id: 'mochi', label: '🤍 찹쌀떡 리액터 (인스타 릴스 스타일)' },
        { id: 'broker', label: '🏢 최가네 소장님 캐릭터' },
        { id: 'robot', label: '🤖 AI 어시스턴트 봇' }
    ];

    const RS_SHOT_RECIPES = [
        { id: 'auto', label: '🎬 기본 자동 연출' },
        { id: 'speed_lines_hook', label: '⚡ 집중선 3초 훅 (Speed Lines)' },
        { id: 'ranking_board', label: '🏆 라이브 순위 차트 (TOP 순위표)' },
        { id: 'big_stat_counter', label: '🔢 초대형 숫자 카운트업' },
        { id: 'aurora_flip', label: '🌌 오로라 블룸 반전' },
        { id: 'split_compare', label: '⚖️ 좌우 조건 비교 (Before/After)' },
        { id: 'whisper_focus', label: '🔎 스포트라이트 줌캐스트' },
        { id: 'comment_dm_cta', label: '💬 댓글→DM 자동응답 CTA' }
    ];

    const RS_THEMES = [
        { id: 'editorial', label: '✨ 매거진 에디토리얼', desc: '시네마 그라데이션 · 샴페인 골드 (추천)', dot: '#E8C574' },
        { id: 'cream_ranking', label: '🏆 크림 랭킹 쇼츠', desc: 'HyperFrames 스타일 · 크림 페이퍼 · 만화 집중선 · 보라→시안', dot: '#A855F7', defaultMotion: 'coral_pill' },
        { id: 'black_explainer', label: '🌌 블랙 익스플레이너', desc: 'Anything2Explainer · 블랙 도트 웨이브 · 화이트 라인아트 · 바이올렛', dot: '#8B5CF6', defaultMotion: 'kinetic_word' },
        { id: 'doac_noir', label: '🖤 DOAC 시네마 누아르', desc: 'The Diary Of A CEO · 매트 옵시디언 · 크림·골드', dot: '#E8C574', defaultMotion: 'kinetic_word' },
        { id: 'ali_paper', label: '📄 Ali 웜 페이퍼', desc: 'Ali Abdaal · 도트 페이퍼 · 파스텔 형광펜 스윕', dot: '#FDE68A', defaultMotion: 'marker_sweep' },
        { id: 'arthur_editorial', label: '🏛️ Arthur 에디토리얼', desc: 'Dr. Arthur Brooks · 딥슬레이트 · 스카이 코발트', dot: '#60A5FA', defaultMotion: 'editorial_reveal' },
        { id: 'glass_card', label: '💎 프로스트 글래스', desc: '모던 네이비 반투명 글래스 카드', dot: '#38BDF8' },
        { id: 'minimal_white', label: '🏛️ 갤러리 화이트', desc: '건축 매거진 화이트 프레임', dot: '#CBD5E1' },
        { id: 'bold_shorts', label: '🔥 임팩트 숏폼', desc: '핵심 숫자 코발트 하이라이트', dot: '#004DC1' },
        { id: 'warm_ivory', label: '🤍 웜 아이보리', desc: '킨포크 감성 아이보리 · 골드 테두리', dot: '#D6C4A1' },
        { id: 'clean_frame', label: '🖼️ 클린 미니멀', desc: '순백 와이드 사진 · 군더더기 제로', dot: '#0F172A' },
        { id: 'midnight_gold', label: '👑 미드나잇 골드', desc: 'VIP 빌딩 · 샴페인 골드 인셋 프레임', dot: '#D4AF37' },
        { id: 'cinema_lower', label: '🎬 시네마 로어서드', desc: '사진 85% 노출 · 다큐멘터리 자막', dot: '#60A5FA' },
        { id: 'classic', label: '🏢 최가네 클래식', desc: '딥 네이비 · 앰버 골드 · 신뢰감 기본형 (카드뉴스 통일)', dot: '#F59E0B' },
        { id: 'warm_sand', label: '🌿 웜 샌드 베이지', desc: '에스프레소 브라운 · 린넨 베이지 · 감성 인테리어 (카드뉴스 통일)', dot: '#C28550' },
        { id: 'sage_forest', label: '🌲 세이지 포레스트', desc: '딥 포레스트 그린 · 샴페인 골드 · 사옥/병의원 (카드뉴스 통일)', dot: '#E5C17B' },
        { id: 'monochrome_slate', label: '▫️ 모노 블랙 & 실버', desc: '무채색 건축 포트폴리오 · 군더더기 제로 (카드뉴스 통일)', dot: '#64748B' }
    ];

    const RS_DARK_ACCENT_MAP = {
        classic: { bg0: '#0B2545', bg1: '#003891', bg2: '#071B36', scrim: '8, 22, 48', accent: '#F59E0B', bright: '#FCD34D', border: 'rgba(245, 158, 11, 0.44)', pillBg: 'rgba(11, 37, 69, 0.80)' },
        warm_sand: { bg0: '#2D231E', bg1: '#43332B', bg2: '#1A1310', scrim: '26, 18, 14', accent: '#C28550', bright: '#E7B98A', border: 'rgba(231, 185, 138, 0.46)', pillBg: 'rgba(45, 35, 30, 0.82)' },
        sage_forest: { bg0: '#0F352C', bg1: '#174D40', bg2: '#081D18', scrim: '9, 28, 23', accent: '#E5C17B', bright: '#F4DCA6', border: 'rgba(229, 193, 123, 0.44)', pillBg: 'rgba(15, 53, 44, 0.82)' },
        monochrome_slate: { bg0: '#111827', bg1: '#1F2937', bg2: '#090D16', scrim: '10, 14, 22', accent: '#CBD5E1', bright: '#F8FAFC', border: 'rgba(203, 213, 225, 0.36)', pillBg: 'rgba(17, 24, 39, 0.82)' }
    };

    const RS_BGM_PRESETS = [
        { id: 'lofi_lounge', label: '☕ 모던 로파이 라운지 (상가·카페 추천)', bpm: 84 },
        { id: 'luxury_piano', label: '🎹 럭셔리 펠트 피아노 (빌딩·고급매물 추천)', bpm: 72 },
        { id: 'city_chill', label: '🌆 시티 칠 브리즈 (사무실·역세권 추천)', bpm: 96 },
        { id: 'bright_acoustic', label: '☀️ 브라이트 데일리 (밝은 매물·공구 추천)', bpm: 104 },
        { id: 'corporate_minimal', label: '🏢 프리미엄 브리핑 (투자·분석 추천)', bpm: 88 },
        { id: 'none', label: '🔇 배경음악 없음', bpm: 0 }
    ];

    // 100% Editable Global Brand / Footer / Legal Slide Texts
    function getDefaultRsTexts(mode, propNo) {
        const isRe = mode === 'realestate';
        return {
            brandTop: isRe ? 'CHOI REAL ESTATE' : 'CURATED PICK',
            eyebrowSub: isRe ? `CHOI REAL ESTATE${propNo ? ' · NO.' + propNo : ''}` : 'RECOMMENDED PICK',
            footerLeft: isRe ? '최가네부동산공인중개사사무소 · 제27260-2024-00085호' : '밀어서 보기 → · 댓글로 링크 받기',
            footerRight: isRe ? '010-3548-4000' : '',
            legalEyebrow: 'OFFICIAL LISTING SPECIFICATION',
            legalPill: '표시·광고법 준수',
            legalCardTitle: '중개대상물 표시·광고 필수 기재사항',
            legalFooterNote: '현장 직접 방문 · 건축물대장 확인 완료 실매물  ·  choi114.com',
            officeName: '최가네부동산공인중개사사무소',
            officeRep: '최이명 (개업공인중개사)',
            officeAddr: '대구광역시 수성구 수성동1가 72-3번지',
            officeReg: '제27260-2024-00085호 (매수대리 12-25-21)',
            officePhone: '010-3548-4000  ·  053-746-7114',
            officeChannel: 'choi114.com  ·  최가네부동산로그'
        };
    }
    let _rsTexts = getDefaultRsTexts('realestate', '');
    let _rsTextsDirty = {};

    function refreshAutoRsTexts(forceReset) {
        const defs = getDefaultRsTexts(_rsMode, _rsPropNo);
        if (forceReset) {
            _rsTexts = { ...defs };
            _rsTextsDirty = {};
        } else {
            Object.keys(defs).forEach(k => {
                if (!_rsTextsDirty[k]) _rsTexts[k] = defs[k];
            });
        }
        syncRsGlobalTextInputs();
    }

    function syncRsGlobalTextInputs() {
        Object.keys(_rsTexts).forEach(k => {
            const el = document.getElementById(`rs-txt-${k}`);
            if (el && el.value !== _rsTexts[k]) el.value = _rsTexts[k];
        });
    }

    // Narration (Vrew / VoiceStudio / Direct Recording) Audio State
    let _rsAudioFile = null;
    let _rsAudioUrl = '';
    let _rsAudioDuration = 0;
    let _rsAudioName = '';
    let _rsAudioBuffer = null;
    let _rsVoiceVol = 1.0; // 0.0 ~ 1.5 (100% default)

    // BGM State (Built-in Royalty-Free Synthesizer + Custom Upload + Auto End Fade)
    let _rsBgmPreset = 'lofi_lounge';
    let _rsBgmCustomFile = null;
    let _rsBgmCustomName = '';
    let _rsBgmCustomDuration = 0;
    let _rsBgmCustomBuffer = null;
    let _rsBgmVol = 0.18; // 0.0 ~ 1.0 (18% default — soft behind narration)
    let _rsBgmAutoDuck = true;
    const _rsBgmPresetCache = {};

    // Live Preview & Audition Web Audio Nodes
    let _rsLiveAudioCtx = null;
    let _rsLiveVoiceGain = null;
    let _rsLiveBgmGain = null;
    let _rsLiveVoiceSrc = null;
    let _rsLiveBgmSrc = null;
    let _rsBgmAuditionCtx = null;
    let _rsBgmAuditionSrc = null;
    let _rsBgmAuditionPlaying = false;

    // Vrew / SRT / VTT Subtitle Import State
    let _rsSrtCues = []; // [{ start, end, text }]
    let _rsSrtName = '';
    let _rsSrtDuration = 0;
    let _rsSrtDisplayMode = 'overlay'; // 'overlay' | 'replace_sub' | 'off'
    let _rsAutoSyncAudio = true;

    async function ensurePretendardCanvasFonts(extraText) {
        if (!document.fonts || typeof document.fonts.load !== 'function') return;
        const sceneTxt = _rsScenes.map(s => `${s.badge || ''} ${s.eyebrow || ''} ${s.headline || ''} ${s.subtext || ''}`).join(' ');
        const globalTxt = Object.values(_rsTexts || {}).join(' ');
        const srtTxt = _rsSrtCues.slice(0, 30).map(c => c.text).join(' ');
        const sample = (
            '최가네부동산공인중개사사무소 대표 최이명 대구광역시 수성구 달서구 죽전동 범어동 전용면적 보증금 월세 매매가 권리금 관리비 주차 방향 주출입구 기준 0123456789평㎡억원만원·/|' +
            sceneTxt + ' ' + globalTxt + ' ' + srtTxt + ' ' + (extraText || '')
        ).slice(0, 900);
        const weights = [400, 500, 600, 700, 800, 900];
        try {
            await Promise.all(weights.map(w =>
                Promise.race([
                    document.fonts.load(`${w} 44px "Pretendard"`, sample),
                    new Promise(r => setTimeout(r, 2500))
                ]).catch(() => {})
            ));
            await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2000))]);
            _rsFontsReady = document.fonts.check('800 32px "Pretendard"', '최가네부동산');
            const badgeEl = document.getElementById('rs-font-status');
            if (badgeEl) {
                badgeEl.textContent = _rsFontsReady ? 'Pretendard 적용됨' : '시스템 고딕 폴백';
                badgeEl.className = _rsFontsReady
                    ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold'
                    : 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-bold';
            }
        } catch (_) {}
    }

    function rsEsc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function rsToast(msg) {
        if (typeof window.showToast === 'function') window.showToast(msg);
        else alert(msg);
    }

    function rsCopy(text, okMsg) {
        const str = String(text || '').trim();
        if (!str) return rsToast('복사할 내용이 없습니다.');
        const legacyCopy = () => {
            try {
                const ta = document.createElement('textarea');
                ta.value = str;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
                rsToast(okMsg || '복사되었습니다!');
            } catch (_) {
                rsToast('복사에 실패했습니다. 텍스트를 직접 선택해 복사해 주세요.');
            }
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(str).then(() => rsToast(okMsg || '복사되었습니다!')).catch(legacyCopy);
        } else {
            legacyCopy();
        }
    }

    function rsFmtManwon(val) {
        const n = Number(val) || 0;
        if (n <= 0) return '-';
        const eok = Math.floor(n / 10000);
        const rem = Math.round((n % 10000) * 10) / 10;
        if (eok > 0 && rem > 0) return `${eok}억 ${rem.toLocaleString()}만원`;
        if (eok > 0) return `${eok}억원`;
        return `${rem.toLocaleString()}만원`;
    }

    function rsClean(html) {
        return String(html || '')
            .replace(/!\[.*?\]\(.*?\)/g, '')
            .replace(/<img[^>]*>/gi, '')
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\r/g, '')
            .replace(/[ \t]+/g, ' ')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
    }

    async function ensureRsPostsLoaded() {
        if (_rsAllPosts.length > 0) return _rsAllPosts;
        try {
            if (typeof window.ensureBrokerSuitePostsLoaded === 'function') {
                const list = await window.ensureBrokerSuitePostsLoaded(false);
                if (Array.isArray(list) && list.length > 0) {
                    _rsAllPosts = list;
                    return _rsAllPosts;
                }
            }
            if (typeof window.getPosts === 'function') {
                const raw = await window.getPosts();
                _rsAllPosts = (Array.isArray(raw) ? raw : []).map(p => ({
                    post: p,
                    id: String(p.id),
                    propNo: (typeof window.getPropertyDisplayNumber === 'function' ? window.getPropertyDisplayNumber(p) : '') || (String(p.title || '').match(/매물번호\s*[:：]?\s*(\d+)/) || [])[1] || String(p.id || '').slice(-4),
                    title: String(p.title || ''),
                    address: String(p.address || ''),
                    deposit: 0, rent: 0, salePrice: 0, primaryPyeong: 0, isSale: /매매/.test(String(p.title || ''))
                }));
            }
        } catch (_) {
            _rsAllPosts = [];
        }
        return _rsAllPosts;
    }

    function rsToMirrorUrl(url) {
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

    function rsBuildImageCandidates(url) {
        const s = String(url || '').trim();
        if (!s) return [];
        if (s.startsWith('data:') || s.startsWith('blob:')) return [s];
        const out = [s];
        const mirror = rsToMirrorUrl(s);
        if (mirror && mirror !== s) out.push(mirror);
        if (/^https?:\/\//i.test(s)) {
            out.push(`/api/briefing?action=img_proxy&url=${encodeURIComponent(s)}`);
        }
        return out;
    }

    function loadSingleCorsImage(targetUrl) {
        return new Promise((resolve) => {
            if (!targetUrl) return resolve(null);
            const img = new Image();
            if (!targetUrl.startsWith('data:') && !targetUrl.startsWith('blob:')) {
                img.crossOrigin = 'anonymous';
            }
            const timer = setTimeout(() => resolve(null), 10000);
            img.onload = () => {
                clearTimeout(timer);
                resolve(img.naturalWidth > 0 ? img : null);
            };
            img.onerror = () => { clearTimeout(timer); resolve(null); };
            img.src = targetUrl;
        });
    }

    async function loadCorsImage(url) {
        const candidates = rsBuildImageCandidates(url);
        for (const cand of candidates) {
            const img = await loadSingleCorsImage(cand);
            if (img) return img;
        }
        return null;
    }

    function rsClassifyImgOrientation(img) {
        if (!img || !img.naturalWidth || !img.naturalHeight) return 'square';
        const w = img.naturalWidth, h = img.naturalHeight;
        if (w > h * 1.06) return 'landscape';
        if (h > w * 1.06) return 'portrait';
        return 'square';
    }

    function rsSortPhotosByOrder(list, orderMode) {
        const arr = (list || []).slice();
        if (orderMode === 'portrait_first') {
            const rank = o => (o === 'portrait' ? 0 : (o === 'square' ? 1 : 2));
            arr.sort((a, b) => rank(a.orientation) - rank(b.orientation) || ((a._origIdx || 0) - (b._origIdx || 0)));
        } else if (orderMode === 'landscape_first') {
            const rank = o => (o === 'landscape' ? 0 : (o === 'square' ? 1 : 2));
            arr.sort((a, b) => rank(a.orientation) - rank(b.orientation) || ((a._origIdx || 0) - (b._origIdx || 0)));
        } else {
            arr.sort((a, b) => (a._origIdx || 0) - (b._origIdx || 0));
        }
        return arr;
    }

    let _rsPhotoLoadSeq = 0;

    async function loadPhotosPool(urls) {
        const seq = ++_rsPhotoLoadSeq;
        const cleanUrls = [...new Set((urls || []).filter(Boolean))].slice(0, 14);
        const loaded = await Promise.all(cleanUrls.map(async (u, idx) => {
            const img = await loadCorsImage(u);
            const workingUrl = (img && (img.currentSrc || img.src)) || u;
            return {
                url: u,
                displayUrl: workingUrl,
                img,
                loaded: Boolean(img),
                orientation: rsClassifyImgOrientation(img),
                _origIdx: idx
            };
        }));
        if (seq !== _rsPhotoLoadSeq) return; // Discard stale load if user already switched listing
        const ok = loaded.filter(x => x.loaded).slice(0, 8);
        _rsPhotos = rsSortPhotosByOrder(ok, _rsPhotoOrder);
        renderRsPhotoStrip();
        await ensurePretendardCanvasFonts();
        if (seq !== _rsPhotoLoadSeq) return;
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
    }

    function extractPostDetails(meta) {
        const post = meta && meta.post ? meta.post : meta;
        const content = String((post && post.content) || '');
        const mdPhotos = [...content.matchAll(/!\[.*?\]\((https?:\/\/[^\s)]+)\)/g)].map(m => m[1]);
        const htmlPhotos = [...content.matchAll(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/gi)].map(m => m[1]);
        const arrPhotos = (post && Array.isArray(post.images))
            ? post.images.map(u => String(u || '').trim()).filter(u => /^https?:\/\//i.test(u))
            : [];
        const thumbPhotos = (post && post.thumbnail && /^https?:\/\//i.test(String(post.thumbnail))) ? [String(post.thumbnail)] : [];
        const photos = [...new Set([...mdPhotos, ...htmlPhotos, ...arrPhotos, ...thumbPhotos])];
        const plain = rsClean(content);
        const lines = plain.split('\n').map(l => l.trim()).filter(Boolean);
        // Only statutory ✅ key : value lines (exclude ✅ brokerage track record lines without colon)
        const statLines = lines.filter(l => /^✅\s*[^:：]{1,24}\s*[:：]\s*.+/.test(l));
        const featLines = lines.filter(l => /^🔎/.test(l)).map(l => l.replace(/^🔎\s*/, '').trim());
        return { photos, statLines, featLines, plain };
    }

    function buildCompleteStatutoryLines(statLines, fallbackLines) {
        if (!Array.isArray(statLines) || statLines.length === 0) return fallbackLines || [];
        // Parse into ordered entries and compact-pair short paired fields so ALL 18~19 statutory items fit with zero omission
        const entries = statLines.map(l => {
            const m = l.replace(/^✅\s*/, '').match(/^([^:：]+)\s*[:：]\s*(.+)$/);
            return m ? { key: m[1].trim(), norm: m[1].replace(/\s+/g, ''), val: m[2].trim(), raw: l } : null;
        }).filter(Boolean);
        if (entries.length === 0) return fallbackLines || [];

        const used = new Set();
        const getBy = (re) => {
            const idx = entries.findIndex((e, i) => !used.has(i) && re.test(e.norm));
            if (idx < 0) return null;
            used.add(idx);
            return entries[idx];
        };

        const out = [];
        const addSingle = (e) => { if (e) out.push(`✅ ${e.key} : ${e.val}`); };
        const addPair = (a, b) => {
            if (a && b) out.push(`✅ ${a.key} : ${a.val}  |  ${b.key} : ${b.val}`);
            else if (a) addSingle(a);
            else if (b) addSingle(b);
        };

        addSingle(getBy(/^위치|소재지$/));
        addSingle(getBy(/공급면적|계약면적|대지면적|연면적/));
        addSingle(getBy(/전용면적|건축면적/));
        addPair(getBy(/매매가|보증금/), getBy(/월세|임대료/));
        addPair(getBy(/공용관리비|^관리비$/), getBy(/개별관리비/));
        addSingle(getBy(/권리금/));
        addPair(getBy(/^방수$/), getBy(/^욕실수|화장실$/));
        addPair(getBy(/주차/), getBy(/엘리베이터|승강기/));
        addPair(getBy(/총층/), getBy(/해당층/));
        addSingle(getBy(/방향/));
        addSingle(getBy(/중개대상물|건축물용도|용도/));
        addPair(getBy(/사용승인/), getBy(/거래형태/));
        addSingle(getBy(/입주가능일/));

        // Append any remaining statutory lines not yet included
        entries.forEach((e, i) => {
            if (!used.has(i)) addSingle(e);
        });
        return out;
    }

    function rsTrimWords(text, maxLen, ellipsis) {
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
            // Avoid hanging incomplete floor range (e.g. "지상 1층~지상") or hanging comma fragment (e.g. "..., 인테리어되어")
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

    function extractShortDistrict(addrRaw) {
        const cleaned = String(addrRaw || '')
            .replace(/^(대구광역시|경상북도|경상남도|부산광역시|서울특별시|대구시|대구)\s*/, '')
            .trim();
        const m = cleaned.match(/([가-힣]+(?:구|군|시))\s*([가-힣0-9]+(?:동|읍|면|가|로))?/);
        if (m) return [m[1], m[2]].filter(Boolean).join(' ');
        const tok = cleaned.split(/\s+/).slice(0, 2).join(' ');
        return tok || '대구·경산 핵심 상권';
    }

    function buildScenesFromListing(meta) {
        const { photos, statLines, featLines } = extractPostDetails(meta);
        const propNo = meta.propNo || String(meta.id || '').slice(-4);
        _rsPropNo = propNo;
        _rsStatutoryLines = statLines;

        const addr = meta.address || '대구·경산 핵심 상권';
        const shortLoc = extractShortDistrict(addr);
        const pyeongVal = meta.primaryPyeong || 0;
        const sqmStr = pyeongVal > 0 ? ` (${(pyeongVal * 3.3058).toFixed(1)}㎡)` : '';
        const areaBadge = pyeongVal > 0 ? `전용 약 ${pyeongVal}평${sqmStr}` : '실속 공간';
        const priceTxt = meta.isSale
            ? (meta.salePrice > 0 ? `매매가 ${rsFmtManwon(meta.salePrice)}` : '매매 조건 협의')
            : (meta.deposit > 0 || meta.rent > 0
                ? `보증금 ${rsFmtManwon(meta.deposit)} / 월세 ${rsFmtManwon(meta.rent)} (부가세별도)`
                : '합리적 임대 조건');

        const f1 = featLines[0] || '현장 입지·컨디션 직접 확인 완료';
        const f2 = featLines[1] || `주차 ${meta.parking || '확인'} · ${meta.currentFloor || '해당층'}`;
        const f3 = featLines[2] || `건축물 용도: ${meta.usage || '근린생활시설'}`;

        // Complete statutory summary preserving ALL 18~19 mandatory fields (㎡, direction reference, usage, approval, move-in)
        const keyStat = buildCompleteStatutoryLines(statLines, [
            `✅ 위치 : ${addr}`,
            `✅ 면적 : ${areaBadge}`,
            `✅ 가격 : ${priceTxt}`,
            `✅ 층수 : ${meta.currentFloor || '확인'} / 총 ${meta.totalFloor || '확인'}`,
            `✅ 방향 : ${meta.direction || '현장 확인 (주출입구 기준)'}`,
            `✅ 용도 : ${meta.usage || '근린생활시설'} | 사용승인일 : ${meta.approvalDate || '대장확인'}`
        ]);

        let composedScenes = null;
        if (typeof window !== 'undefined' && window.ChoiCopyWriter && typeof window.ChoiCopyWriter.composeReelsScenes === 'function') {
            try {
                composedScenes = window.ChoiCopyWriter.composeReelsScenes(meta, meta, _rsWriterStyle, keyStat);
            } catch (err) {
                console.warn('[reels-studio] ChoiCopyWriter fallback:', err);
            }
        }

        _rsScenes = (Array.isArray(composedScenes) && composedScenes.length >= 4) ? composedScenes : [
            {
                id: 'sc1',
                type: 'photo',
                photoIdx: 0,
                duration: 3.5,
                badge: `대구 실매물 · NO.${propNo}`,
                headline: `${shortLoc}\n${areaBadge}`,
                subtext: priceTxt,
                script: `${shortLoc}에서 ${areaBadge} 자리 찾으시는 대표님, 매물번호 ${propNo}번 조건 한 번 보세요.`
            },
            {
                id: 'sc2',
                type: 'photo',
                photoIdx: 1,
                duration: 4.0,
                badge: '현장 핵심 강점 ①',
                headline: rsTrimWords(f1, 32),
                subtext: rsTrimWords(f3, 42),
                script: `첫 번째 강점은 ${f1}입니다. ${f3}까지 현장에서 직접 확인했습니다.`
            },
            {
                id: 'sc3',
                type: 'photo',
                photoIdx: 2,
                duration: 4.0,
                badge: '주차 · 고정비 체크 ②',
                headline: rsTrimWords(f2, 32),
                subtext: `공용관리비: ${meta.maintRaw || '확인'} · 권리금: ${meta.premRaw || '협의'}`,
                script: `주차와 고정비도 중요하죠. ${f2}, 공용관리비는 ${meta.maintRaw || '현장 기준 확인'} 수준입니다.`
            },
            {
                id: 'sc4',
                type: 'photo',
                photoIdx: 3,
                duration: 3.8,
                badge: '실사진 · 지도 링크 발송',
                headline: `댓글에 "${propNo}" 남겨주세요`,
                subtext: '상세 사진과 위치 지도 링크를 DM으로 바로 보내드립니다',
                script: `자세한 사진과 위치 지도가 궁금하시면 댓글에 ${propNo} 남겨주세요. 최가네부동산이 바로 보내드립니다.`
            },
            {
                id: 'sc5',
                type: 'legal',
                photoIdx: -1,
                duration: 4.2,
                badge: `매물번호 ${propNo} 상세 정보`,
                headline: '최가네부동산공인중개사사무소',
                subtext: keyStat.join('\n'),
                script: `최가네부동산공인중개사사무소 대표소장 최이명, 상담 문의 010-3548-4000입니다.`
            }
        ];

        _rsActiveSceneIdx = 0;
        refreshAutoRsTexts(false);
        renderRsScenesList();
        updateRsCompliancePanel();
        updateScriptDurationHint();
        loadPhotosPool(photos);
    }

    function buildCommerceDefaultScenes() {
        _rsPropNo = '';
        _rsStatutoryLines = [];
        _rsScenes = [
            {
                id: 'sc1',
                type: 'photo',
                photoIdx: 0,
                duration: 3.2,
                badge: '1점 리뷰 분석 후 찾은 정착템',
                headline: '이거 아직도 그냥 사세요?',
                subtext: '별점 1점 리뷰 공통 불만 3가지 먼저 보고 고르세요',
                script: '이 제품 아무거나 사면 100프로 후회합니다. 별점 1점 리뷰 공통 불만부터 보세요.'
            },
            {
                id: 'sc2',
                type: 'photo',
                photoIdx: 1,
                duration: 4.0,
                badge: '불만 해결 포인트 ①',
                headline: '보풀·정전기 걱정 끝',
                subtext: '세탁 20회 테스트 통과 · 매일 써도 깔끔한 퀄리티',
                script: '기존 제품 1점 리뷰에서 제일 화났던 보풀과 정전기 문제를 원단 단계에서 잡았습니다.'
            },
            {
                id: 'sc3',
                type: 'photo',
                photoIdx: 2,
                duration: 4.0,
                badge: '공구 한정 혜택 ②',
                headline: '3일 한정 공구 특가 진행 중',
                subtext: '실사용 비교 후 가장 가성비 좋은 구성만 골랐습니다',
                script: '직접 일주일 써보고 만족도가 확실해서 3일 한정 공구 특가로 준비했습니다.'
            },
            {
                id: 'sc4',
                type: 'photo',
                photoIdx: 3,
                duration: 3.8,
                badge: '자동 DM 링크 발송',
                headline: '댓글에 "링크" 남겨주세요',
                subtext: '상세 스펙과 공구 링크를 DM으로 바로 보내드립니다 📩',
                script: '구매 링크와 상세 정보가 궁금하시면 댓글에 링크 남겨주세요. 바로 보내드릴게요!'
            }
        ];
        _rsActiveSceneIdx = 0;
        refreshAutoRsTexts(false);
        renderRsScenesList();
        updateRsCompliancePanel();
        updateScriptDurationHint();
        renderPreviewFrame(0.8);
        ensurePretendardCanvasFonts().then(() => renderPreviewFrame(0.8));
    }

    // =========================================================================
    // =========================================================================
    // COMPLIANCE VALIDATOR (공인중개사법 표시광고법 18종 + 5요소 정밀 검증기)
    // =========================================================================
    function checkReelsCompliance() {
        if (_rsMode !== 'realestate') return { ok: true, warnings: [], items: [], brokerItems: [], passedCount: 0, totalCount: 0, brokerOk: true };
        const allSceneText = _rsScenes.map(s => `${s.badge || ''} ${s.eyebrow || ''} ${s.headline || ''} ${s.subtext || ''} ${s.script || ''}`).join('\n');
        const allGlobalText = Object.values(_rsTexts || {}).join('\n');
        const allText = `${allSceneText}\n${allGlobalText}`;
        const legalSc = _rsScenes.find(s => s && s.type === 'legal');
        const isSale = _rsSelectedPost ? Boolean(_rsSelectedPost.isSale) : undefined;

        if (typeof window !== 'undefined' && window.ChoiCopyWriter && typeof window.ChoiCopyWriter.auditStatutory18 === 'function') {
            return window.ChoiCopyWriter.auditStatutory18({
                legalText: legalSc ? String(legalSc.subtext || '') : '',
                allText,
                isSale,
                hasLegalScene: Boolean(legalSc),
                broker: {
                    office: _rsTexts.officeName,
                    rep: _rsTexts.officeRep,
                    addr: _rsTexts.officeAddr,
                    reg: _rsTexts.officeReg,
                    phone: _rsTexts.officePhone
                }
            });
        }

        const warnings = [];
        if (FORBIDDEN_AD_RE.test(allText)) warnings.push('허위·과장 우려 표현(무조건/100% 보장 등)이 감지되었습니다.');
        if (/swipe/i.test(allText)) warnings.push('영어 "swipe" 대신 한글 "밀어서 보기 →"를 사용해 주세요.');
        if (!legalSc) warnings.push('마지막 법정 표기 씬(개업공인중개사 5요소 + 매물 상세정보)이 누락되었습니다.');
        if (!/㎡|m2|m²/i.test(allText)) warnings.push('면적 표기에 제곱미터(㎡) 병기가 확인되지 않았습니다.');
        if (!/기준|출입구|거실|창/.test(allText)) warnings.push('방향 표기에 기준점(예: 건물 1층 주출입구 기준) 포함 여부를 확인해 주세요.');
        if (!String(_rsTexts.officeName || '').trim() || !String(_rsTexts.officeRep || '').trim() ||
            !String(_rsTexts.officeAddr || '').trim() || !String(_rsTexts.officeReg || '').trim() ||
            !String(_rsTexts.officePhone || '').trim()) {
            warnings.push('개업공인중개사 5요소(사무소명·대표자·소재지·등록번호·연락처) 중 비어 있는 항목이 있습니다.');
        }
        return { ok: warnings.length === 0, warnings, items: [], brokerItems: [], passedCount: 0, totalCount: 0, brokerOk: true };
    }

    function updateRsCompliancePanel() {
        const el = document.getElementById('rs-compliance-box');
        if (!el) return;
        if (_rsMode !== 'realestate') {
            el.className = 'text-xs p-3 rounded-xl border bg-indigo-50 border-indigo-200 text-indigo-900 font-bold';
            el.innerHTML = '🛒 <strong>이커머스 · 공구 릴스 모드</strong> — 제휴/공동구매 홍보 시 인스타그램 유료광고 라벨 또는 공정위 추천·보증 문구 표기를 권장합니다.';
            return;
        }
        const chk = checkReelsCompliance();
        const aiCount = _rsScenes.filter(sc => sc && sc.type !== 'legal' && sc.aiStaged).length;
        const aiNoteHtml = aiCount > 0
            ? `<div class="mt-1.5 text-[11px] text-amber-800 font-extrabold">🛡️ AI 가상 연출 안전 배지 적용됨 (${aiCount}개 씬 — 실제 현황 구분 표기 완료)</div>`
            : '';

        const totalCnt = chk.totalCount || 18;
        const passedCnt = chk.passedCount || 0;
        const pillsHtml = Array.isArray(chk.items) && chk.items.length
            ? `<div class="flex flex-wrap gap-1 mt-2">${chk.items.map(it =>
                `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10.5px] font-extrabold border ${it.ok ? 'bg-white/90 border-emerald-200 text-emerald-800' : 'bg-rose-100 border-rose-300 text-rose-800'}" title="${rsEsc(it.reason || it.value || it.label)}">${it.ok ? '✓' : '✕'} ${rsEsc(it.label)}</span>`
            ).join('')}</div>`
            : '';
        const brokerPillsHtml = Array.isArray(chk.brokerItems) && chk.brokerItems.length
            ? `<div class="flex flex-wrap gap-1 mt-1.5 pt-1.5 border-t border-black/10"><span class="text-[10px] font-black text-slate-600 mr-1 self-center">중개사 5요소:</span>${chk.brokerItems.map(b =>
                `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold border ${b.ok ? 'bg-white/90 border-emerald-200 text-emerald-800' : 'bg-rose-100 border-rose-300 text-rose-800'}">${b.ok ? '✓' : '✕'} ${rsEsc(b.label)}</span>`
            ).join('')}</div>`
            : '';

        if (chk.ok) {
            el.className = 'text-xs p-3 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-900 font-bold min-w-0';
            el.innerHTML = `
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span>✅ <strong>표시·광고 ${passedCnt}/${totalCnt}종 + 중개사 5요소 무결점 통과</strong></span>
                    <span class="text-[10.5px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-black">과태료 안전 · ㎡·방향기준점 완료</span>
                </div>
                <details class="mt-1.5">
                    <summary class="cursor-pointer text-[11px] font-extrabold text-emerald-800 hover:underline select-none">📋 법정 ${totalCnt}종 · 개업공인중개사 5요소 상세 점검표 보기</summary>
                    ${pillsHtml}${brokerPillsHtml}
                </details>
                ${aiNoteHtml}`;
        } else {
            el.className = 'text-xs p-3 rounded-xl border-2 bg-amber-50 border-amber-400 text-amber-950 font-bold space-y-1.5 min-w-0';
            el.innerHTML = `
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span>⚠️ <strong>표시·광고 ${passedCnt}/${totalCnt}종 — 발행 전 보완 필요 (${chk.warnings.length}건)</strong></span>
                    <button type="button" onclick="window.rsRepairStatutory18()" class="px-2.5 py-1 rounded-lg bg-[#0B2545] hover:bg-[#003891] text-white text-[11px] font-black cursor-pointer">🔧 원문 18종 · 5요소 자동 보완</button>
                </div>
                <div class="space-y-0.5">
                    ${chk.warnings.map(w => `<div class="text-[11px] text-rose-800 font-extrabold">• ${rsEsc(w)}</div>`).join('')}
                </div>
                ${pillsHtml}${brokerPillsHtml}${aiNoteHtml}`;
        }
    }

    window.rsRepairStatutory18 = function () {
        if (_rsMode !== 'realestate') return;
        const cw = window.ChoiCopyWriter;
        // 1) 개업공인중개사 5요소 누락 시 공식 기본값 복원
        const defTexts = getDefaultRsTexts(_rsMode, _rsPropNo);
        ['officeName', 'officeRep', 'officeAddr', 'officeReg', 'officePhone'].forEach(k => {
            if (!String(_rsTexts[k] || '').trim()) {
                _rsTexts[k] = defTexts[k];
                _rsTextsDirty[k] = false;
            }
        });
        syncRsGlobalTextInputs();

        // 2) 법정 필수 씬이 삭제됐으면 복원, 있으면 원문 18종 복원 + 누락 항목 자동 보완
        let legalSc = _rsScenes.find(s => s && s.type === 'legal');
        const det = _rsSelectedPost ? extractPostDetails(_rsSelectedPost) : { statLines: _rsStatutoryLines || [] };
        const baseLines = buildCompleteStatutoryLines(det.statLines, _rsStatutoryLines || []);
        if (!legalSc) {
            legalSc = {
                id: 'sc5',
                type: 'legal',
                photoIdx: -1,
                duration: 4.2,
                badge: `매물번호 ${_rsPropNo || ''} 상세 정보`,
                eyebrow: '',
                headline: _rsTexts.officeName || '최가네부동산공인중개사사무소',
                subtext: baseLines.join('\n'),
                script: '최가네부동산공인중개사사무소 대표소장 최이명, 상담 문의 010-3548-4000입니다.'
            };
            _rsScenes.push(legalSc);
        } else {
            // 기존 법정 씬에 원문 라인이 비어있거나 크게 줄어든 경우 원문 복원 우선
            const curLineCnt = String(legalSc.subtext || '').split('\n').filter(Boolean).length;
            if (baseLines.length > curLineCnt) {
                legalSc.subtext = baseLines.join('\n');
            }
            legalSc.headline = _rsTexts.officeName || '최가네부동산공인중개사사무소';
        }

        // 3) ㎡ 누락 면적 / 방향 기준점 누락 자동 보정 + 여전히 누락된 항목은 확인용 스텁 추가
        if (cw && typeof cw.auditStatutory18 === 'function') {
            let lines = String(legalSc.subtext || '').split('\n').map(l => l.trim()).filter(Boolean);
            lines = lines.map(line => {
                if (/(?:면적|전용|공급|연면적|대지)\s*[:：]/.test(line) && !/㎡|m2|m²/i.test(line)) {
                    return cw.autoAppendSqmIfMissing(line);
                }
                if (/방향\s*[:：]/.test(line) && !/기준|출입구|거실|창|정문|도로|베란다/.test(line)) {
                    return cw.ensureDirectionReference(line);
                }
                return line;
            });
            legalSc.subtext = lines.join('\n');

            const recheck = checkReelsCompliance();
            const fixes = cw.getMissingStatutoryFixes(recheck);
            if (fixes.length > 0) {
                fixes.forEach(fx => {
                    if (fx.id === 'area' && lines.some(l => /면적\s*[:：]/.test(l))) return;
                    if (fx.id === 'direction' && lines.some(l => /방향\s*[:：]/.test(l))) return;
                    lines.push(`✅ ${fx.key} : ${fx.value}`);
                });
                legalSc.subtext = lines.join('\n');
            }
            // 4) 금지어·swipe가 있으면 1~4번 씬에서 자동 정제
            _rsScenes.forEach(sc => {
                if (!sc || sc.type === 'legal') return;
                ['badge', 'eyebrow', 'headline', 'subtext', 'script'].forEach(k => {
                    if (typeof sc[k] === 'string' && sc[k]) {
                        sc[k] = cw.stripAiTone(sc[k]).replace(/\bswipe\b/gi, '밀어서 보기 →');
                    }
                });
            });
        }

        const legalIdx = _rsScenes.findIndex(s => s && s.type === 'legal');
        if (legalIdx >= 0) _rsActiveSceneIdx = legalIdx;
        renderRsScenesList();
        updateRsCompliancePanel();
        updateScriptDurationHint();
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
        rsToast('🔧 18종 필수 항목(㎡·방향 기준점 포함)과 개업공인중개사 5요소를 자동 보완했습니다! 5번 법정 씬의 값을 확인해 주세요.');
    };

    // =========================================================================
    // CANVAS 9:16 MOTION RENDERER (HyperFrames-style Scene Engine)
    // =========================================================================
    function getTotalDuration() {
        return Math.max(1, _rsScenes.reduce((s, sc) => s + (Number(sc.duration) || 3.5), 0));
    }

    function getSceneStartTime(idx) {
        let t = 0;
        for (let i = 0; i < idx && i < _rsScenes.length; i++) {
            t += Number(_rsScenes[i].duration) || 3.5;
        }
        return t;
    }

    function getSceneAtTime(t) {
        let acc = 0;
        for (let i = 0; i < _rsScenes.length; i++) {
            const d = Number(_rsScenes[i].duration) || 3.5;
            if (t < acc + d || i === _rsScenes.length - 1) {
                return { scene: _rsScenes[i], idx: i, localT: Math.max(0, t - acc), dur: d };
            }
            acc += d;
        }
        return null;
    }

    function wrapCanvasLines(ctx, text, maxW, maxLines) {
        const paragraphs = String(text || '').split('\n');
        const out = [];
        for (const para of paragraphs) {
            const words = para.split(/\s+/).filter(Boolean);
            if (words.length === 0) continue;
            let line = '';
            for (const w of words) {
                const test = line ? `${line} ${w}` : w;
                if (ctx.measureText(test).width <= maxW) {
                    line = test;
                } else {
                    if (line) out.push(line);
                    if (ctx.measureText(w).width > maxW) {
                        // break very long token cleanly
                        let chunk = '';
                        for (const ch of w) {
                            if (ctx.measureText(chunk + ch).width > maxW) {
                                out.push(chunk);
                                chunk = ch;
                            } else chunk += ch;
                        }
                        line = chunk;
                    } else {
                        line = w;
                    }
                }
            }
            if (line) out.push(line);
        }
        return maxLines ? out.slice(0, maxLines) : out;
    }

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

    function setCanvasFont(ctx, weight, sizePx, trackingEm) {
        ctx.font = `${weight} ${Math.round(sizePx)}px ${RS_FONT_STACK}`;
        if ('letterSpacing' in ctx) {
            const tr = trackingEm != null ? trackingEm : -0.022;
            ctx.letterSpacing = `${(sizePx * tr).toFixed(2)}px`;
        }
    }

    function easeOutCubic(x) {
        const c = Math.max(0, Math.min(1, x));
        return 1 - Math.pow(1 - c, 3);
    }

    function easeOutQuart(x) {
        const c = Math.max(0, Math.min(1, x));
        return 1 - Math.pow(1 - c, 4);
    }

    function drawCoverPhoto(ctx, img, boxX, boxY, boxW, boxH, zoom, panX, panY) {
        if (!img || !img.width || !img.height) return;
        const coverScale = Math.max(boxW / img.width, boxH / img.height) * zoom;
        const dw = img.width * coverScale;
        const dh = img.height * coverScale;
        const dx = boxX + (boxW - dw) / 2 + panX;
        const dy = boxY + (boxH - dh) / 2 + panY;
        ctx.save();
        ctx.beginPath();
        ctx.rect(boxX, boxY, boxW, boxH);
        ctx.clip();
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.restore();
    }

    function rsCinemaDollyCurve(p) {
        // C1-continuous cinema slider curve: gentle 14% ramp-in/out + 72% dead-steady constant velocity (no mid-scene whip!)
        const t = Math.max(0, Math.min(1, Number(p) || 0));
        const r = 0.14;
        const denom = 1 - r;
        if (t < r) return (t * t) / (2 * r * denom);
        if (t > 1 - r) return 1 - ((1 - t) * (1 - t)) / (2 * r * denom);
        return (t - r * 0.5) / denom;
    }

    function rsFormatPanSpeedLabel(speedVal) {
        const s = Math.max(0.2, Math.min(2.0, Number(speedVal) || 0.6));
        if (s >= 1.95) return `${s.toFixed(2).replace(/0$/, '')}x · 전체 끝까지`;
        if (s <= 0.4) return `${s.toFixed(2).replace(/0$/, '')}x · 초저속 감성`;
        if (s <= 0.75) return `${s.toFixed(2).replace(/0$/, '')}x · 자연 추천`;
        if (s <= 1.2) return `${s.toFixed(2).replace(/0$/, '')}x · 보통`;
        return `${s.toFixed(2).replace(/0$/, '')}x · 빠르게`;
    }

    function drawWidePanPhoto(ctx, img, boxX, boxY, boxW, boxH, progress, sceneIdx, sceneDurSec) {
        if (!img || !img.width || !img.height) return;
        const speed = Math.max(0.2, Math.min(2.0, Number(_rsPanSpeed) || 0.6));
        const dur = Math.max(1.2, Number(sceneDurSec) || 3.5);
        const coverScale = Math.max(boxW / img.width, boxH / img.height);
        const p = Math.max(0, Math.min(1, Number(progress) || 0));
        const glide = rsCinemaDollyCurve(p);

        // Ultra-subtle cinema Steadicam breathing zoom (1.00 -> 1.022) so slow glides feel alive, never stiff
        const breathe = 1.0 + (sceneIdx % 2 === 0 ? glide : (1 - glide)) * Math.min(0.028, 0.018 * Math.sqrt(speed));
        const dw = img.width * coverScale * breathe;
        const dh = img.height * coverScale * breathe;
        const overflowX = Math.max(0, dw - boxW);

        ctx.save();
        ctx.beginPath();
        ctx.rect(boxX, boxY, boxW, boxH);
        ctx.clip();
        if (overflowX > 24) {
            // Human-eye comfortable glide: 0.18 * boxW/sec at 1.0x (~116px/s at default 0.6x in 1080p)
            // Centered on the hero middle of the wide photo; >= 1.95x sweeps 100% edge-to-edge
            const travelX = (speed >= 1.95)
                ? overflowX
                : Math.min(overflowX, boxW * 0.18 * dur * speed);
            const marginX = (overflowX - travelX) * 0.5;
            const tPan = (sceneIdx % 2 === 0) ? glide : (1 - glide);
            const dx = boxX - (marginX + travelX * tPan);
            const dy = boxY + (boxH - dh) / 2;
            ctx.drawImage(img, dx, dy, dw, dh);
        } else {
            // Vertical / square photo: calm alternating Ken Burns scaled smoothly to pan speed
            const amp = Math.min(0.09, Math.max(0.025, 0.055 * speed));
            const z = (sceneIdx % 2 === 0) ? (1.01 + glide * amp) : (1.01 + amp - glide * amp);
            const zw = img.width * coverScale * z;
            const zh = img.height * coverScale * z;
            ctx.drawImage(img, boxX + (boxW - zw) / 2, boxY + (boxH - zh) / 2, zw, zh);
        }
        ctx.restore();
    }

    function getBlurredBackdropCanvas(photoObj) {
        if (!photoObj || !photoObj.img) return null;
        if (photoObj._blurCanvas) return photoObj._blurCanvas;
        try {
            const c = document.createElement('canvas');
            c.width = 96;
            c.height = 170;
            const bctx = c.getContext('2d');
            if ('filter' in bctx) bctx.filter = 'blur(6px) brightness(0.42) saturate(1.15)';
            drawCoverPhoto(bctx, photoObj.img, 0, 0, c.width, c.height, 1.15, 0, 0);
            if (!('filter' in bctx)) {
                bctx.fillStyle = 'rgba(5, 11, 22, 0.56)';
                bctx.fillRect(0, 0, c.width, c.height);
            }
            photoObj._blurCanvas = c;
            return c;
        } catch (_) {
            return null;
        }
    }

    function shouldUseSmartHorizontalFrame(img, boxW, boxH) {
        if (_rsPhotoFit === 'cover' || _rsPhotoFit === 'wide_pan' || !img || !img.width || !img.height) return false;
        const imgAspect = img.width / img.height;
        const boxAspect = boxW / boxH;
        // Trigger sharp showcase framing whenever photo is noticeably wider than frame (prevents >1.7x blurry crop)
        return (imgAspect > 1.22 && (imgAspect / boxAspect) > 1.55);
    }

    function parseSpecChips(subtext) {
        const raw = String(subtext || '').trim();
        if (!raw || raw.includes('\n')) return null;
        // Detect structured key/value real-estate spec lines separated by / or ·
        const hasDelim = /\s*[/·|]\s*/.test(raw);
        if (!hasDelim) return null;
        const parts = raw.split(/\s*[/·|]\s*/).map(s => s.trim()).filter(Boolean);
        if (parts.length < 2 || parts.length > 4) return null;
        if (parts.some(p => p.length > 32)) return null;
        return parts.map(p => {
            const kv = p.match(/^([가-힣A-Za-z0-9\s]{2,10}?)\s*[:：]\s*(.+)$/)
                || p.match(/^(보증금|월세|매매가|전세가|권리금|공용관리비|관리비|주차|전용|공급|해당층|총층)\s+(.+)$/);
            return kv ? { key: kv[1].trim(), val: kv[2].trim() } : { key: '', val: p };
        });
    }

    function measureChipsLayout(ctx, chips, maxW, scale, fontSize) {
        const padX = 18 * scale;
        const chipH = 44 * scale;
        const gapX = 10 * scale;
        const gapY = 10 * scale;
        const rows = [];
        let curRow = [];
        let curW = 0;

        chips.forEach(ch => {
            let textW = 0;
            if (ch.key) {
                setCanvasFont(ctx, 600, fontSize * 0.88, -0.02);
                const kw = ctx.measureText(ch.key).width;
                setCanvasFont(ctx, 800, fontSize, -0.025);
                const vw = ctx.measureText(ch.val).width;
                textW = kw + 10 * scale + vw;
            } else {
                setCanvasFont(ctx, 700, fontSize, -0.02);
                textW = ctx.measureText(ch.val).width;
            }
            const cw = Math.min(maxW, textW + padX * 2);
            if (curRow.length > 0 && curW + gapX + cw > maxW) {
                rows.push(curRow);
                curRow = [{ chip: ch, w: cw }];
                curW = cw;
            } else {
                curRow.push({ chip: ch, w: cw });
                curW = curRow.length === 1 ? cw : curW + gapX + cw;
            }
        });
        if (curRow.length) rows.push(curRow);
        const totalH = rows.length * chipH + Math.max(0, rows.length - 1) * gapY;
        return { rows, chipH, gapX, gapY, padX, totalH };
    }

    function drawChipsLayout(ctx, layout, startX, startY, scale, fontSize, palette) {
        let ry = startY;
        layout.rows.forEach(row => {
            let rx = startX;
            row.forEach(({ chip, w }) => {
                ctx.fillStyle = palette.chipBg;
                drawRoundRect(ctx, rx, ry, w, layout.chipH, 12 * scale);
                ctx.fill();
                if (palette.chipBorder) {
                    ctx.strokeStyle = palette.chipBorder;
                    ctx.lineWidth = 1.2 * scale;
                    ctx.stroke();
                }
                const cy = ry + layout.chipH * 0.65;
                ctx.textAlign = 'left';
                if (chip.key) {
                    setCanvasFont(ctx, 600, fontSize * 0.88, -0.02);
                    ctx.fillStyle = palette.chipKey;
                    ctx.fillText(chip.key, rx + layout.padX, cy);
                    const kw = ctx.measureText(chip.key).width;
                    setCanvasFont(ctx, 800, fontSize, -0.025);
                    ctx.fillStyle = palette.chipVal;
                    ctx.fillText(chip.val, rx + layout.padX + kw + 10 * scale, cy);
                } else {
                    setCanvasFont(ctx, 700, fontSize, -0.02);
                    ctx.fillStyle = palette.chipVal;
                    ctx.fillText(chip.val, rx + layout.padX, cy);
                }
                rx += w + layout.gapX;
            });
            ry += layout.chipH + layout.gapY;
        });
    }

    function drawSegmentedProgressBar(ctx, W, scale, idx, progress, totalScenes, isLight) {
        const padX = 28 * scale;
        const gap = 7 * scale;
        const barH = 4.5 * scale;
        const barY = 26 * scale;
        const count = Math.max(1, totalScenes);
        const segW = (W - padX * 2 - gap * (count - 1)) / count;

        for (let i = 0; i < count; i++) {
            const sx = padX + i * (segW + gap);
            ctx.fillStyle = isLight ? 'rgba(11,37,69,0.14)' : 'rgba(255,255,255,0.26)';
            drawRoundRect(ctx, sx, barY, segW, barH, barH / 2);
            ctx.fill();

            let fillFrac = 0;
            if (i < idx) fillFrac = 1;
            else if (i === idx) fillFrac = Math.max(0.04, Math.min(1, progress));

            if (fillFrac > 0) {
                ctx.fillStyle = isLight ? '#0B2545' : '#FFFFFF';
                drawRoundRect(ctx, sx, barY, Math.max(barH, segW * fillFrac), barH, barH / 2);
                ctx.fill();
            }
        }
        drawSafeZoneGuide(ctx, W, ctx.canvas ? ctx.canvas.height : Math.round(W * 16 / 9), scale);
    }

    function drawSafeZoneGuide(ctx, W, H, scale) {
        if (!_rsSafeZone || _rsRecording) return;
        ctx.save();
        ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
        ctx.fillRect(0, 0, W, H * 0.12);                      // Top platform UI danger zone
        ctx.fillRect(0, H * 0.80, W, H * 0.20);               // Bottom caption/button danger zone
        ctx.fillRect(W * 0.83, H * 0.44, W * 0.17, H * 0.36); // Right like/comment/share rail
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.90)';
        ctx.lineWidth = Math.max(2, 2.5 * scale);
        ctx.setLineDash([8 * scale, 6 * scale]);
        ctx.strokeRect(W * 0.04, H * 0.13, W * 0.78, H * 0.66);
        ctx.setLineDash([]);
        setCanvasFont(ctx, 800, 17 * scale, -0.01);
        const safeLabel = '✅ 9:16 릴스·쇼츠 안전영역 (녹화 시 자동 숨김)';
        const lblW = ctx.measureText(safeLabel).width + 22 * scale;
        const lblH = 30 * scale;
        const lblX = W * 0.43 - lblW / 2;
        const lblY = H * 0.138;
        ctx.fillStyle = 'rgba(6, 78, 59, 0.88)';
        drawRoundRect(ctx, lblX, lblY, lblW, lblH, 15 * scale);
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(safeLabel, W * 0.43, lblY + 21 * scale);
        ctx.restore();
    }

    function drawAiStagingBadge(ctx, rightX, topY, scale, labelText) {
        const clean = String(labelText || 'AI 가상 연출 (실제 공실)').trim();
        if (!clean) return;
        const txt = `※ ${clean}`;
        ctx.save();
        setCanvasFont(ctx, 800, 16 * scale, -0.02);
        const tw = ctx.measureText(txt).width;
        const padX = 14 * scale;
        const h = 32 * scale;
        const w = Math.min(420 * scale, tw + padX * 2);
        const x = rightX - w;
        const y = topY;

        ctx.fillStyle = 'rgba(11, 27, 54, 0.84)';
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.94)';
        ctx.lineWidth = 1.5 * scale;
        drawRoundRect(ctx, x, y, w, h, h / 2);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FEF3C7';
        ctx.fillText(txt, x + w / 2, y + h / 2 + 0.5 * scale, w - 16 * scale);
        ctx.restore();
    }

    function getActiveSrtCue(t) {
        if (!_rsSrtCues || _rsSrtCues.length === 0 || _rsSrtDisplayMode === 'off') return null;
        for (let i = 0; i < _rsSrtCues.length; i++) {
            const c = _rsSrtCues[i];
            if (t >= c.start && t <= c.end) return c;
        }
        return null;
    }

    function drawVrewSubtitleBar(ctx, W, scale, cueText, anchorY, isLightBg) {
        const clean = String(cueText || '').trim();
        if (!clean) return;
        ctx.save();
        const maxW = W - 116 * scale;
        const fontSz = 24 * scale;
        setCanvasFont(ctx, 700, fontSz, -0.025);
        const lines = wrapCanvasLines(ctx, clean, maxW, 2);
        if (lines.length === 0) { ctx.restore(); return; }

        let maxLineW = 0;
        lines.forEach(l => { maxLineW = Math.max(maxLineW, ctx.measureText(l).width); });
        const padX = 24 * scale;
        const padY = 13 * scale;
        const lineStep = fontSz * 1.32;
        const boxW = Math.min(W - 64 * scale, maxLineW + padX * 2);
        const boxH = lines.length * lineStep + padY * 2 - (lineStep - fontSz);
        const boxX = (W - boxW) / 2;
        const boxY = anchorY - boxH / 2;

        ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = 18 * scale;
        ctx.shadowOffsetY = 5 * scale;
        ctx.fillStyle = isLightBg ? 'rgba(11, 37, 69, 0.88)' : 'rgba(6, 13, 26, 0.82)';
        ctx.strokeStyle = 'rgba(232, 197, 116, 0.45)';
        ctx.lineWidth = 1.3 * scale;
        drawRoundRect(ctx, boxX, boxY, boxW, boxH, 14 * scale);
        ctx.fill();
        ctx.stroke();

        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        let ty = boxY + padY + fontSz * 0.84;
        lines.forEach(l => {
            ctx.fillText(l, W / 2, ty);
            ty += lineStep;
        });
        ctx.restore();
    }

    function drawLegalSlide(ctx, W, H, scale, scene, easeOut) {
        // Refined architectural deep-navy backdrop
        const bgGrad = ctx.createLinearGradient(0, 0, W * 0.25, H);
        bgGrad.addColorStop(0, '#071426');
        bgGrad.addColorStop(0.55, '#0B203D');
        bgGrad.addColorStop(1, '#061121');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        // Soft top-right ambient cobalt glow (subtle depth, zero clutter)
        const glow = ctx.createRadialGradient(W * 0.85, H * 0.08, 10 * scale, W * 0.85, H * 0.08, 360 * scale);
        glow.addColorStop(0, 'rgba(0, 77, 193, 0.28)');
        glow.addColorStop(1, 'rgba(0, 77, 193, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, 420 * scale);

        // Top editorial brand hairline (Cobalt -> Champagne Gold)
        const topLine = ctx.createLinearGradient(0, 0, W, 0);
        topLine.addColorStop(0, '#004DC1');
        topLine.addColorStop(0.65, '#38BDF8');
        topLine.addColorStop(1, '#E8C574');
        ctx.fillStyle = topLine;
        ctx.fillRect(0, 0, W, 6 * scale);

        ctx.save();
        ctx.globalAlpha = easeOut;
        const slideY = (1 - easeOut) * 18 * scale;

        // Editorial Masthead (100% editable via _rsTexts + scene.badge)
        const padX = 40 * scale;
        ctx.textAlign = 'left';
        const legalEye = String(_rsTexts.legalEyebrow || '').trim();
        if (legalEye) {
            setCanvasFont(ctx, 700, 14.5 * scale, 0.12);
            ctx.fillStyle = '#E8C574';
            ctx.fillText(legalEye, padX, 74 * scale + slideY * 0.4);
        }

        const titleTxt = String(scene.badge || '').trim();
        if (titleTxt) {
            setCanvasFont(ctx, 800, 32 * scale, -0.03);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(titleTxt, padX, 114 * scale + slideY * 0.4);
        }

        // Verification pill top-right (editable)
        const verTxt = String(_rsTexts.legalPill || '').trim();
        if (verTxt) {
            setCanvasFont(ctx, 700, 14.5 * scale, -0.015);
            const verW = ctx.measureText(verTxt).width + 26 * scale;
            ctx.fillStyle = 'rgba(232, 197, 116, 0.14)';
            ctx.strokeStyle = 'rgba(232, 197, 116, 0.45)';
            ctx.lineWidth = 1.2 * scale;
            drawRoundRect(ctx, W - padX - verW, 84 * scale + slideY * 0.4, verW, 34 * scale, 17 * scale);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#F5D68B';
            ctx.textAlign = 'center';
            ctx.fillText(verTxt, W - padX - verW / 2, 106 * scale + slideY * 0.4);
        }

        // Main Crisp White Spec Sheet Card
        const cardX = 34 * scale;
        const cardY = 144 * scale + slideY;
        const cardW = W - cardX * 2;
        const cardH = 796 * scale;
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = 28 * scale;
        ctx.shadowOffsetY = 10 * scale;
        ctx.fillStyle = '#FFFFFF';
        drawRoundRect(ctx, cardX, cardY, cardW, cardH, 22 * scale);
        ctx.fill();
        ctx.restore();

        // Card sub-header (editable)
        const cardTitle = String(_rsTexts.legalCardTitle || '').trim();
        ctx.textAlign = 'left';
        ctx.fillStyle = '#003891';
        drawRoundRect(ctx, cardX + 24 * scale, cardY + 24 * scale, 5 * scale, 22 * scale, 2.5 * scale);
        ctx.fill();
        setCanvasFont(ctx, 800, 20 * scale, -0.025);
        ctx.fillStyle = '#0B2545';
        ctx.fillText(cardTitle || '상세 정보', cardX + 38 * scale, cardY + 42 * scale);

        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(cardX + 24 * scale, cardY + 58 * scale, cardW - 48 * scale, 1.5 * scale);

        // Parse statutory lines cleanly into structured zebra rows (preserving ALL 18~19 fields!)
        const rawLines = String(scene.subtext || '')
            .split('\n')
            .map(l => l.replace(/^✅\s*/, '').trim())
            .filter(Boolean);

        const rowPadX = cardX + 24 * scale;
        const innerW = cardW - 48 * scale;

        const dense = rawLines.length > 15;
        const veryDense = rawLines.length > 20;
        const fontSz = (veryDense ? 15.4 : (dense ? 17.0 : 19.2)) * scale;
        setCanvasFont(ctx, 600, fontSz, -0.02);

        const expanded = [];
        rawLines.forEach(line => {
            const wrapped = wrapCanvasLines(ctx, line, innerW - 20 * scale, 2);
            wrapped.forEach((wl, wi) => expanded.push({ text: wl, isCont: wi > 0 }));
        });

        const footerNoteTxt = String(_rsTexts.legalFooterNote || '').trim();
        const footerNoteH = footerNoteTxt ? 44 * scale : 12 * scale;
        const availRowsH = cardH - 76 * scale - footerNoteH;
        const maxVisible = Math.min(expanded.length, 26);
        const rowH = Math.min(46 * scale, Math.max(26 * scale, availRowsH / Math.max(1, maxVisible)));
        let ry = cardY + 68 * scale;

        ctx.save();
        ctx.beginPath();
        ctx.rect(cardX + 16 * scale, cardY + 62 * scale, cardW - 32 * scale, availRowsH + 8 * scale);
        ctx.clip();

        for (let i = 0; i < maxVisible; i++) {
            const item = expanded[i];
            if (ry + rowH > cardY + 68 * scale + availRowsH + 4 * scale) break;

            if (i % 2 === 0) {
                ctx.fillStyle = '#F8FAFC';
                drawRoundRect(ctx, rowPadX - 6 * scale, ry, innerW + 12 * scale, rowH - 3 * scale, 8 * scale);
                ctx.fill();
            }

            const textY = ry + rowH * 0.62;
            const hasPairPipe = /\s\|\s/.test(item.text);
            const kv = (!item.isCont && !hasPairPipe) ? item.text.match(/^([^:：|]{1,18})\s*[:：]\s*(.+)$/) : null;
            if (kv) {
                setCanvasFont(ctx, 800, fontSz, -0.02);
                ctx.fillStyle = '#003891';
                const keyLbl = kv[1].trim();
                ctx.fillText(keyLbl, rowPadX + 6 * scale, textY);
                const kw = Math.min(144 * scale, Math.max(106 * scale, ctx.measureText(keyLbl).width + 16 * scale));

                setCanvasFont(ctx, 600, fontSz, -0.02);
                ctx.fillStyle = '#0F172A';
                ctx.fillText(kv[2].trim(), rowPadX + 6 * scale + kw, textY, Math.max(120 * scale, innerW - kw - 12 * scale));
            } else {
                const segs = item.text.split(/\s*\|\s*/);
                let cx = rowPadX + 6 * scale;
                const maxRight = rowPadX + innerW - 6 * scale;
                segs.forEach((seg, si) => {
                    if (cx >= maxRight) return;
                    if (si > 0) {
                        setCanvasFont(ctx, 500, fontSz * 0.9, 0);
                        ctx.fillStyle = '#CBD5E1';
                        ctx.fillText('  |  ', cx, textY);
                        cx += ctx.measureText('  |  ').width;
                    }
                    const skv = seg.match(/^([^:：]{1,16})\s*[:：]\s*(.+)$/);
                    if (skv) {
                        setCanvasFont(ctx, 800, fontSz, -0.02);
                        ctx.fillStyle = '#003891';
                        const kTxt = skv[1].trim();
                        ctx.fillText(kTxt, cx, textY);
                        cx += ctx.measureText(kTxt).width + 10 * scale;
                        setCanvasFont(ctx, 600, fontSz, -0.02);
                        ctx.fillStyle = '#0F172A';
                        const remW = Math.max(40 * scale, maxRight - cx);
                        const vTxt = skv[2].trim();
                        ctx.fillText(vTxt, cx, textY, remW);
                        cx += Math.min(remW, ctx.measureText(vTxt).width);
                    } else {
                        setCanvasFont(ctx, 600, fontSz, -0.02);
                        ctx.fillStyle = '#1E293B';
                        const remW = Math.max(40 * scale, maxRight - cx);
                        ctx.fillText(seg, cx, textY, remW);
                        cx += Math.min(remW, ctx.measureText(seg).width);
                    }
                });
            }
            ry += rowH;
        }
        ctx.restore();

        if (footerNoteTxt) {
            const noteY = cardY + cardH - 36 * scale;
            ctx.fillStyle = '#E2E8F0';
            ctx.fillRect(cardX + 24 * scale, noteY - 14 * scale, cardW - 48 * scale, 1 * scale);
            ctx.textAlign = 'center';
            setCanvasFont(ctx, 600, 14.5 * scale, -0.015);
            ctx.fillStyle = '#64748B';
            ctx.fillText(footerNoteTxt, cardX + cardW / 2, noteY + 8 * scale);
        }

        // Bottom Luxury Office Credential Card (100% Editable, Statutory 5 Elements preserved)
        const offY = 964 * scale + slideY;
        const offH = 266 * scale;
        const offGrad = ctx.createLinearGradient(cardX, offY, cardX + cardW, offY + offH);
        offGrad.addColorStop(0, '#0C254B');
        offGrad.addColorStop(1, '#081832');
        ctx.fillStyle = offGrad;
        ctx.strokeStyle = 'rgba(232, 197, 116, 0.35)';
        ctx.lineWidth = 1.4 * scale;
        drawRoundRect(ctx, cardX, offY, cardW, offH, 22 * scale);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#E8C574';
        drawRoundRect(ctx, cardX + 24 * scale, offY + 26 * scale, 4.5 * scale, 30 * scale, 2.5 * scale);
        ctx.fill();

        const officeTitle = String(scene.headline || _rsTexts.officeName || '').trim();
        ctx.textAlign = 'left';
        setCanvasFont(ctx, 800, 22 * scale, -0.025);
        ctx.fillStyle = '#F5D68B';
        ctx.fillText(officeTitle, cardX + 38 * scale, offY + 49 * scale);

        const officeRows = [
            ['대표', _rsTexts.officeRep],
            ['소재지', _rsTexts.officeAddr],
            ['등록번호', _rsTexts.officeReg],
            ['상담문의', _rsTexts.officePhone],
            ['공식채널', _rsTexts.officeChannel]
        ].filter(([, v]) => String(v || '').trim());

        let oy = offY + 90 * scale;
        officeRows.forEach(([k, v]) => {
            setCanvasFont(ctx, 700, 17 * scale, -0.02);
            ctx.fillStyle = 'rgba(232, 197, 116, 0.85)';
            ctx.fillText(k, cardX + 26 * scale, oy);

            setCanvasFont(ctx, 600, 17.5 * scale, -0.02);
            ctx.fillStyle = '#F8FAFC';
            ctx.fillText(String(v), cardX + 114 * scale, oy, cardW - 140 * scale);
            oy += 33 * scale;
        });

        ctx.restore();
    }

    function drawBoldHighlightLine(ctx, line, x, y, fontSize, scale, maxW) {
        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        const rawLine = String(line || '');
        const tokenRe = /("[^"]+"|\d+(?:[.,]\d+)?\s*(?:억|만원|만|평|㎡|m²|%|배|대|층|일|회))/;
        const m = rawLine.match(tokenRe);
        if (!m) {
            if (maxW && maxW > 0) {
                const tw = ctx.measureText(rawLine).width;
                if (tw > maxW) {
                    const fitRatio = Math.max(0.70, maxW / tw);
                    setCanvasFont(ctx, 900, fontSize * fitRatio, -0.036);
                }
            }
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(rawLine, x, y);
            ctx.restore();
            return;
        }
        const before = rawLine.slice(0, m.index).trimEnd();
        const hit = m[0].trim();
        const after = rawLine.slice(m.index + m[0].length).trimStart();

        const basePadH = 10 * scale;
        const baseGap = 16 * scale;
        const measureTotal = (ratio) => {
            const bw = before ? ctx.measureText(before).width : 0;
            const hw = ctx.measureText(hit).width;
            const aw = after ? ctx.measureText(after).width : 0;
            const leadPad = before ? 0 : basePadH * ratio;
            const trailPad = after ? 0 : basePadH * ratio;
            return leadPad + bw + (before ? baseGap * ratio : 0) + hw + (after ? baseGap * ratio : 0) + aw + trailPad;
        };

        let drawFontSz = fontSize;
        const totalW = measureTotal(1);
        if (maxW && maxW > 0 && totalW > maxW) {
            const fitRatio = Math.max(0.68, maxW / totalW);
            drawFontSz = fontSize * fitRatio;
            setCanvasFont(ctx, 900, drawFontSz, -0.036);
        }

        const r = drawFontSz / Math.max(1, fontSize);
        const padH = basePadH * r;
        const gap = baseGap * r;

        let cx = x;
        if (before) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(before, cx, y);
            cx += ctx.measureText(before).width + gap;
        } else {
            cx += padH;
        }
        const hw = ctx.measureText(hit).width;
        ctx.save();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#004DC1';
        drawRoundRect(ctx, cx - padH, y - drawFontSz * 0.86, hw + padH * 2, drawFontSz * 1.12, 10 * scale * r);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#FFFBEB';
        ctx.fillText(hit, cx, y);
        cx += hw + gap;

        if (after) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(after, cx, y);
        }
        ctx.restore();
    }

    function drawMotionHeadlineLine(ctx, line, x, y, fontSize, scale, opts) {
        const {
            align = 'left',
            baseColor = '#FFFFFF',
            accentColor = '#E8C574',
            markerColor = 'rgba(253, 230, 138, 0.72)',
            markerTextColor = null,
            localT = 1.0,
            lineIdx = 0,
            totalLines = 1,
            motionStyle = _rsMotionStyle,
            boldNumberBox = false,
            maxW = 0
        } = opts || {};

        if (boldNumberBox) {
            drawBoldHighlightLine(ctx, line, x, y, fontSize, scale, maxW);
            return;
        }

        const words = String(line || '').split(/\s+/).filter(Boolean);
        if (motionStyle === 'coral_pill' && words.length >= 1) {
            const spaceW = ctx.measureText(' ').width * 1.15;
            const widths = words.map(w => ctx.measureText(w).width);
            const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, words.length - 1);
            let curX = align === 'center' ? (x - totalW / 2) : x;
            const keyRe = /(\d+(?:[.,]\d+)?\s*(?:억|만원|만|평|㎡|층|%|배|분|초|호|년|위|개)?|초역세권|수익률|공실|핵심|특가|독점|신축|대로변|추천|무권리|순위|댓글|DM)/i;
            const stepSec = 0.28;
            const rawIdx = Math.floor(Math.max(0, (localT - lineIdx * 0.22)) / stepSec);
            const activeIdx = Math.min(words.length - 1, rawIdx);

            ctx.textAlign = 'left';
            words.forEach((w, wi) => {
                const ww = widths[wi];
                const isKey = keyRe.test(w) || (wi === 0 && words.length === 1);
                const isPill = (wi === activeIdx) || (rawIdx >= words.length && isKey);
                const popEase = easeOutCubic((localT - lineIdx * 0.16 - wi * 0.05) / 0.22);
                ctx.save();
                ctx.globalAlpha *= Math.max(0.15, popEase);
                const liftY = (1 - popEase) * 10 * scale;
                if (isPill) {
                    const padH = 11 * scale;
                    const boxH = fontSize * 1.18;
                    const boxY = y + liftY - fontSize * 0.90;
                    ctx.shadowColor = 'rgba(232, 76, 34, 0.34)';
                    ctx.shadowBlur = 14 * scale;
                    ctx.shadowOffsetY = 4 * scale;
                    ctx.fillStyle = '#E84C22';
                    drawRoundRect(ctx, curX - padH, boxY, ww + padH * 2, boxH, 12 * scale);
                    ctx.fill();
                    ctx.shadowColor = 'transparent';
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillText(w, curX, y + liftY);
                } else {
                    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
                    ctx.shadowBlur = 8 * scale;
                    ctx.lineWidth = Math.max(5, fontSize * 0.20);
                    ctx.lineJoin = 'round';
                    ctx.strokeStyle = '#111827';
                    ctx.strokeText(w, curX, y + liftY);
                    ctx.shadowColor = 'transparent';
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillText(w, curX, y + liftY);
                }
                ctx.restore();
                curX += ww + spaceW;
            });
            return;
        }

        if (motionStyle === 'bang_whip') {
            const whipEase = easeOutQuart((localT - lineIdx * 0.08) / 0.36);
            const whipX = (1 - whipEase) * (lineIdx % 2 === 0 ? -74 : 74) * scale;
            ctx.save();
            ctx.textAlign = align;
            if (whipEase < 0.85) {
                ctx.save();
                ctx.globalAlpha *= (1 - whipEase) * 0.35;
                ctx.fillStyle = accentColor;
                ctx.fillText(line, x + whipX * 1.38, y);
                ctx.restore();
            }
            ctx.globalAlpha *= Math.max(0.1, whipEase);
            ctx.fillStyle = baseColor;
            ctx.fillText(line, x + whipX, y);
            // Kinetic accent underline bar
            const tw = ctx.measureText(line).width;
            const ux = align === 'center' ? (x - tw / 2) : x;
            ctx.shadowColor = 'transparent';
            ctx.fillStyle = accentColor;
            ctx.fillRect(ux + whipX * 0.5, y + 7 * scale, tw * whipEase, 3.5 * scale);
            ctx.restore();
            return;
        }

        if (motionStyle === 'editorial_reveal' || words.length <= 1) {
            if (motionStyle === 'marker_sweep' && words.length === 1) {
                const tw = ctx.measureText(line).width;
                const sx = align === 'center' ? (x - tw / 2) : x;
                const mkP = easeOutCubic((localT - lineIdx * 0.14 - 0.08) / 0.36);
                if (mkP > 0.01) {
                    ctx.save();
                    ctx.shadowColor = 'transparent';
                    ctx.fillStyle = markerColor;
                    drawRoundRect(ctx, sx - 6 * scale, y - fontSize * 0.36, (tw + 12 * scale) * mkP, fontSize * 0.44, 6 * scale);
                    ctx.fill();
                    ctx.restore();
                }
            }
            ctx.textAlign = align;
            ctx.fillStyle = baseColor;
            ctx.fillText(line, x, y);
            return;
        }

        // Measure token positions for kinetic_word / marker_sweep
        const spaceW = ctx.measureText(' ').width;
        const widths = words.map(w => ctx.measureText(w).width);
        const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, words.length - 1);
        let curX = align === 'center' ? (x - totalW / 2) : x;

        const keyRe = /(\d+(?:[.,]\d+)?\s*(?:억|만원|만|평|㎡|층|%|배|분|초|호|년|위|개)?|초역세권|수익률|공실|핵심|특가|독점|신축|대로변|추천|무권리)/;
        const activeWordIdx = Math.min(words.length - 1, Math.floor(Math.max(0, (localT - lineIdx * 0.24)) / 0.26));

        ctx.textAlign = 'left';
        words.forEach((w, wi) => {
            const ww = widths[wi];
            const isKey = keyRe.test(w) || (wi === words.length - 1 && lineIdx === totalLines - 1 && !words.some(t => keyRe.test(t)));

            if (motionStyle === 'marker_sweep') {
                const wEase = easeOutCubic((localT - lineIdx * 0.12 - wi * 0.045) / 0.28);
                ctx.save();
                ctx.globalAlpha *= Math.max(0.12, wEase);
                if (isKey) {
                    const mkP = easeOutCubic((localT - lineIdx * 0.14 - wi * 0.06 - 0.08) / 0.34);
                    if (mkP > 0.01) {
                        ctx.save();
                        ctx.shadowColor = 'transparent';
                        ctx.fillStyle = markerColor;
                        drawRoundRect(ctx, curX - 6 * scale, y - fontSize * 0.34, (ww + 12 * scale) * mkP, fontSize * 0.42, 6 * scale);
                        ctx.fill();
                        ctx.restore();
                    }
                    ctx.fillStyle = markerTextColor || baseColor;
                } else {
                    ctx.fillStyle = baseColor;
                }
                ctx.fillText(w, curX, y);
                ctx.restore();
            } else {
                // kinetic_word (The Diary Of A CEO sequential word focus + accent emphasis)
                const wDelay = lineIdx * 0.22 + wi * 0.095;
                const wEase = easeOutCubic((localT - wDelay) / 0.24);
                const isActive = (wi === activeWordIdx) || (localT >= lineIdx * 0.22 + words.length * 0.095 && isKey);
                ctx.save();
                ctx.globalAlpha *= (0.34 + 0.66 * wEase);
                const liftY = (1 - wEase) * 8 * scale;
                ctx.fillStyle = (isActive || isKey) ? accentColor : baseColor;
                ctx.fillText(w, curX, y + liftY);
                if (isKey && wEase > 0.4) {
                    ctx.shadowColor = 'transparent';
                    ctx.fillStyle = accentColor;
                    ctx.fillRect(curX, y + 6 * scale, ww * Math.min(1, (wEase - 0.35) / 0.65), 2.5 * scale);
                }
                ctx.restore();
            }
            curX += ww + spaceW;
        });
    }

    // =========================================================================
    // TOP-10 SKILL VISUAL ENGINES: SPEED LINES, REACTION MASCOT, SHOTCRAFT OVERLAYS,
    // CREAM RANKING THEME (HyperFrames) & BLACK EXPLAINER THEME (Anything2Explainer)
    // =========================================================================
    function drawComicSpeedLines(ctx, W, H, scale, localT, alphaScale) {
        ctx.save();
        const cx = W * 0.5, cy = H * 0.46;
        const maxR = Math.hypot(W, H) * 0.72;
        const rays = 44;
        const rotOffset = Math.sin(localT * 1.9) * 0.025;
        for (let i = 0; i < rays; i++) {
            const ang = (i / rays) * Math.PI * 2 + rotOffset;
            const pulse = 0.5 + 0.5 * Math.sin(localT * 6.5 + i * 1.7);
            const innerR = (250 + (i % 4) * 34 + pulse * 26) * scale;
            const spread = (0.011 + (i % 3) * 0.005) * (0.85 + pulse * 0.3);
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
            ctx.lineTo(cx + Math.cos(ang - spread) * maxR, cy + Math.sin(ang - spread) * maxR);
            ctx.lineTo(cx + Math.cos(ang + spread) * maxR, cy + Math.sin(ang + spread) * maxR);
            ctx.closePath();
            ctx.fillStyle = (i % 3 === 0)
                ? `rgba(245, 158, 11, ${(0.22 * (alphaScale || 1)).toFixed(3)})`
                : (i % 3 === 1)
                    ? `rgba(239, 68, 68, ${(0.18 * (alphaScale || 1)).toFixed(3)})`
                    : `rgba(168, 85, 247, ${(0.14 * (alphaScale || 1)).toFixed(3)})`;
            ctx.fill();
        }
        ctx.restore();
    }

    function drawReactionMascot(ctx, W, H, scale, mascotId, idx, localT) {
        if (!mascotId || mascotId === 'none') return;
        const poses = ['wave', 'point', 'cheer', 'explain'];
        const pose = poses[idx % poses.length];
        const bob = Math.sin(localT * 5.2) * 5 * scale;
        const blink = (localT % 3.4) > 3.24;
        const cx = W - 104 * scale;
        const baseY = H - 72 * scale;
        const enterEase = easeOutCubic(localT / 0.38);

        ctx.save();
        ctx.translate(cx, baseY + (1 - enterEase) * 80 * scale + bob);

        if (mascotId === 'mochi') {
            // Cute clean white blob reaction character (Instagram Reel HyperFrames signature style!)
            const bw = 64 * scale, bh = 150 * scale;
            ctx.shadowColor = 'rgba(15, 23, 42, 0.20)';
            ctx.shadowBlur = 18 * scale;
            ctx.shadowOffsetY = 6 * scale;
            ctx.fillStyle = '#FFFFFF';
            ctx.strokeStyle = '#18181B';
            ctx.lineWidth = 4.2 * scale;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';

            ctx.beginPath();
            ctx.moveTo(-bw, 26 * scale);
            ctx.quadraticCurveTo(-bw - 4 * scale, -bh * 0.72, -bw * 0.62, -bh);
            ctx.quadraticCurveTo(0, -bh - 28 * scale, bw * 0.62, -bh);
            ctx.quadraticCurveTo(bw + 4 * scale, -bh * 0.72, bw, 26 * scale);
            ctx.closePath();
            ctx.fill();
            ctx.shadowColor = 'transparent';
            ctx.stroke();

            // Face: dot eyes + blush + smile
            ctx.fillStyle = '#18181B';
            if (blink) {
                ctx.lineWidth = 3 * scale;
                ctx.beginPath();
                ctx.moveTo(-24 * scale, -118 * scale); ctx.lineTo(-14 * scale, -118 * scale);
                ctx.moveTo(14 * scale, -118 * scale); ctx.lineTo(24 * scale, -118 * scale);
                ctx.stroke();
            } else {
                ctx.beginPath();
                ctx.arc(-19 * scale, -118 * scale, 4.8 * scale, 0, Math.PI * 2);
                ctx.arc(19 * scale, -118 * scale, 4.8 * scale, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.fillStyle = 'rgba(251, 113, 133, 0.32)';
            ctx.beginPath();
            ctx.ellipse(-32 * scale, -106 * scale, 7 * scale, 4 * scale, 0, 0, Math.PI * 2);
            ctx.ellipse(32 * scale, -106 * scale, 7 * scale, 4 * scale, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#18181B';
            ctx.lineWidth = 3.2 * scale;
            ctx.beginPath();
            if (pose === 'cheer') {
                ctx.arc(0, -104 * scale, 7 * scale, 0.1 * Math.PI, 0.9 * Math.PI);
            } else {
                ctx.moveTo(-7 * scale, -104 * scale);
                ctx.quadraticCurveTo(0, -98 * scale, 7 * scale, -104 * scale);
            }
            ctx.stroke();

            // Animated Arms by pose
            ctx.lineWidth = 4 * scale;
            const waveAng = Math.sin(localT * 10) * 10 * scale;
            if (pose === 'wave') {
                ctx.beginPath();
                ctx.moveTo(-36 * scale, -72 * scale);
                ctx.quadraticCurveTo(-48 * scale, -44 * scale, -22 * scale, -44 * scale);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(52 * scale, -72 * scale);
                ctx.quadraticCurveTo(76 * scale, -96 * scale + waveAng, 70 * scale, -116 * scale + waveAng);
                ctx.stroke();
            } else if (pose === 'point') {
                // Cute two-finger shy point 👉👈
                ctx.beginPath();
                ctx.moveTo(-42 * scale, -72 * scale);
                ctx.quadraticCurveTo(-34 * scale, -52 * scale, -12 * scale, -58 * scale);
                ctx.moveTo(42 * scale, -72 * scale);
                ctx.quadraticCurveTo(34 * scale, -52 * scale, 12 * scale, -58 * scale);
                ctx.stroke();
            } else if (pose === 'cheer') {
                ctx.beginPath();
                ctx.moveTo(-54 * scale, -84 * scale);
                ctx.quadraticCurveTo(-80 * scale, -120 * scale - waveAng * 0.5, -72 * scale, -142 * scale - waveAng * 0.5);
                ctx.moveTo(54 * scale, -84 * scale);
                ctx.quadraticCurveTo(80 * scale, -120 * scale + waveAng * 0.5, 72 * scale, -142 * scale + waveAng * 0.5);
                ctx.stroke();
            } else {
                ctx.beginPath();
                ctx.moveTo(-48 * scale, -72 * scale);
                ctx.quadraticCurveTo(-74 * scale, -86 * scale + waveAng * 0.4, -76 * scale, -104 * scale);
                ctx.moveTo(44 * scale, -66 * scale);
                ctx.quadraticCurveTo(54 * scale, -46 * scale, 30 * scale, -44 * scale);
                ctx.stroke();
            }
        } else if (mascotId === 'broker') {
            // Friendly Choi Real-Estate Director Character (Navy Suit + Gold Tie + Badge)
            ctx.shadowColor = 'rgba(11, 37, 69, 0.28)';
            ctx.shadowBlur = 16 * scale;
            // Navy suit shoulders
            ctx.fillStyle = '#0B2545';
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 3 * scale;
            drawRoundRect(ctx, -56 * scale, -66 * scale, 112 * scale, 96 * scale, 30 * scale);
            ctx.fill();
            ctx.shadowColor = 'transparent';
            ctx.stroke();
            // White shirt V + gold tie
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.moveTo(-18 * scale, -66 * scale);
            ctx.lineTo(18 * scale, -66 * scale);
            ctx.lineTo(0, -24 * scale);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#F59E0B';
            ctx.beginPath();
            ctx.moveTo(-6 * scale, -56 * scale);
            ctx.lineTo(6 * scale, -56 * scale);
            ctx.lineTo(8 * scale, -28 * scale);
            ctx.lineTo(0, -18 * scale);
            ctx.lineTo(-8 * scale, -28 * scale);
            ctx.closePath();
            ctx.fill();
            // Head
            ctx.fillStyle = '#FDE3C8';
            ctx.strokeStyle = '#0B2545';
            ctx.lineWidth = 3.2 * scale;
            ctx.beginPath();
            ctx.arc(0, -108 * scale, 42 * scale, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            // Neat hair cap
            ctx.fillStyle = '#1E293B';
            ctx.beginPath();
            ctx.arc(0, -114 * scale, 42 * scale, Math.PI * 1.05, Math.PI * 1.95);
            ctx.quadraticCurveTo(0, -124 * scale, -40 * scale, -116 * scale);
            ctx.fill();
            // Glasses & eyes
            ctx.strokeStyle = '#0B2545';
            ctx.lineWidth = 2.4 * scale;
            ctx.strokeRect(-26 * scale, -114 * scale, 20 * scale, 14 * scale);
            ctx.strokeRect(6 * scale, -114 * scale, 20 * scale, 14 * scale);
            ctx.beginPath(); ctx.moveTo(-6 * scale, -107 * scale); ctx.lineTo(6 * scale, -107 * scale); ctx.stroke();
            if (!blink) {
                ctx.fillStyle = '#0B2545';
                ctx.beginPath();
                ctx.arc(-16 * scale, -107 * scale, 3 * scale, 0, Math.PI * 2);
                ctx.arc(16 * scale, -107 * scale, 3 * scale, 0, Math.PI * 2);
                ctx.fill();
            }
            // Smile
            ctx.beginPath();
            ctx.arc(0, -94 * scale, 8 * scale, 0.1 * Math.PI, 0.9 * Math.PI);
            ctx.stroke();
            // Badge pill
            ctx.fillStyle = '#F59E0B';
            drawRoundRect(ctx, -40 * scale, -14 * scale, 80 * scale, 24 * scale, 12 * scale);
            ctx.fill();
            ctx.fillStyle = '#0B2545';
            ctx.textAlign = 'center';
            setCanvasFont(ctx, 900, 12.5 * scale, -0.02);
            ctx.fillText('최가네 소장', 0, 2 * scale);
        } else {
            // Sleek AI Assistant Bot (Violet/Cyan LED face)
            ctx.shadowColor = 'rgba(56, 189, 248, 0.35)';
            ctx.shadowBlur = 18 * scale;
            // Antenna
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 3.5 * scale;
            ctx.beginPath();
            ctx.moveTo(0, -148 * scale);
            ctx.lineTo(0, -168 * scale);
            ctx.stroke();
            ctx.fillStyle = '#A855F7';
            ctx.beginPath();
            ctx.arc(0, -172 * scale, 7 * scale, 0, Math.PI * 2);
            ctx.fill();
            // Body
            ctx.fillStyle = '#0F172A';
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 3.2 * scale;
            drawRoundRect(ctx, -50 * scale, -64 * scale, 100 * scale, 82 * scale, 24 * scale);
            ctx.fill();
            ctx.shadowColor = 'transparent';
            ctx.stroke();
            // Head visor
            ctx.fillStyle = '#1E293B';
            drawRoundRect(ctx, -52 * scale, -148 * scale, 104 * scale, 78 * scale, 26 * scale);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#020617';
            drawRoundRect(ctx, -40 * scale, -134 * scale, 80 * scale, 48 * scale, 16 * scale);
            ctx.fill();
            // Glowing eyes
            ctx.fillStyle = '#38BDF8';
            if (blink) {
                ctx.fillRect(-26 * scale, -110 * scale, 16 * scale, 4 * scale);
                ctx.fillRect(10 * scale, -110 * scale, 16 * scale, 4 * scale);
            } else {
                ctx.beginPath();
                ctx.arc(-18 * scale, -110 * scale, 7 * scale, 0, Math.PI * 2);
                ctx.arc(18 * scale, -110 * scale, 7 * scale, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.fillStyle = '#E2E8F0';
            ctx.textAlign = 'center';
            setCanvasFont(ctx, 800, 13 * scale, 0.04);
            ctx.fillText('AI GUIDE', 0, -18 * scale);
        }
        ctx.restore();
    }

    function drawShotcraftOverlay(ctx, W, H, scale, opts) {
        const { scene, idx, localT, dur, progress, padX, contentW } = opts;
        const recipe = String((scene && scene.shotRecipe) || 'auto');
        if (recipe === 'auto') return;

        const enter = easeOutQuart(localT / 0.45);
        const subEnter = easeOutCubic((localT - 0.16) / 0.42);

        if (recipe === 'speed_lines_hook') {
            drawComicSpeedLines(ctx, W, H, scale, localT, 1.0);
            return;
        }

        if (recipe === 'aurora_flip') {
            ctx.save();
            const g = ctx.createRadialGradient(
                W * (0.25 + 0.5 * progress), H * 0.28, 20 * scale,
                W * 0.5, H * 0.35, W * 0.78
            );
            g.addColorStop(0, 'rgba(168, 85, 247, 0.38)');
            g.addColorStop(0.5, 'rgba(249, 115, 22, 0.24)');
            g.addColorStop(1, 'rgba(15, 23, 42, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H * 0.65);
            ctx.restore();
            return;
        }

        if (recipe === 'ranking_board') {
            // Animated TOP Ranking Board Card (HyperFrames Reel 1 & 4 visual signature!)
            const rawLines = String(scene.subtext || '')
                .split(/\n|\s*\/\s*|\s*·\s*/)
                .map(s => s.trim())
                .filter(Boolean);
            const rows = rawLines.length >= 2
                ? rawLines.slice(0, 5).map((line, ri) => {
                    const parts = line.split('|').map(x => x.trim());
                    return {
                        rank: ri + 1,
                        name: parts[0] || line,
                        metric: parts[1] || (ri === 0 ? '★ 추천 1위' : `POINT 0${ri + 1}`),
                        jump: parts[2] || (ri === 0 ? '▲2' : '')
                    };
                })
                : [
                    { rank: 1, name: scene.headline ? String(scene.headline).split('\n')[0].slice(0, 18) : '핵심 추천 매물', metric: '★ BEST', jump: '▲2' },
                    { rank: 2, name: '초역세권 대로변 입지', metric: '★ 98점', jump: '' },
                    { rank: 3, name: '무권리 · 즉시입주 조건', metric: '★ 95점', jump: '▲1' },
                    { rank: 4, name: '전용면적 ㎡·대장 확인', metric: '★ 92점', jump: '' }
                ];

            const cardX = padX;
            const cardY = 178 * scale;
            const cardW = contentW;
            const rowH = 62 * scale;
            const cardH = 128 * scale + rows.length * (rowH + 10 * scale);
            const pastelRowBgs = ['#ECFDF5', '#FFF1F2', '#FDF2F8', '#FFF7ED', '#F5F3FF'];
            const iconColors = ['#22C55E', '#EF4444', '#EC4899', '#F97316', '#8B5CF6'];

            ctx.save();
            ctx.globalAlpha = enter;
            ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
            ctx.shadowBlur = 28 * scale;
            ctx.shadowOffsetY = 10 * scale;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
            drawRoundRect(ctx, cardX, cardY + (1 - enter) * 28 * scale, cardW, cardH, 24 * scale);
            ctx.fill();
            ctx.shadowColor = 'transparent';

            const baseY = cardY + (1 - enter) * 28 * scale;
            // Card header + timeline progress slider
            ctx.textAlign = 'left';
            setCanvasFont(ctx, 900, 22 * scale, -0.02);
            ctx.fillStyle = '#0F172A';
            ctx.fillText(`🏆 ${String(scene.badge || '실시간 핵심 순위').slice(0, 22)}`, cardX + 24 * scale, baseY + 42 * scale);

            // Animated gradient timeline bar
            const barX = cardX + 24 * scale;
            const barY = baseY + 66 * scale;
            const barW = cardW - 48 * scale;
            ctx.fillStyle = '#E2E8F0';
            drawRoundRect(ctx, barX, barY, barW, 10 * scale, 5 * scale);
            ctx.fill();
            const gBar = ctx.createLinearGradient(barX, 0, barX + barW, 0);
            gBar.addColorStop(0, '#A855F7');
            gBar.addColorStop(1, '#38BDF8');
            ctx.fillStyle = gBar;
            drawRoundRect(ctx, barX, barY, Math.max(24 * scale, barW * Math.min(1, progress * 1.15)), 10 * scale, 5 * scale);
            ctx.fill();

            // Tilted yellow callout sticker on top-right
            ctx.save();
            ctx.translate(cardX + cardW - 84 * scale, baseY + 12 * scale);
            ctx.rotate(0.06);
            ctx.fillStyle = '#FDE047';
            ctx.strokeStyle = '#18181B';
            ctx.lineWidth = 2.5 * scale;
            drawRoundRect(ctx, -68 * scale, -20 * scale, 136 * scale, 40 * scale, 10 * scale);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#18181B';
            ctx.textAlign = 'center';
            setCanvasFont(ctx, 900, 17 * scale, -0.02);
            ctx.fillText('실시간 TOP', 0, 6 * scale);
            ctx.restore();

            // Ranking rows
            rows.forEach((r, ri) => {
                const rEase = easeOutCubic((localT - 0.12 - ri * 0.09) / 0.34);
                const ry = baseY + 96 * scale + ri * (rowH + 10 * scale) + (1 - rEase) * 18 * scale;
                ctx.save();
                ctx.globalAlpha = rEase;
                ctx.fillStyle = pastelRowBgs[ri % pastelRowBgs.length];
                drawRoundRect(ctx, cardX + 18 * scale, ry, cardW - 36 * scale, rowH, 14 * scale);
                ctx.fill();

                ctx.textAlign = 'center';
                setCanvasFont(ctx, 900, 21 * scale, 0);
                ctx.fillStyle = '#0F172A';
                ctx.fillText(String(r.rank), cardX + 42 * scale, ry + 39 * scale);

                ctx.fillStyle = iconColors[ri % iconColors.length];
                drawRoundRect(ctx, cardX + 64 * scale, ry + 13 * scale, 36 * scale, 36 * scale, 10 * scale);
                ctx.fill();
                ctx.fillStyle = '#FFFFFF';
                setCanvasFont(ctx, 900, 18 * scale, 0);
                ctx.fillText(String(r.name || 'C').charAt(0), cardX + 82 * scale, ry + 37 * scale);

                ctx.textAlign = 'left';
                ctx.fillStyle = '#0F172A';
                setCanvasFont(ctx, 800, 20 * scale, -0.02);
                ctx.fillText(String(r.name).slice(0, 17), cardX + 114 * scale, ry + 38 * scale);

                if (r.jump) {
                    const jW = 54 * scale;
                    const jX = cardX + cardW - 178 * scale;
                    ctx.fillStyle = '#22C55E';
                    drawRoundRect(ctx, jX, ry + 16 * scale, jW, 30 * scale, 8 * scale);
                    ctx.fill();
                    ctx.fillStyle = '#FFFFFF';
                    ctx.textAlign = 'center';
                    setCanvasFont(ctx, 900, 15 * scale, 0);
                    ctx.fillText(r.jump, jX + jW / 2, ry + 36 * scale);
                }

                ctx.textAlign = 'right';
                ctx.fillStyle = '#0F172A';
                setCanvasFont(ctx, 900, 19 * scale, -0.02);
                ctx.fillText(String(r.metric).slice(0, 11), cardX + cardW - 32 * scale, ry + 38 * scale);
                ctx.restore();
            });
            ctx.restore();
            return;
        }

        if (recipe === 'comment_dm_cta') {
            // Exact Reel Keyframe 5 Interactive Comment -> Auto-DM Card!
            const kw = _rsPropNo ? String(_rsPropNo) : '자료';
            const cardX = padX;
            const cardW = contentW;
            const topY = 230 * scale;

            ctx.save();
            // 1) Comment Bubble Card
            const cEase = easeOutQuart(localT / 0.42);
            ctx.globalAlpha = cEase;
            ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
            ctx.shadowBlur = 24 * scale;
            ctx.shadowOffsetY = 8 * scale;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
            drawRoundRect(ctx, cardX, topY + (1 - cEase) * 24 * scale, cardW, 118 * scale, 22 * scale);
            ctx.fill();
            ctx.shadowColor = 'transparent';

            const cy1 = topY + (1 - cEase) * 24 * scale;
            const avGrad = ctx.createLinearGradient(cardX + 24 * scale, cy1 + 26 * scale, cardX + 86 * scale, cy1 + 88 * scale);
            avGrad.addColorStop(0, '#A855F7');
            avGrad.addColorStop(1, '#38BDF8');
            ctx.fillStyle = avGrad;
            ctx.beginPath();
            ctx.arc(cardX + 56 * scale, cy1 + 59 * scale, 28 * scale, 0, Math.PI * 2);
            ctx.fill();

            ctx.textAlign = 'left';
            setCanvasFont(ctx, 700, 17 * scale, -0.01);
            ctx.fillStyle = '#64748B';
            ctx.fillText('choi_follower', cardX + 102 * scale, cy1 + 46 * scale);
            setCanvasFont(ctx, 900, 27 * scale, -0.025);
            ctx.fillStyle = '#0F172A';
            ctx.fillText(`"${kw}" 자료 주세요!`, cardX + 102 * scale, cy1 + 84 * scale);

            // 2) Auto-DM Reply Card sliding up below
            const dmY = topY + 148 * scale + (1 - subEnter) * 34 * scale;
            ctx.globalAlpha = subEnter;
            ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
            ctx.shadowBlur = 28 * scale;
            ctx.shadowOffsetY = 10 * scale;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
            drawRoundRect(ctx, cardX + 34 * scale, dmY, cardW - 34 * scale, 212 * scale, 24 * scale);
            ctx.fill();
            ctx.shadowColor = 'transparent';

            const dx = cardX + 62 * scale;
            setCanvasFont(ctx, 800, 17 * scale, 0);
            ctx.fillStyle = '#64748B';
            ctx.fillText('DM · 자동 답장 도착', dx, dmY + 38 * scale);

            ctx.fillStyle = '#F1F5F9';
            drawRoundRect(ctx, dx, dmY + 54 * scale, cardW - 96 * scale, 54 * scale, 14 * scale);
            ctx.fill();
            ctx.fillStyle = '#1E293B';
            setCanvasFont(ctx, 700, 20 * scale, -0.02);
            ctx.fillText(_rsPropNo ? `매물 #${_rsPropNo} 핵심 브리핑·도면 정리본이에요` : '요청하신 핵심 정리본을 바로 보내드려요', dx + 16 * scale, dmY + 89 * scale);

            // Gradient CTA button inside DM card
            const btnGrad = ctx.createLinearGradient(dx, 0, dx + (cardW - 96 * scale), 0);
            btnGrad.addColorStop(0, '#A855F7');
            btnGrad.addColorStop(1, '#38BDF8');
            ctx.fillStyle = btnGrad;
            drawRoundRect(ctx, dx, dmY + 126 * scale, cardW - 96 * scale, 60 * scale, 16 * scale);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center';
            setCanvasFont(ctx, 900, 23 * scale, -0.02);
            ctx.fillText('📩 브리핑 자료 바로 받기', dx + (cardW - 96 * scale) / 2, dmY + 164 * scale);
            ctx.restore();
            return;
        }

        if (recipe === 'big_stat_counter') {
            const mNum = `${scene.headline || ''} ${scene.subtext || ''}`.match(/(\d+(?:[.,]\d+)?)\s*(억|만원|만|평|㎡|개|%|층|위|배)?/);
            const target = mNum ? parseFloat(mNum[1].replace(/,/g, '')) : 100;
            const unit = (mNum && mNum[2]) || '%';
            const curVal = target * easeOutCubic(Math.min(1, localT / 0.9));
            const formatted = Number.isInteger(target) ? Math.round(curVal).toLocaleString() : curVal.toFixed(1);
            ctx.save();
            ctx.globalAlpha = enter;
            ctx.fillStyle = 'rgba(11, 22, 40, 0.84)';
            ctx.strokeStyle = 'rgba(168, 85, 247, 0.65)';
            ctx.lineWidth = 2.5 * scale;
            drawRoundRect(ctx, padX, 260 * scale, contentW, 210 * scale, 26 * scale);
            ctx.fill();
            ctx.stroke();
            ctx.textAlign = 'center';
            setCanvasFont(ctx, 900, 96 * scale, -0.04);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(`${formatted}${unit}`, W / 2, 386 * scale);
            setCanvasFont(ctx, 700, 22 * scale, -0.01);
            ctx.fillStyle = '#C4B5FD';
            ctx.fillText(String(scene.badge || '핵심 지표 하이라이트').slice(0, 26), W / 2, 438 * scale);
            ctx.restore();
            return;
        }

        if (recipe === 'split_compare') {
            const halfW = (contentW - 18 * scale) / 2;
            const y0 = 250 * scale;
            const parts = String(scene.subtext || '').split(/\s*\/\s*|\s*·\s*/).filter(Boolean);
            const leftTxt = parts[0] || '일반 조건 비교';
            const rightTxt = parts[1] || '추천 핵심 혜택';
            ctx.save();
            ctx.globalAlpha = enter;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
            drawRoundRect(ctx, padX, y0, halfW, 196 * scale, 20 * scale);
            ctx.fill();
            ctx.fillStyle = 'rgba(0, 56, 145, 0.92)';
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 2.5 * scale;
            drawRoundRect(ctx, padX + halfW + 18 * scale, y0, halfW, 196 * scale, 20 * scale);
            ctx.fill();
            ctx.stroke();

            ctx.textAlign = 'center';
            setCanvasFont(ctx, 800, 18 * scale, 0.04);
            ctx.fillStyle = '#94A3B8';
            ctx.fillText('BEFORE / 일반', padX + halfW / 2, y0 + 46 * scale);
            ctx.fillStyle = '#FDE047';
            ctx.fillText('AFTER / 추천', padX + halfW + 18 * scale + halfW / 2, y0 + 46 * scale);

            setCanvasFont(ctx, 800, 25 * scale, -0.02);
            ctx.fillStyle = '#E2E8F0';
            ctx.fillText(leftTxt.slice(0, 12), padX + halfW / 2, y0 + 118 * scale);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(rightTxt.slice(0, 12), padX + halfW + 18 * scale + halfW / 2, y0 + 118 * scale);
            ctx.restore();
            return;
        }

        if (recipe === 'whisper_focus') {
            // Animated Spotlight Zoom Ring
            const r = (130 + Math.sin(localT * 4) * 8) * scale;
            const cx = W * 0.5, cy = H * 0.36;
            ctx.save();
            ctx.globalAlpha = enter;
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 4 * scale;
            ctx.setLineDash([14 * scale, 8 * scale]);
            ctx.beginPath();
            ctx.arc(cx, cy, r, localT * 0.6, localT * 0.6 + Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
            ctx.lineWidth = 2.5 * scale;
            ctx.beginPath();
            ctx.arc(cx, cy, r - 14 * scale, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    }

    function renderCreamRankingTheme(ctx, W, H, scale, opts) {
        const {
            scene, idx, localT, dur, prevDur, progress, easeOut, subEase,
            photoObj, prevPhotoObj, kbZoom, kbPanX, kbPanY, crossAlpha,
            badgeText, sceneNumLabel, padX, contentW, parsedChips, activeCue
        } = opts;

        // Warm Cream Paper Backdrop (#ECE9DF)
        ctx.fillStyle = '#ECE9DF';
        ctx.fillRect(0, 0, W, H);

        // Speed Lines Burst on Scene 0 (or when speed_lines_hook selected)
        if (idx === 0 || scene.shotRecipe === 'speed_lines_hook') {
            drawComicSpeedLines(ctx, W, H, scale, localT, idx === 0 ? 0.95 : 0.75);
        }

        // Top Rounded Black Header Banner with Purple->Cyan Gradient Accent (Exact Reel Keyframe 1 & 4!)
        const hdrX = padX;
        const hdrY = 58 * scale;
        const hdrW = contentW;
        const hdrH = 122 * scale;
        ctx.save();
        ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
        ctx.shadowBlur = 20 * scale;
        ctx.shadowOffsetY = 8 * scale;
        ctx.fillStyle = '#141519';
        drawRoundRect(ctx, hdrX, hdrY, hdrW, hdrH, 22 * scale);
        ctx.fill();
        ctx.shadowColor = 'transparent';

        ctx.textAlign = 'center';
        setCanvasFont(ctx, 900, 30 * scale, -0.025);
        ctx.fillStyle = '#FFFFFF';
        const topLine1 = badgeText || _rsTexts.brandTop || '최가네부동산 핵심 브리핑';
        ctx.fillText(topLine1.slice(0, 22), W / 2, hdrY + 54 * scale);

        const gTxt = ctx.createLinearGradient(W * 0.25, 0, W * 0.75, 0);
        gTxt.addColorStop(0, '#A855F7');
        gTxt.addColorStop(1, '#38BDF8');
        ctx.fillStyle = gTxt;
        setCanvasFont(ctx, 900, 33 * scale, -0.02);
        const topLine2 = scene.eyebrow || (_rsPropNo ? `매물번호 #${_rsPropNo} · 핵심 요약` : `SCENE ${sceneNumLabel}`);
        ctx.fillText(String(topLine2).slice(0, 24), W / 2, hdrY + 100 * scale);
        ctx.restore();

        // Central Floating White Card containing crisp property photo (unless ranking_board / comment_dm_cta replaces it)
        const skipPhotoCard = scene.shotRecipe === 'ranking_board' || scene.shotRecipe === 'comment_dm_cta';
        const cardX = padX;
        const cardY = 206 * scale;
        const cardW = contentW;
        const cardH = 540 * scale;

        if (!skipPhotoCard) {
            ctx.save();
            ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
            ctx.shadowBlur = 26 * scale;
            ctx.shadowOffsetY = 10 * scale;
            ctx.fillStyle = '#FFFFFF';
            drawRoundRect(ctx, cardX, cardY, cardW, cardH, 24 * scale);
            ctx.fill();
            ctx.shadowColor = 'transparent';

            const inPad = 14 * scale;
            const pX = cardX + inPad, pY = cardY + inPad, pW = cardW - inPad * 2, pH = cardH - inPad * 2;
            ctx.save();
            drawRoundRect(ctx, pX, pY, pW, pH, 16 * scale);
            ctx.clip();
            if (photoObj && photoObj.img) {
                if (_rsPhotoFit === 'wide_pan') {
                    drawWidePanPhoto(ctx, photoObj.img, pX, pY, pW, pH, progress, idx, dur);
                } else {
                    drawCoverPhoto(ctx, photoObj.img, pX, pY, pW, pH, kbZoom, kbPanX, kbPanY);
                }
                if (crossAlpha > 0.01 && prevPhotoObj && prevPhotoObj.img) {
                    ctx.globalAlpha = crossAlpha;
                    drawCoverPhoto(ctx, prevPhotoObj.img, pX, pY, pW, pH, 1.03, 0, 0);
                    ctx.globalAlpha = 1;
                }
            } else {
                const phG = ctx.createLinearGradient(pX, pY, pX + pW, pY + pH);
                phG.addColorStop(0, '#0B2545');
                phG.addColorStop(1, '#1E3A8A');
                ctx.fillStyle = phG;
                ctx.fillRect(pX, pY, pW, pH);
            }
            ctx.restore();
            ctx.restore();
        }

        // Shotcraft overlay (if any)
        drawShotcraftOverlay(ctx, W, H, scale, opts);

        // Bold Centered Headline with Coral Pill Motion default
        const headY0 = 835 * scale;
        let headFontSz = 45 * scale;
        setCanvasFont(ctx, 900, headFontSz, -0.03);
        const headLines = wrapCanvasLines(ctx, scene.headline || '', contentW, 2);
        let hy = headY0;
        headLines.forEach((line, li) => {
            drawMotionHeadlineLine(ctx, line, W / 2, hy, headFontSz, scale, {
                align: 'center',
                baseColor: '#18181B',
                accentColor: '#E84C22',
                markerColor: 'rgba(253, 224, 71, 0.85)',
                markerTextColor: '#18181B',
                localT,
                lineIdx: li,
                totalLines: headLines.length
            });
            hy += headFontSz * 1.32;
        });

        // Subtext / Spec Chips
        const showReplaceSub = Boolean(activeCue && _rsSrtDisplayMode === 'replace_sub');
        const subSrc = showReplaceSub ? activeCue.text : (scene.subtext || '');
        if (subSrc && scene.shotRecipe !== 'ranking_board') {
            ctx.save();
            ctx.globalAlpha = subEase;
            ctx.textAlign = 'center';
            setCanvasFont(ctx, 700, 22 * scale, -0.015);
            ctx.fillStyle = '#44403C';
            const sLines = wrapCanvasLines(ctx, subSrc, contentW - 40 * scale, 2);
            let sy = hy + 18 * scale;
            sLines.forEach(sl => { ctx.fillText(sl, W / 2, sy); sy += 34 * scale; });
            ctx.restore();
        }

        if (activeCue && _rsSrtDisplayMode === 'overlay') {
            drawVrewSubtitleBar(ctx, W, scale, activeCue.text, 770 * scale, true);
        }

        // Footer
        const footL = String(_rsTexts.footerLeft || '').trim();
        const footR = String(_rsTexts.footerRight || '').trim();
        if (footL || footR) {
            ctx.save();
            ctx.fillStyle = 'rgba(24, 24, 27, 0.14)';
            ctx.fillRect(padX, 1196 * scale, contentW, 1 * scale);
            if (footL) {
                ctx.textAlign = 'left';
                setCanvasFont(ctx, 700, 15.5 * scale, -0.015);
                ctx.fillStyle = '#57534E';
                ctx.fillText(footL, padX, 1228 * scale);
            }
            if (footR) {
                ctx.textAlign = 'right';
                setCanvasFont(ctx, 800, 16 * scale, -0.01);
                ctx.fillStyle = '#18181B';
                ctx.fillText(footR, W - padX, 1228 * scale);
            }
            ctx.restore();
        }

        drawReactionMascot(ctx, W, H, scale, _rsMascot, idx, localT);
        drawSegmentedProgressBar(ctx, W, scale, idx, progress, _rsScenes.length, true);
    }

    function renderBlackExplainerTheme(ctx, W, H, scale, opts) {
        const {
            scene, idx, localT, dur, prevDur, progress, easeOut, subEase,
            photoObj, prevPhotoObj, kbZoom, kbPanX, kbPanY, crossAlpha,
            badgeText, sceneNumLabel, padX, contentW, activeCue
        } = opts;

        // Deep Obsidian Black Canvas (#06070D) + Animated Dot-Field Wave (Anything2Explainer signature!)
        ctx.fillStyle = '#06070D';
        ctx.fillRect(0, 0, W, H);

        // Ambient violet glow
        const rg = ctx.createRadialGradient(W * 0.5, H * 0.30, 20 * scale, W * 0.5, H * 0.34, 480 * scale);
        rg.addColorStop(0, 'rgba(139, 92, 246, 0.24)');
        rg.addColorStop(1, 'rgba(6, 7, 13, 0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, W, H);

        // Subtle deterministic animated dot-field wave
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        const step = 36 * scale;
        for (let gx = 24 * scale; gx < W; gx += step) {
            for (let gy = 80 * scale; gy < H - 100 * scale; gy += step) {
                const wave = Math.sin(gx * 0.01 + localT * 2.2) * Math.cos(gy * 0.008 - localT * 1.4);
                const r = (1.1 + (wave + 1) * 0.75) * scale;
                ctx.beginPath();
                ctx.arc(gx, gy + wave * 6 * scale, r, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();

        // Top Persistent Capsule HUD
        ctx.save();
        const capW = Math.min(contentW, 440 * scale);
        const capX = (W - capW) / 2;
        const capY = 58 * scale;
        ctx.fillStyle = 'rgba(24, 24, 37, 0.90)';
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
        ctx.lineWidth = 1.6 * scale;
        drawRoundRect(ctx, capX, capY, capW, 44 * scale, 22 * scale);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#A855F7';
        ctx.beginPath();
        ctx.arc(capX + 24 * scale, capY + 22 * scale, 5 * scale, 0, Math.PI * 2);
        ctx.fill();

        ctx.textAlign = 'left';
        setCanvasFont(ctx, 800, 17.5 * scale, 0.01);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText((badgeText || _rsTexts.brandTop || 'EXPLAINER').slice(0, 24), capX + 38 * scale, capY + 28 * scale);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#C4B5FD';
        ctx.fillText(sceneNumLabel, capX + capW - 18 * scale, capY + 28 * scale);
        ctx.restore();

        // Crisp White Line-Art Framed Stage (unless Shotcraft replaces center)
        const skipCenter = scene.shotRecipe === 'ranking_board' || scene.shotRecipe === 'comment_dm_cta';
        if (!skipCenter) {
            const fX = padX, fY = 142 * scale, fW = contentW, fH = 540 * scale;
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.lineWidth = 2.2 * scale;
            drawRoundRect(ctx, fX, fY, fW, fH, 20 * scale);
            ctx.stroke();

            // Corner blueprint ticks
            ctx.strokeStyle = '#A855F7';
            ctx.lineWidth = 3.5 * scale;
            const tk = 22 * scale;
            [[fX, fY, 1, 1], [fX + fW, fY, -1, 1], [fX, fY + fH, 1, -1], [fX + fW, fY + fH, -1, -1]].forEach(([cx, cy, dx, dy]) => {
                ctx.beginPath();
                ctx.moveTo(cx, cy + dy * tk);
                ctx.lineTo(cx, cy);
                ctx.lineTo(cx + dx * tk, cy);
                ctx.stroke();
            });

            ctx.save();
            drawRoundRect(ctx, fX + 10 * scale, fY + 10 * scale, fW - 20 * scale, fH - 20 * scale, 14 * scale);
            ctx.clip();
            if (photoObj && photoObj.img) {
                if (_rsPhotoFit === 'wide_pan') {
                    drawWidePanPhoto(ctx, photoObj.img, fX + 10 * scale, fY + 10 * scale, fW - 20 * scale, fH - 20 * scale, progress, idx, dur);
                } else {
                    drawCoverPhoto(ctx, photoObj.img, fX + 10 * scale, fY + 10 * scale, fW - 20 * scale, fH - 20 * scale, kbZoom, kbPanX, kbPanY);
                }
            } else {
                // White line-art architectural schematic fallback
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
                ctx.lineWidth = 1.6 * scale;
                for (let li = 1; li <= 4; li++) {
                    ctx.strokeRect(fX + (40 + li * 26) * scale, fY + (60 + li * 22) * scale, fW - (80 + li * 52) * scale, fH - (120 + li * 44) * scale);
                }
            }
            ctx.restore();
            ctx.restore();
        }

        drawShotcraftOverlay(ctx, W, H, scale, opts);

        // Ultra-Bold White-on-Black Explainer Headline + Violet Accent
        let headFontSz = 45 * scale;
        setCanvasFont(ctx, 900, headFontSz, -0.03);
        const headLines = wrapCanvasLines(ctx, scene.headline || '', contentW, 2);
        let hy = 782 * scale;
        headLines.forEach((line, li) => {
            drawMotionHeadlineLine(ctx, line, W / 2, hy, headFontSz, scale, {
                align: 'center',
                baseColor: '#FFFFFF',
                accentColor: '#C084FC',
                markerColor: 'rgba(168, 85, 247, 0.36)',
                localT,
                lineIdx: li,
                totalLines: headLines.length
            });
            hy += headFontSz * 1.28;
        });

        const showReplaceSub = Boolean(activeCue && _rsSrtDisplayMode === 'replace_sub');
        const subSrc = showReplaceSub ? activeCue.text : (scene.subtext || '');
        if (subSrc && scene.shotRecipe !== 'ranking_board') {
            ctx.save();
            ctx.globalAlpha = subEase;
            ctx.textAlign = 'center';
            setCanvasFont(ctx, 600, 23 * scale, -0.015);
            ctx.fillStyle = '#E2E8F0';
            const sLines = wrapCanvasLines(ctx, subSrc, contentW - 30 * scale, 2);
            let sy = hy + 18 * scale;
            sLines.forEach(sl => { ctx.fillText(sl, W / 2, sy); sy += 34 * scale; });
            ctx.restore();
        }

        if (activeCue && _rsSrtDisplayMode === 'overlay') {
            drawVrewSubtitleBar(ctx, W, scale, activeCue.text, 718 * scale, false);
        }

        // Bottom Chapter Progress Bar (Anything2Explainer signature!)
        const chY = 1138 * scale;
        const totalScenes = Math.max(1, _rsScenes.length);
        const segGap = 6 * scale;
        const segW = (contentW - segGap * (totalScenes - 1)) / totalScenes;
        ctx.save();
        for (let si = 0; si < totalScenes; si++) {
            const sx = padX + si * (segW + segGap);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
            drawRoundRect(ctx, sx, chY, segW, 7 * scale, 3.5 * scale);
            ctx.fill();
            const fillRatio = si < idx ? 1 : (si === idx ? progress : 0);
            if (fillRatio > 0) {
                ctx.fillStyle = '#A855F7';
                drawRoundRect(ctx, sx, chY, Math.max(6 * scale, segW * fillRatio), 7 * scale, 3.5 * scale);
                ctx.fill();
            }
        }
        const footL = String(_rsTexts.footerLeft || '').trim();
        const footR = String(_rsTexts.footerRight || '').trim();
        if (footL) {
            ctx.textAlign = 'left';
            setCanvasFont(ctx, 600, 15.5 * scale, -0.01);
            ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
            ctx.fillText(footL, padX, 1184 * scale);
        }
        if (footR) {
            ctx.textAlign = 'right';
            setCanvasFont(ctx, 800, 16 * scale, -0.01);
            ctx.fillStyle = '#C084FC';
            ctx.fillText(footR, W - padX, 1184 * scale);
        }
        ctx.restore();

        drawReactionMascot(ctx, W, H, scale, _rsMascot, idx, localT);
        drawSegmentedProgressBar(ctx, W, scale, idx, progress, _rsScenes.length, false);
    }

    function renderLightFrameTheme(ctx, W, H, scale, opts) {
        const {
            themeId, scene, idx, localT, dur, prevDur, progress, easeOut, subEase,
            photoObj, prevPhotoObj, kbZoom, kbPanX, kbPanY, crossAlpha,
            badgeText, sceneNumLabel, padX, contentW, parsedChips, activeCue
        } = opts;

        const isIvory = themeId === 'warm_ivory';
        const isClean = themeId === 'clean_frame';
        const isAli = themeId === 'ali_paper';

        const pal = isAli ? {
            bg: '#F7F4EC',
            dotGrid: true,
            headerBrand: '#1C1917',
            headerNum: '#78716C',
            frameBorder: 'rgba(28, 25, 23, 0.14)',
            frameShadow: 'rgba(28, 25, 23, 0.13)',
            tagBg: '#EFEAE0',
            tagText: '#78716C',
            tagDot: '#C89B3C',
            headline: '#1C1917',
            accent: '#C89B3C',
            marker: 'rgba(253, 230, 138, 0.88)',
            divBase: '#E5DFD0',
            divAccent: '#C89B3C',
            chipBg: '#FFFFFF',
            chipBorder: '#E5DFD0',
            chipKey: '#A16207',
            chipVal: '#1C1917',
            subText: '#44403C',
            footLine: '#E5DFD0',
            footLeft: '#78716C',
            footRight: '#1C1917',
            frameH: 742
        } : isIvory ? {
            bg: '#F6F2EA',
            headerBrand: '#3B2F1E',
            headerNum: '#8C7A62',
            frameBorder: 'rgba(184, 145, 70, 0.55)',
            frameShadow: 'rgba(60, 44, 20, 0.14)',
            tagBg: '#ECE3D2',
            tagText: '#7A5B1F',
            headline: '#1C1917',
            accent: '#B89146',
            marker: 'rgba(253, 230, 138, 0.78)',
            divBase: '#E5DCCB',
            divAccent: '#B89146',
            chipBg: '#FFFDF9',
            chipBorder: '#DED3BE',
            chipKey: '#8C6825',
            chipVal: '#1C1917',
            subText: '#44403C',
            footLine: '#DED3BE',
            footLeft: '#6B5E4C',
            footRight: '#7A5B1F',
            frameH: 748
        } : isClean ? {
            bg: '#FFFFFF',
            headerBrand: '#0F172A',
            headerNum: '#94A3B8',
            frameBorder: 'rgba(15, 23, 42, 0.08)',
            frameShadow: 'rgba(15, 23, 42, 0.11)',
            tagBg: 'transparent',
            tagText: '#003891',
            headline: '#0F172A',
            accent: '#003891',
            marker: 'rgba(191, 219, 254, 0.72)',
            divBase: '#E2E8F0',
            divAccent: '#0F172A',
            chipBg: '#F8FAFC',
            chipBorder: '#E2E8F0',
            chipKey: '#003891',
            chipVal: '#0F172A',
            subText: '#334155',
            footLine: '#E2E8F0',
            footLeft: '#64748B',
            footRight: '#0F172A',
            frameH: 774
        } : {
            bg: '#F8FAFC',
            headerBrand: '#0B2545',
            headerNum: '#64748B',
            frameBorder: null,
            frameShadow: 'rgba(11, 37, 69, 0.16)',
            tagBg: 'rgba(0, 56, 145, 0.09)',
            tagText: '#003891',
            headline: '#0B2545',
            accent: '#003891',
            marker: 'rgba(253, 230, 138, 0.72)',
            divBase: '#E2E8F0',
            divAccent: '#C89B3C',
            chipBg: '#FFFFFF',
            chipBorder: '#CBD5E1',
            chipKey: '#003891',
            chipVal: '#0F172A',
            subText: '#334155',
            footLine: '#CBD5E1',
            footLeft: '#475569',
            footRight: '#003891',
            frameH: 754
        };

        ctx.fillStyle = pal.bg;
        ctx.fillRect(0, 0, W, H);

        // Ali Abdaal Warm Paper stationery dot-grid texture
        if (pal.dotGrid) {
            ctx.save();
            ctx.fillStyle = 'rgba(28, 25, 23, 0.08)';
            const step = 30 * scale;
            for (let gx = step; gx < W; gx += step) {
                for (let gy = step; gy < H; gy += step) {
                    ctx.beginPath();
                    ctx.arc(gx, gy, 1.0 * scale, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            ctx.restore();
        }

        // Top editorial header (editable via _rsTexts.brandTop)
        ctx.save();
        const brandTop = String(_rsTexts.brandTop || '').trim();
        if (brandTop) {
            ctx.textAlign = 'left';
            setCanvasFont(ctx, 800, 17 * scale, isIvory ? 0.08 : -0.02);
            ctx.fillStyle = pal.headerBrand;
            ctx.fillText(brandTop, 34 * scale, 68 * scale);
        }

        ctx.textAlign = 'right';
        setCanvasFont(ctx, 600, 16 * scale, 0.04);
        ctx.fillStyle = pal.headerNum;
        ctx.fillText(sceneNumLabel, W - 34 * scale, 68 * scale);
        ctx.restore();

        // Rounded architectural photo frame (adapts cleanly to horizontal photos without nested box!)
        const fX = (isClean ? 28 : 32) * scale;
        const baseFY = 86 * scale;
        const fW = W - fX * 2;
        const maxFH = pal.frameH * scale;
        const isHorizSmart = Boolean(photoObj && photoObj.img && shouldUseSmartHorizontalFrame(photoObj.img, fW, maxFH));
        const fH = isHorizSmart
            ? Math.min(maxFH, Math.max(460 * scale, (fW / (photoObj.img.width / photoObj.img.height)) * 1.24))
            : maxFH;
        const fY = isHorizSmart ? (baseFY + (maxFH - fH) * 0.46) : baseFY;
        const fRad = (isClean ? 20 : 24) * scale;

        ctx.save();
        ctx.shadowColor = pal.frameShadow;
        ctx.shadowBlur = 30 * scale;
        ctx.shadowOffsetY = 10 * scale;
        ctx.fillStyle = '#0B2545';
        drawRoundRect(ctx, fX, fY, fW, fH, fRad);
        ctx.fill();
        ctx.restore();

        ctx.save();
        drawRoundRect(ctx, fX, fY, fW, fH, fRad);
        ctx.clip();
        if (photoObj && photoObj.img) {
            if (_rsPhotoFit === 'wide_pan') {
                drawWidePanPhoto(ctx, photoObj.img, fX, fY, fW, fH, progress, idx, dur);
                if (crossAlpha > 0.01 && prevPhotoObj && prevPhotoObj.img) {
                    ctx.globalAlpha = crossAlpha;
                    drawWidePanPhoto(ctx, prevPhotoObj.img, fX, fY, fW, fH, 1.0, Math.max(0, idx - 1), prevDur);
                    ctx.globalAlpha = 1;
                }
            } else {
                const z = isHorizSmart ? (1.0 + Math.max(0, kbZoom - 1.0) * 0.55) : kbZoom;
                drawCoverPhoto(ctx, photoObj.img, fX, fY, fW, fH, z, kbPanX * (isHorizSmart ? 0.55 : 1), kbPanY * (isHorizSmart ? 0.5 : 1));
                if (crossAlpha > 0.01 && prevPhotoObj && prevPhotoObj.img) {
                    ctx.globalAlpha = crossAlpha;
                    drawCoverPhoto(ctx, prevPhotoObj.img, fX, fY, fW, fH, 1.04, 0, 0);
                    ctx.globalAlpha = 1;
                }
            }
        } else {
            const ng = ctx.createLinearGradient(fX, fY, fX + fW, fY + fH);
            ng.addColorStop(0, '#0B2545');
            ng.addColorStop(1, '#003891');
            ctx.fillStyle = ng;
            ctx.fillRect(fX, fY, fW, fH);
        }
        const fScrim = ctx.createLinearGradient(0, fY + fH - 100 * scale, 0, fY + fH);
        fScrim.addColorStop(0, 'rgba(6, 14, 28, 0)');
        fScrim.addColorStop(1, 'rgba(6, 14, 28, 0.28)');
        ctx.fillStyle = fScrim;
        ctx.fillRect(fX, fY + fH - 100 * scale, fW, 100 * scale);
        ctx.restore();

        if (pal.frameBorder) {
            ctx.save();
            ctx.strokeStyle = pal.frameBorder;
            ctx.lineWidth = (isIvory ? 2 : 1.2) * scale;
            drawRoundRect(ctx, fX, fY, fW, fH, fRad);
            ctx.stroke();
            ctx.restore();
        }

        if (scene.aiStaged) {
            drawAiStagingBadge(ctx, fX + fW - 14 * scale, fY + 14 * scale, scale, scene.aiStageLabel);
        }

        // If Vrew SRT overlay is active, place sleek subtitle cleanly inside bottom of photo frame
        if (activeCue && _rsSrtDisplayMode === 'overlay') {
            drawVrewSubtitleBar(ctx, W, scale, activeCue.text, fY + fH - 54 * scale, false);
        }

        // Lower editorial typography block (anchored cleanly so text never jumps between scenes)
        ctx.save();
        const slideY = (1 - easeOut) * 18 * scale;
        ctx.globalAlpha = easeOut;

        let ty = (baseFY + maxFH + 44 * scale) + slideY;
        if (badgeText) {
            setCanvasFont(ctx, 800, 17.5 * scale, -0.015);
            if (isClean) {
                ctx.fillStyle = '#003891';
                ctx.beginPath();
                ctx.arc(padX + 5 * scale, ty - 7 * scale, 4.5 * scale, 0, Math.PI * 2);
                ctx.fill();
                ctx.textAlign = 'left';
                ctx.fillStyle = pal.tagText;
                ctx.fillText(badgeText, padX + 18 * scale, ty - 1 * scale);
            } else if (isAli) {
                const tagW = Math.min(contentW, ctx.measureText(badgeText).width + 48 * scale);
                ctx.fillStyle = pal.tagBg;
                ctx.strokeStyle = pal.divBase;
                ctx.lineWidth = 1.2 * scale;
                drawRoundRect(ctx, padX, ty - 25 * scale, tagW, 36 * scale, 18 * scale);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = pal.tagDot;
                ctx.beginPath();
                ctx.arc(padX + 18 * scale, ty - 7 * scale, 4 * scale, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = pal.tagText;
                ctx.textAlign = 'left';
                ctx.fillText(badgeText, padX + 30 * scale, ty - 1 * scale);
            } else {
                const tagW = Math.min(contentW, ctx.measureText(badgeText).width + 34 * scale);
                ctx.fillStyle = pal.tagBg;
                drawRoundRect(ctx, padX, ty - 25 * scale, tagW, 36 * scale, 18 * scale);
                ctx.fill();
                ctx.fillStyle = pal.tagText;
                ctx.textAlign = 'left';
                ctx.fillText(badgeText, padX + 17 * scale, ty - 1 * scale);
            }
        } else {
            ty -= 28 * scale;
        }

        // Headline (supports editorial_reveal, kinetic_word, and Ali Abdaal marker_sweep!)
        let hSize = (isClean ? 40 : 42) * scale;
        setCanvasFont(ctx, 800, hSize, -0.032);
        let headLines = wrapCanvasLines(ctx, scene.headline || '', contentW, 3);
        if (headLines.length >= 3) {
            hSize = 35 * scale;
            setCanvasFont(ctx, 800, hSize, -0.03);
            headLines = wrapCanvasLines(ctx, scene.headline || '', contentW, 3);
        }
        const hStep = hSize * 1.24;
        let hy = ty + 48 * scale;
        headLines.forEach((line, li) => {
            const lEase = easeOutQuart((localT - li * 0.07) / 0.44);
            ctx.save();
            ctx.globalAlpha = lEase;
            drawMotionHeadlineLine(ctx, line, padX, hy + (1 - lEase) * 14 * scale, hSize, scale, {
                align: 'left',
                baseColor: pal.headline,
                accentColor: pal.accent,
                markerColor: pal.marker,
                markerTextColor: pal.headline,
                localT,
                lineIdx: li,
                totalLines: headLines.length,
                motionStyle: _rsMotionStyle
            });
            ctx.restore();
            hy += hStep;
        });

        // Hairline divider
        const divY = Math.min(1108 * scale, hy + 4 * scale);
        ctx.fillStyle = pal.divBase;
        ctx.fillRect(padX, divY, contentW, 1.5 * scale);
        ctx.fillStyle = pal.divAccent;
        ctx.fillRect(padX, divY, 56 * scale * easeOut, 2.5 * scale);

        // Spec chips / Subtext / Vrew Replace Mode
        ctx.save();
        ctx.globalAlpha = subEase;
        ctx.textAlign = 'left';
        if (activeCue && _rsSrtDisplayMode === 'replace_sub') {
            setCanvasFont(ctx, 700, 22 * scale, -0.02);
            ctx.fillStyle = pal.headline;
            const cLines = wrapCanvasLines(ctx, activeCue.text, contentW, 2);
            let sy = divY + 38 * scale;
            cLines.forEach(line => { ctx.fillText(line, padX, sy); sy += 31 * scale; });
        } else if (parsedChips) {
            const chipFont = 19.5 * scale;
            const lay = measureChipsLayout(ctx, parsedChips, contentW, scale, chipFont);
            drawChipsLayout(ctx, lay, padX, divY + 18 * scale, scale, chipFont, {
                chipBg: pal.chipBg,
                chipBorder: pal.chipBorder,
                chipKey: pal.chipKey,
                chipVal: pal.chipVal
            });
        } else if (String(scene.subtext || '').trim()) {
            setCanvasFont(ctx, 600, 21.5 * scale, -0.02);
            ctx.fillStyle = pal.subText;
            const subLines = wrapCanvasLines(ctx, scene.subtext || '', contentW, 3);
            let sy = divY + 38 * scale;
            subLines.forEach(line => {
                ctx.fillText(line, padX, sy);
                sy += 31 * scale;
            });
        }
        ctx.restore();

        // Editable Footer
        const footL = String(_rsTexts.footerLeft || '').trim();
        const footR = String(_rsTexts.footerRight || '').trim();
        if (footL || footR) {
            ctx.fillStyle = pal.footLine;
            ctx.fillRect(padX, 1196 * scale, contentW, 1 * scale);
            if (footL) {
                ctx.textAlign = 'left';
                setCanvasFont(ctx, 600, 15.5 * scale, -0.015);
                ctx.fillStyle = pal.footLeft;
                ctx.fillText(footL, padX, 1228 * scale);
            }
            if (footR) {
                ctx.textAlign = 'right';
                setCanvasFont(ctx, 800, 16 * scale, -0.01);
                ctx.fillStyle = pal.footRight;
                ctx.fillText(footR, W - padX, 1228 * scale);
            }
        }
        ctx.restore();

        drawShotcraftOverlay(ctx, W, H, scale, opts);
        drawReactionMascot(ctx, W, H, scale, _rsMascot, idx, localT);
        drawSegmentedProgressBar(ctx, W, scale, idx, progress, _rsScenes.length, true);
    }

    function syncPreviewTimeUi(t, totalDur, idx, qCfg) {
        const timeLabel = document.getElementById('rs-time-label');
        if (timeLabel) {
            timeLabel.textContent = `${t.toFixed(1)}초 / ${totalDur.toFixed(1)}초 (씬 ${idx + 1}/${_rsScenes.length}) · ${qCfg.short}`;
        }
        const scrub = document.getElementById('rs-scrubber');
        if (scrub && totalDur > 0 && document.activeElement !== scrub) {
            const maxVal = Number(scrub.max) || 1000;
            scrub.value = String(Math.max(0, Math.min(maxVal, Math.round((t / totalDur) * maxVal))));
        }
    }

    function renderPreviewFrame(globalTimeSec) {
        const canvas = document.getElementById('rs-canvas');
        if (!canvas || _rsScenes.length === 0) return;
        const qCfg = RS_QUALITIES[_rsQuality] || RS_QUALITIES.fhd;
        const W = qCfg.w;
        const H = qCfg.h;
        if (canvas.width !== W || canvas.height !== H) {
            canvas.width = W;
            canvas.height = H;
        }
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const scale = W / 720;
        const totalDur = getTotalDuration();
        const t = Math.min(Math.max(0, globalTimeSec), totalDur);
        const info = getSceneAtTime(t);
        if (!info) return;

        const { scene, idx, localT, dur } = info;
        const progress = Math.min(1, localT / Math.max(0.1, dur));
        const easeOut = easeOutQuart(localT / 0.52);
        const subEase = easeOutCubic((localT - 0.14) / 0.45);
        const activeCue = getActiveSrtCue(t);

        // Reset canvas state cleanly each frame
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

        if (scene.type === 'legal') {
            drawLegalSlide(ctx, W, H, scale, scene, easeOut);
            drawSegmentedProgressBar(ctx, W, scale, idx, progress, _rsScenes.length, false);
            syncPreviewTimeUi(t, totalDur, idx, qCfg);
            return;
        }

        const photoObj = _rsPhotos.length > 0
            ? _rsPhotos[(scene.photoIdx >= 0 ? scene.photoIdx : idx) % _rsPhotos.length]
            : null;
        const prevScene = idx > 0 ? _rsScenes[idx - 1] : null;
        const prevDur = prevScene ? (Number(prevScene.duration) || 3.5) : dur;
        const prevPhotoObj = (prevScene && prevScene.type !== 'legal' && _rsPhotos.length > 0)
            ? _rsPhotos[(prevScene.photoIdx >= 0 ? prevScene.photoIdx : idx - 1) % _rsPhotos.length]
            : null;

        // Smooth alternating Ken Burns motion
        const kbEase = 0.5 - 0.5 * Math.cos(Math.PI * progress);
        const kbZoom = (idx % 2 === 0) ? (1.02 + kbEase * 0.085) : (1.10 - kbEase * 0.075);
        const kbPanX = (idx % 2 === 0 ? 1 : -1) * (kbEase - 0.5) * 24 * scale;
        const kbPanY = ((idx % 3 === 1) ? -1 : 1) * (kbEase - 0.5) * 14 * scale;
        const crossAlpha = (idx > 0 && localT < 0.28) ? (1 - easeOutCubic(localT / 0.28)) : 0;

        // 100% Editable Badge & Eyebrow (empty string cleanly hides element!)
        const badgeText = String(scene.badge == null ? '' : scene.badge).trim();
        const eyebrowText = String(scene.eyebrow != null && String(scene.eyebrow).trim() !== '' ? scene.eyebrow : (_rsTexts.eyebrowSub || '')).trim();
        const sceneNumLabel = `${String(idx + 1).padStart(2, '0')} / ${String(_rsScenes.length).padStart(2, '0')}`;
        const padX = 46 * scale;
        const contentW = W - padX * 2;
        const parsedChips = parseSpecChips(scene.subtext);

        const themeCommonOpts = {
            themeId: _rsTheme, scene, idx, localT, dur, prevDur, progress, easeOut, subEase,
            photoObj, prevPhotoObj, kbZoom, kbPanX, kbPanY, crossAlpha,
            badgeText, sceneNumLabel, padX, contentW, parsedChips, activeCue
        };

        // =====================================================================
        // TOP-10 SKILL SPECIAL THEMES (cream_ranking / black_explainer)
        // =====================================================================
        if (_rsTheme === 'cream_ranking') {
            renderCreamRankingTheme(ctx, W, H, scale, themeCommonOpts);
            syncPreviewTimeUi(t, totalDur, idx, qCfg);
            return;
        }
        if (_rsTheme === 'black_explainer') {
            renderBlackExplainerTheme(ctx, W, H, scale, themeCommonOpts);
            syncPreviewTimeUi(t, totalDur, idx, qCfg);
            return;
        }

        // =====================================================================
        // LIGHT ARCHITECTURAL FRAME THEMES (minimal_white / warm_ivory / clean_frame / ali_paper)
        // =====================================================================
        if (_rsTheme === 'minimal_white' || _rsTheme === 'warm_ivory' || _rsTheme === 'clean_frame' || _rsTheme === 'ali_paper') {
            renderLightFrameTheme(ctx, W, H, scale, themeCommonOpts);
            syncPreviewTimeUi(t, totalDur, idx, qCfg);
            return;
        }

        // =====================================================================
        // FULL-BLEED CINEMA PHOTO BACKDROP
        // (editorial / doac_noir / arthur_editorial / glass_card / bold_shorts / midnight_gold / cinema_lower)
        // =====================================================================
        const isDoac = _rsTheme === 'doac_noir';
        const isArthur = _rsTheme === 'arthur_editorial';
        const darkExtra = RS_DARK_ACCENT_MAP[_rsTheme] || null;
        const smartHoriz = Boolean(photoObj && photoObj.img && shouldUseSmartHorizontalFrame(photoObj.img, W, H));
        const photoShowcaseOpts = {
            padX: (_rsTheme === 'midnight_gold' || isDoac) ? 34 : 26,
            maxH: 520,
            minH: 370,
            centerY: 424 * scale,
            radius: isArthur ? 16 : 20,
            borderColor: darkExtra ? darkExtra.border
                : ((_rsTheme === 'midnight_gold' || isDoac) ? 'rgba(232, 197, 116, 0.44)'
                    : (isArthur ? 'rgba(96, 165, 250, 0.34)' : 'rgba(255, 255, 255, 0.24)'))
        };

        if (photoObj && photoObj.img) {
            if (_rsPhotoFit === 'wide_pan') {
                drawWidePanPhoto(ctx, photoObj.img, 0, 0, W, H, progress, idx, dur);
                if (crossAlpha > 0.01 && prevPhotoObj && prevPhotoObj.img) {
                    ctx.save();
                    ctx.globalAlpha = crossAlpha;
                    drawWidePanPhoto(ctx, prevPhotoObj.img, 0, 0, W, H, 1.0, Math.max(0, idx - 1), prevDur);
                    ctx.restore();
                }
            } else if (smartHoriz) {
                // First render silky GPU-smooth ambient bokeh backdrop full-bleed
                const blurCanvas = getBlurredBackdropCanvas(photoObj);
                if (blurCanvas) {
                    ctx.drawImage(blurCanvas, -10 * scale, -10 * scale, W + 20 * scale, H + 20 * scale);
                } else {
                    drawCoverPhoto(ctx, photoObj.img, 0, 0, W, H, 1.12, 0, 0);
                }
            } else {
                drawCoverPhoto(ctx, photoObj.img, 0, 0, W, H, kbZoom, kbPanX, kbPanY);
                if (crossAlpha > 0.01 && prevPhotoObj && prevPhotoObj.img) {
                    ctx.save();
                    ctx.globalAlpha = crossAlpha;
                    drawCoverPhoto(ctx, prevPhotoObj.img, 0, 0, W, H, 1.06, 0, 0);
                    ctx.restore();
                }
            }
        } else {
            const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
            if (darkExtra) {
                bg.addColorStop(0, darkExtra.bg0);
                bg.addColorStop(0.55, darkExtra.bg1);
                bg.addColorStop(1, darkExtra.bg2);
            } else if (isDoac) {
                bg.addColorStop(0, '#14151B');
                bg.addColorStop(0.55, '#0A0B0E');
                bg.addColorStop(1, '#050608');
            } else if (isArthur) {
                bg.addColorStop(0, '#111E36');
                bg.addColorStop(0.55, '#0A1324');
                bg.addColorStop(1, '#060B16');
            } else {
                bg.addColorStop(0, '#0C254A');
                bg.addColorStop(0.55, '#071730');
                bg.addColorStop(1, '#040C1A');
            }
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, W, H);
        }

        // Top vignette
        const scrimRgb = darkExtra ? darkExtra.scrim : (isDoac ? '7, 8, 11' : (isArthur ? '9, 15, 28' : '5, 11, 22'));
        const topGrad = ctx.createLinearGradient(0, 0, 0, 230 * scale);
        topGrad.addColorStop(0, _rsTheme === 'cinema_lower' ? `rgba(${scrimRgb}, 0.48)` : `rgba(${scrimRgb}, 0.68)`);
        topGrad.addColorStop(0.6, `rgba(${scrimRgb}, 0.22)`);
        topGrad.addColorStop(1, `rgba(${scrimRgb}, 0)`);
        ctx.fillStyle = topGrad;
        ctx.fillRect(0, 0, W, 230 * scale);

        // Bottom scrim
        const scrimTop = (_rsTheme === 'bold_shorts' || isDoac) ? H * 0.36
            : (_rsTheme === 'cinema_lower' ? H * 0.58 : H * 0.44);
        const botGrad = ctx.createLinearGradient(0, scrimTop, 0, H);
        botGrad.addColorStop(0, `rgba(${scrimRgb}, 0)`);
        botGrad.addColorStop(0.35, _rsTheme === 'glass_card' ? `rgba(${scrimRgb}, 0.30)`
            : (_rsTheme === 'cinema_lower' ? `rgba(${scrimRgb}, 0.42)` : `rgba(${scrimRgb}, 0.62)`));
        botGrad.addColorStop(0.72, `rgba(${scrimRgb}, 0.92)`);
        botGrad.addColorStop(1, `rgba(${scrimRgb}, 0.98)`);
        ctx.fillStyle = botGrad;
        ctx.fillRect(0, scrimTop, W, H - scrimTop);

        // If horizontal photo in Smart Sharpness mode, draw crisp un-dimmed showcase card cleanly ABOVE scrim!
        if (smartHoriz && photoObj && photoObj.img) {
            const img = photoObj.img;
            const imgAspect = img.width / img.height;
            const pX = photoShowcaseOpts.padX * scale;
            const cW = W - pX * 2;
            const cH = Math.min(photoShowcaseOpts.maxH * scale, Math.max(photoShowcaseOpts.minH * scale, (cW / imgAspect) * 1.12));
            const cY = photoShowcaseOpts.centerY - cH / 2;
            const rad = photoShowcaseOpts.radius * scale;
            const softZoom = 1.0 + Math.max(0, kbZoom - 1.0) * 0.55;

            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
            ctx.shadowBlur = 34 * scale;
            ctx.shadowOffsetY = 12 * scale;
            ctx.fillStyle = darkExtra ? darkExtra.bg2 : (isDoac ? '#08090C' : '#060E1C');
            drawRoundRect(ctx, pX, cY, cW, cH, rad);
            ctx.fill();
            ctx.restore();

            ctx.save();
            drawRoundRect(ctx, pX, cY, cW, cH, rad);
            ctx.clip();
            drawCoverPhoto(ctx, img, pX, cY, cW, cH, softZoom, kbPanX * 0.55, kbPanY * 0.45);
            if (crossAlpha > 0.01 && prevPhotoObj && prevPhotoObj.img) {
                ctx.globalAlpha = crossAlpha;
                drawCoverPhoto(ctx, prevPhotoObj.img, pX, cY, cW, cH, 1.04, 0, 0);
                ctx.globalAlpha = 1;
            }
            ctx.restore();

            ctx.save();
            ctx.strokeStyle = photoShowcaseOpts.borderColor;
            ctx.lineWidth = 1.4 * scale;
            drawRoundRect(ctx, pX, cY, cW, cH, rad);
            ctx.stroke();
            ctx.restore();
        }

        // THEME: MIDNIGHT GOLD refined hairline inset luxury border
        if (_rsTheme === 'midnight_gold') {
            ctx.save();
            ctx.strokeStyle = 'rgba(232, 197, 116, 0.42)';
            ctx.lineWidth = 1.4 * scale;
            drawRoundRect(ctx, 22 * scale, 46 * scale, W - 44 * scale, H - 72 * scale, 18 * scale);
            ctx.stroke();
            ctx.restore();
        }

        // Top Minimal Masthead Bar (Frosted glass pill left + Scene index right)
        ctx.save();
        ctx.globalAlpha = easeOut;
        const topY = (_rsTheme === 'midnight_gold' ? 64 : 56) * scale + (1 - easeOut) * 10 * scale;

        if (badgeText) {
            setCanvasFont(ctx, 700, 18.5 * scale, -0.018);
            const capTextW = ctx.measureText(badgeText).width;
            const capW = Math.min(520 * scale, capTextW + 52 * scale);
            const capH = 42 * scale;

            if (darkExtra) {
                ctx.fillStyle = darkExtra.pillBg;
                ctx.strokeStyle = darkExtra.border;
            } else if (_rsTheme === 'glass_card') {
                ctx.fillStyle = 'rgba(0, 56, 145, 0.88)';
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
            } else if (_rsTheme === 'midnight_gold' || isDoac) {
                ctx.fillStyle = 'rgba(10, 11, 15, 0.78)';
                ctx.strokeStyle = 'rgba(232, 197, 116, 0.46)';
            } else if (isArthur) {
                ctx.fillStyle = 'rgba(11, 18, 34, 0.76)';
                ctx.strokeStyle = 'rgba(96, 165, 250, 0.42)';
            } else {
                ctx.fillStyle = 'rgba(8, 17, 34, 0.58)';
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
            }
            ctx.lineWidth = 1.2 * scale;
            drawRoundRect(ctx, padX, topY, capW, capH, 21 * scale);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = darkExtra ? darkExtra.accent : ((_rsTheme === 'cinema_lower' || isArthur) ? '#60A5FA' : '#E8C574');
            ctx.beginPath();
            ctx.arc(padX + 20 * scale, topY + capH / 2, 4.2 * scale, 0, Math.PI * 2);
            ctx.fill();

            ctx.textAlign = 'left';
            ctx.fillStyle = isDoac ? '#F5F0E6' : '#FFFFFF';
            ctx.fillText(badgeText, padX + 34 * scale, topY + 27.5 * scale);
        }

        ctx.textAlign = 'right';
        setCanvasFont(ctx, 600, 17 * scale, 0.05);
        ctx.fillStyle = isDoac ? 'rgba(245, 240, 230, 0.72)' : 'rgba(255, 255, 255, 0.78)';
        ctx.fillText(sceneNumLabel, W - padX, topY + 27 * scale);
        ctx.restore();

        if (scene.aiStaged) {
            drawAiStagingBadge(ctx, W - padX, topY + 52 * scale, scale, scene.aiStageLabel);
        }

        // Pre-measure bottom headline & subtext dynamically
        const innerPadX = _rsTheme === 'glass_card' ? 74 * scale
            : ((_rsTheme === 'cinema_lower' || isArthur) ? padX + 24 * scale : padX);
        const innerMaxW = W - innerPadX * 2 + ((_rsTheme === 'cinema_lower' || isArthur) ? 24 * scale : 0);
        let headFontSz = (_rsTheme === 'bold_shorts' ? 50
            : (_rsTheme === 'glass_card' ? 42
            : (_rsTheme === 'cinema_lower' || isArthur ? 43
            : (_rsTheme === 'midnight_gold' || isDoac ? 46 : 47)))) * scale;
        const headWeight = _rsTheme === 'bold_shorts' ? 900 : 800;
        setCanvasFont(ctx, headWeight, headFontSz, -0.035);
        let headLines = wrapCanvasLines(ctx, scene.headline || '', innerMaxW, 3);
        if (headLines.length >= 3) {
            headFontSz *= 0.86;
            setCanvasFont(ctx, headWeight, headFontSz, -0.032);
            headLines = wrapCanvasLines(ctx, scene.headline || '', innerMaxW, 3);
        }
        const headStep = headFontSz * 1.24;
        const headBlockH = headLines.length * headStep;

        const showReplaceSub = Boolean(activeCue && _rsSrtDisplayMode === 'replace_sub');
        const chipFontSz = 20.5 * scale;
        const chipLayout = (!showReplaceSub && parsedChips) ? measureChipsLayout(ctx, parsedChips, innerMaxW, scale, chipFontSz) : null;
        let subLines = [];
        let subBlockH = 0;
        if (showReplaceSub) {
            setCanvasFont(ctx, 700, 24 * scale, -0.02);
            subLines = wrapCanvasLines(ctx, activeCue.text, innerMaxW - 18 * scale, 2);
            subBlockH = subLines.length * (34 * scale);
        } else if (chipLayout) {
            subBlockH = chipLayout.totalH;
        } else if (String(scene.subtext || '').trim()) {
            setCanvasFont(ctx, 500, 23 * scale, -0.02);
            subLines = wrapCanvasLines(ctx, scene.subtext || '', innerMaxW - 18 * scale, 3);
            subBlockH = subLines.length * (34 * scale);
        }

        const footerDivY = (_rsTheme === 'midnight_gold' ? 1178 : 1192) * scale;
        const bottomGap = _rsTheme === 'glass_card' ? 32 * scale : 36 * scale;
        const eyebrowH = eyebrowText ? 26 * scale : 0;
        const gapEyeToHead = eyebrowText ? 16 * scale : 0;
        const gapHeadToSub = 22 * scale;
        const totalContentH = eyebrowH + gapEyeToHead + headBlockH + (subBlockH > 0 ? gapHeadToSub + subBlockH : 0);
        const ySlide = (1 - easeOut) * 26 * scale;

        let contentTopAnchorY = footerDivY - bottomGap - totalContentH;

        // =====================================================================
        // THEME: DOAC NOIR (The Diary Of A CEO: Matte Obsidian + Cream + Gold Focus)
        // =====================================================================
        if (isDoac) {
            const blockTopY = footerDivY - bottomGap - totalContentH + ySlide;
            contentTopAnchorY = blockTopY;

            ctx.save();
            ctx.globalAlpha = easeOut;
            if (eyebrowText) {
                ctx.textAlign = 'center';
                setCanvasFont(ctx, 700, 15 * scale, 0.16);
                ctx.fillStyle = '#E8C574';
                ctx.fillText(eyebrowText, W / 2, blockTopY + 11 * scale);

                const lineW = 64 * scale * easeOut;
                const lg = ctx.createLinearGradient(W / 2 - lineW, 0, W / 2 + lineW, 0);
                lg.addColorStop(0, 'rgba(232,197,116,0)');
                lg.addColorStop(0.5, 'rgba(232,197,116,0.85)');
                lg.addColorStop(1, 'rgba(232,197,116,0)');
                ctx.fillStyle = lg;
                ctx.fillRect(W / 2 - lineW, blockTopY + 23 * scale, lineW * 2, 1.5 * scale);
            }

            let hy = blockTopY + eyebrowH + gapEyeToHead + headFontSz * 0.82;
            headLines.forEach((line, li) => {
                const lEase = easeOutQuart((localT - li * 0.075) / 0.44);
                ctx.save();
                ctx.globalAlpha = lEase;
                setCanvasFont(ctx, 800, headFontSz, -0.032);
                ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
                ctx.shadowBlur = 18 * scale;
                drawMotionHeadlineLine(ctx, line, W / 2, hy + (1 - lEase) * 14 * scale, headFontSz, scale, {
                    align: 'center',
                    baseColor: '#F5F0E6',
                    accentColor: '#E8C574',
                    markerColor: 'rgba(232, 197, 116, 0.28)',
                    markerTextColor: '#E8C574',
                    localT,
                    lineIdx: li,
                    totalLines: headLines.length,
                    motionStyle: _rsMotionStyle
                });
                ctx.restore();
                hy += headStep;
            });

            const subTopY = blockTopY + eyebrowH + gapEyeToHead + headBlockH + gapHeadToSub;
            ctx.globalAlpha = subEase;
            if (chipLayout) {
                let ry = subTopY;
                chipLayout.rows.forEach(row => {
                    const rowW = row.reduce((s, r) => s + r.w, 0) + Math.max(0, row.length - 1) * chipLayout.gapX;
                    const singleRowLay = { ...chipLayout, rows: [row] };
                    drawChipsLayout(ctx, singleRowLay, (W - rowW) / 2, ry, scale, chipFontSz, {
                        chipBg: 'rgba(18, 20, 27, 0.86)',
                        chipBorder: 'rgba(232, 197, 116, 0.34)',
                        chipKey: '#E8C574',
                        chipVal: '#F5F0E6'
                    });
                    ry += chipLayout.chipH + chipLayout.gapY;
                });
            } else if (subLines.length) {
                setCanvasFont(ctx, showReplaceSub ? 700 : 500, 22.5 * scale, -0.02);
                ctx.textAlign = 'center';
                ctx.fillStyle = showReplaceSub ? '#E8C574' : 'rgba(245, 240, 230, 0.86)';
                let sy = subTopY + 22 * scale;
                subLines.forEach(line => { ctx.fillText(line, W / 2, sy); sy += 34 * scale; });
            }
            ctx.restore();

        // =====================================================================
        // THEME: ARTHUR BROOKS ACADEMIC EDITORIAL (Deep Slate + Sky-Cobalt Rule)
        // =====================================================================
        } else if (isArthur) {
            const cPadY = 26 * scale;
            const cPadX = 28 * scale;
            const cardH = totalContentH + cPadY * 2;
            const cardY = footerDivY - bottomGap - cardH + ySlide;
            contentTopAnchorY = cardY;
            const cardX = padX - 4 * scale;
            const cardW = W - cardX * 2;

            ctx.save();
            ctx.globalAlpha = easeOut;
            ctx.fillStyle = 'rgba(11, 18, 32, 0.84)';
            ctx.strokeStyle = 'rgba(96, 165, 250, 0.28)';
            ctx.lineWidth = 1.2 * scale;
            drawRoundRect(ctx, cardX, cardY, cardW, cardH, 18 * scale);
            ctx.fill();
            ctx.stroke();

            // Signature Dr. Arthur Brooks left sky-cobalt hairline rule
            ctx.fillStyle = '#60A5FA';
            drawRoundRect(ctx, cardX + 2 * scale, cardY + 18 * scale, 4.5 * scale, Math.max(40 * scale, cardH - 36 * scale) * easeOut, 2.5 * scale);
            ctx.fill();

            const tx = cardX + cPadX;
            const blockTopY = cardY + cPadY;
            if (eyebrowText) {
                ctx.textAlign = 'left';
                setCanvasFont(ctx, 700, 15.5 * scale, 0.10);
                ctx.fillStyle = '#93C5FD';
                ctx.fillText(eyebrowText, tx, blockTopY + 12 * scale);
            }

            let hy = blockTopY + eyebrowH + gapEyeToHead + headFontSz * 0.80;
            headLines.forEach((line, li) => {
                const lEase = easeOutQuart((localT - li * 0.07) / 0.44);
                ctx.save();
                ctx.globalAlpha = lEase;
                setCanvasFont(ctx, 800, headFontSz, -0.032);
                drawMotionHeadlineLine(ctx, line, tx, hy + (1 - lEase) * 14 * scale, headFontSz, scale, {
                    align: 'left',
                    baseColor: '#F8FAFC',
                    accentColor: '#60A5FA',
                    markerColor: 'rgba(96, 165, 250, 0.28)',
                    markerTextColor: '#FFFFFF',
                    localT,
                    lineIdx: li,
                    totalLines: headLines.length
                });
                ctx.restore();
                hy += headStep;
            });

            const subTopY = blockTopY + eyebrowH + gapEyeToHead + headBlockH + gapHeadToSub;
            ctx.globalAlpha = subEase;
            if (chipLayout) {
                drawChipsLayout(ctx, chipLayout, tx, subTopY, scale, chipFontSz, {
                    chipBg: 'rgba(15, 25, 45, 0.78)',
                    chipBorder: 'rgba(96, 165, 250, 0.26)',
                    chipKey: '#93C5FD',
                    chipVal: '#F8FAFC'
                });
            } else if (subLines.length) {
                setCanvasFont(ctx, showReplaceSub ? 700 : 500, 22 * scale, -0.02);
                ctx.textAlign = 'left';
                ctx.fillStyle = showReplaceSub ? '#93C5FD' : 'rgba(226, 232, 240, 0.92)';
                let sy = subTopY + 22 * scale;
                subLines.forEach(line => { ctx.fillText(line, tx, sy); sy += 34 * scale; });
            }
            ctx.restore();

        // =====================================================================
        // THEME: FROSTED GLASS CARD
        // =====================================================================
        } else if (_rsTheme === 'glass_card') {
            const cPadY = 30 * scale;
            const cPadX = 32 * scale;
            const cardH = totalContentH + cPadY * 2;
            const cardY = footerDivY - bottomGap - cardH + ySlide;
            contentTopAnchorY = cardY;
            const cardX = padX - 8 * scale;
            const cardW = W - cardX * 2;

            ctx.save();
            ctx.globalAlpha = easeOut;
            const gCard = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
            gCard.addColorStop(0, 'rgba(11, 27, 52, 0.80)');
            gCard.addColorStop(1, 'rgba(6, 16, 33, 0.90)');
            ctx.fillStyle = gCard;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
            ctx.lineWidth = 1.2 * scale;
            drawRoundRect(ctx, cardX, cardY, cardW, cardH, 24 * scale);
            ctx.fill();
            ctx.stroke();

            const specGrad = ctx.createLinearGradient(cardX + 30 * scale, 0, cardX + cardW - 30 * scale, 0);
            specGrad.addColorStop(0, 'rgba(255,255,255,0)');
            specGrad.addColorStop(0.5, 'rgba(255,255,255,0.32)');
            specGrad.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = specGrad;
            ctx.fillRect(cardX + 24 * scale, cardY + 1 * scale, cardW - 48 * scale, 1.5 * scale);
            ctx.restore();

            const blockTopY = cardY + cPadY;
            ctx.save();
            ctx.globalAlpha = easeOut;
            if (eyebrowText) {
                ctx.fillStyle = '#38BDF8';
                drawRoundRect(ctx, cardX + cPadX, blockTopY + 5 * scale, 28 * scale * easeOut, 3.5 * scale, 2 * scale);
                ctx.fill();
                setCanvasFont(ctx, 700, 16 * scale, 0.08);
                ctx.textAlign = 'left';
                ctx.fillStyle = '#93C5FD';
                ctx.fillText(eyebrowText, cardX + cPadX + 38 * scale, blockTopY + 12 * scale);
            }

            setCanvasFont(ctx, headWeight, headFontSz, -0.032);
            let hy = blockTopY + eyebrowH + gapEyeToHead + headFontSz * 0.78;
            headLines.forEach((line, li) => {
                const lEase = easeOutQuart((localT - li * 0.07) / 0.45);
                ctx.save();
                ctx.globalAlpha = lEase;
                drawMotionHeadlineLine(ctx, line, cardX + cPadX, hy + (1 - lEase) * 16 * scale, headFontSz, scale, {
                    align: 'left',
                    baseColor: '#FFFFFF',
                    accentColor: '#38BDF8',
                    markerColor: 'rgba(56, 189, 248, 0.28)',
                    localT,
                    lineIdx: li,
                    totalLines: headLines.length
                });
                ctx.restore();
                hy += headStep;
            });

            ctx.globalAlpha = subEase;
            const subTopY = blockTopY + eyebrowH + gapEyeToHead + headBlockH + gapHeadToSub;
            if (chipLayout) {
                drawChipsLayout(ctx, chipLayout, cardX + cPadX, subTopY, scale, chipFontSz, {
                    chipBg: 'rgba(255, 255, 255, 0.10)',
                    chipBorder: 'rgba(255, 255, 255, 0.16)',
                    chipKey: '#93C5FD',
                    chipVal: '#FFFFFF'
                });
            } else if (subLines.length) {
                setCanvasFont(ctx, showReplaceSub ? 700 : 500, 22.5 * scale, -0.02);
                ctx.textAlign = 'left';
                ctx.fillStyle = showReplaceSub ? '#FDE68A' : 'rgba(226, 236, 248, 0.92)';
                let sy = subTopY + 22 * scale;
                subLines.forEach(line => {
                    ctx.fillText(line, cardX + cPadX, sy);
                    sy += 34 * scale;
                });
            }
            ctx.restore();

        // =====================================================================
        // THEME: MIDNIGHT GOLD (Centered Luxury Architectural Editorial)
        // =====================================================================
        } else if (_rsTheme === 'midnight_gold') {
            const blockTopY = footerDivY - bottomGap - totalContentH + ySlide;
            contentTopAnchorY = blockTopY;

            ctx.save();
            ctx.globalAlpha = easeOut;
            if (eyebrowText) {
                ctx.textAlign = 'center';
                setCanvasFont(ctx, 700, 15.5 * scale, 0.14);
                ctx.fillStyle = '#E8C574';
                ctx.fillText(eyebrowText, W / 2, blockTopY + 12 * scale);

                // Centered delicate champagne gold ornament line
                const lineW = 54 * scale * easeOut;
                ctx.fillStyle = 'rgba(232, 197, 116, 0.65)';
                ctx.fillRect(W / 2 - lineW / 2, blockTopY + 24 * scale, lineW, 1.5 * scale);
            }

            let hy = blockTopY + eyebrowH + gapEyeToHead + headFontSz * 0.82;
            headLines.forEach((line, li) => {
                const lEase = easeOutQuart((localT - li * 0.075) / 0.46);
                ctx.save();
                ctx.globalAlpha = lEase;
                setCanvasFont(ctx, 800, headFontSz, -0.032);
                ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
                ctx.shadowBlur = 16 * scale;
                drawMotionHeadlineLine(ctx, line, W / 2, hy + (1 - lEase) * 16 * scale, headFontSz, scale, {
                    align: 'center',
                    baseColor: '#FFFFFF',
                    accentColor: '#E8C574',
                    markerColor: 'rgba(232, 197, 116, 0.28)',
                    localT,
                    lineIdx: li,
                    totalLines: headLines.length
                });
                ctx.restore();
                hy += headStep;
            });

            const subTopY = blockTopY + eyebrowH + gapEyeToHead + headBlockH + gapHeadToSub;
            ctx.globalAlpha = subEase;
            if (chipLayout) {
                // Center each row of chips
                let ry = subTopY;
                chipLayout.rows.forEach(row => {
                    const rowW = row.reduce((s, r) => s + r.w, 0) + Math.max(0, row.length - 1) * chipLayout.gapX;
                    const singleRowLay = { ...chipLayout, rows: [row] };
                    drawChipsLayout(ctx, singleRowLay, (W - rowW) / 2, ry, scale, chipFontSz, {
                        chipBg: 'rgba(10, 18, 34, 0.72)',
                        chipBorder: 'rgba(232, 197, 116, 0.45)',
                        chipKey: '#E8C574',
                        chipVal: '#FFFFFF'
                    });
                    ry += chipLayout.chipH + chipLayout.gapY;
                });
            } else if (subLines.length) {
                setCanvasFont(ctx, showReplaceSub ? 700 : 500, 22.5 * scale, -0.02);
                ctx.textAlign = 'center';
                ctx.fillStyle = showReplaceSub ? '#FDE68A' : 'rgba(241, 245, 249, 0.94)';
                let sy = subTopY + 22 * scale;
                subLines.forEach(line => { ctx.fillText(line, W / 2, sy); sy += 34 * scale; });
            }
            ctx.restore();

        // =====================================================================
        // THEME: CINEMA LOWER THIRD (85% Open Photo + Broadcast Vertical Accent Bar)
        // =====================================================================
        } else if (_rsTheme === 'cinema_lower') {
            const blockTopY = footerDivY - bottomGap - totalContentH + ySlide;
            contentTopAnchorY = blockTopY;

            // Vertical Cobalt -> Gold Broadcast Accent Bar on left
            ctx.save();
            ctx.globalAlpha = easeOut;
            const barGrad = ctx.createLinearGradient(0, blockTopY, 0, blockTopY + totalContentH);
            barGrad.addColorStop(0, '#38BDF8');
            barGrad.addColorStop(0.55, '#004DC1');
            barGrad.addColorStop(1, '#E8C574');
            ctx.fillStyle = barGrad;
            drawRoundRect(ctx, padX, blockTopY + 2 * scale, 5.5 * scale, Math.max(60 * scale, totalContentH - 4 * scale) * easeOut, 3 * scale);
            ctx.fill();

            const tx = padX + 24 * scale;
            if (eyebrowText) {
                ctx.textAlign = 'left';
                setCanvasFont(ctx, 700, 15.5 * scale, 0.08);
                ctx.fillStyle = '#93C5FD';
                ctx.fillText(eyebrowText, tx, blockTopY + 13 * scale);
            }

            let hy = blockTopY + eyebrowH + gapEyeToHead + headFontSz * 0.80;
            headLines.forEach((line, li) => {
                const lEase = easeOutQuart((localT - li * 0.07) / 0.44);
                ctx.save();
                ctx.globalAlpha = lEase;
                setCanvasFont(ctx, 800, headFontSz, -0.035);
                ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
                ctx.shadowBlur = 16 * scale;
                drawMotionHeadlineLine(ctx, line, tx, hy + (1 - lEase) * 14 * scale, headFontSz, scale, {
                    align: 'left',
                    baseColor: '#FFFFFF',
                    accentColor: '#60A5FA',
                    markerColor: 'rgba(96, 165, 250, 0.28)',
                    localT,
                    lineIdx: li,
                    totalLines: headLines.length
                });
                ctx.restore();
                hy += headStep;
            });

            const subTopY = blockTopY + eyebrowH + gapEyeToHead + headBlockH + gapHeadToSub;
            ctx.globalAlpha = subEase;
            if (chipLayout) {
                drawChipsLayout(ctx, chipLayout, tx, subTopY, scale, chipFontSz, {
                    chipBg: 'rgba(11, 27, 52, 0.68)',
                    chipBorder: 'rgba(255, 255, 255, 0.20)',
                    chipKey: '#93C5FD',
                    chipVal: '#FFFFFF'
                });
            } else if (subLines.length) {
                setCanvasFont(ctx, showReplaceSub ? 700 : 500, 22 * scale, -0.02);
                ctx.textAlign = 'left';
                ctx.fillStyle = showReplaceSub ? '#FDE68A' : 'rgba(235, 242, 252, 0.94)';
                let sy = subTopY + 22 * scale;
                subLines.forEach(line => { ctx.fillText(line, tx, sy); sy += 34 * scale; });
            }
            ctx.restore();

        // =====================================================================
        // THEME: EDITORIAL (DEFAULT) & BOLD SHORTS
        // =====================================================================
        } else {
            const blockTopY = footerDivY - bottomGap - totalContentH + ySlide;
            contentTopAnchorY = blockTopY;
            const accentHex = darkExtra ? darkExtra.accent : '#E8C574';
            const brightHex = darkExtra ? darkExtra.bright : '#E8C574';

            if (eyebrowText) {
                ctx.save();
                ctx.globalAlpha = easeOut;
                const barW = 42 * scale * easeOut;
                ctx.fillStyle = accentHex;
                drawRoundRect(ctx, padX, blockTopY + 6 * scale, Math.max(4 * scale, barW), 3.5 * scale, 2 * scale);
                ctx.fill();

                ctx.textAlign = 'left';
                setCanvasFont(ctx, 700, 16 * scale, 0.09);
                ctx.fillStyle = brightHex;
                ctx.fillText(eyebrowText, padX + 54 * scale, blockTopY + 13 * scale);
                ctx.restore();
            }

            let hy = blockTopY + eyebrowH + gapEyeToHead + headFontSz * 0.80;
            headLines.forEach((line, li) => {
                const lEase = easeOutQuart((localT - li * 0.075) / 0.46);
                ctx.save();
                ctx.beginPath();
                ctx.rect(padX - 16 * scale, hy - headFontSz * 1.05, contentW + 32 * scale, headStep * 1.15);
                ctx.clip();

                ctx.globalAlpha = lEase;
                setCanvasFont(ctx, headWeight, headFontSz, -0.036);
                ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
                ctx.shadowBlur = 18 * scale;
                ctx.shadowOffsetY = 4 * scale;
                const drawY = hy + (1 - lEase) * headStep * 0.72;

                drawMotionHeadlineLine(ctx, line, padX, drawY, headFontSz, scale, {
                    align: 'left',
                    baseColor: '#FFFFFF',
                    accentColor: brightHex,
                    markerColor: darkExtra ? darkExtra.border : 'rgba(232, 197, 116, 0.30)',
                    localT,
                    lineIdx: li,
                    totalLines: headLines.length,
                    boldNumberBox: _rsTheme === 'bold_shorts',
                    maxW: contentW
                });
                ctx.restore();
                hy += headStep;
            });

            const subTopY = blockTopY + eyebrowH + gapEyeToHead + headBlockH + gapHeadToSub;
            ctx.save();
            ctx.globalAlpha = subEase;
            const subShift = (1 - subEase) * 14 * scale;
            if (chipLayout) {
                drawChipsLayout(ctx, chipLayout, padX, subTopY + subShift, scale, chipFontSz, {
                    chipBg: 'rgba(255, 255, 255, 0.11)',
                    chipBorder: darkExtra ? darkExtra.border : 'rgba(255, 255, 255, 0.22)',
                    chipKey: brightHex,
                    chipVal: '#FFFFFF'
                });
            } else if (subLines.length) {
                ctx.fillStyle = accentHex;
                drawRoundRect(ctx, padX, subTopY + 4 * scale + subShift, 3.5 * scale, Math.max(24 * scale, subBlockH - 8 * scale), 2 * scale);
                ctx.fill();

                setCanvasFont(ctx, showReplaceSub ? 700 : 500, 23 * scale, -0.02);
                ctx.textAlign = 'left';
                ctx.fillStyle = showReplaceSub ? '#FDE68A' : 'rgba(235, 242, 252, 0.94)';
                ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
                ctx.shadowBlur = 10 * scale;
                let sy = subTopY + 24 * scale + subShift;
                subLines.forEach(line => {
                    ctx.fillText(line, padX + 18 * scale, sy);
                    sy += 34 * scale;
                });
            }
            ctx.restore();
        }

        // Vrew SRT Live Subtitle Overlay (positioned cleanly above the bottom editorial block!)
        if (activeCue && _rsSrtDisplayMode === 'overlay') {
            const subAnchorY = Math.max(168 * scale, Math.min(contentTopAnchorY - 56 * scale, 780 * scale));
            drawVrewSubtitleBar(ctx, W, scale, activeCue.text, subAnchorY, false);
        }

        // Ultra-Clean Minimalist Editable Legal Footer Line
        const wmLeft = String(_rsTexts.footerLeft || '').trim();
        const wmRight = String(_rsTexts.footerRight || '').trim();
        if (wmLeft || wmRight) {
            ctx.save();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
            ctx.fillRect(padX, footerDivY, contentW, 1 * scale);

            const footTextY = footerDivY + 34 * scale;
            if (wmLeft) {
                ctx.textAlign = 'left';
                setCanvasFont(ctx, 500, 15.5 * scale, -0.015);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
                ctx.fillText(wmLeft, padX, footTextY);
            }
            if (wmRight) {
                ctx.textAlign = 'right';
                setCanvasFont(ctx, 700, 16 * scale, -0.01);
                ctx.fillStyle = darkExtra ? darkExtra.bright : '#E8C574';
                ctx.fillText(wmRight, W - padX, footTextY);
            }
            ctx.restore();
        }

        // Shotcraft Scene Recipe Overlay + Corner Reaction Mascot
        drawShotcraftOverlay(ctx, W, H, scale, themeCommonOpts);
        drawReactionMascot(ctx, W, H, scale, _rsMascot, idx, localT);

        // Top Instagram-native Segmented Story Progress Bar
        drawSegmentedProgressBar(ctx, W, scale, idx, progress, _rsScenes.length, false);

        syncPreviewTimeUi(t, totalDur, idx, qCfg);
    }

    // =========================================================================
    // BUILT-IN ROYALTY-FREE BGM SYNTHESIZER & MULTI-TRACK AUDIO MIXER
    // =========================================================================
    function midiToHz(m) {
        return 440 * Math.pow(2, (m - 69) / 12);
    }

    function createWarmRoomIR(ctx, seconds) {
        const sr = ctx.sampleRate;
        const len = Math.floor(sr * (seconds || 0.7));
        const buf = ctx.createBuffer(2, len, sr);
        for (let ch = 0; ch < 2; ch++) {
            const data = buf.getChannelData(ch);
            let lp = 0;
            for (let i = 0; i < len; i++) {
                const decay = Math.pow(1 - i / len, 2.6);
                const white = (Math.random() * 2 - 1);
                lp = lp * 0.72 + white * 0.28;
                data[i] = lp * decay * 0.35;
            }
        }
        return buf;
    }

    function synthWarmKeyNote(ctx, dest, time, midi, dur, vel, brightHz) {
        const freq = midiToHz(midi);
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, time);
        env.gain.linearRampToValueAtTime(vel, time + 0.016);
        env.gain.exponentialRampToValueAtTime(Math.max(0.0005, vel * 0.34), time + Math.min(dur * 0.65, 0.9));
        env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.08);

        const filt = ctx.createBiquadFilter();
        filt.type = 'lowpass';
        const topF = brightHz || 1800;
        filt.frequency.setValueAtTime(topF, time);
        filt.frequency.exponentialRampToValueAtTime(Math.max(320, topF * 0.38), time + dur);
        filt.Q.value = 0.7;

        const osc1 = ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(freq, time);

        const osc2 = ctx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(freq * 2, time);
        osc2.detune.setValueAtTime(2.5, time);
        const g2 = ctx.createGain();
        g2.gain.value = 0.16;

        osc1.connect(filt);
        osc2.connect(g2);
        g2.connect(filt);
        filt.connect(env);
        env.connect(dest);

        osc1.start(time);
        osc2.start(time);
        osc1.stop(time + dur + 0.12);
        osc2.stop(time + dur + 0.12);
    }

    function synthVelvetPad(ctx, dest, time, midis, dur, vel) {
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, time);
        env.gain.linearRampToValueAtTime(vel, time + Math.min(0.45, dur * 0.25));
        env.gain.setValueAtTime(vel * 0.85, time + Math.max(0.46, dur - 0.35));
        env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.15);

        const filt = ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 720;
        filt.connect(env);
        env.connect(dest);

        midis.forEach((m, i) => {
            const osc = ctx.createOscillator();
            osc.type = i % 2 === 0 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(midiToHz(m), time);
            osc.detune.setValueAtTime((i % 2 === 0 ? -4 : 4), time);
            const g = ctx.createGain();
            g.gain.value = 1 / Math.max(2, midis.length);
            osc.connect(g);
            g.connect(filt);
            osc.start(time);
            osc.stop(time + dur + 0.2);
        });
    }

    function synthWarmBass(ctx, dest, time, midi, dur, vel) {
        const freq = midiToHz(midi);
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, time);
        env.gain.linearRampToValueAtTime(vel, time + 0.025);
        env.gain.exponentialRampToValueAtTime(Math.max(0.001, vel * 0.65), time + dur * 0.75);
        env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.05);

        const filt = ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 230;

        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, time);
        osc.connect(filt);
        filt.connect(env);
        env.connect(dest);
        osc.start(time);
        osc.stop(time + dur + 0.08);
    }

    function synthSoftPerc(ctx, dest, noiseBuf, time, kind, vel) {
        if (kind === 'kick') {
            const osc = ctx.createOscillator();
            const env = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(112, time);
            osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
            env.gain.setValueAtTime(vel, time);
            env.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
            osc.connect(env);
            env.connect(dest);
            osc.start(time);
            osc.stop(time + 0.24);
        } else if (kind === 'rim' || kind === 'hat') {
            const src = ctx.createBufferSource();
            src.buffer = noiseBuf;
            const filt = ctx.createBiquadFilter();
            filt.type = kind === 'rim' ? 'bandpass' : 'highpass';
            filt.frequency.value = kind === 'rim' ? 1850 : 7200;
            filt.Q.value = kind === 'rim' ? 1.8 : 0.7;
            const env = ctx.createGain();
            env.gain.setValueAtTime(vel, time);
            env.gain.exponentialRampToValueAtTime(0.0001, time + (kind === 'rim' ? 0.065 : 0.032));
            src.connect(filt);
            filt.connect(env);
            env.connect(dest);
            src.start(time);
            src.stop(time + 0.09);
        }
    }

    async function synthesizeBgmPresetBuffer(presetId) {
        if (!presetId || presetId === 'none') return null;
        if (_rsBgmPresetCache[presetId]) return _rsBgmPresetCache[presetId];
        const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        if (!OfflineCtx) return null;

        const sr = 44100;
        const configs = {
            lofi_lounge: {
                bpm: 84, bars: 4, bright: 1550, groove: 'lofi',
                chords: [
                    { bass: 41, notes: [53, 57, 60, 64, 67], arp: [64, 67, 69, 67] }, // Fmaj9
                    { bass: 40, notes: [52, 55, 59, 62, 67], arp: [62, 64, 67, 64] }, // Em7
                    { bass: 38, notes: [50, 53, 57, 60, 64], arp: [60, 64, 67, 65] }, // Dm9
                    { bass: 36, notes: [48, 52, 55, 59, 62], arp: [59, 62, 64, 67] }  // Cmaj9
                ]
            },
            luxury_piano: {
                bpm: 72, bars: 4, bright: 1900, groove: 'piano',
                chords: [
                    { bass: 38, notes: [50, 57, 61, 64, 66], arp: [61, 66, 69, 73, 69, 66] }, // Dmaj9
                    { bass: 35, notes: [47, 54, 57, 62, 66], arp: [57, 62, 66, 71, 66, 62] }, // Bm7
                    { bass: 43, notes: [55, 59, 62, 66, 69], arp: [59, 62, 66, 71, 66, 62] }, // Gmaj9
                    { bass: 45, notes: [57, 61, 64, 66, 69], arp: [61, 64, 69, 73, 69, 64] }  // A6
                ]
            },
            city_chill: {
                bpm: 96, bars: 4, bright: 2150, groove: 'chill',
                chords: [
                    { bass: 44, notes: [56, 60, 63, 67, 70], arp: [67, 70, 72, 70] }, // Abmaj9
                    { bass: 43, notes: [55, 58, 62, 65, 70], arp: [65, 67, 70, 67] }, // Gm7
                    { bass: 41, notes: [53, 56, 60, 63, 67], arp: [63, 65, 67, 70] }, // Fm9
                    { bass: 39, notes: [51, 55, 58, 62, 65], arp: [62, 65, 67, 70] }  // Ebmaj9
                ]
            },
            bright_acoustic: {
                bpm: 104, bars: 4, bright: 2400, groove: 'bright',
                chords: [
                    { bass: 36, notes: [48, 55, 60, 64, 67], arp: [60, 64, 67, 72, 67, 64] }, // C
                    { bass: 43, notes: [50, 55, 59, 62, 67], arp: [59, 62, 67, 71, 67, 62] }, // G
                    { bass: 45, notes: [52, 57, 60, 64, 67], arp: [60, 64, 67, 72, 67, 64] }, // Am7
                    { bass: 41, notes: [53, 57, 60, 64, 69], arp: [60, 65, 69, 72, 69, 65] }  // Fmaj7
                ]
            },
            corporate_minimal: {
                bpm: 88, bars: 4, bright: 1650, groove: 'minimal',
                chords: [
                    { bass: 45, notes: [52, 57, 60, 64, 71], arp: [64, 67, 71, 67] }, // Am9
                    { bass: 41, notes: [53, 57, 60, 64, 69], arp: [64, 65, 69, 65] }, // Fmaj7
                    { bass: 36, notes: [48, 55, 59, 64, 67], arp: [64, 67, 71, 67] }, // Cmaj7
                    { bass: 43, notes: [50, 55, 59, 64, 67], arp: [62, 67, 71, 67] }  // G6
                ]
            }
        };

        const cfg = configs[presetId] || configs.lofi_lounge;
        const beat = 60 / cfg.bpm;
        const bar = beat * 4;
        const loopDur = bar * cfg.bars;
        const offline = new OfflineCtx(2, Math.ceil(sr * loopDur), sr);

        // Master bus + gentle stereo room ambience
        const master = offline.createGain();
        master.gain.value = 0.62;
        const comp = offline.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 3;
        master.connect(comp);
        comp.connect(offline.destination);

        const wetGain = offline.createGain();
        wetGain.gain.value = 0.24;
        const conv = offline.createConvolver();
        conv.buffer = createWarmRoomIR(offline, 0.75);
        conv.connect(wetGain);
        wetGain.connect(master);

        const musicBus = offline.createGain();
        musicBus.gain.value = 1.0;
        musicBus.connect(master);
        musicBus.connect(conv);

        // Shared short noise buffer for subtle brushed percussion
        const noiseBuf = offline.createBuffer(1, Math.floor(sr * 0.12), sr);
        const nd = noiseBuf.getChannelData(0);
        for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

        for (let b = 0; b < cfg.bars; b++) {
            const t0 = b * bar;
            const ch = cfg.chords[b % cfg.chords.length];

            // Lush warm pad underneath
            synthVelvetPad(offline, musicBus, t0, ch.notes.slice(0, 4), bar * 0.96, 0.11);

            // Warm bass foundation
            synthWarmBass(offline, master, t0, ch.bass, beat * 2.4, 0.22);
            synthWarmBass(offline, master, t0 + beat * 2.5, ch.bass + (b % 2 === 0 ? 7 : 5), beat * 1.3, 0.15);

            // Electric / felt piano rolled chord
            ch.notes.forEach((m, ni) => {
                synthWarmKeyNote(offline, musicBus, t0 + ni * 0.028, m, beat * 2.6, 0.09, cfg.bright);
            });
            // Syncopated chord answer on beat 2.5 or 3
            const ansBeat = cfg.groove === 'piano' ? 2.0 : 2.5;
            ch.notes.slice(1).forEach((m, ni) => {
                synthWarmKeyNote(offline, musicBus, t0 + beat * ansBeat + ni * 0.022, m, beat * 1.4, 0.06, cfg.bright * 0.85);
            });

            // Delicate melodic top motif
            ch.arp.forEach((m, ai) => {
                const stepBeat = cfg.groove === 'piano' ? (ai * 0.65 + 0.5)
                    : (cfg.groove === 'bright' ? (ai * 0.62 + 0.25) : (ai * 1.0 + 0.5));
                if (stepBeat < 3.85) {
                    synthWarmKeyNote(offline, musicBus, t0 + beat * stepBeat, m, beat * 0.9, 0.075, cfg.bright * 1.1);
                }
            });

            // Subtle groove percussion (omitted on pure felt piano)
            if (cfg.groove !== 'piano') {
                synthSoftPerc(offline, master, noiseBuf, t0, 'kick', cfg.groove === 'minimal' ? 0.14 : 0.22);
                if (cfg.groove === 'lofi' || cfg.groove === 'chill') {
                    synthSoftPerc(offline, master, noiseBuf, t0 + beat * 1.0, 'rim', 0.09);
                    synthSoftPerc(offline, master, noiseBuf, t0 + beat * 2.5, 'kick', 0.17);
                    synthSoftPerc(offline, master, noiseBuf, t0 + beat * 3.0, 'rim', 0.10);
                } else if (cfg.groove === 'bright') {
                    synthSoftPerc(offline, master, noiseBuf, t0 + beat * 1.0, 'rim', 0.08);
                    synthSoftPerc(offline, master, noiseBuf, t0 + beat * 2.0, 'kick', 0.18);
                    synthSoftPerc(offline, master, noiseBuf, t0 + beat * 3.0, 'rim', 0.09);
                } else if (cfg.groove === 'minimal') {
                    synthSoftPerc(offline, master, noiseBuf, t0 + beat * 2.0, 'kick', 0.12);
                }
                for (let step = 0; step < 8; step++) {
                    const vel = step % 2 === 0 ? 0.024 : 0.015;
                    synthSoftPerc(offline, master, noiseBuf, t0 + beat * (step * 0.5), 'hat', vel);
                }
            }
        }

        const rendered = await offline.startRendering();
        _rsBgmPresetCache[presetId] = rendered;
        return rendered;
    }

    async function getDecodedVoiceBuffer(audioCtx) {
        if (!_rsAudioFile) return null;
        if (_rsAudioBuffer) return _rsAudioBuffer;
        const arr = await _rsAudioFile.arrayBuffer();
        _rsAudioBuffer = await audioCtx.decodeAudioData(arr.slice(0));
        return _rsAudioBuffer;
    }

    async function getActiveBgmBuffer(audioCtx) {
        if (_rsBgmCustomFile) {
            if (_rsBgmCustomBuffer) return _rsBgmCustomBuffer;
            const arr = await _rsBgmCustomFile.arrayBuffer();
            _rsBgmCustomBuffer = await audioCtx.decodeAudioData(arr.slice(0));
            return _rsBgmCustomBuffer;
        }
        if (_rsBgmPreset && _rsBgmPreset !== 'none') {
            return await synthesizeBgmPresetBuffer(_rsBgmPreset);
        }
        return null;
    }

    function computeEffectiveBgmGain(hasVoice) {
        const duckFactor = (hasVoice && _rsBgmAutoDuck) ? 0.78 : 1.0;
        return Math.max(0.0001, _rsBgmVol * duckFactor);
    }

    async function buildAudioMixGraph(audioCtx, destNode, totalDur, monitorSpeakers) {
        const voiceBuf = await getDecodedVoiceBuffer(audioCtx).catch(() => null);
        const bgmBuf = await getActiveBgmBuffer(audioCtx).catch(() => null);
        if (!voiceBuf && !bgmBuf) return null;

        const comp = audioCtx.createDynamicsCompressor();
        comp.threshold.value = -10;
        comp.ratio.value = 4;
        if (destNode) comp.connect(destNode);
        if (monitorSpeakers) comp.connect(audioCtx.destination);

        const now = audioCtx.currentTime + 0.03;
        let voiceSrc = null;
        let voiceGain = null;
        let bgmSrc = null;
        let bgmGain = null;

        if (voiceBuf && _rsVoiceVol > 0.001) {
            voiceSrc = audioCtx.createBufferSource();
            voiceSrc.buffer = voiceBuf;
            voiceGain = audioCtx.createGain();
            voiceGain.gain.setValueAtTime(_rsVoiceVol, now);
            voiceSrc.connect(voiceGain);
            voiceGain.connect(comp);
            voiceSrc.start(now);
            try { voiceSrc.stop(now + totalDur + 0.15); } catch (_) {}
        }

        if (bgmBuf && _rsBgmVol > 0.001) {
            bgmSrc = audioCtx.createBufferSource();
            bgmSrc.buffer = bgmBuf;
            bgmSrc.loop = true; // Loops seamlessly if BGM is shorter than video
            bgmGain = audioCtx.createGain();

            const targetVol = computeEffectiveBgmGain(Boolean(voiceBuf));
            const fadeIn = Math.min(0.6, totalDur * 0.12);
            const fadeOut = Math.min(1.8, totalDur * 0.25);
            const fadeOutStart = Math.max(fadeIn, totalDur - fadeOut);

            bgmGain.gain.setValueAtTime(0.0001, now);
            bgmGain.gain.linearRampToValueAtTime(targetVol, now + fadeIn);
            bgmGain.gain.setValueAtTime(targetVol, now + fadeOutStart);
            bgmGain.gain.linearRampToValueAtTime(0.0001, now + totalDur);

            bgmSrc.connect(bgmGain);
            bgmGain.connect(comp);
            bgmSrc.start(now);
            bgmSrc.stop(now + totalDur + 0.06); // Stops precisely with video end
        }

        return { voiceSrc, voiceGain, bgmSrc, bgmGain, hasVoice: Boolean(voiceBuf) };
    }

    function stopBgmAudition() {
        _rsBgmAuditionPlaying = false;
        try { if (_rsBgmAuditionSrc) _rsBgmAuditionSrc.stop(); } catch (_) {}
        try { if (_rsBgmAuditionCtx) _rsBgmAuditionCtx.close(); } catch (_) {}
        _rsBgmAuditionSrc = null;
        _rsBgmAuditionCtx = null;
        const btn = document.getElementById('rs-bgm-audition-btn');
        if (btn) btn.textContent = '🎵 BGM 미리듣기';
    }

    function stopRsPlayback() {
        _rsPlaying = false;
        if (_rsRafId) { cancelAnimationFrame(_rsRafId); _rsRafId = null; }
        const btn = document.getElementById('rs-play-btn');
        if (btn) btn.textContent = '▶ 미리보기 재생';
        try { if (_rsLiveVoiceSrc) _rsLiveVoiceSrc.stop(); } catch (_) {}
        try { if (_rsLiveBgmSrc) _rsLiveBgmSrc.stop(); } catch (_) {}
        try { if (_rsLiveAudioCtx) _rsLiveAudioCtx.close(); } catch (_) {}
        _rsLiveAudioCtx = null;
        _rsLiveVoiceGain = null;
        _rsLiveBgmGain = null;
        _rsLiveVoiceSrc = null;
        _rsLiveBgmSrc = null;
        try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_) {}
    }

    window.rsTogglePreviewPlay = async function () {
        if (_rsRecording) return;
        if (_rsPlaying) {
            stopRsPlayback();
            return;
        }
        stopBgmAudition();
        _rsPlaying = true;
        const btn = document.getElementById('rs-play-btn');
        if (btn) btn.textContent = '⏹ 재생 정지';

        const totalDur = getTotalDuration();

        // Start mixed Voice + BGM live preview via Web Audio (exact volume & fade-out!)
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx && (_rsAudioFile || _rsBgmCustomFile || (_rsBgmPreset && _rsBgmPreset !== 'none'))) {
                _rsLiveAudioCtx = new AudioCtx();
                if (_rsLiveAudioCtx.state === 'suspended') await _rsLiveAudioCtx.resume();
                const mix = await buildAudioMixGraph(_rsLiveAudioCtx, null, totalDur, true);
                if (mix) {
                    _rsLiveVoiceSrc = mix.voiceSrc;
                    _rsLiveVoiceGain = mix.voiceGain;
                    _rsLiveBgmSrc = mix.bgmSrc;
                    _rsLiveBgmGain = mix.bgmGain;
                }
            }
        } catch (err) {
            console.warn('[reels-studio] live audio preview fallback:', err);
        }

        if (!_rsPlaying) return;
        _rsPlayStartTs = performance.now();
        const step = (now) => {
            if (!_rsPlaying) return;
            const elapsed = (now - _rsPlayStartTs) / 1000;
            if (elapsed >= totalDur) {
                renderPreviewFrame(totalDur);
                stopRsPlayback();
                return;
            }
            renderPreviewFrame(elapsed);
            _rsRafId = requestAnimationFrame(step);
        };
        _rsRafId = requestAnimationFrame(step);
    };

    // =========================================================================
    // 1-CLICK HIGH-RES VIDEO EXPORT (1080p / 2K QHD + Multi-Track Audio Mix!)
    // =========================================================================
    window.rsRecordAndDownloadVideo = async function () {
        if (_rsRecording) return;
        const chk = checkReelsCompliance();
        if (_rsMode === 'realestate' && !chk.ok) {
            if (!confirm(`⚠️ 표시광고법 점검 경고:\n- ${chk.warnings.join('\n- ')}\n\n그래도 테스트용으로 영상을 렌더링할까요? (실제 홍보 발행 전 수정을 권장합니다)`)) {
                return;
            }
        }
        const canvas = document.getElementById('rs-canvas');
        if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
            rsToast('이 브라우저는 캔버스 영상 녹화를 지원하지 않습니다. 크롬(Chrome) 또는 엣지(Edge)에서 실행해 주세요.');
            return;
        }

        stopBgmAudition();
        stopRsPlayback();
        _rsRecording = true;
        const recBtn = document.getElementById('rs-record-btn');
        const origBtnHtml = recBtn ? recBtn.innerHTML : '';
        if (recBtn) {
            recBtn.disabled = true;
            recBtn.innerHTML = '<span>🔴 고화질 영상 준비 중...</span>';
        }

        let audioCtx = null;
        let mixHandles = null;
        try {
            await ensurePretendardCanvasFonts();
            renderPreviewFrame(0);
            const qCfg = RS_QUALITIES[_rsQuality] || RS_QUALITIES.fhd;
            const totalDur = getTotalDuration();

            const canvasStream = canvas.captureStream(30);
            const tracks = [...canvasStream.getVideoTracks()];

            // Mix Narration + BGM (looped + auto-ducked + smooth video-end fade-out!)
            const wantAudio = Boolean(_rsAudioFile || _rsBgmCustomFile || (_rsBgmPreset && _rsBgmPreset !== 'none'));
            if (wantAudio) {
                try {
                    const AudioCtx = window.AudioContext || window.webkitAudioContext;
                    audioCtx = new AudioCtx();
                    if (audioCtx.state === 'suspended') await audioCtx.resume();
                    const dest = audioCtx.createMediaStreamDestination();
                    mixHandles = await buildAudioMixGraph(audioCtx, dest, totalDur, true);
                    if (mixHandles) {
                        dest.stream.getAudioTracks().forEach(tr => tracks.push(tr));
                    }
                } catch (audioErr) {
                    console.warn('[reels-studio] audio mix fallback:', audioErr);
                    rsToast('💡 오디오 트랙 디코딩을 건너뛰고 무음 영상으로 렌더링합니다.');
                }
            }

            const combinedStream = new MediaStream(tracks);
            const hasRecAudio = combinedStream.getAudioTracks().length > 0;
            // High Profile H.264 / VP9 priority — use video-only codecs when muted so Chrome never throws NotSupportedError
            const mimeCandidates = hasRecAudio ? [
                'video/mp4;codecs=avc1.64002A,mp4a.40.2',
                'video/mp4;codecs=avc1.640028,mp4a.40.2',
                'video/mp4;codecs=avc1.4D4028,mp4a.40.2',
                'video/webm;codecs=vp9,opus',
                'video/mp4',
                'video/webm;codecs=vp8,opus',
                'video/webm'
            ] : [
                'video/mp4;codecs=avc1.64002A',
                'video/mp4;codecs=avc1.640028',
                'video/mp4;codecs=avc1.4D4028',
                'video/webm;codecs=vp9',
                'video/mp4',
                'video/webm;codecs=vp8',
                'video/webm'
            ];
            const chosenMime = mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || '';
            const recOpts = chosenMime
                ? (hasRecAudio
                    ? { mimeType: chosenMime, videoBitsPerSecond: qCfg.bps, audioBitsPerSecond: 192000 }
                    : { mimeType: chosenMime, videoBitsPerSecond: qCfg.bps })
                : (hasRecAudio
                    ? { videoBitsPerSecond: qCfg.bps, audioBitsPerSecond: 192000 }
                    : { videoBitsPerSecond: qCfg.bps });
            let recorder;
            try {
                recorder = new MediaRecorder(combinedStream, recOpts);
            } catch (_) {
                recorder = new MediaRecorder(combinedStream);
            }
            const actualMime = recorder.mimeType || chosenMime || 'video/webm';
            const chunks = [];
            recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };

            const donePromise = new Promise(resolve => {
                recorder.onstop = () => resolve();
            });

            // Pre-draw Frame 0 before starting recorder so exported video never starts with a stale paused frame
            renderPreviewFrame(0);
            recorder.start(200);

            let tabHiddenWarned = false;
            const onVisibility = () => {
                if (document.hidden && !tabHiddenWarned) {
                    tabHiddenWarned = true;
                    rsToast('⚠️ 영상 렌더링 중에는 이 탭을 열어두셔야 프레임이 끊기지 않습니다.');
                }
            };
            document.addEventListener('visibilitychange', onVisibility);
            try {
                const startTs = performance.now();
                await new Promise((resolve) => {
                    const tick = (now) => {
                        const elapsed = (now - startTs) / 1000;
                        const pct = Math.min(100, Math.round((elapsed / totalDur) * 100));
                        if (recBtn) recBtn.innerHTML = `<span>🔴 고화질 렌더링 ${pct}% (${elapsed.toFixed(1)}s / ${totalDur.toFixed(1)}s)</span>`;
                        if (elapsed >= totalDur) {
                            renderPreviewFrame(totalDur);
                            resolve();
                            return;
                        }
                        renderPreviewFrame(elapsed);
                        requestAnimationFrame(tick);
                    };
                    requestAnimationFrame(tick);
                });
            } finally {
                document.removeEventListener('visibilitychange', onVisibility);
            }

            try { if (mixHandles && mixHandles.voiceSrc) mixHandles.voiceSrc.stop(); } catch (_) {}
            try { if (mixHandles && mixHandles.bgmSrc) mixHandles.bgmSrc.stop(); } catch (_) {}
            recorder.stop();
            await donePromise;

            const isMp4 = actualMime.includes('mp4');
            const ext = isMp4 ? 'mp4' : 'webm';
            const blob = new Blob(chunks, { type: actualMime });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const tag = _rsMode === 'realestate' ? `매물${_rsPropNo || '릴스'}` : '공구릴스';
            const qTag = _rsQuality === 'qhd' ? '2K' : (_rsQuality === 'fhd' ? '1080p' : '720p');
            a.href = url;
            a.download = `최가네_9x16_${tag}_${qTag}_${new Date().toISOString().slice(0, 10)}.${ext}`;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
                if (a.parentNode) a.parentNode.removeChild(a);
                URL.revokeObjectURL(url);
            }, 15000);

            const mixSummary = [];
            if (_rsAudioFile) mixSummary.push('나레이션');
            if (_rsBgmCustomFile || (_rsBgmPreset && _rsBgmPreset !== 'none')) mixSummary.push('BGM 자동페이드');
            rsToast(`🎬 ${qCfg.w}×${qCfg.h} 고화질 릴스(.${ext}) 다운로드 완료!${mixSummary.length ? ' (' + mixSummary.join(' + ') + ')' : ''}`);
            if (typeof window.rsSaveToMediaLibrary === 'function') {
                window.rsSaveToMediaLibrary({ silent: true }).catch(() => {});
            }
        } catch (err) {
            console.error('[reels-studio] record error:', err);
            rsToast(`⚠️ 영상 렌더링 오류: ${err && err.message ? err.message : '알 수 없는 오류'}`);
        } finally {
            try { if (audioCtx) await audioCtx.close(); } catch (_) {}
            _rsRecording = false;
            if (recBtn) {
                recBtn.disabled = false;
                recBtn.innerHTML = origBtnHtml;
            }
        }
    };

    // =========================================================================
    // VREW / VOICESTUDIO / BGM / SRT HANDLERS & EXACT DURATION SYNC
    // =========================================================================
    function getFullNarrationScript() {
        return _rsScenes.map(s => String(s.script || '').trim()).filter(Boolean).join('\n\n');
    }

    function updateScriptDurationHint() {
        const el = document.getElementById('rs-script-dur-hint');
        if (!el) return;
        const script = getFullNarrationScript();
        const charCount = script.replace(/\s+/g, '').length;
        // Natural Korean AI narration pacing (~4.8 chars/sec + 0.3s scene pause)
        const estSec = Math.max(2, Math.round(((charCount / 4.8) + (_rsScenes.length * 0.3)) * 10) / 10);
        const curDur = getTotalDuration();
        el.textContent = `📏 현재 대본 ${charCount}자 → 브루·AI 목소리 예상 약 ${estSec.toFixed(1)}초 (현재 영상 ${curDur.toFixed(1)}초)`;
    }

    function fmtSrtTime(sec) {
        const ms = Math.round(sec * 1000);
        const h = Math.floor(ms / 3600000);
        const m = Math.floor((ms % 3600000) / 60000);
        const s = Math.floor((ms % 60000) / 1000);
        const rem = ms % 1000;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(rem).padStart(3, '0')}`;
    }

    function parseSrtTimestamp(ts) {
        const clean = String(ts || '').trim().replace(',', '.');
        const parts = clean.split(':').map(Number);
        if (parts.some(isNaN)) return 0;
        if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
        if (parts.length === 2) return parts[0] * 60 + parts[1];
        return parts[0] || 0;
    }

    function parseSubtitleText(rawText) {
        const normalized = String(rawText || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
        const blocks = normalized.split(/\n{2,}/);
        const cues = [];
        const timeRe = /(\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3})/;

        blocks.forEach(blk => {
            const lines = blk.split('\n').map(l => l.trim()).filter(Boolean);
            if (lines.length === 0) return;
            const tIdx = lines.findIndex(l => timeRe.test(l));
            if (tIdx < 0) return;
            const m = lines[tIdx].match(timeRe);
            if (!m) return;
            const start = parseSrtTimestamp(m[1]);
            const end = parseSrtTimestamp(m[2]);
            const text = lines.slice(tIdx + 1)
                .join('\n')
                .replace(/<[^>]+>/g, '')
                .trim();
            if (text && end > start) {
                cues.push({ start, end, text });
            }
        });
        cues.sort((a, b) => a.start - b.start);
        return cues;
    }

    function syncScenesToTargetDuration(targetSec, snapToSrt) {
        const totalTarget = Math.round(Math.max(3, Number(targetSec) || 0) * 10) / 10;
        if (_rsScenes.length === 0 || totalTarget < 2) return;

        // If SRT cues exist and snapToSrt is requested, align scene cuts cleanly to Vrew sentence boundaries!
        if (snapToSrt && _rsSrtCues.length >= _rsScenes.length) {
            const n = _rsScenes.length;
            const weights = _rsScenes.map(sc => Math.max(10, String(sc.script || sc.headline || '').replace(/\s+/g, '').length));
            const sumW = weights.reduce((a, b) => a + b, 0);
            const boundaries = [0];
            let accW = 0;
            for (let i = 0; i < n - 1; i++) {
                accW += weights[i];
                const idealT = (totalTarget * accW) / sumW;
                // Find closest SRT cue end time near idealT
                let bestT = idealT;
                let bestDiff = 1.6;
                _rsSrtCues.forEach(c => {
                    const diff = Math.abs(c.end - idealT);
                    if (diff < bestDiff && c.end > boundaries[boundaries.length - 1] + 1.5 && c.end < totalTarget - 1.8) {
                        bestDiff = diff;
                        bestT = c.end;
                    }
                });
                boundaries.push(Math.round(bestT * 10) / 10);
            }
            boundaries.push(totalTarget);
            for (let i = 0; i < n; i++) {
                _rsScenes[i].duration = Math.max(1.5, Math.round((boundaries[i + 1] - boundaries[i]) * 10) / 10);
            }
        } else {
            const weights = _rsScenes.map(sc => Math.max(12, String(sc.script || sc.headline || '').replace(/\s+/g, '').length));
            const sumW = weights.reduce((a, b) => a + b, 0);
            let running = 0;
            _rsScenes.forEach((sc, i) => {
                if (i < _rsScenes.length - 1) {
                    const d = Math.max(1.5, Math.round(((totalTarget * weights[i]) / sumW) * 10) / 10);
                    sc.duration = d;
                    running += d;
                } else {
                    sc.duration = Math.max(1.5, Math.round((totalTarget - running) * 10) / 10);
                }
            });
        }
        renderRsScenesList();
        updateScriptDurationHint();
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.5);
    }

    window.rsCopyVoiceStudioScript = function () {
        const txt = getFullNarrationScript();
        rsCopy(txt, '🎙️ 브루(Vrew) · VoiceStudio에 바로 붙여넣을 전체 나레이션 대본이 복사되었습니다!');
    };

    window.rsDownloadSrtSubtitles = function () {
        let t = 0;
        const blocks = _rsScenes.map((sc, i) => {
            const d = Number(sc.duration) || 3.5;
            const start = fmtSrtTime(t);
            const end = fmtSrtTime(t + d);
            t += d;
            const text = sc.type === 'legal' ? `${sc.badge} · ${sc.headline}` : `${sc.headline}\n${sc.subtext}`;
            return `${i + 1}\n${start} --> ${end}\n${text}`;
        });
        const blob = new Blob([blocks.join('\n\n')], { type: 'text/plain;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `reels_${_rsPropNo || 'script'}.srt`;
        a.click();
        rsToast('📝 타임코드 자막 파일(.srt)이 다운로드되었습니다!');
    };

    function getSpeechVoicesForLang(langCode) {
        if (!('speechSynthesis' in window)) return [];
        const all = window.speechSynthesis.getVoices() || [];
        const meta = RS_DUB_LANGUAGES.find(l => l.code === langCode) || RS_DUB_LANGUAGES[0];
        const prefix = String(meta.code || 'ko').split('-')[0].toLowerCase();
        const matched = all.filter(v => {
            const vl = String(v.lang || '').toLowerCase();
            if (prefix === 'ko') return vl.startsWith('ko') || /korean|한국|sunhi|injoon|hyunsu|heami|yuna/i.test(String(v.name || ''));
            return vl.startsWith(prefix);
        });
        matched.sort((a, b) => {
            const score = v => (/natural|online|neural/i.test(v.name) ? 0 : (/google/i.test(v.name) ? 1 : 2));
            return score(a) - score(b) || a.name.localeCompare(b.name);
        });
        return matched;
    }

    function populateRsTtsVoices() {
        const sel = document.getElementById('rs-tts-voice');
        if (!sel) return;
        const meta = RS_DUB_LANGUAGES.find(l => l.code === _rsDubLang) || RS_DUB_LANGUAGES[0];
        const voices = getSpeechVoicesForLang(_rsDubLang);
        if (!voices.length) {
            sel.innerHTML = `<option value="">🎙️ 기본 ${rsEsc(meta.name)} 음성</option>`;
            return;
        }
        const savedOk = _rsTtsVoiceUri && voices.some(v => v.voiceURI === _rsTtsVoiceUri);
        const activeUri = savedOk ? _rsTtsVoiceUri : voices[0].voiceURI;
        _rsTtsVoiceUri = activeUri;
        sel.innerHTML = voices.map(v => {
            const cleanName = String(v.name || '')
                .replace(/Microsoft\s+/i, '')
                .replace(/\s*-\s*Korean\s*\(South Korea\)/i, '')
                .replace(/\s*Online\s*\(Natural\)/i, ' (AI 자연음)');
            return `<option value="${rsEsc(v.voiceURI)}" ${v.voiceURI === activeUri ? 'selected' : ''}>🎙️ ${rsEsc(cleanName)}</option>`;
        }).join('');
    }

    window.rsSetTtsVoice = function (uri) {
        _rsTtsVoiceUri = String(uri || '');
        try { localStorage.setItem('choi_reels_tts_voice_v1', _rsTtsVoiceUri); } catch (_) {}
    };

    window.rsSetDubLang = function (langCode) {
        _rsDubLang = RS_DUB_LANGUAGES.some(l => l.code === langCode) ? langCode : 'ko';
        populateRsTtsVoices();
    };

    window.rsSetDubTranslateScreen = function (checked) {
        _rsDubTranslateScreen = Boolean(checked);
    };

    function rsBase64ToUint8Array(b64) {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
    }

    let _rsDubAudioOwned = false;
    let _rsDubSrtOwned = false;

    function resetRsDubOwnedAssets() {
        if (_rsDubAudioOwned) {
            if (_rsAudioUrl) URL.revokeObjectURL(_rsAudioUrl);
            _rsAudioFile = null;
            _rsAudioName = '';
            _rsAudioUrl = '';
            _rsAudioBuffer = null;
            _rsAudioDuration = 0;
            _rsDubAudioOwned = false;
            _rsDubLastAudioBlob = null;
            const audioEl = document.getElementById('rs-voice-preview-audio');
            if (audioEl) { audioEl.pause(); audioEl.removeAttribute('src'); audioEl.load(); audioEl.classList.add('hidden'); }
            const aStat = document.getElementById('rs-audio-status');
            if (aStat) aStat.textContent = '';
        }
        if (_rsDubSrtOwned) {
            _rsSrtCues = [];
            _rsSrtName = '';
            _rsSrtDuration = 0;
            _rsSrtDisplayMode = 'off';
            _rsDubSrtOwned = false;
            const srtModeSel = document.getElementById('rs-srt-mode-select');
            if (srtModeSel) srtModeSel.value = 'off';
            const srtStat = document.getElementById('rs-srt-status');
            if (srtStat) srtStat.textContent = '';
        }
        const dlBtn = document.getElementById('rs-dub-dl-mp3-btn');
        if (dlBtn) dlBtn.classList.add('hidden');
        const restBtn = document.getElementById('rs-dub-restore-btn');
        if (restBtn) restBtn.classList.add('hidden');
    }

    window.rsRunMultilingualDub = async function () {
        if (_rsDubBusy) return;
        const langSel = document.getElementById('rs-dub-lang-select');
        const targetLang = (langSel && langSel.value) || _rsDubLang || 'en';
        _rsDubLang = targetLang;
        const meta = RS_DUB_LANGUAGES.find(l => l.code === targetLang) || RS_DUB_LANGUAGES[1];

        if (!_rsScenes || _rsScenes.length === 0) {
            return rsToast('먼저 매물이나 릴스 씬을 구성해 주세요.');
        }

        // Refresh Korean backup whenever scenes are still in Korean (_rsDubAppliedLang === 'ko')
        // so edits made right before selecting another language in the dropdown are NEVER lost!
        if (!_rsDubOriginalSnapshot || _rsDubAppliedLang === 'ko') {
            _rsDubOriginalSnapshot = {
                scenes: _rsScenes.map(s => ({ ...s })),
                texts: { ..._rsTexts }
            };
        }

        const baseScenes = _rsDubOriginalSnapshot.scenes.map(s => ({ ...s }));
        const statusEl = document.getElementById('rs-dub-status');
        const btn = document.getElementById('rs-dub-run-btn');
        _rsDubBusy = true;
        if (btn) { btn.disabled = true; btn.textContent = `⏳ ${meta.flag} ${meta.name} 번역·더빙 생성 중...`; }
        if (statusEl) statusEl.textContent = `⏳ ${meta.flag} ${meta.name}(${meta.native}) 대본 번역 및 AI 더빙 MP3 생성 중...`;

        try {
            const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};
            let workingScenes = baseScenes.map(s => ({ ...s }));
            let trEngine = 'original';

            // 1) Translate narration + optional on-screen headlines/subtexts (non-legal scenes preserve statutory compliance!)
            if (targetLang !== 'ko') {
                const payloadTexts = [];
                const mapSlots = [];
                workingScenes.forEach((sc, idx) => {
                    payloadTexts.push(String(sc.script || '').trim());
                    mapSlots.push({ idx, field: 'script' });
                    if (_rsDubTranslateScreen && sc.type !== 'legal') {
                        payloadTexts.push(String(sc.headline || '').trim());
                        mapSlots.push({ idx, field: 'headline' });
                        payloadTexts.push(String(sc.subtext || '').trim());
                        mapSlots.push({ idx, field: 'subtext' });
                    }
                });

                const trResp = await fetch('/api/config?action=translate-dub', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', ...authHeaders },
                    body: JSON.stringify({
                        texts: payloadTexts,
                        targetLang,
                        sourceLang: 'ko'
                    })
                });
                const trJson = await trResp.json().catch(() => ({}));
                if (!trResp.ok || !trJson.ok || !Array.isArray(trJson.translations)) {
                    throw new Error(trJson.error || `번역 API 오류 (HTTP ${trResp.status})`);
                }
                trEngine = trJson.engine || 'google_free';
                mapSlots.forEach((slot, i) => {
                    const val = trJson.translations[i];
                    if (val) workingScenes[slot.idx][slot.field] = val;
                });
            }

            // Apply translated scenes and build synced SRT cues
            _rsScenes = workingScenes;
            _rsDubAppliedLang = targetLang;
            let cursor = 0;
            const dubbedCues = [];
            _rsScenes.forEach(sc => {
                const d = Number(sc.duration) || 3.5;
                const spk = String(sc.script || sc.headline || '').trim();
                if (spk) dubbedCues.push({ start: cursor, end: cursor + d, text: spk });
                cursor += d;
            });
            _rsSrtCues = dubbedCues;
            _rsSrtName = `dub_${targetLang}_${_rsPropNo || 'reels'}.srt`;
            _rsSrtDuration = cursor;
            _rsDubSrtOwned = true;
            // Prevent double overlapping text when screen headlines/subtexts are already translated;
            // show clean subtitle bar overlay only when keeping Korean slides with foreign dub!
            _rsSrtDisplayMode = (targetLang !== 'ko' && !_rsDubTranslateScreen) ? 'overlay' : 'off';
            const srtModeSel = document.getElementById('rs-srt-mode-select');
            if (srtModeSel) srtModeSel.value = _rsSrtDisplayMode;
            const srtStat = document.getElementById('rs-srt-status');
            if (srtStat) srtStat.textContent = `✅ ${meta.flag} ${meta.name} 번역 자막 동기화됨 (${dubbedCues.length}줄 · [📝 .SRT 내보내기] 가능)`;

            // 2) Synthesize real downloadable MP3 voiceover in Vercel-safe <=800-char batches
            const ttsBatches = [];
            let curRsBatch = '';
            _rsScenes.forEach(s => {
                const seg = String(s.script || '').trim();
                if (!seg) return;
                if (curRsBatch && (curRsBatch.length + seg.length + 2) > 800) {
                    ttsBatches.push(curRsBatch);
                    curRsBatch = seg;
                } else {
                    curRsBatch = curRsBatch ? `${curRsBatch}. ${seg}` : seg;
                }
            });
            if (curRsBatch) ttsBatches.push(curRsBatch);

            const rsByteParts = [];
            for (const bTxt of ttsBatches) {
                const ttsResp = await fetch('/api/config?action=tts-audio', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', ...authHeaders },
                    body: JSON.stringify({ text: bTxt, lang: targetLang })
                });
                const ttsJson = await ttsResp.json().catch(() => ({}));
                if (ttsResp.ok && ttsJson.ok && ttsJson.audioBase64) {
                    rsByteParts.push(rsBase64ToUint8Array(ttsJson.audioBase64));
                }
            }

            let audioAttached = false;
            if (rsByteParts.length) {
                const totalMp3Bytes = rsByteParts.reduce((s, a) => s + a.length, 0);
                const mp3Bytes = new Uint8Array(totalMp3Bytes);
                let mp3Off = 0;
                rsByteParts.forEach(a => { mp3Bytes.set(a, mp3Off); mp3Off += a.length; });
                const mp3Blob = new Blob([mp3Bytes], { type: 'audio/mpeg' });
                const mp3File = new File([mp3Blob], `dub_${targetLang}_${_rsPropNo || 'reels'}.mp3`, { type: 'audio/mpeg' });
                _rsDubLastAudioBlob = mp3Blob;
                _rsDubLastLang = targetLang;

                if (_rsAudioUrl) URL.revokeObjectURL(_rsAudioUrl);
                _rsAudioFile = mp3File;
                _rsAudioName = mp3File.name;
                _rsAudioUrl = URL.createObjectURL(mp3Blob);
                _rsAudioBuffer = null;
                _rsDubAudioOwned = true;

                try {
                    const AudioCtx = window.AudioContext || window.webkitAudioContext;
                    const tmpCtx = new AudioCtx();
                    _rsAudioBuffer = await tmpCtx.decodeAudioData(mp3Bytes.buffer.slice(0));
                    _rsAudioDuration = _rsAudioBuffer.duration || 0;
                    await tmpCtx.close();
                } catch (_) {}

                const audioEl = document.getElementById('rs-voice-preview-audio');
                if (audioEl) {
                    audioEl.src = _rsAudioUrl;
                    audioEl.classList.remove('hidden');
                }
                const aStat = document.getElementById('rs-audio-status');
                if (aStat) {
                    aStat.textContent = `✅ ${meta.flag} ${meta.name} AI 더빙 MP3 자동 연결됨 (${(_rsAudioDuration || 0).toFixed(1)}초 · 영상 렌더링 시 BGM과 자동 믹싱!)`;
                }
                if (_rsAutoSyncAudio && _rsAudioDuration >= 2) {
                    syncScenesToTargetDuration(_rsAudioDuration, false);
                    let c2 = 0;
                    _rsSrtCues = _rsScenes.map(sc => {
                        const d = Number(sc.duration) || 3.5;
                        const cue = { start: c2, end: c2 + d, text: String(sc.script || sc.headline || '').trim() };
                        c2 += d;
                        return cue;
                    }).filter(c => c.text);
                    _rsSrtDuration = c2;
                }
                audioAttached = true;
            }

            renderRsScenesList();
            updateScriptDurationHint();
            populateRsTtsVoices();
            renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.5);

            const dlAudioBtn = document.getElementById('rs-dub-dl-mp3-btn');
            if (dlAudioBtn) dlAudioBtn.classList.toggle('hidden', !audioAttached);
            const restoreBtn = document.getElementById('rs-dub-restore-btn');
            if (restoreBtn) restoreBtn.classList.toggle('hidden', targetLang === 'ko');

            if (statusEl) {
                statusEl.textContent = audioAttached
                    ? `✅ ${meta.flag} ${meta.name} 더빙 완성! (번역: ${trEngine} · 오디오 ${(_rsAudioDuration || 0).toFixed(1)}초 · 바로 [▶ 미리보기] 또는 [🔴 고화질 영상 생성] 가능!)`
                    : `✅ ${meta.flag} ${meta.name} 대본·자막 번역 완료! (아래 [🔊 무료 TTS 미리듣기]로 음성을 확인하세요)`;
            }
            rsToast(`🌍 ${meta.flag} ${meta.name} 다국어 더빙이 완성되어 영상 오디오에 자동 연결되었습니다!`);
        } catch (err) {
            if (statusEl) statusEl.textContent = `⚠️ 더빙 오류: ${err && err.message ? err.message : '알 수 없는 오류'}`;
            rsToast(`⚠️ 다국어 더빙 실패: ${err && err.message ? err.message : '오류'}`);
        } finally {
            _rsDubBusy = false;
            if (btn) { btn.disabled = false; btn.textContent = '🌍 선택 언어로 번역 + AI 더빙 생성'; }
        }
    };

    window.rsDownloadDubAudio = function () {
        if (!_rsDubLastAudioBlob) return rsToast('먼저 [🌍 선택 언어로 번역 + AI 더빙 생성]을 실행해 주세요.');
        const dlUrl = URL.createObjectURL(_rsDubLastAudioBlob);
        const a = document.createElement('a');
        a.href = dlUrl;
        a.download = `youtube_audio_${_rsDubLastLang}_${_rsPropNo || 'reels'}.mp3`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);
        rsToast(`🎵 유튜브 스튜디오 다국어 오디오 트랙(${_rsDubLastLang}.mp3)을 다운로드했습니다!`);
    };

    window.rsRestoreKoreanOriginal = function () {
        if (!_rsDubOriginalSnapshot) return rsToast('복원할 원본 한국어 데이터가 없습니다.');
        stopRsPlayback();
        _rsScenes = _rsDubOriginalSnapshot.scenes.map(s => ({ ...s }));
        _rsTexts = { ..._rsDubOriginalSnapshot.texts };
        _rsDubLang = 'ko';
        _rsDubAppliedLang = 'ko';
        // Cleanly detach foreign dubbed MP3 & SRT so restored Korean reel does NOT play Japanese/English audio!
        resetRsDubOwnedAssets();
        const sel = document.getElementById('rs-dub-lang-select');
        if (sel) sel.value = 'ko';
        populateRsTtsVoices();
        renderRsScenesList();
        updateScriptDurationHint();
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.5);
        const st = document.getElementById('rs-dub-status');
        if (st) st.textContent = '🇰🇷 한국어 원본 대본·화면 문구로 복원되었습니다 (다국어 오디오·자막도 안전 해제됨).';
        rsToast('🇰🇷 한국어 원본 릴스 내용으로 완전히 복원했습니다!');
    };

    window.rsStopAllAudio = function () {
        try { stopRsPlayback(); } catch (_) {}
        try { stopBgmAudition(); } catch (_) {}
        try {
            const aud = document.getElementById('rs-voice-preview-audio');
            if (aud) aud.pause();
        } catch (_) {}
        try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (_) {}
    };

    window.rsPreviewBrowserTts = function () {
        if (!('speechSynthesis' in window)) {
            return rsToast('이 브라우저는 음성 미리듣기를 지원하지 않습니다.');
        }
        window.speechSynthesis.cancel();
        const txt = getFullNarrationScript();
        if (!txt) return rsToast('읽어줄 나레이션 대본이 없습니다.');
        const meta = RS_DUB_LANGUAGES.find(l => l.code === _rsDubLang) || RS_DUB_LANGUAGES[0];
        const rate = parseFloat((document.getElementById('rs-tts-rate') || {}).value || '1.05') || 1.05;
        const utter = new SpeechSynthesisUtterance(txt);
        utter.lang = meta.bcp47 || 'ko-KR';
        utter.rate = rate;
        const selUri = (document.getElementById('rs-tts-voice') || {}).value || _rsTtsVoiceUri;
        const voices = getSpeechVoicesForLang(_rsDubLang);
        const chosen = voices.find(v => v.voiceURI === selUri) || voices[0];
        if (chosen) utter.voice = chosen;
        window.speechSynthesis.speak(utter);
        rsToast(`🔊 ${meta.flag} ${chosen ? chosen.name.split(' ')[0] : meta.name} 음성으로 미리 듣는 중입니다...`);
    };

    window.rsStopBrowserTts = function () {
        try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_) {}
    };

    window.rsHandleAudioUpload = async function (inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        if (_rsAudioUrl) URL.revokeObjectURL(_rsAudioUrl);
        _rsAudioFile = file;
        _rsAudioName = file.name;
        _rsAudioUrl = URL.createObjectURL(file);
        _rsAudioBuffer = null;

        const audioEl = document.getElementById('rs-voice-preview-audio');
        const infoEl = document.getElementById('rs-audio-status');
        if (infoEl) {
            infoEl.className = 'text-xs font-bold text-amber-200';
            infoEl.textContent = `⏳ "${_rsAudioName}" 오디오 분석 중...`;
        }

        // Decode with Web Audio first (works for .mp3, .wav, .m4a, .ogg, AND Vrew .mp4 audio!)
        let decodedDur = 0;
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
                const tmpCtx = new AudioCtx();
                const arr = await file.arrayBuffer();
                _rsAudioBuffer = await tmpCtx.decodeAudioData(arr.slice(0));
                decodedDur = _rsAudioBuffer.duration || 0;
                await tmpCtx.close();
            }
        } catch (_) {}

        const finishMeta = (durSec) => {
            _rsAudioDuration = durSec || 0;
            if (_rsAutoSyncAudio && _rsAudioDuration >= 2) {
                syncScenesToTargetDuration(_rsAudioDuration, _rsSrtCues.length >= 2);
            }
            if (infoEl) {
                infoEl.className = 'text-xs font-extrabold text-emerald-300';
                infoEl.textContent = `✅ 나레이션 연결됨: ${_rsAudioName} (${_rsAudioDuration.toFixed(1)}초)${_rsAutoSyncAudio ? ' · 영상 길이 자동 맞춤 완료!' : ''}`;
            }
            updateScriptDurationHint();
        };

        if (audioEl) {
            audioEl.src = _rsAudioUrl;
            audioEl.classList.remove('hidden');
            if (decodedDur > 0) {
                finishMeta(decodedDur);
            } else {
                audioEl.onloadedmetadata = () => finishMeta(audioEl.duration || 0);
            }
        } else if (decodedDur > 0) {
            finishMeta(decodedDur);
        }
        rsToast(`🎙️ "${file.name}" 나레이션이 연결되었습니다!`);
    };

    window.rsSyncDurationToAudio = function () {
        const target = Math.max(_rsAudioDuration || 0, _rsSrtDuration || 0);
        if (!target || target < 2 || _rsScenes.length === 0) {
            return rsToast('먼저 브루(Vrew)·VoiceStudio 음성 파일 또는 자막(.srt)을 업로드해 주세요.');
        }
        syncScenesToTargetDuration(target, _rsSrtCues.length >= 2);
        rsToast(`⏱️ 총 길이(${target.toFixed(1)}초)에 맞춰 ${_rsScenes.length}개 씬 시간을 딱 맞췄습니다!`);
    };

    window.rsClearUploadedAudio = function () {
        if (_rsAudioUrl) URL.revokeObjectURL(_rsAudioUrl);
        _rsAudioFile = null;
        _rsAudioUrl = '';
        _rsAudioDuration = 0;
        _rsAudioName = '';
        _rsAudioBuffer = null;
        const audioEl = document.getElementById('rs-voice-preview-audio');
        if (audioEl) { audioEl.src = ''; audioEl.classList.add('hidden'); }
        const infoEl = document.getElementById('rs-audio-status');
        if (infoEl) infoEl.textContent = '';
        const inp = document.getElementById('rs-audio-file-input');
        if (inp) inp.value = '';
        rsToast('업로드된 나레이션 오디오를 해제했습니다.');
    };

    // Vrew / SRT / VTT Subtitle Import Handlers
    window.rsHandleSrtUpload = function (inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const cues = parseSubtitleText(String(reader.result || ''));
            if (cues.length === 0) {
                rsToast('⚠️ 자막 타임코드를 찾지 못했습니다. 브루(Vrew)에서 내보낸 .srt 또는 .vtt 파일을 선택해 주세요.');
                return;
            }
            _rsSrtCues = cues;
            _rsSrtName = file.name;
            _rsSrtDuration = cues[cues.length - 1].end || 0;
            const targetDur = Math.max(_rsAudioDuration || 0, _rsSrtDuration);
            if (_rsAutoSyncAudio && targetDur >= 2) {
                syncScenesToTargetDuration(targetDur, true);
            }
            const statusEl = document.getElementById('rs-srt-status');
            if (statusEl) {
                statusEl.textContent = `✅ 브루 자막 로드됨: ${_rsSrtName} (${cues.length}줄 · ${_rsSrtDuration.toFixed(1)}초)`;
            }
            ensurePretendardCanvasFonts(cues.map(c => c.text).join(' ')).then(() => {
                renderPreviewFrame(Math.max(0.5, cues[0].start + 0.1));
            });
            rsToast(`📝 브루 자막 ${cues.length}줄(${_rsSrtDuration.toFixed(1)}초)이 영상과 동기화되었습니다!`);
        };
        reader.readAsText(file, 'utf-8');
    };

    window.rsSetSrtDisplayMode = function (mode) {
        _rsSrtDisplayMode = mode || 'overlay';
        const sampleT = _rsSrtCues.length > 0 ? (_rsSrtCues[0].start + 0.15) : (getSceneStartTime(_rsActiveSceneIdx) + 0.8);
        renderPreviewFrame(sampleT);
    };

    window.rsClearSrtSubtitles = function () {
        _rsSrtCues = [];
        _rsSrtName = '';
        _rsSrtDuration = 0;
        const statusEl = document.getElementById('rs-srt-status');
        if (statusEl) statusEl.textContent = '';
        const inp = document.getElementById('rs-srt-file-input');
        if (inp) inp.value = '';
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
        rsToast('불러온 브루 자막(.srt)을 해제했습니다.');
    };

    window.rsSetAutoSyncAudio = function (checked) {
        _rsAutoSyncAudio = Boolean(checked);
    };

    // BGM Preset, Custom Upload, Audition, and Live Volume Controls
    window.rsSelectBgmPreset = function (presetId) {
        stopBgmAudition();
        _rsBgmPreset = presetId || 'none';
        if (_rsBgmPreset !== 'none' && _rsBgmCustomFile) {
            // Switching preset clears custom file override only if user chose preset explicitly
            _rsBgmCustomFile = null;
            _rsBgmCustomName = '';
            _rsBgmCustomDuration = 0;
            _rsBgmCustomBuffer = null;
            const st = document.getElementById('rs-bgm-status');
            if (st) st.textContent = '';
            const inp = document.getElementById('rs-bgm-file-input');
            if (inp) inp.value = '';
        }
        const preset = RS_BGM_PRESETS.find(p => p.id === _rsBgmPreset);
        rsToast(preset && preset.id !== 'none'
            ? `🎵 무료 배경음악 "${preset.label}" 적용 (영상 끝에 자동 페이드아웃)`
            : '🔇 배경음악을 해제했습니다.');
    };

    window.rsHandleBgmUpload = async function (inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        stopBgmAudition();
        _rsBgmCustomFile = file;
        _rsBgmCustomName = file.name;
        _rsBgmCustomBuffer = null;
        const statusEl = document.getElementById('rs-bgm-status');
        if (statusEl) statusEl.textContent = `⏳ "${file.name}" 음악 파일 불러오는 중...`;
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            const tmpCtx = new AudioCtx();
            const arr = await file.arrayBuffer();
            _rsBgmCustomBuffer = await tmpCtx.decodeAudioData(arr.slice(0));
            _rsBgmCustomDuration = _rsBgmCustomBuffer.duration || 0;
            await tmpCtx.close();
            if (statusEl) {
                statusEl.textContent = `✅ 내 음악 연결됨: ${_rsBgmCustomName} (${_rsBgmCustomDuration.toFixed(1)}초 · 영상 길이에 맞춰 자동 종료/페이드아웃)`;
            }
            rsToast(`🎵 내 배경음악 "${file.name}"이 연결되었습니다!`);
        } catch (err) {
            _rsBgmCustomFile = null;
            _rsBgmCustomName = '';
            _rsBgmCustomBuffer = null;
            if (statusEl) statusEl.textContent = '⚠️ 지원하지 않는 음악 파일 형식입니다. (.mp3 / .wav / .m4a 권장)';
            rsToast('⚠️ 음악 파일을 디코딩할 수 없습니다. MP3 또는 WAV 파일로 올려주세요.');
        }
    };

    window.rsClearCustomBgm = function () {
        stopBgmAudition();
        _rsBgmCustomFile = null;
        _rsBgmCustomName = '';
        _rsBgmCustomDuration = 0;
        _rsBgmCustomBuffer = null;
        const statusEl = document.getElementById('rs-bgm-status');
        if (statusEl) statusEl.textContent = '';
        const inp = document.getElementById('rs-bgm-file-input');
        if (inp) inp.value = '';
        rsToast('업로드한 배경음악을 해제했습니다. 선택된 무료 내장 BGM이 적용됩니다.');
    };

    window.rsToggleBgmAudition = async function () {
        if (_rsBgmAuditionPlaying) {
            stopBgmAudition();
            return;
        }
        stopRsPlayback();
        const btn = document.getElementById('rs-bgm-audition-btn');
        if (!_rsBgmCustomFile && (!_rsBgmPreset || _rsBgmPreset === 'none')) {
            return rsToast('먼저 무료 BGM을 선택하거나 내 음악 파일을 올려주세요.');
        }
        try {
            if (btn) btn.textContent = '⏳ BGM 준비 중...';
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            _rsBgmAuditionCtx = new AudioCtx();
            if (_rsBgmAuditionCtx.state === 'suspended') await _rsBgmAuditionCtx.resume();
            const buf = await getActiveBgmBuffer(_rsBgmAuditionCtx);
            if (!buf) { stopBgmAudition(); return; }

            const src = _rsBgmAuditionCtx.createBufferSource();
            src.buffer = buf;
            src.loop = true;
            const gain = _rsBgmAuditionCtx.createGain();
            gain.gain.value = Math.max(0.12, _rsBgmVol);
            src.connect(gain);
            gain.connect(_rsBgmAuditionCtx.destination);
            src.start(0);
            _rsBgmAuditionSrc = src;
            _rsBgmAuditionPlaying = true;
            if (btn) btn.textContent = '⏹ BGM 정지';
        } catch (err) {
            stopBgmAudition();
            rsToast('BGM 미리듣기를 시작할 수 없습니다.');
        }
    };

    window.rsSetVoiceVolume = function (pct) {
        const v = Math.max(0, Math.min(150, Number(pct) || 0));
        _rsVoiceVol = v / 100;
        const lbl = document.getElementById('rs-voice-vol-val');
        if (lbl) lbl.textContent = `${Math.round(v)}%`;
        if (_rsLiveVoiceGain && _rsLiveAudioCtx) {
            try { _rsLiveVoiceGain.gain.setTargetAtTime(_rsVoiceVol, _rsLiveAudioCtx.currentTime, 0.04); } catch (_) {}
        }
    };

    window.rsSetBgmVolume = function (pct) {
        const v = Math.max(0, Math.min(100, Number(pct) || 0));
        _rsBgmVol = v / 100;
        const lbl = document.getElementById('rs-bgm-vol-val');
        if (lbl) lbl.textContent = `${Math.round(v)}%`;
        if (_rsLiveBgmGain && _rsLiveAudioCtx) {
            try {
                _rsLiveBgmGain.gain.setTargetAtTime(computeEffectiveBgmGain(Boolean(_rsAudioFile)), _rsLiveAudioCtx.currentTime, 0.04);
            } catch (_) {}
        }
    };

    window.rsSetBgmAutoDuck = function (checked) {
        _rsBgmAutoDuck = Boolean(checked);
        if (_rsLiveBgmGain && _rsLiveAudioCtx) {
            try {
                _rsLiveBgmGain.gain.setTargetAtTime(computeEffectiveBgmGain(Boolean(_rsAudioFile)), _rsLiveAudioCtx.currentTime, 0.05);
            } catch (_) {}
        }
    };

    // Global Fixed Texts Edit & Reset Handlers (100% Editable Text Control)
    let _rsGlobalTextFontTimer = null;
    window.rsEditGlobalText = function (key, val) {
        if (!(key in _rsTexts)) return;
        _rsTexts[key] = String(val == null ? '' : val);
        _rsTextsDirty[key] = true;
        // Keep legal scene headline synchronized with officeName
        if (key === 'officeName') {
            const legalSc = _rsScenes.find(s => s.type === 'legal');
            if (legalSc) legalSc.headline = _rsTexts.officeName;
        }
        updateRsCompliancePanel();
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
        if (String(val || '').trim()) {
            clearTimeout(_rsGlobalTextFontTimer);
            _rsGlobalTextFontTimer = setTimeout(() => {
                ensurePretendardCanvasFonts(val).then(() => renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8));
            }, 250);
        }
    };

    window.rsResetGlobalTexts = function () {
        refreshAutoRsTexts(true);
        const legalSc = _rsScenes.find(s => s.type === 'legal');
        if (legalSc) legalSc.headline = _rsTexts.officeName;
        updateRsCompliancePanel();
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
        rsToast('↺ 영상 고정 문구를 기본값으로 복원했습니다.');
    };

    window.rsSwitchGlobalTextsKorean = function () {
        const isRe = _rsMode === 'realestate';
        _rsTexts.brandTop = isRe ? '최가네부동산' : '추천 PICK';
        _rsTexts.eyebrowSub = isRe ? `최가네부동산${_rsPropNo ? ' · 매물번호 ' + _rsPropNo : ''}` : '핵심 추천 포인트';
        _rsTexts.legalEyebrow = '매물 공식 상세 스펙';
        _rsTextsDirty.brandTop = true;
        _rsTextsDirty.eyebrowSub = true;
        _rsTextsDirty.legalEyebrow = true;
        syncRsGlobalTextInputs();
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
        ensurePretendardCanvasFonts(_rsTexts.brandTop + ' ' + _rsTexts.eyebrowSub + ' ' + _rsTexts.legalEyebrow)
            .then(() => renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8));
        rsToast('🇰🇷 영문 고정 문구(CHOI REAL ESTATE 등)를 한글로 전환했습니다!');
    };

    window.rsCopyHyperFramesSpec = function () {
        const qCfg = RS_QUALITIES[_rsQuality] || RS_QUALITIES.fhd;
        const spec = {
            format: '9:16',
            fps: 30,
            resolution: `${qCfg.w}x${qCfg.h}`,
            videoBitrate: qCfg.bps,
            theme: _rsTheme,
            motionStyle: _rsMotionStyle,
            bgm: _rsBgmCustomName || _rsBgmPreset,
            volumes: { voice: Math.round(_rsVoiceVol * 100) + '%', bgm: Math.round(_rsBgmVol * 100) + '%' },
            texts: _rsTexts,
            font: 'Pretendard',
            palette: { navy: '#0B2545', primary: '#003891', champagneGold: '#E8C574' },
            scenes: _rsScenes
        };
        rsCopy(JSON.stringify(spec, null, 2), '🎬 HyperFrames CLI용 씬 설계 JSON이 복사되었습니다!');
    };

    // =========================================================================
    // VISUAL IDENTITY & STYLE SYSTEM PERSISTENCE (Wbrye-4mEuE: Reuse Across Videos)
    // =========================================================================
    function loadSavedRsStyleSystem() {
        try {
            const raw = localStorage.getItem(RS_STYLE_STORAGE_KEY);
            if (!raw) return false;
            const saved = JSON.parse(raw);
            if (!saved || typeof saved !== 'object') return false;
            if (saved.theme && RS_THEMES.some(t => t.id === saved.theme)) _rsTheme = saved.theme;
            if (saved.motionStyle && RS_MOTION_STYLES.some(m => m.id === saved.motionStyle)) _rsMotionStyle = saved.motionStyle;
            if (saved.mascot && RS_MASCOTS.some(m => m.id === saved.mascot)) _rsMascot = saved.mascot;
            if (saved.quality && RS_QUALITIES[saved.quality]) _rsQuality = saved.quality;
            if (saved.photoFit === 'smart' || saved.photoFit === 'wide_pan' || saved.photoFit === 'cover') _rsPhotoFit = saved.photoFit;
            if (typeof saved.panSpeed === 'number' && isFinite(saved.panSpeed)) _rsPanSpeed = Math.max(0.2, Math.min(2.0, saved.panSpeed));
            if (saved.photoOrder === 'original' || saved.photoOrder === 'portrait_first' || saved.photoOrder === 'landscape_first') _rsPhotoOrder = saved.photoOrder;
            if (saved.bgmPreset && RS_BGM_PRESETS.some(b => b.id === saved.bgmPreset)) _rsBgmPreset = saved.bgmPreset;
            if (typeof saved.voiceVol === 'number' && isFinite(saved.voiceVol)) _rsVoiceVol = Math.max(0, Math.min(1.5, saved.voiceVol));
            if (typeof saved.bgmVol === 'number' && isFinite(saved.bgmVol)) _rsBgmVol = Math.max(0, Math.min(1.0, saved.bgmVol));
            if (typeof saved.bgmAutoDuck === 'boolean') _rsBgmAutoDuck = saved.bgmAutoDuck;
            if (saved.srtDisplayMode && ['overlay', 'replace_sub', 'off'].includes(saved.srtDisplayMode)) _rsSrtDisplayMode = saved.srtDisplayMode;
            if (saved.customTexts && typeof saved.customTexts === 'object') {
                Object.keys(saved.customTexts).forEach(k => {
                    if (Object.prototype.hasOwnProperty.call(_rsTexts, k)) {
                        _rsTexts[k] = String(saved.customTexts[k] == null ? '' : saved.customTexts[k]);
                        _rsTextsDirty[k] = true;
                    }
                });
            }
            return true;
        } catch (_) {
            return false;
        }
    }

    window.rsSaveStyleSystem = function () {
        const customTexts = {};
        Object.keys(_rsTextsDirty).forEach(k => {
            if (_rsTextsDirty[k] && Object.prototype.hasOwnProperty.call(_rsTexts, k)) {
                customTexts[k] = _rsTexts[k];
            }
        });
        const payload = {
            theme: _rsTheme,
            motionStyle: _rsMotionStyle,
            mascot: _rsMascot,
            quality: _rsQuality,
            photoFit: _rsPhotoFit,
            panSpeed: _rsPanSpeed,
            photoOrder: _rsPhotoOrder,
            bgmPreset: _rsBgmPreset,
            voiceVol: _rsVoiceVol,
            bgmVol: _rsBgmVol,
            bgmAutoDuck: _rsBgmAutoDuck,
            srtDisplayMode: _rsSrtDisplayMode,
            customTexts,
            savedAt: new Date().toISOString()
        };
        try {
            localStorage.setItem(RS_STYLE_STORAGE_KEY, JSON.stringify(payload));
            const stEl = document.getElementById('rs-style-saved-pill');
            if (stEl) {
                stEl.textContent = '✓ 스타일 시스템 저장됨';
                stEl.className = 'text-[10.5px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full';
            }
            rsToast('💾 내 스타일 시스템이 저장되었습니다! 다음 매물 제작 시에도 자동 적용됩니다.');
        } catch (_) {
            rsToast('브라우저 저장 공간이 부족하여 스타일을 저장할 수 없습니다.');
        }
    };

    window.rsResetStyleSystem = function () {
        try { localStorage.removeItem(RS_STYLE_STORAGE_KEY); } catch (_) {}
        try { localStorage.removeItem('choi_reels_pan_speed_v1'); } catch (_) {}
        if (typeof stopBgmAudition === 'function') {
            try { stopBgmAudition(); } catch (_) {}
        }
        _rsTheme = 'editorial';
        _rsMotionStyle = 'editorial_reveal';
        _rsMascot = 'none';
        _rsQuality = 'fhd';
        _rsPhotoFit = 'smart';
        _rsPanSpeed = 0.6;
        _rsPhotoOrder = 'original';
        _rsBgmPreset = 'lofi_lounge';
        _rsVoiceVol = 1.0;
        _rsBgmVol = 0.18;
        _rsBgmAutoDuck = true;
        _rsSrtDisplayMode = 'overlay';
        refreshAutoRsTexts(true);
        const qSel = document.getElementById('rs-quality-select'); if (qSel) qSel.value = _rsQuality;
        const pfSel = document.getElementById('rs-photofit-select'); if (pfSel) pfSel.value = _rsPhotoFit;
        syncRsPanSpeedUi();
        const poSel = document.getElementById('rs-photo-order-select'); if (poSel) poSel.value = _rsPhotoOrder;
        if (_rsPhotos.length > 0) {
            _rsPhotos = rsSortPhotosByOrder(_rsPhotos, _rsPhotoOrder);
            renderRsPhotoStrip();
        }
        const mSel = document.getElementById('rs-motion-select'); if (mSel) mSel.value = _rsMotionStyle;
        const mcSel = document.getElementById('rs-mascot-select'); if (mcSel) mcSel.value = _rsMascot;
        const bgmSel = document.getElementById('rs-bgm-preset-select'); if (bgmSel) bgmSel.value = _rsBgmPreset;
        const duckChk = document.getElementById('rs-autoduck-chk'); if (duckChk) duckChk.checked = true;
        const srtSel = document.getElementById('rs-srt-mode-select'); if (srtSel) srtSel.value = 'overlay';
        const vv = document.getElementById('rs-voice-vol'); if (vv) vv.value = '100';
        const vvl = document.getElementById('rs-voice-vol-val'); if (vvl) vvl.textContent = '100%';
        const bv = document.getElementById('rs-bgm-vol'); if (bv) bv.value = '18';
        const bvl = document.getElementById('rs-bgm-vol-val'); if (bvl) bvl.textContent = '18%';
        const stEl = document.getElementById('rs-style-saved-pill');
        if (stEl) {
            stEl.textContent = '기본 프리셋';
            stEl.className = 'text-[10.5px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full';
        }
        window.rsSetTheme('editorial');
        rsToast('↺ 스타일 시스템을 기본값으로 초기화했습니다.');
    };

    window.rsSetMotionStyle = function (motionId) {
        if (!RS_MOTION_STYLES.some(m => m.id === motionId)) return;
        _rsMotionStyle = motionId;
        const mSel = document.getElementById('rs-motion-select');
        if (mSel && mSel.value !== motionId) mSel.value = motionId;
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.85);
    };

    window.rsSetMascot = function (mascotId) {
        if (!RS_MASCOTS.some(m => m.id === mascotId)) return;
        _rsMascot = mascotId;
        const mcSel = document.getElementById('rs-mascot-select');
        if (mcSel && mcSel.value !== mascotId) mcSel.value = mascotId;
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.85);
    };

    window.rsApplyViralPreset = function (presetId) {
        if (!Array.isArray(_rsScenes) || _rsScenes.length === 0) return;
        const nonLegal = _rsScenes.filter(sc => sc.type !== 'legal');
        if (presetId === 'ranking') {
            window.rsSetTheme('cream_ranking');
            window.rsSetMotionStyle('coral_pill');
            window.rsSetMascot('mochi');
            if (nonLegal[0]) nonLegal[0].shotRecipe = 'ranking_board';
            if (nonLegal[1]) nonLegal[1].shotRecipe = 'big_stat_counter';
            if (nonLegal.length >= 3) nonLegal[nonLegal.length - 1].shotRecipe = 'comment_dm_cta';
            renderRsScenesList();
            renderPreviewFrame(getSceneStartTime(0) + 0.9);
            rsToast('🏆 크림 랭킹 쇼츠 + 찹쌀떡 리액터 + 코랄 강조 자막 프리셋이 적용되었습니다! (법정 씬 유지)');
        } else if (presetId === 'dm_cta') {
            window.rsSetTheme('cream_ranking');
            window.rsSetMotionStyle('coral_pill');
            window.rsSetMascot('broker');
            if (nonLegal[0]) nonLegal[0].shotRecipe = 'speed_lines_hook';
            const lastNonLegal = nonLegal[nonLegal.length - 1];
            if (lastNonLegal) {
                lastNonLegal.shotRecipe = 'comment_dm_cta';
                const kw = _rsPropNo || '자료';
                if (!/댓글/.test(String(lastNonLegal.headline || ''))) {
                    lastNonLegal.headline = `댓글에 "${kw}" 남기면\n브리핑 DM 발송`;
                }
            }
            renderRsScenesList();
            const targetIdx = lastNonLegal ? _rsScenes.indexOf(lastNonLegal) : 0;
            _rsActiveSceneIdx = Math.max(0, targetIdx);
            renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.9);
            rsToast('💬 댓글→DM 자동응답 CTA + 최가네 소장님 캐릭터 프리셋이 적용되었습니다!');
        } else if (presetId === 'explainer') {
            window.rsSetTheme('black_explainer');
            window.rsSetMotionStyle('bang_whip');
            window.rsSetMascot('robot');
            if (nonLegal[0]) nonLegal[0].shotRecipe = 'whisper_focus';
            if (nonLegal[1]) nonLegal[1].shotRecipe = 'split_compare';
            if (nonLegal.length >= 3) nonLegal[nonLegal.length - 1].shotRecipe = 'big_stat_counter';
            renderRsScenesList();
            renderPreviewFrame(getSceneStartTime(0) + 0.9);
            rsToast('🌌 블랙 익스플레이너 + 뱅 모션 키네틱 휩 프리셋이 적용되었습니다!');
        }
    };

    // =========================================================================
    // UI MOUNTING & SCENE EDITOR
    // =========================================================================
    async function mountReelsStudioTool(containerId) {
        const root = document.getElementById(containerId);
        if (!root) return;
        const hasSavedStyle = loadSavedRsStyleSystem();
        await ensureRsPostsLoaded();

        const themeButtonsHtml = RS_THEMES.map(th => {
            const active = th.id === _rsTheme;
            return `<button type="button" id="rs-theme-${th.id}" onclick="window.rsSetTheme('${th.id}')" title="${rsEsc(th.desc)}" class="px-2.5 py-2 rounded-xl border text-left transition cursor-pointer min-w-0 flex items-center gap-1.5 ${active ? 'border-[#003891] bg-[#0B2545] text-white shadow-xs' : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'}">
                <span class="w-2 h-2 rounded-full shrink-0" style="background:${rsEsc(th.dot || '#E8C574')}"></span>
                <span class="text-[11px] font-black truncate">${rsEsc(th.label)}</span>
            </button>`;
        }).join('');

        const activeThemeObj = RS_THEMES.find(th => th.id === _rsTheme) || RS_THEMES[0];

        const motionOptionsHtml = RS_MOTION_STYLES.map(m =>
            `<option value="${rsEsc(m.id)}" ${m.id === _rsMotionStyle ? 'selected' : ''}>${rsEsc(m.label)}</option>`
        ).join('');

        const mascotOptionsHtml = RS_MASCOTS.map(m =>
            `<option value="${rsEsc(m.id)}" ${m.id === _rsMascot ? 'selected' : ''}>${rsEsc(m.label)}</option>`
        ).join('');

        const bgmOptionsHtml = RS_BGM_PRESETS.map(p =>
            `<option value="${rsEsc(p.id)}" ${p.id === _rsBgmPreset ? 'selected' : ''}>${rsEsc(p.label)}</option>`
        ).join('');

        const qualityOptionsHtml = Object.entries(RS_QUALITIES).map(([qid, cfg]) =>
            `<option value="${rsEsc(qid)}" ${qid === _rsQuality ? 'selected' : ''}>${rsEsc(cfg.label)}</option>`
        ).join('');

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-5 overflow-x-hidden">
                <!-- Header -->
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-1.5 mb-1">
                            <span class="inline-flex flex-wrap items-center gap-1 px-2.5 py-0.5 rounded-xl sm:rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-black">
                                <span>🎬 Full HD/2K · 🎙️ 브루/VoiceStudio · 🎵 BGM 믹서</span>
                                <span>·</span>
                                <span>0원</span>
                            </span>
                            <span id="rs-font-status" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-bold">Pretendard 로딩 중...</span>
                        </div>
                        <h3 class="font-black text-base sm:text-lg text-[#0B2545] dark:text-white">
                            매물 · 공구 9:16 고화질 릴스/쇼츠 스튜디오 (스타일 시스템 · 브루 · BGM · 전체 편집)
                        </h3>
                        <p class="text-xs text-slate-500 mt-0.5">
                            1080×1920 Full HD(2K 지원) · 15종 통일 Pretendard 테마(카드뉴스·보관함 100% 연동) · 키네틱/형광펜 자막 모션 · 내 스타일 시스템 자동 재사용 · 브루 AI 목소리/자막 싱크 · BGM 믹싱까지 1클릭 완성!
                        </p>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                        <select id="rs-quality-select" onchange="window.rsSetQuality(this.value)" class="rounded-xl border-slate-300 bg-slate-50 text-xs font-extrabold py-2 px-3">
                            ${qualityOptionsHtml}
                        </select>
                        <select id="rs-photofit-select" onchange="window.rsSetPhotoFit(this.value)" class="rounded-xl border-slate-300 bg-slate-50 text-xs font-extrabold py-2 px-2.5 max-w-full" title="가로 매물 사진을 스마트 블러 또는 와이드 파노라마 훑기로 자동 변환합니다">
                            <option value="smart" ${_rsPhotoFit === 'smart' ? 'selected' : ''}>✨ 스마트 블러 (가로=초선명 맞춤 · 권장)</option>
                            <option value="wide_pan" ${_rsPhotoFit === 'wide_pan' ? 'selected' : ''}>🎥 와이드 파노라마 훑기 (가로=풀화면 좌↔우)</option>
                            <option value="cover" ${_rsPhotoFit === 'cover' ? 'selected' : ''}>📐 세로 꽉 채우기 (중앙 크롭)</option>
                        </select>
                        <button type="button" onclick="window.rsSaveToMediaLibrary()" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer shadow-xs" title="현재 릴스 대본·자막·테마를 홈페이지 카드·릴스 보관함에 저장합니다">💾 보관함 저장</button>
                        <button type="button" onclick="window.rsCopyHyperFramesSpec()" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer">📋 JSON</button>
                    </div>
                </div>

                <!-- Mode Selector -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button type="button" id="rs-mode-realestate" onclick="window.rsSetMode('realestate')" class="p-3 rounded-xl border-2 border-[#0B2545] bg-[#0B2545] text-white text-left cursor-pointer transition min-w-0">
                        <div class="font-black text-xs sm:text-sm">🏢 최가네 매물 9:16 릴스 (표시광고법 자동 준수)</div>
                        <div class="text-[11px] opacity-85 mt-0.5">매물 DB 사진·스펙 1초 불러오기 + 마지막 씬 법정 18종·등록번호 자동 삽입</div>
                    </button>
                    <button type="button" id="rs-mode-commerce" onclick="window.rsSetMode('commerce')" class="p-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left cursor-pointer transition min-w-0">
                        <div class="font-black text-xs sm:text-sm">🛒 이커머스 · SNS 공구 9:16 릴스 (사진 업로드)</div>
                        <div class="text-[11px] text-slate-500 mt-0.5">제품 사진 업로드 + 1점 리뷰 훅 + 댓글 "링크" 자동 DM 유도 릴스 제작</div>
                    </button>
                </div>

                <!-- Main Grid -->
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <!-- Left: Source, Scene Editor, Global Text Editor, Audio/BGM/Vrew Mixer (7 cols) -->
                    <div class="lg:col-span-7 space-y-4 min-w-0">
                        <!-- Real Estate Picker -->
                        <div id="rs-re-picker" class="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
                            <label class="block text-xs font-black text-[#003891]">1. 최가네 매물 선택 (실사진 &amp; 법정 18종 자동 로드)</label>
                            <div class="flex gap-1.5">
                                <input type="text" id="rs-post-search" oninput="window.rsFilterPosts()" placeholder="매물번호·동네·제목 검색 (예: 1847, 두산동)..." class="flex-1 min-w-0 rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                            </div>
                            <select id="rs-post-select" onchange="window.rsSelectPost(this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2.5"></select>
                        </div>

                        <!-- Photo Upload / Pool -->
                        <div class="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <span class="text-xs font-black text-[#0B2545]">🖼️ 사용 사진 (<span id="rs-photo-count">0</span>장<span id="rs-photo-ori-summary" class="text-slate-500 font-bold"></span>)</span>
                                <div class="flex flex-wrap items-center gap-1.5">
                                    <select id="rs-photo-order-select" onchange="window.rsSetPhotoOrder(this.value)" class="rounded-lg border-slate-300 bg-white text-[11px] font-extrabold py-1.5 px-2" title="가로·세로 사진 배치 순서 선택">
                                        <option value="original" ${_rsPhotoOrder === 'original' ? 'selected' : ''}>📋 원본 순서</option>
                                        <option value="portrait_first" ${_rsPhotoOrder === 'portrait_first' ? 'selected' : ''}>📱 세로 우선</option>
                                        <option value="landscape_first" ${_rsPhotoOrder === 'landscape_first' ? 'selected' : ''}>🖥️ 가로 우선</option>
                                    </select>
                                    <button type="button" onclick="window.rsOpenPhotoEnhancer()" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-700 text-xs font-black cursor-pointer" title="100% 영구 무료 브라우저 1클릭 매물 사진 자동 보정 (밝기·역광·색감·수평·선명도)">
                                        ✨ 0원 사진 보정
                                    </button>
                                    <button type="button" onclick="window.rsOpenNanoBanana()" class="px-2.5 py-1.5 rounded-lg bg-yellow-300 hover:bg-yellow-400 text-slate-950 border border-amber-400 text-xs font-black cursor-pointer" title="0원 구글 나노 바나나 3로 현장 사진 정리 · 9:16 세로 확장 · 가상 인테리어·간판 시안 생성">
                                        🍌 나노바나나3 보정·시안
                                    </button>
                                    <label class="px-3 py-1.5 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer">
                                        + 사진 올리기
                                        <input type="file" accept="image/*" multiple onchange="window.rsUploadPhotos(this)" class="hidden" />
                                    </label>
                                </div>
                            </div>
                            <div id="rs-photo-strip" class="flex gap-2 overflow-x-auto pb-1"></div>
                        </div>

                        <!-- Compliance Status -->
                        <div id="rs-compliance-box"></div>

                        <!-- Scene Timeline Editor -->
                        <div class="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <span class="text-xs font-black text-[#0B2545]">🎞️ 씬별 자막 · 시간 · 나레이션 대본 편집 (클릭 시 우측 미리보기 연동)</span>
                                <button type="button" onclick="window.rsAddScene()" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-extrabold cursor-pointer">+ 씬 추가</button>
                            </div>
                            <!-- Editorial Writer Engine Bar (AI 말투 제거 · 0원 기본) -->
                            <div id="rs-writer-bar" class="bg-gradient-to-b from-blue-50/70 to-indigo-50/50 border border-blue-200 rounded-xl p-2.5 space-y-2 min-w-0">
                                <div class="flex flex-wrap items-center justify-between gap-1.5">
                                    <span class="text-[11.5px] font-black text-[#0B2545]">✍️ 작가급 대본·자막 엔진</span>
                                    <span class="text-[10px] font-extrabold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">AI 말투 제거 · 0원 기본</span>
                                </div>
                                <div id="rs-writer-tones" class="flex flex-wrap gap-1.5">
                                    <button type="button" data-rs-tone="column" onclick="window.rsSetWriterStyle('column')" class="flex-1 min-w-[106px] px-2.5 py-1.5 rounded-lg border text-[11px] font-extrabold cursor-pointer transition whitespace-nowrap ${_rsWriterStyle === 'column' ? 'bg-[#0B2545] border-[#0B2545] text-white' : 'bg-white border-slate-300 text-slate-700 hover:border-[#003891]'}">✍️ 담백 칼럼형</button>
                                    <button type="button" data-rs-tone="numbers" onclick="window.rsSetWriterStyle('numbers')" class="flex-1 min-w-[106px] px-2.5 py-1.5 rounded-lg border text-[11px] font-extrabold cursor-pointer transition whitespace-nowrap ${_rsWriterStyle === 'numbers' ? 'bg-[#0B2545] border-[#0B2545] text-white' : 'bg-white border-slate-300 text-slate-700 hover:border-[#003891]'}">📊 숫자 브리핑형</button>
                                    <button type="button" data-rs-tone="story" onclick="window.rsSetWriterStyle('story')" class="flex-1 min-w-[106px] px-2.5 py-1.5 rounded-lg border text-[11px] font-extrabold cursor-pointer transition whitespace-nowrap ${_rsWriterStyle === 'story' ? 'bg-[#0B2545] border-[#0B2545] text-white' : 'bg-white border-slate-300 text-slate-700 hover:border-[#003891]'}">🏡 현장 스토리형</button>
                                </div>
                                <div class="flex flex-wrap items-center gap-1.5">
                                    <button type="button" onclick="window.rsRewriteEditorialScenes()" class="flex-1 min-w-[115px] px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 border border-blue-200 text-[#0B2545] text-[11px] font-extrabold cursor-pointer" title="선택한 작가 톤으로 1~4번 씬 자막과 구어체 나레이션을 다시 구성합니다 (사진·법정 씬 유지)">✍️ 작가 톤 다시 쓰기</button>
                                    <button type="button" onclick="window.rsStripAiToneAllScenes()" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-800 text-[11px] font-extrabold cursor-pointer" title="현재 입력된 자막·대본에서 AI 상투어와 어색한 표현만 깔끔히 제거합니다">🧹 AI 말투 빼기</button>
                                    <button type="button" id="rs-ai-polish-btn" onclick="window.rsAiPolishScenes()" class="flex-1 min-w-[115px] px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-[#0B2545] to-[#003891] hover:opacity-95 text-white text-[11px] font-extrabold cursor-pointer" title="Gemini 에디터로 AI 말투 없이 자막·나레이션을 한 번 더 정교하게 다듬습니다 (한도 초과 시 로컬 폴백)">✨ AI 정교 다듬기</button>
                                </div>
                            </div>
                            <div id="rs-scenes-list" class="space-y-2.5 max-h-[420px] overflow-y-auto pr-1"></div>
                        </div>

                        <!-- 100% Editable Global Fixed Texts Panel (Open by default so CHOI REAL ESTATE etc. are immediately editable!) -->
                        <details open class="bg-amber-50/40 rounded-xl border-2 border-amber-200 p-3.5 group">
                            <summary class="cursor-pointer flex flex-wrap items-center justify-between gap-2 list-none select-none">
                                <span class="text-xs font-black text-[#0B2545]">✏️ 상단 영문(CHOI REAL ESTATE) · 하단 서명 · 연락처 · 법정 씬 전체 수정</span>
                                <span class="text-[11px] font-bold text-[#003891]">접기/펼치기 ▾</span>
                            </summary>
                            <div class="mt-3 pt-3 border-t border-amber-200/80 space-y-3">
                                <div class="flex flex-wrap items-center justify-between gap-2">
                                    <span class="text-[11px] text-slate-600 font-semibold">글자를 지우면(빈칸) 영상에서 깔끔하게 숨겨집니다 · 수정 즉시 우측 미리보기 반영</span>
                                    <div class="flex flex-wrap items-center gap-1.5">
                                        <button type="button" onclick="window.rsSwitchGlobalTextsKorean()" class="px-2.5 py-1 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-[11px] font-black cursor-pointer">🇰🇷 영문 → 한글 전환</button>
                                        <button type="button" onclick="window.rsResetGlobalTexts()" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-extrabold text-slate-700 cursor-pointer">↺ 기본값 복원</button>
                                    </div>
                                </div>
                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <label class="block space-y-1">
                                        <span class="text-[10.5px] font-extrabold text-slate-700">상단 브랜드 문구 (CHOI REAL ESTATE · 화이트/페이퍼/아이보리)</span>
                                        <input type="text" id="rs-txt-brandTop" value="${rsEsc(_rsTexts.brandTop)}" oninput="window.rsEditGlobalText('brandTop', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-1.5" />
                                    </label>
                                    <label class="block space-y-1">
                                        <span class="text-[10.5px] font-extrabold text-slate-700">메인 제목 위 소제목 (CHOI REAL ESTATE · NO.xxxx)</span>
                                        <input type="text" id="rs-txt-eyebrowSub" value="${rsEsc(_rsTexts.eyebrowSub)}" oninput="window.rsEditGlobalText('eyebrowSub', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-1.5" />
                                    </label>
                                    <label class="block space-y-1">
                                        <span class="text-[10.5px] font-extrabold text-slate-700">하단 왼쪽 서명 (사무소·등록번호)</span>
                                        <input type="text" id="rs-txt-footerLeft" value="${rsEsc(_rsTexts.footerLeft)}" oninput="window.rsEditGlobalText('footerLeft', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-1.5" />
                                    </label>
                                    <label class="block space-y-1">
                                        <span class="text-[10.5px] font-extrabold text-slate-700">하단 오른쪽 연락처</span>
                                        <input type="text" id="rs-txt-footerRight" value="${rsEsc(_rsTexts.footerRight)}" oninput="window.rsEditGlobalText('footerRight', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-1.5" />
                                    </label>
                                </div>
                                <div class="pt-2 border-t border-slate-200 space-y-2">
                                    <div class="text-[11px] font-black text-[#003891]">⚖️ 마지막 법정 필수 씬 고정 문구</div>
                                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <label class="block space-y-1">
                                            <span class="text-[10.5px] font-extrabold text-slate-600">법정 씬 상단 영문</span>
                                            <input type="text" id="rs-txt-legalEyebrow" value="${rsEsc(_rsTexts.legalEyebrow)}" oninput="window.rsEditGlobalText('legalEyebrow', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs p-1.5" />
                                        </label>
                                        <label class="block space-y-1">
                                            <span class="text-[10.5px] font-extrabold text-slate-600">법정 씬 우측 배지</span>
                                            <input type="text" id="rs-txt-legalPill" value="${rsEsc(_rsTexts.legalPill)}" oninput="window.rsEditGlobalText('legalPill', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs p-1.5" />
                                        </label>
                                        <label class="block space-y-1">
                                            <span class="text-[10.5px] font-extrabold text-slate-600">법정 표 제목</span>
                                            <input type="text" id="rs-txt-legalCardTitle" value="${rsEsc(_rsTexts.legalCardTitle)}" oninput="window.rsEditGlobalText('legalCardTitle', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs p-1.5" />
                                        </label>
                                        <label class="block space-y-1">
                                            <span class="text-[10.5px] font-extrabold text-slate-600">법정 표 하단 안내 문구</span>
                                            <input type="text" id="rs-txt-legalFooterNote" value="${rsEsc(_rsTexts.legalFooterNote)}" oninput="window.rsEditGlobalText('legalFooterNote', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs p-1.5" />
                                        </label>
                                        <label class="block space-y-1">
                                            <span class="text-[10.5px] font-extrabold text-slate-600">중개사무소 명칭 (필수)</span>
                                            <input type="text" id="rs-txt-officeName" value="${rsEsc(_rsTexts.officeName)}" oninput="window.rsEditGlobalText('officeName', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-1.5" />
                                        </label>
                                        <label class="block space-y-1">
                                            <span class="text-[10.5px] font-extrabold text-slate-600">대표자 성명 (필수)</span>
                                            <input type="text" id="rs-txt-officeRep" value="${rsEsc(_rsTexts.officeRep)}" oninput="window.rsEditGlobalText('officeRep', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs p-1.5" />
                                        </label>
                                        <label class="block space-y-1 sm:col-span-2">
                                            <span class="text-[10.5px] font-extrabold text-slate-600">사무소 소재지 (필수)</span>
                                            <input type="text" id="rs-txt-officeAddr" value="${rsEsc(_rsTexts.officeAddr)}" oninput="window.rsEditGlobalText('officeAddr', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs p-1.5" />
                                        </label>
                                        <label class="block space-y-1">
                                            <span class="text-[10.5px] font-extrabold text-slate-600">등록번호 (필수)</span>
                                            <input type="text" id="rs-txt-officeReg" value="${rsEsc(_rsTexts.officeReg)}" oninput="window.rsEditGlobalText('officeReg', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs p-1.5" />
                                        </label>
                                        <label class="block space-y-1">
                                            <span class="text-[10.5px] font-extrabold text-slate-600">상담 연락처 (필수)</span>
                                            <input type="text" id="rs-txt-officePhone" value="${rsEsc(_rsTexts.officePhone)}" oninput="window.rsEditGlobalText('officePhone', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs p-1.5" />
                                        </label>
                                        <label class="block space-y-1 sm:col-span-2">
                                            <span class="text-[10.5px] font-extrabold text-slate-600">공식 채널 (비우면 숨김)</span>
                                            <input type="text" id="rs-txt-officeChannel" value="${rsEsc(_rsTexts.officeChannel)}" oninput="window.rsEditGlobalText('officeChannel', this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs p-1.5" />
                                        </label>
                                    </div>
                                </div>
                            </div>
                        </details>

                        <!-- Audio Mixer: Vrew / VoiceStudio Narration + Free/Custom BGM + Live Volume Sliders -->
                        <div class="bg-gradient-to-br from-slate-900 to-[#0B2545] text-white p-4 rounded-2xl border border-slate-700 space-y-3.5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div class="min-w-0">
                                    <div class="text-[11px] font-black text-amber-300">🎙️ 나레이션(브루·VoiceStudio) · 📝 자막(.srt) · 🎵 배경음악(BGM) 스튜디오</div>
                                    <div class="text-sm font-black">오디오 합성 · 영상 길이 자동 싱크 · 독립 볼륨 믹서</div>
                                </div>
                                <a href="https://voicestudio.sh/" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-amber-300 text-[11px] font-extrabold">VoiceStudio ↗</a>
                            </div>

                            <!-- Script Tools + Estimated Duration -->
                            <div class="space-y-1.5">
                                <div class="flex flex-wrap gap-1.5">
                                    <button type="button" onclick="window.rsCopyVoiceStudioScript()" class="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer">📋 브루·AI 대본 복사</button>
                                    <button type="button" onclick="window.rsDownloadSrtSubtitles()" class="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs cursor-pointer">📝 .SRT 내보내기</button>
                                    <button type="button" onclick="window.rsPreviewBrowserTts()" class="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs cursor-pointer">🔊 무료 TTS 미리듣기</button>
                                    <button type="button" onclick="window.rsStopBrowserTts()" class="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 font-bold text-xs cursor-pointer">⏹ 정지</button>
                                    <select id="rs-tts-voice" onchange="window.rsSetTtsVoice(this.value)" class="rounded-xl bg-slate-800 border border-slate-600 text-white text-xs font-bold px-2 py-1.5 max-w-[180px]" title="브라우저 무료 한국어 성우 목소리 선택">
                                        <option value="">🎙️ 기본 한국어 음성</option>
                                    </select>
                                    <select id="rs-tts-rate" class="rounded-xl bg-slate-800 border border-slate-600 text-white text-xs font-bold px-2 py-1.5">
                                        <option value="0.95">0.95x</option>
                                        <option value="1.05" selected>1.05x (권장)</option>
                                        <option value="1.15">1.15x</option>
                                        <option value="1.25">1.25x</option>
                                    </select>
                                </div>
                                <div id="rs-script-dur-hint" class="text-[11px] font-bold text-sky-200"></div>
                            </div>

                            <!-- 0. 16-Language Global AI Dubbing Studio (pnQUKnmPkFg) -->
                            <div class="bg-indigo-500/20 border border-indigo-400/40 rounded-xl p-3 space-y-2">
                                <div class="flex flex-wrap items-center justify-between gap-2">
                                    <div class="text-xs font-black text-indigo-200">🌍 0) 16개국 무료 AI 다국어 더빙 &amp; 유튜브 오디오 트랙 (₩0)</div>
                                    <span class="px-2 py-0.5 rounded-full bg-indigo-400/25 text-indigo-100 text-[10.5px] font-extrabold">번역 + MP3 자동 합성</span>
                                </div>
                                <div class="flex flex-wrap items-center gap-1.5">
                                    <select id="rs-dub-lang-select" onchange="window.rsSetDubLang(this.value)" class="flex-1 min-w-[155px] rounded-lg bg-slate-900 border border-indigo-400/50 text-white text-xs font-extrabold px-2.5 py-2">
                                        ${RS_DUB_LANGUAGES.map(l => `<option value="${l.code}" ${l.code === _rsDubLang ? 'selected' : ''}>${l.flag} ${rsEsc(l.name)} (${rsEsc(l.native)})</option>`).join('')}
                                    </select>
                                    <button type="button" id="rs-dub-run-btn" onclick="window.rsRunMultilingualDub()" class="px-3 py-2 rounded-lg bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-400 hover:to-sky-400 text-white font-black text-xs cursor-pointer shadow-xs">🌍 선택 언어로 번역 + AI 더빙 생성</button>
                                    <button type="button" id="rs-dub-dl-mp3-btn" onclick="window.rsDownloadDubAudio()" class="hidden px-2.5 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs cursor-pointer">🎵 더빙 MP3 저장</button>
                                    <button type="button" id="rs-dub-restore-btn" onclick="window.rsRestoreKoreanOriginal()" class="hidden px-2.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs cursor-pointer">🇰🇷 한국어 복원</button>
                                </div>
                                <label class="inline-flex items-center gap-1.5 text-[11px] text-indigo-100 cursor-pointer select-none">
                                    <input type="checkbox" id="rs-dub-screen-chk" ${_rsDubTranslateScreen ? 'checked' : ''} onchange="window.rsSetDubTranslateScreen(this.checked)" class="rounded border-indigo-400 text-indigo-400" />
                                    <span>화면 자막(헤드라인·서브)도 선택 언어로 함께 번역 (마지막 법정 표기 씬은 한국어 유지)</span>
                                </label>
                                <div id="rs-dub-status" class="text-[11px] font-bold text-sky-200 empty:hidden"></div>
                            </div>

                            <!-- 1. Narration Audio Upload (Vrew / VoiceStudio / Mic) -->
                            <div class="bg-white/10 rounded-xl p-3 space-y-2">
                                <div class="flex flex-wrap items-center justify-between gap-2">
                                    <label class="text-xs font-extrabold text-blue-100">🎧 1) 나레이션 음성 올리기 (브루 AI 목소리 · VoiceStudio · 녹음 .mp3/.wav/.m4a/.mp4)</label>
                                    <div class="flex flex-wrap gap-1.5">
                                        <button type="button" onclick="window.rsSyncDurationToAudio()" class="px-2.5 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[11px] font-black cursor-pointer">⏱️ 영상 길이에 딱 맞추기</button>
                                        <button type="button" onclick="window.rsClearUploadedAudio()" class="px-2 py-1 rounded-lg bg-white/10 hover:bg-rose-500/40 text-white text-[11px] font-bold cursor-pointer">해제</button>
                                    </div>
                                </div>
                                <input type="file" id="rs-audio-file-input" accept="audio/*,video/mp4,.mp3,.wav,.m4a,.ogg,.mp4,.webm" onchange="window.rsHandleAudioUpload(this)" class="block w-full text-xs text-slate-200 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-black file:bg-white file:text-[#0B2545] hover:file:bg-blue-50 cursor-pointer" />
                                <label class="inline-flex items-center gap-1.5 text-[11px] text-slate-200 cursor-pointer select-none">
                                    <input type="checkbox" id="rs-autosync-chk" checked onchange="window.rsSetAutoSyncAudio(this.checked)" class="rounded border-slate-500 text-emerald-400" />
                                    <span>음성·자막 올리면 <strong>영상 총 길이를 음성에 자동으로 딱 맞추기</strong> (권장)</span>
                                </label>
                                <div id="rs-audio-status" class="text-xs font-bold text-emerald-300 empty:hidden"></div>
                                <audio id="rs-voice-preview-audio" controls class="hidden w-full h-9"></audio>
                            </div>

                            <!-- 2. Vrew Subtitle (.srt / .vtt) Import -->
                            <div class="bg-white/10 rounded-xl p-3 space-y-2">
                                <div class="flex flex-wrap items-center justify-between gap-2">
                                    <label class="text-xs font-extrabold text-amber-200">📝 2) 브루(Vrew) 자막 파일 올리기 (.srt / .vtt · 실시간 싱크)</label>
                                    <div class="flex flex-wrap items-center gap-1.5">
                                        <select id="rs-srt-mode-select" onchange="window.rsSetSrtDisplayMode(this.value)" class="rounded-lg bg-slate-800 border border-slate-600 text-white text-[11px] font-bold px-2 py-1">
                                            <option value="overlay" ${_rsSrtDisplayMode === 'overlay' ? 'selected' : ''}>실시간 자막 오버레이 (추천)</option>
                                            <option value="replace_sub" ${_rsSrtDisplayMode === 'replace_sub' ? 'selected' : ''}>보조자막 대신 브루 자막 표시</option>
                                            <option value="off" ${_rsSrtDisplayMode === 'off' ? 'selected' : ''}>자막 숨김 (씬 시간만 동기화)</option>
                                        </select>
                                        <button type="button" onclick="window.rsClearSrtSubtitles()" class="px-2 py-1 rounded-lg bg-white/10 hover:bg-rose-500/40 text-white text-[11px] font-bold cursor-pointer">해제</button>
                                    </div>
                                </div>
                                <input type="file" id="rs-srt-file-input" accept=".srt,.vtt,text/plain" onchange="window.rsHandleSrtUpload(this)" class="block w-full text-xs text-slate-200 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-black file:bg-amber-300 file:text-slate-950 hover:file:bg-amber-200 cursor-pointer" />
                                <div id="rs-srt-status" class="text-xs font-bold text-amber-200 empty:hidden"></div>
                            </div>

                            <!-- 3. Built-in Royalty-Free BGM + Custom Music Upload (Auto End Fade) -->
                            <div class="bg-white/10 rounded-xl p-3 space-y-2.5">
                                <div class="flex flex-wrap items-center justify-between gap-2">
                                    <label class="text-xs font-extrabold text-emerald-200">🎵 3) 배경음악(BGM) 선택 또는 내 음악 올리기 (영상 끝에 자동 페이드아웃 종료)</label>
                                    <button type="button" id="rs-bgm-audition-btn" onclick="window.rsToggleBgmAudition()" class="px-2.5 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-[11px] font-black cursor-pointer">🎵 BGM 미리듣기</button>
                                </div>
                                <select id="rs-bgm-preset-select" onchange="window.rsSelectBgmPreset(this.value)" class="w-full rounded-lg bg-slate-800 border border-slate-600 text-white text-xs font-bold p-2">
                                    ${bgmOptionsHtml}
                                </select>
                                <div class="flex flex-wrap items-center gap-2">
                                    <input type="file" id="rs-bgm-file-input" accept="audio/*,.mp3,.wav,.m4a,.ogg" onchange="window.rsHandleBgmUpload(this)" class="flex-1 min-w-0 text-xs text-slate-200 file:mr-2.5 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-black file:bg-emerald-400 file:text-slate-950 hover:file:bg-emerald-300 cursor-pointer" />
                                    <button type="button" onclick="window.rsClearCustomBgm()" class="px-2 py-1 rounded-lg bg-white/10 hover:bg-rose-500/40 text-white text-[11px] font-bold cursor-pointer shrink-0">내 음악 해제</button>
                                </div>
                                <div id="rs-bgm-status" class="text-[11px] font-bold text-emerald-300 empty:hidden"></div>
                            </div>

                            <!-- 4. Independent Live Volume Mixer -->
                            <div class="bg-black/30 rounded-xl p-3 space-y-2.5 border border-white/10">
                                <div class="text-xs font-black text-white">🎚️ 볼륨 밸런스 설정 (미리보기 재생 중 실시간 조절 가능)</div>
                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div class="space-y-1">
                                        <div class="flex items-center justify-between text-[11px] font-extrabold">
                                            <span class="text-blue-200">🎙️ 나레이션 음성 볼륨</span>
                                            <span id="rs-voice-vol-val" class="text-amber-300 font-black">${Math.round(_rsVoiceVol * 100)}%</span>
                                        </div>
                                        <input type="range" id="rs-voice-vol" min="0" max="150" step="5" value="${Math.round(_rsVoiceVol * 100)}" oninput="window.rsSetVoiceVolume(this.value)" class="w-full accent-amber-400 cursor-pointer" />
                                    </div>
                                    <div class="space-y-1">
                                        <div class="flex items-center justify-between text-[11px] font-extrabold">
                                            <span class="text-emerald-200">🎵 배경음악(BGM) 볼륨</span>
                                            <span id="rs-bgm-vol-val" class="text-emerald-300 font-black">${Math.round(_rsBgmVol * 100)}%</span>
                                        </div>
                                        <input type="range" id="rs-bgm-vol" min="0" max="100" step="2" value="${Math.round(_rsBgmVol * 100)}" oninput="window.rsSetBgmVolume(this.value)" class="w-full accent-emerald-400 cursor-pointer" />
                                    </div>
                                </div>
                                <label class="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer select-none">
                                    <input type="checkbox" id="rs-autoduck-chk" ${_rsBgmAutoDuck ? 'checked' : ''} onchange="window.rsSetBgmAutoDuck(this.checked)" class="rounded border-slate-500 text-emerald-400" />
                                    <span>✨ 나레이션이 있을 때 배경음악을 자동으로 살짝 낮추기 (자동 덕킹 · 권장)</span>
                                </label>
                            </div>

                            <!-- Vrew Sync Guide -->
                            <details class="text-[11px] text-slate-300 bg-black/25 rounded-xl p-2.5">
                                <summary class="cursor-pointer font-extrabold text-amber-300 select-none">💡 브루(Vrew) AI 목소리 + 자막을 영상 길이에 딱 맞추는 가장 쉬운 방법</summary>
                                <ol class="list-decimal pl-4 mt-2 space-y-1.5 leading-relaxed">
                                    <li><strong>추천 방법 (자동 싱크 · 가장 편함)</strong>: 위 <b>[📋 브루·AI 대본 복사]</b> → 브루에서 AI 목소리 생성 → 브루 상단 <b>파일 → 내보내기 → 오디오(.mp3/.wav)</b> &amp; <b>자막 파일(.srt)</b> 저장 → 위 1)·2)에 올리면 <strong>영상 길이가 브루 목소리 길이에 0.1초 단위로 자동 맞춤</strong>되고, 문장 끝마다 화면이 자연스럽게 전환됩니다!</li>
                                    <li><strong>목표 길이(예: 20초) 먼저 맞추고 싶을 때</strong>: 대본 아래 표시되는 <b>예상 초수</b>를 보고 브루에서 AI 목소리 <b>배속(1.05x~1.15x)</b>을 조절해 내보내시면 됩니다.</li>
                                    <li><strong>배경음악 자동 종료</strong>: 무료 내장 BGM 5종 또는 내 MP3를 올리면 영상이 길면 자연스럽게 루프되고, <strong>영상 끝 1.8초 전부터 부드럽게 페이드아웃</strong>되며 정확히 함께 끝납니다.</li>
                                </ol>
                            </details>
                        </div>
                    </div>

                    <!-- Right: 9:16 Live Preview, 11-Theme Style System & High-Res Export Controls (5 cols) -->
                    <div class="lg:col-span-5 flex flex-col items-center space-y-3 lg:sticky lg:top-20 min-w-0">
                        <!-- 11-Theme Visual Identity & Style Component Library Switcher -->
                        <div class="w-full max-w-[380px] space-y-2">
                            <div class="flex items-center justify-between gap-2 px-0.5">
                                <span class="text-[11px] font-black text-[#0B2545] dark:text-slate-200 shrink-0">🎨 릴스 디자인 테마 (17종 · TOP10 스킬)</span>
                                <span id="rs-theme-desc" class="text-[10.5px] font-semibold text-slate-500 truncate">${rsEsc(activeThemeObj.desc)}</span>
                            </div>
                            <div class="grid grid-cols-2 gap-1.5">
                                ${themeButtonsHtml}
                            </div>

                            <!-- Kinetic Caption Motion + Mascot + Viral Recipes + Reusable Style System Bar -->
                            <div class="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2">
                                <div class="flex items-center justify-between gap-2">
                                    <label for="rs-motion-select" class="text-[11px] font-black text-[#0B2545] shrink-0">⚡ 자막 모션</label>
                                    <select id="rs-motion-select" onchange="window.rsSetMotionStyle(this.value)" class="flex-1 min-w-0 rounded-lg border-slate-300 bg-white text-[11px] font-extrabold py-1 px-2">
                                        ${motionOptionsHtml}
                                    </select>
                                </div>
                                <div class="flex items-center justify-between gap-2">
                                    <label for="rs-mascot-select" class="text-[11px] font-black text-[#0B2545] shrink-0">👻 리액션 캐릭터</label>
                                    <select id="rs-mascot-select" onchange="window.rsSetMascot(this.value)" class="flex-1 min-w-0 rounded-lg border-slate-300 bg-white text-[11px] font-extrabold py-1 px-2">
                                        ${mascotOptionsHtml}
                                    </select>
                                </div>
                                <div class="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-200">
                                    <span class="text-[10px] font-black text-slate-500 mr-0.5">⚡ 원클릭 릴스 공식:</span>
                                    <button type="button" onclick="window.rsApplyViralPreset('ranking')" class="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-[10.5px] font-black cursor-pointer">🏆 순위 차트</button>
                                    <button type="button" onclick="window.rsApplyViralPreset('dm_cta')" class="px-2 py-1 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-950 border border-purple-300 text-[10.5px] font-black cursor-pointer">💬 댓글→DM</button>
                                    <button type="button" onclick="window.rsApplyViralPreset('explainer')" class="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10.5px] font-black cursor-pointer">🌌 블랙 설명</button>
                                </div>
                                <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-slate-200">
                                    <span id="rs-style-saved-pill" class="${hasSavedStyle ? 'text-[10.5px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full' : 'text-[10.5px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full'}">${hasSavedStyle ? '✓ 저장된 스타일 적용됨' : '기본 프리셋'}</span>
                                    <div class="flex items-center gap-1">
                                        <button type="button" id="rs-save-style-btn" onclick="window.rsSaveStyleSystem()" class="px-2.5 py-1 rounded-lg bg-[#0B2545] hover:bg-[#003891] text-white text-[10.5px] font-black cursor-pointer">💾 내 스타일 저장</button>
                                        <button type="button" id="rs-reset-style-btn" onclick="window.rsResetStyleSystem()" class="px-2 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-600 text-[10.5px] font-bold cursor-pointer">↺</button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="w-full max-w-[330px] bg-slate-950 rounded-[28px] p-2.5 shadow-2xl border-4 border-slate-800">
                            <canvas id="rs-canvas" width="1080" height="1920" class="w-full aspect-[9/16] rounded-[20px] bg-[#0B2545] block"></canvas>
                        </div>
                        <div class="w-full max-w-[340px] px-1">
                            <input type="range" id="rs-scrubber" min="0" max="1000" step="1" value="0" oninput="window.rsSeekPreview(this.value)" aria-label="릴스 타임라인 탐색" title="드래그해서 와이드 파노라마 훑기·자막 타이밍을 구간별로 즉시 확인합니다" class="w-full h-1.5 accent-[#003891] cursor-pointer" />
                        </div>
                        <div class="flex flex-wrap items-center justify-center gap-2">
                            <div id="rs-time-label" class="text-xs font-black text-slate-600 text-center">0.0초 / 0.0초 · 1080×1920 FHD · 12Mbps</div>
                            <button type="button" id="rs-safezone-btn" onclick="window.rsToggleSafeZone()" class="px-2 py-0.5 rounded-full border text-[11px] font-extrabold cursor-pointer ${_rsSafeZone ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'}" title="인스타 릴스·유튜브 쇼츠 UI 버튼 가림 영역을 미리보기에서 확인합니다 (녹화 시 자동 숨김)">📱 안전영역</button>
                        </div>
                        <div id="rs-pan-speed-bar" class="w-full max-w-[380px] bg-blue-50/90 border border-blue-200 rounded-xl p-2.5 space-y-2 ${_rsPhotoFit === 'wide_pan' ? '' : 'hidden'}">
                            <div class="flex items-center justify-between gap-2 text-[11px] font-extrabold">
                                <span class="text-[#0B2545]">🎥 와이드 훑기 속도 (재생 중 실시간 조절)</span>
                                <span id="rs-pan-speed-val" class="text-[#003891] font-black">${rsEsc(rsFormatPanSpeedLabel(_rsPanSpeed))}</span>
                            </div>
                            <input type="range" id="rs-pan-speed-range" min="0.2" max="2.0" step="0.05" value="${_rsPanSpeed}" oninput="window.rsSetPanSpeed(this.value, false)" onchange="window.rsSetPanSpeed(this.value, true)" aria-label="와이드 파노라마 훑기 속도" class="w-full h-1.5 accent-[#003891] cursor-pointer" />
                            <div class="flex flex-wrap items-center justify-between gap-1">
                                ${[
                                    [0.35, '초저속'],
                                    [0.6, '자연 추천'],
                                    [1.0, '보통'],
                                    [1.5, '빠르게'],
                                    [2.0, '끝까지']
                                ].map(([v, lbl]) => {
                                    const isAct = Math.abs(_rsPanSpeed - v) < 0.04;
                                    return `<button type="button" data-pan-preset="${v}" onclick="window.rsSetPanSpeed(${v}, true)" class="flex-1 min-w-[56px] whitespace-nowrap py-1 px-1.5 rounded-lg border text-[10.5px] font-extrabold cursor-pointer transition ${isAct ? 'bg-[#003891] text-white border-[#003891]' : 'bg-white text-slate-700 border-slate-300 hover:bg-blue-100/60'}">${lbl}</button>`;
                                }).join('')}
                            </div>
                        </div>
                        <div class="w-full max-w-[380px] grid grid-cols-2 gap-2">
                            <button type="button" id="rs-play-btn" onclick="window.rsTogglePreviewPlay()" class="py-3 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs sm:text-sm cursor-pointer shadow-xs">▶ 미리보기 재생</button>
                            <button type="button" id="rs-record-btn" onclick="window.rsRecordAndDownloadVideo()" class="py-3 px-3 rounded-xl bg-gradient-to-r from-[#003891] to-[#0B2545] hover:from-[#004dc1] hover:to-[#071933] text-white font-black text-xs sm:text-sm cursor-pointer shadow-md">🔴 고화질 영상 생성</button>
                        </div>
                        <p class="text-[11px] text-slate-500 text-center max-w-[360px] leading-relaxed">
                            기본 <strong>1080×1920 Full HD (12Mbps)</strong> · 2K QHD 초고화질 지원 · 나레이션+BGM 볼륨 믹싱 &amp; 끝 페이드아웃까지 브라우저에서 0원 렌더링됩니다.
                        </p>
                    </div>
                </div>
            </div>
        `;

        _rsMounted = true;
        populateRsPostDropdown();
        populateRsTtsVoices();
        if ('speechSynthesis' in window) {
            try { window.speechSynthesis.onvoiceschanged = populateRsTtsVoices; } catch (_) {}
        }

        if (_rsPendingOsmuPayload) {
            const p = _rsPendingOsmuPayload;
            _rsPendingOsmuPayload = null;
            applyOsmuPayloadToReels(p);
            return;
        }
        if (_rsPendingLibraryItem) {
            const libItem = _rsPendingLibraryItem;
            _rsPendingLibraryItem = null;
            applyLibraryItemToReels(libItem);
            return;
        }
        const pendingNo = String(window._rsPendingPropNo || new URLSearchParams(window.location.search).get('no') || '').replace(/[^0-9]/g, '');
        if (pendingNo && _rsAllPosts.length > 0) {
            window._rsPendingPropNo = '';
            const matchedByNo = _rsAllPosts.find(m => String(m.propNo || '') === pendingNo);
            if (matchedByNo) {
                _rsMode = 'realestate';
                _rsSelectedPost = matchedByNo;
                const sel = document.getElementById('rs-post-select');
                if (sel) sel.value = String(matchedByNo.id);
                buildScenesFromListing(matchedByNo);
                ensurePretendardCanvasFonts().then(() => renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.85));
                rsToast(`🎬 매물번호 #${matchedByNo.propNo} 릴스 프로젝트가 자동으로 불러와졌습니다!`);
                return;
            }
        }
        if (_rsMode === 'realestate' && _rsAllPosts.length > 0) {
            _rsSelectedPost = _rsSelectedPost || _rsAllPosts[0];
            const sel = document.getElementById('rs-post-select');
            if (sel) sel.value = String(_rsSelectedPost.id);
            buildScenesFromListing(_rsSelectedPost);
        } else {
            buildCommerceDefaultScenes();
        }
        ensurePretendardCanvasFonts().then(() => renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.85));
    }
    window.mountReelsStudioTool = mountReelsStudioTool;

    window.rsSetTheme = function (themeId) {
        const found = RS_THEMES.find(th => th.id === themeId);
        if (!found) return;
        _rsTheme = found.id;
        if (found.defaultMotion) {
            _rsMotionStyle = found.defaultMotion;
            const mSel = document.getElementById('rs-motion-select');
            if (mSel) mSel.value = _rsMotionStyle;
        }
        RS_THEMES.forEach(th => {
            const btn = document.getElementById(`rs-theme-${th.id}`);
            if (!btn) return;
            const active = th.id === _rsTheme;
            btn.className = `px-2.5 py-2 rounded-xl border text-left transition cursor-pointer min-w-0 flex items-center gap-1.5 ${active ? 'border-[#003891] bg-[#0B2545] text-white shadow-xs' : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'}`;
        });
        const descEl = document.getElementById('rs-theme-desc');
        if (descEl) descEl.textContent = found.desc;
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.85);
    };

    function populateRsPostDropdown() {
        const sel = document.getElementById('rs-post-select');
        if (!sel) return;
        const q = String((document.getElementById('rs-post-search') || {}).value || '').trim().toLowerCase();
        const sorted = [..._rsAllPosts].sort((a, b) => Number(b.propNo || 0) - Number(a.propNo || 0));
        const filtered = q
            ? sorted.filter(m =>
                String(m.propNo || '').toLowerCase().includes(q) ||
                String(m.title || '').toLowerCase().includes(q) ||
                String(m.address || '').toLowerCase().includes(q)
            )
            : sorted;
        let list = filtered.slice(0, 200);
        if (_rsSelectedPost && !q && !list.some(m => String(m.id) === String(_rsSelectedPost.id))) {
            list = [_rsSelectedPost, ...list];
        }
        sel.innerHTML = list.map(m => {
            const lbl = `#${m.propNo} | ${(m.address || '').replace(/^대구광역시\s*/, '')} | ${rsTrimWords(m.title, 32, true)}`;
            const isSel = _rsSelectedPost && String(_rsSelectedPost.id) === String(m.id);
            return `<option value="${rsEsc(m.id)}"${isSel ? ' selected' : ''}>${rsEsc(lbl)}</option>`;
        }).join('');
    }
    window.rsFilterPosts = populateRsPostDropdown;

    window.rsSelectPost = function (postId) {
        const found = _rsAllPosts.find(m => String(m.id) === String(postId));
        if (!found) return;
        stopRsPlayback();
        _rsCurrentLibraryId = '';
        _rsDubOriginalSnapshot = null;
        _rsDubLang = 'ko';
        _rsDubAppliedLang = 'ko';
        resetRsDubOwnedAssets();
        _rsSelectedPost = found;
        const sel = document.getElementById('rs-post-select');
        if (sel && sel.value !== String(found.id)) sel.value = String(found.id);
        const dubSel = document.getElementById('rs-dub-lang-select');
        if (dubSel) dubSel.value = 'ko';
        const dubSt = document.getElementById('rs-dub-status');
        if (dubSt) dubSt.textContent = '';
        buildScenesFromListing(found);
        rsToast(`🏢 매물번호 #${found.propNo} 사진·법정정보로 9:16 릴스를 구성했습니다!`);
    };

    window.rsSetMode = function (mode) {
        stopRsPlayback();
        _rsCurrentLibraryId = '';
        _rsDubOriginalSnapshot = null;
        _rsDubLang = 'ko';
        _rsDubAppliedLang = 'ko';
        resetRsDubOwnedAssets();
        const dubSel = document.getElementById('rs-dub-lang-select');
        if (dubSel) dubSel.value = 'ko';
        const dubSt = document.getElementById('rs-dub-status');
        if (dubSt) dubSt.textContent = '';
        _rsMode = mode;
        ['realestate', 'commerce'].forEach(m => {
            const btn = document.getElementById(`rs-mode-${m}`);
            if (!btn) return;
            if (m === mode) {
                btn.className = 'p-3 rounded-xl border-2 border-[#0B2545] bg-[#0B2545] text-white text-left cursor-pointer transition shadow-xs min-w-0';
                const sub = btn.querySelector('div:last-child');
                if (sub) sub.className = 'text-[11px] opacity-85 mt-0.5';
            } else {
                btn.className = 'p-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left cursor-pointer transition min-w-0';
                const sub = btn.querySelector('div:last-child');
                if (sub) sub.className = 'text-[11px] text-slate-500 mt-0.5';
            }
        });
        const rePicker = document.getElementById('rs-re-picker');
        if (rePicker) rePicker.classList.toggle('hidden', mode !== 'realestate');
        if (mode === 'realestate' && _rsAllPosts.length > 0) {
            buildScenesFromListing(_rsSelectedPost || _rsAllPosts[0]);
        } else {
            buildCommerceDefaultScenes();
        }
    };

    window.rsSetQuality = function (q) {
        _rsQuality = RS_QUALITIES[q] ? q : 'fhd';
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
        rsToast(`🎞️ 해상도를 ${RS_QUALITIES[_rsQuality].label}(으)로 변경했습니다.`);
    };

    function syncRsPanSpeedUi() {
        const bar = document.getElementById('rs-pan-speed-bar');
        if (bar) bar.classList.toggle('hidden', _rsPhotoFit !== 'wide_pan');
        const rng = document.getElementById('rs-pan-speed-range');
        if (rng) rng.value = String(_rsPanSpeed);
        const valEl = document.getElementById('rs-pan-speed-val');
        if (valEl) valEl.textContent = rsFormatPanSpeedLabel(_rsPanSpeed);
        document.querySelectorAll('#rs-pan-speed-bar [data-pan-preset]').forEach(btn => {
            const pv = parseFloat(btn.getAttribute('data-pan-preset'));
            const isAct = isFinite(pv) && Math.abs(_rsPanSpeed - pv) < 0.04;
            btn.className = `flex-1 min-w-[56px] whitespace-nowrap py-1 px-1.5 rounded-lg border text-[10.5px] font-extrabold cursor-pointer transition ${isAct ? 'bg-[#003891] text-white border-[#003891]' : 'bg-white text-slate-700 border-slate-300 hover:bg-blue-100/60'}`;
        });
    }

    window.rsSetPhotoFit = function (fitMode) {
        _rsPhotoFit = (fitMode === 'cover' || fitMode === 'wide_pan') ? fitMode : 'smart';
        syncRsPanSpeedUi();
        if (!_rsPlaying) renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
        const msgMap = {
            smart: '✨ 스마트 블러 (가로=초선명 맞춤 · 세로=풀화면)으로 변경했습니다.',
            wide_pan: `🎥 와이드 파노라마 훑기 (${rsFormatPanSpeedLabel(_rsPanSpeed)}) — 아래 슬라이더로 속도를 실시간 조절할 수 있습니다!`,
            cover: '📐 세로 꽉 채우기 (중앙 크롭) 모드로 변경했습니다.'
        };
        rsToast(msgMap[_rsPhotoFit]);
    };

    window.rsSetPanSpeed = function (val, showToast) {
        const parsed = parseFloat(val);
        if (!isFinite(parsed)) return;
        _rsPanSpeed = Math.round(Math.max(0.2, Math.min(2.0, parsed)) * 100) / 100;
        try { localStorage.setItem('choi_reels_pan_speed_v1', String(_rsPanSpeed)); } catch (_) {}
        syncRsPanSpeedUi();
        if (!_rsPlaying) {
            const scrub = document.getElementById('rs-scrubber');
            const totalDur = getTotalDuration();
            const curT = (scrub && totalDur > 0)
                ? (Math.max(0, Math.min(1, Number(scrub.value) / 1000)) * totalDur)
                : (getSceneStartTime(_rsActiveSceneIdx) + 0.8);
            renderPreviewFrame(curT);
        }
        if (showToast) {
            rsToast(`🎥 와이드 훑기 속도를 [${rsFormatPanSpeedLabel(_rsPanSpeed)}]로 변경했습니다.`);
        }
    };

    window.rsSetPhotoOrder = function (orderMode) {
        _rsPhotoOrder = (orderMode === 'portrait_first' || orderMode === 'landscape_first') ? orderMode : 'original';
        _rsPhotos = rsSortPhotosByOrder(_rsPhotos, _rsPhotoOrder);
        renderRsPhotoStrip();
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
        const label = _rsPhotoOrder === 'portrait_first' ? '📱 세로 사진 우선' : (_rsPhotoOrder === 'landscape_first' ? '🖥️ 가로 사진 우선' : '📋 원본 순서');
        rsToast(`사진 배치 순서를 [${label}]로 정렬했습니다.`);
    };

    window.rsToggleSafeZone = function () {
        _rsSafeZone = !_rsSafeZone;
        const btn = document.getElementById('rs-safezone-btn');
        if (btn) {
            btn.className = `px-2 py-0.5 rounded-full border text-[11px] font-extrabold cursor-pointer ${_rsSafeZone ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'}`;
        }
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
        rsToast(_rsSafeZone ? '📱 9:16 릴스·쇼츠 안전영역 가이드를 켰습니다 (녹화 시 자동 숨김).' : '안전영역 가이드를 껐습니다.');
    };

    window.rsSeekPreview = function (sliderVal) {
        if (_rsRecording) return;
        if (_rsPlaying) stopRsPlayback();
        const totalDur = getTotalDuration();
        if (totalDur <= 0) return;
        const ratio = Math.max(0, Math.min(1, Number(sliderVal) / 1000));
        renderPreviewFrame(ratio * totalDur);
    };

    window.rsUploadPhotos = async function (inputEl) {
        const files = Array.from((inputEl && inputEl.files) || []).filter(f => f && f.type.startsWith('image/'));
        if (files.length === 0) return;
        for (const f of files.slice(0, 8)) {
            const dataUrl = await new Promise(resolve => {
                const r = new FileReader();
                r.onload = () => resolve(String(r.result || ''));
                r.onerror = () => resolve('');
                r.readAsDataURL(f);
            });
            if (dataUrl) {
                const img = await loadCorsImage(dataUrl);
                if (img) {
                    _rsPhotos.unshift({
                        url: dataUrl,
                        displayUrl: dataUrl,
                        img,
                        loaded: true,
                        orientation: rsClassifyImgOrientation(img),
                        _origIdx: -(_rsPhotos.length + 1)
                    });
                }
            }
        }
        _rsPhotos = rsSortPhotosByOrder(_rsPhotos.slice(0, 10), _rsPhotoOrder);
        renderRsPhotoStrip();
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
        inputEl.value = '';
        rsToast(`🖼️ 사진 ${files.length}장이 릴스 슬라이드에 추가되었습니다!`);
    };

    window.rsHandleThumbImgError = function (imgEl, photoIdx) {
        if (!imgEl) return;
        const step = Number(imgEl.dataset.fbStep || '0');
        const p = _rsPhotos && _rsPhotos[photoIdx];
        const origUrl = (p && p.url) || imgEl.dataset.origUrl || '';
        const candidates = rsBuildImageCandidates(origUrl).filter(u => u && u !== imgEl.src);
        if (step < candidates.length) {
            imgEl.dataset.fbStep = String(step + 1);
            imgEl.src = candidates[step];
            return;
        }
        // Final 0-network fallback: draw the already-decoded in-memory image onto a crisp thumbnail canvas!
        if (p && p.img && p.img.naturalWidth > 0 && imgEl.dataset.fbCanvas !== '1') {
            imgEl.dataset.fbCanvas = '1';
            try {
                const cv = document.createElement('canvas');
                cv.width = 112;
                cv.height = 160;
                const ctx = cv.getContext('2d');
                const iw = p.img.naturalWidth, ih = p.img.naturalHeight;
                const s = Math.max(cv.width / iw, cv.height / ih);
                const dw = iw * s, dh = ih * s;
                ctx.drawImage(p.img, (cv.width - dw) / 2, (cv.height - dh) / 2, dw, dh);
                imgEl.src = cv.toDataURL('image/jpeg', 0.82);
                return;
            } catch (_) {}
        }
        imgEl.onerror = null;
    };

    function renderRsPhotoStrip() {
        const cntEl = document.getElementById('rs-photo-count');
        const oriEl = document.getElementById('rs-photo-ori-summary');
        const strip = document.getElementById('rs-photo-strip');
        if (cntEl) cntEl.textContent = String(_rsPhotos.length);
        if (oriEl) {
            const landCnt = _rsPhotos.filter(p => (p.orientation || rsClassifyImgOrientation(p.img)) === 'landscape').length;
            const portCnt = _rsPhotos.filter(p => (p.orientation || rsClassifyImgOrientation(p.img)) === 'portrait').length;
            oriEl.textContent = _rsPhotos.length > 0 ? ` · 가로 ${landCnt} · 세로 ${portCnt}` : '';
        }
        if (!strip) return;
        if (_rsPhotos.length === 0) {
            strip.innerHTML = `<div class="text-xs text-slate-400 py-2">등록된 사진이 없습니다. 상단 [+ 사진 올리기]를 누르거나 사진을 포함한 매물을 선택해 주세요.</div>`;
            return;
        }
        strip.innerHTML = _rsPhotos.map((p, idx) => {
            const srcUrl = p.displayUrl || (p.img && (p.img.currentSrc || p.img.src)) || p.url || '';
            const corsAttr = (srcUrl.startsWith('data:') || srcUrl.startsWith('blob:')) ? '' : ' crossorigin="anonymous"';
            const ori = p.orientation || rsClassifyImgOrientation(p.img);
            const oriLabel = ori === 'landscape' ? '가로' : (ori === 'portrait' ? '세로' : '정방');
            const oriCls = ori === 'portrait' ? 'bg-emerald-600/85' : (ori === 'landscape' ? 'bg-blue-600/85' : 'bg-slate-700/85');
            return `
            <button type="button" onclick="window.rsAssignPhotoToActiveScene(${idx})" class="relative w-14 h-20 rounded-lg overflow-hidden border-2 border-slate-300 hover:border-[#003891] shrink-0 cursor-pointer" title="현재 선택된 씬에 이 사진 적용 (${oriLabel} · ${p.img ? p.img.naturalWidth + '×' + p.img.naturalHeight : ''})">
                <img src="${rsEsc(srcUrl)}" data-orig-url="${rsEsc(p.url || '')}"${corsAttr} onerror="window.rsHandleThumbImgError && window.rsHandleThumbImgError(this, ${idx})" alt="" class="w-full h-full object-cover" />
                <span class="absolute top-0.5 left-0.5 ${oriCls} text-white text-[9px] font-black px-1 rounded leading-tight">${oriLabel}</span>
                <span class="absolute bottom-0.5 right-0.5 bg-black/70 text-white text-[10px] font-black px-1 rounded">${idx + 1}</span>
            </button>
        `;
        }).join('');
    }

    window.rsAssignPhotoToActiveScene = function (photoIdx) {
        if (!_rsScenes[_rsActiveSceneIdx]) return;
        _rsScenes[_rsActiveSceneIdx].photoIdx = photoIdx;
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
        rsToast(`씬 #${_rsActiveSceneIdx + 1}의 배경 사진을 ${photoIdx + 1}번 사진으로 변경했습니다.`);
    };

    window.rsOpenPhotoEnhancer = function () {
        if (typeof window.openPhotoEnhancer !== 'function') {
            rsToast('⚠️ 0원 사진 보정기 모듈을 불러오는 중입니다.');
            return;
        }
        const post = _rsSelectedPost || null;
        const propNo = post ? (typeof getPropertyDisplayNumber === 'function' ? getPropertyDisplayNumber(post) : String(post.id || '').slice(-4)) : '';
        const activeScene = _rsScenes[_rsActiveSceneIdx] || null;
        const photoUrls = (_rsPhotos || []).map(p => p && (p.displayUrl || p.url)).filter(Boolean);
        const selIdx = (activeScene && Number.isFinite(activeScene.photoIdx) && activeScene.photoIdx >= 0 && photoUrls.length > 0)
            ? (activeScene.photoIdx % photoUrls.length)
            : 0;
        window.openPhotoEnhancer({
            source: 'reels',
            propNo,
            title: post ? (post.title || '') : ((_rsScenes[0] && _rsScenes[0].headline) || ''),
            photos: photoUrls,
            selectedPhotoIdx: selIdx,
            applyLabel: '릴스에 바로 적용',
            onApply: async (out) => {
                if (!out || !out.dataUrl) return;
                const img = await loadCorsImage(out.dataUrl);
                if (!img) return;
                const matchIdx = out.originalUrl ? _rsPhotos.findIndex(p => p && (p.url === out.originalUrl || p.displayUrl === out.originalUrl)) : -1;
                const ori = rsClassifyImgOrientation(img);
                if (matchIdx >= 0) {
                    const prevOrigIdx = Number.isFinite(_rsPhotos[matchIdx]._origIdx) ? _rsPhotos[matchIdx]._origIdx : matchIdx;
                    _rsPhotos[matchIdx] = { url: out.dataUrl, displayUrl: out.dataUrl, img, loaded: true, orientation: ori, _origIdx: prevOrigIdx };
                    if (_rsScenes[_rsActiveSceneIdx]) _rsScenes[_rsActiveSceneIdx].photoIdx = matchIdx;
                } else {
                    _rsPhotos.unshift({ url: out.dataUrl, displayUrl: out.dataUrl, img, loaded: true, orientation: ori, _origIdx: -(_rsPhotos.length + 1) });
                    _rsPhotos = rsSortPhotosByOrder(_rsPhotos.slice(0, 10), _rsPhotoOrder);
                    if (_rsScenes[_rsActiveSceneIdx]) _rsScenes[_rsActiveSceneIdx].photoIdx = 0;
                }
                renderRsPhotoStrip();
                renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
                rsToast('✨ 0원 자동 보정 사진을 릴스에 바로 적용했습니다!');
            }
        });
    };

    window.rsOpenNanoBanana = function () {
        if (typeof window.openNanoBananaHelper !== 'function') {
            rsToast('⚠️ 나노바나나3 도우미 모듈을 불러오는 중입니다.');
            return;
        }
        const post = _rsSelectedPost || null;
        const propNo = post ? (typeof getPropertyDisplayNumber === 'function' ? getPropertyDisplayNumber(post) : String(post.id || '').slice(-4)) : '';
        const areaRaw = post ? (String(post.content || '').match(/(?:전용\s*면적|연면적|면적)\s*[:：]\s*([^\n]+)/)?.[1] || '').trim().slice(0, 26) : '';
        const activeScene = _rsScenes[_rsActiveSceneIdx] || null;
        const photoUrls = (_rsPhotos || []).map(p => p && p.url).filter(Boolean);
        const selIdx = (activeScene && Number.isFinite(activeScene.photoIdx) && activeScene.photoIdx >= 0 && photoUrls.length > 0)
            ? (activeScene.photoIdx % photoUrls.length)
            : 0;
        window.openNanoBananaHelper({
            source: 'reels',
            mode: _rsMode,
            propNo,
            title: post ? (post.title || '') : ((_rsScenes[0] && _rsScenes[0].headline) || ''),
            location: (post && post.address) || '대구광역시',
            area: areaRaw,
            thumbTitle: (_rsScenes[0] && _rsScenes[0].headline) || (post && post.title) || '',
            photos: photoUrls,
            selectedPhotoIdx: selIdx
        });
    };

    window.rsToggleSceneAiStaged = function (idx, checked) {
        if (!_rsScenes[idx]) return;
        _rsScenes[idx].aiStaged = Boolean(checked);
        if (!_rsScenes[idx].aiStageLabel) _rsScenes[idx].aiStageLabel = 'AI 가상 연출 (실제 공실)';
        _rsActiveSceneIdx = idx;
        renderRsScenesList();
        updateRsCompliancePanel();
        renderPreviewFrame(getSceneStartTime(idx) + 0.8);
        rsToast(checked ? `🛡️ 씬 #${idx + 1}에 AI 가상 연출 안전 배지를 켰습니다.` : `씬 #${idx + 1}의 AI 가상 연출 배지를 껐습니다.`);
    };

    function renderRsScenesList() {
        const box = document.getElementById('rs-scenes-list');
        if (!box) return;
        const aiPresets = ['AI 가상 연출 (실제 공실)', 'AI 가상 인테리어 예시', 'AI 가상 간판 시안'];
        box.innerHTML = _rsScenes.map((sc, idx) => `
            <div onclick="window.rsSelectScene(${idx})" class="bg-white rounded-xl border-2 ${idx === _rsActiveSceneIdx ? 'border-[#003891] shadow-xs' : 'border-slate-200'} p-3 space-y-2 cursor-pointer transition">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-black ${sc.type === 'legal' ? 'text-emerald-700' : 'text-[#0B2545]'}">
                        ${sc.type === 'legal' ? '⚖️ 법정 필수 씬 #' + (idx + 1) : '🎞️ 씬 #' + (idx + 1)}
                    </span>
                    <div class="flex items-center gap-1.5">
                        <label class="text-[11px] font-bold text-slate-500">길이(초)</label>
                        <input type="number" step="0.1" min="1.2" max="25" value="${sc.duration}" onclick="event.stopPropagation()" oninput="window.rsEditScene(${idx}, 'duration', parseFloat(this.value)||3.5)" class="w-16 rounded-lg border-slate-300 text-xs font-bold p-1 text-center" />
                        ${_rsScenes.length > 2 && sc.type !== 'legal' ? `<button type="button" onclick="event.stopPropagation(); window.rsRemoveScene(${idx})" class="px-2 py-1 rounded bg-rose-50 text-rose-600 text-[11px] font-bold cursor-pointer">삭제</button>` : ''}
                    </div>
                </div>
                <div class="grid grid-cols-1 ${sc.type === 'legal' ? '' : 'sm:grid-cols-2'} gap-1.5">
                    <input type="text" value="${rsEsc(sc.badge)}" onclick="event.stopPropagation()" oninput="window.rsEditScene(${idx}, 'badge', this.value)" placeholder="${sc.type === 'legal' ? '상단 타이틀 (예: 매물번호 1738 상세 정보)' : '상단 배지 (비우면 숨김)'}" class="w-full rounded-lg border-slate-200 bg-slate-50 focus:bg-white text-xs font-bold p-1.5" />
                    ${sc.type === 'legal' ? '' : `<input type="text" value="${rsEsc(sc.eyebrow || '')}" onclick="event.stopPropagation()" oninput="window.rsEditScene(${idx}, 'eyebrow', this.value)" placeholder="소제목 개별 수정 (비우면 기본값)" class="w-full rounded-lg border-slate-200 bg-slate-50 focus:bg-white text-xs p-1.5" />`}
                </div>
                <textarea rows="2" onclick="event.stopPropagation()" oninput="window.rsEditScene(${idx}, 'headline', this.value)" placeholder="${sc.type === 'legal' ? '하단 사무소명' : '큰 메인 자막 (줄바꿈 Enter 가능)'}" class="w-full rounded-lg border-slate-200 bg-slate-50 focus:bg-white text-xs font-extrabold p-1.5 leading-snug">${rsEsc(sc.headline)}</textarea>
                <textarea rows="${sc.type === 'legal' ? 4 : 2}" onclick="event.stopPropagation()" oninput="window.rsEditScene(${idx}, 'subtext', this.value)" placeholder="${sc.type === 'legal' ? '법정 18종 표기 항목 (한 줄씩 수정 가능)' : '보조 자막 (/ 또는 · 로 구분 시 스펙 칩 자동 생성 · 비우면 숨김)'}" class="w-full rounded-lg border-slate-200 bg-slate-50 focus:bg-white text-xs p-1.5">${rsEsc(sc.subtext)}</textarea>
                <input type="text" value="${rsEsc(sc.script)}" onclick="event.stopPropagation()" oninput="window.rsEditScene(${idx}, 'script', this.value)" placeholder="🎙️ 브루 · VoiceStudio 나레이션 대사" class="w-full rounded-lg border-indigo-200 bg-indigo-50/40 focus:bg-white text-xs p-1.5" />
                ${sc.type === 'legal' ? '' : `
                <div onclick="event.stopPropagation()" class="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-indigo-50/80 border border-indigo-200">
                    <span class="text-[11px] font-extrabold text-indigo-900">🎬 샷크래프트 장면 공식</span>
                    <select onchange="window.rsEditScene(${idx}, 'shotRecipe', this.value)" class="rounded-md border border-indigo-300 bg-white text-[11px] font-bold text-indigo-950 px-1.5 py-0.5 max-w-full">
                        ${RS_SHOT_RECIPES.map(r => `<option value="${rsEsc(r.id)}" ${(sc.shotRecipe || 'auto') === r.id ? 'selected' : ''}>${rsEsc(r.label)}</option>`).join('')}
                    </select>
                </div>
                <div onclick="event.stopPropagation()" class="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-50/90 border border-amber-200">
                    <label class="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-amber-900 cursor-pointer select-none">
                        <input type="checkbox" ${sc.aiStaged ? 'checked' : ''} onchange="window.rsToggleSceneAiStaged(${idx}, this.checked)" class="rounded border-amber-400 text-amber-600 cursor-pointer" />
                        <span>🛡️ AI 가상 연출 배지</span>
                    </label>
                    <select ${sc.aiStaged ? '' : 'disabled'} onchange="window.rsEditScene(${idx}, 'aiStageLabel', this.value)" class="rounded-md border border-amber-300 bg-white text-[11px] font-bold text-amber-950 px-1.5 py-0.5 max-w-full disabled:opacity-50">
                        ${aiPresets.map(lbl => `<option value="${rsEsc(lbl)}" ${(sc.aiStageLabel || aiPresets[0]) === lbl ? 'selected' : ''}>※ ${rsEsc(lbl)}</option>`).join('')}
                    </select>
                </div>`}
            </div>
        `).join('');
    }

    window.rsSelectScene = function (idx) {
        _rsActiveSceneIdx = idx;
        renderRsScenesList();
        renderPreviewFrame(getSceneStartTime(idx) + 0.8);
    };

    let _rsFontReloadTimer = null;
    window.rsEditScene = function (idx, field, val) {
        if (!_rsScenes[idx]) return;
        _rsScenes[idx][field] = val;
        if (_rsScenes[idx].type === 'legal' && field === 'headline') {
            _rsTexts.officeName = String(val || '');
            _rsTextsDirty.officeName = true;
            syncRsGlobalTextInputs();
        }
        _rsActiveSceneIdx = idx;
        updateRsCompliancePanel();
        updateScriptDurationHint();
        renderPreviewFrame(getSceneStartTime(idx) + 0.8);
        if (typeof val === 'string' && val.trim()) {
            clearTimeout(_rsFontReloadTimer);
            _rsFontReloadTimer = setTimeout(() => {
                ensurePretendardCanvasFonts(val).then(() => renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8));
            }, 250);
        }
    };

    window.rsAddScene = function () {
        const insertAt = _rsScenes.length > 0 && _rsScenes[_rsScenes.length - 1].type === 'legal'
            ? _rsScenes.length - 1
            : _rsScenes.length;
        _rsScenes.splice(insertAt, 0, {
            id: 'sc_' + Date.now(),
            type: 'photo',
            photoIdx: insertAt,
            duration: 3.5,
            badge: '추가 포인트',
            eyebrow: '',
            headline: '핵심 장점을 입력하세요',
            subtext: '보조 설명 문구',
            script: '추가 나레이션 대사를 입력해 주세요.'
        });
        _rsActiveSceneIdx = insertAt;
        renderRsScenesList();
        updateScriptDurationHint();
        renderPreviewFrame(getSceneStartTime(insertAt) + 0.8);
    };

    window.rsRemoveScene = function (idx) {
        if (_rsScenes.length <= 2) return;
        _rsScenes.splice(idx, 1);
        _rsActiveSceneIdx = Math.max(0, Math.min(_rsActiveSceneIdx, _rsScenes.length - 1));
        renderRsScenesList();
        updateRsCompliancePanel();
        updateScriptDurationHint();
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
    };

    function syncRsWriterToneButtons() {
        document.querySelectorAll('#rs-writer-tones [data-rs-tone]').forEach(btn => {
            const active = btn.getAttribute('data-rs-tone') === _rsWriterStyle;
            btn.className = active
                ? 'px-2 py-1.5 rounded-lg border text-[11px] font-extrabold cursor-pointer transition truncate bg-[#0B2545] border-[#0B2545] text-white'
                : 'px-2 py-1.5 rounded-lg border text-[11px] font-extrabold cursor-pointer transition truncate bg-white border-slate-300 text-slate-700 hover:border-[#003891]';
        });
    }

    function applyRecomposedReelsText(newScenes, preserveLegal) {
        if (!Array.isArray(newScenes) || !newScenes.length) return;
        const oldLegal = _rsScenes.find(s => s && s.type === 'legal');
        const updated = [];
        for (let i = 0; i < Math.min(4, newScenes.length); i++) {
            const src = newScenes[i];
            if (!src || src.type === 'legal') continue;
            const prev = _rsScenes[i] && _rsScenes[i].type !== 'legal' ? _rsScenes[i] : null;
            updated.push({
                id: (prev && prev.id) || src.id || `sc${i + 1}`,
                type: 'photo',
                photoIdx: prev && typeof prev.photoIdx === 'number' ? prev.photoIdx : i,
                duration: (prev && Number(prev.duration)) || src.duration || 4.0,
                badge: src.badge || (prev && prev.badge) || '',
                eyebrow: (prev && prev.eyebrow) || '',
                headline: src.headline || (prev && prev.headline) || '',
                subtext: src.subtext != null ? src.subtext : ((prev && prev.subtext) || ''),
                script: src.script || (prev && prev.script) || '',
                aiStaged: Boolean(prev && prev.aiStaged),
                aiStageLabel: (prev && prev.aiStageLabel) || ''
            });
        }
        if (preserveLegal && oldLegal) {
            updated.push(oldLegal);
        } else {
            const newLegal = newScenes.find(s => s && s.type === 'legal');
            if (newLegal) updated.push(newLegal);
        }
        _rsScenes = updated;
        _rsActiveSceneIdx = Math.min(_rsActiveSceneIdx, Math.max(0, _rsScenes.length - 1));
        renderRsScenesList();
        updateRsCompliancePanel();
        updateScriptDurationHint();
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
    }

    window.rsSetWriterStyle = function (styleId) {
        const cw = window.ChoiCopyWriter;
        _rsWriterStyle = cw && typeof cw.setSavedStyle === 'function' ? cw.setSavedStyle(styleId) : (styleId || 'column');
        syncRsWriterToneButtons();
        if (_rsMode === 'realestate' && _rsSelectedPost) {
            window.rsRewriteEditorialScenes(true);
        } else {
            rsToast('✍️ 글쓰기 톤을 변경했습니다. 부동산 매물을 선택하면 자동 적용됩니다.');
        }
    };

    window.rsRewriteEditorialScenes = function (silentIfEmpty) {
        const cw = window.ChoiCopyWriter;
        if (_rsMode !== 'realestate' || !_rsSelectedPost) {
            if (!silentIfEmpty) rsToast('부동산 매물을 선택한 상태에서 사용해 주세요.');
            return;
        }
        if (!cw || typeof cw.composeReelsScenes !== 'function') {
            rsToast('작가급 글쓰기 엔진을 불러오는 중입니다.');
            return;
        }
        const det = extractPostDetails(_rsSelectedPost);
        const keyStat = buildCompleteStatutoryLines(det.statLines, _rsStatutoryLines);
        const composed = cw.composeReelsScenes(_rsSelectedPost, _rsSelectedPost, _rsWriterStyle, keyStat);
        applyRecomposedReelsText(composed, true);
        const label = (cw.WRITER_STYLES.find(s => s.id === _rsWriterStyle) || {}).short || '작가 톤';
        rsToast(`✍️ [${label}]으로 AI 말투 없이 자막과 나레이션을 다시 썼습니다! (사진·법정 씬 유지)`);
    };

    window.rsStripAiToneAllScenes = function () {
        const cw = window.ChoiCopyWriter;
        const cleaner = (cw && typeof cw.stripAiTone === 'function')
            ? cw.stripAiTone
            : (typeof window.humanizeBrokerText === 'function' ? window.humanizeBrokerText : (s => String(s || '')));
        let changed = 0;
        _rsScenes.forEach(sc => {
            if (!sc || sc.type === 'legal') return;
            ['badge', 'eyebrow', 'headline', 'subtext', 'script'].forEach(k => {
                if (typeof sc[k] === 'string' && sc[k].trim()) {
                    const next = cleaner(sc[k]);
                    if (next !== sc[k]) {
                        sc[k] = next;
                        changed++;
                    }
                }
            });
        });
        renderRsScenesList();
        updateRsCompliancePanel();
        updateScriptDurationHint();
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
        rsToast(changed > 0
            ? `🧹 씬 자막·대본 ${changed}곳에서 AI 상투어와 어색한 문구를 깔끔히 정리했습니다.`
            : '✅ 이미 AI 말투 없이 깔끔하게 정리된 대본입니다.');
    };

    window.rsAiPolishScenes = async function () {
        const cw = window.ChoiCopyWriter;
        if (_rsPolishing) return;
        if (_rsMode !== 'realestate' || !_rsSelectedPost) {
            rsToast('부동산 매물을 선택한 상태에서 실행해 주세요.');
            return;
        }
        if (!cw || typeof cw.polishWithAi !== 'function') {
            window.rsRewriteEditorialScenes(false);
            return;
        }
        const btn = document.getElementById('rs-ai-polish-btn');
        const origLabel = btn ? btn.textContent : '';
        _rsPolishing = true;
        if (btn) {
            btn.disabled = true;
            btn.textContent = '✍️ 정교하게 다듬는 중...';
        }
        try {
            const res = await cw.polishWithAi({
                mode: 'reels',
                style: _rsWriterStyle,
                rawPost: _rsSelectedPost,
                currentDraft: _rsScenes.filter(s => s && s.type !== 'legal').slice(0, 4)
            });
            if (res && res.ok && res.data && Array.isArray(res.data.scenes) && res.data.scenes.length >= 3) {
                applyRecomposedReelsText(res.data.scenes, true);
                rsToast(`✨ ${res.modelLabel || 'Gemini'} 에디터로 AI 말투 없이 릴스 자막·대본을 다듬었습니다! (법정 씬 유지)`);
            } else {
                const det = extractPostDetails(_rsSelectedPost);
                const keyStat = buildCompleteStatutoryLines(det.statLines, _rsStatutoryLines);
                const composed = cw.composeReelsScenes(_rsSelectedPost, _rsSelectedPost, _rsWriterStyle, keyStat);
                applyRecomposedReelsText(composed, true);
                rsToast(`✍️ 로컬 작가 엔진(0원)으로 정교하게 다듬었습니다. (${(res && res.reason) || '로컬 전환'})`);
            }
        } catch (_) {
            window.rsRewriteEditorialScenes(true);
            rsToast('✍️ 로컬 작가 엔진(0원)으로 정교하게 다듬었습니다.');
        } finally {
            _rsPolishing = false;
            if (btn) {
                btn.disabled = false;
                btn.textContent = origLabel || '✨ AI 정교 다듬기';
            }
        }
    };

    // Direct handoff from OSMU Studio Reels tab -> Reels Video Studio!
    function applyOsmuPayloadToReels(payload) {
        const isRe = payload.mode === 'realestate';
        _rsMode = isRe ? 'realestate' : 'commerce';
        ['realestate', 'commerce'].forEach(m => {
            const btn = document.getElementById(`rs-mode-${m}`);
            if (!btn) return;
            const sub = btn.querySelector('div:last-child');
            if (m === _rsMode) {
                btn.className = 'p-3 rounded-xl border-2 border-[#0B2545] bg-[#0B2545] text-white text-left cursor-pointer transition shadow-xs min-w-0';
                if (sub) sub.className = 'text-[11px] opacity-85 mt-0.5';
            } else {
                btn.className = 'p-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left cursor-pointer transition min-w-0';
                if (sub) sub.className = 'text-[11px] text-slate-500 mt-0.5';
            }
        });
        const rePicker = document.getElementById('rs-re-picker');
        if (rePicker) rePicker.classList.toggle('hidden', !isRe);

        let matched = null;
        if (isRe) {
            const targetId = String(payload.postId || '').trim();
            const targetNo = String(payload.propNo || '').replace(/[^0-9]/g, '');
            if (targetId) matched = _rsAllPosts.find(m => String(m.id) === targetId) || null;
            if (!matched && targetNo) matched = _rsAllPosts.find(m => String(m.propNo || '') === targetNo) || null;
            if (matched) {
                _rsSelectedPost = matched;
                const searchInput = document.getElementById('rs-post-search');
                if (searchInput) searchInput.value = '';
                populateRsPostDropdown();
                const sel = document.getElementById('rs-post-select');
                if (sel) sel.value = String(matched.id);
            }
            _rsPropNo = (matched && matched.propNo) || targetNo || String(payload.propNo || '');
        }

        const det = matched ? extractPostDetails(matched) : { photos: [], statLines: [], featLines: [] };
        const shortLoc = matched ? extractShortDistrict(matched.address || matched.title || '') : '';
        const pyVal = matched ? (matched.primaryPyeong || 0) : 0;
        const areaBadge = pyVal > 0 ? `전용 약 ${pyVal}평 (${(pyVal * 3.3058).toFixed(1)}㎡)` : '';
        const priceTxt = matched
            ? (matched.isSale
                ? (matched.salePrice > 0 ? `매매가 ${rsFmtManwon(matched.salePrice)}` : '매매 조건 협의')
                : (matched.deposit > 0 || matched.rent > 0
                    ? `보증금 ${rsFmtManwon(matched.deposit)} / 월세 ${rsFmtManwon(matched.rent)} (부가세별도)`
                    : '합리적 임대 조건'))
            : '';

        const reBadges = [
            _rsPropNo ? `대구 실매물 · NO.${_rsPropNo}` : '대구 실매물 핵심 브리핑',
            '현장 핵심 강점 ①',
            '주차 · 고정비 체크 ②',
            '실사진 · 지도 링크 발송'
        ];
        const shortTitleBadge = rsTrimWords(payload.title || '', 18) || '핵심 컷';
        const looksLikeDirection = (s) => /줌인|교차|컷당|클로즈업|팝업|풀샷|엔딩\s*카드|자막\s*강조|대표소장\s*현장\s*컷|시원하게\s*펼쳐지는/.test(String(s || ''));

        const rawScenes = Array.isArray(payload.scenes) ? payload.scenes : [];
        const built = rawScenes.map((sc, i) => {
            const capLines = String(sc.caption || payload.hook || '')
                .split(/\r?\n/)
                .map(s => s.trim())
                .filter(Boolean);
            let headline = rsTrimWords(capLines[0] || payload.hook || '', 38);
            let subtext = capLines.length > 1 ? rsTrimWords(capLines.slice(1).join(' · '), 56) : '';

            if (isRe) {
                if (i === 0 && matched && shortLoc) {
                    headline = areaBadge ? `${shortLoc}\n${areaBadge}` : shortLoc;
                    subtext = priceTxt || subtext;
                } else if (!subtext) {
                    if (i === 1) subtext = rsTrimWords(det.featLines[1] || `건축물 용도: ${(matched && matched.usage) || '근린생활시설'}`, 46);
                    else if (i === 2) subtext = `공용관리비: ${(matched && matched.maintRaw) || '확인'} · 권리금: ${(matched && matched.premRaw) || '협의'}`;
                    else if (i === 3) subtext = '상세 사진과 위치 지도 링크를 DM으로 바로 보내드립니다';
                }
            } else if (!subtext) {
                const rawVis = String(sc.visual || '').trim();
                subtext = looksLikeDirection(rawVis) ? '' : rsTrimWords(rawVis, 50);
            }

            const badge = isRe
                ? (reBadges[i] || `현장 포인트 ${i + 1}`)
                : (sc.time ? `${sc.time} · ${shortTitleBadge}` : `씬 #${i + 1}`);

            const cleanFn = (typeof window !== 'undefined' && window.ChoiCopyWriter && typeof window.ChoiCopyWriter.stripAiTone === 'function')
                ? window.ChoiCopyWriter.stripAiTone
                : (s => String(s || ''));
            return {
                id: 'osmu_sc_' + i,
                type: 'photo',
                photoIdx: i,
                duration: i === 0 ? 3.5 : 4.0,
                badge: cleanFn(badge),
                eyebrow: '',
                headline: cleanFn(headline),
                subtext: cleanFn(subtext),
                script: cleanFn(String(sc.script || '').trim())
            };
        });

        if (isRe) {
            _rsStatutoryLines = det.statLines || [];
            const statBody = det.statLines.length > 0
                ? buildCompleteStatutoryLines(det.statLines, []).join('\n')
                : `매물번호 ${_rsPropNo || '-'} 상세 정보는 choi114.com에서 확인 가능합니다.`;
            built.push({
                id: 'sc_legal',
                type: 'legal',
                photoIdx: -1,
                duration: 4.2,
                badge: `매물번호 ${_rsPropNo || '-'} 상세 정보`,
                headline: _rsTexts.officeName || '최가네부동산공인중개사사무소',
                subtext: statBody,
                script: '최가네부동산공인중개사사무소 대표소장 최이명, 상담 문의 010-3548-4000입니다.'
            });
            _rsScenes = built;
            _rsActiveSceneIdx = 0;
            refreshAutoRsTexts(false);
            renderRsScenesList();
            updateRsCompliancePanel();
            updateScriptDurationHint();
            loadPhotosPool(det.photos);
        } else {
            _rsScenes = built.length > 0 ? built : _rsScenes;
            _rsActiveSceneIdx = 0;
            refreshAutoRsTexts(false);
            renderRsScenesList();
            updateRsCompliancePanel();
            updateScriptDurationHint();
            renderPreviewFrame(0.8);
            ensurePretendardCanvasFonts().then(() => renderPreviewFrame(0.8));
        }
        rsToast('🎬 OSMU 릴스 대본이 9:16 영상 생성기에 자동 탑재되었습니다!');
    }

    window.openReelsStudioFromOsmu = function (payload) {
        if (!payload) return;
        _rsPendingOsmuPayload = payload;
        if (typeof window.showAdminTab === 'function') window.showAdminTab('suite');
        if (typeof window.switchBrokerSuiteSubTab === 'function') window.switchBrokerSuiteSubTab('reels');
        if (_rsMounted) {
            const p = _rsPendingOsmuPayload;
            _rsPendingOsmuPayload = null;
            applyOsmuPayloadToReels(p);
        }
    };

    window.openReelsStudioWithPropNo = function (propNo) {
        const cleanNo = String(propNo || '').replace(/[^0-9]/g, '');
        if (!cleanNo) return;
        window._rsPendingPropNo = cleanNo;
        if (typeof window.showAdminTab === 'function') window.showAdminTab('suite');
        if (typeof window.switchBrokerSuiteSubTab === 'function') window.switchBrokerSuiteSubTab('reels');
        if (_rsMounted && _rsAllPosts.length > 0) {
            const matched = _rsAllPosts.find(m => String(m.propNo || '') === cleanNo);
            if (matched) {
                window._rsPendingPropNo = '';
                window.rsSelectPost(matched.id);
            }
        }
    };

    // =========================================================================
    // MEDIA LIBRARY INTEGRATION (SAVE & LOAD SAVED REELS / BUNDLES)
    // =========================================================================
    window.rsSaveToMediaLibrary = async function (opts = {}) {
        if (typeof window.saveToMediaLibrary !== 'function') {
            if (!opts.silent) rsToast('⚠️ 보관함 모듈(media-library.js)이 아직 로드되지 않았습니다.');
            return { ok: false };
        }
        if (!Array.isArray(_rsScenes) || _rsScenes.length === 0) {
            if (!opts.silent) rsToast('저장할 릴스 씬 데이터가 없습니다.');
            return { ok: false };
        }

        const themeObj = RS_THEMES.find(th => th.id === _rsTheme) || RS_THEMES[0];
        const cleanPhotos = _rsPhotos
            .map(p => String((p && p.url) || '').trim())
            .filter(u => /^https?:\/\//i.test(u))
            .slice(0, 24);
        const clonedScenes = _rsScenes.map((sc, idx) => ({
            id: String(sc.id || `sc_${idx + 1}`),
            type: sc.type === 'legal' ? 'legal' : 'photo',
            photoIdx: Number.isFinite(Number(sc.photoIdx)) ? Number(sc.photoIdx) : idx,
            shotRecipe: String(sc.shotRecipe || 'auto'),
            duration: Number(sc.duration) || 3.5,
            badge: String(sc.badge || ''),
            eyebrow: String(sc.eyebrow || ''),
            bigStat: String(sc.bigStat || ''),
            headline: String(sc.headline || ''),
            subtext: String(sc.subtext || ''),
            script: String(sc.script || '')
        }));

        const isUpdatingExisting = Boolean(_rsCurrentLibraryId);
        const targetId = _rsCurrentLibraryId
            || (_rsMode === 'realestate' && _rsSelectedPost ? `ml_reels_post_${_rsSelectedPost.id}` : `ml_reels_${Date.now()}`);

        let payload;
        if (isUpdatingExisting) {
            // Preserve bundle cards, copies, facts, title, category on existing items
            payload = {
                id: targetId,
                mode: _rsMode,
                theme: _rsTheme,
                propNo: _rsPropNo || '',
                postId: _rsSelectedPost ? String(_rsSelectedPost.id || '') : '',
                reelsScenes: clonedScenes
            };
            if (cleanPhotos.length > 0) payload.photoUrls = cleanPhotos;
        } else {
            const firstHead = String((_rsScenes[0] && _rsScenes[0].headline) || '').replace(/\s+/g, ' ').trim();
            const title = _rsMode === 'realestate' && _rsSelectedPost
                ? `[매물#${_rsPropNo || _rsSelectedPost.propNo || '-'}] ${rsTrimWords(_rsSelectedPost.title || firstHead || '매물 릴스', 44)}`
                : rsTrimWords(firstHead || '9:16 릴스 프로젝트', 50);
            const fullScript = clonedScenes.map(s => s.script).filter(Boolean).join('\n');
            const igCaption = _rsMode === 'realestate'
                ? [
                    `🎬 ${title}`,
                    '',
                    fullScript,
                    '',
                    '🏢 최가네부동산공인중개사사무소 | 대표 개업공인중개사 최이명',
                    '📍 대구광역시 수성구 수성동1가 72-3번지 (등록번호 제27260-2024-00085호)',
                    '📞 010-3548-4000 | 🌐 choi114.com | 최가네부동산로그'
                ].join('\n')
                : [
                    `🎬 ${title}`,
                    '',
                    fullScript,
                    '',
                    '📌 자세한 안내는 댓글 또는 프로필 링크(choi114.com)에서 확인하세요!'
                ].join('\n');

            payload = {
                id: targetId,
                kind: 'reels',
                category: _rsMode === 'realestate' ? '매물 9:16 릴스' : '기획·공구 9:16 릴스',
                title,
                subtitle: `9:16 릴스 · ${clonedScenes.length}컷 · 약 ${getTotalDuration().toFixed(1)}초 · ${themeObj ? themeObj.label : _rsTheme}`,
                tags: _rsMode === 'realestate'
                    ? ['9:16릴스', '대구부동산', _rsPropNo ? `매물${_rsPropNo}` : '최가네매물']
                    : ['9:16릴스', '최가네부동산'],
                propNo: _rsPropNo || '',
                postId: _rsSelectedPost ? String(_rsSelectedPost.id || '') : '',
                mode: _rsMode,
                theme: _rsTheme,
                photoUrls: cleanPhotos,
                reelsScenes: clonedScenes,
                copies: {
                    instagram: igCaption,
                    threads: `${title}\n\n${clonedScenes.slice(0, 3).map((s, i) => `${i + 1}) ${s.headline.replace(/\n/g, ' ')}`).join('\n')}\n\n자세한 내용: choi114.com`,
                    blog: `[추천 제목] ${title}\n\n${fullScript}`
                }
            };
        }

        const res = await window.saveToMediaLibrary(payload, { silent: Boolean(opts.silent) });
        if (res && res.ok && res.id) {
            _rsCurrentLibraryId = res.id;
        }
        return res;
    };

    function applyLibraryItemToReels(item) {
        if (!item) return;
        _rsCurrentLibraryId = String(item.id || '');
        const isRe = item.mode === 'realestate' || item.mode === 'property' || Boolean(item.propNo || item.postId);
        _rsMode = isRe ? 'realestate' : 'commerce';

        ['realestate', 'commerce'].forEach(m => {
            const btn = document.getElementById(`rs-mode-${m}`);
            if (!btn) return;
            const sub = btn.querySelector('div:last-child');
            if (m === _rsMode) {
                btn.className = 'p-3 rounded-xl border-2 border-[#0B2545] bg-[#0B2545] text-white text-left cursor-pointer transition shadow-xs min-w-0';
                if (sub) sub.className = 'text-[11px] opacity-85 mt-0.5';
            } else {
                btn.className = 'p-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left cursor-pointer transition min-w-0';
                if (sub) sub.className = 'text-[11px] text-slate-500 mt-0.5';
            }
        });
        const rePicker = document.getElementById('rs-re-picker');
        if (rePicker) rePicker.classList.toggle('hidden', !isRe);

        let matched = null;
        if (isRe) {
            const targetId = String(item.postId || '').trim();
            const targetNo = String(item.propNo || '').replace(/[^0-9]/g, '');
            if (targetId) matched = _rsAllPosts.find(m => String(m.id) === targetId) || null;
            if (!matched && targetNo) matched = _rsAllPosts.find(m => String(m.propNo || '') === targetNo) || null;
            if (matched) {
                _rsSelectedPost = matched;
                populateRsPostDropdown();
                const sel = document.getElementById('rs-post-select');
                if (sel) sel.value = String(matched.id);
            }
            _rsPropNo = (matched && matched.propNo) || targetNo || String(item.propNo || '');
        } else {
            _rsPropNo = '';
        }

        if (item.theme && RS_THEMES.some(th => th.id === item.theme)) {
            window.rsSetTheme(item.theme);
        }

        const rawScenes = Array.isArray(item.reelsScenes) ? item.reelsScenes : [];
        _rsScenes = rawScenes.map((sc, i) => ({
            id: String(sc.id || `lib_sc_${i + 1}`),
            type: sc.type === 'legal' ? 'legal' : 'photo',
            photoIdx: Number.isFinite(Number(sc.photoIdx)) ? Number(sc.photoIdx) : i,
            duration: Number(sc.duration) || 4.0,
            badge: String(sc.badge || `씬 #${i + 1}`),
            eyebrow: String(sc.eyebrow || sc.bigStat || ''),
            bigStat: String(sc.bigStat || ''),
            headline: String(sc.headline || ''),
            subtext: String(sc.subtext || ''),
            script: String(sc.script || '')
        }));

        _rsActiveSceneIdx = 0;
        const det = matched ? extractPostDetails(matched) : { photos: [], statLines: [] };
        _rsStatutoryLines = det.statLines || [];
        refreshAutoRsTexts(true);
        if (item.brandTexts && typeof item.brandTexts === 'object') {
            if (item.brandTexts.brandTop !== undefined) {
                _rsTexts.brandTop = String(item.brandTexts.brandTop);
                _rsTexts.eyebrowSub = String(item.brandTexts.brandTop);
                _rsTextsDirty.brandTop = true;
                _rsTextsDirty.eyebrowSub = true;
            }
            if (item.brandTexts.reelsFooter !== undefined) {
                _rsTexts.footerLeft = String(item.brandTexts.reelsFooter);
                _rsTexts.footerRight = '';
                _rsTextsDirty.footerLeft = true;
                _rsTextsDirty.footerRight = true;
            }
            syncRsGlobalTextInputs();
        }
        renderRsScenesList();
        updateRsCompliancePanel();
        updateScriptDurationHint();

        const photoPool = (Array.isArray(item.photoUrls) && item.photoUrls.length > 0)
            ? item.photoUrls
            : det.photos;
        if (photoPool && photoPool.length > 0) {
            loadPhotosPool(photoPool);
        } else {
            _rsPhotoLoadSeq++;
            _rsPhotos = [];
            renderRsPhotoStrip();
            renderPreviewFrame(0.8);
            ensurePretendardCanvasFonts().then(() => renderPreviewFrame(0.8));
        }
        rsToast(`🎬 보관함 "${rsTrimWords(item.title || '릴스', 24)}" 프로젝트를 릴스 스튜디오(15테마·BGM)로 불러왔습니다!`);
    }

    window.openReelsStudioFromLibrary = function (item) {
        if (!item) return;
        _rsPendingLibraryItem = item;
        if (typeof window.showAdminTab === 'function') window.showAdminTab('suite');
        if (typeof window.switchBrokerSuiteSubTab === 'function') window.switchBrokerSuiteSubTab('reels');
        if (_rsMounted) {
            const libItem = _rsPendingLibraryItem;
            _rsPendingLibraryItem = null;
            applyLibraryItemToReels(libItem);
        }
    };
})();
