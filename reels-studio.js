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
    let _rsPlaying = false;
    let _rsRecording = false;
    let _rsRafId = null;
    let _rsPlayStartTs = 0;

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

    function buildScenesFromListing(meta) {
        const { photos, statLines, featLines } = extractPostDetails(meta);
        const propNo = meta.propNo || String(meta.id || '').slice(-4);
        _rsPropNo = propNo;
        _rsStatutoryLines = statLines;

        const addr = meta.address || '대구·경산 핵심 상권';
        const locM = addr.match(/([가-힣]+구|[가-힣]+군|[가-힣]+시)\s*([가-힣0-9]+동|[가-힣]+읍|[가-힣]+면)?/);
        const shortLoc = locM ? [locM[1], locM[2]].filter(Boolean).join(' ') : addr;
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
                badge: `대구 실매물 · 매물번호 ${propNo}`,
                headline: `${shortLoc} ${areaBadge}`,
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
        const enterEase = Math.min(1, localT / 0.45);
        const easeOut = 1 - Math.pow(1 - enterEase, 3);

        // Background
        const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
        bgGrad.addColorStop(0, '#0B2545');
        bgGrad.addColorStop(1, '#061529');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        if (scene.type === 'legal') {
            // Mandatory Statutory Info Card (공인중개사법 표시광고 의무 슬라이드)
            ctx.fillStyle = '#003891';
            ctx.fillRect(0, 0, W, Math.round(14 * scale));

            // Top pill
            ctx.fillStyle = '#F59E0B';
            drawRoundRect(ctx, 48 * scale, 78 * scale, 624 * scale, 56 * scale, 28 * scale);
            ctx.fill();
            ctx.fillStyle = '#0B2545';
            ctx.font = `900 ${Math.round(24 * scale)}px "Pretendard", "Malgun Gothic", sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(scene.badge || `매물번호 ${_rsPropNo || '-'} 상세 정보`, W / 2, 114 * scale);

            // Legal spec card
            ctx.fillStyle = 'rgba(255,255,255,0.96)';
            drawRoundRect(ctx, 40 * scale, 160 * scale, 640 * scale, 760 * scale, 24 * scale);
            ctx.fill();

            ctx.textAlign = 'left';
            ctx.fillStyle = '#0B2545';
            ctx.font = `800 ${Math.round(22 * scale)}px "Pretendard", "Malgun Gothic", sans-serif`;
            ctx.fillText('중개대상물 표시·광고 필수 기재사항', 68 * scale, 212 * scale);

            ctx.fillStyle = '#E2E8F0';
            ctx.fillRect(68 * scale, 228 * scale, 584 * scale, 2 * scale);

            ctx.fillStyle = '#1E293B';
            ctx.font = `600 ${Math.round(18.5 * scale)}px "Pretendard", "Malgun Gothic", sans-serif`;
            let statLines = wrapCanvasLines(ctx, scene.subtext || '', 584 * scale, 24);
            const dense = statLines.length > 17;
            if (dense) {
                ctx.font = `600 ${Math.round(16.5 * scale)}px "Pretendard", "Malgun Gothic", sans-serif`;
                statLines = wrapCanvasLines(ctx, scene.subtext || '', 588 * scale, 25);
            }
            const lineStep = (dense ? 26.5 : 32.5) * scale;
            let sy = 260 * scale;
            statLines.forEach(line => {
                if (sy <= 905 * scale) ctx.fillText(line, 66 * scale, sy);
                sy += lineStep;
            });

            // Office Statutory 5 Elements Box
            ctx.fillStyle = '#003891';
            drawRoundRect(ctx, 40 * scale, 950 * scale, 640 * scale, 255 * scale, 24 * scale);
            ctx.fill();

            ctx.fillStyle = '#FCD34D';
            ctx.font = `900 ${Math.round(22 * scale)}px "Pretendard", "Malgun Gothic", sans-serif`;
            ctx.fillText('최가네부동산공인중개사사무소', 68 * scale, 998 * scale);

            ctx.fillStyle = '#FFFFFF';
            ctx.font = `700 ${Math.round(18.5 * scale)}px "Pretendard", "Malgun Gothic", sans-serif`;
            const officeRows = [
                '대표 개업공인중개사 : 최이명',
                '소재지 : 대구광역시 수성구 수성동1가 72-3번지',
                '개설등록번호 : 제27260-2024-00085호 (매수대리 12-25-21)',
                '상담문의 : 010-3548-4000 / 053-746-7114',
                '홈페이지 : choi114.com  |  블로그 : 최가네부동산로그'
            ];
            let oy = 1038 * scale;
            officeRows.forEach(row => {
                ctx.fillText(row, 68 * scale, oy);
                oy += 31 * scale;
            });
        } else {
            // Photo + Ken Burns Smooth Zoom/Pan Motion
            const photoObj = _rsPhotos.length > 0
                ? _rsPhotos[(scene.photoIdx >= 0 ? scene.photoIdx : idx) % _rsPhotos.length]
                : null;

            if (photoObj && photoObj.img) {
                const img = photoObj.img;
                const zoom = 1.03 + progress * 0.09; // gentle Ken Burns zoom-in
                const panX = (idx % 2 === 0 ? 1 : -1) * (progress - 0.5) * 28 * scale;
                const coverScale = Math.max(W / img.width, H / img.height) * zoom;
                const dw = img.width * coverScale;
                const dh = img.height * coverScale;
                const dx = (W - dw) / 2 + panX;
                const dy = (H - dh) / 2;
                ctx.save();
                ctx.drawImage(img, dx, dy, dw, dh);
                ctx.restore();
            } else {
                // Clean luxury navy geometric backdrop when no photo uploaded yet
                const g2 = ctx.createRadialGradient(W * 0.5, H * 0.35, 40 * scale, W * 0.5, H * 0.5, W * 0.9);
                g2.addColorStop(0, '#003891');
                g2.addColorStop(1, '#0B2545');
                ctx.fillStyle = g2;
                ctx.fillRect(0, 0, W, H);
            }

            // Top & bottom cinema scrims for effortless subtitle legibility
            const topGrad = ctx.createLinearGradient(0, 0, 0, 320 * scale);
            topGrad.addColorStop(0, 'rgba(11,37,69,0.82)');
            topGrad.addColorStop(1, 'rgba(11,37,69,0)');
            ctx.fillStyle = topGrad;
            ctx.fillRect(0, 0, W, 320 * scale);

            const botGrad = ctx.createLinearGradient(0, H * 0.48, 0, H);
            botGrad.addColorStop(0, 'rgba(11,37,69,0)');
            botGrad.addColorStop(0.45, 'rgba(11,37,69,0.78)');
            botGrad.addColorStop(1, 'rgba(7,21,41,0.96)');
            ctx.fillStyle = botGrad;
            ctx.fillRect(0, H * 0.48, W, H * 0.52);

            // Top Brand Bar + Scene Badge
            const yOffset = (1 - easeOut) * 24 * scale;
            ctx.save();
            ctx.globalAlpha = easeOut;

            // Top gold badge pill
            const badgeText = scene.badge || (_rsMode === 'realestate' ? '최가네부동산 실매물' : '핵심 포인트');
            ctx.font = `900 ${Math.round(23 * scale)}px "Pretendard", "Malgun Gothic", sans-serif`;
            const bw = Math.min(620 * scale, ctx.measureText(badgeText).width + 52 * scale);
            ctx.fillStyle = '#F59E0B';
            drawRoundRect(ctx, (W - bw) / 2, (92 * scale) + yOffset * 0.5, bw, 52 * scale, 26 * scale);
            ctx.fill();
            ctx.fillStyle = '#0B2545';
            ctx.textAlign = 'center';
            ctx.fillText(badgeText, W / 2, (126 * scale) + yOffset * 0.5);

            // Bottom animated headline & subtext card
            ctx.fillStyle = 'rgba(11,37,69,0.72)';
            ctx.strokeStyle = 'rgba(245,158,11,0.75)';
            ctx.lineWidth = 2.5 * scale;
            drawRoundRect(ctx, 44 * scale, (780 * scale) + yOffset, 632 * scale, 350 * scale, 28 * scale);
            ctx.fill();
            ctx.stroke();

            ctx.textAlign = 'center';
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `900 ${Math.round(40 * scale)}px "Pretendard", "Malgun Gothic", sans-serif`;
            const headLines = wrapCanvasLines(ctx, scene.headline || '', 570 * scale, 3);
            let hy = (862 * scale) + yOffset;
            headLines.forEach(line => {
                ctx.fillText(line, W / 2, hy);
                hy += 54 * scale;
            });

            ctx.fillStyle = '#FDE68A';
            ctx.font = `700 ${Math.round(25 * scale)}px "Pretendard", "Malgun Gothic", sans-serif`;
            const subLines = wrapCanvasLines(ctx, scene.subtext || '', 570 * scale, 3);
            let subY = Math.max(hy + 12 * scale, (995 * scale) + yOffset);
            subLines.forEach(line => {
                ctx.fillText(line, W / 2, subY);
                subY += 38 * scale;
            });

            // Footer watermark
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.font = `700 ${Math.round(18 * scale)}px "Pretendard", "Malgun Gothic", sans-serif`;
            const wm = _rsMode === 'realestate'
                ? '최가네부동산공인중개사사무소 | 제27260-2024-00085호 | 010-3548-4000'
                : '밀어서 보기 →  ·  댓글로 키워드 남기고 링크 받기';
            ctx.fillText(wm, W / 2, 1212 * scale);

            ctx.restore();
        }

        // Top Story-style Progress Bar
        const barPad = 24 * scale;
        const barW = W - barPad * 2;
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        drawRoundRect(ctx, barPad, 28 * scale, barW, 8 * scale, 4 * scale);
        ctx.fill();
        ctx.fillStyle = '#F59E0B';
        drawRoundRect(ctx, barPad, 28 * scale, Math.max(8 * scale, barW * (t / totalDur)), 8 * scale, 4 * scale);
        ctx.fill();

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
            brand: _rsMode === 'realestate' ? '최가네부동산공인중개사사무소 (제27260-2024-00085호)' : '이커머스·SNS 공구',
            font: 'Pretendard',
            palette: { navy: '#0B2545', primary: '#003891', gold: '#F59E0B' },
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

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-5">
                <!-- Header -->
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div>
                        <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-black mb-1">
                            <span>🎬 HyperFrames 모션 엔진 + 🎙️ VoiceStudio 나레이션 합성</span>
                            <span>·</span>
                            <span>API 비용 0원</span>
                        </div>
                        <h3 class="font-black text-base sm:text-lg text-[#0B2545] dark:text-white">
                            매물 · 공구 9:16 릴스/쇼츠 자동 영상 생성기 &amp; VoiceStudio 스튜디오
                        </h3>
                        <p class="text-xs text-slate-500 mt-0.5">
                            매물 사진이나 공구 사진에 최가네 Pretendard 자막·Ken Burns 모션·표시광고법 필수 씬·VoiceStudio 대표님 목소리 나레이션을 입혀 9:16 영상 파일을 1클릭으로 생성합니다.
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
                    <button type="button" id="rs-mode-realestate" onclick="window.rsSetMode('realestate')" class="p-3 rounded-xl border-2 border-[#0B2545] bg-[#0B2545] text-white text-left cursor-pointer transition">
                        <div class="font-black text-xs sm:text-sm">🏢 최가네 매물 9:16 릴스 (표시광고법 자동 준수)</div>
                        <div class="text-[11px] opacity-85 mt-0.5">매물 DB 사진·스펙 1초 불러오기 + 마지막 씬 법정 18종·등록번호 자동 삽입</div>
                    </button>
                    <button type="button" id="rs-mode-commerce" onclick="window.rsSetMode('commerce')" class="p-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left cursor-pointer transition">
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
                                <div>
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

                    <!-- Right: 9:16 Live Preview & Render Controls (5 cols) -->
                    <div class="lg:col-span-5 flex flex-col items-center space-y-3 lg:sticky lg:top-20">
                        <div class="w-full max-w-[330px] bg-slate-950 rounded-[28px] p-2.5 shadow-2xl border-4 border-slate-800">
                            <canvas id="rs-canvas" width="720" height="1280" class="w-full aspect-[9/16] rounded-[20px] bg-[#0B2545] block"></canvas>
                        </div>
                        <div id="rs-time-label" class="text-xs font-black text-slate-600">0.0초 / 0.0초</div>
                        <div class="w-full max-w-[360px] grid grid-cols-2 gap-2">
                            <button type="button" id="rs-play-btn" onclick="window.rsTogglePreviewPlay()" class="py-3 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs sm:text-sm cursor-pointer shadow-xs">▶ 미리보기 재생</button>
                            <button type="button" id="rs-record-btn" onclick="window.rsRecordAndDownloadVideo()" class="py-3 px-3 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-black text-xs sm:text-sm cursor-pointer shadow-md">🔴 9:16 영상 생성</button>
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
    }
    window.mountReelsStudioTool = mountReelsStudioTool;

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
        buildScenesFromListing(found);
        rsToast(`🏢 매물번호 #${found.propNo} 사진·법정정보로 9:16 릴스를 구성했습니다!`);
    };

    window.rsSetMode = function (mode) {
        _rsMode = mode;
        ['realestate', 'commerce'].forEach(m => {
            const btn = document.getElementById(`rs-mode-${m}`);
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
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <input type="text" value="${rsEsc(sc.badge)}" onclick="event.stopPropagation()" oninput="window.rsEditScene(${idx}, 'badge', this.value)" placeholder="상단 배지" class="rounded-lg border-slate-200 bg-slate-50 focus:bg-white text-xs font-bold p-1.5" />
                    <input type="text" value="${rsEsc(sc.headline)}" onclick="event.stopPropagation()" oninput="window.rsEditScene(${idx}, 'headline', this.value)" placeholder="큰 메인 자막" class="rounded-lg border-slate-200 bg-slate-50 focus:bg-white text-xs font-extrabold p-1.5" />
                </div>
                <textarea rows="${sc.type === 'legal' ? 3 : 2}" onclick="event.stopPropagation()" oninput="window.rsEditScene(${idx}, 'subtext', this.value)" placeholder="보조 자막" class="w-full rounded-lg border-slate-200 bg-slate-50 focus:bg-white text-xs p-1.5">${rsEsc(sc.subtext)}</textarea>
                <input type="text" value="${rsEsc(sc.script)}" onclick="event.stopPropagation()" oninput="window.rsEditScene(${idx}, 'script', this.value)" placeholder="🎙️ VoiceStudio 나레이션 대사" class="w-full rounded-lg border-indigo-200 bg-indigo-50/40 focus:bg-white text-xs p-1.5" />
            </div>
        `).join('');
    }

    window.rsSelectScene = function (idx) {
        _rsActiveSceneIdx = idx;
        renderRsScenesList();
        renderPreviewFrame(getSceneStartTime(idx) + 0.8);
    };

    window.rsEditScene = function (idx, field, val) {
        if (!_rsScenes[idx]) return;
        _rsScenes[idx][field] = val;
        _rsActiveSceneIdx = idx;
        updateRsCompliancePanel();
        renderPreviewFrame(getSceneStartTime(idx) + 0.8);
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
                ? 'p-3 rounded-xl border-2 border-[#0B2545] bg-[#0B2545] text-white text-left cursor-pointer transition shadow-xs'
                : 'p-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left cursor-pointer transition';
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
