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
    let _rsAllPosts = [];
    let _rsMode = 'realestate'; // 'realestate' | 'commerce'
    let _rsSelectedPost = null;
    let _rsScenes = [];
    let _rsActiveSceneIdx = 0;
    let _rsPhotos = []; // array of { url, img, loaded }
    let _rsStatutoryLines = [];
    let _rsPropNo = '';
    let _rsQuality = 'hd'; // 'hd' (720x1280) | 'fhd' (1080x1920)
    let _rsTheme = 'editorial'; // 'editorial' | 'glass_card' | 'minimal_white' | 'bold_shorts'
    let _rsFontsReady = false;
    let _rsPlaying = false;
    let _rsRecording = false;
    let _rsRafId = null;
    let _rsPlayStartTs = 0;

    const RS_FONT_STACK = '"Pretendard", "Pretendard Variable", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    const RS_THEMES = [
        { id: 'editorial', label: '✨ 매거진 에디토리얼', desc: '시네마 그라데이션 · 샴페인 골드 (추천)' },
        { id: 'glass_card', label: '💎 프로스트 글래스', desc: '모던 네이비 글래스 카드 · 스펙 칩' },
        { id: 'minimal_white', label: '🏛️ 갤러리 화이트', desc: '건축 매거진 화이트 프레임' },
        { id: 'bold_shorts', label: '🔥 임팩트 숏폼', desc: '강조 하이라이트 · 고클릭 릴스' }
    ];

    async function ensurePretendardCanvasFonts(extraText) {
        if (!document.fonts || typeof document.fonts.load !== 'function') return;
        const sceneTxt = _rsScenes.map(s => `${s.badge || ''} ${s.headline || ''} ${s.subtext || ''}`).join(' ');
        const sample = (
            '최가네부동산공인중개사사무소 대표 최이명 대구광역시 수성구 달서구 죽전동 범어동 전용면적 보증금 월세 매매가 권리금 관리비 주차 방향 주출입구 기준 0123456789평㎡억원만원·/|' +
            sceneTxt + ' ' + (extraText || '')
        ).slice(0, 600);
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

    // VoiceStudio uploaded audio state
    let _rsAudioFile = null;
    let _rsAudioUrl = '';
    let _rsAudioDuration = 0;
    let _rsAudioName = '';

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
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(str).then(() => rsToast(okMsg || '복사되었습니다!'));
        } else {
            const ta = document.createElement('textarea');
            ta.value = str;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            rsToast(okMsg || '복사되었습니다!');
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

    function loadCorsImage(url) {
        return new Promise((resolve) => {
            if (!url) return resolve(null);
            const img = new Image();
            if (!url.startsWith('data:') && !url.startsWith('blob:')) {
                img.crossOrigin = 'anonymous';
            }
            const timer = setTimeout(() => resolve(null), 6000);
            img.onload = () => { clearTimeout(timer); resolve(img); };
            img.onerror = () => { clearTimeout(timer); resolve(null); };
            img.src = url;
        });
    }

    async function loadPhotosPool(urls) {
        const cleanUrls = [...new Set((urls || []).filter(Boolean))].slice(0, 8);
        const loaded = await Promise.all(cleanUrls.map(async u => {
            const img = await loadCorsImage(u);
            return { url: u, img, loaded: Boolean(img) };
        }));
        _rsPhotos = loaded.filter(x => x.loaded);
        renderRsPhotoStrip();
        await ensurePretendardCanvasFonts();
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
    }

    function extractPostDetails(meta) {
        const post = meta && meta.post ? meta.post : meta;
        const content = String((post && post.content) || '');
        const photos = [...content.matchAll(/!\[.*?\]\((https?:\/\/[^\s)]+)\)/g)].map(m => m[1]);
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

        _rsScenes = [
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
                headline: f1.slice(0, 32),
                subtext: f3.slice(0, 42),
                script: `첫 번째 강점은 ${f1}입니다. ${f3}까지 현장에서 직접 확인했습니다.`
            },
            {
                id: 'sc3',
                type: 'photo',
                photoIdx: 2,
                duration: 4.0,
                badge: '주차 · 고정비 체크 ②',
                headline: f2.slice(0, 32),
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
        renderRsScenesList();
        updateRsCompliancePanel();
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
        renderRsScenesList();
        updateRsCompliancePanel();
        renderPreviewFrame(0.8);
        ensurePretendardCanvasFonts().then(() => renderPreviewFrame(0.8));
    }

    // =========================================================================
    // COMPLIANCE VALIDATOR (공인중개사법 표시광고법 무결점 검증)
    // =========================================================================
    function checkReelsCompliance() {
        if (_rsMode !== 'realestate') return { ok: true, warnings: [] };
        const allText = _rsScenes.map(s => `${s.badge} ${s.headline} ${s.subtext} ${s.script}`).join('\n');
        const warnings = [];
        if (FORBIDDEN_AD_RE.test(allText)) {
            warnings.push('허위·과장 우려 표현(무조건/100% 보장 등)이 감지되었습니다. 문구를 수정해 주세요.');
        }
        if (/swipe/i.test(allText)) {
            warnings.push('영어 "swipe" 대신 한글 "밀어서 보기 →"를 사용해 주세요.');
        }
        if (!_rsScenes.some(s => s.type === 'legal')) {
            warnings.push('마지막 법정 표기 씬(개업공인중개사 5요소 + 매물 상세정보)이 누락되었습니다.');
        }
        if (!/㎡|m2|m²/i.test(allText)) {
            warnings.push('면적 표기에 제곱미터(㎡) 병기가 확인되지 않았습니다.');
        }
        if (!/기준|출입구|거실|창/.test(allText)) {
            warnings.push('방향 표기에 기준점(예: 건물 1층 주출입구 기준) 포함 여부를 확인해 주세요.');
        }
        return { ok: warnings.length === 0, warnings };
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
        if (chk.ok) {
            el.className = 'text-xs p-3 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-900 font-bold';
            el.innerHTML = '✅ <strong>공인중개사법 표시·광고 검증 통과</strong> — 개업공인중개사 5요소(등록번호 제27260-2024-00085호), 면적(㎡), 방향 기준점 및 금지어 점검 완료!';
        } else {
            el.className = 'text-xs p-3 rounded-xl border bg-amber-50 border-amber-300 text-amber-950 font-bold space-y-1';
            el.innerHTML = `<div>⚠️ <strong>표시광고법 발행 전 확인 항목 (${chk.warnings.length}건):</strong></div>` +
                chk.warnings.map(w => `<div class="text-[11px]">• ${rsEsc(w)}</div>`).join('');
        }
    }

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

        // Editorial Masthead (left-aligned, luxury brokerage prospectus feel)
        const padX = 40 * scale;
        ctx.textAlign = 'left';
        setCanvasFont(ctx, 700, 14.5 * scale, 0.12);
        ctx.fillStyle = '#E8C574';
        ctx.fillText('OFFICIAL LISTING SPECIFICATION', padX, 74 * scale + slideY * 0.4);

        setCanvasFont(ctx, 800, 32 * scale, -0.03);
        ctx.fillStyle = '#FFFFFF';
        const titleTxt = scene.badge || `매물번호 ${_rsPropNo || '-'} 상세 정보`;
        ctx.fillText(titleTxt, padX, 114 * scale + slideY * 0.4);

        // Verification pill top-right
        const verTxt = '표시·광고법 준수';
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

        // Card sub-header
        ctx.textAlign = 'left';
        ctx.fillStyle = '#003891';
        drawRoundRect(ctx, cardX + 24 * scale, cardY + 24 * scale, 5 * scale, 22 * scale, 2.5 * scale);
        ctx.fill();
        setCanvasFont(ctx, 800, 20 * scale, -0.025);
        ctx.fillStyle = '#0B2545';
        ctx.fillText('중개대상물 표시·광고 필수 기재사항', cardX + 38 * scale, cardY + 42 * scale);

        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(cardX + 24 * scale, cardY + 58 * scale, cardW - 48 * scale, 1.5 * scale);

        // Parse statutory lines cleanly into structured zebra rows (preserving ALL 18~19 fields!)
        const rawLines = String(scene.subtext || '')
            .split('\n')
            .map(l => l.replace(/^✅\s*/, '').trim())
            .filter(Boolean);

        const maxRowsAreaH = cardH - 76 * scale;
        const rowPadX = cardX + 24 * scale;
        const innerW = cardW - 48 * scale;

        // Wrap each raw line gently while keeping key:value clean
        const dense = rawLines.length > 15;
        const veryDense = rawLines.length > 20;
        const fontSz = (veryDense ? 15.4 : (dense ? 17.0 : 19.2)) * scale;
        setCanvasFont(ctx, 600, fontSz, -0.02);

        const expanded = [];
        rawLines.forEach(line => {
            const wrapped = wrapCanvasLines(ctx, line, innerW - 20 * scale, 2);
            wrapped.forEach((wl, wi) => expanded.push({ text: wl, isCont: wi > 0 }));
        });

        const footerNoteH = 44 * scale;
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

            // Soft zebra stripe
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
                // Paired row (e.g., 보증금 : ... | 월세 : ...) — style BOTH keys in cobalt, values in slate-900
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

        // Subtle verification note anchored cleanly at bottom of white spec card
        const noteY = cardY + cardH - 36 * scale;
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(cardX + 24 * scale, noteY - 14 * scale, cardW - 48 * scale, 1 * scale);
        ctx.textAlign = 'center';
        setCanvasFont(ctx, 600, 14.5 * scale, -0.015);
        ctx.fillStyle = '#64748B';
        ctx.fillText('현장 직접 방문 · 건축물대장 확인 완료 실매물  ·  choi114.com', cardX + cardW / 2, noteY + 8 * scale);

        // Bottom Luxury Office Credential Card (Statutory 5 Elements — 100% preserved)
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

        // Champagne-gold left vertical accent bar
        ctx.fillStyle = '#E8C574';
        drawRoundRect(ctx, cardX + 24 * scale, offY + 26 * scale, 4.5 * scale, 30 * scale, 2.5 * scale);
        ctx.fill();

        ctx.textAlign = 'left';
        setCanvasFont(ctx, 800, 22 * scale, -0.025);
        ctx.fillStyle = '#F5D68B';
        ctx.fillText('최가네부동산공인중개사사무소', cardX + 38 * scale, offY + 49 * scale);

        const officeRows = [
            ['대표', '최이명 (개업공인중개사)'],
            ['소재지', '대구광역시 수성구 수성동1가 72-3번지'],
            ['등록번호', '제27260-2024-00085호 (매수대리 12-25-21)'],
            ['상담문의', '010-3548-4000  ·  053-746-7114'],
            ['공식채널', 'choi114.com  ·  최가네부동산로그']
        ];
        let oy = offY + 90 * scale;
        officeRows.forEach(([k, v]) => {
            setCanvasFont(ctx, 700, 17 * scale, -0.02);
            ctx.fillStyle = 'rgba(232, 197, 116, 0.85)';
            ctx.fillText(k, cardX + 26 * scale, oy);

            setCanvasFont(ctx, 600, 17.5 * scale, -0.02);
            ctx.fillStyle = '#F8FAFC';
            ctx.fillText(v, cardX + 114 * scale, oy);
            oy += 33 * scale;
        });

        ctx.restore();
    }

    function drawBoldHighlightLine(ctx, line, x, y, fontSize, scale) {
        // Highlight key numbers/area/price/quoted token cleanly in bold_shorts theme
        const tokenRe = /("[^"]+"|\d+(?:[.,]\d+)?\s*(?:억|만원|만|평|㎡|%|배|대|층|일|회))/;
        const m = line.match(tokenRe);
        if (!m) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(line, x, y);
            return;
        }
        const before = line.slice(0, m.index);
        const hit = m[0];
        const after = line.slice(m.index + hit.length);

        let cx = x;
        if (before) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(before, cx, y);
            cx += ctx.measureText(before).width + 6 * scale;
        }
        const hw = ctx.measureText(hit).width;
        ctx.save();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#004DC1';
        drawRoundRect(ctx, cx - 9 * scale, y - fontSize * 0.86, hw + 18 * scale, fontSize * 1.12, 10 * scale);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#FFFBEB';
        ctx.fillText(hit, cx, y);
        cx += hw + 12 * scale;

        if (after) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(after.trimStart(), cx, y);
        }
    }

    function renderPreviewFrame(globalTimeSec) {
        const canvas = document.getElementById('rs-canvas');
        if (!canvas || _rsScenes.length === 0) return;
        const W = _rsQuality === 'fhd' ? 1080 : 720;
        const H = _rsQuality === 'fhd' ? 1920 : 1280;
        if (canvas.width !== W || canvas.height !== H) {
            canvas.width = W;
            canvas.height = H;
        }
        const ctx = canvas.getContext('2d');
        const scale = W / 720;
        const totalDur = getTotalDuration();
        const t = Math.min(Math.max(0, globalTimeSec), totalDur);
        const info = getSceneAtTime(t);
        if (!info) return;

        const { scene, idx, localT, dur } = info;
        const progress = Math.min(1, localT / Math.max(0.1, dur));
        const easeOut = easeOutQuart(localT / 0.52);
        const subEase = easeOutCubic((localT - 0.14) / 0.45);
        const isLightTheme = (_rsTheme === 'minimal_white' && scene.type !== 'legal');

        // Reset canvas state cleanly each frame
        ctx.textBaseline = 'alphabetic';
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

        if (scene.type === 'legal') {
            drawLegalSlide(ctx, W, H, scale, scene, easeOut);
            drawSegmentedProgressBar(ctx, W, scale, idx, progress, _rsScenes.length, false);
            const timeLabel = document.getElementById('rs-time-label');
            if (timeLabel) {
                timeLabel.textContent = `${t.toFixed(1)}초 / ${totalDur.toFixed(1)}초 (씬 ${idx + 1}/${_rsScenes.length})`;
            }
            return;
        }

        const photoObj = _rsPhotos.length > 0
            ? _rsPhotos[(scene.photoIdx >= 0 ? scene.photoIdx : idx) % _rsPhotos.length]
            : null;
        const prevScene = idx > 0 ? _rsScenes[idx - 1] : null;
        const prevPhotoObj = (prevScene && prevScene.type !== 'legal' && _rsPhotos.length > 0)
            ? _rsPhotos[(prevScene.photoIdx >= 0 ? prevScene.photoIdx : idx - 1) % _rsPhotos.length]
            : null;

        // Smooth alternating Ken Burns motion (zoom-in / subtle drift)
        const kbEase = 0.5 - 0.5 * Math.cos(Math.PI * progress);
        const kbZoom = (idx % 2 === 0) ? (1.02 + kbEase * 0.085) : (1.10 - kbEase * 0.075);
        const kbPanX = (idx % 2 === 0 ? 1 : -1) * (kbEase - 0.5) * 24 * scale;
        const kbPanY = ((idx % 3 === 1) ? -1 : 1) * (kbEase - 0.5) * 14 * scale;
        const crossAlpha = (idx > 0 && localT < 0.28) ? (1 - easeOutCubic(localT / 0.28)) : 0;

        const badgeText = scene.badge || (_rsMode === 'realestate' ? '최가네부동산 실매물' : '핵심 포인트');
        const sceneNumLabel = `${String(idx + 1).padStart(2, '0')} / ${String(_rsScenes.length).padStart(2, '0')}`;
        const padX = 46 * scale;
        const contentW = W - padX * 2;
        const parsedChips = parseSpecChips(scene.subtext);

        // =====================================================================
        // THEME 3: GALLERY WHITE ARCHITECTURAL MAGAZINE FRAME
        // =====================================================================
        if (_rsTheme === 'minimal_white') {
            ctx.fillStyle = '#F8FAFC';
            ctx.fillRect(0, 0, W, H);

            // Top editorial header
            ctx.textAlign = 'left';
            setCanvasFont(ctx, 800, 17 * scale, -0.02);
            ctx.fillStyle = '#0B2545';
            ctx.fillText(_rsMode === 'realestate' ? 'CHOI REAL ESTATE' : 'CURATED PICK', 34 * scale, 68 * scale);

            ctx.textAlign = 'right';
            setCanvasFont(ctx, 600, 16 * scale, 0.04);
            ctx.fillStyle = '#64748B';
            ctx.fillText(sceneNumLabel, W - 34 * scale, 68 * scale);

            // Rounded architectural photo frame with realistic elevation shadow
            const fX = 32 * scale;
            const fY = 86 * scale;
            const fW = W - 64 * scale;
            const fH = 754 * scale;
            ctx.save();
            ctx.shadowColor = 'rgba(11, 37, 69, 0.16)';
            ctx.shadowBlur = 32 * scale;
            ctx.shadowOffsetY = 12 * scale;
            ctx.fillStyle = '#0B2545';
            drawRoundRect(ctx, fX, fY, fW, fH, 24 * scale);
            ctx.fill();
            ctx.restore();

            ctx.save();
            drawRoundRect(ctx, fX, fY, fW, fH, 24 * scale);
            ctx.clip();
            if (photoObj && photoObj.img) {
                drawCoverPhoto(ctx, photoObj.img, fX, fY, fW, fH, kbZoom, kbPanX, kbPanY);
                if (crossAlpha > 0.01 && prevPhotoObj && prevPhotoObj.img) {
                    ctx.globalAlpha = crossAlpha;
                    drawCoverPhoto(ctx, prevPhotoObj.img, fX, fY, fW, fH, 1.05, 0, 0);
                    ctx.globalAlpha = 1;
                }
            } else {
                const ng = ctx.createLinearGradient(fX, fY, fX + fW, fY + fH);
                ng.addColorStop(0, '#0B2545');
                ng.addColorStop(1, '#003891');
                ctx.fillStyle = ng;
                ctx.fillRect(fX, fY, fW, fH);
            }
            // Subtle bottom photo scrim inside frame
            const fScrim = ctx.createLinearGradient(0, fY + fH - 130 * scale, 0, fY + fH);
            fScrim.addColorStop(0, 'rgba(6, 14, 28, 0)');
            fScrim.addColorStop(1, 'rgba(6, 14, 28, 0.45)');
            ctx.fillStyle = fScrim;
            ctx.fillRect(fX, fY + fH - 130 * scale, fW, 130 * scale);
            ctx.restore();

            // Lower editorial typography block on clean white surface
            ctx.save();
            const slideY = (1 - easeOut) * 20 * scale;
            ctx.globalAlpha = easeOut;

            // Cobalt tag
            const ty = 884 * scale + slideY;
            setCanvasFont(ctx, 800, 18 * scale, -0.015);
            const tagW = Math.min(contentW, ctx.measureText(badgeText).width + 34 * scale);
            ctx.fillStyle = 'rgba(0, 56, 145, 0.09)';
            drawRoundRect(ctx, padX, ty - 25 * scale, tagW, 36 * scale, 18 * scale);
            ctx.fill();
            ctx.fillStyle = '#003891';
            ctx.textAlign = 'left';
            ctx.fillText(badgeText, padX + 17 * scale, ty - 1 * scale);

            // Deep navy Pretendard headline
            let hSize = 42 * scale;
            setCanvasFont(ctx, 800, hSize, -0.032);
            let headLines = wrapCanvasLines(ctx, scene.headline || '', contentW, 3);
            if (headLines.length >= 3) {
                hSize = 37 * scale;
                setCanvasFont(ctx, 800, hSize, -0.03);
                headLines = wrapCanvasLines(ctx, scene.headline || '', contentW, 3);
            }
            const hStep = hSize * 1.24;
            let hy = ty + 52 * scale;
            ctx.fillStyle = '#0B2545';
            headLines.forEach((line, li) => {
                const lEase = easeOutQuart((localT - li * 0.07) / 0.44);
                ctx.save();
                ctx.globalAlpha = lEase;
                ctx.fillText(line, padX, hy + (1 - lEase) * 16 * scale);
                ctx.restore();
                hy += hStep;
            });

            // Hairline divider
            const divY = hy + 6 * scale;
            ctx.fillStyle = '#E2E8F0';
            ctx.fillRect(padX, divY, contentW, 1.5 * scale);
            ctx.fillStyle = '#C89B3C';
            ctx.fillRect(padX, divY, 56 * scale * easeOut, 2.5 * scale);

            // Structured spec chips or clean subtext
            ctx.save();
            ctx.globalAlpha = subEase;
            if (parsedChips) {
                const chipFont = 20 * scale;
                const lay = measureChipsLayout(ctx, parsedChips, contentW, scale, chipFont);
                drawChipsLayout(ctx, lay, padX, divY + 20 * scale, scale, chipFont, {
                    chipBg: '#FFFFFF',
                    chipBorder: '#CBD5E1',
                    chipKey: '#003891',
                    chipVal: '#0F172A'
                });
            } else {
                setCanvasFont(ctx, 600, 22 * scale, -0.02);
                ctx.fillStyle = '#334155';
                const subLines = wrapCanvasLines(ctx, scene.subtext || '', contentW, 3);
                let sy = divY + 42 * scale;
                subLines.forEach(line => {
                    ctx.fillText(line, padX, sy);
                    sy += 33 * scale;
                });
            }
            ctx.restore();

            // Clean editorial footer
            ctx.fillStyle = '#CBD5E1';
            ctx.fillRect(padX, 1196 * scale, contentW, 1 * scale);
            ctx.textAlign = 'left';
            setCanvasFont(ctx, 600, 15.5 * scale, -0.015);
            ctx.fillStyle = '#475569';
            ctx.fillText(
                _rsMode === 'realestate' ? '최가네부동산공인중개사사무소 · 제27260-2024-00085호' : '밀어서 보기 → · 댓글로 링크 받기',
                padX, 1228 * scale
            );
            if (_rsMode === 'realestate') {
                ctx.textAlign = 'right';
                setCanvasFont(ctx, 800, 16 * scale, -0.01);
                ctx.fillStyle = '#003891';
                ctx.fillText('010-3548-4000', W - padX, 1228 * scale);
            }
            ctx.restore();

            drawSegmentedProgressBar(ctx, W, scale, idx, progress, _rsScenes.length, true);
            const timeLabel = document.getElementById('rs-time-label');
            if (timeLabel) timeLabel.textContent = `${t.toFixed(1)}초 / ${totalDur.toFixed(1)}초 (씬 ${idx + 1}/${_rsScenes.length})`;
            return;
        }

        // =====================================================================
        // FULL-BLEED CINEMA PHOTO BACKDROP (Themes: editorial / glass_card / bold_shorts)
        // =====================================================================
        if (photoObj && photoObj.img) {
            drawCoverPhoto(ctx, photoObj.img, 0, 0, W, H, kbZoom, kbPanX, kbPanY);
            if (crossAlpha > 0.01 && prevPhotoObj && prevPhotoObj.img) {
                ctx.save();
                ctx.globalAlpha = crossAlpha;
                drawCoverPhoto(ctx, prevPhotoObj.img, 0, 0, W, H, 1.06, 0, 0);
                ctx.restore();
            }
        } else {
            const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
            bg.addColorStop(0, '#0C254A');
            bg.addColorStop(0.55, '#071730');
            bg.addColorStop(1, '#040C1A');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, W, H);
        }

        // Silky multi-stop cinema vignette (keeps upper photo bright, clear & breathing)
        const topGrad = ctx.createLinearGradient(0, 0, 0, 240 * scale);
        topGrad.addColorStop(0, 'rgba(5, 11, 22, 0.62)');
        topGrad.addColorStop(0.6, 'rgba(5, 11, 22, 0.22)');
        topGrad.addColorStop(1, 'rgba(5, 11, 22, 0)');
        ctx.fillStyle = topGrad;
        ctx.fillRect(0, 0, W, 240 * scale);

        const scrimTop = _rsTheme === 'bold_shorts' ? H * 0.36 : H * 0.44;
        const botGrad = ctx.createLinearGradient(0, scrimTop, 0, H);
        botGrad.addColorStop(0, 'rgba(5, 11, 22, 0)');
        botGrad.addColorStop(0.35, _rsTheme === 'glass_card' ? 'rgba(5, 11, 22, 0.32)' : 'rgba(5, 11, 22, 0.56)');
        botGrad.addColorStop(0.72, 'rgba(5, 11, 22, 0.88)');
        botGrad.addColorStop(1, 'rgba(4, 9, 18, 0.97)');
        ctx.fillStyle = botGrad;
        ctx.fillRect(0, scrimTop, W, H - scrimTop);

        // Top Minimal Masthead Bar (Frosted glass pill left + Scene index right)
        ctx.save();
        ctx.globalAlpha = easeOut;
        const topY = 56 * scale + (1 - easeOut) * 10 * scale;

        setCanvasFont(ctx, 700, 18.5 * scale, -0.018);
        const capTextW = ctx.measureText(badgeText).width;
        const capW = Math.min(520 * scale, capTextW + 52 * scale);
        const capH = 42 * scale;

        if (_rsTheme === 'glass_card') {
            ctx.fillStyle = 'rgba(0, 56, 145, 0.88)';
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
        } else {
            ctx.fillStyle = 'rgba(8, 17, 34, 0.58)';
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        }
        ctx.lineWidth = 1.2 * scale;
        drawRoundRect(ctx, padX, topY, capW, capH, 21 * scale);
        ctx.fill();
        ctx.stroke();

        // Subtle champagne-gold status dot inside top capsule
        ctx.fillStyle = '#E8C574';
        ctx.beginPath();
        ctx.arc(padX + 20 * scale, topY + capH / 2, 4.2 * scale, 0, Math.PI * 2);
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(badgeText, padX + 34 * scale, topY + 27.5 * scale);

        // Minimalist scene counter top-right
        ctx.textAlign = 'right';
        setCanvasFont(ctx, 600, 17 * scale, 0.05);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.fillText(sceneNumLabel, W - padX, topY + 27 * scale);
        ctx.restore();

        // Pre-measure bottom headline & subtext dynamically so there is ZERO dead empty space!
        const innerPadX = _rsTheme === 'glass_card' ? 74 * scale : padX;
        const innerMaxW = W - innerPadX * 2;
        let headFontSz = (_rsTheme === 'bold_shorts' ? 50 : (_rsTheme === 'glass_card' ? 42 : 47)) * scale;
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

        const chipFontSz = 20.5 * scale;
        const chipLayout = parsedChips ? measureChipsLayout(ctx, parsedChips, innerMaxW, scale, chipFontSz) : null;
        let subLines = [];
        let subBlockH = 0;
        if (chipLayout) {
            subBlockH = chipLayout.totalH;
        } else {
            setCanvasFont(ctx, 500, 23 * scale, -0.02);
            subLines = wrapCanvasLines(ctx, scene.subtext || '', innerMaxW - 18 * scale, 3);
            subBlockH = subLines.length * (34 * scale);
        }

        const footerDivY = 1192 * scale;
        const bottomGap = _rsTheme === 'glass_card' ? 32 * scale : 36 * scale;
        const eyebrowH = 26 * scale;
        const gapEyeToHead = 16 * scale;
        const gapHeadToSub = 22 * scale;
        const totalContentH = eyebrowH + gapEyeToHead + headBlockH + (subBlockH > 0 ? gapHeadToSub + subBlockH : 0);
        const ySlide = (1 - easeOut) * 26 * scale;

        // =====================================================================
        // THEME 2: FROSTED GLASS SHEET (Auto-fitted compact dark glass card, NO yellow outline)
        // =====================================================================
        if (_rsTheme === 'glass_card') {
            const cPadY = 30 * scale;
            const cPadX = 32 * scale;
            const cardH = totalContentH + cPadY * 2;
            const cardY = footerDivY - bottomGap - cardH + ySlide;
            const cardX = padX - 8 * scale;
            const cardW = W - cardX * 2;

            ctx.save();
            ctx.globalAlpha = easeOut;
            // Deep navy frosted translucent card
            const gCard = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
            gCard.addColorStop(0, 'rgba(11, 27, 52, 0.80)');
            gCard.addColorStop(1, 'rgba(6, 16, 33, 0.90)');
            ctx.fillStyle = gCard;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
            ctx.lineWidth = 1.2 * scale;
            drawRoundRect(ctx, cardX, cardY, cardW, cardH, 24 * scale);
            ctx.fill();
            ctx.stroke();

            // Subtle top specular highlight line
            const specGrad = ctx.createLinearGradient(cardX + 30 * scale, 0, cardX + cardW - 30 * scale, 0);
            specGrad.addColorStop(0, 'rgba(255,255,255,0)');
            specGrad.addColorStop(0.5, 'rgba(255,255,255,0.32)');
            specGrad.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = specGrad;
            ctx.fillRect(cardX + 24 * scale, cardY + 1 * scale, cardW - 48 * scale, 1.5 * scale);
            ctx.restore();

            const blockTopY = cardY + cPadY;
            // Eyebrow line
            ctx.save();
            ctx.globalAlpha = easeOut;
            ctx.fillStyle = '#38BDF8';
            drawRoundRect(ctx, cardX + cPadX, blockTopY + 5 * scale, 28 * scale * easeOut, 3.5 * scale, 2 * scale);
            ctx.fill();
            setCanvasFont(ctx, 700, 16 * scale, 0.08);
            ctx.textAlign = 'left';
            ctx.fillStyle = '#93C5FD';
            ctx.fillText(_rsMode === 'realestate' ? 'PREMIUM BRIEFING' : 'KEY POINT', cardX + cPadX + 38 * scale, blockTopY + 12 * scale);

            // Headline
            setCanvasFont(ctx, headWeight, headFontSz, -0.032);
            ctx.fillStyle = '#FFFFFF';
            let hy = blockTopY + eyebrowH + gapEyeToHead + headFontSz * 0.78;
            headLines.forEach((line, li) => {
                const lEase = easeOutQuart((localT - li * 0.07) / 0.45);
                ctx.save();
                ctx.globalAlpha = lEase;
                ctx.fillText(line, cardX + cPadX, hy + (1 - lEase) * 16 * scale);
                ctx.restore();
                hy += headStep;
            });

            // Subtext / Spec chips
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
                setCanvasFont(ctx, 500, 22.5 * scale, -0.02);
                ctx.fillStyle = 'rgba(226, 236, 248, 0.92)';
                let sy = subTopY + 22 * scale;
                subLines.forEach(line => {
                    ctx.fillText(line, cardX + cPadX, sy);
                    sy += 34 * scale;
                });
            }
            ctx.restore();
        } else {
            // =====================================================================
            // THEME 1 (EDITORIAL · DEFAULT) & THEME 4 (BOLD SHORTS)
            // No heavy box — open editorial typography anchored cleanly above footer
            // =====================================================================
            const blockTopY = footerDivY - bottomGap - totalContentH + ySlide;

            // Animated Champagne-Gold Accent Line + Editorial Eyebrow
            ctx.save();
            ctx.globalAlpha = easeOut;
            const barW = 42 * scale * easeOut;
            ctx.fillStyle = '#E8C574';
            drawRoundRect(ctx, padX, blockTopY + 6 * scale, Math.max(4 * scale, barW), 3.5 * scale, 2 * scale);
            ctx.fill();

            ctx.textAlign = 'left';
            setCanvasFont(ctx, 700, 16 * scale, 0.09);
            ctx.fillStyle = '#E8C574';
            const eyeLabel = _rsMode === 'realestate'
                ? `CHOI REAL ESTATE${_rsPropNo ? ' · NO.' + _rsPropNo : ''}`
                : 'RECOMMENDED PICK';
            ctx.fillText(eyeLabel, padX + 54 * scale, blockTopY + 13 * scale);
            ctx.restore();

            // Hero Pretendard Headline with Per-Line Clipped Reveal
            let hy = blockTopY + eyebrowH + gapEyeToHead + headFontSz * 0.80;
            headLines.forEach((line, li) => {
                const lEase = easeOutQuart((localT - li * 0.075) / 0.46);
                ctx.save();
                ctx.beginPath();
                ctx.rect(padX - 14 * scale, hy - headFontSz * 1.05, contentW + 28 * scale, headStep * 1.15);
                ctx.clip();

                ctx.globalAlpha = lEase;
                setCanvasFont(ctx, headWeight, headFontSz, -0.036);
                ctx.textAlign = 'left';
                ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
                ctx.shadowBlur = 18 * scale;
                ctx.shadowOffsetY = 4 * scale;
                const drawY = hy + (1 - lEase) * headStep * 0.72;

                if (_rsTheme === 'bold_shorts') {
                    drawBoldHighlightLine(ctx, line, padX, drawY, headFontSz, scale);
                } else {
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillText(line, padX, drawY);
                }
                ctx.restore();
                hy += headStep;
            });

            // Structured Spec Pills OR Left-Accented Editorial Subtext
            const subTopY = blockTopY + eyebrowH + gapEyeToHead + headBlockH + gapHeadToSub;
            ctx.save();
            ctx.globalAlpha = subEase;
            const subShift = (1 - subEase) * 14 * scale;
            if (chipLayout) {
                drawChipsLayout(ctx, chipLayout, padX, subTopY + subShift, scale, chipFontSz, {
                    chipBg: 'rgba(255, 255, 255, 0.11)',
                    chipBorder: 'rgba(255, 255, 255, 0.22)',
                    chipKey: '#E8C574',
                    chipVal: '#FFFFFF'
                });
            } else if (subLines.length) {
                // Thin vertical champagne-gold accent bar beside editorial description
                ctx.fillStyle = 'rgba(232, 197, 116, 0.85)';
                drawRoundRect(ctx, padX, subTopY + 4 * scale + subShift, 3.5 * scale, Math.max(24 * scale, subBlockH - 8 * scale), 2 * scale);
                ctx.fill();

                setCanvasFont(ctx, 500, 23 * scale, -0.02);
                ctx.textAlign = 'left';
                ctx.fillStyle = 'rgba(235, 242, 252, 0.94)';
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

        // Ultra-Clean Minimalist Legal Footer Line
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(padX, footerDivY, contentW, 1 * scale);

        ctx.textAlign = 'left';
        setCanvasFont(ctx, 500, 15.5 * scale, -0.015);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        const wmLeft = _rsMode === 'realestate'
            ? '최가네부동산공인중개사사무소 · 제27260-2024-00085호'
            : '밀어서 보기 → · 댓글로 키워드 남기고 링크 받기';
        ctx.fillText(wmLeft, padX, 1226 * scale);

        if (_rsMode === 'realestate') {
            ctx.textAlign = 'right';
            setCanvasFont(ctx, 700, 16 * scale, -0.01);
            ctx.fillStyle = '#E8C574';
            ctx.fillText('010-3548-4000', W - padX, 1226 * scale);
        }
        ctx.restore();

        // Top Instagram-native Segmented Story Progress Bar
        drawSegmentedProgressBar(ctx, W, scale, idx, progress, _rsScenes.length, false);

        const timeLabel = document.getElementById('rs-time-label');
        if (timeLabel) {
            timeLabel.textContent = `${t.toFixed(1)}초 / ${totalDur.toFixed(1)}초 (씬 ${idx + 1}/${_rsScenes.length})`;
        }
    }

    function stopRsPlayback() {
        _rsPlaying = false;
        if (_rsRafId) { cancelAnimationFrame(_rsRafId); _rsRafId = null; }
        const btn = document.getElementById('rs-play-btn');
        if (btn) btn.textContent = '▶ 미리보기 재생';
        try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_) {}
    }

    window.rsTogglePreviewPlay = function () {
        if (_rsRecording) return;
        if (_rsPlaying) {
            stopRsPlayback();
            return;
        }
        _rsPlaying = true;
        _rsPlayStartTs = performance.now();
        const btn = document.getElementById('rs-play-btn');
        if (btn) btn.textContent = '⏹ 재생 정지';

        const audioEl = document.getElementById('rs-voice-preview-audio');
        if (audioEl && _rsAudioUrl) {
            audioEl.currentTime = 0;
            audioEl.play().catch(() => {});
        }

        const totalDur = getTotalDuration();
        const step = (now) => {
            if (!_rsPlaying) return;
            const elapsed = (now - _rsPlayStartTs) / 1000;
            if (elapsed >= totalDur) {
                renderPreviewFrame(totalDur);
                stopRsPlayback();
                if (audioEl && _rsAudioUrl) audioEl.pause();
                return;
            }
            renderPreviewFrame(elapsed);
            _rsRafId = requestAnimationFrame(step);
        };
        _rsRafId = requestAnimationFrame(step);
    };

    // =========================================================================
    // 1-CLICK VIDEO EXPORT (Canvas MediaRecorder + VoiceStudio Audio Mix!)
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

        stopRsPlayback();
        _rsRecording = true;
        const recBtn = document.getElementById('rs-record-btn');
        const origBtnHtml = recBtn ? recBtn.innerHTML : '';
        if (recBtn) {
            recBtn.disabled = true;
            recBtn.innerHTML = '<span>🔴 9:16 영상 렌더링 중...</span>';
        }

        let audioCtx = null;
        let audioSourceNode = null;
        try {
            await ensurePretendardCanvasFonts();
            renderPreviewFrame(0);
            const canvasStream = canvas.captureStream(30);
            const tracks = [...canvasStream.getVideoTracks()];

            // Mix VoiceStudio uploaded audio if provided!
            if (_rsAudioFile) {
                try {
                    const AudioCtx = window.AudioContext || window.webkitAudioContext;
                    audioCtx = new AudioCtx();
                    const arrayBuf = await _rsAudioFile.arrayBuffer();
                    const decoded = await audioCtx.decodeAudioData(arrayBuf.slice(0));
                    const dest = audioCtx.createMediaStreamDestination();
                    audioSourceNode = audioCtx.createBufferSource();
                    audioSourceNode.buffer = decoded;
                    audioSourceNode.connect(dest);
                    audioSourceNode.connect(audioCtx.destination);
                    dest.stream.getAudioTracks().forEach(tr => tracks.push(tr));
                } catch (audioErr) {
                    console.warn('[reels-studio] audio mix fallback:', audioErr);
                    rsToast('💡 오디오 트랙 디코딩을 건너뛰고 무음 영상으로 렌더링합니다.');
                }
            }

            const combinedStream = new MediaStream(tracks);
            const mimeCandidates = [
                'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
                'video/mp4',
                'video/webm;codecs=vp9,opus',
                'video/webm;codecs=vp8,opus',
                'video/webm'
            ];
            const chosenMime = mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || '';
            const recorder = new MediaRecorder(combinedStream, chosenMime ? { mimeType: chosenMime, videoBitsPerSecond: 4500000 } : undefined);
            const chunks = [];
            recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };

            const donePromise = new Promise(resolve => {
                recorder.onstop = () => resolve();
            });

            const totalDur = getTotalDuration();
            recorder.start(200);
            if (audioSourceNode) audioSourceNode.start(0);

            const startTs = performance.now();
            await new Promise((resolve) => {
                const tick = (now) => {
                    const elapsed = (now - startTs) / 1000;
                    const pct = Math.min(100, Math.round((elapsed / totalDur) * 100));
                    if (recBtn) recBtn.innerHTML = `<span>🔴 렌더링 중 ${pct}% (${elapsed.toFixed(1)}s / ${totalDur.toFixed(1)}s)</span>`;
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

            try { if (audioSourceNode) audioSourceNode.stop(); } catch (_) {}
            recorder.stop();
            await donePromise;

            const isMp4 = chosenMime.includes('mp4');
            const ext = isMp4 ? 'mp4' : 'webm';
            const blob = new Blob(chunks, { type: chosenMime || 'video/webm' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const tag = _rsMode === 'realestate' ? `매물${_rsPropNo || '릴스'}` : '공구릴스';
            a.href = url;
            a.download = `최가네_9x16_${tag}_${new Date().toISOString().slice(0, 10)}.${ext}`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 15000);
            rsToast(`🎬 9:16 릴스 영상(.${ext}) 렌더링 및 다운로드가 완료되었습니다!${_rsAudioFile ? ' (VoiceStudio 나레이션 합성됨)' : ''}`);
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
    // VOICESTUDIO SCRIPT / SRT / TTS PREVIEW / AUDIO UPLOAD
    // =========================================================================
    function getFullNarrationScript() {
        return _rsScenes.map(s => String(s.script || '').trim()).filter(Boolean).join('\n\n');
    }

    function fmtSrtTime(sec) {
        const ms = Math.round(sec * 1000);
        const h = Math.floor(ms / 3600000);
        const m = Math.floor((ms % 3600000) / 60000);
        const s = Math.floor((ms % 60000) / 1000);
        const rem = ms % 1000;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(rem).padStart(3, '0')}`;
    }

    window.rsCopyVoiceStudioScript = function () {
        const txt = getFullNarrationScript();
        rsCopy(txt, '🎙️ VoiceStudio에 바로 붙여넣을 전체 나레이션 대본이 복사되었습니다!');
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

    window.rsPreviewBrowserTts = function () {
        if (!('speechSynthesis' in window)) {
            return rsToast('이 브라우저는 음성 미리듣기를 지원하지 않습니다.');
        }
        window.speechSynthesis.cancel();
        const txt = getFullNarrationScript();
        if (!txt) return rsToast('읽어줄 나레이션 대본이 없습니다.');
        const rate = parseFloat((document.getElementById('rs-tts-rate') || {}).value || '1.05') || 1.05;
        const utter = new SpeechSynthesisUtterance(txt);
        utter.lang = 'ko-KR';
        utter.rate = rate;
        window.speechSynthesis.speak(utter);
        rsToast('🔊 브라우저 무료 한국어 음성으로 호흡을 미리 듣는 중입니다...');
    };

    window.rsStopBrowserTts = function () {
        try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_) {}
    };

    window.rsHandleAudioUpload = function (inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        if (_rsAudioUrl) URL.revokeObjectURL(_rsAudioUrl);
        _rsAudioFile = file;
        _rsAudioName = file.name;
        _rsAudioUrl = URL.createObjectURL(file);

        const audioEl = document.getElementById('rs-voice-preview-audio');
        const infoEl = document.getElementById('rs-audio-status');
        if (audioEl) {
            audioEl.src = _rsAudioUrl;
            audioEl.classList.remove('hidden');
            audioEl.onloadedmetadata = () => {
                _rsAudioDuration = audioEl.duration || 0;
                if (infoEl) {
                    infoEl.className = 'text-xs font-extrabold text-emerald-700';
                    infoEl.textContent = `✅ VoiceStudio 오디오 로드됨: ${_rsAudioName} (${_rsAudioDuration.toFixed(1)}초) — 영상 렌더링 시 자동 합성됩니다!`;
                }
            };
        }
        rsToast(`🎙️ "${file.name}" 나레이션 파일이 연결되었습니다!`);
    };

    window.rsSyncDurationToAudio = function () {
        if (!_rsAudioDuration || _rsAudioDuration < 2 || _rsScenes.length === 0) {
            return rsToast('먼저 VoiceStudio 오디오 파일(.mp3/.wav/.m4a)을 업로드해 주세요.');
        }
        const weights = _rsScenes.map(sc => Math.max(10, String(sc.script || sc.headline || '').length));
        const sumW = weights.reduce((a, b) => a + b, 0);
        _rsScenes.forEach((sc, i) => {
            sc.duration = Math.max(2.0, Math.round(((_rsAudioDuration * weights[i]) / sumW) * 10) / 10);
        });
        renderRsScenesList();
        renderPreviewFrame(0.5);
        rsToast(`⏱️ 오디오 길이(${_rsAudioDuration.toFixed(1)}초)에 맞춰 ${_rsScenes.length}개 씬 시간을 자동 배분했습니다!`);
    };

    window.rsClearUploadedAudio = function () {
        if (_rsAudioUrl) URL.revokeObjectURL(_rsAudioUrl);
        _rsAudioFile = null;
        _rsAudioUrl = '';
        _rsAudioDuration = 0;
        _rsAudioName = '';
        const audioEl = document.getElementById('rs-voice-preview-audio');
        if (audioEl) { audioEl.src = ''; audioEl.classList.add('hidden'); }
        const infoEl = document.getElementById('rs-audio-status');
        if (infoEl) infoEl.textContent = '';
        const inp = document.getElementById('rs-audio-file-input');
        if (inp) inp.value = '';
        rsToast('업로드된 나레이션 오디오를 해제했습니다.');
    };

    window.rsCopyHyperFramesSpec = function () {
        const spec = {
            format: '9:16',
            fps: 30,
            resolution: _rsQuality === 'fhd' ? '1080x1920' : '720x1280',
            theme: _rsTheme,
            brand: _rsMode === 'realestate' ? '최가네부동산공인중개사사무소 (제27260-2024-00085호)' : '이커머스·SNS 공구',
            font: 'Pretendard',
            palette: { navy: '#0B2545', primary: '#003891', champagneGold: '#E8C574' },
            scenes: _rsScenes
        };
        rsCopy(JSON.stringify(spec, null, 2), '🎬 HyperFrames CLI용 씬 설계 JSON이 복사되었습니다!');
    };

    // =========================================================================
    // UI MOUNTING & SCENE EDITOR
    // =========================================================================
    async function mountReelsStudioTool(containerId) {
        const root = document.getElementById(containerId);
        if (!root) return;
        await ensureRsPostsLoaded();

        const themeButtonsHtml = RS_THEMES.map(th => {
            const active = th.id === _rsTheme;
            return `<button type="button" id="rs-theme-${th.id}" onclick="window.rsSetTheme('${th.id}')" title="${rsEsc(th.desc)}" class="px-2.5 py-2 rounded-xl border text-left transition cursor-pointer min-w-0 ${active ? 'border-[#003891] bg-[#0B2545] text-white shadow-xs' : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'}">
                <div class="text-[11px] font-black truncate">${rsEsc(th.label)}</div>
            </button>`;
        }).join('');

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-5 overflow-x-hidden">
                <!-- Header -->
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-1.5 mb-1">
                            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-black">
                                <span>🎬 HyperFrames 모션 엔진 + 🎙️ VoiceStudio 나레이션 합성</span>
                                <span>·</span>
                                <span>API 비용 0원</span>
                            </span>
                            <span id="rs-font-status" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-bold">Pretendard 로딩 중...</span>
                        </div>
                        <h3 class="font-black text-base sm:text-lg text-[#0B2545] dark:text-white">
                            매물 · 공구 9:16 릴스/쇼츠 자동 영상 생성기 &amp; VoiceStudio 스튜디오
                        </h3>
                        <p class="text-xs text-slate-500 mt-0.5">
                            매물 사진이나 공구 사진에 Pretendard 매거진 자막·4종 럭셔리 테마·부드러운 켄번즈 모션·표시광고법 필수 씬·VoiceStudio 나레이션을 입혀 9:16 영상을 1클릭으로 생성합니다.
                        </p>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                        <select id="rs-quality-select" onchange="window.rsSetQuality(this.value)" class="rounded-xl border-slate-300 bg-slate-50 text-xs font-extrabold py-2 px-3">
                            <option value="hd" selected>720×1280 (빠른 HD)</option>
                            <option value="fhd">1080×1920 (고화질 FHD)</option>
                        </select>
                        <button type="button" onclick="window.rsCopyHyperFramesSpec()" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer">📋 HyperFrames JSON</button>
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
                    <!-- Left: Source & Scene Editor & VoiceStudio (7 cols) -->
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
                                <span class="text-xs font-black text-[#0B2545]">🖼️ 사용 사진 (<span id="rs-photo-count">0</span>장 · 직접 추가 가능)</span>
                                <label class="px-3 py-1.5 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer">
                                    + 사진 올리기
                                    <input type="file" accept="image/*" multiple onchange="window.rsUploadPhotos(this)" class="hidden" />
                                </label>
                            </div>
                            <div id="rs-photo-strip" class="flex gap-2 overflow-x-auto pb-1"></div>
                        </div>

                        <!-- Compliance Status -->
                        <div id="rs-compliance-box"></div>

                        <!-- Scene Timeline Editor -->
                        <div class="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <span class="text-xs font-black text-[#0B2545]">🎞️ 씬별 자막 · 시간 · 나레이션 대본 편집</span>
                                <button type="button" onclick="window.rsAddScene()" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-extrabold cursor-pointer">+ 씬 추가</button>
                            </div>
                            <div id="rs-scenes-list" class="space-y-2.5 max-h-[420px] overflow-y-auto pr-1"></div>
                        </div>

                        <!-- VoiceStudio Integration Card -->
                        <div class="bg-gradient-to-br from-slate-900 to-[#0B2545] text-white p-4 rounded-2xl border border-slate-700 space-y-3">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div class="min-w-0">
                                    <div class="text-[11px] font-black text-amber-300">🎙️ VoiceStudio (오픈소스 로컬 AI 음성 클로닝) 연동</div>
                                    <div class="text-sm font-black">대표님 목소리 나레이션 대본 내보내기 &amp; 음성 파일 합성</div>
                                </div>
                                <a href="https://voicestudio.sh/" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-amber-300 text-[11px] font-extrabold">VoiceStudio 다운로드 ↗</a>
                            </div>

                            <div class="flex flex-wrap gap-1.5">
                                <button type="button" onclick="window.rsCopyVoiceStudioScript()" class="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer">📋 VoiceStudio 대본 복사</button>
                                <button type="button" onclick="window.rsDownloadSrtSubtitles()" class="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs cursor-pointer">📝 .SRT 자막 저장</button>
                                <button type="button" onclick="window.rsPreviewBrowserTts()" class="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs cursor-pointer">🔊 무료 TTS 미리듣기</button>
                                <button type="button" onclick="window.rsStopBrowserTts()" class="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 font-bold text-xs cursor-pointer">⏹ 정지</button>
                                <select id="rs-tts-rate" class="rounded-xl bg-slate-800 border border-slate-600 text-white text-xs font-bold px-2 py-1.5">
                                    <option value="0.95">0.95x</option>
                                    <option value="1.05" selected>1.05x (권장)</option>
                                    <option value="1.15">1.15x</option>
                                    <option value="1.25">1.25x</option>
                                </select>
                            </div>

                            <div class="bg-white/10 rounded-xl p-3 space-y-2">
                                <div class="flex flex-wrap items-center justify-between gap-2">
                                    <label class="text-xs font-extrabold text-blue-100">🎧 VoiceStudio에서 뽑은 나레이션 파일(.mp3 / .wav / .m4a) 올리기</label>
                                    <div class="flex flex-wrap gap-1.5">
                                        <button type="button" onclick="window.rsSyncDurationToAudio()" class="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black cursor-pointer">⏱️ 오디오 길이에 씬 자동맞춤</button>
                                        <button type="button" onclick="window.rsClearUploadedAudio()" class="px-2 py-1 rounded-lg bg-white/10 hover:bg-rose-500/40 text-white text-[11px] font-bold cursor-pointer">해제</button>
                                    </div>
                                </div>
                                <input type="file" id="rs-audio-file-input" accept="audio/*,.mp3,.wav,.m4a,.ogg" onchange="window.rsHandleAudioUpload(this)" class="block w-full text-xs text-slate-200 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-black file:bg-white file:text-[#0B2545] hover:file:bg-blue-50 cursor-pointer" />
                                <div id="rs-audio-status" class="text-xs font-bold text-amber-200 empty:hidden"></div>
                                <audio id="rs-voice-preview-audio" controls class="hidden w-full h-9"></audio>
                            </div>

                            <details class="text-[11px] text-slate-300 bg-black/25 rounded-xl p-2.5">
                                <summary class="cursor-pointer font-extrabold text-amber-300 select-none">💡 내 PC에서 VoiceStudio 무료로 대표님 목소리 클로닝하는 3단계</summary>
                                <ol class="list-decimal pl-4 mt-2 space-y-1 leading-relaxed">
                                    <li><strong>설치 (0원)</strong>: <a href="https://voicestudio.sh/" target="_blank" rel="noopener noreferrer" class="underline text-blue-300">voicestudio.sh</a> (GitHub: <code>debpalash/voicestudio</code>)에서 Windows/Mac 앱 무료 설치</li>
                                    <li><strong>목소리 등록 (최초 1회)</strong>: 조용한 곳에서 대표님 목소리 15~30초 녹음 파일 업로드 → 나만의 클론 보이스 저장</li>
                                    <li><strong>영상 합성</strong>: 위 <b>[📋 VoiceStudio 대본 복사]</b> → VoiceStudio에서 MP3 생성 → 위 파일 선택에 올린 뒤 <b>[🔴 9:16 영상 생성·다운로드]</b> 클릭!</li>
                                </ol>
                            </details>
                        </div>
                    </div>

                    <!-- Right: 9:16 Live Preview, Theme Switcher & Render Controls (5 cols) -->
                    <div class="lg:col-span-5 flex flex-col items-center space-y-3 lg:sticky lg:top-20 min-w-0">
                        <!-- 4-Theme Luxury Reels Style Switcher -->
                        <div class="w-full max-w-[360px] space-y-1.5">
                            <div class="flex items-center justify-between px-0.5">
                                <span class="text-[11px] font-black text-[#0B2545] dark:text-slate-200">🎨 릴스 디자인 테마 (Pretendard 전용)</span>
                                <span id="rs-theme-desc" class="text-[10.5px] font-semibold text-slate-500 truncate">시네마 그라데이션 · 샴페인 골드</span>
                            </div>
                            <div class="grid grid-cols-2 gap-1.5">
                                ${themeButtonsHtml}
                            </div>
                        </div>

                        <div class="w-full max-w-[330px] bg-slate-950 rounded-[28px] p-2.5 shadow-2xl border-4 border-slate-800">
                            <canvas id="rs-canvas" width="720" height="1280" class="w-full aspect-[9/16] rounded-[20px] bg-[#0B2545] block"></canvas>
                        </div>
                        <div id="rs-time-label" class="text-xs font-black text-slate-600">0.0초 / 0.0초</div>
                        <div class="w-full max-w-[360px] grid grid-cols-2 gap-2">
                            <button type="button" id="rs-play-btn" onclick="window.rsTogglePreviewPlay()" class="py-3 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs sm:text-sm cursor-pointer shadow-xs">▶ 미리보기 재생</button>
                            <button type="button" id="rs-record-btn" onclick="window.rsRecordAndDownloadVideo()" class="py-3 px-3 rounded-xl bg-gradient-to-r from-[#003891] to-[#0B2545] hover:from-[#004dc1] hover:to-[#071933] text-white font-black text-xs sm:text-sm cursor-pointer shadow-md">🔴 9:16 영상 생성</button>
                        </div>
                        <p class="text-[11px] text-slate-500 text-center max-w-[340px] leading-relaxed">
                            브라우저 내에서 30fps로 실시간 녹화해 <strong>.mp4 / .webm</strong> 파일로 즉시 내려받습니다. (서버·AI 비용 0원)
                        </p>
                    </div>
                </div>
            </div>
        `;

        _rsMounted = true;
        populateRsPostDropdown();

        if (_rsPendingOsmuPayload) {
            const p = _rsPendingOsmuPayload;
            _rsPendingOsmuPayload = null;
            applyOsmuPayloadToReels(p);
            return;
        }
        if (_rsMode === 'realestate' && _rsAllPosts.length > 0) {
            _rsSelectedPost = _rsSelectedPost || _rsAllPosts[0];
            const sel = document.getElementById('rs-post-select');
            if (sel) sel.value = String(_rsSelectedPost.id);
            buildScenesFromListing(_rsSelectedPost);
        } else {
            buildCommerceDefaultScenes();
        }
        ensurePretendardCanvasFonts().then(() => renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8));
    }
    window.mountReelsStudioTool = mountReelsStudioTool;

    window.rsSetTheme = function (themeId) {
        const found = RS_THEMES.find(th => th.id === themeId);
        if (!found) return;
        _rsTheme = found.id;
        RS_THEMES.forEach(th => {
            const btn = document.getElementById(`rs-theme-${th.id}`);
            if (!btn) return;
            const active = th.id === _rsTheme;
            btn.className = `px-2.5 py-2 rounded-xl border text-left transition cursor-pointer min-w-0 ${active ? 'border-[#003891] bg-[#0B2545] text-white shadow-xs' : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'}`;
        });
        const descEl = document.getElementById('rs-theme-desc');
        if (descEl) descEl.textContent = found.desc;
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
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
        sel.innerHTML = filtered.slice(0, 200).map(m => {
            const lbl = `#${m.propNo} | ${(m.address || '').replace(/^대구광역시\s*/, '')} | ${m.title.slice(0, 32)}`;
            return `<option value="${rsEsc(m.id)}">${rsEsc(lbl)}</option>`;
        }).join('');
    }
    window.rsFilterPosts = populateRsPostDropdown;

    window.rsSelectPost = function (postId) {
        const found = _rsAllPosts.find(m => String(m.id) === String(postId));
        if (!found) return;
        _rsSelectedPost = found;
        const sel = document.getElementById('rs-post-select');
        if (sel && sel.value !== String(found.id)) sel.value = String(found.id);
        buildScenesFromListing(found);
        rsToast(`🏢 매물번호 #${found.propNo} 사진·법정정보로 9:16 릴스를 구성했습니다!`);
    };

    window.rsSetMode = function (mode) {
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
        _rsQuality = q === 'fhd' ? 'fhd' : 'hd';
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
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
                if (img) _rsPhotos.unshift({ url: dataUrl, img, loaded: true });
            }
        }
        _rsPhotos = _rsPhotos.slice(0, 10);
        renderRsPhotoStrip();
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
        inputEl.value = '';
        rsToast(`🖼️ 사진 ${files.length}장이 릴스 슬라이드에 추가되었습니다!`);
    };

    function renderRsPhotoStrip() {
        const cntEl = document.getElementById('rs-photo-count');
        const strip = document.getElementById('rs-photo-strip');
        if (cntEl) cntEl.textContent = String(_rsPhotos.length);
        if (!strip) return;
        if (_rsPhotos.length === 0) {
            strip.innerHTML = `<div class="text-xs text-slate-400 py-2">등록된 사진이 없습니다. 상단 [+ 사진 올리기]를 누르거나 사진을 포함한 매물을 선택해 주세요.</div>`;
            return;
        }
        strip.innerHTML = _rsPhotos.map((p, idx) => `
            <button type="button" onclick="window.rsAssignPhotoToActiveScene(${idx})" class="relative w-14 h-20 rounded-lg overflow-hidden border-2 border-slate-300 hover:border-[#003891] shrink-0 cursor-pointer" title="현재 선택된 씬에 이 사진 적용">
                <img src="${rsEsc(p.url)}" alt="" class="w-full h-full object-cover" />
                <span class="absolute bottom-0.5 right-0.5 bg-black/70 text-white text-[10px] font-black px-1 rounded">${idx + 1}</span>
            </button>
        `).join('');
    }

    window.rsAssignPhotoToActiveScene = function (photoIdx) {
        if (!_rsScenes[_rsActiveSceneIdx]) return;
        _rsScenes[_rsActiveSceneIdx].photoIdx = photoIdx;
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
        rsToast(`씬 #${_rsActiveSceneIdx + 1}의 배경 사진을 ${photoIdx + 1}번 사진으로 변경했습니다.`);
    };

    function renderRsScenesList() {
        const box = document.getElementById('rs-scenes-list');
        if (!box) return;
        box.innerHTML = _rsScenes.map((sc, idx) => `
            <div onclick="window.rsSelectScene(${idx})" class="bg-white rounded-xl border-2 ${idx === _rsActiveSceneIdx ? 'border-[#003891] shadow-xs' : 'border-slate-200'} p-3 space-y-2 cursor-pointer transition">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-black ${sc.type === 'legal' ? 'text-emerald-700' : 'text-[#0B2545]'}">
                        ${sc.type === 'legal' ? '⚖️ 법정 필수 씬 #' + (idx + 1) : '🎞️ 씬 #' + (idx + 1)}
                    </span>
                    <div class="flex items-center gap-1.5">
                        <label class="text-[11px] font-bold text-slate-500">길이(초)</label>
                        <input type="number" step="0.5" min="1.5" max="15" value="${sc.duration}" onclick="event.stopPropagation()" oninput="window.rsEditScene(${idx}, 'duration', parseFloat(this.value)||3.5)" class="w-16 rounded-lg border-slate-300 text-xs font-bold p-1 text-center" />
                        ${_rsScenes.length > 2 && sc.type !== 'legal' ? `<button type="button" onclick="event.stopPropagation(); window.rsRemoveScene(${idx})" class="px-2 py-1 rounded bg-rose-50 text-rose-600 text-[11px] font-bold cursor-pointer">삭제</button>` : ''}
                    </div>
                </div>
                <input type="text" value="${rsEsc(sc.badge)}" onclick="event.stopPropagation()" oninput="window.rsEditScene(${idx}, 'badge', this.value)" placeholder="상단 배지" class="w-full rounded-lg border-slate-200 bg-slate-50 focus:bg-white text-xs font-bold p-1.5" />
                <textarea rows="2" onclick="event.stopPropagation()" oninput="window.rsEditScene(${idx}, 'headline', this.value)" placeholder="큰 메인 자막 (줄바꿈 Enter 가능)" class="w-full rounded-lg border-slate-200 bg-slate-50 focus:bg-white text-xs font-extrabold p-1.5 leading-snug">${rsEsc(sc.headline)}</textarea>
                <textarea rows="${sc.type === 'legal' ? 3 : 2}" onclick="event.stopPropagation()" oninput="window.rsEditScene(${idx}, 'subtext', this.value)" placeholder="보조 자막 (/ 또는 · 로 구분하면 세련된 스펙 칩으로 자동 표시됩니다)" class="w-full rounded-lg border-slate-200 bg-slate-50 focus:bg-white text-xs p-1.5">${rsEsc(sc.subtext)}</textarea>
                <input type="text" value="${rsEsc(sc.script)}" onclick="event.stopPropagation()" oninput="window.rsEditScene(${idx}, 'script', this.value)" placeholder="🎙️ VoiceStudio 나레이션 대사" class="w-full rounded-lg border-indigo-200 bg-indigo-50/40 focus:bg-white text-xs p-1.5" />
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
        _rsActiveSceneIdx = idx;
        updateRsCompliancePanel();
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
            headline: '핵심 장점을 입력하세요',
            subtext: '보조 설명 문구',
            script: '추가 나레이션 대사를 입력해 주세요.'
        });
        _rsActiveSceneIdx = insertAt;
        renderRsScenesList();
        renderPreviewFrame(getSceneStartTime(insertAt) + 0.8);
    };

    window.rsRemoveScene = function (idx) {
        if (_rsScenes.length <= 2) return;
        _rsScenes.splice(idx, 1);
        _rsActiveSceneIdx = Math.max(0, Math.min(_rsActiveSceneIdx, _rsScenes.length - 1));
        renderRsScenesList();
        updateRsCompliancePanel();
        renderPreviewFrame(getSceneStartTime(_rsActiveSceneIdx) + 0.8);
    };

    // Direct handoff from OSMU Studio Reels tab -> Reels Video Studio!
    function applyOsmuPayloadToReels(payload) {
        const isRe = payload.mode === 'realestate';
        _rsMode = isRe ? 'realestate' : 'commerce';
        ['realestate', 'commerce'].forEach(m => {
            const btn = document.getElementById(`rs-mode-${m}`);
            if (btn) btn.className = (m === _rsMode)
                ? 'p-3 rounded-xl border-2 border-[#0B2545] bg-[#0B2545] text-white text-left cursor-pointer transition shadow-xs min-w-0'
                : 'p-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left cursor-pointer transition min-w-0';
        });
        const rePicker = document.getElementById('rs-re-picker');
        if (rePicker) rePicker.classList.toggle('hidden', !isRe);

        const rawScenes = Array.isArray(payload.scenes) ? payload.scenes : [];
        const built = rawScenes.map((sc, i) => ({
            id: 'osmu_sc_' + i,
            type: 'photo',
            photoIdx: i,
            duration: i === 0 ? 3.5 : 4.0,
            badge: sc.time ? `${sc.time} · ${payload.title ? payload.title.slice(0, 18) : '핵심 컷'}` : `씬 #${i + 1}`,
            headline: String(sc.caption || payload.hook || '').replace(/\n/g, ' ').slice(0, 38),
            subtext: String(sc.visual || '').slice(0, 56),
            script: String(sc.script || '').trim()
        }));

        if (isRe) {
            const matched = payload.postId ? _rsAllPosts.find(m => String(m.id) === String(payload.postId)) : null;
            _rsPropNo = payload.propNo || (matched && matched.propNo) || '';
            const det = matched ? extractPostDetails(matched) : { photos: [], statLines: [] };
            const statBody = det.statLines.length > 0
                ? buildCompleteStatutoryLines(det.statLines, []).join('\n')
                : `매물번호 ${_rsPropNo || '-'} 상세 정보는 choi114.com에서 확인 가능합니다.`;
            built.push({
                id: 'sc_legal',
                type: 'legal',
                photoIdx: -1,
                duration: 4.2,
                badge: `매물번호 ${_rsPropNo || '-'} 상세 정보`,
                headline: '최가네부동산공인중개사사무소',
                subtext: statBody,
                script: '최가네부동산공인중개사사무소 대표소장 최이명, 상담 문의 010-3548-4000입니다.'
            });
            _rsScenes = built;
            _rsActiveSceneIdx = 0;
            renderRsScenesList();
            updateRsCompliancePanel();
            loadPhotosPool(det.photos);
        } else {
            _rsScenes = built.length > 0 ? built : _rsScenes;
            _rsActiveSceneIdx = 0;
            renderRsScenesList();
            updateRsCompliancePanel();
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
})();
