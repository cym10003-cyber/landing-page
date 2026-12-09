/**
 * 최가네부동산 0원(영구 무료) 브라우저 자체 1클릭 매물 사진 자동 보정기 (v1)
 * - 외부 유료 API 과금 0원: 100% 브라우저 HTML5 Canvas 픽셀 연산 (오프라인·무제한 무료)
 * - 상가·사무실·빌딩 현장 사진 전용:
 *   1) 원클릭 자동 분석 보정 (노출·역광·형광등 화이트밸런스·선명도 자동 최적화)
 *   2) 5종 부동산 전용 프리셋 (AI급 자동 / 어두운 공실 환하게 / 역광·창문 살리기 / 외관·간판 선명 / 원본)
 *   3) 수평 미세 기울기 보정(검은 모서리 자동 크롭) · 90° 회전 · 좌우반전 · 비율 자르기(4:3 / 1:1 / 4:5 / 9:16)
 *   4) 실시간 전/후(Before/After) 슬라이더 비교 + 즉시 적용(글쓰기/카드뉴스/릴스) + JPG 저장/클립보드 복사
 *   5) 배치 업로드용 window.autoEnhanceImageFile(file, presetId) 헤드리스 API 제공
 */
(function () {
    'use strict';

    const PE_PRESETS = [
        { id: 'auto', icon: '✨', label: '1클릭 자동 보정', desc: '이 사진의 밝기·역광·색온도를 자동 분석해 최적 보정' },
        { id: 'bright_vacant', icon: '☀️', label: '어두운 공실 환하게', desc: '불 꺼진 상가·사무실 내부를 자연스럽고 환하게 보정' },
        { id: 'backlight', icon: '🪟', label: '역광·창문 살리기', desc: '창문 빛번짐은 지키고 어두운 실내를 선명하게 복원' },
        { id: 'exterior', icon: '🏢', label: '외관·간판 선명', desc: '건물 외관·간판·하늘 색감과 윤곽을 또렷하게 강조' },
        { id: 'reset', icon: '🔄', label: '원본 복원', desc: '모든 보정·회전·자르기 설정 초기화' }
    ];

    const PE_RATIOS = [
        { id: 'orig', label: '원본 비율', ratio: 0 },
        { id: '4:3', label: '4:3 매물표준', ratio: 4 / 3 },
        { id: '1:1', label: '1:1 블로그', ratio: 1 },
        { id: '4:5', label: '4:5 인스타', ratio: 4 / 5 },
        { id: '9:16', label: '9:16 릴스', ratio: 9 / 16 }
    ];

    const DEFAULT_PARAMS = {
        exposure: 0,      // -40 ~ +60
        shadows: 0,       // 0 ~ 100 (역광/암부 밝히기)
        highlights: 0,    // -60 ~ +20 (창문 빛번짐 억제)
        contrast: 0,      // -30 ~ +45
        wbStrength: 0,    // 0 ~ 100 (자동 화이트밸런스)
        vibrance: 0,      // -30 ~ +45
        sharpness: 0,     // 0 ~ 80 (3x3 Unsharp Mask)
        straighten: 0,    // -10 ~ +10 deg
        rotate90: 0,      // 0, 90, 180, 270
        flipH: false,
        cropRatio: 'orig'
    };

    let _pePostsCache = [];
    let _pePostSearch = '';
    let _peSelectedPostId = '';
    let _peOnApply = null;
    let _peApplyLabel = '';
    let _peRenderTimer = null;
    let _peOriginalImg = null;       // HTMLImageElement (full res)
    let _pePreviewCanvas = null;     // offscreen enhanced preview canvas
    let _peBeforeCanvas = null;      // offscreen unenhanced preview canvas (with same geom)
    let _peAnalysisCache = null;     // { avgLuma, darkRatio, brightRatio, rGain, gGain, bGain, contrastSpread }
    let _peIsApplying = false;

    let _peState = {
        source: 'admin',
        propNo: '',
        title: '',
        photos: [],                  // [{ url, label, isLocal }]
        selectedPhotoIdx: 0,
        activePreset: 'auto',
        params: Object.assign({}, DEFAULT_PARAMS),
        splitPct: 50,
        holdOriginal: false,
        showCompare: true,
        loadError: '',
        isLoadingImg: false
    };

    function peEsc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function clampByte(v) {
        return v < 0 ? 0 : (v > 255 ? 255 : (v + 0.5) | 0);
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

    function getPostPropNo(post) {
        if (!post) return '';
        if (typeof window.getPropertyDisplayNumber === 'function') {
            try { return String(window.getPropertyDisplayNumber(post) || ''); } catch (_) {}
        }
        const m = `${post.title || ''} ${post.content || ''}`.match(/매물\s*번호\s*[:：]?\s*([0-9]{3,5})/);
        return (m && m[1]) || String(post.id || '').slice(-4);
    }

    async function ensurePostsLoaded() {
        if (_pePostsCache.length > 0) return _pePostsCache;
        try {
            if (typeof window.getPosts === 'function') {
                const list = await window.getPosts();
                if (Array.isArray(list) && list.length > 0) {
                    _pePostsCache = list.filter(p => p && (!p.category || p.category === '매물리스트' || p.address));
                    return _pePostsCache;
                }
            }
        } catch (_) {}
        return _pePostsCache;
    }

    function toAlternateCdnUrl(url) {
        const s = String(url || '').trim();
        if (s.includes('cdn.jsdelivr.net/gh/')) {
            return s.replace(/https?:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^/@]+)@([^/]+)\//, 'https://raw.githubusercontent.com/$1/$2/$3/');
        }
        if (s.includes('raw.githubusercontent.com/')) {
            return s.replace(/https?:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\//, 'https://cdn.jsdelivr.net/gh/$1/$2@$3/');
        }
        return '';
    }

    function loadCorsImageSafe(url) {
        return new Promise((resolve, reject) => {
            const tryUrls = [String(url || '').trim()];
            const alt = toAlternateCdnUrl(url);
            if (alt && !tryUrls.includes(alt)) tryUrls.push(alt);

            let idx = 0;
            const attempt = () => {
                if (idx >= tryUrls.length) {
                    reject(new Error('이미지를 불러올 수 없습니다. (외부 사이트 보안 제한일 수 있으니 PC·폰에서 직접 업로드해 주세요)'));
                    return;
                }
                const target = tryUrls[idx++];
                const img = new Image();
                if (!/^data:|^blob:/i.test(target)) {
                    img.crossOrigin = 'anonymous';
                }
                img.onload = () => {
                    // Verify canvas pixel read permission (CORS)
                    try {
                        const probe = document.createElement('canvas');
                        probe.width = 2;
                        probe.height = 2;
                        const pctx = probe.getContext('2d');
                        pctx.drawImage(img, 0, 0, 2, 2);
                        pctx.getImageData(0, 0, 1, 1);
                        resolve(img);
                    } catch (_) {
                        attempt();
                    }
                };
                img.onerror = () => attempt();
                img.src = target;
            };
            attempt();
        });
    }

    // =========================================================================
    // COMPUTATIONAL PHOTOGRAPHY ENGINE (100% BROWSER CANVAS · 0 WON)
    // =========================================================================

    function analyzeImageMetrics(img) {
        const w = 160;
        const h = Math.max(1, Math.round((img.naturalHeight || img.height) * (w / Math.max(1, img.naturalWidth || img.width))));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        const total = w * h;

        const hist = new Uint32Array(256);
        let lumaSum = 0;
        let darkCount = 0;
        let brightCount = 0;
        let rSum = 0, gSum = 0, bSum = 0, wbCount = 0;

        for (let i = 0; i < data.length; i += 4) {
            const r = data[i], g = data[i + 1], b = data[i + 2];
            const y = (0.299 * r + 0.587 * g + 0.114 * b);
            const yi = y < 0 ? 0 : (y > 255 ? 255 : y | 0);
            hist[yi]++;
            lumaSum += y;
            if (y < 65) darkCount++;
            if (y > 232) brightCount++;
            // Exclude deep shadows and clipped highlights from white-balance estimate
            if (y > 24 && y < 238) {
                rSum += r;
                gSum += g;
                bSum += b;
                wbCount++;
            }
        }

        const avgLuma = lumaSum / Math.max(1, total);
        const darkRatio = darkCount / Math.max(1, total);
        const brightRatio = brightCount / Math.max(1, total);

        let p5 = 0, p95 = 255, acc = 0;
        const t5 = total * 0.05;
        const t95 = total * 0.95;
        for (let v = 0; v < 256; v++) {
            acc += hist[v];
            if (acc >= t5 && p5 === 0) p5 = v;
            if (acc >= t95) { p95 = v; break; }
        }
        const contrastSpread = Math.max(1, p95 - p5);

        let rGain = 1, gGain = 1, bGain = 1;
        if (wbCount > 50) {
            const mr = rSum / wbCount;
            const mg = gSum / wbCount;
            const mb = bSum / wbCount;
            const gray = (mr + mg + mb) / 3;
            const clampGain = (v) => Math.max(0.86, Math.min(1.16, v));
            rGain = clampGain(gray / Math.max(1, mr));
            gGain = clampGain(gray / Math.max(1, mg));
            bGain = clampGain(gray / Math.max(1, mb));
        }

        return { avgLuma, darkRatio, brightRatio, contrastSpread, p5, p95, rGain, gGain, bGain };
    }

    function computeAutoPresetParams(metrics) {
        const m = metrics || { avgLuma: 120, darkRatio: 0.2, brightRatio: 0.05, contrastSpread: 180 };
        let exposure = 6;
        let shadows = 24;
        let highlights = -10;
        let contrast = 10;
        let wbStrength = 48;
        let vibrance = 12;
        let sharpness = 26;

        // Dark vacant indoor commercial space
        if (m.avgLuma < 85) {
            exposure = 26;
            shadows = 58;
            highlights = -16;
            contrast = 12;
        } else if (m.avgLuma < 115) {
            exposure = 15;
            shadows = 40;
            highlights = -14;
            contrast = 12;
        } else if (m.avgLuma > 165) {
            exposure = -4;
            shadows = 12;
            highlights = -22;
            contrast = 14;
        }

        // Strong backlit window scene (both dark interior & bright window)
        if (m.darkRatio > 0.25 && m.brightRatio > 0.08) {
            shadows = Math.max(shadows, 60);
            highlights = Math.min(highlights, -26);
            exposure = Math.min(exposure, 14);
        }

        // Low-contrast hazy / dusty glass photo
        if (m.contrastSpread < 145) {
            contrast = Math.min(28, contrast + 12);
            sharpness = Math.min(42, sharpness + 10);
        }

        return {
            exposure,
            shadows,
            highlights,
            contrast,
            wbStrength,
            vibrance,
            sharpness
        };
    }

    function getPresetParams(presetId, metrics) {
        if (presetId === 'auto') {
            return Object.assign({}, DEFAULT_PARAMS, computeAutoPresetParams(metrics));
        }
        if (presetId === 'bright_vacant') {
            return Object.assign({}, DEFAULT_PARAMS, {
                exposure: 22,
                shadows: 56,
                highlights: -15,
                contrast: 12,
                wbStrength: 55,
                vibrance: 10,
                sharpness: 28
            });
        }
        if (presetId === 'backlight') {
            return Object.assign({}, DEFAULT_PARAMS, {
                exposure: 8,
                shadows: 74,
                highlights: -34,
                contrast: 14,
                wbStrength: 45,
                vibrance: 12,
                sharpness: 24
            });
        }
        if (presetId === 'exterior') {
            return Object.assign({}, DEFAULT_PARAMS, {
                exposure: 5,
                shadows: 18,
                highlights: -18,
                contrast: 20,
                wbStrength: 35,
                vibrance: 22,
                sharpness: 42
            });
        }
        return Object.assign({}, DEFAULT_PARAMS);
    }

    function renderGeometryCanvas(img, params, maxSide) {
        const rot = ((Number(params.rotate90) || 0) % 360 + 360) % 360;
        const swap = (rot === 90 || rot === 270);
        const origW = img.naturalWidth || img.width;
        const origH = img.naturalHeight || img.height;
        const baseW = swap ? origH : origW;
        const baseH = swap ? origW : origH;

        // Target crop dimensions
        const ratioDef = PE_RATIOS.find(r => r.id === params.cropRatio);
        const targetRatio = ratioDef ? ratioDef.ratio : 0;
        let cropW = baseW;
        let cropH = baseH;
        if (targetRatio > 0) {
            const curRatio = baseW / Math.max(1, baseH);
            if (curRatio > targetRatio) {
                cropW = Math.round(baseH * targetRatio);
            } else {
                cropH = Math.round(baseW / targetRatio);
            }
        }

        // Fit inside maxSide
        let outW = cropW;
        let outH = cropH;
        if (maxSide > 0 && (outW > maxSide || outH > maxSide)) {
            const s = Math.min(maxSide / outW, maxSide / outH);
            outW = Math.max(1, Math.round(outW * s));
            outH = Math.max(1, Math.round(outH * s));
        }

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        // Compute scale to cover outW x outH cleanly even with straighten angle (zero black corners!)
        const straightenRad = ((Number(params.straighten) || 0) * Math.PI) / 180;
        const absSin = Math.abs(Math.sin(straightenRad));
        const absCos = Math.abs(Math.cos(straightenRad));
        const drawScaleBase = Math.max(outW / Math.max(1, baseW), outH / Math.max(1, baseH));
        const aspectMax = Math.max(outW / Math.max(1, outH), outH / Math.max(1, outW));
        const autoZoomForAngle = absCos + absSin * aspectMax;
        const totalScale = drawScaleBase * autoZoomForAngle;

        ctx.save();
        ctx.translate(outW / 2, outH / 2);
        if (params.flipH) ctx.scale(-1, 1);
        ctx.rotate(((rot * Math.PI) / 180) + straightenRad);
        ctx.scale(totalScale, totalScale);
        ctx.drawImage(img, -origW / 2, -origH / 2, origW, origH);
        ctx.restore();

        return canvas;
    }

    function applyEnhancementsToCanvas(srcCanvas, params, metrics) {
        const w = srcCanvas.width;
        const h = srcCanvas.height;
        const outCanvas = document.createElement('canvas');
        outCanvas.width = w;
        outCanvas.height = h;
        const ctx = outCanvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(srcCanvas, 0, 0);

        const exp = Number(params.exposure) || 0;
        const shd = Number(params.shadows) || 0;
        const hlt = Number(params.highlights) || 0;
        const ctr = Number(params.contrast) || 0;
        const wb = Number(params.wbStrength) || 0;
        const vib = Number(params.vibrance) || 0;
        const shp = Number(params.sharpness) || 0;

        const isIdentity = (exp === 0 && shd === 0 && hlt === 0 && ctr === 0 && wb === 0 && vib === 0 && shp === 0);
        if (isIdentity) return outCanvas;

        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;

        // Precompute 256-entry tonal LUT for exposure + shadows + highlights + contrast (blazing fast!)
        const lut = new Float32Array(256);
        const expMul = Math.pow(2, exp / 85);
        const shdAmt = (shd / 100) * 0.52;
        const hltAmt = (hlt / 100) * 0.36;
        const ctrFactor = (ctr / 100) * 0.85;

        for (let i = 0; i < 256; i++) {
            let x = i / 255;
            // Exposure
            x = x * expMul;
            // Shadow lift (strongest in dark areas, protects bright windows)
            if (shdAmt > 0) {
                const inv = 1 - Math.min(1, x);
                x += shdAmt * inv * inv * (1 - 0.35 * Math.min(1, x));
            }
            // Highlight roll-off / boost
            if (hltAmt !== 0) {
                const clamped = Math.min(1, Math.max(0, x));
                x += hltAmt * clamped * clamped;
            }
            x = Math.min(1, Math.max(0, x));
            // Smooth S-curve contrast
            if (ctrFactor !== 0) {
                const sCurve = x - Math.sin(x * Math.PI * 2) / (Math.PI * 2);
                x = x + ctrFactor * (sCurve - x);
            }
            lut[i] = Math.min(255, Math.max(0, x * 255));
        }

        // White balance channel multipliers
        const wbMix = Math.max(0, Math.min(1, wb / 100));
        const rMul = 1 + ((metrics ? metrics.rGain : 1) - 1) * wbMix;
        const gMul = 1 + ((metrics ? metrics.gGain : 1) - 1) * wbMix;
        const bMul = 1 + ((metrics ? metrics.bGain : 1) - 1) * wbMix;
        const vibAmt = vib / 100;

        for (let i = 0; i < d.length; i += 4) {
            let r = lut[d[i]] * rMul;
            let g = lut[d[i + 1]] * gMul;
            let b = lut[d[i + 2]] * bMul;

            if (vibAmt !== 0) {
                const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
                const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
                const avg = (r + g + b) / 3;
                const sat = mx > 0 ? (mx - mn) / mx : 0;
                const boost = vibAmt * (1 - sat * 0.72);
                r = avg + (r - avg) * (1 + boost);
                g = avg + (g - avg) * (1 + boost);
                b = avg + (b - avg) * (1 + boost);
            }

            d[i] = clampByte(r);
            d[i + 1] = clampByte(g);
            d[i + 2] = clampByte(b);
        }

        // 3x3 Unsharp Mask (Edge-preserving luminance sharpness)
        if (shp > 0 && w > 4 && h > 4) {
            const copy = new Uint8ClampedArray(d);
            const k = (shp / 100) * 0.85;
            const stride = w * 4;
            for (let y = 1; y < h - 1; y++) {
                let row = y * stride;
                for (let x = 1; x < w - 1; x++) {
                    const idx = row + x * 4;
                    const up = idx - stride;
                    const dn = idx + stride;
                    const lf = idx - 4;
                    const rt = idx + 4;
                    for (let c = 0; c < 3; c++) {
                        const center = copy[idx + c];
                        const blur = (copy[up + c] + copy[dn + c] + copy[lf + c] + copy[rt + c]) * 0.25;
                        const diff = center - blur;
                        // Gentle noise threshold so flat walls don't get grainy
                        if (Math.abs(diff) > 2) {
                            d[idx + c] = clampByte(center + diff * k * 1.45);
                        }
                    }
                }
            }
        }

        ctx.putImageData(imgData, 0, 0);
        return outCanvas;
    }

    // Headless 0-cost file auto-enhancer for batch uploads in news-write.html!
    async function autoEnhanceImageFile(file, presetId = 'auto', maxSide = 1400, quality = 0.85) {
        if (!file || !file.type || !file.type.startsWith('image/')) return file;
        const objUrl = URL.createObjectURL(file);
        try {
            const img = await loadCorsImageSafe(objUrl);
            const metrics = analyzeImageMetrics(img);
            const params = getPresetParams(presetId || 'auto', metrics);
            const geom = renderGeometryCanvas(img, params, maxSide);
            const enhanced = applyEnhancementsToCanvas(geom, params, metrics);
            const blob = await new Promise(resolve => enhanced.toBlob(resolve, 'image/jpeg', quality));
            if (!blob) return file;
            const baseName = String(file.name || 'photo').replace(/\.[^.]+$/, '');
            return new File([blob], `${baseName}_enhanced.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
        } catch (err) {
            console.warn('[photo-enhancer] headless auto-enhance fallback to original:', err);
            return file;
        } finally {
            URL.revokeObjectURL(objUrl);
        }
    }

    // =========================================================================
    // SCOPED STYLES (Works cleanly on Tailwind & non-Tailwind pages alike!)
    // =========================================================================
    function ensurePeStyleInjected() {
        if (document.getElementById('pe-helper-styles')) return;
        const style = document.createElement('style');
        style.id = 'pe-helper-styles';
        style.textContent = `
            #pe-helper-backdrop {
                position: fixed; inset: 0; z-index: 10060;
                background: rgba(8, 15, 32, 0.82); backdrop-filter: blur(6px);
                display: flex; align-items: center; justify-content: center;
                padding: 12px; font-family: 'Pretendard', -apple-system, BlinkMacSystemFont, sans-serif;
            }
            #pe-helper-backdrop.is-hidden { display: none !important; }
            .pe-modal {
                width: 100%; max-width: 1120px; max-height: 94vh;
                background: #ffffff; color: #0f172a; border-radius: 22px;
                box-shadow: 0 28px 80px rgba(0, 0, 0, 0.45);
                display: flex; flex-direction: column; overflow: hidden;
                border: 1px solid #cbd5e1;
            }
            .pe-head {
                background: linear-gradient(135deg, #064e3b 0%, #047857 55%, #0f766e 100%);
                color: #ffffff; padding: 16px 20px;
                display: flex; align-items: center; justify-content: space-between; gap: 12px;
            }
            .pe-head-title { font-size: 20px; font-weight: 900; line-height: 1.25; margin: 0; }
            .pe-head-sub { font-size: 13.5px; color: #d1fae5; margin-top: 3px; font-weight: 600; }
            .pe-close-btn {
                width: 40px; height: 40px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.28);
                background: rgba(255,255,255,0.14); color: #fff; font-size: 22px; font-weight: 900;
                cursor: pointer; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
            }
            .pe-close-btn:hover { background: rgba(239,68,68,0.75); }
            .pe-body {
                flex: 1; overflow-y: auto; padding: 16px 20px 20px;
                display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 0.95fr); gap: 18px;
                background: #f8fafc;
            }
            @media (max-width: 920px) {
                .pe-body { grid-template-columns: 1fr; padding: 12px 14px 18px; }
                .pe-head-title { font-size: 17px; }
            }
            .pe-card {
                background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px;
                padding: 14px; display: flex; flex-direction: column; gap: 12px; min-width: 0;
            }
            .pe-stage-wrap {
                position: relative; width: 100%; min-height: 280px; max-height: 460px;
                background: #0f172a; border-radius: 14px; overflow: hidden;
                display: flex; align-items: center; justify-content: center;
                border: 2px solid #1e293b; user-select: none; touch-action: none;
            }
            .pe-stage-wrap.is-dragover { border-color: #10b981; box-shadow: 0 0 0 4px rgba(16,185,129,0.25); }
            #pe-main-canvas { max-width: 100%; max-height: 452px; display: block; object-fit: contain; }
            .pe-badge-left, .pe-badge-right {
                position: absolute; top: 10px; z-index: 4; padding: 4px 10px;
                border-radius: 999px; font-size: 12px; font-weight: 900; pointer-events: none;
            }
            .pe-badge-left { left: 10px; background: rgba(15,23,42,0.82); color: #e2e8f0; }
            .pe-badge-right { right: 10px; background: rgba(5,150,105,0.92); color: #ffffff; }
            .pe-split-bar {
                display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
                background: #f1f5f9; border-radius: 12px; padding: 8px 12px; font-size: 13px; font-weight: 800; color: #334155;
            }
            .pe-split-bar input[type="range"] { flex: 1; min-width: 120px; accent-color: #059669; cursor: pointer; }
            .pe-preset-grid {
                display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;
            }
            .pe-preset-btn {
                text-align: left; padding: 10px 12px; border-radius: 12px;
                border: 2px solid #e2e8f0; background: #fff; cursor: pointer; transition: all 0.15s;
            }
            .pe-preset-btn:hover { border-color: #10b981; background: #ecfdf5; }
            .pe-preset-btn.is-active {
                border-color: #059669; background: #ecfdf5; box-shadow: 0 2px 10px rgba(5,150,105,0.16);
            }
            .pe-preset-btn .t { font-size: 14px; font-weight: 900; color: #0f172a; display: block; }
            .pe-preset-btn .d { font-size: 11.5px; font-weight: 600; color: #64748b; display: block; margin-top: 2px; line-height: 1.3; }
            .pe-preset-btn.is-wide { grid-column: 1 / -1; background: linear-gradient(90deg, #ecfdf5, #f0fdfa); border-color: #34d399; }
            .pe-preset-btn.is-wide.is-active { background: linear-gradient(90deg, #059669, #0d9488); border-color: #047857; }
            .pe-preset-btn.is-wide.is-active .t, .pe-preset-btn.is-wide.is-active .d { color: #ffffff; }
            .pe-slider-row { display: flex; flex-direction: column; gap: 4px; }
            .pe-slider-head { display: flex; justify-content: space-between; font-size: 13px; font-weight: 800; color: #334155; }
            .pe-slider-head .val { color: #047857; font-weight: 900; }
            .pe-slider-row input[type="range"] { width: 100%; accent-color: #059669; cursor: pointer; height: 22px; }
            .pe-chip-row { display: flex; flex-wrap: wrap; gap: 6px; }
            .pe-chip {
                padding: 7px 11px; border-radius: 10px; border: 1.5px solid #cbd5e1;
                background: #fff; color: #334155; font-size: 12.5px; font-weight: 800; cursor: pointer;
            }
            .pe-chip:hover { border-color: #059669; color: #047857; }
            .pe-chip.is-active { background: #059669; color: #fff; border-color: #059669; }
            .pe-thumb-strip {
                display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px;
            }
            .pe-thumb {
                width: 68px; height: 68px; border-radius: 10px; overflow: hidden; flex-shrink: 0;
                border: 2.5px solid #cbd5e1; padding: 0; background: #0f172a; cursor: pointer; position: relative;
            }
            .pe-thumb.is-active { border-color: #059669; box-shadow: 0 0 0 2px rgba(5,150,105,0.28); }
            .pe-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
            .pe-thumb span {
                position: absolute; bottom: 2px; right: 2px; background: rgba(0,0,0,0.75);
                color: #fff; font-size: 10px; font-weight: 900; padding: 1px 5px; border-radius: 6px;
            }
            .pe-picker-row { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
            .pe-input, .pe-select {
                border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 8px 10px;
                font-size: 13.5px; font-weight: 700; color: #0f172a; background: #fff; min-width: 0;
            }
            .pe-foot {
                padding: 14px 20px; background: #ffffff; border-top: 1px solid #e2e8f0;
                display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
            }
            .pe-btn {
                display: inline-flex; align-items: center; justify-content: center; gap: 6px;
                padding: 11px 16px; border-radius: 12px; font-size: 14px; font-weight: 900;
                border: 1.5px solid transparent; cursor: pointer; transition: all 0.15s; white-space: nowrap;
            }
            .pe-btn:disabled { opacity: 0.55; cursor: wait; }
            .pe-btn-apply { background: linear-gradient(135deg, #059669, #003891); color: #fff; box-shadow: 0 4px 14px rgba(5,150,105,0.28); }
            .pe-btn-apply:hover { filter: brightness(1.06); }
            .pe-btn-primary { background: #0B2545; color: #fff; }
            .pe-btn-primary:hover { background: #003891; }
            .pe-btn-soft { background: #f1f5f9; color: #0f172a; border-color: #cbd5e1; }
            .pe-btn-soft:hover { background: #e2e8f0; }
            .pe-btn-nb { background: #fde047; color: #1e293b; border-color: #facc15; }
            .pe-btn-nb:hover { background: #facc15; }
            .pe-metric-pill {
                font-size: 12px; font-weight: 800; color: #065f46; background: #d1fae5;
                padding: 6px 10px; border-radius: 10px; line-height: 1.4;
            }
            .pe-toast {
                position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
                z-index: 10090; background: #0f172a; color: #fff; padding: 12px 20px;
                border-radius: 14px; font-size: 14px; font-weight: 800; box-shadow: 0 12px 32px rgba(0,0,0,0.35);
                pointer-events: none; transition: opacity 0.25s;
            }
        `;
        document.head.appendChild(style);
    }

    function peToast(msg) {
        let t = document.getElementById('pe-toast-el');
        if (!t) {
            t = document.createElement('div');
            t.id = 'pe-toast-el';
            t.className = 'pe-toast';
            document.body.appendChild(t);
        }
        t.textContent = msg;
        t.style.opacity = '1';
        clearTimeout(t._timer);
        t._timer = setTimeout(() => { t.style.opacity = '0'; }, 2800);
    }

    // =========================================================================
    // LIVE CANVAS RENDERING (BEFORE/AFTER SPLIT COMPARISON)
    // =========================================================================

    function schedulePreviewRender() {
        if (_peRenderTimer) cancelAnimationFrame(_peRenderTimer);
        _peRenderTimer = requestAnimationFrame(() => {
            _peRenderTimer = null;
            renderPreviewNow();
        });
    }

    function renderPreviewNow() {
        const canvas = document.getElementById('pe-main-canvas');
        const emptyBox = document.getElementById('pe-empty-msg');
        if (!canvas) return;
        if (!_peOriginalImg) {
            canvas.style.display = 'none';
            if (emptyBox) emptyBox.style.display = 'block';
            return;
        }
        canvas.style.display = 'block';
        if (emptyBox) emptyBox.style.display = 'none';

        const geomCanvas = renderGeometryCanvas(_peOriginalImg, _peState.params, 960);
        const enhancedCanvas = applyEnhancementsToCanvas(geomCanvas, _peState.params, _peAnalysisCache);
        _peBeforeCanvas = geomCanvas;
        _pePreviewCanvas = enhancedCanvas;

        drawSplitPreview();
    }

    function drawSplitPreview() {
        const canvas = document.getElementById('pe-main-canvas');
        if (!canvas || !_peBeforeCanvas || !_pePreviewCanvas) return;
        const w = _pePreviewCanvas.width;
        const h = _pePreviewCanvas.height;
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);

        if (_peState.holdOriginal) {
            ctx.drawImage(_peBeforeCanvas, 0, 0);
            return;
        }
        if (!_peState.showCompare) {
            ctx.drawImage(_pePreviewCanvas, 0, 0);
            return;
        }

        const splitX = Math.round((w * Math.max(0, Math.min(100, _peState.splitPct))) / 100);
        // Right side: Enhanced
        ctx.drawImage(_pePreviewCanvas, 0, 0);
        // Left side: Original
        if (splitX > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, splitX, h);
            ctx.clip();
            ctx.drawImage(_peBeforeCanvas, 0, 0);
            ctx.restore();
        }
        // Divider line + handle
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(2, Math.round(w / 320));
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.moveTo(splitX, 0);
        ctx.lineTo(splitX, h);
        ctx.stroke();

        const r = Math.max(14, Math.round(w / 42));
        ctx.fillStyle = '#059669';
        ctx.beginPath();
        ctx.arc(splitX, h / 2, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.round(r * 0.9)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('↔', splitX, h / 2 + 1);
        ctx.restore();
    }

    async function loadSelectedPhotoIntoStage(autoApplyPreset = true) {
        const entry = _peState.photos[_peState.selectedPhotoIdx];
        const statusEl = document.getElementById('pe-analysis-summary');
        _peState.loadError = '';
        if (!entry || !entry.url) {
            _peOriginalImg = null;
            _peAnalysisCache = null;
            renderPreviewNow();
            if (statusEl) statusEl.textContent = 'PC·스마트폰에서 사진을 올리거나 상단 매물 목록에서 사진을 선택해 주세요.';
            return;
        }

        _peState.isLoadingImg = true;
        if (statusEl) statusEl.textContent = '⏳ 사진을 불러와 밝기·역광·색온도를 분석 중입니다...';

        try {
            const img = await loadCorsImageSafe(entry.url);
            _peOriginalImg = img;
            _peAnalysisCache = analyzeImageMetrics(img);
            _peState.isLoadingImg = false;

            if (autoApplyPreset) {
                const preset = _peState.activePreset || 'auto';
                _peState.params = getPresetParams(preset, _peAnalysisCache);
            }
            updateAnalysisSummaryUi();
            syncControlsFromState();
            renderPreviewNow();
        } catch (err) {
            _peOriginalImg = null;
            _peAnalysisCache = null;
            _peState.isLoadingImg = false;
            _peState.loadError = (err && err.message) || '사진 로드 실패';
            renderPreviewNow();
            if (statusEl) statusEl.textContent = `⚠️ ${_peState.loadError}`;
        }
    }

    function updateAnalysisSummaryUi() {
        const el = document.getElementById('pe-analysis-summary');
        if (!el || !_peAnalysisCache || !_peOriginalImg) return;
        const m = _peAnalysisCache;
        const diag = [];
        if (m.avgLuma < 95) diag.push('어두운 실내 감지 → 자동 밝기·암부 보정');
        else if (m.avgLuma < 120) diag.push('약간 어두움 → 자연 노출 보정');
        else diag.push('적정 노출 → 선명도·색감 중심 보정');
        if (m.darkRatio > 0.25 && m.brightRatio > 0.08) diag.push('창문 역광 감지');
        if (m.contrastSpread < 145) diag.push('뿌연 대비 개선');
        el.textContent = `📊 사진 분석 (${_peOriginalImg.naturalWidth}×${_peOriginalImg.naturalHeight}px): ${diag.join(' · ')}`;
    }

    function syncControlsFromState() {
        const p = _peState.params;
        const bindVal = (id, val, suffix = '') => {
            const inp = document.getElementById(`pe-rng-${id}`);
            const lbl = document.getElementById(`pe-val-${id}`);
            if (inp) inp.value = String(val);
            if (lbl) lbl.textContent = (Number(val) > 0 && (id === 'exposure' || id === 'contrast' || id === 'vibrance' || id === 'straighten') ? `+${val}` : String(val)) + suffix;
        };
        bindVal('exposure', p.exposure);
        bindVal('shadows', p.shadows);
        bindVal('highlights', p.highlights);
        bindVal('contrast', p.contrast);
        bindVal('wbStrength', p.wbStrength, '%');
        bindVal('vibrance', p.vibrance);
        bindVal('sharpness', p.sharpness);
        bindVal('straighten', p.straighten, '°');

        document.querySelectorAll('#pe-helper-backdrop .pe-preset-btn').forEach(btn => {
            btn.classList.toggle('is-active', btn.dataset.preset === _peState.activePreset);
        });
        document.querySelectorAll('#pe-helper-backdrop .pe-ratio-chip').forEach(btn => {
            btn.classList.toggle('is-active', btn.dataset.ratio === p.cropRatio);
        });
    }

    async function exportEnhancedOutput(maxSide = 1600, quality = 0.88) {
        if (!_peOriginalImg) throw new Error('보정할 사진이 선택되지 않았습니다.');
        const geom = renderGeometryCanvas(_peOriginalImg, _peState.params, maxSide);
        const enhanced = applyEnhancementsToCanvas(geom, _peState.params, _peAnalysisCache);
        const dataUrl = enhanced.toDataURL('image/jpeg', quality);
        const blob = await new Promise(resolve => enhanced.toBlob(resolve, 'image/jpeg', quality));
        const propTag = _peState.propNo ? `choi_${_peState.propNo}` : 'choi_photo';
        const fileName = `${propTag}_enhanced_${Date.now().toString().slice(-5)}.jpg`;
        const file = blob ? new File([blob], fileName, { type: 'image/jpeg', lastModified: Date.now() }) : null;
        const activeEntry = _peState.photos[_peState.selectedPhotoIdx] || {};
        return {
            dataUrl,
            blob,
            file,
            fileName,
            width: enhanced.width,
            height: enhanced.height,
            originalUrl: activeEntry.url || '',
            presetName: _peState.activePreset
        };
    }

    // =========================================================================
    // MODAL RENDER & EVENT BINDINGS
    // =========================================================================

    function renderPeModalContent() {
        const host = document.getElementById('pe-helper-backdrop');
        if (!host) return;

        const filteredPosts = _pePostsCache.filter(p => {
            if (!_pePostSearch.trim()) return true;
            const q = _pePostSearch.trim().toLowerCase();
            const no = getPostPropNo(p);
            return `${no} ${p.title || ''} ${p.address || ''}`.toLowerCase().includes(q);
        }).slice(0, 60);

        const applyBtnHtml = typeof _peOnApply === 'function'
            ? `<button type="button" id="pe-apply-btn" class="pe-btn pe-btn-apply">✅ ${peEsc(_peApplyLabel || '보정 사진 바로 적용')}</button>`
            : '';

        host.innerHTML = `
            <div class="pe-modal" role="dialog" aria-modal="true" aria-label="0원 브라우저 매물 사진 자동 보정기">
                <div class="pe-head">
                    <div style="min-width:0;">
                        <h2 class="pe-head-title">✨ 0원 매물 사진 1클릭 자동 보정기 (영구 무료)</h2>
                        <div class="pe-head-sub">API 과금 0원 · 브라우저에서 어두운 상가·역광·형광등 색감·수평 기울기·선명도를 1초 만에 보정합니다</div>
                    </div>
                    <button type="button" id="pe-close-btn" class="pe-close-btn" aria-label="닫기">×</button>
                </div>

                <div class="pe-body">
                    <!-- LEFT: LIVE BEFORE/AFTER CANVAS & PHOTO STRIP -->
                    <div class="pe-card">
                        <div class="pe-picker-row">
                            <label class="pe-btn pe-btn-primary" style="padding:8px 13px;font-size:13px;">
                                📁 PC·폰 사진 불러오기
                                <input type="file" id="pe-local-file-input" accept="image/*" multiple style="display:none;" />
                            </label>
                            <input type="text" id="pe-post-search" class="pe-input" style="flex:1;min-width:130px;" placeholder="매물번호·동 검색..." value="${peEsc(_pePostSearch)}" />
                            <select id="pe-post-select" class="pe-select" style="flex:1.4;min-width:160px;max-width:100%;">
                                <option value="">— 등록 매물에서 사진 불러오기 (${_pePostsCache.length}건) —</option>
                                ${filteredPosts.map(p => {
                                    const no = getPostPropNo(p);
                                    const sel = String(p.id) === String(_peSelectedPostId) ? 'selected' : '';
                                    return `<option value="${peEsc(p.id)}" ${sel}>[#${peEsc(no)}] ${peEsc(String(p.title || '').slice(0, 32))}</option>`;
                                }).join('')}
                            </select>
                        </div>

                        <div id="pe-stage-wrap" class="pe-stage-wrap">
                            <span class="pe-badge-left" id="pe-badge-left" style="${_peState.showCompare ? '' : 'display:none;'}">원본</span>
                            <span class="pe-badge-right" id="pe-badge-right">✨ 보정 후</span>
                            <canvas id="pe-main-canvas"></canvas>
                            <div id="pe-empty-msg" style="display:none;text-align:center;color:#cbd5e1;padding:28px;font-size:14px;font-weight:700;line-height:1.6;">
                                📸 위 <b>[PC·폰 사진 불러오기]</b>를 누르거나<br>사진 파일을 이 화면에 끌어다 놓아주세요.
                            </div>
                        </div>

                        <div class="pe-split-bar">
                            <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
                                <input type="checkbox" id="pe-compare-toggle" ${_peState.showCompare ? 'checked' : ''} style="width:16px;height:16px;accent-color:#059669;" />
                                <span>전/후 분할 비교</span>
                            </label>
                            <input type="range" id="pe-split-slider" min="0" max="100" value="${_peState.splitPct}" ${_peState.showCompare ? '' : 'disabled'} aria-label="전후 비교 위치" />
                            <button type="button" id="pe-hold-orig-btn" class="pe-chip" style="padding:5px 10px;">👁️ 원본 꾹 누르기</button>
                        </div>

                        <div id="pe-analysis-summary" class="pe-metric-pill">사진을 분석 중입니다...</div>

                        ${_peState.photos.length > 0 ? `
                            <div>
                                <div style="font-size:12.5px;font-weight:800;color:#475569;margin-bottom:6px;">선택된 사진 (${_peState.photos.length}장 · 클릭해서 전환)</div>
                                <div class="pe-thumb-strip" id="pe-thumb-strip">
                                    ${_peState.photos.map((ph, idx) => `
                                        <button type="button" class="pe-thumb${idx === _peState.selectedPhotoIdx ? ' is-active' : ''}" data-pe-idx="${idx}" title="${peEsc(ph.label || `사진 ${idx + 1}`)}">
                                            <img src="${peEsc(ph.url)}" alt="매물 사진 ${idx + 1}" />
                                            <span>${idx + 1}</span>
                                        </button>
                                    `).join('')}
                                </div>
                            </div>
                        ` : ''}
                    </div>

                    <!-- RIGHT: 1-CLICK PRESETS + FINE SLIDERS + STRAIGHTEN/CROP -->
                    <div class="pe-card">
                        <div style="font-size:14.5px;font-weight:900;color:#0f172a;">1️⃣ 상업용 매물 1클릭 보정 프리셋</div>
                        <div class="pe-preset-grid">
                            ${PE_PRESETS.map(pr => `
                                <button type="button" class="pe-preset-btn${pr.id === 'auto' ? ' is-wide' : ''}${_peState.activePreset === pr.id ? ' is-active' : ''}" data-preset="${pr.id}">
                                    <span class="t">${pr.icon} ${peEsc(pr.label)}</span>
                                    <span class="d">${peEsc(pr.desc)}</span>
                                </button>
                            `).join('')}
                        </div>

                        <div style="font-size:14.5px;font-weight:900;color:#0f172a;margin-top:4px;">2️⃣ 수평 · 회전 · 비율 자르기</div>
                        <div class="pe-slider-row">
                            <div class="pe-slider-head">
                                <span>📐 수평 기울기 보정 (검은 모서리 자동 제거)</span>
                                <span class="val" id="pe-val-straighten">0°</span>
                            </div>
                            <input type="range" id="pe-rng-straighten" min="-10" max="10" step="0.5" value="${_peState.params.straighten}" />
                        </div>
                        <div class="pe-chip-row">
                            <button type="button" id="pe-rot-left" class="pe-chip">↺ 90° 왼쪽</button>
                            <button type="button" id="pe-rot-right" class="pe-chip">↻ 90° 오른쪽</button>
                            <button type="button" id="pe-flip-h" class="pe-chip">⇄ 좌우반전</button>
                        </div>
                        <div class="pe-chip-row">
                            ${PE_RATIOS.map(r => `
                                <button type="button" class="pe-chip pe-ratio-chip${_peState.params.cropRatio === r.id ? ' is-active' : ''}" data-ratio="${r.id}">${peEsc(r.label)}</button>
                            `).join('')}
                        </div>

                        <details open style="margin-top:4px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:10px 12px;">
                            <summary style="cursor:pointer;font-size:13.5px;font-weight:900;color:#0f172a;">3️⃣ 세부 미세 조절 (원할 때만 조절)</summary>
                            <div style="display:flex;flex-direction:column;gap:9px;margin-top:10px;">
                                <div class="pe-slider-row">
                                    <div class="pe-slider-head"><span>☀️ 전체 밝기 (노출)</span><span class="val" id="pe-val-exposure">0</span></div>
                                    <input type="range" id="pe-rng-exposure" min="-40" max="60" step="1" value="${_peState.params.exposure}" />
                                </div>
                                <div class="pe-slider-row">
                                    <div class="pe-slider-head"><span>🪟 어두운 실내 밝히기 (역광 보정)</span><span class="val" id="pe-val-shadows">0</span></div>
                                    <input type="range" id="pe-rng-shadows" min="0" max="100" step="1" value="${_peState.params.shadows}" />
                                </div>
                                <div class="pe-slider-row">
                                    <div class="pe-slider-head"><span>🌤️ 밝은 창문 눈부심 억제</span><span class="val" id="pe-val-highlights">0</span></div>
                                    <input type="range" id="pe-rng-highlights" min="-60" max="20" step="1" value="${_peState.params.highlights}" />
                                </div>
                                <div class="pe-slider-row">
                                    <div class="pe-slider-head"><span>💡 형광등 색감 자동 보정 (화이트밸런스)</span><span class="val" id="pe-val-wbStrength">0%</span></div>
                                    <input type="range" id="pe-rng-wbStrength" min="0" max="100" step="2" value="${_peState.params.wbStrength}" />
                                </div>
                                <div class="pe-slider-row">
                                    <div class="pe-slider-head"><span>🎨 대비 · 또렷함</span><span class="val" id="pe-val-contrast">0</span></div>
                                    <input type="range" id="pe-rng-contrast" min="-30" max="45" step="1" value="${_peState.params.contrast}" />
                                </div>
                                <div class="pe-slider-row">
                                    <div class="pe-slider-head"><span>🌈 자연 생기 (채도)</span><span class="val" id="pe-val-vibrance">0</span></div>
                                    <input type="range" id="pe-rng-vibrance" min="-30" max="45" step="1" value="${_peState.params.vibrance}" />
                                </div>
                                <div class="pe-slider-row">
                                    <div class="pe-slider-head"><span>🔍 간판·타일 선명도 (샤프닝)</span><span class="val" id="pe-val-sharpness">0</span></div>
                                    <input type="range" id="pe-rng-sharpness" min="0" max="80" step="2" value="${_peState.params.sharpness}" />
                                </div>
                            </div>
                        </details>
                    </div>
                </div>

                <div class="pe-foot">
                    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                        <button type="button" id="pe-download-btn" class="pe-btn pe-btn-primary">💾 보정 사진 저장 (JPG)</button>
                        <button type="button" id="pe-copy-img-btn" class="pe-btn pe-btn-soft">📋 보정 사진 복사</button>
                        <button type="button" id="pe-send-nb-btn" class="pe-btn pe-btn-nb" title="보정한 사진을 나노바나나3 도우미로 넘겨 AI 가상 인테리어·간판 시안까지 이어서 제작합니다">🍌 나노바나나3 가상시안 이어하기</button>
                    </div>
                    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                        ${applyBtnHtml}
                        <button type="button" id="pe-close-foot-btn" class="pe-btn pe-btn-soft">닫기</button>
                    </div>
                </div>
            </div>
        `;

        bindPeModalEvents();
        syncControlsFromState();
        if (_peOriginalImg) {
            updateAnalysisSummaryUi();
            renderPreviewNow();
        }
    }

    function bindPeModalEvents() {
        const closeBtn = document.getElementById('pe-close-btn');
        const closeFoot = document.getElementById('pe-close-foot-btn');
        if (closeBtn) closeBtn.onclick = closePhotoEnhancer;
        if (closeFoot) closeFoot.onclick = closePhotoEnhancer;

        // Local file upload
        const fileInp = document.getElementById('pe-local-file-input');
        const addLocalFiles = async (fileList) => {
            const imgs = Array.from(fileList || []).filter(f => f && f.type && f.type.startsWith('image/'));
            if (imgs.length === 0) return;
            for (let i = imgs.length - 1; i >= 0; i--) {
                const f = imgs[i];
                const url = URL.createObjectURL(f);
                _peState.photos.unshift({ url, label: f.name || '로컬 사진', isLocal: true });
            }
            _peState.photos = _peState.photos.slice(0, 20);
            _peState.selectedPhotoIdx = 0;
            _peState.activePreset = 'auto';
            renderPeModalContent();
            await loadSelectedPhotoIntoStage(true);
            peToast(`📁 사진 ${imgs.length}장을 불러와 1클릭 자동 보정을 적용했습니다!`);
        };
        if (fileInp) {
            fileInp.onchange = () => { addLocalFiles(fileInp.files); fileInp.value = ''; };
        }

        // Drag & drop onto preview stage
        const stageWrap = document.getElementById('pe-stage-wrap');
        if (stageWrap) {
            stageWrap.ondragover = (e) => { e.preventDefault(); stageWrap.classList.add('is-dragover'); };
            stageWrap.ondragleave = () => stageWrap.classList.remove('is-dragover');
            stageWrap.ondrop = (e) => {
                e.preventDefault();
                stageWrap.classList.remove('is-dragover');
                if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                    addLocalFiles(e.dataTransfer.files);
                }
            };
            // Direct drag on canvas to move split bar!
            let draggingSplit = false;
            const updateSplitFromClientX = (clientX) => {
                if (!_peState.showCompare) return;
                const canvas = document.getElementById('pe-main-canvas');
                if (!canvas) return;
                const rect = canvas.getBoundingClientRect();
                if (rect.width <= 0) return;
                const pct = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / rect.width) * 100)));
                _peState.splitPct = pct;
                const sl = document.getElementById('pe-split-slider');
                if (sl) sl.value = String(pct);
                drawSplitPreview();
            };
            stageWrap.onpointerdown = (e) => {
                if (!_peState.showCompare || !_peOriginalImg) return;
                draggingSplit = true;
                try { stageWrap.setPointerCapture(e.pointerId); } catch (_) {}
                updateSplitFromClientX(e.clientX);
            };
            stageWrap.onpointermove = (e) => {
                if (draggingSplit) updateSplitFromClientX(e.clientX);
            };
            stageWrap.onpointerup = (e) => {
                draggingSplit = false;
                try { stageWrap.releasePointerCapture(e.pointerId); } catch (_) {}
            };
            stageWrap.onpointercancel = () => { draggingSplit = false; };
        }

        // Listing search & picker
        const postSearch = document.getElementById('pe-post-search');
        const postSelect = document.getElementById('pe-post-select');
        if (postSearch) {
            postSearch.oninput = () => {
                _pePostSearch = postSearch.value || '';
                const curSel = document.getElementById('pe-post-select');
                if (!curSel) return;
                const filtered = _pePostsCache.filter(p => {
                    if (!_pePostSearch.trim()) return true;
                    const q = _pePostSearch.trim().toLowerCase();
                    return `${getPostPropNo(p)} ${p.title || ''} ${p.address || ''}`.toLowerCase().includes(q);
                }).slice(0, 60);
                curSel.innerHTML = `<option value="">— 등록 매물에서 사진 불러오기 (${filtered.length}건) —</option>` +
                    filtered.map(p => `<option value="${peEsc(p.id)}" ${String(p.id) === String(_peSelectedPostId) ? 'selected' : ''}>[#${peEsc(getPostPropNo(p))}] ${peEsc(String(p.title || '').slice(0, 32))}</option>`).join('');
            };
        }
        if (postSelect) {
            postSelect.onchange = async () => {
                const pid = postSelect.value;
                if (!pid) return;
                const found = _pePostsCache.find(p => String(p.id) === String(pid));
                if (!found) return;
                _peSelectedPostId = String(found.id);
                _peState.propNo = getPostPropNo(found);
                _peState.title = found.title || '';
                const urls = extractImageUrlsFromPost(found);
                if (urls.length === 0) {
                    peToast('⚠️ 선택한 매물에 등록된 사진이 없습니다.');
                    return;
                }
                _peState.photos = urls.map((u, i) => ({ url: u, label: `#${_peState.propNo} 사진 ${i + 1}`, isLocal: false }));
                _peState.selectedPhotoIdx = 0;
                _peState.activePreset = 'auto';
                renderPeModalContent();
                await loadSelectedPhotoIntoStage(true);
            };
        }

        // Thumb strip switching
        document.querySelectorAll('#pe-thumb-strip .pe-thumb').forEach(btn => {
            btn.onclick = async () => {
                const idx = Number(btn.dataset.peIdx);
                if (!Number.isFinite(idx) || idx < 0 || idx >= _peState.photos.length) return;
                _peState.selectedPhotoIdx = idx;
                document.querySelectorAll('#pe-thumb-strip .pe-thumb').forEach((b, bi) => b.classList.toggle('is-active', bi === idx));
                await loadSelectedPhotoIntoStage(true);
            };
        });

        // Compare toggle & split slider & hold-to-view-original
        const cmpToggle = document.getElementById('pe-compare-toggle');
        const splitSlider = document.getElementById('pe-split-slider');
        const holdBtn = document.getElementById('pe-hold-orig-btn');
        if (cmpToggle) {
            cmpToggle.onchange = () => {
                _peState.showCompare = cmpToggle.checked;
                if (splitSlider) splitSlider.disabled = !_peState.showCompare;
                const bLeft = document.getElementById('pe-badge-left');
                if (bLeft) bLeft.style.display = _peState.showCompare ? '' : 'none';
                drawSplitPreview();
            };
        }
        if (splitSlider) {
            splitSlider.oninput = () => {
                _peState.splitPct = Number(splitSlider.value);
                drawSplitPreview();
            };
        }
        if (holdBtn) {
            const showOrig = () => { _peState.holdOriginal = true; drawSplitPreview(); };
            const hideOrig = () => { _peState.holdOriginal = false; drawSplitPreview(); };
            holdBtn.onpointerdown = showOrig;
            holdBtn.onpointerup = hideOrig;
            holdBtn.onpointerleave = hideOrig;
            holdBtn.onpointercancel = hideOrig;
        }

        // Preset buttons
        document.querySelectorAll('#pe-helper-backdrop .pe-preset-btn').forEach(btn => {
            btn.onclick = () => {
                const pid = btn.dataset.preset;
                _peState.activePreset = pid;
                const geomKeep = pid === 'reset'
                    ? { straighten: 0, rotate90: 0, flipH: false, cropRatio: 'orig' }
                    : { straighten: _peState.params.straighten, rotate90: _peState.params.rotate90, flipH: _peState.params.flipH, cropRatio: _peState.params.cropRatio };
                _peState.params = Object.assign({}, getPresetParams(pid, _peAnalysisCache), geomKeep);
                syncControlsFromState();
                schedulePreviewRender();
                const found = PE_PRESETS.find(x => x.id === pid);
                if (found) peToast(`${found.icon} "${found.label}" 적용 완료!`);
            };
        });

        // Geometry buttons
        const rotL = document.getElementById('pe-rot-left');
        const rotR = document.getElementById('pe-rot-right');
        const flipH = document.getElementById('pe-flip-h');
        if (rotL) rotL.onclick = () => { _peState.params.rotate90 = (_peState.params.rotate90 + 270) % 360; schedulePreviewRender(); };
        if (rotR) rotR.onclick = () => { _peState.params.rotate90 = (_peState.params.rotate90 + 90) % 360; schedulePreviewRender(); };
        if (flipH) flipH.onclick = () => { _peState.params.flipH = !_peState.params.flipH; schedulePreviewRender(); };

        document.querySelectorAll('#pe-helper-backdrop .pe-ratio-chip').forEach(btn => {
            btn.onclick = () => {
                _peState.params.cropRatio = btn.dataset.ratio || 'orig';
                syncControlsFromState();
                schedulePreviewRender();
            };
        });

        // Fine sliders
        ['exposure', 'shadows', 'highlights', 'contrast', 'wbStrength', 'vibrance', 'sharpness', 'straighten'].forEach(key => {
            const inp = document.getElementById(`pe-rng-${key}`);
            if (!inp) return;
            inp.oninput = () => {
                _peState.params[key] = Number(inp.value);
                if (key !== 'straighten') _peState.activePreset = 'custom';
                syncControlsFromState();
                schedulePreviewRender();
            };
        });

        // Download JPG
        const dlBtn = document.getElementById('pe-download-btn');
        if (dlBtn) {
            dlBtn.onclick = async () => {
                if (!_peOriginalImg) { peToast('⚠️ 먼저 보정할 사진을 선택해 주세요.'); return; }
                try {
                    const out = await exportEnhancedOutput(1600, 0.90);
                    const a = document.createElement('a');
                    a.href = out.dataUrl;
                    a.download = out.fileName;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    peToast(`💾 보정 사진 저장 완료! (${out.width}×${out.height}px)`);
                } catch (err) {
                    peToast(`❌ 저장 오류: ${(err && err.message) || '다시 시도해 주세요.'}`);
                }
            };
        }

        // Copy image to clipboard
        const copyBtn = document.getElementById('pe-copy-img-btn');
        if (copyBtn) {
            copyBtn.onclick = async () => {
                if (!_peOriginalImg) { peToast('⚠️ 먼저 보정할 사진을 선택해 주세요.'); return; }
                try {
                    const geom = renderGeometryCanvas(_peOriginalImg, _peState.params, 1600);
                    const enhanced = applyEnhancementsToCanvas(geom, _peState.params, _peAnalysisCache);
                    const pngBlob = await new Promise(resolve => enhanced.toBlob(resolve, 'image/png'));
                    if (pngBlob && navigator.clipboard && typeof window.ClipboardItem === 'function') {
                        await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': pngBlob })]);
                        peToast('📋 보정 사진을 클립보드에 복사했습니다! (Ctrl+V로 카톡·블로그·Gemini에 바로 붙여넣기 가능)');
                    } else {
                        peToast('⚠️ 이 브라우저는 이미지 클립보드 복사를 지원하지 않습니다. [저장(JPG)] 버튼을 이용해 주세요.');
                    }
                } catch (err) {
                    peToast('⚠️ 클립보드 복사 권한이 차단되었습니다. [보정 사진 저장 (JPG)]을 이용해 주세요.');
                }
            };
        }

        // Hand off enhanced photo to Nano Banana 3 Helper!
        const nbBtn = document.getElementById('pe-send-nb-btn');
        if (nbBtn) {
            nbBtn.onclick = async () => {
                if (typeof window.openNanoBananaHelper !== 'function') {
                    peToast('⚠️ 나노바나나3 도우미 모듈을 찾을 수 없습니다.');
                    return;
                }
                let enhancedUrl = '';
                if (_peOriginalImg) {
                    try {
                        const out = await exportEnhancedOutput(1400, 0.88);
                        enhancedUrl = out.dataUrl;
                    } catch (_) {}
                }
                const photoList = enhancedUrl
                    ? [enhancedUrl, ..._peState.photos.map(p => p.url).filter(u => u && u !== enhancedUrl)]
                    : _peState.photos.map(p => p.url).filter(Boolean);
                closePhotoEnhancer();
                window.openNanoBananaHelper({
                    source: _peState.source,
                    propNo: _peState.propNo,
                    title: _peState.title,
                    photos: photoList,
                    selectedPhotoIdx: 0
                });
            };
        }

        // Direct Apply Callback (news-write / cardnews / reels)
        const applyBtn = document.getElementById('pe-apply-btn');
        if (applyBtn && typeof _peOnApply === 'function') {
            applyBtn.onclick = async () => {
                if (_peIsApplying || !_peOriginalImg) return;
                _peIsApplying = true;
                const origText = applyBtn.innerHTML;
                applyBtn.disabled = true;
                applyBtn.innerHTML = '⏳ 고화질 보정 적용 중...';
                try {
                    const out = await exportEnhancedOutput(1600, 0.88);
                    await _peOnApply(out);
                    closePhotoEnhancer();
                } catch (err) {
                    console.error('[photo-enhancer] apply failed:', err);
                    peToast(`❌ 적용 실패: ${(err && err.message) || '다시 시도해 주세요.'}`);
                } finally {
                    _peIsApplying = false;
                    applyBtn.disabled = false;
                    applyBtn.innerHTML = origText;
                }
            };
        }
    }

    function closePhotoEnhancer() {
        const host = document.getElementById('pe-helper-backdrop');
        if (host) host.classList.add('is-hidden');
    }

    async function openPhotoEnhancer(context = {}) {
        ensurePeStyleInjected();
        const ctx = context && typeof context === 'object' ? context : {};
        _peOnApply = typeof ctx.onApply === 'function' ? ctx.onApply : null;
        _peApplyLabel = String(ctx.applyLabel || '').trim();
        _peState.source = String(ctx.source || 'admin').trim();
        _peState.propNo = String(ctx.propNo || '').trim();
        _peState.title = String(ctx.title || '').trim();
        _peState.activePreset = String(ctx.preset || 'auto').trim();
        _peState.params = Object.assign({}, DEFAULT_PARAMS);
        _peState.splitPct = 50;
        _peState.showCompare = true;
        _peState.holdOriginal = false;
        _peOriginalImg = null;
        _peAnalysisCache = null;

        const uniq = [];
        const seen = new Set();
        (Array.isArray(ctx.photos) ? ctx.photos : []).forEach((item, idx) => {
            const url = typeof item === 'string' ? item.trim() : String((item && item.url) || '').trim();
            if (!url || seen.has(url) || !/^https?:\/\/|^data:image\/|^blob:/i.test(url)) return;
            seen.add(url);
            uniq.push({
                url,
                label: (typeof item === 'object' && item.label) ? item.label : `사진 ${idx + 1}`,
                isLocal: /^data:|^blob:/i.test(url)
            });
        });
        _peState.photos = uniq.slice(0, 20);
        _peState.selectedPhotoIdx = Math.max(0, Math.min(Math.max(0, _peState.photos.length - 1), Number(ctx.selectedPhotoIdx) || 0));

        let host = document.getElementById('pe-helper-backdrop');
        if (!host) {
            host = document.createElement('div');
            host.id = 'pe-helper-backdrop';
            host.className = 'is-hidden';
            host.addEventListener('click', (e) => {
                if (e.target === host) closePhotoEnhancer();
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && !host.classList.contains('is-hidden')) {
                    closePhotoEnhancer();
                }
            });
            document.body.appendChild(host);
        }

        renderPeModalContent();
        host.classList.remove('is-hidden');

        if (_peState.photos.length > 0) {
            loadSelectedPhotoIntoStage(true);
        }

        // Load catalog in background for easy listing photo switching
        const posts = await ensurePostsLoaded();
        if (posts.length > 0 && !host.classList.contains('is-hidden')) {
            if (_peState.photos.length === 0 && _peState.source === 'admin') {
                const latestWithPhoto = posts.find(p => !p.isPrivate && extractImageUrlsFromPost(p).length > 0) || posts[0];
                if (latestWithPhoto) {
                    _peSelectedPostId = String(latestWithPhoto.id || '');
                    _peState.propNo = getPostPropNo(latestWithPhoto);
                    _peState.title = latestWithPhoto.title || '';
                    const urls = extractImageUrlsFromPost(latestWithPhoto);
                    _peState.photos = urls.map((u, i) => ({ url: u, label: `#${_peState.propNo} 사진 ${i + 1}`, isLocal: false }));
                    _peState.selectedPhotoIdx = 0;
                    renderPeModalContent();
                    loadSelectedPhotoIntoStage(true);
                    return;
                }
            }
            // Refresh select options without disrupting live canvas
            const sel = document.getElementById('pe-post-select');
            if (sel) {
                const filtered = posts.slice(0, 60);
                sel.innerHTML = `<option value="">— 등록 매물에서 사진 불러오기 (${posts.length}건) —</option>` +
                    filtered.map(p => `<option value="${peEsc(p.id)}" ${String(p.id) === String(_peSelectedPostId) ? 'selected' : ''}>[#${peEsc(getPostPropNo(p))}] ${peEsc(String(p.title || '').slice(0, 32))}</option>`).join('');
            }
        }
    }

    window.openPhotoEnhancer = openPhotoEnhancer;
    window.closePhotoEnhancer = closePhotoEnhancer;
    window.autoEnhanceImageFile = autoEnhanceImageFile;
})();
