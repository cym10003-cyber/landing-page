/**
 * 최가네부동산 0원 나노 바나나 3 (Google Nano Banana 3) 사진 보정 · 가상 시안 · 브랜드 스타일 프롬프트 도우미 (v2)
 * - 유료 API 과금 0원: 무료/Ultra Gemini 웹(gemini.google.com/image)과 초간편 클립보드 연동
 * - 매물 검색·선택 + 매물 사진 1클릭 클립보드 이미지 복사(Ctrl+V로 폴더 없이 Gemini에 바로 첨부!)
 * - 시니어·모바일 친화 대형 가독성 폰트(15~22px) + 자체 스코프 CSS (Tailwind 미포함 페이지에서도 동일 UI)
 */
(function () {
    'use strict';

    const GEMINI_IMAGE_URL = 'https://gemini.google.com/image';
    const GEMINI_APP_URL = 'https://gemini.google.com/app';

    const NB_INDUSTRIES = [
        { id: 'cafe', label: '☕ 모던 카페', interior: '따뜻한 우드·화이트 톤의 감성 모던 카페 (에스프레소 바, 간접조명, 깔끔한 테이블 배치)', sign: '모던 카페' },
        { id: 'clinic', label: '🏥 한의원·병의원', interior: '신뢰감 있는 화이트·우드 톤의 깔끔한 한의원/의원 대기실 및 인포데스크 (따뜻한 조명, 고급 마감)', sign: '한의원' },
        { id: 'office', label: '🏢 법인 사무실', interior: '모던한 글라스 파티션 회의실과 화이트 데스크·우드 포인트가 어우러진 프리미엄 법인 오피스', sign: '오피스' },
        { id: 'restaurant', label: '🍽️ 프리미엄 식당', interior: '세련된 조명의 깔끔한 다이닝 홀과 오픈 주방이 돋보이는 프리미엄 외식 매장', sign: '다이닝' },
        { id: 'beauty', label: '💅 뷰티·스튜디오', interior: '화사한 아이보리·베이지 톤의 미니멀 뷰티샵/네일/피부관리 스튜디오 인테리어', sign: '뷰티 스튜디오' },
        { id: 'commerce', label: '🛍️ 공구·상품 컷', interior: '자연광이 들어오는 깔끔한 스튜디오 테이블 위 프리미엄 제품 연출컷', sign: '브랜드 상품' }
    ];

    let _nbPostsCache = [];
    let _nbPostSearch = '';
    let _nbSelectedPostId = '';
    let _nbState = {
        propNo: '',
        title: '',
        location: '대구광역시',
        area: '',
        trade: '',
        industryId: 'cafe',
        shopName: 'OO한의원',
        customThumbTitle: '',
        sourceHint: '',
        photos: [],
        selectedPhotoIdx: 0
    };

    function nbEsc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function extractImageUrlsFromPost(post) {
        if (!post) return [];
        const urls = [];
        const seen = new Set();
        const add = (raw) => {
            const u = String(raw || '').trim();
            if (!u || seen.has(u)) return;
            if (!/^https?:\/\/|^data:image\//i.test(u)) return;
            if (/kakao|naver\.me|youtube|youtu\.be|map\.|blog\.naver/i.test(u) && !/\.(?:jpg|jpeg|png|webp|gif)(?:\?|$)/i.test(u)) return;
            seen.add(u);
            urls.push(u);
        };
        if (post.image) add(post.image);
        if (Array.isArray(post.images)) post.images.forEach(add);
        const content = String(post.content || '');
        const mdRe = /!\[[^\]]*\]\(([^)\s]+)\)/g;
        let m;
        while ((m = mdRe.exec(content)) !== null) add(m[1]);
        const htmlRe = /<img[^>]+src=["']([^"']+)["']/gi;
        while ((m = htmlRe.exec(content)) !== null) add(m[1]);
        return urls.slice(0, 16);
    }

    function detectIndustryFromText(txt, mode) {
        const s = String(txt || '');
        if (/한의원|병원|의원|치과|약국/.test(s)) return 'clinic';
        if (/사무실|오피스|사옥/.test(s)) return 'office';
        if (/식당|음식점|고기|호프|주점/.test(s)) return 'restaurant';
        if (/네일|미용|뷰티|피부|스튜디오/.test(s)) return 'beauty';
        if (mode === 'commerce') return 'commerce';
        if (/카페|커피|베이커리/.test(s)) return 'cafe';
        return _nbState.industryId || 'cafe';
    }

    function getPostPropNo(post) {
        if (!post) return '';
        if (typeof window.getPropertyDisplayNumber === 'function') {
            try { return String(window.getPropertyDisplayNumber(post) || ''); } catch (_) {}
        }
        const m = `${post.title || ''} ${post.content || ''}`.match(/매물\s*번호\s*[:：]?\s*([0-9]{3,5})/);
        return (m && m[1]) || String(post.id || '').slice(-4);
    }

    function applyPostToNbState(post) {
        if (!post) return;
        _nbSelectedPostId = String(post.id || '');
        const propNo = getPostPropNo(post);
        const content = String(post.content || '');
        const areaMatch = content.match(/(?:전용\s*면적|연면적|면적)\s*[:：]\s*([^\n]+)/);
        const areaRaw = areaMatch ? areaMatch[1].replace(/[*#`]/g, '').trim().slice(0, 30) : '';
        _nbState.propNo = propNo;
        _nbState.title = String(post.title || '').trim();
        _nbState.location = String(post.address || '대구광역시').trim();
        _nbState.area = areaRaw;
        _nbState.customThumbTitle = _nbState.title.slice(0, 36);
        _nbState.industryId = detectIndustryFromText(`${_nbState.title} ${_nbState.location}`, '');
        _nbState.photos = extractImageUrlsFromPost(post);
        _nbState.selectedPhotoIdx = 0;
    }

    async function ensurePostsLoaded() {
        if (_nbPostsCache.length > 0) return _nbPostsCache;
        try {
            if (typeof window.getPosts === 'function') {
                const list = await window.getPosts();
                if (Array.isArray(list) && list.length > 0) {
                    _nbPostsCache = list.filter(p => p && (!p.category || p.category === '매물리스트' || p.address));
                    return _nbPostsCache;
                }
            }
        } catch (_) {}
        return _nbPostsCache;
    }

    function ensureStyleInjected() {
        const existing = document.getElementById('nb-helper-style');
        if (existing) existing.remove();
        const style = document.createElement('style');
        style.id = 'nb-helper-style';
        style.textContent = `
            .nb-backdrop {
                position: fixed; inset: 0; z-index: 99990;
                background: rgba(2, 6, 23, 0.76);
                backdrop-filter: blur(4px);
                display: flex; align-items: center; justify-content: center;
                padding: 14px; box-sizing: border-box;
                font-family: 'Pretendard Variable', 'Pretendard', -apple-system, BlinkMacSystemFont, 'Malgun Gothic', sans-serif;
            }
            .nb-backdrop.is-hidden { display: none !important; }
            .nb-modal {
                width: 100%; max-width: 1060px; max-height: 94vh;
                background: #FFFFFF; color: #0F172A;
                border-radius: 22px; border: 1px solid #CBD5E1;
                box-shadow: 0 28px 70px rgba(2, 6, 23, 0.48);
                display: flex; flex-direction: column; overflow: hidden;
                box-sizing: border-box;
            }
            .nb-head {
                background: linear-gradient(135deg, #0B2545 0%, #003891 100%);
                color: #FFFFFF; padding: 18px 24px;
                display: flex; align-items: flex-start; justify-content: space-between; gap: 14px;
                flex-shrink: 0;
            }
            .nb-head-title { font-size: 22px; font-weight: 900; line-height: 1.35; margin: 0; letter-spacing: -0.02em; }
            .nb-head-sub { font-size: 14.5px; color: #DBEAFE; margin-top: 5px; line-height: 1.5; font-weight: 600; }
            .nb-close {
                width: 42px; height: 42px; border-radius: 12px;
                background: rgba(255,255,255,0.16); color: #FFFFFF;
                border: 1px solid rgba(255,255,255,0.28);
                font-size: 24px; font-weight: 800; line-height: 1;
                cursor: pointer; flex-shrink: 0;
                display: inline-flex; align-items: center; justify-content: center;
            }
            .nb-close:hover { background: rgba(255,255,255,0.28); }
            .nb-body {
                padding: 18px 24px 24px; overflow-y: auto; overflow-x: hidden;
                display: flex; flex-direction: column; gap: 16px;
                box-sizing: border-box;
            }
            .nb-body > * { flex-shrink: 0; }
            .nb-top-bar {
                display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
                background: #FEFCE8; border: 1.5px solid #FACC15; border-radius: 16px; padding: 14px 18px;
            }
            .nb-top-bar-text { font-size: 15px; color: #713F12; font-weight: 700; line-height: 1.65; flex: 1 1 300px; min-width: 0; }
            .nb-launch-group { display: flex; flex-wrap: wrap; gap: 8px; }
            .nb-btn {
                display: inline-flex; align-items: center; justify-content: center; gap: 6px;
                border-radius: 11px; font-size: 15px; font-weight: 800;
                padding: 10px 16px; min-height: 44px; cursor: pointer; text-decoration: none;
                border: 1.5px solid transparent; transition: all 0.15s ease;
                white-space: nowrap; box-sizing: border-box;
            }
            .nb-btn-primary { background: #003891; color: #FFFFFF; }
            .nb-btn-primary:hover { background: #002661; }
            .nb-btn-emerald { background: #059669; color: #FFFFFF; }
            .nb-btn-emerald:hover { background: #047857; }
            .nb-btn-gold { background: #F59E0B; color: #0F172A; }
            .nb-btn-gold:hover { background: #D97706; color: #FFFFFF; }
            .nb-btn-ghost { background: #F8FAFC; color: #0F172A; border-color: #CBD5E1; }
            .nb-btn-ghost:hover { background: #E2E8F0; }
            .nb-photo-section {
                background: #EFF6FF; border: 1.5px solid #93C5FD; border-radius: 16px;
                padding: 16px 18px; display: flex; flex-direction: column; gap: 12px;
            }
            .nb-section-head {
                display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
            }
            .nb-section-title { font-size: 16.5px; font-weight: 900; color: #0B2545; line-height: 1.4; }
            .nb-section-sub { font-size: 13.5px; color: #1E40AF; font-weight: 700; margin-top: 2px; }
            .nb-post-picker {
                display: flex; flex-wrap: wrap; gap: 8px; align-items: center;
            }
            .nb-post-picker input, .nb-post-picker select {
                border: 1.5px solid #93C5FD; border-radius: 10px;
                padding: 9px 12px; font-size: 14.5px; font-weight: 700;
                background: #FFFFFF; color: #0F172A; min-height: 44px; box-sizing: border-box;
            }
            .nb-post-picker input { flex: 1 1 180px; min-width: 0; }
            .nb-post-picker select { flex: 2 1 280px; min-width: 0; max-width: 100%; }
            .nb-photo-strip {
                display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 12px;
                max-height: 410px; overflow-y: auto; padding: 2px 4px 4px 2px;
                align-items: start;
            }
            .nb-photo-card {
                background: #FFFFFF; border: 2px solid #CBD5E1; border-radius: 14px;
                overflow: hidden; display: flex; flex-direction: column;
                align-self: start;
                transition: border-color 0.15s ease, box-shadow 0.15s ease;
            }
            .nb-photo-card.is-selected {
                border-color: #003891; box-shadow: 0 0 0 3px rgba(0, 56, 145, 0.22);
            }
            .nb-photo-thumb-wrap {
                position: relative; width: 100%; height: 138px; flex-shrink: 0;
                background: #0F172A; cursor: pointer; overflow: hidden;
            }
            .nb-photo-thumb {
                width: 100%; height: 100%; object-fit: cover; display: block;
            }
            .nb-photo-num {
                position: absolute; top: 8px; left: 8px;
                background: rgba(11, 37, 69, 0.88); color: #FFFFFF;
                font-size: 13px; font-weight: 900; padding: 4px 10px; border-radius: 999px;
                box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
            }
            .nb-photo-actions {
                display: flex; gap: 6px; padding: 8px; background: #F8FAFC; flex-shrink: 0;
                border-top: 1px solid #E2E8F0;
            }
            .nb-photo-btn {
                flex: 1 1 0; min-height: 38px; border-radius: 9px;
                font-size: 13.5px; font-weight: 900; padding: 6px 8px;
                cursor: pointer; border: 1px solid #CBD5E1; background: #FFFFFF; color: #0F172A;
                display: inline-flex; align-items: center; justify-content: center; gap: 4px;
                white-space: nowrap;
            }
            .nb-photo-btn.primary { background: #003891; color: #FFFFFF; border-color: #003891; flex: 1.65 1 0; }
            .nb-photo-btn.primary:hover { background: #002661; }
            .nb-photo-btn:hover { background: #E2E8F0; }
            .nb-photo-empty {
                background: #FFFFFF; border: 1.5px dashed #93C5FD; border-radius: 12px;
                padding: 14px 16px; font-size: 14.5px; color: #334155; font-weight: 700; line-height: 1.55;
            }
            .nb-controls {
                background: #F8FAFC; border: 1.5px solid #E2E8F0; border-radius: 16px;
                padding: 16px 18px; display: flex; flex-direction: column; gap: 12px;
            }
            .nb-ctrl-grid {
                display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px;
            }
            .nb-field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
            .nb-field label { font-size: 14px; font-weight: 800; color: #334155; }
            .nb-field input {
                width: 100%; box-sizing: border-box;
                border: 1.5px solid #CBD5E1; border-radius: 10px;
                padding: 10px 12px; font-size: 15.5px; font-weight: 700; color: #0F172A;
                background: #FFFFFF; min-height: 44px;
            }
            .nb-field input:focus { outline: none; border-color: #003891; box-shadow: 0 0 0 3px rgba(0,56,145,0.14); }
            .nb-chips { display: flex; flex-wrap: wrap; gap: 8px; }
            .nb-chip {
                padding: 8px 14px; border-radius: 999px; font-size: 14.5px; font-weight: 800;
                background: #FFFFFF; color: #1E293B; border: 1.5px solid #CBD5E1; cursor: pointer;
                transition: all 0.14s ease; min-height: 40px;
            }
            .nb-chip.is-active { background: #0B2545; color: #FFFFFF; border-color: #0B2545; }
            .nb-cards {
                display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 14px;
            }
            .nb-card {
                border: 1.5px solid #CBD5E1; border-radius: 16px; background: #FFFFFF;
                padding: 16px 18px; display: flex; flex-direction: column; gap: 10px;
                box-shadow: 0 3px 12px rgba(15,23,42,0.05); min-width: 0;
            }
            .nb-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
            .nb-card-title { font-size: 16.5px; font-weight: 900; color: #0B2545; line-height: 1.4; }
            .nb-tool-pill {
                font-size: 12.5px; font-weight: 900; padding: 4px 10px; border-radius: 999px;
                background: #EFF6FF; color: #1D4ED8; border: 1px solid #93C5FD;
                white-space: nowrap; flex-shrink: 0;
            }
            .nb-tool-pill.warn { background: #FEF3C7; color: #92400E; border-color: #F59E0B; }
            .nb-card-desc { font-size: 14px; color: #334155; line-height: 1.55; font-weight: 600; }
            .nb-prompt-box {
                width: 100%; box-sizing: border-box;
                min-height: 124px; max-height: 190px; resize: vertical;
                border: 1.5px solid #CBD5E1; border-radius: 12px;
                padding: 11px 13px; font-size: 14.5px; line-height: 1.6;
                color: #0F172A; background: #F8FAFC; font-family: inherit; font-weight: 500;
            }
            .nb-card-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: auto; }
            .nb-card-actions .nb-btn { flex: 1 1 140px; font-size: 14.5px; padding: 10px 12px; }
            .nb-legal-box {
                background: #ECFDF5; border: 1.5px solid #34D399; border-radius: 14px;
                padding: 14px 18px; font-size: 14.5px; color: #065F46; line-height: 1.65; font-weight: 600;
            }
            .nb-toast {
                position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
                z-index: 99999; background: #0B2545; color: #FFFFFF;
                padding: 13px 22px; border-radius: 999px; font-size: 15.5px; font-weight: 800;
                box-shadow: 0 12px 34px rgba(2,6,23,0.42);
                opacity: 0; pointer-events: none; transition: opacity 0.2s ease;
                max-width: calc(100vw - 28px); text-align: center; line-height: 1.45;
            }
            .nb-toast.is-show { opacity: 1; }
            @media (max-width: 560px) {
                .nb-backdrop { padding: 6px; }
                .nb-head { padding: 14px 16px; }
                .nb-body { padding: 14px 14px 18px; }
                .nb-head-title { font-size: 18px; }
                .nb-head-sub { font-size: 13px; }
                .nb-cards { grid-template-columns: 1fr; }
                .nb-photo-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .nb-btn { font-size: 14px; padding: 9px 12px; }
            }
        `;
        document.head.appendChild(style);
    }

    let _nbToastTimer = null;
    function showNbToast(msg) {
        let el = document.getElementById('nb-helper-toast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'nb-helper-toast';
            el.className = 'nb-toast';
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.classList.add('is-show');
        clearTimeout(_nbToastTimer);
        _nbToastTimer = setTimeout(() => el.classList.remove('is-show'), 3400);
    }

    async function copyNbText(text) {
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(text);
                return true;
            }
        } catch (_) {}
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            return true;
        } catch (_) {
            return false;
        }
    }

    function imageUrlToPngBlob(url) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                try {
                    const maxSide = 2048;
                    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
                    const w = Math.max(1, Math.round((img.naturalWidth || 800) * scale));
                    const h = Math.max(1, Math.round((img.naturalHeight || 600) * scale));
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, w, h);
                    canvas.toBlob((blob) => {
                        if (blob) resolve(blob);
                        else reject(new Error('PNG 변환 실패'));
                    }, 'image/png');
                } catch (err) {
                    reject(err);
                }
            };
            img.onerror = () => reject(new Error('이미지 로드 실패'));
            img.src = url;
        });
    }

    async function copyPhotoImageToClipboard(url, photoNum, openGeminiAfter = false) {
        if (!url) {
            showNbToast('복사할 매물 사진이 없습니다.');
            return false;
        }
        showNbToast(`⏳ ${photoNum}번 사진을 클립보드에 복사하는 중...`);
        try {
            if (navigator.clipboard && typeof window.ClipboardItem === 'function') {
                const pngBlob = await imageUrlToPngBlob(url);
                await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': pngBlob })]);
                if (openGeminiAfter) {
                    showNbToast(`✅ ${photoNum}번 사진 복사 완료! 열린 Gemini 창에 Ctrl+V 하면 사진이 바로 올라갑니다.`);
                    window.open(GEMINI_IMAGE_URL, '_blank', 'noopener,noreferrer');
                } else {
                    showNbToast(`✅ ${photoNum}번 사진 복사 완료! Gemini 입력창에서 Ctrl+V 눌러 바로 첨부하세요.`);
                }
                return true;
            }
        } catch (err) {
            console.warn('[nano-banana] clipboard image copy fallback:', err);
        }
        // Fallback: download image cleanly so user has it immediately in Downloads
        await downloadPhotoFile(url, photoNum);
        if (openGeminiAfter) {
            window.open(GEMINI_IMAGE_URL, '_blank', 'noopener,noreferrer');
        }
        showNbToast(`💾 브라우저 제한으로 ${photoNum}번 사진을 다운로드했습니다. Gemini 창에 끌어다 놓아주세요!`);
        return false;
    }

    async function downloadPhotoFile(url, photoNum) {
        const fname = `choi114_${_nbState.propNo || 'photo'}_${photoNum}.png`;
        try {
            const blob = await imageUrlToPngBlob(url);
            const objUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = objUrl;
            a.download = fname;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
            showNbToast(`💾 ${photoNum}번 사진 저장 완료 (${fname})`);
            return true;
        } catch (_) {
            const a = document.createElement('a');
            a.href = url;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.download = fname;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            return false;
        }
    }

    function buildPromptPresets() {
        const ind = NB_INDUSTRIES.find(x => x.id === _nbState.industryId) || NB_INDUSTRIES[0];
        const loc = (_nbState.location || '대구광역시').trim();
        const area = (_nbState.area || '').trim();
        const propNo = (_nbState.propNo || '').trim();
        const title = (_nbState.title || '').trim();
        const shopName = (_nbState.shopName || ind.sign || 'OO매장').trim();
        const thumbTitle = (_nbState.customThumbTitle || title || `${loc} 핵심 상가·사무실 시세 정리`).trim();
        const spaceHint = [loc, area ? `약 ${area}` : '', title ? `(${title.slice(0, 32)})` : ''].filter(Boolean).join(' ');

        return [
            {
                id: 'cleanup',
                title: '1. 🧹 현장 사진 클린업 (번호판·잡짐 제거 + 채광)',
                tool: 'Erase + Restyle',
                needsAiBadge: false,
                desc: '차량 번호판·행인·전단지·기존 짐만 지우고 맑은 자연 채광으로 보정합니다. 구조 왜곡 금지 지시 포함.',
                prompt: [
                    `이 상업용 부동산 현장 사진(${spaceHint || '대구 상가/사무실'})을 깔끔하게 보정해 줘.`,
                    `1) [Erase] 사진 속 주차된 차량 번호판, 지나가는 사람, 바닥 쓰레기·전단지, 기존 세입자의 지저분한 잡동사니와 전선만 자연스럽게 지워 줘.`,
                    `2) [Restyle] 흐리거나 어두운 조명을 맑은 낮의 깨끗하고 자연스러운 부동산 촬영 채광으로 보정해 줘.`,
                    `3) [중요 원칙] 건물의 실제 구조, 창문 위치, 기둥, 천장 높이, 면적 비율, 주변 도로 형태는 절대 과장하거나 새로 만들지 말고 원본 그대로 유지해 줘.`
                ].join('\n')
            },
            {
                id: 'resize_916',
                title: '2. 📱 가로 매물 사진 → 9:16 릴스·쇼츠 세로 확장',
                tool: 'Resize (9:16)',
                needsAiBadge: false,
                desc: '가로로 찍은 사진을 잘림 없이 9:16 세로 비율로 자연스럽게 확장해 릴스 스튜디오에 바로 올립니다.',
                prompt: [
                    `이 가로 방향 매물 사진을 인스타그램 릴스·유튜브 쇼츠용 9:16 세로 비율(고화질 2K)로 자연스럽게 Resize 확장해 줘.`,
                    `- 원본 사진의 핵심 공간(내부 전경 또는 건물 외관)은 중앙에 그대로 유지하고, 위쪽(천장/맑은 하늘)과 아래쪽(바닥/진입로)만 이질감 없이 이어지게 자연 확장해 줘.`,
                    `- 상단 18%와 하단 32%에는 릴스 자막이 올라갈 예정이니, 너무 복잡한 패턴 대신 깔끔하게 정리된 톤으로 확장해 줘.`,
                    `- 원본 건물의 구조나 간판, 창문 개수는 왜곡하지 마.`
                ].join('\n')
            },
            {
                id: 'virtual_staging',
                title: `3. 🛋️ 공실 → ${ind.label} 가상 인테리어 시안`,
                tool: 'Restyle · 배지 권장',
                needsAiBadge: true,
                desc: '휑한 공실 사진에 추천 업종 인테리어를 입혀 임차인 브리핑 설득력을 높입니다. (업로드 시 AI 배지 ON!)',
                prompt: [
                    `이 공실 상가·사무실 사진(${spaceHint || '대구 상가'})의 실제 벽체, 창문 위치, 기둥, 바닥 면적, 천장고 구조는 100% 그대로 유지한 상태에서,`,
                    `[Restyle] ${ind.interior} 컨셉으로 입점했을 때의 사실적인 가상 인테리어 시안(아키텍처 포토 스타일)을 만들어 줘.`,
                    `- 과장된 합성 티 없이 실제 대구 상권에 바로 시공 가능한 현실적인 자재와 조명 비율로 표현해 줘.`,
                    `- 카메라 앵글과 원근감은 원본 사진과 완전히 동일하게 유지해 줘.`
                ].join('\n')
            },
            {
                id: 'signboard',
                title: `4. 🪧 건물 외관 가상 간판 시안 (${shopName})`,
                tool: 'Select · 배지 권장',
                needsAiBadge: true,
                desc: '건물 외관 사진의 기존 간판 자리에 예비 임차인 상호를 자연스럽게 얹어 계약 결정을 앞당깁니다.',
                prompt: [
                    `이 건물 외관 사진에서 [Select] 기존 간판(또는 빈 간판 자리) 영역만 선택해서 교체해 줘.`,
                    `- 새 간판 상호명(정확한 한글 표기): "${shopName}"`,
                    `- 스타일: 깔끔하고 가독성 높은 현대식 입체 채널 간판(고급 네이비·화이트 또는 골드 포인트), 건물 외벽 재질과 원근감·그림자에 자연스럽게 맞추어 줘.`,
                    `- 간판을 제외한 건물 외벽, 창문, 도로, 주변 상가는 원본 그대로 유지해 줘.`
                ].join('\n')
            },
            {
                id: 'brand_style',
                title: '5. 🎨 최가네 @choi114 브랜드 스타일 저장 + 썸네일',
                tool: 'Style Saving (@choi114)',
                needsAiBadge: false,
                desc: '영상 핵심 기능! 브랜드 컬러(#003891)와 한글 폰트를 1번 저장해 블로그·유튜브 썸네일을 통일합니다.',
                prompt: [
                    `[최가네부동산 브랜드 스타일 가이드 — Gemini에서 @choi114 스타일로 저장 후 재사용]`,
                    `- 브랜드 메인 컬러: 딥 네이비(#0B2545), 최가네 블루(#003891), 골드 포인트(#E8C574), 깨끗한 화이트(#FFFFFF)`,
                    `- 타이포그래피: 깔끔하고 굵은 고딕 한글 폰트 (Noto Sans KR / Pretendard 스타일), 오타 없는 선명한 한글`,
                    `- 구도: 상업용 부동산 전문 매거진·에디토리얼 스타일, 여백이 정돈되고 신뢰감 있는 고급 레이아웃 (16:9 유튜브/블로그 썸네일)`,
                    `- 메인 한글 카피: "${thumbTitle}"`,
                    `- 하단 작은 서명: "최가네부동산 · choi114.com${propNo ? ' · NO.' + propNo : ''}"`,
                    `- 과한 네온·저렴한 전단지 느낌은 제외하고 깔끔한 프리미엄 금융/부동산 리포트 톤으로 제작해 줘.`
                ].join('\n')
            },
            {
                id: 'commerce_cut',
                title: '6. 🛍️ 투잡·공구 대충 찍은 상품 → 스튜디오 컷 & 한글화',
                tool: 'Erase + Restyle',
                needsAiBadge: false,
                desc: '책상에서 폰으로 찍은 제품 사진의 잡배경·외국어 라벨을 정리하고 쇼핑몰 상세 컷으로 바꿉니다.',
                prompt: [
                    `책상에서 촬영한 이 제품 사진을 프리미엄 스마트스토어·인스타 공구용 스튜디오 제품 사진으로 바꿔 줘.`,
                    `1) [Erase] 제품 외 지저분한 배경과 불필요한 외국어 문구만 깔끔하게 정리해 줘.`,
                    `2) [Restyle] 밝은 대리석/우드 테이블 위 자연광이 은은하게 들어오는 고해상도 상업 스튜디오 촬영 톤으로 변환해 줘.`,
                    `3) 제품 본체의 형태와 실제 색상·비율은 그대로 유지하고, 상단 여백에 카드뉴스/릴스 자막을 올릴 수 있게 정돈해 줘.`
                ].join('\n')
            }
        ];
    }

    function buildPostOptionsHtml() {
        const q = (_nbPostSearch || '').trim().toLowerCase();
        const filtered = _nbPostsCache.filter(p => {
            if (!q) return true;
            const no = getPostPropNo(p);
            const hay = `${no} ${p.title || ''} ${p.address || ''}`.toLowerCase();
            return hay.includes(q);
        }).slice(0, 120);

        if (_nbSelectedPostId && !filtered.some(p => String(p.id || '') === _nbSelectedPostId)) {
            const selObj = _nbPostsCache.find(p => String(p.id || '') === _nbSelectedPostId);
            if (selObj) filtered.unshift(selObj);
        }

        const headOpt = `<option value="">-- 내 매물 선택 (${_nbPostsCache.length}건 중 선택하면 사진 자동 로드) --</option>`;
        return headOpt + filtered.map(p => {
            const pid = String(p.id || '');
            const no = getPostPropNo(p);
            const imgCnt = extractImageUrlsFromPost(p).length;
            const label = `[#${no}] ${String(p.title || '').slice(0, 38)} (사진 ${imgCnt}장)`;
            return `<option value="${nbEsc(pid)}" ${pid === _nbSelectedPostId ? 'selected' : ''}>${nbEsc(label)}</option>`;
        }).join('');
    }

    function renderNbModalContent() {
        const host = document.getElementById('nb-helper-backdrop');
        if (!host) return;
        const presets = buildPromptPresets();
        const photos = Array.isArray(_nbState.photos) ? _nbState.photos : [];
        if (_nbState.selectedPhotoIdx >= photos.length) _nbState.selectedPhotoIdx = 0;
        const selPhotoUrl = photos[_nbState.selectedPhotoIdx] || '';

        const indChips = NB_INDUSTRIES.map(ind => `
            <button type="button" class="nb-chip${ind.id === _nbState.industryId ? ' is-active' : ''}" data-nb-ind="${nbEsc(ind.id)}">${nbEsc(ind.label)}</button>
        `).join('');

        const photosHtml = photos.length > 0
            ? `<div class="nb-photo-strip">
                ${photos.map((url, idx) => `
                    <div class="nb-photo-card${idx === _nbState.selectedPhotoIdx ? ' is-selected' : ''}">
                        <div class="nb-photo-thumb-wrap" data-nb-select-photo="${idx}" title="클릭하여 작업할 사진 선택">
                            <img class="nb-photo-thumb" crossorigin="anonymous" src="${nbEsc(url)}" alt="매물 사진 ${idx + 1}" loading="lazy" />
                            <span class="nb-photo-num">${idx === _nbState.selectedPhotoIdx ? '✓ ' : ''}사진 ${idx + 1}</span>
                        </div>
                        <div class="nb-photo-actions">
                            <button type="button" class="nb-photo-btn primary" data-nb-copy-photo="${idx}" title="사진 자체를 클립보드에 복사 (Gemini에 Ctrl+V)">📋 사진 복사</button>
                            <button type="button" class="nb-photo-btn" data-nb-save-photo="${idx}" title="원본 PNG 다운로드">💾 저장</button>
                        </div>
                    </div>
                `).join('')}
            </div>`
            : `<div class="nb-photo-empty">
                위 <b>내 매물 선택</b>에서 매물을 고르시면 등록된 현장 사진이 여기에 바로 나타납니다.
                폴더에서 사진을 일일이 찾을 필요 없이 <b>[📋 사진 복사]</b>를 누르고 Gemini에서 <b>Ctrl+V</b> 하세요!
            </div>`;

        const cardsHtml = presets.map(p => `
            <div class="nb-card">
                <div class="nb-card-head">
                    <div class="nb-card-title">${nbEsc(p.title)}</div>
                    <span class="nb-tool-pill${p.needsAiBadge ? ' warn' : ''}">${nbEsc(p.tool)}</span>
                </div>
                <div class="nb-card-desc">${nbEsc(p.desc)}</div>
                <textarea class="nb-prompt-box" data-nb-prompt-id="${nbEsc(p.id)}" spellcheck="false">${nbEsc(p.prompt)}</textarea>
                <div class="nb-card-actions">
                    <button type="button" class="nb-btn nb-btn-ghost" data-nb-copy="${nbEsc(p.id)}">📋 프롬프트 복사</button>
                    <button type="button" class="nb-btn nb-btn-primary" data-nb-go="${nbEsc(p.id)}">🍌 복사 + Gemini 열기</button>
                </div>
            </div>
        `).join('');

        host.innerHTML = `
            <div class="nb-modal" role="dialog" aria-modal="true" aria-labelledby="nb-modal-heading">
                <div class="nb-head">
                    <div style="min-width:0;">
                        <h2 id="nb-modal-heading" class="nb-head-title">🍌 구글 나노 바나나 3 (0원) 사진 보정 · 가상 시안 도우미</h2>
                        <div class="nb-head-sub">대표님 Gemini Ultra/무료 계정으로 추가 과금 0원 · 폴더에서 사진 찾을 필요 없이 1클릭 복사 → Ctrl+V${_nbState.propNo ? ` · 현재 매물 #${nbEsc(_nbState.propNo)}` : ''}</div>
                    </div>
                    <button type="button" class="nb-close" id="nb-close-btn" aria-label="닫기">×</button>
                </div>
                <div class="nb-body">
                    <div class="nb-top-bar">
                        <div class="nb-top-bar-text">
                            <strong>초간편 2단계 (폴더 검색 0회!):</strong><br/>
                            ① 아래 내 매물 사진에서 <b>[🖼️ 사진 복사 + Gemini 열기]</b> 클릭 → 열린 Gemini 입력창에 <b>Ctrl+V</b> (사진 바로 첨부!)<br/>
                            ② 이 창에서 원하는 카드의 <b>[📋 프롬프트 복사]</b> 클릭 → Gemini 입력창에 <b>Ctrl+V</b> → 전송!
                        </div>
                        <div class="nb-launch-group">
                            ${selPhotoUrl ? `<button type="button" id="nb-copy-sel-photo-go" class="nb-btn nb-btn-emerald">🖼️ ${_nbState.selectedPhotoIdx + 1}번 사진 복사 + Gemini 열기</button>` : ''}
                            <a href="${GEMINI_IMAGE_URL}" target="_blank" rel="noopener noreferrer" class="nb-btn nb-btn-gold">🍌 Gemini 이미지 열기</a>
                            <a href="${GEMINI_APP_URL}" target="_blank" rel="noopener noreferrer" class="nb-btn nb-btn-ghost">✨ Gemini 앱</a>
                        </div>
                    </div>

                    <div class="nb-photo-section">
                        <div class="nb-section-head">
                            <div>
                                <div class="nb-section-title">🖼️ 내 매물 사진 바로 복사 (${photos.length}장 로드됨)</div>
                                <div class="nb-section-sub">※ 구글 보안 정책상 외부 사이트에서 Gemini로 자동 첨부는 불가하지만, [📋 사진 복사] → Gemini에서 Ctrl+V로 폴더 없이 바로 올릴 수 있습니다!</div>
                            </div>
                        </div>
                        ${_nbPostsCache.length > 0 ? `
                        <div class="nb-post-picker">
                            <input type="text" id="nb-post-search" value="${nbEsc(_nbPostSearch)}" placeholder="매물번호·동네·제목 검색 (예: 1848, 수성구)..." />
                            <select id="nb-post-select" aria-label="작업할 매물 선택">${buildPostOptionsHtml()}</select>
                        </div>` : ''}
                        ${photosHtml}
                    </div>

                    <div class="nb-controls">
                        <div class="nb-ctrl-grid">
                            <div class="nb-field">
                                <label for="nb-in-loc">위치 / 상권</label>
                                <input id="nb-in-loc" type="text" value="${nbEsc(_nbState.location)}" placeholder="예: 대구 수성구 범어동" />
                            </div>
                            <div class="nb-field">
                                <label for="nb-in-area">면적 (선택)</label>
                                <input id="nb-in-area" type="text" value="${nbEsc(_nbState.area)}" placeholder="예: 45평 / 148㎡" />
                            </div>
                            <div class="nb-field">
                                <label for="nb-in-shop">가상 간판 상호명 (간판 시안용)</label>
                                <input id="nb-in-shop" type="text" value="${nbEsc(_nbState.shopName)}" placeholder="예: 수성 바른한의원" />
                            </div>
                            <div class="nb-field">
                                <label for="nb-in-thumb">썸네일 제목 (@choi114 스타일용)</label>
                                <input id="nb-in-thumb" type="text" value="${nbEsc(_nbState.customThumbTitle)}" placeholder="예: 수성구 무권리 1층 45평" />
                            </div>
                        </div>
                        <div>
                            <div style="font-size:14px;font-weight:800;color:#334155;margin-bottom:8px;">가상 인테리어 · 간판 추천 업종 선택</div>
                            <div class="nb-chips">${indChips}</div>
                        </div>
                    </div>

                    <div class="nb-cards">${cardsHtml}</div>

                    <div class="nb-legal-box">
                        <strong>🛡️ 공인중개사법 표시·광고 안전 가이드:</strong>
                        번호판·행인·쓰레기 제거 및 채광 보정(1·2번)은 일반 매물 사진으로 사용 가능합니다.
                        <strong>공실 가상 인테리어·가상 간판 시안(3·4번)</strong>을 카드뉴스나 릴스에 올릴 때는 반드시 편집기의
                        <b>「🛡️ AI 가상 연출 (실제 공실) 배지」</b>를 켜서 실제 현황과 구분해 주세요!
                    </div>
                </div>
            </div>
        `;

        const closeBtn = host.querySelector('#nb-close-btn');
        if (closeBtn) closeBtn.addEventListener('click', closeNanoBananaHelper);

        const copySelGoBtn = host.querySelector('#nb-copy-sel-photo-go');
        if (copySelGoBtn && selPhotoUrl) {
            copySelGoBtn.addEventListener('click', () => {
                copyPhotoImageToClipboard(selPhotoUrl, _nbState.selectedPhotoIdx + 1, true);
            });
        }

        const postSearchEl = host.querySelector('#nb-post-search');
        const postSelectEl = host.querySelector('#nb-post-select');
        if (postSearchEl && postSelectEl) {
            postSearchEl.addEventListener('input', () => {
                _nbPostSearch = postSearchEl.value;
                postSelectEl.innerHTML = buildPostOptionsHtml();
            });
            postSelectEl.addEventListener('change', () => {
                const picked = _nbPostsCache.find(p => String(p.id) === String(postSelectEl.value));
                if (picked) {
                    applyPostToNbState(picked);
                    renderNbModalContent();
                    showNbToast(`✅ 매물 #${_nbState.propNo} 사진 ${_nbState.photos.length}장을 불러왔습니다!`);
                }
            });
        }

        host.querySelectorAll('[data-nb-select-photo]').forEach(el => {
            el.addEventListener('click', () => {
                const idx = Number(el.dataset.nbSelectPhoto) || 0;
                _nbState.selectedPhotoIdx = idx;
                renderNbModalContent();
            });
        });

        host.querySelectorAll('[data-nb-copy-photo]').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.dataset.nbCopyPhoto) || 0;
                _nbState.selectedPhotoIdx = idx;
                copyPhotoImageToClipboard(photos[idx], idx + 1, false);
            });
        });

        host.querySelectorAll('[data-nb-save-photo]').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.dataset.nbSavePhoto) || 0;
                downloadPhotoFile(photos[idx], idx + 1);
            });
        });

        const bindInput = (id, key) => {
            const el = host.querySelector('#' + id);
            if (!el) return;
            el.addEventListener('input', () => {
                _nbState[key] = el.value;
                refreshPromptTextareas(host);
            });
        };
        bindInput('nb-in-loc', 'location');
        bindInput('nb-in-area', 'area');
        bindInput('nb-in-shop', 'shopName');
        bindInput('nb-in-thumb', 'customThumbTitle');

        host.querySelectorAll('[data-nb-ind]').forEach(btn => {
            btn.addEventListener('click', () => {
                _nbState.industryId = btn.dataset.nbInd;
                const found = NB_INDUSTRIES.find(x => x.id === _nbState.industryId);
                if (found && (!(_nbState.shopName || '').trim() || /^OO/.test(_nbState.shopName))) {
                    _nbState.shopName = 'OO' + found.sign.replace(/\s+/g, '');
                }
                renderNbModalContent();
            });
        });

        host.querySelectorAll('[data-nb-copy]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const ta = host.querySelector(`textarea[data-nb-prompt-id="${btn.dataset.nbCopy}"]`);
                const txt = ta ? ta.value : '';
                const ok = await copyNbText(txt);
                showNbToast(ok ? '📋 프롬프트를 복사했습니다! Gemini 입력창에 Ctrl+V 하세요.' : '⚠️ 복사에 실패했습니다. 텍스트를 직접 선택해 복사해 주세요.');
            });
        });

        host.querySelectorAll('[data-nb-go]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const ta = host.querySelector(`textarea[data-nb-prompt-id="${btn.dataset.nbGo}"]`);
                const txt = ta ? ta.value : '';
                await copyNbText(txt);
                showNbToast('🍌 프롬프트 복사 완료! Gemini에 Ctrl+V 하고, 사진은 위 [📋 사진 복사]로 Ctrl+V 하세요.');
                window.open(GEMINI_IMAGE_URL, '_blank', 'noopener,noreferrer');
            });
        });
    }

    function refreshPromptTextareas(host) {
        const presets = buildPromptPresets();
        presets.forEach(p => {
            const ta = host.querySelector(`textarea[data-nb-prompt-id="${p.id}"]`);
            if (ta) ta.value = p.prompt;
        });
    }

    function closeNanoBananaHelper() {
        const host = document.getElementById('nb-helper-backdrop');
        if (host) host.classList.add('is-hidden');
    }

    async function openNanoBananaHelper(context = {}) {
        ensureStyleInjected();
        const ctx = context && typeof context === 'object' ? context : {};
        _nbState.propNo = String(ctx.propNo || '').trim();
        _nbState.title = String(ctx.title || '').trim();
        _nbState.location = String(ctx.location || _nbState.location || '대구광역시').trim();
        _nbState.area = String(ctx.area || '').trim();
        _nbState.trade = String(ctx.trade || '').trim();
        _nbState.sourceHint = String(ctx.source || '').trim();
        _nbState.customThumbTitle = String(ctx.thumbTitle || ctx.title || '').trim();
        _nbState.industryId = detectIndustryFromText(`${_nbState.title} ${_nbState.location}`, ctx.mode);

        if (Array.isArray(ctx.photos) && ctx.photos.length > 0) {
            const uniq = [];
            const seen = new Set();
            ctx.photos.forEach(u => {
                const s = String(u || '').trim();
                if (s && !seen.has(s) && /^https?:\/\/|^data:image\//i.test(s)) {
                    seen.add(s);
                    uniq.push(s);
                }
            });
            _nbState.photos = uniq.slice(0, 16);
            _nbState.selectedPhotoIdx = Math.max(0, Math.min(_nbState.photos.length - 1, Number(ctx.selectedPhotoIdx) || 0));
        } else if (ctx.source === 'admin') {
            _nbState.photos = [];
            _nbState.selectedPhotoIdx = 0;
        }

        let host = document.getElementById('nb-helper-backdrop');
        if (!host) {
            host = document.createElement('div');
            host.id = 'nb-helper-backdrop';
            host.className = 'nb-backdrop is-hidden';
            host.addEventListener('click', (e) => {
                if (e.target === host) closeNanoBananaHelper();
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && !host.classList.contains('is-hidden')) {
                    closeNanoBananaHelper();
                }
            });
            document.body.appendChild(host);
        }

        renderNbModalContent();
        host.classList.remove('is-hidden');

        // Load full listing catalog in background so user can switch/pick any listing's photos without leaving modal
        const posts = await ensurePostsLoaded();
        if (posts.length > 0 && !host.classList.contains('is-hidden')) {
            const normNo = String(_nbState.propNo || '').replace(/[^0-9]/g, '');
            let matched = null;
            if (normNo) {
                matched = posts.find(p => String(getPostPropNo(p) || '').replace(/[^0-9]/g, '') === normNo);
            }
            if (!matched && _nbState.photos.length > 0) {
                const firstUrl = _nbState.photos[0];
                matched = posts.find(p => extractImageUrlsFromPost(p).includes(firstUrl));
            }
            if (matched) {
                _nbSelectedPostId = String(matched.id || '');
                if (!_nbState.propNo) _nbState.propNo = getPostPropNo(matched);
                if (_nbState.photos.length === 0) {
                    _nbState.photos = extractImageUrlsFromPost(matched);
                }
            } else if (_nbState.photos.length === 0 && ctx.source === 'admin') {
                // Auto-select latest listing with photos when opened from Admin top bar so photos appear immediately!
                const latestWithPhoto = posts.find(p => !p.isPrivate && extractImageUrlsFromPost(p).length > 0) || posts[0];
                if (latestWithPhoto) applyPostToNbState(latestWithPhoto);
            }
            renderNbModalContent();
        }
    }

    window.openNanoBananaHelper = openNanoBananaHelper;
    window.closeNanoBananaHelper = closeNanoBananaHelper;
})();
